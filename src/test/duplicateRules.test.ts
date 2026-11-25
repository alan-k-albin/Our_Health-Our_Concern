import { describe, it, expect } from 'vitest';
import { DUPLICATE_RULES, CLINICAL_VALIDATION_DISCLAIMER } from '../config/duplicateRules';

describe('Duplicate Rules Configuration', () => {
  it('should explicitly mark all rules with clinician validation disclaimer', () => {
    for (const [code, rule] of Object.entries(DUPLICATE_RULES)) {
      expect(rule.testCode).toBe(code);
      expect(rule.clinicalNote).toContain(CLINICAL_VALIDATION_DISCLAIMER);
      expect(rule.recencyDays).toBeGreaterThan(0);
      expect(rule.estCostInr).toBeGreaterThan(0);
    }
  });

  it('should include Brain MRI with 90-day recency window and INR 4500 estimated cost', () => {
    const mri = DUPLICATE_RULES['RAD-MRI-BRAIN'];
    expect(mri).toBeDefined();
    expect(mri.recencyDays).toBe(90);
    expect(mri.estCostInr).toBe(4500);
  });

  it('should include HbA1c with 90-day recency window', () => {
    const hba1c = DUPLICATE_RULES['LAB-HBA1C'];
    expect(hba1c).toBeDefined();
    expect(hba1c.recencyDays).toBe(90);
  });
});
