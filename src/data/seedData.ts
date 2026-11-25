import { Patient, TestReceipt, EncryptedRecord, QueueItem } from '../types';

/**
 * 5 Synthetic Patients complying strictly with SPEC Section 5 (P0 Item 1)
 * Includes:
 * 1. 70-year-old widow with wheelchair and no phone
 * 2. Low-vision patient (64 yo)
 * 3. Deaf patient (32 yo)
 * 4. Routine diabetic patient
 * 5. Patient with recent Brain MRI from Apex Diagnostics within duplicate window
 */
export const SEED_PATIENTS: Patient[] = [
  {
    id: 'P-1001',
    name: 'Kalyani Amma',
    age: 70,
    gender: 'female',
    hasPhone: false,
    phoneNumber: undefined,
    recoveryCode: 'RECV-7829-4103',
    pin: '1234',
    bloodGroup: 'B+',
    drugAllergies: ['Penicillin', 'Ceftriaxone'],
    criticalConditions: ['Hypertension', 'Severe Knee Osteoarthritis (Wheelchair Dependent)'],
    accessibility: {
      mobility: 'wheelchair',
      vision: 'standard',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: true,
      preferredLanguage: 'ml',
    },
    publicKeyHex: '047a8b34c19ef023d8b139ec49b207567848651910efad76512390abcd89ef12781034cba8192837465019283746501928374650192837465019283746501928',
    wrappedPrivateKeyPinHex: 'e5792b01c345d8172901aefb83495801c876251409381274bcde819237461524351627384950a1b2c3d4e5f60718293a',
    wrappedPrivateKeyRecoveryHex: '91823746501928374650192837465019a1b2c3d4e5f607182930a1b2c3d4e5f67182930a1b2c3d4e5f607182930a1b2c',
  },
  {
    id: 'P-1002',
    name: 'Ramesh Verma',
    age: 64,
    gender: 'male',
    hasPhone: true,
    phoneNumber: '+91 98765 43210',
    recoveryCode: 'RECV-1940-5821',
    pin: '5678',
    bloodGroup: 'O+',
    drugAllergies: ['Sulfonamides', 'Aspirin'],
    criticalConditions: ['Type 2 Diabetes Mellitus', 'Advanced Primary Open-Angle Glaucoma'],
    accessibility: {
      mobility: 'standard',
      vision: 'low-vision',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: false,
      preferredLanguage: 'hi',
    },
    publicKeyHex: '048b9c45d20fa134e9c240fd50c318678959762021fab887623401bcde90fa23892145dcb9203948576120394857612039485761203948576120394857612039',
    wrappedPrivateKeyPinHex: 'f6803c12d456e9283012bf0c94506912d987362510492385cdef9203485726354627384950a1b2c3d4e5f60718293a4b',
    wrappedPrivateKeyRecoveryHex: '02934857612039485761203948576120b2c3d4e5f607182930a1b2c3d4e5f67182930a1b2c3d4e5f607182930a1b2c3d',
  },
  {
    id: 'P-1003',
    name: 'Priya Nair',
    age: 32,
    gender: 'female',
    hasPhone: true,
    phoneNumber: '+91 94470 12345',
    recoveryCode: 'RECV-8302-6174',
    pin: '4321',
    bloodGroup: 'A+',
    drugAllergies: [],
    criticalConditions: ['Congenital Profound Sensorineural Hearing Loss'],
    accessibility: {
      mobility: 'standard',
      vision: 'standard',
      hearing: 'deaf',
      cognitive: 'standard',
      attendant: false,
      preferredLanguage: 'en',
    },
    publicKeyHex: '049cad56e310b245fac3510e61d4297890608731320bc998734512cdef010b34903256edca314059687231405968723140596872314059687231405968723140',
    wrappedPrivateKeyPinHex: '07914d23e567f0394123c01da5617023ea98473621503496def003145968374657384950a1b2c3d4e5f60718293a4b5c',
    wrappedPrivateKeyRecoveryHex: '13045968723140596872314059687231c3d4e5f607182930a1b2c3d4e5f67182930a1b2c3d4e5f607182930a1b2c3d4e',
  },
  {
    id: 'P-1004',
    name: 'Rajesh Kumar',
    age: 45,
    gender: 'male',
    hasPhone: true,
    phoneNumber: '+91 98950 55443',
    recoveryCode: 'RECV-3195-7482',
    pin: '9988',
    bloodGroup: 'O-',
    drugAllergies: ['NSAIDs (Ibuprofen, Diclofenac)'],
    criticalConditions: ['Poorly Controlled Type 2 Diabetes', 'Microalbuminuria'],
    accessibility: {
      mobility: 'standard',
      vision: 'standard',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: false,
      preferredLanguage: 'hi',
    },
    publicKeyHex: '04adbe67f421c3560bd4621f72e5308901719842431cd009845623def0121c45014367fedb425160798342516079834251607983425160798342516079834251',
    wrappedPrivateKeyPinHex: '18025e34f67801405234d12eb6728134fb09584732614507ef01142560794857684950a1b2c3d4e5f60718293a4b5c6d',
    wrappedPrivateKeyRecoveryHex: '24156079834251607983425160798342d4e5f607182930a1b2c3d4e5f67182930a1b2c3d4e5f607182930a1b2c3d4e5f',
  },
  {
    id: 'P-1005',
    name: 'Ananya Sen',
    age: 28,
    gender: 'female',
    hasPhone: true,
    phoneNumber: '+91 97451 99881',
    recoveryCode: 'RECV-4819-2035',
    pin: '2026',
    bloodGroup: 'AB+',
    drugAllergies: [],
    criticalConditions: ['Chronic Tension & Migraine Headaches'],
    accessibility: {
      mobility: 'standard',
      vision: 'standard',
      hearing: 'standard',
      cognitive: 'standard',
      attendant: false,
      preferredLanguage: 'en',
    },
    publicKeyHex: '04be0f780532d4671ce5732083f6419012820953542de110956734ef01232d561254780fec536271809453627180945362718094536271809453627180945362',
    wrappedPrivateKeyPinHex: '29136f45078912516345e23fc78392450c1a695843725618f0122536718059687950a1b2c3d4e5f60718293a4b5c6d7e',
    wrappedPrivateKeyRecoveryHex: '35267180945362718094536271809453e5f607182930a1b2c3d4e5f67182930a1b2c3d4e5f607182930a1b2c3d4e5f60',
  },
];

