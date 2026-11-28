import { describe, it, expect, beforeEach } from 'vitest';
import { stripUndefined } from '../services/firebase';
import { storageService } from '../services/storage';
import { QueueItem, Patient, TestReceipt, EncryptedRecord } from '../types';
import { ChannelDoc } from '../services/channelHandshake';

describe('Firestore Sanitizer & Enqueue Payload ("alone" case)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('stripUndefined unit behavior', () => {
    it('omits undefined keys from plain objects', () => {
      const input = {
        id: 'Q-001',
        tokenNumber: 'OPD-001',
        attendantCoToken: undefined,
        active: true,
        priorityFlag: false,
        count: 0,
        notes: null,
      };

      const sanitized = stripUndefined(input);

      // Verify attendantCoToken is omitted
      expect('attendantCoToken' in sanitized).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(sanitized, 'attendantCoToken')).toBe(false);
      expect(Object.keys(sanitized)).not.toContain('attendantCoToken');

      // Verify other values (including false, 0, null) are preserved
      expect(sanitized.id).toBe('Q-001');
      expect(sanitized.tokenNumber).toBe('OPD-001');
      expect(sanitized.active).toBe(true);
      expect(sanitized.priorityFlag).toBe(false);
      expect(sanitized.count).toBe(0);
      expect(sanitized.notes).toBeNull();
    });

    it('recursively strips undefined from nested objects and arrays', () => {
      const nested = {
        topLevel: 'valid',
        optionalTop: undefined,
        child: {
          subField: 'present',
          subUndefined: undefined,
          innerArray: [
            { id: 1, val: undefined },
            { id: 2, val: 'ok' },
            undefined,
          ],
        },
      };

      const result = stripUndefined(nested);

      expect('optionalTop' in result).toBe(false);
      expect(result.child.subField).toBe('present');
      expect('subUndefined' in result.child).toBe(false);
      expect(result.child.innerArray).toHaveLength(2);
      expect('val' in (result.child.innerArray[0] || {})).toBe(false);
      expect(result.child.innerArray[1]?.val).toBe('ok');
    });

    it('handles primitive values, dates, and nulls without throwing', () => {
      expect(stripUndefined(null)).toBeNull();
      expect(stripUndefined(undefined)).toBeUndefined();
      expect(stripUndefined(123)).toBe(123);
      expect(stripUndefined('hello')).toBe('hello');
      expect(stripUndefined(false)).toBe(false);

      const d = new Date();
      expect(stripUndefined(d)).toBe(d);
    });
  });

  describe('Enqueue payload for Kiosk "No, I am alone" case', () => {
    it('omits attendantCoToken when a patient chooses "No, I am alone"', () => {
      const singlePatientTokenNumber = 'OPD-101';
      const withCompanion = false; // Patient chooses "No, I am alone"
      const attendantCoToken = withCompanion ? `${singlePatientTokenNumber}-A` : undefined;

      expect(attendantCoToken).toBeUndefined();

      // Enqueue payload constructed when alone
      const alonePayload: QueueItem = {
        id: `Q-ALONE-${Date.now()}`,
        tokenNumber: singlePatientTokenNumber,
        patientPublicId: 'P-1001',
        department: 'OPD',
        priorityFlag: false,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken,
      };

      // Ensure raw object originally holds the undefined field (which breaks Firestore)
      expect('attendantCoToken' in alonePayload).toBe(true);
      expect(alonePayload.attendantCoToken).toBeUndefined();

      // Run through sanitizing path
      const sanitized = stripUndefined(alonePayload);

      // Verify field is strictly omitted from object keys
      expect('attendantCoToken' in sanitized).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(sanitized, 'attendantCoToken')).toBe(false);
      expect(Object.keys(sanitized)).not.toContain('attendantCoToken');
      expect(sanitized.tokenNumber).toBe(singlePatientTokenNumber);
      expect(sanitized.department).toBe('OPD');
      expect(sanitized.status).toBe('waiting');
      expect(sanitized.priorityFlag).toBe(false);
    });

    it('simulates Firestore validation to prove the alone payload passes after sanitization', () => {
      // Standard Firestore rejection logic when ignoreUndefinedProperties is false
      function firestoreValidator(data: Record<string, any>, path = ''): void {
        for (const [key, val] of Object.entries(data)) {
          const fieldPath = path ? `${path}.${key}` : key;
          if (val === undefined) {
            throw new Error(`Unsupported field value: undefined (field ${fieldPath})`);
          }
          if (val && typeof val === 'object' && !(val instanceof Date)) {
            firestoreValidator(val, fieldPath);
          }
        }
      }

      const alonePayload: QueueItem = {
        id: 'Q-SIM-001',
        tokenNumber: 'CRD-005',
        patientPublicId: 'P-1002',
        department: 'Cardiology',
        priorityFlag: true,
        alertMode: 'visual',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken: undefined,
      };

      // Raw payload must fail Firestore validator
      expect(() => firestoreValidator(alonePayload)).toThrow(
        'Unsupported field value: undefined (field attendantCoToken)'
      );

      // Sanitized payload passes without throwing
      const sanitized = stripUndefined(alonePayload);
      expect(() => firestoreValidator(sanitized)).not.toThrow();
    });

    it('preserves attendantCoToken when patient chooses "With Attendant / Companion"', () => {
      const tokenNumber = 'OPD-102';
      const withCompanion = true; // Patient chooses with companion
      const attendantCoToken = withCompanion ? `${tokenNumber}-A` : undefined;

      const companionPayload: QueueItem = {
        id: `Q-PAIR-${Date.now()}`,
        tokenNumber,
        patientPublicId: 'P-1003',
        department: 'OPD',
        priorityFlag: false,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken,
      };

      const sanitized = stripUndefined(companionPayload);

      expect('attendantCoToken' in sanitized).toBe(true);
      expect(sanitized.attendantCoToken).toBe('OPD-102-A');
    });

    it('enqueues via storageService and sanitizes undefined fields in memory and storage', () => {
      const aloneItem: QueueItem = {
        id: 'Q-STORAGE-ALONE',
        tokenNumber: 'ENT-007',
        patientPublicId: 'P-1004',
        department: 'ENT',
        priorityFlag: false,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken: undefined,
      };

      storageService.enqueue(aloneItem);

      const retrieved = storageService.getQueue('ENT').find((q) => q.id === aloneItem.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.tokenNumber).toBe('ENT-007');
      expect('attendantCoToken' in (retrieved || {})).toBe(false);
      expect(retrieved?.attendantCoToken).toBeUndefined();
    });
  });

  describe('Sanitizing check for all other Firestore write payloads', () => {
    it('sanitizes Patient model with optional fields', () => {
      const patient: Patient = {
        id: 'P-TEST-99',
        name: 'Test Patient',
        age: 45,
        gender: 'female',
        hasPhone: true,
        phoneNumber: undefined,
        recoveryCode: 'RECV-1111-2222-3333',
        bloodGroup: 'B+',
        drugAllergies: [],
        criticalConditions: [],
        accessibility: {
          mobility: 'standard',
          vision: 'standard',
          hearing: 'standard',
          cognitive: 'standard',
          attendant: false,
          preferredLanguage: 'en',
        },
        publicKeyHex: '04abc',
        wrappedPrivateKeyRecoveryHex: 'wrap123',
        isRevoked: undefined,
      };

      const sanitized = stripUndefined(patient);
      expect('phoneNumber' in sanitized).toBe(false);
      expect('isRevoked' in sanitized).toBe(false);
      expect(sanitized.id).toBe('P-TEST-99');
      expect(sanitized.recoveryCode).toBe('RECV-1111-2222-3333');
    });

    it('sanitizes TestReceipt with optional fields', () => {
      const receipt: TestReceipt = {
        receiptId: 'RCPT-001',
        patientPublicId: 'P-1001',
        testCode: 'LAB-CBC',
        testName: 'Complete Blood Count',
        category: 'lab',
        performedAt: new Date().toISOString(),
        issuerHospitalId: 'HOSP-01',
        issuerHospitalName: 'General Hospital',
        reportHash: 'hash123',
        sensitive: false,
        signatureHex: 'sig123',
      };

      const withUndefined = {
        ...receipt,
        extraNotes: undefined,
      };

      const sanitized = stripUndefined(withUndefined);
      expect('extraNotes' in sanitized).toBe(false);
      expect(sanitized.receiptId).toBe('RCPT-001');
    });

    it('sanitizes EncryptedRecord with optional fields', () => {
      const record: EncryptedRecord = {
        recordId: 'REC-999',
        patientPublicId: 'P-1001',
        category: 'lab',
        testCode: 'LAB-CBC',
        testName: 'Complete Blood Count',
        date: new Date().toISOString(),
        issuerHospitalId: 'HOSP-01',
        issuerHospitalName: 'General Hospital',
        ciphertextHex: 'ddeeff',
        ivHex: 'aabbcc',
        ephemeralPublicKeyJwk: { kty: 'EC', crv: 'P-256', x: '1', y: '2' },
        wrappedContentKeyHex: '112233',
        isEmergencySubset: undefined,
      };

      const sanitized = stripUndefined(record);
      expect('isEmergencySubset' in sanitized).toBe(false);
      expect(sanitized.recordId).toBe('REC-999');
    });

    it('sanitizes ChannelDoc for doctor/patient key exchange', () => {
      const channel: ChannelDoc = {
        sessionId: 'SESS-12345',
        doctorEphPubJwk: { kty: 'EC', crv: 'P-256', x: 'abc', y: 'def' },
        createdAt: new Date().toISOString(),
        expiresAt: Date.now() + 120000,
        status: 'waiting',
        patientEphPubJwk: undefined,
        ivHex: undefined,
        ciphertextHex: undefined,
        updatedAt: undefined,
      };

      const sanitized = stripUndefined(channel);
      expect('patientEphPubJwk' in sanitized).toBe(false);
      expect('ivHex' in sanitized).toBe(false);
      expect('ciphertextHex' in sanitized).toBe(false);
      expect('updatedAt' in sanitized).toBe(false);
      expect(sanitized.sessionId).toBe('SESS-12345');
      expect(sanitized.status).toBe('waiting');
    });
  });
});
