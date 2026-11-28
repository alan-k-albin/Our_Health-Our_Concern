import { AIBriefResponse, DecryptedRecordPayload, TestReceipt, Patient, FallbackReason } from '../types';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { analyzeAllBiomarkerTrends } from './trendEngine';
import { liveTraceService } from './liveTrace';

export const CLIENT_TIMEOUT_MS = 55000; // 55 seconds client-side timeout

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
 * - Includes structured trend findings from deterministic engine (with counts & durations)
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

  // F2 & F4: Compute structured biomarker trends deterministically
  const trends = analyzeAllBiomarkerTrends(decryptedRecords);
  liveTraceService.emit('TREND_FINDINGS_COMPUTED', {
    analyteCount: trends.length,
    flaggedCount: trends.filter((t) => t.isSustainedWorsening).length,
  });

  lines.push('', 'Deterministic Biomarker Trajectory Findings (Structured, zero raw notes):');
  if (trends.length === 0) {
    lines.push('- No longitudinal biomarker panels on record');
  } else {
    for (const tr of trends) {
      lines.push(
        `- Analyte: ${tr.analyteName} (${tr.analyteCode}). First value: ${tr.firstValue} ${tr.unit}, Last value: ${tr.lastValue} ${tr.unit}. Change: ${tr.firstToLastPercentChange}%. Duration: ${tr.durationDays} days across ${tr.observationCount} visits. Slope: ${tr.linearSlopePerDay} ${tr.unit}/day. Status: ${tr.isSustainedWorsening ? 'SUSTAINED_WORSENING' : tr.direction}. Ref band: ${tr.referenceMin} to ${tr.referenceMax} ${tr.unit}.`
      );
    }
  }

  lines.push('', 'Deterministic Clinical Findings (Structured Impressions & Values, zero raw notes):');
  if (decryptedRecords.length === 0) {
    lines.push('- No decrypted clinical findings in active session');
  } else {
    for (const d of decryptedRecords) {
      const daysAgo = Math.max(0, Math.round((now - new Date(d.reportedAt).getTime()) / (1000 * 60 * 60 * 24)));
      const valueEntries = d.values
        ? Object.entries(d.values).map(([k, v]) => `${k} ${v}`).join(', ')
        : '';
      const metricsSummary = valueEntries ? ` Metrics: ${valueEntries}.` : '';
      lines.push(
        `- [Clinical Record, ~${daysAgo}d ago] Test: ${d.testName} (${d.testCode}).${metricsSummary} Impression: ${d.impression}`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Extracts all numeric values (integers & decimals) from a string.
 */
export function extractNumbersFromString(text: string): Set<number> {
  const matches = text.match(/\b\d+(?:\.\d+)?\b/g) || [];
  const numbers = new Set<number>();
  for (const m of matches) {
    const val = parseFloat(m);
    if (!isNaN(val)) numbers.add(val);
  }
  return numbers;
}

/**
 * Guard (F4): every number in the AI text must appear in the input findings/context.
 * Returns true if all numbers are authorized; false if any hallucinated number is found.
 */
export function verifyAiNumbersAgainstFindings(aiText: string, inputFindingsText: string): boolean {
  const allowedNumbers = extractNumbersFromString(inputFindingsText);
  const foundInAi = extractNumbersFromString(aiText);

  for (const n of foundInAi) {
    // Check direct equality or small floating tolerance
    let isAllowed = false;
    for (const allowed of allowedNumbers) {
      if (Math.abs(n - allowed) < 0.001) {
        isAllowed = true;
        break;
      }
    }
    if (!isAllowed) {
      return false; // Unauthorized number found!
    }
  }
  return true;
}

/**
 * Rule-based fallback summary when AI endpoint is unreachable or times out
 */
export function generateRuleBasedFallbackBrief(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[],
  fallbackReason: FallbackReason = 'not_configured'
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
  const trends = analyzeAllBiomarkerTrends(decryptedRecords);
  if (trends.length > 0) {
    for (const tr of trends.slice(0, 3)) {
      labTrends.push(
        `[Trend Engine] ${tr.analyteName}: ${tr.firstValue} → ${tr.lastValue} ${tr.unit} (${tr.firstToLastPercentChange > 0 ? '+' : ''}${tr.firstToLastPercentChange}% over ${tr.durationDays}d)`
      );
    }
  } else {
    const labRecords = decryptedRecords.filter((r) => r.testCode.startsWith('LAB-'));
    for (const r of labRecords.slice(0, 3)) {
      const daysAgo = Math.max(0, Math.round((now - new Date(r.reportedAt).getTime()) / (1000 * 60 * 60 * 24)));
      labTrends.push(`[Lab, ~${daysAgo}d ago] ${r.testName}: ${r.impression}`);
    }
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
    explanation: 'Deterministic clinical summary compiled from encrypted card records.',
    suggested_questions: ['Review medication adherence', 'Assess clinical stability'],
    notice: 'Clinician decides. Decision-support only, no diagnosis. AI output not clinically validated. (Rule-based summary (AI unavailable))',
    status: `Fallback used: ${fallbackReason}`,
    fallbackReason,
  };
}

/**
 * Validates the schema of response from /api/brief with specific error diagnosis
 */
export function validateBriefSchemaDetailed(
  data: any,
  inputFindingsText?: string
): { brief: AIBriefResponse | null; errorReason?: 'schema_invalid' | 'number_mismatch' } {
  if (!data || typeof data !== 'object') {
    return { brief: null, errorReason: 'schema_invalid' };
  }

  const isStringArray = (arr: any) =>
    Array.isArray(arr) && arr.every((item) => typeof item === 'string');

  if (
    !isStringArray(data.chronic_conditions_allergies) ||
    !isStringArray(data.lab_trends) ||
    !isStringArray(data.recent_scans) ||
    !isStringArray(data.duplicate_warnings) ||
    typeof data.notice !== 'string'
  ) {
    return { brief: null, errorReason: 'schema_invalid' };
  }

  // Guard (F4): Validate that every number in the AI text appears in input findings
  if (inputFindingsText) {
    const combinedAiText = [
      ...data.chronic_conditions_allergies,
      ...data.lab_trends,
      ...data.recent_scans,
      ...data.duplicate_warnings,
      data.explanation || '',
      ...(data.suggested_questions || []),
    ].join(' ');

    const isValidNumbers = verifyAiNumbersAgainstFindings(combinedAiText, inputFindingsText);
    if (!isValidNumbers) {
      return { brief: null, errorReason: 'number_mismatch' };
    }
  }

  return {
    brief: {
      chronic_conditions_allergies: data.chronic_conditions_allergies.slice(0, 3),
      lab_trends: data.lab_trends.slice(0, 3),
      recent_scans: data.recent_scans.slice(0, 3),
      duplicate_warnings: data.duplicate_warnings.slice(0, 3),
      explanation: typeof data.explanation === 'string' ? data.explanation : undefined,
      suggested_questions: Array.isArray(data.suggested_questions) ? data.suggested_questions.slice(0, 3) : undefined,
      notice: 'Clinician decides. Decision-support only, no diagnosis. AI output not clinically validated.',
      status: 'AI response used',
    },
  };
}

/**
 * Validates the schema of response from /api/brief (backward compatible wrapper)
 */
export function validateBriefSchema(
  data: any,
  inputFindingsText?: string
): AIBriefResponse | null {
  return validateBriefSchemaDetailed(data, inputFindingsText).brief;
}

/**
 * Fetch AI Clinical Brief from Vercel Serverless Function /api/brief
 * Falls back transparently to rule-based summary if /api/brief fails, times out, or violates number guard.
 */
export async function fetchClinicalBrief(
  patient: Patient,
  decryptedRecords: DecryptedRecordPayload[],
  receipts: TestReceipt[]
): Promise<AIBriefResponse> {
  const startTime = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  // Prepare minimized context string (Zero PII, Zero facility names)
  const minimizedText = prepareMinimizedClinicalContext(patient, decryptedRecords, receipts);

  liveTraceService.emit('AI_REQUEST_STARTED', {
    endpoint: '/api/brief',
  });

  let fallbackReason: FallbackReason = 'not_configured';

  try {
    let res: Response;
    try {
      res = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: minimizedText }),
        signal: controller.signal,
      });
    } catch (fetchErr: any) {
      if (controller.signal.aborted || fetchErr.name === 'AbortError') {
        fallbackReason = 'timeout';
      } else {
        fallbackReason = 'not_configured';
      }
      throw fetchErr;
    }

    clearTimeout(timer);
    const latencyMs = Date.now() - startTime;

    if (!res.ok) {
      let errBody: any = null;
      try {
        errBody = await res.json();
      } catch {}

      if (errBody?.reason) {
        fallbackReason = errBody.reason;
      } else if (res.status === 502 || res.status === 404) {
        fallbackReason = 'not_configured';
      } else {
        fallbackReason = 'http_error';
      }
      throw new Error(`HTTP ${res.status}`);
    }

    const rawData = await res.json();
    const detailed = validateBriefSchemaDetailed(rawData, minimizedText);
    if (!detailed.brief) {
      fallbackReason = detailed.errorReason || 'schema_invalid';
      throw new Error(detailed.errorReason);
    }

    liveTraceService.emit('AI_REQUEST_FINISHED', {
      latencyMs,
      source: 'gemini',
      status: 'AI response used',
    });

    return detailed.brief;
  } catch (err: any) {
    clearTimeout(timer);
    const latencyMs = Date.now() - startTime;
    if (controller.signal.aborted || err.name === 'AbortError') {
      fallbackReason = 'timeout';
    }

    liveTraceService.emit('AI_REQUEST_FALLBACK', {
      fallbackReason,
      reason: fallbackReason,
      latencyMs,
    });

    // Transparent rule-based fallback guarantees app never breaks
    return generateRuleBasedFallbackBrief(patient, decryptedRecords, receipts, fallbackReason);
  }
}
