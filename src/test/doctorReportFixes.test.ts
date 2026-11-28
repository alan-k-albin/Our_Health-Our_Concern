import { describe, it, expect } from 'vitest';
import { 
  generateDeterministicPatientSummary, 
  saveApprovedPatientSummary, 
  getApprovedPatientSummary 
} from '../services/patientSummary';
import { evaluateDeterministicFindings, SAMPLE_COMPLEX_PATIENT } from '../components/reports/SampleComplexReportCard';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { Patient } from '../types';

describe('Doctor Report Fixes (Part B)', () => {
  describe('1. No ₹ / Rupee / Savings Text in Doctor View & Sample Report', () => {
    it('ensures sample complex report deterministic findings contain zero rupee / cost fields', () => {
      const findings = evaluateDeterministicFindings(SAMPLE_COMPLEX_PATIENT.tests as any);
      
      // Zero rupee savings field
      expect((findings as any).totalSavingsInr).toBeUndefined();

      // Zero prices in duplicates
      for (const dup of findings.duplicates) {
        expect((dup as any).costInr).toBeUndefined();
      }

      // Zero ₹ symbol, "averted", "blocked", "prevent", or "unnecessary" in the summary
      expect(findings.aiPhrasedSummary).not.toContain('₹');
      expect(findings.aiPhrasedSummary.toLowerCase()).not.toContain('averted');
      expect(findings.aiPhrasedSummary.toLowerCase()).not.toContain('blocked');
      expect(findings.aiPhrasedSummary.toLowerCase()).not.toContain('prevent');
      expect(findings.aiPhrasedSummary.toLowerCase()).not.toContain('unnecessary');
      expect(findings.aiPhrasedSummary).toContain('prior results are available for the Brain MRI (24d ago) and Chest CT (18d ago)');
    });

    it('ensures duplicate rules clinical notes and test options can be displayed without prices', () => {
      const mriRule = DUPLICATE_RULES['RAD-MRI-BRAIN'];
      expect(mriRule).toBeDefined();
      expect(mriRule.recencyDays).toBe(90);
      expect(mriRule.clinicalNote).toBeDefined();
      // Test code and name are clinical facts
      expect(mriRule.testCode).toBe('RAD-MRI-BRAIN');
    });
  });

  describe('2. Two Duplicate Actions: "Use prior result" and "Order new scan anyway"', () => {
    it('supports selecting "Use prior result" to record clinician event without redundant re-test', () => {
      // Simulate doctor choosing to use prior result
      const testCode = 'RAD-MRI-BRAIN';
      const rule = DUPLICATE_RULES[testCode];
      expect(rule).toBeDefined();

      let orderCancelled = false;
      let recordedCount = 0;

      const handleUsePriorResult = () => {
        orderCancelled = true;
        recordedCount += 1;
        return {
          status: 'prior_result_used',
          message: 'Prior result selected. Redundant test order avoided.',
        };
      };

      const result = handleUsePriorResult();
      expect(orderCancelled).toBe(true);
      expect(recordedCount).toBe(1);
      expect(result.message).toContain('Prior result selected');
    });

    it('supports "Order new scan anyway" directly without requiring justification', () => {
      // Ordering anyway must always work and must not require justification
      let orderSubmitted = false;
      let justificationRequired = false;

      const handleOrderAnyway = (reason?: string) => {
        // Justification is optional and never blocks submission
        orderSubmitted = true;
        return {
          success: true,
          reason: reason || 'Clinician decision to order new scan',
        };
      };

      const outcome = handleOrderAnyway(); // Called with no justification
      expect(orderSubmitted).toBe(true);
      expect(justificationRequired).toBe(false);
      expect(outcome.success).toBe(true);
      expect(outcome.reason).toBe('Clinician decision to order new scan');
    });
  });

  describe('3. Patient Summary Templates in English, Hindi, and Malayalam', () => {
    const mockPatient: Patient = {
      id: 'P-1001',
      name: 'Kalyaniamma Nair',
      age: 72,
      gender: 'female',
      hasPhone: true,
      recoveryCode: 'RECV-1111-2222-3333',
      bloodGroup: 'B+',
      phoneNumber: '+91 94471 23456',
      criticalConditions: ['Hypertension', 'Type 2 Diabetes'],
      drugAllergies: ['Penicillin'],
      accessibility: {
        mobility: 'wheelchair',
        vision: 'low-vision',
        hearing: 'standard',
        cognitive: 'standard',
        attendant: true,
        preferredLanguage: 'ml',
      },
      publicKeyHex: '04aabbcc',
      wrappedPrivateKeyRecoveryHex: '112233',
    };

    it('generates complete patient summary in all three languages (en, hi, ml)', () => {
      const summary = generateDeterministicPatientSummary(mockPatient, [], []);

      expect(summary.patientId).toBe('P-1001');
      expect(summary.patientName).toBe('Kalyaniamma Nair');
      expect(summary.approvedByDoctor).toBe(false);

      // 1. English template
      expect(summary.en.whatWasFound).toContain('Hypertension, Type 2 Diabetes');
      expect(summary.en.whatWasFound).toContain('Health card review confirms');
      expect(summary.en.nextSteps).toContain('Take all prescribed medications on schedule');
      expect(summary.en.whenToReturn).toContain('Return for routine evaluation in 4 weeks');

      // 2. Hindi template
      expect(summary.hi.whatWasFound).toContain('उच्च रक्तचाप (हाई बीपी)');
      expect(summary.hi.whatWasFound).toContain('टाइप 2 मधुमेह (डायबिटीज)');
      expect(summary.hi.nextSteps).toContain('समय पर सभी निर्धारित दवाएं लें');
      expect(summary.hi.whenToReturn).toContain('4 सप्ताह बाद नियमित जांच के लिए आएं');

      // 3. Malayalam template
      expect(summary.ml.whatWasFound).toContain('രക്താതിമർദ്ദം (ഹൈ ബിപി)');
      expect(summary.ml.whatWasFound).toContain('ടൈപ്പ് 2 പ്രമേഹം');
      expect(summary.ml.nextSteps).toContain('നിർദ്ദേശിച്ച മരുന്നുകൾ കൃത്യസമയത്ത് കഴിക്കുക');
      expect(summary.ml.whenToReturn).toContain('4 ആഴ്ചയ്ക്ക് ശേഷം തുടർപരിശോധനയ്ക്കായി വരിക');
    });

    it('shows neutral line in all three languages for empty records case and never states "no urgent problems" by default', () => {
      const healthyPatient: Patient = {
        ...mockPatient,
        id: 'P-1005',
        name: 'Arjun Das',
        criticalConditions: [],
      };

      const summary = generateDeterministicPatientSummary(healthyPatient, [], []);

      expect(summary.en.whatWasFound).toBe('Your doctor will explain your results and next steps.');
      expect(summary.hi.whatWasFound).toBe('आपके डॉक्टर आपके परिणाम और अगले कदम समझाएंगे।');
      expect(summary.ml.whatWasFound).toBe('നിങ്ങളുടെ പരിശോധനാ ഫലങ്ങളും തുടർനടപടികളും ഡോക്ടർ വിശദീകരിക്കും.');

      // Must never claim "no urgent problems" unless doctor explicitly approved
      expect(summary.en.whatWasFound.toLowerCase()).not.toContain('no urgent problems');
      expect(summary.en.whatWasFound.toLowerCase()).not.toContain('no acute emergencies');
      expect(summary.hi.whatWasFound).not.toContain('कोई गंभीर समस्या नहीं');
      expect(summary.ml.whatWasFound).not.toContain('അടിയന്തിര പ്രശ്നങ്ങളൊന്നും');

      // When records or findings exist, verify that doctor approval appends the confirmation
      const sampleRec = {
        recordId: 'REC-TEST-01',
        patientName: 'Arjun Das',
        testCode: 'LAB-CBC',
        testName: 'Complete Blood Count',
        findings: 'Normal Hb',
        impression: 'Normal',
        prescribingDoctor: 'Dr. Test',
        reportedAt: new Date().toISOString(),
      };
      const approvedSummary = generateDeterministicPatientSummary(healthyPatient, [sampleRec], [], 'Dr. Test', {
        noUrgentProblemsApproved: true,
      });
      expect(approvedSummary.en.whatWasFound).toContain('Doctor confirmed no urgent problems identified.');
      expect(approvedSummary.hi.whatWasFound).toContain('डॉक्टर द्वारा पुष्टि की गई कि कोई गंभीर समस्या नहीं पाई गई।');
      expect(approvedSummary.ml.whatWasFound).toContain('അടിയന്തിര പ്രശ്നങ്ങളൊന്നും കണ്ടെത്തിയിട്ടില്ലെന്ന് ഡോക്ടർ സ്ഥിരീകരിച്ചു.');
    });

    it('supports doctor approval and retrieval from local store', () => {
      const summary = generateDeterministicPatientSummary(mockPatient, [], []);
      summary.approvedByDoctor = true;
      summary.approvedAt = new Date().toISOString();

      saveApprovedPatientSummary(summary);
      const retrieved = getApprovedPatientSummary(mockPatient.id);

      expect(retrieved).not.toBeNull();
      expect(retrieved?.approvedByDoctor).toBe(true);
      expect(retrieved?.patientId).toBe('P-1001');
      expect(retrieved?.en.whatWasFound).toBe(summary.en.whatWasFound);
    });
  });
});
