export interface DrugCatalogueEntry {
  key: string;
  genericName: string;
  brandExamples: string[];
  purpose: {
    en: string;
    hi: string;
    ml: string;
  };
  aiSimplifiedPurpose?: {
    en: string;
    hi: string;
    ml: string;
  };
}

export const DRUG_CATALOGUE: Record<string, DrugCatalogueEntry> = {
  metformin: {
    key: 'metformin',
    genericName: 'Metformin Hydrochloride',
    brandExamples: ['Glycomet', 'Glucophage'],
    purpose: {
      en: 'Helps control blood sugar levels in type 2 diabetes by improving insulin sensitivity.',
      hi: 'टाइप 2 मधुमेह में रक्त शर्करा के स्तर को नियंत्रित करने में मदद करता है (needs native review)',
      ml: 'ടൈപ്പ് 2 പ്രമേഹത്തിൽ രക്തത്തിലെ പഞ്ചസാരയുടെ അളവ് നിയന്ത്രിക്കാൻ സഹായിക്കുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Lowers blood sugar after meals.',
      hi: 'भोजन के बाद रक्त शर्करा को कम करता है (needs native review)',
      ml: 'ഭക്ഷണത്തിന് ശേഷം രക്തത്തിലെ പഞ്ചസാര കുറയ്ക്കുന്നു (needs native review)',
    },
  },
  telmisartan: {
    key: 'telmisartan',
    genericName: 'Telmisartan',
    brandExamples: ['Telma', 'Micardis'],
    purpose: {
      en: 'Relaxes blood vessels to lower high blood pressure and protect kidney function.',
      hi: 'रक्त वाहिकाओं को शिथिल कर उच्च रक्तचाप कम करता है एवं गुर्दों की रक्षा करता है (needs native review)',
      ml: 'രക്തക്കുഴലുകൾ വികസിപ്പിച്ച് ഉയർന്ന രക്തസമ്മർദ്ദം കുറയ്ക്കുകയും വൃക്കകളെ സംരക്ഷിക്കുകയും ചെയ്യുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Keeps blood pressure healthy and safe.',
      hi: 'रक्तचाप को सामान्य और सुरक्षित रखता है (needs native review)',
      ml: 'രക്തസമ്മർദ്ദം നിയന്ത്രണവിധേയമായി നിലനിർത്തുന്നു (needs native review)',
    },
  },
  enalapril: {
    key: 'enalapril',
    genericName: 'Enalapril Maleate',
    brandExamples: ['Envas', 'Vasotec'],
    purpose: {
      en: 'Lowers high blood pressure and treats congestive heart failure.',
      hi: 'उच्च रक्तचाप को कम करता है और हृदय गति को सुचारू रखता है (needs native review)',
      ml: 'ഉയർന്ന രക്തസമ്മർദ്ദം കുറയ്ക്കുകയും ഹൃദയാരോഗ്യം നിലനിർത്തുകയും ചെയ്യുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Reduces strain on your heart.',
      hi: 'हृदय पर पड़ने वाले दबाव को कम करता है (needs native review)',
      ml: 'ഹൃദയത്തിന്റെ ആയാസം കുറയ്ക്കുന്നു (needs native review)',
    },
  },
  amlodipine: {
    key: 'amlodipine',
    genericName: 'Amlodipine Besylate',
    brandExamples: ['Amlong', 'Norvasc'],
    purpose: {
      en: 'Relaxes cardiac muscles to prevent chest pain and lower elevated blood pressure.',
      hi: 'उच्च रक्तचाप को नियंत्रित करता है और सीने में दर्द से बचाव करता है (needs native review)',
      ml: 'രക്തസമ്മർദ്ദം നിയന്ത്രിക്കുകയും നെഞ്ചുവേദന തടയുകയും ചെയ്യുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Eases blood flow through your vessels.',
      hi: 'रक्त वाहिकाओं में रक्त के प्रवाह को आसान बनाता है (needs native review)',
      ml: 'രക്തയോട്ടം സുഗമമാക്കാൻ സഹായിക്കുന്നു (needs native review)',
    },
  },
  paracetamol: {
    key: 'paracetamol',
    genericName: 'Paracetamol IP',
    brandExamples: ['Dolo 650', 'Calpol'],
    purpose: {
      en: 'Relieves mild to moderate pain, headache, and reduces fever temperature.',
      hi: 'हल्के से मध्यम दर्द, सिरदर्द और बुखार को कम करता है (needs native review)',
      ml: 'മിതമായ ശരീരവേദന, തലവേദന, പനി എന്നിവ ശമിപ്പിക്കുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Relieves pain and cools down fever.',
      hi: 'दर्द से राहत देता है और बुखार उतारता है (needs native review)',
      ml: 'വേദന കുറയ്ക്കുകയും പനി മാറ്റുകയും ചെയ്യുന്നു (needs native review)',
    },
  },
  atorvastatin: {
    key: 'atorvastatin',
    genericName: 'Atorvastatin Calcium',
    brandExamples: ['Atorva', 'Lipitor'],
    purpose: {
      en: 'Lowers bad cholesterol (LDL) and triglycerides to reduce cardiovascular event risks.',
      hi: 'खराब कोलेस्ट्रॉल को कम करके दिल के दौरे के जोखिम को घटाता है (needs native review)',
      ml: 'കൊളസ്ട്രോൾ കുറയ്ക്കുകയും ഹൃദയാഘാത സാധ്യത തടയുകയും ചെയ്യുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Cleans cholesterol out of blood vessels.',
      hi: 'रक्त वाहिकाओं से कोलेस्ट्रॉल को साफ करता है (needs native review)',
      ml: 'രക്തധമനികളിലെ കൊഴുപ്പ് കുറയ്ക്കുന്നു (needs native review)',
    },
  },
  glimepiride: {
    key: 'glimepiride',
    genericName: 'Glimepiride',
    brandExamples: ['Amaryl'],
    purpose: {
      en: 'Stimulates the pancreas to release natural insulin for blood glucose control.',
      hi: 'रक्त शर्करा को नियंत्रित करने के लिए प्राकृतिक इंसुलिन स्राव को बढ़ाता है (needs native review)',
      ml: 'രക്തത്തിലെ പഞ്ചസാര കുറയ്ക്കാൻ സ്വാഭാവിക ഇൻസുലിൻ ഉത്പാദിപ്പിക്കുന്നു (needs native review)',
    },
    aiSimplifiedPurpose: {
      en: 'Helps your body make more insulin.',
      hi: 'शरीर को अधिक इंसुलिन बनाने में मदद करता है (needs native review)',
      ml: 'കൂടുതൽ ഇൻസുലിൻ ഉത്പാദിപ്പിക്കാൻ സഹായിക്കുന്നു (needs native review)',
    },
  },
};

/**
 * Looks up human-written purpose line from drug catalogue.
 */
export function getDrugPurpose(
  drugName: string,
  lang: 'en' | 'hi' | 'ml' = 'en',
  useAiSimplified = false
): { purpose: string; isAiSimplified: boolean; label: string } {
  const norm = drugName.toLowerCase();
  for (const [key, entry] of Object.entries(DRUG_CATALOGUE)) {
    if (norm.includes(key)) {
      if (useAiSimplified && entry.aiSimplifiedPurpose) {
        return {
          purpose: entry.aiSimplifiedPurpose[lang] || entry.aiSimplifiedPurpose.en,
          isAiSimplified: true,
          label: 'AI-generated, pharmacist to review before sending',
        };
      }
      return {
        purpose: entry.purpose[lang] || entry.purpose.en,
        isAiSimplified: false,
        label: lang === 'en' ? 'Standard clinical catalogue' : 'needs native review',
      };
    }
  }

  // Fallback
  return {
    purpose: 'Clinician-prescribed therapeutic medication.',
    isAiSimplified: false,
    label: 'Standard clinical catalogue',
  };
}
