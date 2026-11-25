import { describe, it, expect, beforeEach } from 'vitest';
import { 
  issueDiagnosticReceiptAndRecord, 
  verifyReceipt, 
  decryptRecordPayload,
  derivePinWrappingKey,
  unwrapPrivateKey,
  hexToBytes
} from '../crypto/core';
import { HOSPITALS } from '../config/hospitals';
import { DEMO_ONLY_HOSPITAL_PRIVATE_KEYS } from '../config/DEMO_ONLY_hospital_keys';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { storageService } from '../services/storage';
import { Patient, TestReceipt } from '../types';

describe('Diagnostic Issuance & End-to-End Hero Duplicate Catching (Phase 4 - Item 8)', () => {
  let testPatient: Patient;
  const hospital = HOSPITALS[0]; // District General Hospital
  const privateKeyJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS[hospital.id];

  beforeEach(async () => {
    localStorage.clear();
    await storageService.initStorage(true);
    const patients = storageService.getPatients();
    testPatient = patients[0]; // Kalyani Amma (P-1001)
  });

  it('should issue a valid hospital-signed lab receipt and encrypt clinical findings to patient key', async () => {
    const { receipt, record } = await issueDiagnosticReceiptAndRecord({
      patient: testPatient,
      issuerHospital: hospital,
      hospitalPrivateKeyJwk: privateKeyJwk,
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      findings: 'Automated HPLC assay: HbA1c 7.4%.',
      impression: 'Suboptimal glycemic control.',
      prescribingDoctor: 'Dr. S. Nambiar',
      values: { 'HbA1c (%)': '7.4' },
    });

    expect(receipt.receiptId).toMatch(/^REC-/);
    expect(receipt.patientPublicId).toBe(testPatient.id);
    expect(receipt.testCode).toBe('LAB-HBA1C');
    expect(receipt.issuerHospitalId).toBe(hospital.id);
    expect(receipt.signatureHex).toBeDefined();
    expect(receipt.signatureHex.length).toBeGreaterThan(64);

    // 1. Verify offline signature
    const isValidSignature = await verifyReceipt(receipt, hospital.publicKeyJwk);
    expect(isValidSignature).toBe(true);

    // 2. Central storage receives only ciphertext
    expect(record.ciphertextHex).toBeDefined();
    expect(record.ciphertextHex).not.toContain('7.4%');
    expect(record.ciphertextHex).not.toContain('Suboptimal');

    // 3. Decrypt using patient's PIN-derived private key
    const cardStore = storageService.getCardStore(testPatient.id)!;
    const pin = storageService.getDemoPin(testPatient.id);
    const wrappingKey = await derivePinWrappingKey(
      pin,
      cardStore.cardSecretHex,
      hexToBytes(cardStore.saltHex),
      cardStore.iterations
    );
    const [ivHex, wrappedHex] = cardStore.wrappedPrivateKeyPinHex.includes(':')
      ? cardStore.wrappedPrivateKeyPinHex.split(':')
      : [cardStore.wrappedPrivateKeyPinHex.slice(0, 24), cardStore.wrappedPrivateKeyPinHex.slice(24)];
    const privateKey = await unwrapPrivateKey(wrappedHex, ivHex, wrappingKey, 'deriveKey');

    const decrypted = await decryptRecordPayload(record, privateKey);
    expect(decrypted.patientName).toBe(testPatient.name);
    expect(decrypted.findings).toContain('HbA1c 7.4%');
    expect(decrypted.values?.['HbA1c (%)']).toBe('7.4');
  });

  it('should issue a signed radiology scan receipt and verify offline', async () => {
    const apexLab = HOSPITALS[2]; // Apex Diagnostics
    const apexKey = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS[apexLab.id];

    const { receipt } = await issueDiagnosticReceiptAndRecord({
      patient: testPatient,
      issuerHospital: apexLab,
      hospitalPrivateKeyJwk: apexKey,
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      category: 'radiology',
      findings: 'Symmetrical cerebral hemispheres. No acute hemorrhage.',
      impression: 'Normal Brain MRI.',
      prescribingDoctor: 'Dr. Maya Raman',
      values: { Protocol: 'Axial T1, T2, FLAIR' },
    });

    expect(receipt.category).toBe('radiology');
    const isValid = await verifyReceipt(receipt, apexLab.publicKeyJwk);
    expect(isValid).toBe(true);
  });

  it('hero end-to-end: lab issues a receipt, then doctor duplicate check catches it on later order', async () => {
    // Patient has no recent HbA1c yet
    const existingReceipts = storageService.getReceipts(testPatient.id);
    const existingHbA1c = existingReceipts.filter((r) => r.testCode === 'LAB-HBA1C');
    expect(existingHbA1c.length).toBe(0);

    // 1. Lab issues a fresh HbA1c receipt
    const { receipt, record } = await issueDiagnosticReceiptAndRecord({
      patient: testPatient,
      issuerHospital: hospital,
      hospitalPrivateKeyJwk: privateKeyJwk,
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      findings: 'HbA1c 7.1%',
      impression: 'Stable glycemic status',
      prescribingDoctor: 'Dr. S. Nambiar',
    });

    storageService.addReceipt(receipt);
    storageService.addEncryptedRecord(record);

    // 2. Doctor later evaluates patient and selects LAB-HBA1C to order
    const updatedReceipts = storageService.getReceipts(testPatient.id);
    const matchingReceipt = updatedReceipts.find((r) => r.testCode === 'LAB-HBA1C');
    expect(matchingReceipt).toBeDefined();

    const rule = DUPLICATE_RULES['LAB-HBA1C'];
    const performedAt = new Date(matchingReceipt!.performedAt).getTime();
    const daysAgo = Math.floor((Date.now() - performedAt) / (1000 * 60 * 60 * 24));

    // Duplicate condition: within recencyDays (90 days for HbA1c)
    const isDuplicate = daysAgo <= rule.recencyDays;
    expect(isDuplicate).toBe(true);
    expect(daysAgo).toBe(0);
    expect(rule.estCostInr).toBe(550);
  });

  it('should detect tampering in issued receipts', async () => {
    const { receipt } = await issueDiagnosticReceiptAndRecord({
      patient: testPatient,
      issuerHospital: hospital,
      hospitalPrivateKeyJwk: privateKeyJwk,
      testCode: 'LAB-CBC',
      testName: 'Complete Blood Count',
      category: 'lab',
      findings: 'Normal',
      impression: 'Normal',
      prescribingDoctor: 'Dr. Test',
    });

    // Tamper with reportHash
    const tamperedReceipt: TestReceipt = {
      ...receipt,
      reportHash: '0000000000000000000000000000000000000000000000000000000000000000',
    };

    const isValid = await verifyReceipt(tamperedReceipt, hospital.publicKeyJwk);
    expect(isValid).toBe(false);
  });
});
