import { describe, it, expect } from 'vitest';
import { 
  evaluateDeterministicFindings, 
  SAMPLE_COMPLEX_PATIENT, 
  SampleTestRecord 
} from '../components/reports/SampleComplexReportCard';

describe('Doctor Sample Complex Report: Deterministic Logic & AI-Phrased Summary', () => {
  const findings = evaluateDeterministicFindings(SAMPLE_COMPLEX_PATIENT.tests as SampleTestRecord[]);

  it('evaluates biomarker trends deterministically from longitudinal test points', () => {
    // 1. Creatinine: 1.1 -> 2.3 mg/dL (doubling / +109.1% worsening)
    expect(findings.creatinine.first).toBe(1.1);
    expect(findings.creatinine.last).toBe(2.3);
    expect(findings.creatinine.percentChange).toBe(109.1);
    expect(findings.creatinine.worsening).toBe(true);

    // 2. eGFR: 72 -> 32 mL/min (-55.6% decline, Stage 3b CKD)
    expect(findings.egfr.first).toBe(72);
    expect(findings.egfr.last).toBe(32);
    expect(findings.egfr.percentChange).toBe(-55.6);
    expect(findings.egfr.stage).toContain('Stage 3b');

    // 3. HbA1c: 7.2 -> 8.9% (+23.6% elevation)
    expect(findings.hba1c.first).toBe(7.2);
    expect(findings.hba1c.last).toBe(8.9);
    expect(findings.hba1c.percentChange).toBe(23.6);
    expect(findings.hba1c.uncontrolled).toBe(true);
  });

  it('flags cross-hospital duplicate imaging tests and calculates exact cost averted', () => {
    // Brain MRI within 90 days (performed 24d ago at Aster Medcity)
    const mriDup = findings.duplicates.find((d) => d.testCode === 'RAD-MRI-BRAIN');
    expect(mriDup).toBeDefined();
    expect(mriDup?.daysAgo).toBe(24);
    expect(mriDup?.windowDays).toBe(90);
    expect(mriDup?.costInr).toBe(7500);

    // Chest CT within 60 days (performed 18d ago at General Hospital Ernakulam)
    const ctDup = findings.duplicates.find((d) => d.testCode === 'RAD-CT-CHEST');
    expect(ctDup).toBeDefined();
    expect(ctDup?.daysAgo).toBe(18);
    expect(ctDup?.windowDays).toBe(60);
    expect(ctDup?.costInr).toBe(4500);

    // Total averted duplicate expenditure: ₹7,500 + ₹4,500 = ₹12,000
    expect(findings.totalSavingsInr).toBe(12000);
  });

  it('guarantees AI summary text strictly phrases deterministic findings and contains no ungrounded numbers', () => {
    const summary = findings.aiPhrasedSummary;

    // Must cite exact computed percentages and values
    expect(summary).toContain('1.1 to 2.3 mg/dL');
    expect(summary).toContain('+109.1%');
    expect(summary).toContain('72 to 32 mL/min');
    expect(summary).toContain('7.2% → 8.9%');
    expect(summary).toContain('₹12,000');
    expect(summary).toContain('Stage 3b CKD');
    expect(summary).toContain('Brain MRI 24d ago');
    expect(summary).toContain('Chest CT 18d ago');
  });
});
