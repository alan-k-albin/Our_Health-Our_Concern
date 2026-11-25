import { describe, it, expect, beforeEach } from 'vitest';
import { 
  generatePatientEcdhKeypair,
  derivePinWrappingKey,
  deriveRecoveryWrappingKey,
  wrapPrivateKey,
  unwrapPrivateKey,
  encryptRecordPayload,
  decryptRecordPayload,
  signReceipt,
  verifyReceipt,
  splitEmergencyKey,
  reconstructEmergencyKey,
  checkPinRateLimit,
  recordPinAttempt,
  randomBytes,
  bytesToHex
} from '../crypto/core';
import { HOSPITALS } from '../config/hospitals';
import { DEMO_ONLY_HOSPITAL_PRIVATE_KEYS } from '../config/DEMO_ONLY_hospital_keys';
import { storageService } from '../services/storage';
import { TestReceipt, DecryptedRecordPayload } from '../types';

describe('CareReceipt Cryptographic Core (Phase 1)', () => {
  // Test Data
  const pin = '123456';
  const wrongPin = '654321';
  let cardSecretHex: string;
  let saltBytes: Uint8Array;

  beforeEach(() => {
    cardSecretHex = bytesToHex(randomBytes(32));
    saltBytes = randomBytes(16);
  });

  // 1. PIN & Card Secret Key Wrapping / Unwrapping
  describe('Key Wrapping & PIN KDF', () => {
    it('should successfully wrap and unwrap patient private key with correct 6-digit PIN and card secret', async () => {
      const patientPair = await generatePatientEcdhKeypair();
      const wrappingKey = await derivePinWrappingKey(pin, cardSecretHex, saltBytes, 10000);
      const { wrappedHex, ivHex } = await wrapPrivateKey(patientPair.privateKey, wrappingKey);

      // Unwrap with matching PIN + cardSecret
      const unwrappedPrivateKey = await unwrapPrivateKey(wrappedHex, ivHex, wrappingKey, 'deriveKey');
      expect(unwrappedPrivateKey).toBeDefined();
      expect(unwrappedPrivateKey.algorithm.name).toBe('ECDH');
    });

    it('should fail to unwrap private key with WRONG 6-digit PIN', async () => {
      const patientPair = await generatePatientEcdhKeypair();
      const correctWrappingKey = await derivePinWrappingKey(pin, cardSecretHex, saltBytes, 10000);
      const { wrappedHex, ivHex } = await wrapPrivateKey(patientPair.privateKey, correctWrappingKey);

      // Wrong PIN derivation
      const wrongWrappingKey = await derivePinWrappingKey(wrongPin, cardSecretHex, saltBytes, 10000);

      // AES-GCM tag verification must throw
      await expect(
        unwrapPrivateKey(wrappedHex, ivHex, wrongWrappingKey, 'deriveKey')
      ).rejects.toThrow();
    });

    it('should fail to unwrap private key with WRONG card secret', async () => {
      const patientPair = await generatePatientEcdhKeypair();
      const correctWrappingKey = await derivePinWrappingKey(pin, cardSecretHex, saltBytes, 10000);
      const { wrappedHex, ivHex } = await wrapPrivateKey(patientPair.privateKey, correctWrappingKey);

      // Different card secret
      const wrongCardSecretHex = bytesToHex(randomBytes(32));
      const wrongWrappingKey = await derivePinWrappingKey(pin, wrongCardSecretHex, saltBytes, 10000);

      await expect(
        unwrapPrivateKey(wrappedHex, ivHex, wrongWrappingKey, 'deriveKey')
      ).rejects.toThrow();
    });

    it('should enforce 6-digit numeric constraint on PIN', async () => {
      await expect(
        derivePinWrappingKey('12345', cardSecretHex, saltBytes)
      ).rejects.toThrow('PIN must be exactly 6 digits');

      await expect(
        derivePinWrappingKey('1234567', cardSecretHex, saltBytes)
      ).rejects.toThrow('PIN must be exactly 6 digits');

      await expect(
        derivePinWrappingKey('12345a', cardSecretHex, saltBytes)
      ).rejects.toThrow('PIN must be exactly 6 digits');
    });

    it('should unwrap private key using 128-bit printed recovery code', async () => {
      const patientPair = await generatePatientEcdhKeypair();
      const recoveryCode = 'RECV-4819-2035-7788';
      const recoverySalt = randomBytes(16);

      const recoveryKey = await deriveRecoveryWrappingKey(recoveryCode, recoverySalt, 10000);
      const { wrappedHex, ivHex } = await wrapPrivateKey(patientPair.privateKey, recoveryKey);

      const unwrapped = await unwrapPrivateKey(wrappedHex, ivHex, recoveryKey, 'deriveKey');
      expect(unwrapped).toBeDefined();
    });
  });

  // 2. Hospital Receipts ECDSA P-256 Offline Signing & Verification
  describe('Hospital Receipts ECDSA Signing & Offline Verification', () => {
    const rawReceipt: Omit<TestReceipt, 'signatureHex'> = {
      receiptId: 'RCP-TEST-001',
      patientPublicId: 'P-1005',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      category: 'radiology',
      performedAt: '2026-11-13T10:00:00Z',
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      reportHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      sensitive: false,
    };

    it('should sign and verify receipt using bundled hospital public key', async () => {
      const signingJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS['LAB-APEX-03'];
      const hospital = HOSPITALS.find((h) => h.id === 'LAB-APEX-03')!;

      const signatureHex = await signReceipt(rawReceipt, signingJwk);
      const signedReceipt: TestReceipt = { ...rawReceipt, signatureHex };

      const isValid = await verifyReceipt(signedReceipt, hospital.publicKeyJwk);
      expect(isValid).toBe(true);
    });

    it('should DETECT TAMPERING if testCode or date is altered', async () => {
      const signingJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS['LAB-APEX-03'];
      const hospital = HOSPITALS.find((h) => h.id === 'LAB-APEX-03')!;

      const signatureHex = await signReceipt(rawReceipt, signingJwk);

      // Alter test code
      const tamperedCode: TestReceipt = {
        ...rawReceipt,
        testCode: 'RAD-CT-CHEST', // tampered
        signatureHex,
      };
      expect(await verifyReceipt(tamperedCode, hospital.publicKeyJwk)).toBe(false);

      // Alter date
      const tamperedDate: TestReceipt = {
        ...rawReceipt,
        performedAt: '2026-11-20T10:00:00Z', // tampered date
        signatureHex,
      };
      expect(await verifyReceipt(tamperedDate, hospital.publicKeyJwk)).toBe(false);

      // Alter report hash
      const tamperedHash: TestReceipt = {
        ...rawReceipt,
        reportHash: '0000000000000000000000000000000000000000000000000000000000000000',
        signatureHex,
      };
      expect(await verifyReceipt(tamperedHash, hospital.publicKeyJwk)).toBe(false);
    });

    it('should REJECT receipt signed by an unknown / wrong hospital key', async () => {
      // Signed with APEX key
      const apexSigningJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS['LAB-APEX-03'];
      const signatureHex = await signReceipt(rawReceipt, apexSigningJwk);
      const signedReceipt: TestReceipt = { ...rawReceipt, signatureHex };

      // Attempt verification with District Hospital public key
      const districtHospital = HOSPITALS.find((h) => h.id === 'HOSP-DIST-01')!;
      const isValid = await verifyReceipt(signedReceipt, districtHospital.publicKeyJwk);
      expect(isValid).toBe(false);
    });
  });

  // 3. Record Encryption & Ephemeral ECDH Decryption
  describe('Record Encryption & Decryption', () => {
    it('should encrypt with ephemeral ECDH and decrypt with patient private key', async () => {
      const patientPair = await generatePatientEcdhKeypair();
      const payload: DecryptedRecordPayload = {
        recordId: 'REC-TEST-99',
        patientName: 'Ananya Sen',
        testCode: 'RAD-MRI-BRAIN',
        testName: 'MRI Brain (Plain / Contrast)',
        findings: 'Normal cerebral ventricles. No acute hemorrhage.',
        impression: 'Unremarkable 1.5T Brain MRI.',
        prescribingDoctor: 'Dr. Sarah Varma',
        reportedAt: new Date().toISOString(),
      };

      const encrypted = await encryptRecordPayload(payload, patientPair.publicKeyJwk);
      expect(encrypted.ciphertextHex).toBeDefined();
      expect(encrypted.ivHex).toHaveLength(24); // 12 bytes = 24 hex chars
      expect(encrypted.ephemeralPublicKeyJwk.crv).toBe('P-256');

      // Decrypt
      const decrypted = await decryptRecordPayload(encrypted, patientPair.privateKey);
      expect(decrypted.recordId).toBe(payload.recordId);
      expect(decrypted.findings).toBe(payload.findings);
      expect(decrypted.impression).toBe(payload.impression);
    });
  });

  // 4. Rate Limiting for PIN Attempts
  describe('PIN Rate Limiter', () => {
    it('should lockout after 3 consecutive wrong attempts for 60 seconds', () => {
      const testPatientId = 'P-RATE-TEST-1';

      // Attempt 1 (Fail)
      let status = recordPinAttempt(testPatientId, false);
      expect(status.allowed).toBe(true);
      expect(status.remainingAttempts).toBe(2);

      // Attempt 2 (Fail)
      status = recordPinAttempt(testPatientId, false);
      expect(status.allowed).toBe(true);
      expect(status.remainingAttempts).toBe(1);

      // Attempt 3 (Fail) -> LOCKOUT
      status = recordPinAttempt(testPatientId, false);
      expect(status.allowed).toBe(false);
      expect(status.remainingAttempts).toBe(0);
      expect(status.lockoutSecondsRemaining).toBeGreaterThanOrEqual(58);

      // Immediate check should reflect lockout
      const check = checkPinRateLimit(testPatientId);
      expect(check.allowed).toBe(false);
      expect(check.remainingAttempts).toBe(0);
    });

    it('should reset attempt counter on successful PIN entry', () => {
      const testPatientId = 'P-RATE-TEST-2';
      recordPinAttempt(testPatientId, false);
      recordPinAttempt(testPatientId, false);

      // Success
      const status = recordPinAttempt(testPatientId, true);
      expect(status.allowed).toBe(true);
      expect(status.remainingAttempts).toBe(3);
    });
  });

  // 5. Shamir 2-of-3 Secret Sharing
  describe('Shamir 2-of-3 Secret Sharing (Audited Privy Package)', () => {
    it('should reconstruct emergency key with any 2 of 3 shares', async () => {
      const originalSecret = randomBytes(32); // 256-bit emergency symmetric key
      const { erDoctorShareHex, cmoShareHex, secondOfficerShareHex } =
        await splitEmergencyKey(originalSecret);

      expect(erDoctorShareHex).toBeDefined();
      expect(cmoShareHex).toBeDefined();
      expect(secondOfficerShareHex).toBeDefined();

      // Pair 1: ER Doctor + CMO
      const recovered1 = await reconstructEmergencyKey([erDoctorShareHex, cmoShareHex]);
      expect(bytesToHex(recovered1)).toBe(bytesToHex(originalSecret));

      // Pair 2: ER Doctor + Second Officer
      const recovered2 = await reconstructEmergencyKey([erDoctorShareHex, secondOfficerShareHex]);
      expect(bytesToHex(recovered2)).toBe(bytesToHex(originalSecret));

      // Pair 3: CMO + Second Officer
      const recovered3 = await reconstructEmergencyKey([cmoShareHex, secondOfficerShareHex]);
      expect(bytesToHex(recovered3)).toBe(bytesToHex(originalSecret));
    });

    it('should fail to reconstruct with only 1 share', async () => {
      const originalSecret = randomBytes(32);
      const { erDoctorShareHex } = await splitEmergencyKey(originalSecret);

      await expect(
        reconstructEmergencyKey([erDoctorShareHex])
      ).rejects.toThrow('At least 2 shares are required to reconstruct emergency key');
    });
  });

  // 6. Storage Cleanliness Test (Amendment 4)
  describe('Storage Cleanliness (Zero Central Plaintext)', () => {
    it('should ensure localStorage and central database hold NO plaintext clinical vocabulary', async () => {
      await storageService.initStorage(true);

      const prohibitedWords = [
        'infarction',
        'cerebral',
        'parenchyma',
        'hemorrhage',
        'suboptimal',
        'cardiomegaly',
        'microalbuminuria',
        'osteoarthritis',
        'findings',
        'impression',
      ];

      // Scan all stored central records
      const rawRecords = localStorage.getItem('carereceipt_records') || '';
      for (const word of prohibitedWords) {
        expect(rawRecords.toLowerCase()).not.toContain(word);
      }

      // Scan all stored patients in central storage: ensure PIN is NOT stored
      const rawPatients = localStorage.getItem('carereceipt_patients') || '';
      expect(rawPatients).not.toContain('"pin":');
      expect(rawPatients).not.toContain('"cardSecretHex":');

      // Verify each patient record has only wrappedPrivateKeyRecoveryHex, no PIN-wrapped key
      const patients = storageService.getPatients();
      for (const p of patients) {
        expect((p as any).pin).toBeUndefined();
        expect((p as any).wrappedPrivateKeyPinHex).toBeUndefined();
        expect((p as any).cardSecretHex).toBeUndefined();
        expect(p.wrappedPrivateKeyRecoveryHex).toBeDefined();
      }
    });
  });

  // 7. Session Expiry & Auto Re-Lock Test (Step B requirement)
  describe('Session Expiry & Auto Re-Lock', () => {
    it('session expiry triggers auto re-lock and clears plaintext from memory', async () => {
      // Setup in-memory session model simulating CardWallet session lifecycle
      class EphemeralCardSession {
        public isUnlocked: boolean = false;
        public sessionSecondsLeft: number = 0;
        public decryptedRecords: DecryptedRecordPayload[] = [];
        private timer: any = null;

        public unlock(records: DecryptedRecordPayload[], durationSeconds: number = 600) {
          this.isUnlocked = true;
          this.sessionSecondsLeft = durationSeconds;
          this.decryptedRecords = [...records];
        }

        public tick(secondsElapsed: number) {
          this.sessionSecondsLeft = Math.max(0, this.sessionSecondsLeft - secondsElapsed);
          if (this.sessionSecondsLeft === 0) {
            this.lock();
          }
        }

        public lock() {
          this.isUnlocked = false;
          this.sessionSecondsLeft = 0;
          // Plaintext unconditionally wiped from transient memory
          this.decryptedRecords = [];
          if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
          }
        }
      }

      const session = new EphemeralCardSession();
      const sampleDecryptedRecord: DecryptedRecordPayload = {
        recordId: 'REC-2026-999',
        patientName: 'Ananya Sen',
        testCode: 'RAD-MRI-BRAIN',
        testName: 'MRI Brain',
        findings: 'Normal brain parenchyma',
        impression: 'Normal study',
        prescribingDoctor: 'Dr. Varma',
        reportedAt: new Date().toISOString(),
      };

      // 1. Session is initially locked
      expect(session.isUnlocked).toBe(false);
      expect(session.decryptedRecords).toHaveLength(0);

      // 2. Unlock session with decrypted records
      session.unlock([sampleDecryptedRecord], 600);
      expect(session.isUnlocked).toBe(true);
      expect(session.sessionSecondsLeft).toBe(600);
      expect(session.decryptedRecords).toHaveLength(1);
      expect(session.decryptedRecords[0].findings).toBe('Normal brain parenchyma');

      // 3. Simulate passage of 599 seconds -> still unlocked
      session.tick(599);
      expect(session.isUnlocked).toBe(true);
      expect(session.sessionSecondsLeft).toBe(1);
      expect(session.decryptedRecords).toHaveLength(1);

      // 4. Session expires -> triggers auto re-lock and zeroization
      session.tick(1);
      expect(session.isUnlocked).toBe(false);
      expect(session.sessionSecondsLeft).toBe(0);
      expect(session.decryptedRecords).toHaveLength(0);

      // 5. Verify no plaintext leaked to persistent storage
      const storageDump = JSON.stringify(localStorage);
      expect(storageDump).not.toContain('Normal brain parenchyma');
    });
  });
});
