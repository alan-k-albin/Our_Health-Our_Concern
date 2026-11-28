import { doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db, isConnected, stripUndefined } from './firebase';
import { 
  hexToBytes, 
  bytesToHex, 
  strToBytes, 
  bytesToStr, 
  canonicalJsonStringify, 
  randomBytes, 
  asBufferSource 
} from '../crypto/core';
import { DecryptedRecordPayload, TestReceipt } from '../types';

export interface ChannelDoc {
  sessionId: string;
  doctorEphPubJwk: JsonWebKey;
  createdAt: string; // ISO 8601
  expiresAt: number; // timestamp in ms (2 min expiry)
  status: 'waiting' | 'sent' | 'completed' | 'expired';
  patientEphPubJwk?: JsonWebKey;
  ivHex?: string;
  ciphertextHex?: string;
  updatedAt?: string;
}

export interface PatientHandshakePayload {
  patientId: string;
  patientName: string;
  receipts: TestReceipt[];
  decryptedRecords: DecryptedRecordPayload[];
  consent: {
    shareReceipts: boolean;
    shareHistory: boolean;
  };
}

// In-memory / localStorage fallback store for testing or offline operation
const LOCAL_CHANNEL_KEY_PREFIX = 'carereceipt_channel_';
const localListeners = new Map<string, Set<(doc: ChannelDoc | null) => void>>();

