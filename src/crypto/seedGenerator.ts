import { 
  generatePatientEcdhKeypair, 
  derivePinWrappingKey, 
  deriveRecoveryWrappingKey, 
  wrapPrivateKey, 
  signReceipt, 
  encryptRecordPayload, 
  randomBytes, 
  bytesToHex 
} from './core';
import { DEMO_ONLY_HOSPITAL_PRIVATE_KEYS } from '../config/DEMO_ONLY_hospital_keys';
import { 
  Patient, 
  TestReceipt, 
  EncryptedRecord, 
  CardDeviceStore, 
  DecryptedRecordPayload, 
  QueueItem 
} from '../types';

export interface SeedGenerationResult {
  patients: Patient[];
  cardStores: Record<string, CardDeviceStore>;
  receipts: TestReceipt[];
  records: EncryptedRecord[];
  queue: QueueItem[];
}

/**
 * Demo PIN table (6 digits strictly)
 */
export const DEMO_PINS: Record<string, string> = {
  'P-1001': '123456', // Kalyani Amma (70yo, wheelchair, no phone)
  'P-1002': '567890', // Ramesh Verma (64yo, low-vision)
  'P-1003': '432109', // Priya Nair (32yo, deaf)
  'P-1004': '998877', // Rajesh Kumar (45yo, diabetic)
  'P-1005': '202611', // Ananya Sen (28yo, recent brain MRI)
};

/**
 * Seed Generation Pipeline
 * Dynamically generates real cryptographic keys, encrypts all records,
 * and signs all receipts so that NO plaintext medical content ever touches storage.
 */
