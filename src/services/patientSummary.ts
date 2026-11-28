import { Patient, DecryptedRecordPayload, TestReceipt } from '../types';

export interface LocalizedSummaryContent {
  whatWasFound: string;
  nextSteps: string;
  whenToReturn: string;
}

export interface PatientSummary {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  generatedAt: string;
  approvedByDoctor: boolean;
  approvedAt?: string;
  en: LocalizedSummaryContent;
  hi: LocalizedSummaryContent;
  ml: LocalizedSummaryContent;
}

const CONDITION_TRANSLATIONS: Record<string, { hi: string; ml: string }> = {
  Hypertension: { hi: 'उच्च रक्तचाप (हाई बीपी)', ml: 'രക്താതിമർദ്ദം (ഹൈ ബിപി)' },
  'Type 2 Diabetes': { hi: 'टाइप 2 मधुमेह (डायबिटीज)', ml: 'ടൈപ്പ് 2 പ്രമേഹം' },
  'Chronic Kidney Disease': { hi: 'क्रोनिक किडनी रोग', ml: 'ക്രോണിക് കിഡ്നി രോഗം' },
  Asthma: { hi: 'दमा (अस्थमा)', ml: 'ആസ്ത്മ' },
  CAD: { hi: 'हृदय रोग (सीएडी)', ml: 'ഹൃദ്രോഗം' },
};

function translateConditions(conditions: string[], lang: 'hi' | 'ml'): string {
  if (conditions.length === 0) return '';
  return conditions
    .map((c) => {
      const match = CONDITION_TRANSLATIONS[c];
      return match ? match[lang] : c;
    })
    .join(', ');
}

/**
 * Generates deterministic, pre-translated patient summaries in English, Hindi, and Malayalam.
 * No free LLM translation of medical facts is permitted.
 */
export function generateDeterministicPatientSummary(
  patient: Patient,
  _records: DecryptedRecordPayload[] = [],
  _receipts: TestReceipt[] = [],
  doctorName = 'Dr. Priya Varma, MD'
): PatientSummary {
  const hasConditions = patient.criticalConditions.length > 0;
  const conditionsEn = patient.criticalConditions.join(', ');
  const conditionsHi = translateConditions(patient.criticalConditions, 'hi');
  const conditionsMl = translateConditions(patient.criticalConditions, 'ml');

  const en: LocalizedSummaryContent = {
    whatWasFound: hasConditions
      ? `Health card review confirms active management for ${conditionsEn}. Available clinical and diagnostic records from this and prior facilities were reviewed.`
      : 'General clinical consultation completed. Vitals and prior health card records were reviewed with no acute emergencies identified.',
    nextSteps:
      'Take all prescribed medications on schedule as advised. Maintain a balanced diet, adequate hydration, and bring your CareReceipt health card to every follow-up visit.',
    whenToReturn:
      'Return for routine evaluation in 4 weeks, or report immediately to emergency OPD if you experience breathlessness, chest pain, severe dizziness, or worsening discomfort.',
  };

  const hi: LocalizedSummaryContent = {
    whatWasFound: hasConditions
      ? `हेल्थ कार्ड रिकॉर्ड ${conditionsHi} के सक्रिय उपचार की पुष्टि करता है। इस तथा पूर्व के सभी जांच रिकॉर्ड की डॉक्टर द्वारा समीक्षा की गई।`
      : 'सामान्य स्वास्थ्य जांच पूरी हुई। उपलब्ध स्वास्थ्य रिकॉर्ड और स्वास्थ्य संकेतकों की समीक्षा की गई तथा कोई गंभीर समस्या नहीं पाई गई।',
    nextSteps:
      'निर्देशानुसार समय पर सभी निर्धारित दवाएं लें। संतुलित आहार लें, पर्याप्त पानी पिएं और प्रत्येक अस्पताल यात्रा में अपना हेल्थ कार्ड साथ लाएं।',
    whenToReturn:
      '4 सप्ताह बाद नियमित जांच के लिए आएं, अथवा सांस लेने में कठिनाई, सीने में दर्द, अत्यधिक चक्कर या नई तकलीफ होने पर तुरंत अस्पताल आएं।',
  };

  const ml: LocalizedSummaryContent = {
    whatWasFound: hasConditions
      ? `ഹെൽത്ത് കാർഡ് പരിശോധനയിൽ ${conditionsMl} സംബന്ധിച്ച തുടർചികിത്സ സ്ഥിരീകരിച്ചു. ഇവിടെയും മുൻ ആശുപത്രികളിലും നടത്തിയ പരിശോധനാ ഫലങ്ങൾ ഡോക്ടർ വിലയിരുത്തി.`
      : 'പൊതുവായ ആരോഗ്യ പരിശോധന പൂർത്തിയായി. ലഭ്യമായ എല്ലാ ആരോഗ്യ രേഖകളും പരിശോധിച്ചു, അടിയന്തിര പ്രശ്നങ്ങളൊന്നും കണ്ടെത്തിയിട്ടില്ല.',
    nextSteps:
      'നിർദ്ദേശിച്ച മരുന്നുകൾ കൃത്യസമയത്ത് കഴിക്കുക. സമീകൃതാഹാരം കഴിക്കുകയും ആവശ്യത്തിന് വെള്ളം കുടിക്കുകയും ചെയ്യുക. അടുത്ത തവണ വരുമ്പോഴും ഹെൽത്ത് കാർഡ് കൊണ്ടുവരിക.',
    whenToReturn:
      '4 ആഴ്ചയ്ക്ക് ശേഷം തുടർപരിശോധനയ്ക്കായി വരിക. ശ്വാസതടസ്സം, നെഞ്ചുവേദന, കഠിനമായ തലകറക്കം അല്ലെങ്കിൽ പുതിയ അസ്വസ്ഥതകൾ ഉണ്ടായാൽ ഉടൻ ആശുപത്രിയിലെത്തുക.',
  };

  return {
    id: `summary-${patient.id}-${Date.now()}`,
    patientId: patient.id,
    patientName: patient.name,
    doctorName,
    generatedAt: new Date().toISOString(),
    approvedByDoctor: false,
    en,
    hi,
    ml,
  };
}

const STORAGE_SUMMARY_PREFIX = 'carereceipt_patient_summary_';

export function saveApprovedPatientSummary(summary: PatientSummary): void {
  try {
    localStorage.setItem(`${STORAGE_SUMMARY_PREFIX}${summary.patientId}`, JSON.stringify(summary));
  } catch (e) {
    console.warn('Failed to save patient summary:', e);
  }
}

export function getApprovedPatientSummary(patientId: string): PatientSummary | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_SUMMARY_PREFIX}${patientId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
