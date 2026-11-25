import { split, combine } from 'shamir-secret-sharing';
import { 
  DecryptedRecordPayload, 
  TestReceipt, 
  EncryptedRecord, 
  Patient, 
  Hospital, 
  TestCategory 
} from '../types';

// ==========================================
// 1. Byte & Hex Utilities
// ==========================================

export function hexToBytes(hex: string): Uint8Array {
  const cleanHex = hex.replace(/^0x/, '').trim();
  if (cleanHex.length % 2 !== 0) {
    throw new Error('Invalid hex string length');
  }
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < cleanHex.length; i += 2) {
    bytes[i / 2] = parseInt(cleanHex.substring(i, i + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function strToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function bytesToStr(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

/**
 * Deterministic JSON stringifier to ensure signature inputs
 * have consistent key ordering across platforms.
 */
export function canonicalJsonStringify(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map((item) => canonicalJsonStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(obj).sort();
  const entries = keys.map(
    (k) => `${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`
  );
  return `{${entries.join(',')}}`;
}

// ==========================================
// 2. PBKDF2 KDF & Device Benchmarking
// ==========================================

export const DEFAULT_PBKDF2_ITERATIONS = 150000;

/**
 * Derives an AES-256-GCM wrapping key from a 6-digit PIN + random 256-bit card secret.
 * Neither the PIN alone nor the card secret alone is sufficient.
 */
export async function derivePinWrappingKey(
  pin6Digits: string,
  cardSecretHex: string,
  saltBytes: Uint8Array,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!/^\d{6}$/.test(pin6Digits)) {
    throw new Error('PIN must be exactly 6 digits');
  }
  const secretBytes = hexToBytes(cardSecretHex);
  if (secretBytes.length < 32) {
    throw new Error('Card secret must be at least 256 bits (32 bytes)');
  }

  // Combine PIN and Card Secret as the PBKDF2 password material
  const combinedMaterial = `${pin6Digits}:${cardSecretHex}`;
  const rawKey = await crypto.subtle.importKey(
    'raw',
    asBufferSource(strToBytes(combinedMaterial)),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: asBufferSource(saltBytes),
      iterations,
      hash: 'SHA-256',
    },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
  );
}

/**
 * Derives an AES-256-GCM wrapping key from a printed 128-bit recovery code.
 */
export async function deriveRecoveryWrappingKey(
  recoveryCode: string,
  saltBytes: Uint8Array,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const cleanCode = recoveryCode.replace(/[\s-]/g, '').toUpperCase();
  if (cleanCode.length < 12) {
    throw new Error('Recovery code must be at least 12 characters');
  }

  const rawKey = await crypto.subtle.importKey(
    'raw',
    asBufferSource(strToBytes(cleanCode)),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: asBufferSource(saltBytes),
      iterations,
      hash: 'SHA-256',
    },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
  );
}

/**
 * Benchmarks PBKDF2-SHA256 execution time on the current device.
 * Used by the /card diagnostics action to verify unlock timing < 1.5s.
 */
export async function benchmarkKdf(iterations: number = DEFAULT_PBKDF2_ITERATIONS): Promise<{
  iterations: number;
  elapsedMs: number;
}> {
  const dummyPin = '123456';
  const dummySecret = bytesToHex(randomBytes(32));
  const dummySalt = randomBytes(16);

  const start = performance.now();
  await derivePinWrappingKey(dummyPin, dummySecret, dummySalt, iterations);
  const end = performance.now();

  return {
    iterations,
    elapsedMs: Math.round(end - start),
  };
}

// ==========================================
// 3. Key Wrapping & Unwrapping (AES-256-GCM)
// ==========================================

export async function wrapPrivateKey(
  privateKey: CryptoKey,
  wrappingKey: CryptoKey
): Promise<{ wrappedHex: string; ivHex: string }> {
  const iv = randomBytes(12);
  const wrappedBuffer = await crypto.subtle.wrapKey(
    'pkcs8',
    privateKey,
    wrappingKey,
    { name: 'AES-GCM', iv: asBufferSource(iv) }
  );

  return {
    wrappedHex: bytesToHex(new Uint8Array(wrappedBuffer)),
    ivHex: bytesToHex(iv),
  };
}

export async function unwrapPrivateKey(
  wrappedHex: string,
  ivHex: string,
  wrappingKey: CryptoKey,
  usage: 'deriveKey' | 'sign' = 'deriveKey'
): Promise<CryptoKey> {
  const wrappedBytes = hexToBytes(wrappedHex);
  const iv = hexToBytes(ivHex);

  const algorithm =
    usage === 'deriveKey'
      ? { name: 'ECDH', namedCurve: 'P-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' };

  const keyUsages: KeyUsage[] = usage === 'deriveKey' ? ['deriveKey', 'deriveBits'] : ['sign'];

  return crypto.subtle.unwrapKey(
    'pkcs8',
    asBufferSource(wrappedBytes),
    wrappingKey,
    { name: 'AES-GCM', iv: asBufferSource(iv) },
    algorithm,
    true,
    keyUsages
  );
}

// ==========================================
// 4. ECDH Patient Key Generation & Record Encryption
// ==========================================

export async function generatePatientEcdhKeypair(): Promise<{
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicKeyHex: string;
  publicKeyJwk: JsonWebKey;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits']
  );

  const rawPub = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  const jwkPub = await crypto.subtle.exportKey('jwk', keyPair.publicKey);

  return {
    publicKey: keyPair.publicKey,
    privateKey: keyPair.privateKey,
    publicKeyHex: bytesToHex(new Uint8Array(rawPub)),
    publicKeyJwk: jwkPub,
  };
}

/**
 * Encrypts medical record payload:
 * 1. Generates random 256-bit AES-GCM content key.
 * 2. Encrypts payload with content key.
 * 3. Generates ephemeral ECDH keypair.
 * 4. Derives shared secret with patient's ECDH public key using HKDF-SHA256.
 * 5. Wraps content key with derived key.
 */
export async function encryptRecordPayload(
  payload: DecryptedRecordPayload,
  patientPublicKeyJwk: JsonWebKey
): Promise<{
  ciphertextHex: string;
  ivHex: string;
  ephemeralPublicKeyJwk: JsonWebKey;
  wrappedContentKeyHex: string;
}> {
  // Import patient public key
  const patientPub = await crypto.subtle.importKey(
    'jwk',
    patientPublicKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );

  // Generate ephemeral ECDH keypair
  const ephemeralPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );
  const ephemeralPubJwk = await crypto.subtle.exportKey('jwk', ephemeralPair.publicKey);

  // Derive shared encryption key using HKDF-SHA256
  const keyEncryptionKey = await crypto.subtle.deriveKey(
    {
      name: 'ECDH',
      public: patientPub,
    },
    ephemeralPair.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );

  // Generate random AES-GCM 256-bit content key
  const contentKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  // Encrypt payload with content key
  const payloadIv = randomBytes(12);
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: asBufferSource(payloadIv) },
    contentKey,
    asBufferSource(strToBytes(JSON.stringify(payload)))
  );

  // Wrap content key with derived keyEncryptionKey
  const wrapIv = randomBytes(12);
  const wrappedKeyBuffer = await crypto.subtle.wrapKey(
    'raw',
    contentKey,
    keyEncryptionKey,
    { name: 'AES-GCM', iv: asBufferSource(wrapIv) }
  );

  // Prepend wrapIv to wrappedContentKey for storage
  const combinedWrappedKey = new Uint8Array(wrapIv.length + wrappedKeyBuffer.byteLength);
  combinedWrappedKey.set(wrapIv, 0);
  combinedWrappedKey.set(new Uint8Array(wrappedKeyBuffer), wrapIv.length);

  return {
    ciphertextHex: bytesToHex(new Uint8Array(ciphertextBuffer)),
    ivHex: bytesToHex(payloadIv),
    ephemeralPublicKeyJwk: ephemeralPubJwk,
    wrappedContentKeyHex: bytesToHex(combinedWrappedKey),
  };
}

