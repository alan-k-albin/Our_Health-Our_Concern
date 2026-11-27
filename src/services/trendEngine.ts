import { BIOMARKER_THRESHOLDS, BiomarkerThresholdConfig } from '../config/biomarkerThresholds';
import { DecryptedRecordPayload } from '../types';

export interface BiomarkerDataPoint {
  date: string;
  value: number;
  unit: string;
  hospitalId?: string;
  recordId?: string;
  daysAgo: number;
}

export type BiomarkerObservation = {
  date: string;
  value: number;
  recordId?: string;
  unit?: string;
};

export interface BiomarkerTrendResult {
  analyteCode: string;
  analyteName: string;
  unit: string;
  points: BiomarkerDataPoint[];
  firstValue: number;
  lastValue: number;
  firstToLastPercentChange: number;
  linearSlopePerDay: number;
  direction: 'increasing' | 'decreasing' | 'stable';
  isSustainedWorsening: boolean;
  observationCount: number;
  durationDays: number;
  thresholdLabel: string;
  sourceReferences: string[];
  summarySentence: string;
  referenceMin: number;
  referenceMax: number;
}

/**
 * Parses numeric value and unit from record payload values or findings.
 */
export function extractBiomarkerPoints(
  records: DecryptedRecordPayload[],
  targetCode: string
): BiomarkerDataPoint[] {
  const points: BiomarkerDataPoint[] = [];
  const now = Date.now();

  for (const r of records) {
    let rawVal: number | null = null;
    let unit = '';

    if (targetCode === 'LAB-CREATININE') {
      if (r.testCode === 'LAB-CREATININE' || r.testName?.toLowerCase().includes('creatinine')) {
        const valStr = r.values?.['Serum Creatinine'] || r.values?.['Creatinine'] || '';
        const match = String(valStr).match(/([\d.]+)/) || r.findings.match(/creatinine.*?([\d.]+)\s*mg\/dL/i);
        if (match) {
          rawVal = parseFloat(match[1]);
          unit = 'mg/dL';
        }
      }
    } else if (targetCode === 'LAB-EGFR') {
      if (r.testCode === 'LAB-CREATININE' || r.testCode === 'LAB-EGFR' || r.testName?.toLowerCase().includes('egfr') || r.findings.toLowerCase().includes('egfr')) {
        const valStr = r.values?.['eGFR'] || r.values?.['Estimated GFR'] || '';
        const match = String(valStr).match(/([\d.]+)/) || r.findings.match(/eGFR.*?([\d.]+)/i);
        if (match) {
          rawVal = parseFloat(match[1]);
          unit = 'mL/min/1.73m²';
        }
      }
    } else if (targetCode === 'LAB-HBA1C') {
      if (r.testCode === 'LAB-HBA1C' || r.testName?.toLowerCase().includes('hba1c')) {
        const valStr = r.values?.['HbA1c'] || r.values?.['HbA1c (%)'] || '';
        const match = String(valStr).match(/([\d.]+)/) || r.findings.match(/HbA1c.*?([\d.]+)\s*%/i);
        if (match) {
          rawVal = parseFloat(match[1]);
          unit = '%';
        }
      }
    }

    if (rawVal !== null && !isNaN(rawVal)) {
      const recTime = new Date(r.reportedAt).getTime();
      const daysAgo = Math.max(0, Math.round((now - recTime) / (1000 * 60 * 60 * 24)));
      points.push({
        date: r.reportedAt,
        value: rawVal,
        unit,
        recordId: r.recordId,
        daysAgo,
      });
    }
  }

  // Sort chronological (oldest to newest)
  points.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  return points;
}

/**
 * Convenience helper to analyze an array of raw observations for a specific analyte code.
 */
export function analyzeBiomarkerTrajectory(
  analyteCode: string,
  observations: BiomarkerObservation[]
): BiomarkerTrendResult | null {
  const config = BIOMARKER_THRESHOLDS[analyteCode];
  if (!config) return null;

  const now = Date.now();
  const points: BiomarkerDataPoint[] = observations.map((o) => {
    const timeMs = new Date(o.date).getTime();
    return {
      date: o.date,
      value: o.value,
      unit: o.unit || config.unit,
      recordId: o.recordId,
      daysAgo: Math.max(0, Math.round((now - timeMs) / (1000 * 60 * 60 * 24))),
    };
  });

  return computeBiomarkerTrend(points, config);
}

