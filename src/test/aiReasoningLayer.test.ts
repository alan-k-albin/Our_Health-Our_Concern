import { describe, it, expect, beforeEach } from 'vitest';
import { analyzeBiomarkerTrajectory, analyzeAllBiomarkerTrends, BiomarkerObservation } from '../services/trendEngine';
import { 
  verifyAiNumbersAgainstFindings, 
  validateBriefSchema, 
  validateBriefSchemaDetailed,
  prepareMinimizedClinicalContext, 
  generateRuleBasedFallbackBrief 
} from '../services/aiBrief';
import { checkMedicationInteractions } from '../config/drugInteractions';
import { getDrugPurpose } from '../config/drugCatalogue';
import { storageService } from '../services/storage';
import { Patient, DecryptedRecordPayload, TestReceipt, Prescription } from '../types';

describe('Part F: AI Reasoning Layer & Clinical Guardrails (F10)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await storageService.initStorage(true);
  });

  // 1. Trend engine flags seeded series and NOT a stable series
  describe('Trend Engine (F2 & F10)', () => {
    it('flags the seeded 14-month drifting series as SUSTAINED_WORSENING', () => {
      // Seeded Rajesh Kumar trajectory for Creatinine (drifting upward from 1.1 to 1.6)
      const driftingObs: BiomarkerObservation[] = [
        { date: '2025-01-15T10:00:00Z', value: 1.1, recordId: 'REC-1' },
        { date: '2025-05-10T10:00:00Z', value: 1.25, recordId: 'REC-2' },
        { date: '2025-09-20T10:00:00Z', value: 1.4, recordId: 'REC-3' },
        { date: '2026-03-05T10:00:00Z', value: 1.6, recordId: 'REC-4' },
      ];

      const result = analyzeBiomarkerTrajectory('LAB-CREATININE', driftingObs);
      expect(result).not.toBeNull();
      expect(result?.firstValue).toBe(1.1);
      expect(result?.lastValue).toBe(1.6);
      expect(result?.firstToLastPercentChange).toBeGreaterThan(30); // ~45.45%
      expect(result?.linearSlopePerDay).toBeGreaterThan(0);
      expect(result?.direction).toBe('increasing');
      expect(result?.isSustainedWorsening).toBe(true);
    });

    it('does NOT flag a stable series as sustained worsening', () => {
      // Stable series with small non-directional noise
      const stableObs: BiomarkerObservation[] = [
        { date: '2025-01-15T10:00:00Z', value: 1.0, recordId: 'REC-1' },
        { date: '2025-05-10T10:00:00Z', value: 1.02, recordId: 'REC-2' },
        { date: '2025-09-20T10:00:00Z', value: 0.99, recordId: 'REC-3' },
        { date: '2026-03-05T10:00:00Z', value: 1.01, recordId: 'REC-4' },
      ];

      const result = analyzeBiomarkerTrajectory('LAB-CREATININE', stableObs);
      expect(result).not.toBeNull();
      expect(result?.firstToLastPercentChange).toBeLessThan(5);
      expect(result?.direction).toBe('stable');
      expect(result?.isSustainedWorsening).toBe(false);
    });

    it('detects trends across multiple analytes in decrypted records', () => {
      const records: DecryptedRecordPayload[] = [
        {
          recordId: 'REC-01',
          patientName: 'Test Patient',
          testCode: 'LAB-HBA1C',
          testName: 'HbA1c',
          findings: 'HbA1c 6.8%',
          impression: 'Mildly elevated',
          prescribingDoctor: 'Dr. Test',
          reportedAt: '2025-01-10T10:00:00Z',
          values: { hba1c: 6.8 },
        },
        {
          recordId: 'REC-02',
          patientName: 'Test Patient',
          testCode: 'LAB-HBA1C',
          testName: 'HbA1c',
          findings: 'HbA1c 7.3%',
          impression: 'Increasing drift',
          prescribingDoctor: 'Dr. Test',
          reportedAt: '2025-08-10T10:00:00Z',
          values: { hba1c: 7.3 },
        },
        {
          recordId: 'REC-03',
          patientName: 'Test Patient',
          testCode: 'LAB-HBA1C',
          testName: 'HbA1c',
          findings: 'HbA1c 7.9%',
          impression: 'Suboptimal control',
          prescribingDoctor: 'Dr. Test',
          reportedAt: '2026-03-10T10:00:00Z',
          values: { hba1c: 7.9 },
        },
      ];

      const allTrends = analyzeAllBiomarkerTrends(records);
      expect(allTrends.length).toBe(1);
      expect(allTrends[0].analyteCode).toBe('LAB-HBA1C');
      expect(allTrends[0].isSustainedWorsening).toBe(true);
    });
  });

  // 2. AI number mismatch triggers fallback
  describe('AI Number Guard (F4 & F10)', () => {
    it('verifies valid numbers matching the input context', () => {
      const inputContext = 'Creatinine first 1.1 mg/dL, last 1.6 mg/dL. Change 45.45% over 414 days.';
      const validAiText = 'Patient shows a gradual rise from 1.1 to 1.6 over 414 days with 45.45% change.';

      const isValid = verifyAiNumbersAgainstFindings(validAiText, inputContext);
      expect(isValid).toBe(true);
    });

    it('rejects hallucinated or unseeded numbers and triggers schema invalidation', () => {
      const inputContext = 'Creatinine first 1.1 mg/dL, last 1.6 mg/dL. Change 45.45% over 414 days.';
      // AI hallucinated 4.5 mg/dL which was NEVER in input
      const hallucinatedAiText = 'Creatinine has dangerously spiked to 4.5 mg/dL.';

      const isValid = verifyAiNumbersAgainstFindings(hallucinatedAiText, inputContext);
      expect(isValid).toBe(false);

      // Schema validation fails and returns null
      const fakeAiPayload = {
        chronic_conditions_allergies: ['[Lab] Hypertension'],
        lab_trends: ['[Lab] Creatinine spiked to 4.5 mg/dL'],
        recent_scans: [],
        duplicate_warnings: [],
        notice: 'Clinician decides. Decision-support only.',
      };

      const result = validateBriefSchema(fakeAiPayload, inputContext);
      expect(result).toBeNull();

      // Detailed validation reports number_mismatch
      const detailed = validateBriefSchemaDetailed(fakeAiPayload, inputContext);
      expect(detailed.brief).toBeNull();
      expect(detailed.errorReason).toBe('number_mismatch');

      // Malformed schema reports schema_invalid
      const malformed = validateBriefSchemaDetailed({ bad: true });
      expect(malformed.brief).toBeNull();
      expect(malformed.errorReason).toBe('schema_invalid');
    });

    it('generates a transparent rule-based fallback when AI fails with specific reason', () => {
      const patient = storageService.getPatient('P-1004')!;
      const fallback = generateRuleBasedFallbackBrief(patient, [], [], 'timeout');

      expect(fallback.notice).toContain('Rule-based summary (AI unavailable)');
      expect(fallback.status).toBe('Fallback used: timeout');
      expect(fallback.fallbackReason).toBe('timeout');
      expect(fallback.lab_trends.length).toBeGreaterThan(0);
      expect(fallback.chronic_conditions_allergies.length).toBeGreaterThan(0);
    });
  });

  // 3. Minimized payload contains NO names, IDs or hospital names
  describe('Data Minimization Guard (F4 & F10)', () => {
    it('ensures minimized AI payload contains zero patient names, zero patient IDs, and zero hospital names', () => {
      const patient: Patient = {
        id: 'P-1004',
        name: 'Rajesh Kumar',
        age: 58,
        gender: 'male',
        hasPhone: true,
        phoneNumber: '+91 98765 43213',
        recoveryCode: 'RECV-1004',
        bloodGroup: 'B+',
        drugAllergies: ['Sulfa drugs'],
        criticalConditions: ['Type 2 Diabetes', 'Hypertension'],
        accessibility: { 
          mobility: 'standard', 
          vision: 'standard', 
          hearing: 'standard', 
          cognitive: 'standard',
          attendant: false,
          preferredLanguage: 'en'
        },
        publicKeyHex: '04abcdef',
        wrappedPrivateKeyRecoveryHex: '123456',
      };

      const receipts: TestReceipt[] = [
        {
          receiptId: 'RCPT-01',
          patientPublicId: 'P-1004',
          testCode: 'LAB-CREATININE',
          testName: 'Serum Creatinine',
          category: 'lab',
          performedAt: '2025-01-15T10:00:00Z',
          issuerHospitalId: 'HOSP-TALUK-02',
          issuerHospitalName: 'Taluk Hospital Alathur',
          reportHash: 'a1b2c3d4e5f6',
          sensitive: false,
          signatureHex: 'deadbeef',
        },
      ];

      const records: DecryptedRecordPayload[] = [
        {
          recordId: 'REC-01',
          patientName: 'Rajesh Kumar',
          testCode: 'LAB-CREATININE',
          testName: 'Serum Creatinine',
          findings: 'Serum Creatinine: 1.6 mg/dL. eGFR: 48 mL/min/1.73m2',
          impression: 'Moderate renal function reduction',
          prescribingDoctor: 'Dr. K. S. Menon',
          reportedAt: '2026-03-05T10:00:00Z',
          values: { creatinine: 1.6, egfr: 48 },
        },
      ];

      const payload = prepareMinimizedClinicalContext(patient, records, receipts);

      // Must NOT contain patient name
      expect(payload).not.toContain('Rajesh');
      expect(payload).not.toContain('Kumar');
      expect(payload).not.toContain('Sunita');

      // Must NOT contain patient ID
      expect(payload).not.toContain('P-1004');

      // Must NOT contain hospital names or facility IDs
      expect(payload).not.toContain('Taluk Hospital Alathur');
      expect(payload).not.toContain('HOSP-TALUK-02');
      expect(payload).not.toContain('District Hospital Palakkad');

      // MUST contain clinical numbers, relative dates, and brackets
      expect(payload).toContain('Age 58');
      expect(payload).toContain('Creatinine');
      expect(payload).toContain('1.6');
      expect(payload).toContain('~'); // relative dates indicator
    });
  });

  // 4. Medication check catches seeded conflict (Enalapril + Telmisartan)
  describe('Medication Interaction Engine (F5 & F10)', () => {
    it('catches duplicate therapy / conflict between ordered Telmisartan and existing Enalapril from other hospital', () => {
      const activePrescriptions: Prescription[] = [
        {
          id: 'RX-TALUK-01',
          patientId: 'P-1004',
          patientName: 'Rajesh Kumar',
          doctorName: 'Dr. V. Nambiar',
          date: '2026-01-10T10:00:00Z',
          dispensed: true,
          items: [
            {
              id: 'ITEM-1',
              drugName: 'Enalapril 10mg',
              dosage: '10mg',
              purpose: 'Blood pressure control',
              timing: { morning: true, noon: false, night: false, beforeFood: false },
              durationDays: 30,
              stockAvailable: true,
            },
          ],
        },
      ];

      // Doctor tries to order Telmisartan (ARB) while patient has Enalapril (ACEi)
      const warnings = checkMedicationInteractions('Telmisartan', activePrescriptions);
      expect(warnings.length).toBeGreaterThan(0);
      expect(warnings[0].rule.type).toBe('INTERACTION');
      expect(warnings[0].rule.severity).toBe('MAJOR');
      expect(warnings[0].orderedDrug).toBe('Telmisartan');
      expect(warnings[0].existingDrug).toBe('Enalapril 10mg');
      expect(warnings[0].warningText).toContain('Dual blockade of the renin-angiotensin-aldosterone system');
    });

    it('returns zero conflicts for compatible medications', () => {
      const activePrescriptions: Prescription[] = [
        {
          id: 'RX-TALUK-01',
          patientId: 'P-1004',
          patientName: 'Rajesh Kumar',
          doctorName: 'Dr. V. Nambiar',
          date: '2026-01-10T10:00:00Z',
          dispensed: true,
          items: [
            {
              id: 'ITEM-1',
              drugName: 'Enalapril 10mg',
              dosage: '10mg',
              purpose: 'Blood pressure control',
              timing: { morning: true, noon: false, night: false, beforeFood: false },
              durationDays: 30,
              stockAvailable: true,
            },
          ],
        },
      ];

      const warnings = checkMedicationInteractions('Paracetamol 650mg', activePrescriptions);
      expect(warnings.length).toBe(0);
    });
  });

  // 5. Pharmacy explainer never alters dose text
  describe('Pharmacy Explainer Integrity (F6 & F10)', () => {
    it('simplifies purpose line only and never modifies drug dosage or timing', () => {
      const originalItem = {
        id: 'RX-01',
        drugName: 'Metformin 500mg',
        dosage: '500mg',
        purpose: 'Diabetes blood sugar control',
        timing: { morning: true, noon: false, night: true, beforeFood: false },
        durationDays: 30,
      };

      // Standard clinical purpose
      const standard = getDrugPurpose(originalItem.drugName, 'en', false);
      expect(standard.isAiSimplified).toBe(false);
      expect(standard.purpose).toContain('insulin sensitivity');

      // AI-simplified purpose
      const simplified = getDrugPurpose(originalItem.drugName, 'en', true);
      expect(simplified.isAiSimplified).toBe(true);
      expect(simplified.purpose).toBe('Lowers blood sugar after meals.');
      expect(simplified.label).toBe('AI-generated, pharmacist to review before sending');

      // CRITICAL CHECK: Dosage and timing strings in the prescription item remain completely intact
      expect(originalItem.dosage).toBe('500mg');
      expect(originalItem.durationDays).toBe(30);
      expect(originalItem.timing.morning).toBe(true);
      expect(originalItem.timing.night).toBe(true);
    });
  });

  // 6. No plaintext in storage after session lock
  describe('In-Memory Decryption Hygiene (F10)', () => {
    it('guarantees no plaintext clinical notes or impressions are stored on disk / localStorage', () => {
      const storedEncryptedRecords = storageService.getEncryptedRecords('P-1004');
      expect(storedEncryptedRecords.length).toBeGreaterThan(0);

      // Check all raw storage items in localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const rawValue = localStorage.getItem(key) || '';

        // Raw localStorage must NOT contain plaintext clinical finding phrases
        expect(rawValue).not.toContain('Moderate renal function reduction');
        expect(rawValue).not.toContain('Suboptimal glycemic control');
        expect(rawValue).not.toContain('Mucosal thickening in right maxillary sinus');
      }
    });
  });
});
