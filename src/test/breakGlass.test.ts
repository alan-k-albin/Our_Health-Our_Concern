import { describe, it, expect, beforeEach } from 'vitest';
import { breakGlassService } from '../services/breakGlassService';
import { getAuditLog, verifyAuditLogIntegrity } from '../services/auditLog';
import { Patient } from '../types';

describe('Emergency Break-Glass Service with Shamir 2-of-3 Quorum (P2 - Item 15)', () => {
  const mockPatient: Patient = {
    id: 'P-1001',
    name: 'Kalyani Amma',
    age: 72,
    gender: 'female',
    hasPhone: false,
    recoveryCode: 'RECV-1111-2222-3333',
    bloodGroup: 'B+ Rh Positive',
    drugAllergies: ['Penicillin', 'Sulfa Antibiotics'],
    criticalConditions: ['Ischemic Heart Disease', 'Type 2 Diabetes'],
    accessibility: {
      mobility: 'wheelchair',
      vision: 'standard',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: true,
      preferredLanguage: 'ml',
    },
    publicKeyHex: '04mock',
    wrappedPrivateKeyRecoveryHex: 'mock',
  };

  beforeEach(() => {
    breakGlassService.terminateSession();
  });

  it('should initialize 3 hospital officers with Shamir shares', async () => {
    const officers = await breakGlassService.getOfficersAndShares();

    expect(officers).toHaveLength(3);
    expect(officers[0].id).toBe('er_doctor');
    expect(officers[1].id).toBe('cmo');
    expect(officers[2].id).toBe('superintendent');

    for (const officer of officers) {
      expect(officer.shareHex).toBeDefined();
      expect(officer.shareHex.length).toBeGreaterThan(32);
    }
  });

  it('should activate emergency break-glass with any 2 of the 3 shares', async () => {
    const officers = await breakGlassService.getOfficersAndShares();
    const share1 = officers[0].shareHex; // ER Doctor
    const share2 = officers[1].shareHex; // CMO

    const session = await breakGlassService.activateBreakGlass({
      selectedShares: [share1, share2],
      officerNames: [officers[0].name, officers[1].name],
      patient: mockPatient,
      hospitalId: 'HOSP-DIST-01',
      emergencyReason: 'Acute cardiopulmonary arrest with unresponsiveness',
    });

    expect(session.isActive).toBe(true);
    expect(session.patientId).toBe('P-1001');
    expect(session.patientName).toBe('Kalyani Amma');
    expect(session.secondsRemaining).toBe(1800); // 30 minutes
    expect(session.emergencyProfile.bloodGroup).toBe('B+ Rh Positive');
    expect(session.emergencyProfile.drugAllergies).toContain('Penicillin');
    expect(session.emergencyProfile.criticalConditions).toContain('Ischemic Heart Disease');
    expect(session.simulatedNotificationText).toContain('ALERT [Palakkad District Hospital]');

    // Verify hash-chained audit log recorded the break glass
    const auditLog = getAuditLog();
    const breakGlassEntry = auditLog.find((e) => e.action === 'BREAK_GLASS');
    expect(breakGlassEntry).toBeDefined();
    expect(breakGlassEntry?.patientPublicId).toBe('P-1001');

    // Verify hash chain integrity
    const integrity = await verifyAuditLogIntegrity();
    expect(integrity.valid).toBe(true);
  });

  it('should REJECT activation with fewer than 2 shares', async () => {
    const officers = await breakGlassService.getOfficersAndShares();

    await expect(
      breakGlassService.activateBreakGlass({
        selectedShares: [officers[0].shareHex],
        officerNames: [officers[0].name],
        patient: mockPatient,
        hospitalId: 'HOSP-DIST-01',
        emergencyReason: 'Trauma',
      })
    ).rejects.toThrow('Shamir 2-of-3 Quorum Required');
  });
});
