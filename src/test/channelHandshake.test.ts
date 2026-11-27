import { describe, it, expect, beforeEach } from 'vitest';
import { 
  createDoctorChannelSession, 
  sendPatientChannelPayload, 
  decryptDoctorChannelPayload, 
  getChannelSession, 
  deleteChannelSession, 
  computeMatchCode,
  ChannelDoc,
  PatientHandshakePayload
} from '../services/channelHandshake';
import { storageService } from '../services/storage';

describe('Part B: Phone-to-Doctor Channel Handshake (B6)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await storageService.initStorage(true);
  });

  // 1. Encryption round trip
  it('completes encryption and decryption round-trip via ECDH + HKDF + AES-GCM', async () => {
    // 1. Doctor creates channel session
    const doctorSession = await createDoctorChannelSession();
    expect(doctorSession.sessionId).toMatch(/^CR-[A-Z0-9]{4}$/);
    expect(doctorSession.channel.status).toBe('waiting');

    // 2. Patient payload with consent toggles
    const patientPayload: PatientHandshakePayload = {
      patientId: 'P-1005',
      patientName: 'Ananya Sen',
      receipts: [
        {
          receiptId: 'RCPT-1005-01',
          patientPublicId: 'P-1005',
          testCode: 'RAD-MRI-BRAIN',
          testName: 'MRI Brain',
          category: 'radiology',
          performedAt: '2026-03-01T10:00:00Z',
          issuerHospitalId: 'HOSP-APEX-03',
          issuerHospitalName: 'Apex Diagnostics Palakkad',
          reportHash: '112233445566',
          sensitive: false,
          signatureHex: 'deadbeef',
        },
      ],
      decryptedRecords: [
        {
          recordId: 'REC-1005-01',
          patientName: 'Ananya Sen',
          testCode: 'RAD-MRI-BRAIN',
          testName: 'MRI Brain',
          findings: 'Normal intracranial volume.',
          impression: 'Normal brain MRI.',
          prescribingDoctor: 'Dr. S. Nair',
          reportedAt: '2026-03-01T10:00:00Z',
        },
      ],
      consent: {
        shareReceipts: true,
        shareHistory: true,
      },
    };

    // 3. Patient sends payload encrypted to doctor's ephemeral public key
    const sendResult = await sendPatientChannelPayload(
      doctorSession.sessionId,
      patientPayload,
      doctorSession.channel.doctorEphPubJwk
    );
    expect(sendResult.matchCode).toMatch(/^\d{4}$/);

    // 4. Doctor fetches updated channel
    const updatedChannel = await getChannelSession(doctorSession.sessionId);
    expect(updatedChannel).not.toBeNull();
    expect(updatedChannel?.status).toBe('sent');

    // 5. Doctor derives key in memory and decrypts payload
    const decrypted = await decryptDoctorChannelPayload(updatedChannel!, doctorSession.privateKey);
    expect(decrypted.matchCode).toBe(sendResult.matchCode);
    expect(decrypted.payload.patientId).toBe('P-1005');
    expect(decrypted.payload.patientName).toBe('Ananya Sen');
    expect(decrypted.payload.receipts.length).toBe(1);
    expect(decrypted.payload.decryptedRecords.length).toBe(1);
    expect(decrypted.payload.decryptedRecords[0].impression).toBe('Normal brain MRI.');
  });

  // 2. Wrong key fails
  it('fails decryption when an attacker attempts to decrypt with a different private key', async () => {
    const doctorSession = await createDoctorChannelSession();

    // Attacker keypair
    const attackerKeyPair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveKey', 'deriveBits']
    );

    const patientPayload: PatientHandshakePayload = {
      patientId: 'P-1005',
      patientName: 'Ananya Sen',
      receipts: [],
      decryptedRecords: [],
      consent: { shareReceipts: true, shareHistory: false },
    };

    await sendPatientChannelPayload(
      doctorSession.sessionId,
      patientPayload,
      doctorSession.channel.doctorEphPubJwk
    );

    const channel = (await getChannelSession(doctorSession.sessionId))!;

    // Attacker tries to decrypt with their private key
    await expect(
      decryptDoctorChannelPayload(channel, attackerKeyPair.privateKey)
    ).rejects.toThrow();
  });

  // 3. Expired channel rejected
  it('rejects connection if channel session has expired (> 2 minutes)', async () => {
    const doctorSession = await createDoctorChannelSession();

    // Manually expire the channel doc in store
    const expiredChannel: ChannelDoc = {
      ...doctorSession.channel,
      expiresAt: Date.now() - 1000, // Expired 1 second ago
    };
    localStorage.setItem(`carereceipt_channel_${doctorSession.sessionId}`, JSON.stringify(expiredChannel));

    const patientPayload: PatientHandshakePayload = {
      patientId: 'P-1005',
      patientName: 'Ananya Sen',
      receipts: [],
      decryptedRecords: [],
      consent: { shareReceipts: true, shareHistory: true },
    };

    // Patient sending to expired channel must be rejected
    await expect(
      sendPatientChannelPayload(doctorSession.sessionId, patientPayload, doctorSession.channel.doctorEphPubJwk)
    ).rejects.toThrow(/expired/i);
  });

  // 4. Match codes equal
  it('computes identical 4-digit match codes independently on doctor and patient devices', async () => {
    // Generate doctor key
    const doctorPair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveKey']
    );
    const doctorPubJwk = await crypto.subtle.exportKey('jwk', doctorPair.publicKey);

    // Generate patient key
    const patientPair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveKey']
    );
    const patientPubJwk = await crypto.subtle.exportKey('jwk', patientPair.publicKey);

    // Both sides compute match code independently
    const codeOnDoctor = await computeMatchCode(doctorPubJwk, patientPubJwk);
    const codeOnPatient = await computeMatchCode(doctorPubJwk, patientPubJwk);

    expect(codeOnDoctor).toBe(codeOnPatient);
    expect(codeOnDoctor.length).toBe(4);
    expect(/^\d{4}$/.test(codeOnDoctor)).toBe(true);
  });

  // 5. Channel doc holds only ciphertext
  it('ensures channel document holds strictly ciphertext and zero plaintext clinical fields or PINs', async () => {
    const doctorSession = await createDoctorChannelSession();

    const sensitivePhrase = 'Bilateral acute intracranial subdural hemorrhage';
    const patientPayload: PatientHandshakePayload = {
      patientId: 'P-1005',
      patientName: 'Ananya Sen',
      receipts: [],
      decryptedRecords: [
        {
          recordId: 'REC-SENSITIVE',
          patientName: 'Ananya Sen',
          testCode: 'RAD-CT-BRAIN',
          testName: 'CT Brain',
          findings: sensitivePhrase,
          impression: 'Critical finding',
          prescribingDoctor: 'Dr. ER',
          reportedAt: '2026-03-01T10:00:00Z',
        },
      ],
      consent: { shareReceipts: true, shareHistory: true },
    };

    await sendPatientChannelPayload(
      doctorSession.sessionId,
      patientPayload,
      doctorSession.channel.doctorEphPubJwk
    );

    // Inspect raw channel in localStorage
    const rawChannelStr = localStorage.getItem(`carereceipt_channel_${doctorSession.sessionId}`) || '';
    expect(rawChannelStr).not.toContain(sensitivePhrase);
    expect(rawChannelStr).not.toContain('Ananya Sen');
    expect(rawChannelStr).not.toContain('Critical finding');

    const channelObj = JSON.parse(rawChannelStr) as ChannelDoc;
    expect(channelObj.ciphertextHex).toBeDefined();
    expect(channelObj.ivHex).toBeDefined();
    expect(channelObj.patientEphPubJwk).toBeDefined();
    expect((channelObj as any).payload).toBeUndefined();
    expect((channelObj as any).pin).toBeUndefined();
  });

  // 6. Channel deleted after the session
  it('deletes the channel document completely after session termination', async () => {
    const doctorSession = await createDoctorChannelSession();
    expect(await getChannelSession(doctorSession.sessionId)).not.toBeNull();

    // Terminate / end session
    await deleteChannelSession(doctorSession.sessionId);

    // Channel must be null / non-existent
    expect(await getChannelSession(doctorSession.sessionId)).toBeNull();
  });
});
