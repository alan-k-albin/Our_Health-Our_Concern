export type LanguageCode = 'en' | 'hi' | 'ml';

export interface AccessibilityProfile {
  mobility: 'standard' | 'wheelchair' | 'crutches';
  vision: 'standard' | 'low-vision' | 'blind';
  hearing: 'standard' | 'deaf';
  cognitive: 'standard' | 'simplified';
  attendant: boolean;
  preferredLanguage: LanguageCode;
}

export interface Patient {
  id: string; // e.g. "P-1001"
  name: string;
  age: number;
  gender: 'female' | 'male' | 'other';
  hasPhone: boolean;
  phoneNumber?: string;
  recoveryCode: string; // Printed 1-time recovery code (e.g. "RECV-7829-4103-9218")
  bloodGroup: string;
  drugAllergies: string[];
  criticalConditions: string[];
  accessibility: AccessibilityProfile;
  publicKeyHex: string;
  wrappedPrivateKeyRecoveryHex: string; // Server/central storage holds ONLY recovery-wrapped copy
  isRevoked?: boolean;
}

export interface CardDeviceStore {
  patientId: string;
  cardSecretHex: string; // 256-bit random secret stored ONLY on physical card/local device
  wrappedPrivateKeyPinHex: string; // Private key wrapped by PIN + cardSecret key
  saltHex: string; // Salt for PBKDF2
  iterations: number; // Configured iterations for PBKDF2
  updatedAt: string;
}

export interface Hospital {
  id: string;
  name: string;
  shortName: string;
  type: 'district' | 'taluk' | 'private_lab';
  location: string;
  contactNumber: string;
  publicKeyJwk: JsonWebKey;
}

export type TestCategory = 'lab' | 'radiology' | 'cardiology' | 'general';

export interface TestReceipt {
  receiptId: string;
  patientPublicId: string; // Matches patient's public identifier
  testCode: string; // e.g. "RAD-MRI-BRAIN"
  testName: string;
  category: TestCategory;
  performedAt: string; // ISO 8601
  issuerHospitalId: string;
  issuerHospitalName: string;
  reportHash: string; // SHA-256 of synthetic report content
  sensitive: boolean; // If true, encrypted to patient key
  signatureHex: string; // ECDSA P-256 signature by issuing hospital
}

export interface DuplicateRule {
  testCode: string;
  testName: string;
  category: TestCategory;
  recencyDays: number;
  estCostInr: number;
  clinicalNote: string; // "placeholder — clinician to validate"
  sensitive?: boolean; // If true, requires PIN-unlocked session for duplicate history check
}

export interface EncryptedRecord {
  recordId: string;
  patientPublicId: string;
  category: TestCategory;
  testCode: string;
  testName: string;
  date: string;
  issuerHospitalId: string;
  issuerHospitalName: string;
  // Encrypted content: AES-GCM encrypted payload, content key encrypted via ECDH
  ciphertextHex: string;
  ivHex: string;
  ephemeralPublicKeyJwk: JsonWebKey;
  wrappedContentKeyHex: string;
  // Metadata stored in Firestore for minimal querying
  isEmergencySubset?: boolean;
}

export interface DecryptedRecordPayload {
  recordId: string;
  patientName: string;
  testCode: string;
  testName: string;
  findings: string;
  impression: string;
  prescribingDoctor: string;
  reportedAt: string;
  vitals?: {
    bp?: string;
    pulse?: number;
    spO2?: number;
    temp?: string;
  };
  values?: Record<string, string | number>;
}

export type QueueDepartment = 
  | 'OPD' 
  | 'Orthopedics' 
  | 'Cardiology' 
  | 'Pediatrics' 
  | 'ENT' 
  | 'Lab' 
  | 'X-Ray' 
  | 'CT' 
  | 'MRI' 
  | 'Pharmacy';

export interface QueueItem {
  id: string; // e.g. "Q-12345"
  tokenNumber: string; // e.g. "OPD-012"
  patientPublicId: string; // Opaque ID e.g. "P-1001" (NO names or medical labels)
  department: QueueDepartment;
  priorityFlag: boolean; // Priority flag (60+ or mobility)
  alertMode: 'audio' | 'visual'; // Alert preference (visual for hearing impaired)
  status: 'waiting' | 'called' | 'in-progress' | 'completed' | 'cancelled';
  createdAt: string; // ISO timestamp
  calledAt?: string;
  completedAt?: string;
  attendantCoToken?: string; // e.g. "OPD-012-A"
  isPriorityServedSlot?: boolean; // Set if slot was a 10th priority served slot
}

export interface PrescriptionItem {
  id: string;
  drugName: string;
  dosage: string;
  purpose: string; // e.g. "Blood pressure control"
  timing: {
    morning: boolean;
    noon: boolean;
    night: boolean;
    beforeFood: boolean;
  };
  durationDays: number;
  stockAvailable: boolean;
  substituteNote?: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  date: string;
  items: PrescriptionItem[];
  dispensed: boolean;
  dispensedAt?: string;
  pharmacistName?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  previousHash: string;
  currentHash: string;
}

export type FallbackReason = 
  | 'timeout' 
  | 'http_error' 
  | 'schema_invalid' 
  | 'number_mismatch' 
  | 'not_configured'
  | 'invalid_key'
  | 'model_error'
  | 'quota_exceeded';

export type BriefStatus = 'AI response used' | `Fallback used: ${FallbackReason}`;

export interface AIBriefResponse {
  chronic_conditions_allergies: string[];
  lab_trends: string[];
  recent_scans: string[];
  duplicate_warnings: string[];
  explanation?: string;
  suggested_questions?: string[];
  notice: string; // "Clinician decides. AI output not clinically validated."
  status?: BriefStatus;
  fallbackReason?: FallbackReason;
}
