import { describe, it, expect } from 'vitest';
import { SEED_PATIENTS, SEED_RECEIPTS, SEED_ENCRYPTED_RECORDS, SEED_QUEUE_ITEMS } from '../data/seedData';
import { HOSPITALS, HOSPITAL_REGISTRY } from '../config/hospitals';
import { storageService } from '../services/storage';
import { isConnected } from '../services/firebase';

describe('Seed Data Integrity (P0 Item 1)', () => {
  it('should seed exactly 3 hospitals with valid ECDSA P-256 public keys', () => {
    expect(HOSPITALS).toHaveLength(3);
    expect(HOSPITAL_REGISTRY.has('HOSP-DIST-01')).toBe(true);
    expect(HOSPITAL_REGISTRY.has('HOSP-TALUK-02')).toBe(true);
    expect(HOSPITAL_REGISTRY.has('LAB-APEX-03')).toBe(true);

    for (const h of HOSPITALS) {
      expect(h.publicKeyJwk.kty).toBe('EC');
      expect(h.publicKeyJwk.crv).toBe('P-256');
      expect(h.publicKeyJwk.x).toBeDefined();
      expect(h.publicKeyJwk.y).toBeDefined();
    }
  });

  it('should seed exactly 5 synthetic patients matching specific accessibility and demographic personas', () => {
    expect(SEED_PATIENTS).toHaveLength(5);

    // 1. 70-year-old widow with wheelchair and no phone
    const widow = SEED_PATIENTS.find((p) => p.name === 'Kalyani Amma');
    expect(widow).toBeDefined();
    expect(widow?.age).toBe(70);
    expect(widow?.hasPhone).toBe(false);
    expect(widow?.accessibility.mobility).toBe('wheelchair');
    expect(widow?.accessibility.attendant).toBe(true);
    expect(widow?.accessibility.preferredLanguage).toBe('ml');

    // 2. Low-vision patient (Ramesh Verma)
    const lowVision = SEED_PATIENTS.find((p) => p.accessibility.vision === 'low-vision');
    expect(lowVision).toBeDefined();
    expect(lowVision?.name).toBe('Ramesh Verma');
    expect(lowVision?.age).toBe(64);

    // 3. Deaf patient (Priya Nair)
    const deaf = SEED_PATIENTS.find((p) => p.accessibility.hearing === 'deaf');
    expect(deaf).toBeDefined();
    expect(deaf?.name).toBe('Priya Nair');

    // 4. Diabetic routine patient (Rajesh Kumar)
    const diabetic = SEED_PATIENTS.find((p) => p.name === 'Rajesh Kumar');
    expect(diabetic).toBeDefined();

    // 5. Patient with recent Brain MRI (Ananya Sen)
    const mriPatient = SEED_PATIENTS.find((p) => p.name === 'Ananya Sen');
    expect(mriPatient).toBeDefined();
  });

  it('should have a recent Brain MRI signed receipt for Ananya Sen from Apex Diagnostics within 90 days', () => {
    const mriReceipt = SEED_RECEIPTS.find(
      (r) => r.patientPublicId === 'P-1005' && r.testCode === 'RAD-MRI-BRAIN'
    );
    expect(mriReceipt).toBeDefined();
    expect(mriReceipt?.issuerHospitalId).toBe('LAB-APEX-03');
    expect(mriReceipt?.signatureHex).toBeDefined();

    const performedDate = new Date(mriReceipt!.performedAt);
    const daysAgo = (Date.now() - performedDate.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysAgo).toBeLessThan(90);
    expect(daysAgo).toBeGreaterThanOrEqual(0);
  });

  it('should ensure all encrypted records contain valid ciphertext and IV structure', () => {
    expect(SEED_ENCRYPTED_RECORDS.length).toBeGreaterThan(0);
    for (const rec of SEED_ENCRYPTED_RECORDS) {
      expect(rec.ciphertextHex).toBeDefined();
      expect(rec.ivHex).toBeDefined();
      expect(rec.ephemeralPublicKeyJwk.crv).toBe('P-256');
    }
  });

  it('should ensure priority queue has wheelchair senior patient prioritized', () => {
    const priorityItem = SEED_QUEUE_ITEMS.find((q) => q.patientPublicId === 'P-1001');
    expect(priorityItem).toBeDefined();
    expect(priorityItem?.priorityFlag).toBe(true);
    expect(priorityItem?.attendantCoToken).toBeDefined();
  });

  it('Part E3: resetDemoData should re-initialize clean synthetic seed and restore all 5 personas', async () => {
    await storageService.initStorage();
    const initialPatients = storageService.getPatients();
    expect(initialPatients.length).toBeGreaterThanOrEqual(5);

    // Call resetDemoData
    await storageService.resetDemoData();
    const restoredPatients = storageService.getPatients();
    expect(restoredPatients).toHaveLength(5);
    const names = restoredPatients.map((p) => p.name);
    expect(names).toContain('Kalyani Amma');
    expect(names).toContain('Ramesh Verma');
    expect(names).toContain('Priya Nair');
    expect(names).toContain('Rajesh Kumar');
    expect(names).toContain('Ananya Sen');

    // Verify receipts restored
    const receipts = storageService.getReceipts('P-1005');
    expect(receipts.some((r) => r.testCode === 'RAD-MRI-BRAIN')).toBe(true);
  });

  it('Part E3: should properly expose offline mode indicator status', () => {
    // isConnected is a boolean indicating Firebase connection status (false in unit tests / offline mode)
    expect(typeof isConnected).toBe('boolean');
  });
});
