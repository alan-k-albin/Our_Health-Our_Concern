import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Pill, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Share2, 
  Copy, 
  Sun, 
  SunMedium, 
  Moon, 
  Utensils, 
  UtensilsCrossed,
  RefreshCw,
  Search,
  Check,
  Building2,
  ExternalLink
} from 'lucide-react';
import QRCode from 'qrcode';
import { storageService } from '../services/storage';
import { Prescription, Patient } from '../types';
import { getDrugPurpose } from '../config/drugCatalogue';
import { liveTraceService } from '../services/liveTrace';
import { getApprovedPatientSummary } from '../services/patientSummary';

type SupportedLang = 'en' | 'hi' | 'ml';

interface LocalizedPillLabels {
  title: string;
  patient: string;
  date: string;
  instructions: string;
  morning: string;
  noon: string;
  night: string;
  beforeFood: string;
  afterFood: string;
  durationDays: string;
  purpose: Record<string, string>;
  footer: string;
}

const PILL_LOCALIZATIONS: Record<SupportedLang, LocalizedPillLabels> = {
  en: {
    title: 'Hospital Medication Schedule',
    patient: 'Patient',
    date: 'Prescribed On',
    instructions: 'Take medicines as indicated by the icons below',
    morning: 'Morning',
    noon: 'Noon',
    night: 'Night',
    beforeFood: 'Take BEFORE food',
    afterFood: 'Take AFTER food',
    durationDays: 'days',
    purpose: {
      'Blood pressure control': 'Blood pressure control',
      'Joint pain relief': 'Joint pain relief',
      'Diabetes blood sugar control': 'Diabetes blood sugar control',
      'Glaucoma eye pressure control': 'Glaucoma eye pressure control',
      'Cholesterol regulation': 'Cholesterol regulation',
      'Clinical indication': 'Clinical indication',
    },
    footer: 'CareReceipt • Palakkad District Hospital',
  },
  hi: {
    title: 'अस्पताल दवा कार्यक्रम (needs native review)',
    patient: 'मरीज़ (needs native review)',
    date: 'निर्धारित तिथि (needs native review)',
    instructions: 'नीचे दिए गए प्रतीकों के अनुसार दवाएं लें (needs native review)',
    morning: 'सुबह (needs native review)',
    noon: 'दोपहर (needs native review)',
    night: 'रात (needs native review)',
    beforeFood: 'भोजन से पहले लें (needs native review)',
    afterFood: 'भोजन के बाद लें (needs native review)',
    durationDays: 'दिन (needs native review)',
    purpose: {
      'Blood pressure control': 'रक्तचाप नियंत्रण (needs native review)',
      'Joint pain relief': 'जोड़ों के दर्द से राहत (needs native review)',
      'Diabetes blood sugar control': 'मधुमेह शर्करा नियंत्रण (needs native review)',
      'Glaucoma eye pressure control': 'आँखों के दबाव का नियंत्रण (needs native review)',
      'Cholesterol regulation': 'कोलेस्ट्रॉल नियंत्रण (needs native review)',
      'Clinical indication': 'चिकित्सीय संकेत (needs native review)',
    },
    footer: 'CareReceipt प्रोटोटाइप • केवल कृत्रिम प्रदर्शन (needs native review)',
  },
  ml: {
    title: 'ആശുപത്രി മരുന്ന് പട്ടിക (needs native review)',
    patient: 'രോഗി (needs native review)',
    date: 'കുറിച്ച തീയതി (needs native review)',
    instructions: 'താഴെ പറയുന്ന അടയാളങ്ങൾ പ്രകാരം മരുന്നുകൾ കഴിക്കുക (needs native review)',
    morning: 'രാവിലെ (needs native review)',
    noon: 'ഉച്ചയ്ക്ക് (needs native review)',
    night: 'രാത്രി (needs native review)',
    beforeFood: 'ഭക്ഷണത്തിന് മുൻപ് കഴിക്കുക (needs native review)',
    afterFood: 'ഭക്ഷണത്തിന് ശേഷം കഴിക്കുക (needs native review)',
    durationDays: 'ദിവസം (needs native review)',
    purpose: {
      'Blood pressure control': 'രക്തസമ്മർദ്ദം നിയന്ത്രിക്കാൻ (needs native review)',
      'Joint pain relief': 'സന്ധി വേദന ശമനം (needs native review)',
      'Diabetes blood sugar control': 'പ്രമേഹ നിയന്ത്രണം (needs native review)',
      'Glaucoma eye pressure control': 'കണ്ണിന്റെ സമ്മർദ്ദം നിയന്ത്രിക്കാൻ (needs native review)',
      'Cholesterol regulation': 'കൊളസ്ട്രോൾ നിയന്ത്രണം (needs native review)',
      'Clinical indication': 'ചികിത്സാ നിർദ്ദേശം (needs native review)',
    },
    footer: 'CareReceipt പ്രോട്ടോടൈപ്പ് • ഡെമോ ആവശ്യത്തിന് മാത്രം (needs native review)',
  },
};