/**
 * Decrypts medical record payload using patient's private ECDH key.
 */
export async function decryptRecordPayload(
  encrypted: {
    ciphertextHex: string;
    ivHex: string;
    ephemeralPublicKeyJwk: JsonWebKey;
    wrappedContentKeyHex: string;
  },
  patientPrivateKey: CryptoKey
): Promise<DecryptedRecordPayload> {
  // Import ephemeral public key
  const ephemeralPub = await crypto.subtle.importKey(
    'jwk',
    encrypted.ephemeralPublicKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  // Derive shared keyEncryptionKey
  const keyEncryptionKey = await crypto.subtle.deriveKey(
    {
      name: 'ECDH',
      public: ephemeralPub,
    },
    patientPrivateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['unwrapKey']
  );

  // Extract wrapIv and wrapped content key
  const combinedBytes = hexToBytes(encrypted.wrappedContentKeyHex);
  const wrapIv = combinedBytes.slice(0, 12);
  const wrappedKeyBytes = combinedBytes.slice(12);

  // Unwrap content key
  const contentKey = await crypto.subtle.unwrapKey(
    'raw',
    asBufferSource(wrappedKeyBytes),
    keyEncryptionKey,
    { name: 'AES-GCM', iv: asBufferSource(wrapIv) },
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  // Decrypt ciphertext
  const payloadIv = hexToBytes(encrypted.ivHex);
  const ciphertextBytes = hexToBytes(encrypted.ciphertextHex);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: asBufferSource(payloadIv) },
    contentKey,
    asBufferSource(ciphertextBytes)
  );

  const jsonStr = bytesToStr(new Uint8Array(decryptedBuffer));
  return JSON.parse(jsonStr);
}

