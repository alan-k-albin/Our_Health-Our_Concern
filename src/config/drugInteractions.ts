import { Prescription } from '../types';

export interface DrugInteractionRule {
  drugA: string;
  drugB: string;
  type: 'INTERACTION' | 'DUPLICATE_THERAPY';
  severity: 'MAJOR' | 'MODERATE';
  mechanism: string;
  clinicalEffect: string;
  recommendation: string;
}

/**
 * Seeded interaction and duplicate therapy table
 * Labelled strictly: synthetic demo data, not clinical guidance
 */
export const SEEDED_DRUG_INTERACTIONS: DrugInteractionRule[] = [
  {
    drugA: 'telmisartan',
    drugB: 'enalapril',
    type: 'INTERACTION',
    severity: 'MAJOR',
    mechanism: 'Dual blockade of the renin-angiotensin-aldosterone system (ARB + ACE-inhibitor).',
    clinicalEffect: 'Significantly elevated risk of hypotension, hyperkalemia, and acute renal impairment.',
    recommendation: 'synthetic demo data, not clinical guidance: Avoid dual ACE/ARB therapy. Clinician decides.',
  },
  {
    drugA: 'telmisartan',
    drugB: 'ramipril',
    type: 'INTERACTION',
    severity: 'MAJOR',
    mechanism: 'Dual renin-angiotensin system blockade.',
    clinicalEffect: 'Increased risk of syncope, hyperkalemia, and renal dysfunction.',
    recommendation: 'synthetic demo data, not clinical guidance: Combine only under nephrologist supervision. Clinician decides.',
  },
  {
    drugA: 'metformin',
    drugB: 'metformin',
    type: 'DUPLICATE_THERAPY',
    severity: 'MODERATE',
    mechanism: 'Duplicate biguanide therapy.',
    clinicalEffect: 'Cumulative dosage escalation exceeding maximum daily threshold (2500mg), risking gastrointestinal toxicity and lactic acidosis.',
    recommendation: 'synthetic demo data, not clinical guidance: Patient already has active Metformin from prior hospital. Consolidate regimen. Clinician decides.',
  },
  {
    drugA: 'aspirin',
    drugB: 'ibuprofen',
    type: 'INTERACTION',
    severity: 'MAJOR',
    mechanism: 'Competitive COX-1 inhibition and cumulative gastrointestinal mucosal erosion.',
    clinicalEffect: 'Ibuprofen may inhibit the cardioprotective antiplatelet effect of low-dose aspirin; elevated peptic ulcer hemorrhage risk.',
    recommendation: 'synthetic demo data, not clinical guidance: Separate dosing or choose alternative analgesic. Clinician decides.',
  },
  {
    drugA: 'amlodipine',
    drugB: 'simvastatin',
    type: 'INTERACTION',
    severity: 'MODERATE',
    mechanism: 'CYP3A4 competition.',
    clinicalEffect: 'Increased systemic exposure to statin, predisposing to myopathy or rhabdomyolysis.',
    recommendation: 'synthetic demo data, not clinical guidance: Limit statin dose or switch to non-CYP3A4 statin. Clinician decides.',
  },
];

export interface DetectedInteraction {
  rule: DrugInteractionRule;
  orderedDrug: string;
  existingDrug: string;
  sourceHospitalId: string;
  sourcePrescriptionId: string;
  warningText: string;
  label: string;
}

/**
 * Deterministic table lookup comparing new drug against active prescriptions
 */
export function checkMedicationInteractions(
  newDrugName: string,
  activePrescriptions: Prescription[]
): DetectedInteraction[] {
  const detected: DetectedInteraction[] = [];
  const normNew = newDrugName.toLowerCase().trim();
  if (!normNew) return detected;

  for (const rx of activePrescriptions) {
    for (const item of rx.items) {
      const normExisting = item.drugName.toLowerCase().trim();

      for (const rule of SEEDED_DRUG_INTERACTIONS) {
        const matchesOrderA = normNew.includes(rule.drugA);
        const matchesExistingB = normExisting.includes(rule.drugB);

        const matchesOrderB = normNew.includes(rule.drugB);
        const matchesExistingA = normExisting.includes(rule.drugA);

        if ((matchesOrderA && matchesExistingB) || (matchesOrderB && matchesExistingA)) {
          detected.push({
            rule,
            orderedDrug: newDrugName,
            existingDrug: item.drugName,
            sourceHospitalId: rx.doctorName.includes('Taluk') ? 'HOSP-TALUK-02' : 'External Hospital',
            sourcePrescriptionId: rx.id,
            warningText: `[${rule.type}] ${rule.severity}: ${rule.mechanism} ${rule.clinicalEffect}`,
            label: 'synthetic demo data, not clinical guidance',
          });
        }
      }
    }
  }

  return detected;
}
