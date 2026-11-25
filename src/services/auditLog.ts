import { computeSha256Hex } from '../crypto/core';

export interface AuditLogEntry {
  index: number;
  timestamp: string;
  action: 'DUPLICATE_OVERRIDE' | 'BREAK_GLASS' | 'EMERGENCY_ACCESS';
  patientPublicId: string;
  testCode: string;
  testName: string;
  reason: string;
  doctorName: string;
  hospitalId: string;
  priorReceiptId: string;
  prevHash: string;
  entryHash: string;
}

const AUDIT_STORAGE_KEY = 'carereceipt_audit_log';
const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

function getStoredLog(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredLog(log: AuditLogEntry[]) {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // local fallback
  }
}

/**
 * Computes canonical payload string for hashing an audit log entry
 */
export function computeCanonicalEntryString(entry: Omit<AuditLogEntry, 'entryHash'>): string {
  return JSON.stringify({
    index: entry.index,
    timestamp: entry.timestamp,
    action: entry.action,
    patientPublicId: entry.patientPublicId,
    testCode: entry.testCode,
    testName: entry.testName,
    reason: entry.reason,
    doctorName: entry.doctorName,
    hospitalId: entry.hospitalId,
    priorReceiptId: entry.priorReceiptId,
    prevHash: entry.prevHash,
  });
}

/**
 * Appends a new duplicate test override to the tamper-evident hash-chained audit log
 */
export async function recordDuplicateOverride(params: {
  patientPublicId: string;
  testCode: string;
  testName: string;
  reason: string;
  doctorName: string;
  hospitalId: string;
  priorReceiptId: string;
}): Promise<AuditLogEntry> {
  const log = getStoredLog();
  const prevEntry = log.length > 0 ? log[log.length - 1] : null;
  const prevHash = prevEntry ? prevEntry.entryHash : GENESIS_HASH;
  const index = log.length;
  const timestamp = new Date().toISOString();

  const draft: Omit<AuditLogEntry, 'entryHash'> = {
    index,
    timestamp,
    action: 'DUPLICATE_OVERRIDE',
    patientPublicId: params.patientPublicId,
    testCode: params.testCode,
    testName: params.testName,
    reason: params.reason,
    doctorName: params.doctorName,
    hospitalId: params.hospitalId,
    priorReceiptId: params.priorReceiptId,
    prevHash,
  };

  const canonical = computeCanonicalEntryString(draft);
  const entryHash = await computeSha256Hex(canonical);

  const fullEntry: AuditLogEntry = {
    ...draft,
    entryHash,
  };

  log.push(fullEntry);
  saveStoredLog(log);
  return fullEntry;
}

/**
 * Appends an emergency break-glass event to the tamper-evident hash-chained audit log
 */
export async function recordBreakGlassAccess(params: {
  patientPublicId: string;
  patientName: string;
  doctorName: string;
  cmoName: string;
  hospitalId: string;
  emergencyReason: string;
}): Promise<AuditLogEntry> {
  const log = getStoredLog();
  const prevEntry = log.length > 0 ? log[log.length - 1] : null;
  const prevHash = prevEntry ? prevEntry.entryHash : GENESIS_HASH;
  const index = log.length;
  const timestamp = new Date().toISOString();

  const draft: Omit<AuditLogEntry, 'entryHash'> = {
    index,
    timestamp,
    action: 'BREAK_GLASS',
    patientPublicId: params.patientPublicId,
    testCode: 'EMERGENCY-ACCESS',
    testName: `Emergency Break-Glass: ${params.patientName}`,
    reason: `Shamir 2-of-3 quorum: ${params.doctorName} (ER Doctor) + ${params.cmoName} (CMO). Reason: ${params.emergencyReason}`,
    doctorName: params.doctorName,
    hospitalId: params.hospitalId,
    priorReceiptId: 'SHAMIR-QUORUM-2OF3',
    prevHash,
  };

  const canonical = computeCanonicalEntryString(draft);
  const entryHash = await computeSha256Hex(canonical);

  const fullEntry: AuditLogEntry = {
    ...draft,
    entryHash,
  };

  log.push(fullEntry);
  saveStoredLog(log);
  return fullEntry;
}

/**
 * Seeds initial demonstrative audit log entries if storage is empty
 */
export async function seedInitialAuditLogIfEmpty(): Promise<AuditLogEntry[]> {
  const current = getStoredLog();
  if (current.length > 0) return current;

  // Entry 0 (Genesis Override)
  await recordDuplicateOverride({
    patientPublicId: 'P-1002',
    testCode: 'RAD-CT-CHEST',
    testName: 'HRCT Chest (High Resolution)',
    reason: 'Acute post-operative hemoptysis requiring contrast restaging',
    doctorName: 'Dr. Sarah Varma',
    hospitalId: 'HOSP-DIST-01',
    priorReceiptId: 'REC-TALUK-1002-CT',
  });

  // Entry 1 (Emergency Break-Glass)
  await recordBreakGlassAccess({
    patientPublicId: 'P-1004',
    patientName: 'Rajesh Kumar',
    doctorName: 'Dr. Rajiv Menon',
    cmoName: 'Dr. K. S. Radhakrishnan',
    hospitalId: 'HOSP-DIST-01',
    emergencyReason: 'Severe road traffic trauma with altered sensorium; unable to provide PIN',
  });

  return getStoredLog();
}

/**
 * Retrieves the full audit log
 */
export function getAuditLog(): AuditLogEntry[] {
  return getStoredLog();
}

/**
 * Verifies cryptographic integrity of the append-only hash chain.
 * Returns valid=true if every entry's entryHash matches its contents and
 * its prevHash correctly points to the preceding entry's entryHash.
 */
export async function verifyAuditLogIntegrity(
  customLog?: AuditLogEntry[]
): Promise<{ valid: boolean; brokenIndex?: number; reason?: string }> {
  const log = customLog || getStoredLog();

  for (let i = 0; i < log.length; i++) {
    const entry = log[i];

    // 1. Verify index sequence
    if (entry.index !== i) {
      return { valid: false, brokenIndex: i, reason: `Invalid index: expected ${i}, found ${entry.index}` };
    }

    // 2. Verify previous hash chaining
    const expectedPrevHash = i === 0 ? GENESIS_HASH : log[i - 1].entryHash;
    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        brokenIndex: i,
        reason: `Hash chain broken at index ${i}: prevHash does not match entry ${i - 1} hash`,
      };
    }

    // 3. Verify entry hash integrity
    const { entryHash, ...entryWithoutHash } = entry;
    const canonical = computeCanonicalEntryString(entryWithoutHash);
    const recomputedHash = await computeSha256Hex(canonical);

    if (recomputedHash !== entryHash) {
      return {
        valid: false,
        brokenIndex: i,
        reason: `Tamper detected at index ${i}: entryHash ${entryHash} does not match recomputed ${recomputedHash}`,
      };
    }
  }

  return { valid: true };
}
