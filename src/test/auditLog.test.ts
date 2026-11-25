import { describe, it, expect, beforeEach } from 'vitest';
import { 
  recordDuplicateOverride, 
  getAuditLog, 
  verifyAuditLogIntegrity
} from '../services/auditLog';

describe('Hash-Chained Append-Only Audit Log (Phase 5 - Part A2)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should record an override into an append-only hash chain', async () => {
    const entry1 = await recordDuplicateOverride({
      patientPublicId: 'P-1005',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      reason: 'acute_change',
      doctorName: 'Dr. Rajesh Pillai',
      hospitalId: 'HOSP-DIST-01',
      priorReceiptId: 'RCP-2026-09812',
    });

    expect(entry1.index).toBe(0);
    expect(entry1.prevHash).toBe('0000000000000000000000000000000000000000000000000000000000000000');
    expect(entry1.entryHash).toHaveLength(64);

    const entry2 = await recordDuplicateOverride({
      patientPublicId: 'P-1004',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      reason: 'progression',
      doctorName: 'Dr. Rajesh Pillai',
      hospitalId: 'HOSP-DIST-01',
      priorReceiptId: 'RCP-2026-08144',
    });

    expect(entry2.index).toBe(1);
    expect(entry2.prevHash).toBe(entry1.entryHash);
    expect(entry2.entryHash).toHaveLength(64);

    const log = getAuditLog();
    expect(log).toHaveLength(2);

    const verification = await verifyAuditLogIntegrity();
    expect(verification.valid).toBe(true);
  });

  it('should detect tampering in entry data', async () => {
    await recordDuplicateOverride({
      patientPublicId: 'P-1005',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      reason: 'acute_change',
      doctorName: 'Dr. Rajesh Pillai',
      hospitalId: 'HOSP-DIST-01',
      priorReceiptId: 'RCP-2026-09812',
    });

    const log = getAuditLog();
    // Tamper with doctor reason
    log[0].reason = 'fraudulent_reason';

    const verification = await verifyAuditLogIntegrity(log);
    expect(verification.valid).toBe(false);
    expect(verification.brokenIndex).toBe(0);
    expect(verification.reason).toContain('Tamper detected');
  });

  it('should detect broken hash chaining', async () => {
    await recordDuplicateOverride({
      patientPublicId: 'P-1005',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain',
      reason: 'acute_change',
      doctorName: 'Dr. Pillai',
      hospitalId: 'HOSP-DIST-01',
      priorReceiptId: 'RCP-1',
    });
    await recordDuplicateOverride({
      patientPublicId: 'P-1004',
      testCode: 'LAB-HBA1C',
      testName: 'HbA1c',
      reason: 'progression',
      doctorName: 'Dr. Pillai',
      hospitalId: 'HOSP-DIST-01',
      priorReceiptId: 'RCP-2',
    });

    const log = getAuditLog();
    // Tamper with previous hash of entry 1
    log[1].prevHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

    const verification = await verifyAuditLogIntegrity(log);
    expect(verification.valid).toBe(false);
    expect(verification.brokenIndex).toBe(1);
    expect(verification.reason).toContain('Hash chain broken');
  });
});
