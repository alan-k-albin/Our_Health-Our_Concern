import { DuplicateRule } from '../types';

/**
 * Duplicate Rule Table
 * Defines test recency windows for clinical duplicate warning.
 * DISCLAIMER: "placeholder — clinician to validate"
 */
export const CLINICAL_VALIDATION_DISCLAIMER = "placeholder — clinician to validate";

export const DUPLICATE_RULES: Record<string, DuplicateRule> = {
  'RAD-MRI-BRAIN': {
    testCode: 'RAD-MRI-BRAIN',
    testName: 'MRI Brain (Plain / Contrast)',
    category: 'radiology',
    recencyDays: 90, // Valid within 90 days unless acute onset change
    estCostInr: 4500,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Neuroimaging typically has high clinical utility across 90 days for chronic headaches/vertigo unless acute trauma or focal deficit emerges.`,
  },
  'RAD-CT-CHEST': {
    testCode: 'RAD-CT-CHEST',
    testName: 'HRCT Chest',
    category: 'radiology',
    recencyDays: 60,
    estCostInr: 3200,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: High-resolution chest CT carries ionizing radiation dose; check prior scans within 60 days unless acute respiratory crash.`,
  },
  'RAD-XRAY-CHEST': {
    testCode: 'RAD-XRAY-CHEST',
    testName: 'Chest X-Ray PA View',
    category: 'radiology',
    recencyDays: 14,
    estCostInr: 350,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Routine pre-op or baseline chest X-rays generally valid for 14-30 days without intercurrent infection.`,
  },
  'RAD-USG-ABDOMEN': {
    testCode: 'RAD-USG-ABDOMEN',
    testName: 'Ultrasound Whole Abdomen & Pelvis',
    category: 'radiology',
    recencyDays: 30,
    estCostInr: 1200,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Abdominal USG typically valid for 30 days for subacute complaints.`,
  },
  'LAB-HBA1C': {
    testCode: 'LAB-HBA1C',
    testName: 'Glycated Hemoglobin (HbA1c)',
    category: 'lab',
    recencyDays: 90, // Erythrocyte turnover ~90-120 days
    estCostInr: 550,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Biological red blood cell lifespan reflects ~90-day glycemic index; repeating earlier offers minimal diagnostic delta.`,
  },
  'LAB-LIPID-PROFILE': {
    testCode: 'LAB-LIPID-PROFILE',
    testName: 'Fasting Lipid Profile',
    category: 'lab',
    recencyDays: 90,
    estCostInr: 650,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Repeat lipid profiling indicated only after 8-12 weeks of therapy adjustment.`,
  },
  'LAB-THYROID-TSH': {
    testCode: 'LAB-THYROID-TSH',
    testName: 'Thyroid Stimulating Hormone (TSH)',
    category: 'lab',
    recencyDays: 60,
    estCostInr: 400,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Pituitary-thyroid axis equilibrium requires 6-8 weeks following thyroxine dosage adjustment.`,
  },
  'LAB-CBC': {
    testCode: 'LAB-CBC',
    testName: 'Complete Blood Count (CBC/Hemogram)',
    category: 'lab',
    recencyDays: 7,
    estCostInr: 250,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: CBC is sensitive to acute changes; flagged only if repeated within 7 days without documented fever/sepsis.`,
  },
  'LAB-KFT-CREATININE': {
    testCode: 'LAB-KFT-CREATININE',
    testName: 'Renal Function Test / Serum Creatinine',
    category: 'lab',
    recencyDays: 14,
    estCostInr: 450,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Stable outpatient baseline creatinine valid for 14 days in absence of nephrotoxic therapy or oliguria.`,
  },
  'CARD-ECG-12LEAD': {
    testCode: 'CARD-ECG-12LEAD',
    testName: '12-Lead Electrocardiogram (ECG)',
    category: 'cardiology',
    recencyDays: 14,
    estCostInr: 250,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Baseline ECG without new anginal symptoms or palpitations valid for 14-30 days.`,
  },
  'LAB-HIV-ELISA': {
    testCode: 'LAB-HIV-ELISA',
    testName: 'HIV 1 & 2 Antibody / p24 Antigen ELISA',
    category: 'lab',
    recencyDays: 90,
    estCostInr: 600,
    sensitive: true,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Sensitive diagnostic category. Prior results encrypted on patient card and only decrypted with patient PIN.`,
  },
  'LAB-HBSAG-RAPID': {
    testCode: 'LAB-HBSAG-RAPID',
    testName: 'Hepatitis B Surface Antigen (HBsAg)',
    category: 'lab',
    recencyDays: 180,
    estCostInr: 350,
    sensitive: true,
    clinicalNote: `${CLINICAL_VALIDATION_DISCLAIMER}: Sensitive diagnostic category. Chronic hepatitis serology requires patient PIN authorization to verify history.`,
  },
};

export const AVAILABLE_ORDERABLE_TESTS = Object.values(DUPLICATE_RULES);