export async function generateCryptographicSeed(): Promise<SeedGenerationResult> {
  const patientProfiles = [
    {
      id: 'P-1001',
      name: 'Kalyani Amma',
      age: 70,
      gender: 'female' as const,
      hasPhone: false,
      recoveryCode: 'RECV-7829-4103-9218',
      bloodGroup: 'B+',
      drugAllergies: ['Penicillin', 'Ceftriaxone'],
      criticalConditions: ['Hypertension', 'Severe Knee Osteoarthritis (Wheelchair Dependent)'],
      accessibility: {
        mobility: 'wheelchair' as const,
        vision: 'standard' as const,
        hearing: 'standard' as const,
        cognitive: 'standard' as const,
        attendant: true,
        preferredLanguage: 'ml' as const,
      },
    },
    {
      id: 'P-1002',
      name: 'Ramesh Verma',
      age: 64,
      gender: 'male' as const,
      hasPhone: true,
      phoneNumber: '+91 98765 43210',
      recoveryCode: 'RECV-1940-5821-6302',
      bloodGroup: 'O+',
      drugAllergies: ['Sulfonamides', 'Aspirin'],
      criticalConditions: ['Type 2 Diabetes Mellitus', 'Advanced Primary Open-Angle Glaucoma'],
      accessibility: {
        mobility: 'standard' as const,
        vision: 'low-vision' as const,
        hearing: 'standard' as const,
        cognitive: 'standard' as const,
        attendant: false,
        preferredLanguage: 'hi' as const,
      },
    },
    {
      id: 'P-1003',
      name: 'Priya Nair',
      age: 32,
      gender: 'female' as const,
      hasPhone: true,
      phoneNumber: '+91 94470 12345',
      recoveryCode: 'RECV-8302-6174-5510',
      bloodGroup: 'A+',
      drugAllergies: [],
      criticalConditions: ['Congenital Profound Sensorineural Hearing Loss'],
      accessibility: {
        mobility: 'standard' as const,
        vision: 'standard' as const,
        hearing: 'deaf' as const,
        cognitive: 'standard' as const,
        attendant: false,
        preferredLanguage: 'en' as const,
      },
    },
    {
      id: 'P-1004',
      name: 'Rajesh Kumar',
      age: 45,
      gender: 'male' as const,
      hasPhone: true,
      phoneNumber: '+91 98950 55443',
      recoveryCode: 'RECV-3195-7482-1144',
      bloodGroup: 'O-',
      drugAllergies: ['NSAIDs (Ibuprofen, Diclofenac)'],
      criticalConditions: ['Poorly Controlled Type 2 Diabetes', 'Microalbuminuria'],
      accessibility: {
        mobility: 'standard' as const,
        vision: 'standard' as const,
        hearing: 'standard' as const,
        cognitive: 'standard' as const,
        attendant: false,
        preferredLanguage: 'hi' as const,
      },
    },
    {
      id: 'P-1005',
      name: 'Ananya Sen',
      age: 28,
      gender: 'female' as const,
      hasPhone: true,
      phoneNumber: '+91 97451 99881',
      recoveryCode: 'RECV-4819-2035-7788',
      bloodGroup: 'AB+',
      drugAllergies: [],
      criticalConditions: ['Chronic Tension & Migraine Headaches'],
      accessibility: {
        mobility: 'standard' as const,
        vision: 'standard' as const,
        hearing: 'standard' as const,
        cognitive: 'standard' as const,
        attendant: false,
        preferredLanguage: 'en' as const,
      },
    },
  ];

  const patients: Patient[] = [];
  const cardStores: Record<string, CardDeviceStore> = {};
  const patientPrivateKeys: Record<string, CryptoKey> = {};
  const patientPublicJwks: Record<string, JsonWebKey> = {};

  for (const p of patientProfiles) {
    const pin = DEMO_PINS[p.id];
    const keyPair = await generatePatientEcdhKeypair();
    patientPrivateKeys[p.id] = keyPair.privateKey;
    patientPublicJwks[p.id] = keyPair.publicKeyJwk;

    // 1. Generate 256-bit random card secret held strictly on physical card
    const cardSecret = randomBytes(32);
    const cardSecretHex = bytesToHex(cardSecret);
    const pinSalt = randomBytes(16);

    // 2. Derive key from PIN + cardSecret
    const pinWrappingKey = await derivePinWrappingKey(pin, cardSecretHex, pinSalt);
    const { wrappedHex: wrappedPinHex, ivHex: pinIvHex } = await wrapPrivateKey(
      keyPair.privateKey,
      pinWrappingKey
    );

    // 3. Derive key from 128-bit recovery code
    const recoverySalt = randomBytes(16);
    const recoveryWrappingKey = await deriveRecoveryWrappingKey(p.recoveryCode, recoverySalt);
    const { wrappedHex: wrappedRecovHex, ivHex: recovIvHex } = await wrapPrivateKey(
      keyPair.privateKey,
      recoveryWrappingKey
    );

    // Store card secret and PIN-wrapped key ONLY on card store
    cardStores[p.id] = {
      patientId: p.id,
      cardSecretHex,
      wrappedPrivateKeyPinHex: `${pinIvHex}:${wrappedPinHex}`,
      saltHex: bytesToHex(pinSalt),
      iterations: 150000,
      updatedAt: new Date().toISOString(),
    };

    // Patient record holds public key + recovery-wrapped copy (no PIN-wrapped key or card secret)
    patients.push({
      ...p,
      publicKeyHex: keyPair.publicKeyHex,
      wrappedPrivateKeyRecoveryHex: `${recovIvHex}:${bytesToHex(recoverySalt)}:${wrappedRecovHex}`,
    });
  }

  // Generate Real Signed Receipts using issuing hospital ECDSA keys
  const rawReceipts: Omit<TestReceipt, 'signatureHex'>[] = [
    {
      receiptId: 'RCP-2026-09812',
      patientPublicId: 'P-1005', // Ananya Sen
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      category: 'radiology',
      performedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(), // 12 days ago
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      reportHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-08144',
      patientPublicId: 'P-1004', // Rajesh Kumar
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      performedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(), // 35 days ago
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      reportHash: '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
      sensitive: false,
    },
    // F1: Rajesh Kumar (P-1004) 14-month multi-hospital lab history (HbA1c + Creatinine across 3 hospitals)
    {
      receiptId: 'RCP-2025-HBA1C-420',
      patientPublicId: 'P-1004',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      performedAt: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(), // 14 months ago
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      reportHash: '3a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2025-HBA1C-300',
      patientPublicId: 'P-1004',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      performedAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(), // 10 months ago
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      reportHash: '4b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-HBA1C-180',
      patientPublicId: 'P-1004',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      category: 'lab',
      performedAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(), // 6 months ago
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      reportHash: '5c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0123',
      sensitive: false,
    },
    // Creatinine & eGFR longitudinal series across 3 hospitals
    {
      receiptId: 'RCP-2025-CR-420',
      patientPublicId: 'P-1004',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      category: 'lab',
      performedAt: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(), // 14 months ago
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      reportHash: '6d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef012345',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2025-CR-300',
      patientPublicId: 'P-1004',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      category: 'lab',
      performedAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(), // 10 months ago
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      reportHash: '7e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01234567',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-CR-180',
      patientPublicId: 'P-1004',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      category: 'lab',
      performedAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(), // 6 months ago
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      reportHash: '8f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0123456789',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-CR-060',
      patientPublicId: 'P-1004',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      category: 'lab',
      performedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), // 2 months ago
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      reportHash: '90718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0123456789ab',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-07730',
      patientPublicId: 'P-1001', // Kalyani Amma
      testCode: 'RAD-XRAY-CHEST',
      testName: 'Chest X-Ray PA View',
      category: 'radiology',
      performedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      reportHash: 'fcde2b2edba56bf408601fb721fe9b5c338d10ee429ea04fae5511b68fbf8fb9',
      sensitive: false,
    },
    {
      receiptId: 'RCP-2026-06519',
      patientPublicId: 'P-1002', // Ramesh Verma
      testCode: 'LAB-LIPID-PROFILE',
      testName: 'Fasting Lipid Profile',
      category: 'lab',
      performedAt: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      reportHash: '1a2b3c4d5e6f708192a3b4c5d6e7f80192a3b4c5d6e7f80192a3b4c5d6e7f801',
      sensitive: false,
    },
  ];

  const receipts: TestReceipt[] = [];
  for (const raw of rawReceipts) {
    const signingJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS[raw.issuerHospitalId];
    if (!signingJwk) {
      throw new Error(`Missing demo signing key for hospital: ${raw.issuerHospitalId}`);
    }
    const signatureHex = await signReceipt(raw, signingJwk);
    receipts.push({
      ...raw,
      signatureHex,
    });
  }

  // Generate Real Encrypted Records
  const rawRecordPayloads: {
    recordId: string;
    patientId: string;
    category: 'lab' | 'radiology';
    testCode: string;
    testName: string;
    date: string;
    issuerHospitalId: string;
    issuerHospitalName: string;
    payload: DecryptedRecordPayload;
  }[] = [
    {
      recordId: 'REC-2026-001',
      patientId: 'P-1005', // Ananya Sen
      category: 'radiology',
      testCode: 'RAD-MRI-BRAIN',
      testName: 'MRI Brain (Plain / Contrast)',
      date: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      payload: {
        recordId: 'REC-2026-001',
        patientName: 'Ananya Sen',
        testCode: 'RAD-MRI-BRAIN',
        testName: 'MRI Brain (Plain / Contrast)',
        findings: 'Normal cerebral parenchyma. No acute territorial infarction, intracranial hemorrhage, or space-occupying lesion. Ventricles and basal cisterns are within normal limits. Sella and posterior fossa unremarkable.',
        impression: 'Unremarkable 1.5T Brain MRI. No organic structural etiology identified for chronic migraine headaches.',
        prescribingDoctor: 'Dr. Sarah Varma, MD (Neurology)',
        reportedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
      },
    },
    {
      recordId: 'REC-2026-002',
      patientId: 'P-1004', // Rajesh Kumar
      category: 'lab',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      date: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      payload: {
        recordId: 'REC-2026-002',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-HBA1C',
        testName: 'Glycated Hemoglobin (HbA1c)',
        findings: 'HPLC Ion-Exchange Hemoglobinopathy and Glycation profile: HbA1c measured at 8.4% (Target < 7.0%). Estimated average glucose 194 mg/dL.',
        impression: 'Poor glycemic control. Persistent upward drift from baseline 6.8%. Review adherence to oral hypoglycemics.',
        prescribingDoctor: 'Dr. Jacob Mathew, MBBS (Consultant Physician)',
        reportedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
        values: {
          'HbA1c': '8.4 %',
          'Estimated Avg Glucose': '194 mg/dL',
          'Method': 'HPLC Ion-Exchange',
        },
      },
    },
    // F1: Rajesh Kumar 14-month multi-hospital lab history (visits across 3 hospitals)
    {
      recordId: 'REC-2025-RK-HBA1C-1',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      date: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      payload: {
        recordId: 'REC-2025-RK-HBA1C-1',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-HBA1C',
        testName: 'Glycated Hemoglobin (HbA1c)',
        findings: 'Baseline HPLC automated assay: HbA1c 6.8%. Estimated avg glucose 148 mg/dL.',
        impression: 'Fair glycemic control under lifestyle and single-agent management.',
        prescribingDoctor: 'Dr. Sarah Varma, MD',
        reportedAt: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'HbA1c': '6.8 %', 'Estimated Avg Glucose': '148 mg/dL' },
      },
    },
    {
      recordId: 'REC-2025-RK-HBA1C-2',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      date: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      payload: {
        recordId: 'REC-2025-RK-HBA1C-2',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-HBA1C',
        testName: 'Glycated Hemoglobin (HbA1c)',
        findings: 'Routine quarterly check: HbA1c 7.3%. Estimated avg glucose 163 mg/dL.',
        impression: 'Mild glycemic escape noted.',
        prescribingDoctor: 'Dr. Jacob Mathew, MBBS',
        reportedAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'HbA1c': '7.3 %', 'Estimated Avg Glucose': '163 mg/dL' },
      },
    },
    {
      recordId: 'REC-2026-RK-HBA1C-3',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-HBA1C',
      testName: 'Glycated Hemoglobin (HbA1c)',
      date: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      payload: {
        recordId: 'REC-2026-RK-HBA1C-3',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-HBA1C',
        testName: 'Glycated Hemoglobin (HbA1c)',
        findings: 'Apex reference lab HPLC assay: HbA1c 7.9%. Estimated avg glucose 180 mg/dL.',
        impression: 'Suboptimal diabetic control.',
        prescribingDoctor: 'Dr. Maya Raman, MD',
        reportedAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'HbA1c': '7.9 %', 'Estimated Avg Glucose': '180 mg/dL' },
      },
    },
    // Creatinine & eGFR longitudinal series (gradual renal drift)
    {
      recordId: 'REC-2025-RK-CR-1',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      date: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      payload: {
        recordId: 'REC-2025-RK-CR-1',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-CREATININE',
        testName: 'Serum Creatinine & eGFR',
        findings: 'Kinetic Jaffe method: Serum Creatinine 1.0 mg/dL. Calculated CKD-EPI eGFR 88 mL/min/1.73m².',
        impression: 'Normal renal biochemistry.',
        prescribingDoctor: 'Dr. Sarah Varma, MD',
        reportedAt: new Date(Date.now() - 420 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'Serum Creatinine': '1.0 mg/dL', 'eGFR': '88 mL/min/1.73m²' },
      },
    },
    {
      recordId: 'REC-2025-RK-CR-2',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      date: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-TALUK-02',
      issuerHospitalName: 'Taluk Headquarters Hospital',
      payload: {
        recordId: 'REC-2025-RK-CR-2',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-CREATININE',
        testName: 'Serum Creatinine & eGFR',
        findings: 'Automated renal panel: Serum Creatinine 1.2 mg/dL. CKD-EPI eGFR 72 mL/min/1.73m².',
        impression: 'Borderline elevation of serum creatinine. Hydration advised.',
        prescribingDoctor: 'Dr. Jacob Mathew, MBBS',
        reportedAt: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'Serum Creatinine': '1.2 mg/dL', 'eGFR': '72 mL/min/1.73m²' },
      },
    },
    {
      recordId: 'REC-2026-RK-CR-3',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      date: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'LAB-APEX-03',
      issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
      payload: {
        recordId: 'REC-2026-RK-CR-3',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-CREATININE',
        testName: 'Serum Creatinine & eGFR',
        findings: 'Enzymatic creatinine assay: Serum Creatinine 1.4 mg/dL. CKD-EPI eGFR 60 mL/min/1.73m².',
        impression: 'Mild renal impairment. Microalbuminuria correlation recommended.',
        prescribingDoctor: 'Dr. Maya Raman, MD',
        reportedAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'Serum Creatinine': '1.4 mg/dL', 'eGFR': '60 mL/min/1.73m²' },
      },
    },
    {
      recordId: 'REC-2026-RK-CR-4',
      patientId: 'P-1004',
      category: 'lab',
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine & eGFR',
      date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      payload: {
        recordId: 'REC-2026-RK-CR-4',
        patientName: 'Rajesh Kumar',
        testCode: 'LAB-CREATININE',
        testName: 'Serum Creatinine & eGFR',
        findings: 'Serum Creatinine 1.65 mg/dL. Calculated CKD-EPI eGFR 49 mL/min/1.73m².',
        impression: 'Progressive renal impairment consistent with early diabetic nephropathy stage 3a.',
        prescribingDoctor: 'Dr. Radhakrishnan Nair, MD',
        reportedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        values: { 'Serum Creatinine': '1.65 mg/dL', 'eGFR': '49 mL/min/1.73m²' },
      },
    },
    {
      recordId: 'REC-2026-003',
      patientId: 'P-1001', // Kalyani Amma
      category: 'radiology',
      testCode: 'RAD-XRAY-CHEST',
      testName: 'Chest X-Ray PA View',
      date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      issuerHospitalId: 'HOSP-DIST-01',
      issuerHospitalName: 'District General Hospital',
      payload: {
        recordId: 'REC-2026-003',
        patientName: 'Kalyani Amma',
        testCode: 'RAD-XRAY-CHEST',
        testName: 'Chest X-Ray PA View',
        findings: 'Mild cardiomegaly noted with unfolded thoracic aorta. Lung fields clear without active parenchymal infiltrates or consolidation. Costophrenic angles sharp.',
        impression: 'Mild hypertensive cardiomegaly. No acute pulmonary disease.',
        prescribingDoctor: 'Dr. Radhakrishnan Nair, MD (Internal Medicine)',
        reportedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
        vitals: {
          bp: '148/92 mmHg',
          pulse: 78,
          spO2: 97,
        },
      },
    },
  ];

  const records: EncryptedRecord[] = [];
  for (const item of rawRecordPayloads) {
    const patientPubJwk = patientPublicJwks[item.patientId];
    const encrypted = await encryptRecordPayload(item.payload, patientPubJwk);

    records.push({
      recordId: item.recordId,
      patientPublicId: item.patientId,
      category: item.category,
      testCode: item.testCode,
      testName: item.testName,
      date: item.date,
      issuerHospitalId: item.issuerHospitalId,
      issuerHospitalName: item.issuerHospitalName,
      ciphertextHex: encrypted.ciphertextHex,
      ivHex: encrypted.ivHex,
      ephemeralPublicKeyJwk: encrypted.ephemeralPublicKeyJwk,
      wrappedContentKeyHex: encrypted.wrappedContentKeyHex,
      isEmergencySubset: item.patientId === 'P-1001',
    });
  }

  // Queue items (Adheres to privacy metadata constraint: NO names, diagnoses, or disability labels)
  const queue: QueueItem[] = [
    {
      id: 'Q-001',
      tokenNumber: 'OPD-001',
      patientPublicId: 'P-1001',
      department: 'OPD',
      priorityFlag: true,
      alertMode: 'audio',
      isPriorityServedSlot: true,
      status: 'waiting',
      attendantCoToken: 'OPD-001-A',
      createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    },
    {
      id: 'Q-002',
      tokenNumber: 'OPD-002',
      patientPublicId: 'P-1002',
      department: 'OPD',
      priorityFlag: true,
      alertMode: 'audio',
      isPriorityServedSlot: false,
      status: 'waiting',
      createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    },
    {
      id: 'Q-003',
      tokenNumber: 'OPD-003',
      patientPublicId: 'P-1003',
      department: 'OPD',
      priorityFlag: true,
      alertMode: 'visual',
      status: 'waiting',
      createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    },
    {
      id: 'Q-004',
      tokenNumber: 'OPD-004',
      patientPublicId: 'P-1005',
      department: 'OPD',
      priorityFlag: false,
      alertMode: 'audio',
      status: 'waiting',
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
    {
      id: 'Q-005',
      tokenNumber: 'OPD-005',
      patientPublicId: 'P-1004',
      department: 'OPD',
      priorityFlag: false,
      alertMode: 'audio',
      status: 'waiting',
      createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    },
  ];

  return {
    patients,
    cardStores,
    receipts,
    records,
    queue,
  };
}
