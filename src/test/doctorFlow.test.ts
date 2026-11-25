import { describe, it, expect } from 'vitest';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { generateRuleBasedFallbackBrief } from '../services/aiBrief';
import { Patient, TestReceipt, DecryptedRecordPayload } from '../types';

describe('Doctor Consultation & Hero Duplicate Check (Phase 3)', () => {
  const mockPatient: Patient = {
    id: 'P-1005',
    name: 'Ananya Sen',
    age: 28,
    gender: 'female',
    hasPhone: true,
    recoveryCode: 'RECV-1111-2222-3333',
    bloodGroup: 'A+',
    drugAllergies: ['Penicillin'],
    criticalConditions: ['Migraine with Aura'],
    accessibility: {
      mobility: 'standard',
      vision: 'standard',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: false,
      preferredLanguage: 'en',
    },
    publicKeyHex: '04abcdef1234567890',
    wrappedPrivateKeyRecoveryHex: 'aabbccdd',
  };

  const recentMriReceipt: TestReceipt = {
    receiptId: 'RCP-MOCK-001',
    patientPublicId: 'P-1005',
    testCode: 'RAD-MRI-BRAIN',
    testName: 'MRI Brain (Plain / Contrast)',
    category: 'radiology',
    performedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(), // 12 days ago
    issuerHospitalId: 'LAB-APEX-03',
    issuerHospitalName: 'Apex Diagnostics & Scans',
    reportHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    sensitive: false,
    signatureHex: '3045022100abc...',
  };

  const oldMriReceipt: TestReceipt = {
    receiptId: 'RCP-MOCK-002',
    patientPublicId: 'P-1005',
    testCode: 'RAD-MRI-BRAIN',
    testName: 'MRI Brain (Plain / Contrast)',
    category: 'radiology',
    performedAt: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000).toISOString(), // 100 days ago (window 90)
    issuerHospitalId: 'LAB-APEX-03',
    issuerHospitalName: 'Apex Diagnostics & Scans',
    reportHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    sensitive: false,
    signatureHex: '3045022100abc...',
  };

  const mockDecryptedRecords: DecryptedRecordPayload[] = [
    {
      recordId: 'REC-001',
      patientName: 'Ananya Sen',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      findings: 'Normal intracranial volume. No acute infarction or hemorrhage.',
      impression: 'Normal brain MRI. Minimal mucosal thickening in right maxillary sinus.',
      prescribingDoctor: 'Dr. Meera Nambiar',
      reportedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      recordId: 'REC-002',
      patientName: 'Ananya Sen',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      findings: 'Normal glycated hemoglobin.',
      impression: 'HbA1c 5.4% (Optimal glycemic control)',
      prescribingDoctor: 'Dr. Rajesh K',
      reportedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  it('1. Offline duplicate check: detects duplicate when ordering Brain MRI within 90-day window', () => {
    const testToOrder = 'RAD-MRI-BRAIN';
    const rule = DUPLICATE_RULES[testToOrder];
    expect(rule).toBeDefined();
    expect(rule.recencyDays).toBe(90);

    const daysAgo = Math.round(
      (Date.now() - new Date(recentMriReceipt.performedAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    expect(daysAgo).toBe(12);

    const isDuplicate = daysAgo <= rule.recencyDays;
    expect(isDuplicate).toBe(true);
    expect(rule.estCostInr).toBe(4500);
  });

  it('2. Offline duplicate check: does NOT flag duplicate when test was performed outside recency window', () => {
    const testToOrder = 'RAD-MRI-BRAIN';
    const rule = DUPLICATE_RULES[testToOrder];

    const daysAgo = Math.round(
      (Date.now() - new Date(oldMriReceipt.performedAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    expect(daysAgo).toBe(100);

    const isDuplicate = daysAgo <= rule.recencyDays;
    expect(isDuplicate).toBe(false);
  });

  it('3. Offline duplicate check: does NOT flag duplicate for an unperformed diagnostic test', () => {
    const testToOrder = 'RAD-CT-CHEST'; // Not on patient card
    const hasReceipt = [recentMriReceipt].some((r) => r.testCode === testToOrder);
    expect(hasReceipt).toBe(false);
  });

  it('4. AI clinical brief rule-based fallback: generates structured decision support with disclaimer', () => {
    const brief = generateRuleBasedFallbackBrief(
      mockPatient,
      mockDecryptedRecords,
      [recentMriReceipt]
    );

    expect(brief).toBeDefined();
    // 1. Chronic conditions & allergies
    expect(brief.chronic_conditions_allergies.some((s) => s.includes('Penicillin'))).toBe(true);
    expect(brief.chronic_conditions_allergies.some((s) => s.includes('Migraine with Aura'))).toBe(true);
    expect(brief.chronic_conditions_allergies.length).toBeLessThanOrEqual(3);

    // 2. Lab trends
    expect(brief.lab_trends.length).toBeGreaterThan(0);
    expect(brief.lab_trends.length).toBeLessThanOrEqual(3);
    expect(brief.lab_trends[0]).toContain('HbA1c');

    // 3. Recent scans (minimized without facility names per A8)
    expect(brief.recent_scans.length).toBeGreaterThan(0);
    expect(brief.recent_scans.length).toBeLessThanOrEqual(3);
    expect(brief.recent_scans[0]).toContain('RAD-MRI-BRAIN');

    // 4. Duplicate warnings
    expect(brief.duplicate_warnings.length).toBeGreaterThan(0);
    expect(brief.duplicate_warnings[0]).toContain('MRI Brain');

    // 5. Mandatory disclaimer
    expect(brief.notice).toContain('Decision-support only, no diagnosis');
  });
});