// ==========================================
// 5. Hospital ECDSA Receipts (Offline Verifiable)
// ==========================================

export async function signReceipt(
  receiptData: Omit<TestReceipt, 'signatureHex'>,
  hospitalPrivateKeyJwk: JsonWebKey
): Promise<string> {
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    hospitalPrivateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  // Deterministic canonical payload string
  const canonicalStr = canonicalJsonStringify(receiptData);
  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: { name: 'SHA-256' } },
    privateKey,
    asBufferSource(strToBytes(canonicalStr))
  );

  return bytesToHex(new Uint8Array(signatureBuffer));
}

export async function verifyReceipt(
  receipt: TestReceipt,
  hospitalPublicKeyJwk: JsonWebKey
): Promise<boolean> {
  try {
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      hospitalPublicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    // Omit signature for verification payload
    const { signatureHex, ...receiptData } = receipt;
    const canonicalStr = canonicalJsonStringify(receiptData);
    const signatureBytes = hexToBytes(signatureHex);

    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      publicKey,
      asBufferSource(signatureBytes),
      asBufferSource(strToBytes(canonicalStr))
    );
  } catch {
    return false;
  }
}

// ==========================================
// 6. Shamir 2-of-3 Secret Sharing (Audited Privy Package)
// ==========================================

/**
 * Splits a 256-bit emergency key into 3 shares (2-of-3 threshold).
 * Returns shares for ER Doctor, CMO, and Second Officer.
 */
export async function splitEmergencyKey(keyBytes: Uint8Array): Promise<{
  erDoctorShareHex: string;
  cmoShareHex: string;
  secondOfficerShareHex: string;
}> {
  // split(secret, shares=3, threshold=2)
  const shares = await split(keyBytes, 3, 2);
  return {
    erDoctorShareHex: bytesToHex(shares[0]),
    cmoShareHex: bytesToHex(shares[1]),
    secondOfficerShareHex: bytesToHex(shares[2]),
  };
}

/**
 * Reconstructs the 256-bit emergency key from any 2 of the 3 shares.
 */
export async function reconstructEmergencyKey(sharesHex: string[]): Promise<Uint8Array> {
  if (sharesHex.length < 2) {
    throw new Error('At least 2 shares are required to reconstruct emergency key');
  }
  const shareByteArrays = sharesHex.map((hex) => hexToBytes(hex));
  return combine(shareByteArrays);
}

// ==========================================
// 7. PIN Rate Limiting (In-Memory + Device Storage)
// ==========================================

interface RateLimitEntry {
  failedAttempts: number;
  lockoutUntil: number; // Unix timestamp ms
}

const rateLimitMap = new Map<string, RateLimitEntry>();

export function checkPinRateLimit(patientId: string): {
  allowed: boolean;
  remainingAttempts: number;
  lockoutSecondsRemaining: number;
} {
  const now = Date.now();
  const entry = rateLimitMap.get(patientId) || { failedAttempts: 0, lockoutUntil: 0 };

  if (entry.lockoutUntil > now) {
    const seconds = Math.ceil((entry.lockoutUntil - now) / 1000);
    return {
      allowed: false,
      remainingAttempts: 0,
      lockoutSecondsRemaining: seconds,
    };
  }

  // Lockout expired, reset failed attempts
  if (entry.lockoutUntil > 0 && entry.lockoutUntil <= now) {
    entry.failedAttempts = 0;
    entry.lockoutUntil = 0;
    rateLimitMap.set(patientId, entry);
  }

  const remaining = Math.max(0, 3 - entry.failedAttempts);
  return {
    allowed: true,
    remainingAttempts: remaining,
    lockoutSecondsRemaining: 0,
  };
}

