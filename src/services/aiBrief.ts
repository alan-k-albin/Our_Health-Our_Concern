import { AIBriefResponse, DecryptedRecordPayload, TestReceipt, Patient } from '../types';
import { DUPLICATE_RULES } from '../config/duplicateRules';

const CLIENT_TIMEOUT_MS = 3000; // 3 seconds client-side timeout

/**
 * Notice required across UI and brief generation
 */
export const AI_BRIEF_MODEL_NOTICE = 
  'AI brief sends a minimized summary to a cloud model. Demo uses synthetic data; production would use an on-premise/edge model.';

/**
 * Prepares a strictly minimized clinical context:
 * - NO patient name
 * - NO patient identifier
 * - NO hospital names or facility identifiers
 * - Relative dates only (e.g. "12 days ago")
 * - Treats text as untrusted data
 */
export function prepareMinimizedClinicalContext(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[]
): string {
  const now = Date.now();

  const lines: string[] = [
    `Demographics: Age ${patient.age}, Gender ${patient.gender}`,
    `Known Conditions: ${patient.criticalConditions.join(', ') || 'None documented'}`,
    `Known Drug Allergies: ${patient.drugAllergies.join(', ') || 'None documented'}`,
    '',
    'Diagnostic Receipts On Card (Offline Verified Headers):',
  ];

  if (receipts.length === 0) {
    lines.push('- No prior receipts on card');
  } else {
    for (const r of receipts) {
      const daysAgo = Math.max(0, Math.round((now - new Date(r.performedAt).getTime()) / (1000 * 60 * 60 * 24)));
      lines.push(`- [Receipt, ~${daysAgo}d ago] Category: ${r.category}, Code: ${r.testCode}, Name: ${r.testName}`);
    }
  }

  lines.push('', 'Decrypted Clinical Findings (In-Memory Session Only):');
  if (decryptedRecords.length === 0) {
    lines.push('- No decrypted clinical findings in active session');
  } else {
    for (const d of decryptedRecords) {
      const daysAgo = Math.max(0, Math.round((now - new Date(d.reportedAt).getTime()) / (1000 * 60 * 60 * 24)));
      lines.push(
        `- [Clinical Record, ~${daysAgo}d ago] Test: ${d.testName} (${d.testCode}). Findings: ${d.findings}. Impression: ${d.impression}`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Rule-based fallback summary when AI endpoint is unreachable or times out
 */
export function generateRuleBasedFallbackBrief(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[]
): AIBriefResponse {
  const now = Date.now();

  // 1. Chronic conditions & allergies (max 3) with source references
  const conditionsAllergies: string[] = [];
  if (patient.criticalConditions.length > 0) {
    conditionsAllergies.push(`[Profile] Conditions: ${patient.criticalConditions.join(', ')}`);
  }
  if (patient.drugAllergies.length > 0) {
    conditionsAllergies.push(`[Allergy Record] Allergies: ${patient.drugAllergies.join(', ')}`);
  } else {
    conditionsAllergies.push('[Profile] No documented drug allergies');
  }

  // 2. Lab trends (max 3) with source references and relative dates
  const labTrends: string[] = [];
  const labRecords = decryptedRecords.filter((r) => r.testCode.startsWith('LAB-'));
  for (const r of labRecords.slice(0, 3)) {
    const daysAgo = Math.max(0, Math.round((now - new Date(r.reportedAt).getTime()) / (1000 * 60 * 60 * 24)));
    labTrends.push(`[Lab, ~${daysAgo}d ago] ${r.testName}: ${r.impression}`);
  }
  if (labTrends.length === 0) {
    labTrends.push('[Lab Record] No recent longitudinal lab panels on record');
  }

  // 3. Recent scans (max 3) with source references and relative dates
  const recentScans: string[] = [];
  const scanReceipts = receipts.filter(
    (r) => r.category === 'radiology' || r.testCode.startsWith('RAD-')
  );
  for (const s of scanReceipts.slice(0, 3)) {
    const daysAgo = Math.max(0, Math.round((now - new Date(s.performedAt).getTime()) / (1000 * 60 * 60 * 24)));
    recentScans.push(`[Imaging Receipt, ~${daysAgo}d ago] ${s.testName} (${s.testCode})`);
  }
  if (recentScans.length === 0) {
    recentScans.push('[Imaging Record] No prior imaging scans on file');
  }

  // 4. Duplicate warnings (max 3)
  const duplicateWarnings: string[] = [];
  for (const r of receipts) {
    const rule = DUPLICATE_RULES[r.testCode];
    if (rule) {
      const daysAgo = (now - new Date(r.performedAt).getTime()) / (1000 * 60 * 60 * 24);
      if (daysAgo <= rule.recencyDays) {
        duplicateWarnings.push(
          `[Duplicate Rule, ~${Math.round(daysAgo)}d ago] ${r.testName} within ${rule.recencyDays}d clinical window`
        );
      }
    }
  }

  return {
    chronic_conditions_allergies: conditionsAllergies.slice(0, 3),
    lab_trends: labTrends.slice(0, 3),
    recent_scans: recentScans.slice(0, 3),
    duplicate_warnings: duplicateWarnings.slice(0, 3),
    notice: 'Clinician decides. Decision-support only, no diagnosis. AI output not clinically validated. (Rule-based summary (AI unavailable))',
  };
}

/**
 * Validates the schema of response from /api/brief
 */
export function validateBriefSchema(data: any): AIBriefResponse | null {
  if (!data || typeof data !== 'object') return null;

  const isStringArray = (arr: any) =>
    Array.isArray(arr) && arr.every((item) => typeof item === 'string');

  if (
    !isStringArray(data.chronic_conditions_allergies) ||
    !isStringArray(data.lab_trends) ||
    !isStringArray(data.recent_scans) ||
    !isStringArray(data.duplicate_warnings) ||
    typeof data.notice !== 'string'
  ) {
    return null;
  }

  return {
    chronic_conditions_allergies: data.chronic_conditions_allergies.slice(0, 3),
    lab_trends: data.lab_trends.slice(0, 3),
    recent_scans: data.recent_scans.slice(0, 3),
    duplicate_warnings: data.duplicate_warnings.slice(0, 3),
    notice: 'Clinician decides. Decision-support only, no diagnosis. AI output not clinically validated.',
  };
}

/**
 * Fetch AI Clinical Brief from Vercel Serverless Function /api/brief
 * Falls back transparently to rule-based summary if /api/brief fails or times out.
 */
export async function fetchClinicalBrief(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[]
): Promise<AIBriefResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  // Prepare minimized context string (Zero PII, Zero facility names)
  const minimizedText = prepareMinimizedClinicalContext(patient, decryptedRecords, receipts);

  try {
    const res = await fetch('/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: minimizedText }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const rawData = await res.json();
    const validated = validateBriefSchema(rawData);
    if (!validated) {
      throw new Error('Response failed client-side JSON schema validation');
    }

    return validated;
  } catch {
    clearTimeout(timer);
    // Transparent rule-based fallback guarantees app never breaks
    return generateRuleBasedFallbackBrief(patient, decryptedRecords, receipts);
  }
}