/**
 * Pure, deterministic linear slope and drift calculation.
 */
export function computeBiomarkerTrend(
  points: BiomarkerDataPoint[],
  config: BiomarkerThresholdConfig
): BiomarkerTrendResult | null {
  if (points.length < 2) {
    return null;
  }

  const n = points.length;
  const first = points[0];
  const last = points[n - 1];

  const firstDateMs = new Date(first.date).getTime();
  const lastDateMs = new Date(last.date).getTime();
  const durationDays = Math.max(1, Math.round((lastDateMs - firstDateMs) / (1000 * 60 * 60 * 24)));

  // 1. First-to-last percentage change
  const firstToLastPercentChange = first.value !== 0
    ? Number((((last.value - first.value) / first.value) * 100).toFixed(1))
    : 0;

  // 2. Linear slope per day: sum((t_i - mean_t)*(v_i - mean_v)) / sum((t_i - mean_t)^2)
  const daysFromStart = points.map((p) => 
    (new Date(p.date).getTime() - firstDateMs) / (1000 * 60 * 60 * 24)
  );
  const values = points.map((p) => p.value);

  const meanT = daysFromStart.reduce((acc, t) => acc + t, 0) / n;
  const meanV = values.reduce((acc, v) => acc + v, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i++) {
    const dt = daysFromStart[i] - meanT;
    const dv = values[i] - meanV;
    numerator += dt * dv;
    denominator += dt * dt;
  }

  const rawSlope = denominator !== 0 ? numerator / denominator : 0;
  const linearSlopePerDay = Number(rawSlope.toFixed(5));

  // 3. Direction
  let direction: 'increasing' | 'decreasing' | 'stable' = 'stable';
  if (Math.abs(firstToLastPercentChange) < 3.0) {
    direction = 'stable';
  } else if (firstToLastPercentChange > 0) {
    direction = 'increasing';
  } else {
    direction = 'decreasing';
  }

  // 4. Flag "sustained worsening"
  let isSustainedWorsening = false;
  if (points.length >= config.minObservations) {
    if (config.worseningDirection === 'up') {
      isSustainedWorsening = firstToLastPercentChange >= config.worseningPercentThreshold && linearSlopePerDay > 0;
    } else {
      isSustainedWorsening = firstToLastPercentChange <= -config.worseningPercentThreshold && linearSlopePerDay < 0;
    }
  }

  // 5. Source references
  const sourceReferences = points.map(
    (p) => `[Record, ~${p.daysAgo}d ago: ${p.value} ${p.unit}]`
  );

  const sign = firstToLastPercentChange >= 0 ? '+' : '';
  const summarySentence = `${config.name} changed from ${first.value} to ${last.value} ${config.unit} (${sign}${firstToLastPercentChange}% over ${durationDays} days across ${n} visits). ` +
    (isSustainedWorsening ? `[FLAGGED: Sustained worsening drift detected]` : `[STABLE / WITHIN THRESHOLD]`);

  return {
    analyteCode: config.code,
    analyteName: config.name,
    unit: config.unit,
    points,
    firstValue: first.value,
    lastValue: last.value,
    firstToLastPercentChange,
    linearSlopePerDay,
    direction,
    isSustainedWorsening,
    observationCount: n,
    durationDays,
    thresholdLabel: 'placeholder / synthetic, clinician to validate',
    sourceReferences,
    summarySentence,
    referenceMin: config.referenceMin,
    referenceMax: config.referenceMax,
  };
}

/**
 * Runs trend analysis over all supported analytes for a patient.
 */
export function analyzeAllBiomarkerTrends(records: DecryptedRecordPayload[]): BiomarkerTrendResult[] {
  const results: BiomarkerTrendResult[] = [];

  for (const config of Object.values(BIOMARKER_THRESHOLDS)) {
    const points = extractBiomarkerPoints(records, config.code);
    const trend = computeBiomarkerTrend(points, config);
    if (trend) {
      results.push(trend);
    }
  }

  return results;
}