/**
 * Seeded Signed Receipts
 * Note: Ananya Sen (P-1005) has a signed MRI Brain receipt issued 12 days ago
 * by LAB-APEX-03. This triggers the hero duplicate warning when Doctor orders MRI Brain!
 */
export const SEED_RECEIPTS: TestReceipt[] = [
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
    signatureHex: '3045022100a89d71f45c9284bb11928374a5e01b38f830491823901bcae82930485712903402207f12930485710293847561029384756102938475610293847561029384756102',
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
    signatureHex: '3046022100c59e82056d0395cc22039485b6f12c49a941502934012cdbf9304159682301450221008a23049586721034958672103495867210349586721034958672103495867210',
  },
  {
    receiptId: 'RCP-2026-07730',
    patientPublicId: 'P-1001', // Kalyani Amma
    testCode: 'RAD-XRAY-CHEST',
    testName: 'Chest X-Ray PA View',
    category: 'radiology',
    performedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(), // 40 days ago (expired recency window > 14 days)
    issuerHospitalId: 'HOSP-DIST-01',
    issuerHospitalName: 'District General Hospital',
    reportHash: 'fcde2b2edba56bf408601fb721fe9b5c338d10ee429ea04fae5511b68fbf8fb9',
    sensitive: false,
    signatureHex: '304402201b2c3d4e5f607182930a1b2c3d4e5f607182930a1b2c3d4e5f607182930a1b2c02203c4d5e6f708192a3b4c5d6e7f80192a3b4c5d6e7f80192a3b4c5d6e7f80192a3',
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
    signatureHex: '3045022100d70f93167e1406dd33140596c7023d50b052613045123deca04152607934125602209b34150697832145069783214506978321450697832145069783214506978321',
  },
];

/**
 * Seeded Encrypted Records
 * Firestore stores ONLY ciphertext + metadata (Section 4 & 5.1).
 * When decrypted with patient PIN/key, yields structured clinical observations.
 */
