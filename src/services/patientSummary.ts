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

export interface PatientSummaryOptions {
  doctorNotes?: string;
  noUrgentProblemsApproved?: boolean;
}

/**
 * Generates deterministic, pre-translated patient summaries in English, Hindi, and Malayalam.
 * No free LLM translation of medical facts is permitted.
 * Templates strictly depend on findings:
 * - When there are no records, receipts, conditions, or doctor notes, shows a neutral line:
 *   "Your doctor will explain your results and next steps."
 * - Never states "no urgent problems" unless explicitly approved by the doctor.
 */
export function generateDeterministicPatientSummary(
  patient: Patient,
  records: DecryptedRecordPayload[] = [],
  receipts: TestReceipt[] = [],
  doctorName = 'Dr. Priya Varma, MD',
  options?: PatientSummaryOptions
): PatientSummary {
  const hasRecords = records.length > 0 || receipts.length > 0;
  const hasConditions = Boolean(patient.criticalConditions && patient.criticalConditions.length > 0);
  const hasDoctorNotes = Boolean(options?.doctorNotes && options.doctorNotes.trim().length > 0);
  const hasFindings = hasRecords || hasConditions || hasDoctorNotes;

  const noUrgentProblemsApproved = Boolean(options?.noUrgentProblemsApproved);

  let en: LocalizedSummaryContent;
  let hi: LocalizedSummaryContent;
  let ml: LocalizedSummaryContent;

  if (!hasFindings) {
    // Empty-record / no findings case: neutral line in all 3 languages
    en = {
      whatWasFound: 'Your doctor will explain your results and next steps.',
      nextSteps:
        'Please consult your attending doctor for clinical guidance and next steps. Bring your CareReceipt health card to every follow-up visit.',
      whenToReturn:
        'Follow your doctor\'s instructions for your next visit, or visit the OPD if you feel unwell.',
    };

    hi = {
      whatWasFound: 'आपके डॉक्टर आपके परिणाम और अगले कदम समझाएंगे।',
      nextSteps:
        'कृपया चिकित्सकीय मार्गदर्शन और अगले कदमों के लिए अपने डॉक्टर से परामर्श लें। प्रत्येक अस्पताल यात्रा में अपना हेल्थ कार्ड साथ लाएं।',
      whenToReturn:
        'अपनी अगली यात्रा के लिए अपने डॉक्टर के निर्देशों का पालन करें, या अस्वस्थ महसूस होने पर ओपीडी में आएं।',
    };

    ml = {
      whatWasFound: 'നിങ്ങളുടെ പരിശോധനാ ഫലങ്ങളും തുടർനടപടികളും ഡോക്ടർ വിശദീകരിക്കും.',
      nextSteps:
        'തുടർനടപടികൾക്കും നിർദ്ദേശങ്ങൾക്കുമായി ഡോക്ടറുമായി സംസാരിക്കുക. അടുത്ത തവണ വരുമ്പോഴും ഹെൽത്ത് കാർഡ് കൊണ്ടുവരിക.',
      whenToReturn:
        'അടുത്ത സന്ദർശനത്തിനായി ഡോക്ടറുടെ നിർദ്ദേശം പാലിക്കുക, അല്ലെങ്കിൽ അസ്വസ്ഥത തോന്നിയാൽ ഒപിഡി സന്ദർശിക്കുക.',
    };
  } else {
    // Findings present: build summary depending on actual findings
    const conditionsEn = patient.criticalConditions.join(', ');
    const conditionsHi = translateConditions(patient.criticalConditions, 'hi');
    const conditionsMl = translateConditions(patient.criticalConditions, 'ml');

    const totalTestsCount = records.length + receipts.length;
    const testCountNoteEn = totalTestsCount > 0 ? ` (${totalTestsCount} diagnostic test records on card)` : '';
    const testCountNoteHi = totalTestsCount > 0 ? ` (${totalTestsCount} जांच रिकॉर्ड कार्ड पर उपलब्ध)` : '';
    const testCountNoteMl = totalTestsCount > 0 ? ` (${totalTestsCount} പരിശോധനാ രേഖകൾ കാർഡിൽ ലഭ്യമാണ്)` : '';

    let whatEn = hasConditions
      ? `Health card review confirms active management for ${conditionsEn}.${testCountNoteEn}`
      : `Health card review completed.${testCountNoteEn}`;

    let whatHi = hasConditions
      ? `हेल्थ कार्ड रिकॉर्ड ${conditionsHi} के सक्रिय उपचार की पुष्टि करता है।${testCountNoteHi}`
      : `हेल्थ कार्ड समीक्षा पूरी हुई।${testCountNoteHi}`;

    let whatMl = hasConditions
      ? `ഹെൽത്ത് കാർഡ് പരിശോധനയിൽ ${conditionsMl} സംബന്ധിച്ച തുടർചികിത്സ സ്ഥിരീകരിച്ചു.${testCountNoteMl}`
      : `ഹെൽത്ത് കാർഡ് പരിശോധന പൂർത്തിയായി.${testCountNoteMl}`;

    if (noUrgentProblemsApproved) {
      whatEn += ' Doctor confirmed no urgent problems identified.';
      whatHi += ' डॉक्टर द्वारा पुष्टि की गई कि कोई गंभीर समस्या नहीं पाई गई।';
      whatMl += ' അടിയന്തിര പ്രശ്നങ്ങളൊന്നും കണ്ടെത്തിയിട്ടില്ലെന്ന് ഡോക്ടർ സ്ഥിരീകരിച്ചു.';
    }

    en = {
      whatWasFound: whatEn,
      nextSteps:
        'Take all prescribed medications on schedule as advised. Maintain a balanced diet, adequate hydration, and bring your CareReceipt health card to every follow-up visit.',
      whenToReturn:
        'Return for routine evaluation in 4 weeks, or report immediately to emergency OPD if you experience breathlessness, chest pain, severe dizziness, or worsening discomfort.',
    };

    hi = {
      whatWasFound: whatHi,
      nextSteps:
        'निर्देशानुसार समय पर सभी निर्धारित दवाएं लें। संतुलित आहार लें, पर्याप्त पानी पिएं और प्रत्येक अस्पताल यात्रा में अपना हेल्थ कार्ड साथ लाएं।',
      whenToReturn:
        '4 सप्ताह बाद नियमित जांच के लिए आएं, अथवा सांस लेने में कठिनाई, सीने में दर्द, अत्यधिक चक्कर या नई तकलीफ होने पर तुरंत अस्पताल आएं।',
    };

    ml = {
      whatWasFound: whatMl,
      nextSteps:
        'നിർദ്ദേശിച്ച മരുന്നുകൾ കൃത്യസമയത്ത് കഴിക്കുക. സമീകൃതാഹാരം കഴിക്കുകയും ആവശ്യത്തിന് വെള്ളം കുടിക്കുകയും ചെയ്യുക. അടുത്ത തവണ വരുമ്പോഴും ഹെൽത്ത് കാർഡ് കൊണ്ടുവരിക.',
      whenToReturn:
        '4 ആഴ്ചയ്ക്ക് ശേഷം തുടർപരിശോധനയ്ക്കായി വരിക. ശ്വാസതടസ്സം, നെഞ്ചുവേദന, കഠിനമായ തലകറക്കം അല്ലെങ്കിൽ പുതിയ അസ്വസ്ഥതകൾ ഉണ്ടായാൽ ഉടൻ ആശുപത്രിയിലെത്തുക.',
    };
  }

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