export const PharmacyPortal: React.FC = () => {
  const { t } = useTranslation();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);
  const [activeLang, setActiveLang] = useState<SupportedLang>('en');

  // Filter & search
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'dispensed'>('pending');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [useAiSimplified, setUseAiSimplified] = useState<boolean>(false);

  // Pharmacist info
  const pharmacistName = 'P. Kurian (Registered Pharmacist)';
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    storageService.initStorage().then(() => {
      setPrescriptions(storageService.getPrescriptions());
      setPatients(storageService.getPatients());
    });

    const unsubRx = storageService.subscribeToPrescriptions((items) => {
      setPrescriptions(items);
      // Auto-select first pending if none chosen
      if (!selectedRx && items.length > 0) {
        const pending = items.find((rx) => !rx.dispensed);
        setSelectedRx(pending || items[0]);
      }
    });

    return () => {
      unsubRx();
    };
  }, []);

  // Update selected prescription when list changes
  useEffect(() => {
    if (prescriptions.length > 0 && !selectedRx) {
      const pending = prescriptions.find((rx) => !rx.dispensed);
      setSelectedRx(pending || prescriptions[0]);
    }
  }, [prescriptions]);

  // Generate QR code for patient card
  useEffect(() => {
    if (selectedRx) {
      const cardUrl = `${window.location.origin}/card?patient=${selectedRx.patientId}`;
      QRCode.toDataURL(cardUrl, { width: 120, margin: 1 }, (err, url) => {
        if (!err && url) setQrDataUrl(url);
      });
    }
  }, [selectedRx]);

  // Stock check toggle
  const handleToggleStock = (itemId: string) => {
    if (!selectedRx) return;
    const updatedItems = selectedRx.items.map((item) => {
      if (item.id === itemId) {
        return {
          ...item,
          stockAvailable: !item.stockAvailable,
          substituteNote: !item.stockAvailable ? undefined : 'Generic equivalent in stock',
        };
      }
      return item;
    });

    const updatedRx = { ...selectedRx, items: updatedItems };
    setSelectedRx(updatedRx);
    storageService.addPrescription(updatedRx);
  };

  // Dispense action
  const handleDispense = () => {
    if (!selectedRx) return;
    storageService.updatePrescriptionStatus(selectedRx.id, true, pharmacistName);

    // Also complete any matching pharmacy queue ticket
    const queue = storageService.getQueue('Pharmacy');
    const matchingTicket = queue.find(
      (q) => q.patientPublicId === selectedRx.patientId && q.status === 'waiting'
    );
    if (matchingTicket) {
      storageService.updateQueueStatus(matchingTicket.id, 'completed');
    }

    liveTraceService.emit('DISPENSE_EVENT', {
      rxId: selectedRx.id,
      itemCount: selectedRx.items.length,
      status: 'dispensed',
    });

    setSelectedRx((prev) => (prev ? { ...prev, dispensed: true, dispensedAt: new Date().toISOString(), pharmacistName } : null));
  };

  // WhatsApp formatted message generator
  const getWhatsAppMessageText = (): string => {
    if (!selectedRx) return '';
    const loc = PILL_LOCALIZATIONS[activeLang];
    const dateStr = new Date(selectedRx.date).toLocaleDateString();

    let text = `🏥 *${loc.title}*\n`;
    text += `👤 *${loc.patient}:* ${selectedRx.patientName} (${selectedRx.patientId})\n`;
    text += `📅 *${loc.date}:* ${dateStr}\n`;
    text += `👨‍⚕️ *Doctor:* ${selectedRx.doctorName}\n`;
    text += `--------------------------------\n\n`;

    selectedRx.items.forEach((item, index) => {
      const drugPurposeInfo = getDrugPurpose(item.drugName, activeLang, useAiSimplified);
      const localizedPurpose = drugPurposeInfo.purpose || loc.purpose[item.purpose] || item.purpose;
      const mealInstruction = item.timing.beforeFood ? loc.beforeFood : loc.afterFood;
      text += `*${index + 1}. 💊 ${item.drugName} (${item.dosage})*\n`;
      text += `   🎯 _${localizedPurpose}_\n`;
      if (drugPurposeInfo.isAiSimplified) {
        text += `   ⚠️ _(${drugPurposeInfo.label})_\n`;
      }
      text += `   ⏰ *${loc.morning}:* ${item.timing.morning ? '✅' : '❌'} | *${loc.noon}:* ${item.timing.noon ? '✅' : '❌'} | *${loc.night}:* ${item.timing.night ? '✅' : '❌'}\n`;
      text += `   🍽️ ${mealInstruction}\n`;
      text += `   ⏳ ${item.durationDays} ${loc.durationDays}\n\n`;
    });

    const summary = getApprovedPatientSummary(selectedRx.patientId);
    if (summary && summary.approvedByDoctor) {
      const sLang = (activeLang === 'hi' || activeLang === 'ml') ? activeLang : 'en';
      const s = summary[sLang];
      const headerTitle = sLang === 'ml' ? 'ആരോഗ്യ സംഗ്രഹം' : sLang === 'hi' ? 'स्वास्थ्य सारांश' : 'PATIENT CARE SUMMARY';
      const foundLabel = sLang === 'ml' ? 'കണ്ടെത്തിയത്' : sLang === 'hi' ? 'जांच निष्कर्ष' : 'Finding';
      const stepsLabel = sLang === 'ml' ? 'തുടർനടപടികൾ' : sLang === 'hi' ? 'अगला कदम' : 'Next Steps';
      const returnLabel = sLang === 'ml' ? 'വീണ്ടും വരേണ്ടത്' : sLang === 'hi' ? 'पुनः आगमन' : 'Follow-up';

      text += `📋 *${headerTitle}:*\n`;
      text += `• *${foundLabel}:* ${s.whatWasFound}\n`;
      text += `• *${stepsLabel}:* ${s.nextSteps}\n`;
      text += `• *${returnLabel}:* ${s.whenToReturn}\n\n`;
    }

    text += `--------------------------------\n`;
    text += `_🔒 ${loc.footer}_\n`;
    return text;
  };

  const getWhatsAppUrl = (): string => {
    const text = getWhatsAppMessageText();
    const patient = patients.find((p) => p.id === selectedRx?.patientId);
    const cleanPhone = patient?.phoneNumber ? patient.phoneNumber.replace(/[^0-9]/g, '') : '';
    const phoneSegment = cleanPhone ? `${cleanPhone}` : '';
    return `https://wa.me/${phoneSegment}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyWhatsAppText = () => {
    const text = getWhatsAppMessageText();
    navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const filteredPrescriptions = prescriptions.filter((rx) => {
    const matchesFilter =
      filterStatus === 'all'
        ? true
        : filterStatus === 'pending'
        ? !rx.dispensed
        : rx.dispensed;
    const matchesSearch =
      rx.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rx.patientId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rx.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const loc = PILL_LOCALIZATIONS[activeLang];
  const activePatientObj = patients.find((p) => p.id === selectedRx?.patientId);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Operational Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-rose-700 text-white flex items-center justify-center font-bold">
            <Pill className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{t('pharmacy.title')}</h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-rose-50 text-rose-800 border border-rose-200 rounded">
                Operational Terminal
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t('pharmacy.subtitle')}
            </p>
          </div>
        </div>

        {/* Pharmacist Context */}
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 text-slate-700 px-3.5 py-2 rounded-lg text-xs">
          <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
          <div>
            <span className="font-bold text-slate-900">Main Outpatient Dispensary</span>
            <div className="text-[11px] text-slate-500">{pharmacistName}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Pre-queued Prescriptions (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Pre-Queued Prescriptions ({filteredPrescriptions.length})</span>
              </div>
              <button
                onClick={() => setPrescriptions(storageService.getPrescriptions())}
                className="text-[11px] text-slate-400 hover:text-slate-600 flex items-center gap-1"
                title="Refresh list"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            {/* Status Tabs */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
              <button
                onClick={() => setFilterStatus('pending')}
                className={`py-1 rounded text-center transition ${
                  filterStatus === 'pending'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setFilterStatus('dispensed')}
                className={`py-1 rounded text-center transition ${
                  filterStatus === 'dispensed'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Dispensed
              </button>
              <button
                onClick={() => setFilterStatus('all')}
                className={`py-1 rounded text-center transition ${
                  filterStatus === 'all'
                    ? 'bg-white text-slate-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search patient name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500 bg-slate-50"
              />
            </div>

            {/* Prescriptions List */}
            {filteredPrescriptions.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                No prescriptions found matching filter.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredPrescriptions.map((rx) => {
                  const isSelected = selectedRx?.id === rx.id;
                  return (
                    <button
                      key={rx.id}
                      onClick={() => setSelectedRx(rx)}
                      className={`w-full text-left p-3 rounded-lg border transition text-xs flex flex-col gap-1.5 ${
                        isSelected
                          ? 'border-rose-500 bg-rose-50/60 ring-1 ring-rose-400'
                          : 'border-slate-200 bg-slate-50/40 hover:bg-slate-100/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{rx.patientName}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            rx.dispensed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rx.dispensed ? 'Dispensed' : 'Pending'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex justify-between font-mono">
                        <span>{rx.patientId}</span>
                        <span>{rx.items.length} meds</span>
                        <span>{new Date(rx.date).toLocaleDateString()}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Prescription Dispensation & Pictorial Schedule (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {selectedRx ? (
            <div className="space-y-6">
              {/* Prescription Details & Stock Action Panel */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">{selectedRx.patientName}</h2>
                      <span className="font-mono text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {selectedRx.patientId}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Prescribed by {selectedRx.doctorName} • {new Date(selectedRx.date).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {selectedRx.dispensed ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Dispensed ({new Date(selectedRx.dispensedAt || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})</span>
                      </span>
                    ) : (
                      <button
                        onClick={handleDispense}
                        className="bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs py-2 px-4 rounded-lg shadow-sm transition flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>Dispense All Medications</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Stock Check Table */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex justify-between">
                    <span>Prescribed Items & Inventory Status</span>
                    <span className="text-[10px] text-slate-400 font-normal">Click status chip to toggle stock / substitute</span>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-3">Drug & Dosage</th>
                          <th className="p-3">Clinical Indication</th>
                          <th className="p-3">Schedule</th>
                          <th className="p-3 text-right">Stock Availability</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedRx.items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50">
                            <td className="p-3 font-semibold text-slate-800">
                              <div>{item.drugName}</div>
                              <div className="text-[11px] font-mono text-slate-500">{item.dosage}</div>
                            </td>
                            <td className="p-3 text-slate-600">{item.purpose}</td>
                            <td className="p-3 text-slate-600 font-mono">
                              {item.timing.morning ? '1' : '0'}-{item.timing.noon ? '1' : '0'}-{item.timing.night ? '1' : '0'}
                              <span className="text-[10px] text-slate-400 ml-1.5 font-sans">
                                ({item.timing.beforeFood ? 'Before' : 'After'} food)
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleStock(item.id)}
                                className={`text-[10px] font-semibold px-2.5 py-1 rounded-full transition inline-flex items-center gap-1 ${
                                  item.stockAvailable
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-cyan-100 text-cyan-800 hover:bg-cyan-200'
                                }`}
                              >
                                {item.stockAvailable ? (
                                  <>
                                    <Check className="w-3 h-3" /> In Stock
                                  </>
                                ) : (
                                  <>
                                    <AlertCircle className="w-3 h-3" /> Substitute Provided
                                  </>
                                )}
                              </button>
                              {item.substituteNote && (
                                <div className="text-[10px] text-cyan-700 italic mt-0.5">
                                  {item.substituteNote}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* PICTORIAL MEDICATION SCHEDULE (The Accessible Hero Card) */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Pictorial Accessible Medication Schedule</h3>
                    <p className="text-xs text-slate-500">
                      Designed for elderly and low-literacy patients. Visual sunrise, midday, moon, and meal timing icons.
                    </p>
                  </div>

                  {/* Language Selector */}
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
                    <button
                      onClick={() => setActiveLang('en')}
                      className={`px-2.5 py-1 rounded transition ${
                        activeLang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      English
                    </button>
                    <button
                      onClick={() => setActiveLang('hi')}
                      className={`px-2.5 py-1 rounded transition ${
                        activeLang === 'hi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      हिन्दी
                    </button>
                    <button
                      onClick={() => setActiveLang('ml')}
                      className={`px-2.5 py-1 rounded transition ${
                        activeLang === 'ml' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      മലയാളം
                    </button>
                  </div>
                </div>

                {/* AI-Simplified Wording Toggle (F6) */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-lg text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAiSimplified}
                      onChange={(e) => setUseAiSimplified(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-semibold text-slate-800">AI-simplified wording (purpose line only)</span>
                  </label>
                  {useAiSimplified ? (
                    <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                      AI-generated, pharmacist to review before sending
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500">
                      Standard clinical catalogue wording active
                    </span>
                  )}
                </div>

                {/* On-Screen Printable Schedule Card */}
                <div className="border-2 border-slate-300 rounded-xl p-5 bg-gradient-to-b from-white to-slate-50 space-y-4">
                  {/* Card Header */}
                  <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{loc.title}</h4>
                      <div className="text-xs text-slate-600 font-medium mt-0.5">
                        {loc.patient}: <span className="font-bold text-slate-900">{selectedRx.patientName}</span> ({selectedRx.patientId})
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {loc.instructions}
                      </div>
                    </div>
                    {qrDataUrl && (
                      <div className="text-center shrink-0">
                        <img src={qrDataUrl} alt="Patient QR" className="w-16 h-16 border border-slate-200 rounded" />
                        <span className="text-[9px] text-slate-400 font-mono block mt-0.5">TAP / SCAN</span>
                      </div>
                    )}
                  </div>

                  {/* Pictorial Cards for Each Medicine */}
                  <div className="space-y-3">
                    {selectedRx.items.map((item, idx) => {
                      const drugPurposeInfo = getDrugPurpose(item.drugName, activeLang, useAiSimplified);
                      const localizedPurpose = drugPurposeInfo.purpose || loc.purpose[item.purpose] || item.purpose;
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <div>
                              <span className="text-sm font-bold text-slate-900 mr-2">
                                {idx + 1}. {item.drugName}
                              </span>
                              <span className="text-xs font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                                {item.dosage}
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-xs font-medium text-slate-600 italic">
                                {localizedPurpose}
                              </div>
                              {drugPurposeInfo.isAiSimplified && (
                                <div className="text-[10px] font-bold text-amber-700">
                                  {drugPurposeInfo.label}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Pictorial Dose Icons Grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                            {/* Morning */}
                            <div
                              className={`p-2 rounded-lg border flex items-center gap-2 ${
                                item.timing.morning
                                  ? 'bg-amber-50 border-amber-300 text-amber-950 font-bold'
                                  : 'bg-slate-50 border-slate-100 text-slate-400 opacity-60'
                              }`}
                            >
                              <Sun className={`w-5 h-5 ${item.timing.morning ? 'text-amber-500' : 'text-slate-400'}`} />
                              <div>
                                <div className="text-[10px] uppercase tracking-wider">{loc.morning}</div>
                                <div className="text-xs font-bold">{item.timing.morning ? '1 DOSE' : '—'}</div>
                              </div>
                            </div>

                            {/* Noon */}
                            <div
                              className={`p-2 rounded-lg border flex items-center gap-2 ${
                                item.timing.noon
                                  ? 'bg-orange-50 border-orange-300 text-orange-950 font-bold'
                                  : 'bg-slate-50 border-slate-100 text-slate-400 opacity-60'
                              }`}
                            >
                              <SunMedium className={`w-5 h-5 ${item.timing.noon ? 'text-orange-500' : 'text-slate-400'}`} />
                              <div>
                                <div className="text-[10px] uppercase tracking-wider">{loc.noon}</div>
                                <div className="text-xs font-bold">{item.timing.noon ? '1 DOSE' : '—'}</div>
                              </div>
                            </div>

                            {/* Night */}
                            <div
                              className={`p-2 rounded-lg border flex items-center gap-2 ${
                                item.timing.night
                                  ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-bold'
                                  : 'bg-slate-50 border-slate-100 text-slate-400 opacity-60'
                              }`}
                            >
                              <Moon className={`w-5 h-5 ${item.timing.night ? 'text-indigo-600' : 'text-slate-400'}`} />
                              <div>
                                <div className="text-[10px] uppercase tracking-wider">{loc.night}</div>
                                <div className="text-xs font-bold">{item.timing.night ? '1 DOSE' : '—'}</div>
                              </div>
                            </div>

                            {/* Meal Timing */}
                            <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-2 text-slate-800 font-medium">
                              {item.timing.beforeFood ? (
                                <UtensilsCrossed className="w-5 h-5 text-amber-600" />
                              ) : (
                                <Utensils className="w-5 h-5 text-emerald-600" />
                              )}
                              <div className="leading-tight">
                                <div className="text-[10px] uppercase tracking-wider text-slate-400">Meal Timing</div>
                                <div className="text-[11px] font-bold">
                                  {item.timing.beforeFood ? loc.beforeFood : loc.afterFood}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-center pt-2 border-t border-slate-200 text-[10px] text-slate-400 font-mono">
                    {loc.footer}
                  </div>
                </div>

                {/* WhatsApp Share & Direct wa.me Actions */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950">
                      <Share2 className="w-4 h-4 text-emerald-700" />
                      <span>Open WhatsApp with this message</span>
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      Opens formatted schedule with emojis and meal timings for patient's registered mobile (
                      {activePatientObj?.phoneNumber || 'Universal link'}).
                    </p>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleCopyWhatsAppText}
                      className="px-3 py-2 bg-white text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold hover:bg-emerald-100/50 transition flex items-center justify-center gap-1.5 shrink-0"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Copied!' : 'Copy Text'}</span>
                    </button>

                    <a
                      href={getWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <span>Open WhatsApp with this message</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-400 space-y-2">
              <Pill className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-600">No Prescription Selected</p>
              <p className="text-xs">Choose a prescription from the queue on the left to review and dispense.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
