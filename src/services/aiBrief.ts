import { AIBriefResponse, DecryptedRecordPayload, TestReceipt, Patient } from '../types';
import { DUPLICATE_RULES } from '../config/duplicateRules';

const CLIENT_TIMEOUT_MS = 3000; // 3 seconds client-side timeout

/**
 * Rule-based fallback summary when AI endpoint is unreachable or times out
 */
export function generateRuleBasedFallbackBrief(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[]
): AIBriefResponse {
  // 1. Chronic conditions & allergies (max 3)
  const conditionsAllergies: string[] = [];
  if (patient.criticalConditions.length > 0) {
    conditionsAllergies.push(`Conditions: ${patient.criticalConditions.join(', ')}`);
  }
  if (patient.drugAllergies.length > 0) {
    conditionsAllergies.push(`Allergies: ${patient.drugAllergies.join(', ')}`);
  } else {
    conditionsAllergies.push('No documented drug allergies');
  }

  // 2. Lab trends (max 3)
  const labTrends: string[] = [];
  const labRecords = decryptedRecords.filter((r) => r.testCode.startsWith('LAB-'));
  for (const r of labRecords.slice(0, 3)) {
    labTrends.push(`${r.testName}: ${r.impression}`);
  }
  if (labTrends.length === 0) {
    labTrends.push('No recent longitudinal lab panels on record');
  }

  // 3. Recent scans (max 3)
  const recentScans: string[] = [];
  const scanReceipts = receipts.filter(
    (r) => r.category === 'radiology' || r.testCode.startsWith('RAD-')
  );
  for (const s of scanReceipts.slice(0, 3)) {
    const daysAgo = Math.round(
      (Date.now() - new Date(s.performedAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    recentScans.push(`${s.testName} (${daysAgo}d ago at ${s.issuerHospitalName})`);
  }
  if (recentScans.length === 0) {
    recentScans.push('No prior imaging scans on file');
  }

  // 4. Duplicate warnings (max 3)
  const duplicateWarnings: string[] = [];
  for (const r of receipts) {
    const rule = DUPLICATE_RULES[r.testCode];
    if (rule) {
      const daysAgo = (Date.now() - new Date(r.performedAt).getTime()) / (1000 * 60 * 60 * 24);
      if (daysAgo <= rule.recencyDays) {
        duplicateWarnings.push(
          `${r.testName} performed ${Math.round(daysAgo)}d ago at ${r.issuerHospitalName} (valid window: ${rule.recencyDays}d)`
        );
      }
    }
  }

  return {
    chronic_conditions_allergies: conditionsAllergies.slice(0, 3),
    lab_trends: labTrends.slice(0, 3),
    recent_scans: recentScans.slice(0, 3),
    duplicate_warnings: duplicateWarnings.slice(0, 3),
    notice: 'Clinician decides. Decision-support only, no diagnosis. (Rule-based fallback)',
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

  // Prepare clinical context text
  const contextLines = [
    `Patient: ${patient.name}, Age: ${patient.age}, Gender: ${patient.gender}`,
    `Conditions: ${patient.criticalConditions.join(', ') || 'None'}`,
    `Allergies: ${patient.drugAllergies.join(', ') || 'None'}`,
    'Recent Signed Receipts:',
    ...receipts.map(
      (r) =>
        `- ${r.testName} performed on ${r.performedAt.slice(0, 10)} at ${r.issuerHospitalName}`
    ),
    'Decrypted Clinical Records:',
    ...decryptedRecords.map(
      (d) =>
        `- Test: ${d.testName}. Findings: ${d.findings}. Impression: ${d.impression}`
    ),
  ];

  try {
    const res = await fetch('/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: contextLines.join('\n') }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const data: AIBriefResponse = await res.json();
    return data;
  } catch (err) {
    clearTimeout(timer);
    // Transparent rule-based fallback guarantees app never breaks
    return generateRuleBasedFallbackBrief(patient, decryptedRecords, receipts);
  }
}