function getLocalChannel(sessionId: string): ChannelDoc | null {
  const raw = localStorage.getItem(`${LOCAL_CHANNEL_KEY_PREFIX}${sessionId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setLocalChannel(channel: ChannelDoc): void {
  localStorage.setItem(`${LOCAL_CHANNEL_KEY_PREFIX}${channel.sessionId}`, JSON.stringify(channel));
  notifyLocalListeners(channel.sessionId, channel);
}

function deleteLocalChannel(sessionId: string): void {
  localStorage.removeItem(`${LOCAL_CHANNEL_KEY_PREFIX}${sessionId}`);
  notifyLocalListeners(sessionId, null);
}

function notifyLocalListeners(sessionId: string, doc: ChannelDoc | null): void {
  const set = localListeners.get(sessionId);
  if (set) {
    set.forEach((cb) => {
      try {
        cb(doc);
      } catch (err) {
        console.warn('Channel listener error:', err);
      }
    });
  }
}

/**
 * Computes deterministic 4-digit match code from SHA-256(doctorEphPub || patientEphPub).
 * Both doctor and patient devices compute this to detect key substitution / MITM.
 */
export async function computeMatchCode(
  doctorEphPub: JsonWebKey,
  patientEphPub: JsonWebKey
): Promise<string> {
  const combined = canonicalJsonStringify(doctorEphPub) + ':' + canonicalJsonStringify(patientEphPub);
  const hashBuffer = await crypto.subtle.digest('SHA-256', asBufferSource(strToBytes(combined)));
  const hashBytes = new Uint8Array(hashBuffer);

  // Take first 4 bytes as big-endian uint32, modulo 10000, 4 digits padded
  const val = ((hashBytes[0] << 24) | (hashBytes[1] << 16) | (hashBytes[2] << 8) | hashBytes[3]) >>> 0;
  const code = (val % 10000).toString().padStart(4, '0');
  return code;
}

/**
 * Derives a symmetric AES-256-GCM encryption key from ECDH shared secret + HKDF-SHA256.
 */
async function deriveHandshakeKey(
  privateKey: CryptoKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<CryptoKey> {
  const peerPub = await crypto.subtle.importKey(
    'jwk',
    peerPublicKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  // 1. Derive raw shared secret bits
  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPub },
    privateKey,
    256
  );

  // 2. Import into HKDF
  const hkdfKey = await crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );

  // 3. Derive AES-256-GCM key with domain separation info
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: asBufferSource(new Uint8Array(16)), // Fixed 16-byte zero salt for ephemeral exchange
      info: asBufferSource(strToBytes('CareReceipt-Phone-To-Doctor-Handshake-v1')),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * B1: Doctor Console initiates channel session.
 * Generates an ephemeral ECDH keypair in memory only, creates channels/{sessionId} with 2-minute TTL.
 */
export async function createDoctorChannelSession(): Promise<{
  sessionId: string;
  shortCode: string;
  channel: ChannelDoc;
  privateKey: CryptoKey;
}> {
  // 1. Ephemeral ECDH P-256 keypair in memory only
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false, // Private key NEVER extractable
    ['deriveKey', 'deriveBits']
  );

  const doctorEphPubJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);

  // 2. Generate random 6-character short alphanumeric code
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No ambiguous characters (O, 0, I, 1)
  const rand = randomBytes(4);
  let shortCode = '';
  for (let i = 0; i < 4; i++) {
    shortCode += chars[rand[i] % chars.length];
  }
  const sessionId = `CR-${shortCode}`;

  const now = Date.now();
  const channel: ChannelDoc = {
    sessionId,
    doctorEphPubJwk,
    createdAt: new Date(now).toISOString(),
    expiresAt: now + 2 * 60 * 1000, // 2 minutes expiry
    status: 'waiting',
  };

  // Write to store
  setLocalChannel(channel);
  if (isConnected && db) {
    try {
      await setDoc(doc(db, 'channels', sessionId), stripUndefined(channel));
    } catch (err) {
      console.warn('Could not write channel to Firestore, using local fallback:', err);
    }
  }

  return {
    sessionId,
    shortCode: sessionId,
    channel,
    privateKey: keyPair.privateKey,
  };
}

/**
 * Retrieves channel doc, checking expiration.
 */
export async function getChannelSession(sessionId: string): Promise<ChannelDoc | null> {
  let channel: ChannelDoc | null = null;

  if (isConnected && db) {
    try {
      const snap = await getDoc(doc(db, 'channels', sessionId));
      if (snap.exists()) {
        channel = snap.data() as ChannelDoc;
      }
    } catch (err) {
      console.warn('Firestore channel read failed, checking local:', err);
    }
  }

  if (!channel) {
    channel = getLocalChannel(sessionId);
  }

  if (channel && Date.now() > channel.expiresAt) {
    channel.status = 'expired';
    // Reject expired channel
    throw new Error('Channel pairing request has expired (2 minute timeout)');
  }

  return channel;
}

/**
 * Subscribes to channel document updates.
 */
export function subscribeToChannelSession(
  sessionId: string,
  onUpdate: (channel: ChannelDoc | null) => void
): Unsubscribe {
  let unsubFirestore: Unsubscribe | null = null;

  if (isConnected && db) {
    try {
      unsubFirestore = onSnapshot(doc(db, 'channels', sessionId), (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as ChannelDoc);
        } else {
          onUpdate(null);
        }
      });
    } catch (err) {
      console.warn('Firestore channel subscribe error:', err);
    }
  }

  // Also subscribe to local fallback
  let set = localListeners.get(sessionId);
  if (!set) {
    set = new Set();
    localListeners.set(sessionId, set);
  }
  const localCb = (doc: ChannelDoc | null) => onUpdate(doc);
  set.add(localCb);

  return () => {
    if (unsubFirestore) unsubFirestore();
    const currentSet = localListeners.get(sessionId);
    if (currentSet) {
      currentSet.delete(localCb);
      if (currentSet.size === 0) localListeners.delete(sessionId);
    }
  };
}

/**
 * B2: Patient phone encrypts and transmits payload to channel.
 * PIN is typed ONLY on phone.
 * Payload encrypted via ECDH(patient ephemeral, doctorEphPub) + HKDF + AES-GCM.
 */
export async function sendPatientChannelPayload(
  sessionId: string,
  payload: PatientHandshakePayload,
  doctorEphPubJwk: JsonWebKey
): Promise<{ matchCode: string; patientEphPubJwk: JsonWebKey }> {
  // 1. Verify channel is still active
  const channel = await getChannelSession(sessionId);
  if (!channel || channel.status === 'expired' || Date.now() > channel.expiresAt) {
    throw new Error('Channel has expired (2 minute pairing window)');
  }

  // 2. Generate patient ephemeral ECDH P-256 keypair
  const patientKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey', 'deriveBits']
  );
  const patientEphPubJwk = await crypto.subtle.exportKey('jwk', patientKeyPair.publicKey);

  // 3. Compute 4-digit match code from SHA-256(doctorEphPub || patientEphPub)
  const matchCode = await computeMatchCode(doctorEphPubJwk, patientEphPubJwk);

  // 4. Derive shared encryption key via ECDH + HKDF
  const handshakeKey = await deriveHandshakeKey(patientKeyPair.privateKey, doctorEphPubJwk);

  // 5. Encrypt payload via AES-256-GCM
  const iv = randomBytes(12);
  const payloadBytes = strToBytes(JSON.stringify(payload));
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: asBufferSource(iv) },
    handshakeKey,
    asBufferSource(payloadBytes)
  );

  const ivHex = bytesToHex(iv);
  const ciphertextHex = bytesToHex(new Uint8Array(ciphertextBuffer));

  // 6. Update channel doc: holds ONLY ciphertext, status: "sent"
  const updatedChannel: ChannelDoc = {
    ...channel,
    patientEphPubJwk,
    ivHex,
    ciphertextHex,
    status: 'sent',
    updatedAt: new Date().toISOString(),
  };

  setLocalChannel(updatedChannel);
  if (isConnected && db) {
    try {
      await updateDoc(doc(db, 'channels', sessionId), stripUndefined({
        patientEphPubJwk,
        ivHex,
        ciphertextHex,
        status: 'sent',
        updatedAt: updatedChannel.updatedAt,
      }));
    } catch (err) {
      console.warn('Could not update channel in Firestore, updated locally:', err);
    }
  }

  return {
    matchCode,
    patientEphPubJwk,
  };
}

/**
 * B3: Doctor Console derives key in memory and decrypts payload.
 * Shows match code to doctor to confirm before loading session.
 */
export async function decryptDoctorChannelPayload(
  channel: ChannelDoc,
  doctorPrivateKey: CryptoKey
): Promise<{ payload: PatientHandshakePayload; matchCode: string }> {
  if (channel.status !== 'sent' || !channel.patientEphPubJwk || !channel.ivHex || !channel.ciphertextHex) {
    throw new Error('Channel has not received payload from patient phone');
  }

  // 1. Compute match code
  const matchCode = await computeMatchCode(channel.doctorEphPubJwk, channel.patientEphPubJwk);

  // 2. Derive shared key from doctor private key + patient ephemeral public key
  const handshakeKey = await deriveHandshakeKey(doctorPrivateKey, channel.patientEphPubJwk);

  // 3. Decrypt ciphertext via AES-GCM in memory only
  const iv = hexToBytes(channel.ivHex);
  const ciphertextBytes = hexToBytes(channel.ciphertextHex);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: asBufferSource(iv) },
    handshakeKey,
    asBufferSource(ciphertextBytes)
  );

  const decryptedJson = bytesToStr(new Uint8Array(decryptedBuffer));
  const payload = JSON.parse(decryptedJson) as PatientHandshakePayload;

  return {
    payload,
    matchCode,
  };
}

/**
 * B4: End of session deletes the channel document and clears memory.
 */
export async function deleteChannelSession(sessionId: string): Promise<void> {
  deleteLocalChannel(sessionId);
  if (isConnected && db) {
    try {
      await deleteDoc(doc(db, 'channels', sessionId));
    } catch (err) {
      console.warn('Could not delete channel from Firestore:', err);
    }
  }
}