export const SEED_ENCRYPTED_RECORDS: EncryptedRecord[] = [
  {
    recordId: 'REC-2026-001',
    patientPublicId: 'P-1005',
    category: 'radiology',
    testCode: 'RAD-MRI-BRAIN',
    testName: 'MRI Brain (Plain / Contrast)',
    date: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    issuerHospitalId: 'LAB-APEX-03',
    issuerHospitalName: 'Apex Diagnostic & Imaging Centre',
    ciphertextHex: '4a8f9c103e5d7b29a1b4c6e8f01234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    ivHex: '3a1b2c4d5e6f708192a3b4c5',
    ephemeralPublicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'e1_a2B3c4D5e6F7g8H9i0J1k2L3m4N5o6P7q8R9s0T1',
      y: 'u2_v3W4x5Y6z7A8b9C0d1E2f3G4h5I6j7K8l9M0n1O2',
    },
    wrappedContentKeyHex: '9f8e7d6c5b4a39281706f5e4d3c2b1a0',
  },
  {
    recordId: 'REC-2026-002',
    patientPublicId: 'P-1004',
    category: 'lab',
    testCode: 'LAB-HBA1C',
    testName: 'Glycated Hemoglobin (HbA1c)',
    date: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(),
    issuerHospitalId: 'HOSP-TALUK-02',
    issuerHospitalName: 'Taluk Headquarters Hospital',
    ciphertextHex: '7b29a1b4c6e8f01234567890abcdef1234567890abcdef1234567890abcdef4a8f9c103e5d1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    ivHex: '4b2c3d5e6f708192a3b4c5d6',
    ephemeralPublicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'f2_b3C4d5E6f7G8h9I0j1K2l3M4n5O6p7Q8r9S0t1U2',
      y: 'v3_w4X5y6Z7a8B9c0D1e2F3g4H5i6J7k8L9m0N1o2P3',
    },
    wrappedContentKeyHex: '8e7d6c5b4a39281706f5e4d3c2b1a09f',
  },
  {
    recordId: 'REC-2026-003',
    patientPublicId: 'P-1001',
    category: 'radiology',
    testCode: 'RAD-XRAY-CHEST',
    testName: 'Chest X-Ray PA View',
    date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
    issuerHospitalId: 'HOSP-DIST-01',
    issuerHospitalName: 'District General Hospital',
    ciphertextHex: 'c6e8f01234567890abcdef1234567890abcdef1234567890abcdef4a8f9c103e5d7b29a1b41234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    ivHex: '5c3d4e6f708192a3b4c5d6e7',
    ephemeralPublicKeyJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: 'g3_c4D5e6F7g8H9i0J1k2L3m4N5o6P7q8R9s0T1u2V3',
      y: 'w4_x5Y6z7A8b9C0d1E2f3G4h5I6j7K8l9M0n1O2p3Q4',
    },
    wrappedContentKeyHex: '7d6c5b4a39281706f5e4d3c2b1a09f8e',
    isEmergencySubset: true,
  },
];

/**
 * Seeded Live Smart Queue items
 * Demonstrates OPD, Lab, X-Ray, CT, MRI queues and priority handling
 */
export const SEED_QUEUE_ITEMS: QueueItem[] = [
  {
    id: 'Q-001',
    tokenNumber: 'OPD-001',
    patientId: 'P-1001', // Kalyani Amma (70 yo, wheelchair)
    patientName: 'Kalyani Amma',
    patientAge: 70,
    department: 'OPD',
    priorityFlag: true, // Priority 60+ / wheelchair
    isPriorityServedSlot: true,
    status: 'waiting',
    attendantCoToken: 'OPD-001-A', // Companion token
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    estimatedWaitMinutes: 5,
  },
  {
    id: 'Q-002',
    tokenNumber: 'OPD-002',
    patientId: 'P-1002', // Ramesh Verma (64 yo, low-vision)
    patientName: 'Ramesh Verma',
    patientAge: 64,
    department: 'OPD',
    priorityFlag: true,
    isPriorityServedSlot: false,
    status: 'waiting',
    createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    estimatedWaitMinutes: 12,
  },
  {
    id: 'Q-003',
    tokenNumber: 'OPD-003',
    patientId: 'P-1003', // Priya Nair (32 yo, deaf)
    patientName: 'Priya Nair',
    patientAge: 32,
    department: 'OPD',
    priorityFlag: true, // Disability priority
    hearingImpaired: true,
    status: 'waiting',
    createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    estimatedWaitMinutes: 18,
  },
  {
    id: 'Q-004',
    tokenNumber: 'OPD-004',
    patientId: 'P-1005', // Ananya Sen (28 yo)
    patientName: 'Ananya Sen',
    patientAge: 28,
    department: 'OPD',
    priorityFlag: false,
    status: 'waiting',
    createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    estimatedWaitMinutes: 24,
  },
  {
    id: 'Q-005',
    tokenNumber: 'OPD-005',
    patientId: 'P-1004', // Rajesh Kumar (45 yo)
    patientName: 'Rajesh Kumar',
    patientAge: 45,
    department: 'OPD',
    priorityFlag: false,
    status: 'waiting',
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    estimatedWaitMinutes: 30,
  },
];
