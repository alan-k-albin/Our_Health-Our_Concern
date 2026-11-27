/**
 * Biomarker Reference Bands & Drift Thresholds
 * 
 * NOTE: Every clinical threshold in this configuration is labelled
 * "placeholder / synthetic, clinician to validate".
 */

export interface BiomarkerThresholdConfig {
  code: string;
  name: string;
  unit: string;
  referenceMin: number;
  referenceMax: number;
  worseningDirection: 'up' | 'down';
  /** Percentage change from first to last observation that flags sustained worsening */
  worseningPercentThreshold: number;
  /** Minimum number of observations required to compute a trend */
  minObservations: number;
  clinicalNote: string;
}

export const BIOMARKER_THRESHOLDS: Record<string, BiomarkerThresholdConfig> = {
  'LAB-CREATININE': {
    code: 'LAB-CREATININE',
    name: 'Serum Creatinine',
    unit: 'mg/dL',
    referenceMin: 0.7,
    referenceMax: 1.2,
    worseningDirection: 'up',
    worseningPercentThreshold: 25.0, // +25% drift flags sustained worsening (placeholder / synthetic, clinician to validate)
    minObservations: 3,
    clinicalNote: 'placeholder / synthetic, clinician to validate: Upward drift signifies declining glomerular filtration.',
  },
  'LAB-EGFR': {
    code: 'LAB-EGFR',
    name: 'Estimated GFR (eGFR)',
    unit: 'mL/min/1.73m²',
    referenceMin: 60.0,
    referenceMax: 120.0,
    worseningDirection: 'down',
    worseningPercentThreshold: 20.0, // -20% drift flags sustained worsening (placeholder / synthetic, clinician to validate)
    minObservations: 3,
    clinicalNote: 'placeholder / synthetic, clinician to validate: Progressive decrease signals chronic kidney disease progression.',
  },
  'LAB-HBA1C': {
    code: 'LAB-HBA1C',
    name: 'Glycated Hemoglobin (HbA1c)',
    unit: '%',
    referenceMin: 4.0,
    referenceMax: 6.5,
    worseningDirection: 'up',
    worseningPercentThreshold: 15.0, // +15% drift flags sustained worsening (placeholder / synthetic, clinician to validate)
    minObservations: 3,
    clinicalNote: 'placeholder / synthetic, clinician to validate: Upward drift indicates deteriorating long-term glycemic control.',
  },
};