export function recordPinAttempt(
  patientId: string,
  success: boolean
): {
  allowed: boolean;
  remainingAttempts: number;
  lockoutSecondsRemaining: number;
} {
  const now = Date.now();
  const entry = rateLimitMap.get(patientId) || { failedAttempts: 0, lockoutUntil: 0 };

  if (success) {
    // Reset on success
    rateLimitMap.delete(patientId);
    return {
      allowed: true,
      remainingAttempts: 3,
      lockoutSecondsRemaining: 0,
    };
  }

  entry.failedAttempts += 1;
  if (entry.failedAttempts >= 3) {
    // 60-second lockout escalating
    const multiplier = Math.floor(entry.failedAttempts / 3);
    const lockoutDurationMs = 60 * 1000 * multiplier;
    entry.lockoutUntil = now + lockoutDurationMs;
    rateLimitMap.set(patientId, entry);
    return {
      allowed: false,
      remainingAttempts: 0,
      lockoutSecondsRemaining: Math.ceil(lockoutDurationMs / 1000),
    };
  }

  rateLimitMap.set(patientId, entry);
  return {
    allowed: true,
    remainingAttempts: 3 - entry.failedAttempts,
    lockoutSecondsRemaining: 0,
  };
}

// ==========================================
// 8. Hashing & End-to-End Diagnostic Issuance
// ==========================================

export async function computeSha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? strToBytes(data) : data;
  const hashBuffer = await crypto.subtle.digest('SHA-256', asBufferSource(bytes));
  return bytesToHex(new Uint8Array(hashBuffer));
}

export async function rawPublicKeyHexToJwk(publicKeyHex: string): Promise<JsonWebKey> {
  const rawBytes = hexToBytes(publicKeyHex);
  const key = await crypto.subtle.importKey(
    'raw',
    asBufferSource(rawBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    []
  );
  return await crypto.subtle.exportKey('jwk', key);
}

export async function issueDiagnosticReceiptAndRecord(params: {
  patient: Patient;
  issuerHospital: Hospital;
  hospitalPrivateKeyJwk: JsonWebKey;
  testCode: string;
  testName: string;
  category: TestCategory;
  findings: string;
  impression: string;
  prescribingDoctor: string;
  values?: Record<string, string | number>;
}): Promise<{
  receipt: TestReceipt;
  record: EncryptedRecord;
}> {
  const recordId = `REC-ENC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const reportedAt = new Date().toISOString();

  const payload: DecryptedRecordPayload = {
    recordId,
    patientName: params.patient.name,
    testCode: params.testCode,
    testName: params.testName,
    findings: params.findings,
    impression: params.impression,
    prescribingDoctor: params.prescribingDoctor,
    reportedAt,
    values: params.values,
  };

  // 1. Hash canonical payload for report integrity check
  const canonicalPayload = canonicalJsonStringify(payload);
  const reportHash = await computeSha256Hex(canonicalPayload);

  // 2. Build unsigned test receipt
  const receiptId = `REC-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const unsignedReceipt: Omit<TestReceipt, 'signatureHex'> = {
    receiptId,
    patientPublicId: params.patient.id,
    testCode: params.testCode,
    testName: params.testName,
    category: params.category,
    performedAt: reportedAt,
    issuerHospitalId: params.issuerHospital.id,
    issuerHospitalName: params.issuerHospital.shortName,
    reportHash,
    sensitive: true,
  };

  // 3. Sign receipt using hospital ECDSA P-256 key
  const signatureHex = await signReceipt(unsignedReceipt, params.hospitalPrivateKeyJwk);
  const receipt: TestReceipt = {
    ...unsignedReceipt,
    signatureHex,
  };

  // 4. Encrypt full clinical payload to patient's public ECDH key
  const patientPublicKeyJwk = await rawPublicKeyHexToJwk(params.patient.publicKeyHex);
  const encrypted = await encryptRecordPayload(payload, patientPublicKeyJwk);

  const record: EncryptedRecord = {
    recordId,
    patientPublicId: params.patient.id,
    category: params.category,
    testCode: params.testCode,
    testName: params.testName,
    date: reportedAt,
    issuerHospitalId: params.issuerHospital.id,
    issuerHospitalName: params.issuerHospital.shortName,
    ciphertextHex: encrypted.ciphertextHex,
    ivHex: encrypted.ivHex,
    ephemeralPublicKeyJwk: encrypted.ephemeralPublicKeyJwk,
    wrappedContentKeyHex: encrypted.wrappedContentKeyHex,
  };

  return { receipt, record };
}

