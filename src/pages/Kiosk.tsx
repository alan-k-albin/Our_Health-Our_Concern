import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { 
  Stethoscope, 
  Activity, 
  HeartPulse, 
  Baby, 
  Eye, 
  FlaskConical, 
  ScanLine, 
  Pill, 
  Volume2, 
  VolumeX, 
  Printer, 
  Check, 
  ArrowLeft, 
  Sparkles, 
  Wifi, 
  WifiOff, 
  MapPin, 
  Accessibility, 
  QrCode,
  Users,
  Camera,
  CameraOff,
  Search,
  AlertCircle
} from 'lucide-react';
import { QueueDepartment, QueueItem, Patient, LanguageCode } from '../types';
import { storageService } from '../services/storage';
import { isConnected } from '../services/firebase';
import { getTokensAhead } from '../queue/priorityQueue';
import { generatePatientEcdhKeypair, bytesToHex, randomBytes } from '../crypto/core';
import { speakGuidance, KIOSK_VOICE_PROMPTS } from '../utils/audioAlert';
import { QueueAlertBanner } from '../components/queue/QueueAlertBanner';

interface DepartmentCard {
  id: QueueDepartment;
  icon: React.FC<{ className?: string }>;
  color: string;
  room: string;
  route: string;
}

const DEPARTMENTS: DepartmentCard[] = [
  { id: 'OPD', icon: Stethoscope, color: 'bg-blue-600', room: 'Room 102', route: 'Ground Floor, Corridor A' },
  { id: 'Orthopedics', icon: Activity, color: 'bg-emerald-600', room: 'Room 108', route: 'Ground Floor, Wing B' },
  { id: 'Cardiology', icon: HeartPulse, color: 'bg-rose-600', room: 'Consultation Room 1', route: 'Ground Floor, North Clinic Wing (Step-free via Platform Lift)' },
  { id: 'Pediatrics', icon: Baby, color: 'bg-amber-600', room: 'Room 115', route: 'Ground Floor, Child Wing' },
  { id: 'ENT', icon: Eye, color: 'bg-purple-600', room: 'Consultation Room 2', route: 'Ground Floor, East Clinic Wing (Step-free corridor)' },
  { id: 'Lab', icon: FlaskConical, color: 'bg-teal-600', room: 'Room 105', route: 'Ground Floor, Central Diagnostic Hall' },
  { id: 'X-Ray', icon: ScanLine, color: 'bg-indigo-600', room: 'Imaging 1', route: 'Ground Floor, Radiology Block' },
  { id: 'CT', icon: ScanLine, color: 'bg-cyan-600', room: 'CT Suite 1', route: 'Ground Floor, Radiology Block Wing C' },
  { id: 'MRI', icon: ScanLine, color: 'bg-violet-600', room: 'MRI Suite', route: 'Ground Floor, Radiology Block (Zero magnetic metallic items)' },
  { id: 'Pharmacy', icon: Pill, color: 'bg-orange-600', room: 'Counter 3', route: 'Main Exit Lobby' },
];

export const Kiosk: React.FC = () => {
  const { t, i18n } = useTranslation();

  // Accessibility & UI Toggles
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [voiceGuidance, setVoiceGuidance] = useState(false);
  const [activeVoiceCaption, setActiveVoiceCaption] = useState<string | null>(null);
  const [currentLang, setCurrentLang] = useState<LanguageCode>((i18n.language as LanguageCode) || 'en');

  // Multi-step Kiosk Flow State
  // steps: 'select-dept' | 'card-choice' | 'tap-card' | 'quick-register' | 'companion-choice' | 'ticket-issued'
  const [step, setStep] = useState<'select-dept' | 'card-choice' | 'tap-card' | 'quick-register' | 'companion-choice' | 'ticket-issued'>('select-dept');
  const [selectedDept, setSelectedDept] = useState<DepartmentCard | null>(null);

  // Patient context for this ticket (Public demographic & accessibility data ONLY - NO plaintext clinical data)
  const [patientPublicId, setPatientPublicId] = useState<string>('');
  const [patientName, setPatientName] = useState<string>('');
  const [isSeniorOrMobility, setIsSeniorOrMobility] = useState<boolean>(false);
  const [isHearingImpaired, setIsHearingImpaired] = useState<boolean>(false);
  const [needsWheelchairRoute, setNeedsWheelchairRoute] = useState<boolean>(false);

  // Card Verification & Camera QR State (Requirement 1: Privacy & Single-Code Lookup)
  const [cardCodeInput, setCardCodeInput] = useState<string>('');
  const [cardCodeError, setCardCodeError] = useState<string | null>(null);
  const [isScanningQr, setIsScanningQr] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Quick Register Form fields
  const [regName, setRegName] = useState('');
  const [regBirthYear, setRegBirthYear] = useState('');
  const [regWheelchair, setRegWheelchair] = useState(false);
  const [regDeaf, setRegDeaf] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // Issued Ticket State
  const [issuedTicket, setIssuedTicket] = useState<QueueItem | null>(null);
  const [tokensAhead, setTokensAhead] = useState<number>(0);
  const [allQueue, setAllQueue] = useState<QueueItem[]>([]);

  // Subscribe to queue
  useEffect(() => {
    const unsub = storageService.subscribeToQueue((items) => {
      setAllQueue(items);
    });
    return unsub;
  }, []);

  // Stop Camera QR stream
  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsScanningQr(false);
    setCameraError(null);
  };

  // Start Camera QR stream
  const startCamera = async () => {
    setCameraError(null);
    setIsScanningQr(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera access not supported on this device/browser.');
        setIsScanningQr(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn('Camera access error:', err);
      setCameraError('Camera unavailable or permission denied. Please enter card ID below.');
      setIsScanningQr(false);
    }
  };

  // Clean up media stream on unmount
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Update language handler
  const handleLanguageChange = (lang: LanguageCode) => {
    const normLang = (lang?.slice(0, 2) as LanguageCode) || 'en';
    setCurrentLang(normLang);
    i18n.changeLanguage(normLang);
    if (voiceGuidance) {
      const msg = normLang === 'hi' ? 'हिंदी भाषा चुनी गई' : normLang === 'ml' ? 'മലയാളം തിരഞ്ഞെടുത്തു' : 'English selected';
      speak(msg);
    }
  };

  // Speak helper
  const speak = (text: string) => {
    if (voiceGuidance) {
      const langKey = (currentLang?.slice(0, 2) as 'en' | 'hi' | 'ml') || 'en';
      const { caption } = speakGuidance(text, langKey);
      setActiveVoiceCaption(caption);
      setTimeout(() => {
        setActiveVoiceCaption((prev) => (prev === caption ? null : prev));
      }, 7000);
    }
  };

  const speakPrompt = (promptType: 'welcome' | 'chooseDepartment', customText?: string) => {
    if (!voiceGuidance) return;
    const langKey = (currentLang?.slice(0, 2) as 'en' | 'hi' | 'ml') || 'en';
    const text = customText || KIOSK_VOICE_PROMPTS[promptType][langKey] || KIOSK_VOICE_PROMPTS[promptType].en;
    speak(text);
  };

  // 1. Department Selected
  const handleSelectDepartment = (dept: DepartmentCard) => {
    setSelectedDept(dept);
    const deptName = t(`kiosk.departments.${dept.id.toLowerCase()}`);
    const langKey = (currentLang?.slice(0, 2) as 'en' | 'hi' | 'ml') || 'en';
    const prompt = KIOSK_VOICE_PROMPTS.chooseDepartment[langKey] || KIOSK_VOICE_PROMPTS.chooseDepartment.en;
    speak(`${deptName}. ${prompt}`);
    setStep('card-choice');
  };

  // 2. Select Existing Patient / Persona Tap (Privacy: Greet by First Name ONLY)
  const handleSelectPersona = (p: Patient) => {
    setPatientPublicId(p.id);
    const firstName = p.name.trim().split(' ')[0] || p.name;
    setPatientName(firstName);
    
    // Evaluate priority: Senior (age >= 60) or mobility support
    const isPriority = p.age >= 60 || p.accessibility.mobility === 'wheelchair' || p.accessibility.mobility === 'crutches';
    const isDeaf = p.accessibility.hearing === 'deaf';
    const hasWheelchair = p.accessibility.mobility === 'wheelchair' || p.accessibility.mobility === 'crutches';

    setIsSeniorOrMobility(isPriority);
    setIsHearingImpaired(isDeaf);
    setNeedsWheelchairRoute(hasWheelchair);

    // Profile drives vision preferences (contrast & font scale)
    if (p.accessibility.vision === 'low-vision') {
      setHighContrast(true);
      setLargeText(true);
    }

    // Apply patient preferred language automatically
    if (p.accessibility.preferredLanguage && p.accessibility.preferredLanguage !== currentLang) {
      handleLanguageChange(p.accessibility.preferredLanguage);
    }

    speak(`Welcome, ${firstName}.`);
    stopCamera();
    
    // Profile drives companion co-token: if attendant is requested on profile, auto-pair co-token
    if (p.accessibility.attendant) {
      handleIssueToken(true);
    } else {
      setStep('companion-choice');
    }
  };

  // Card Code / ID verification handler (e.g. "P-1001")
  const handleVerifyCardCode = (codeOverride?: string) => {
    const raw = (codeOverride !== undefined ? codeOverride : cardCodeInput).trim().toUpperCase();
    if (!raw) {
      setCardCodeError('Please enter a valid card code (e.g. P-1001)');
      return;
    }

    const matched = storageService.getPatients().find(
      (p) => p.id.toUpperCase() === raw
    );

    if (!matched) {
      setCardCodeError(`Card code "${raw}" not recognized. Check your code or register a new card.`);
      return;
    }

    setCardCodeError(null);
    setCardCodeInput('');
    handleSelectPersona(matched);
  };

  // Listen for persona selection dispatched from Demo Drawer
  useEffect(() => {
    const handleDrawerPersona = (e: Event) => {
      const customEvt = e as CustomEvent<Patient>;
      if (customEvt.detail) {
        if (!selectedDept) {
          setSelectedDept(DEPARTMENTS[0]);
        }
        handleSelectPersona(customEvt.detail);
      }
    };
    window.addEventListener('carereceipt_persona_selected', handleDrawerPersona);
    return () => {
      window.removeEventListener('carereceipt_persona_selected', handleDrawerPersona);
    };
  }, [selectedDept, currentLang]);

  // 3. Quick Register New Card in Browser
  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regBirthYear.trim()) return;

    setIsRegistering(true);
    try {
      const birthYear = parseInt(regBirthYear, 10);
      const currentYear = new Date().getFullYear();
      const age = isNaN(birthYear) ? 40 : Math.max(1, currentYear - birthYear);
      const isSenior = age >= 60;
      const isPriority = isSenior || regWheelchair;

      // Real in-browser Web Crypto keypair generation
      const { publicKeyHex } = await generatePatientEcdhKeypair();
      const dummyRecoveryWrappedHex = bytesToHex(randomBytes(48)); // Mock recovery-wrapped blob
      const recoveryCode = `RECV-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;

      const newId = `P-${Math.floor(1000 + Math.random() * 9000)}`;
      const newPatient: Patient = {
        id: newId,
        name: regName.trim(),
        age,
        gender: 'other',
        hasPhone: false,
        recoveryCode,
        bloodGroup: 'Unknown',
        drugAllergies: [],
        criticalConditions: [],
        accessibility: {
          mobility: regWheelchair ? 'wheelchair' : 'standard',
          vision: highContrast ? 'low-vision' : 'standard',
          hearing: regDeaf ? 'deaf' : 'standard',
          cognitive: 'standard',
          attendant: false,
          preferredLanguage: currentLang,
        },
        publicKeyHex,
        wrappedPrivateKeyRecoveryHex: dummyRecoveryWrappedHex,
      };

      storageService.addPatient(newPatient);

      const firstName = newPatient.name.trim().split(' ')[0] || newPatient.name;
      setPatientPublicId(newId);
      setPatientName(firstName);
      setIsSeniorOrMobility(isPriority);
      setIsHearingImpaired(regDeaf);
      setNeedsWheelchairRoute(regWheelchair);

      speak(`Card registered for ${firstName}`);
      setStep('companion-choice');
    } catch (err) {
      console.error('Quick registration error:', err);
    } finally {
      setIsRegistering(false);
    }
  };

  // 4. Final Token Issue
  const handleIssueToken = (withCompanion: boolean) => {
    // If selectedDept is unset, fallback to first department
    const dept = selectedDept || DEPARTMENTS[0];

    // Compute next token number based on department
    const deptPrefix = dept.id === 'Orthopedics' ? 'ORT' 
      : dept.id === 'Cardiology' ? 'CRD' 
      : dept.id === 'Pediatrics' ? 'PED' 
      : dept.id === 'ENT' ? 'ENT' 
      : dept.id;

    const existingDeptTokens = allQueue.filter((q) => q.department === dept.id);
    const nextSeq = existingDeptTokens.length + 1;
    const tokenNumber = `${deptPrefix}-${String(nextSeq).padStart(3, '0')}`;
    const attendantCoToken = withCompanion ? `${tokenNumber}-A` : undefined;

    // Strict privacy model: queue item holds NO names, ages, diagnoses, or disability labels!
    const newQueueItem: QueueItem = {
      id: `Q-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tokenNumber,
      patientPublicId: patientPublicId || 'P-ANON',
      department: dept.id,
      priorityFlag: isSeniorOrMobility,
      alertMode: isHearingImpaired ? 'visual' : 'audio',
      status: 'waiting',
      createdAt: new Date().toISOString(),
      ...(attendantCoToken ? { attendantCoToken } : {}),
    };

    try {
      storageService.enqueue(newQueueItem);
    } catch (err) {
      console.error('Enqueue queue item error:', err);
    }
    setIssuedTicket(newQueueItem);

    try {
      const ahead = getTokensAhead([...allQueue, newQueueItem], tokenNumber, 0);
      setTokensAhead(ahead >= 0 ? ahead : 0);
    } catch {
      setTokensAhead(0);
    }

    try {
      const room = dept.room;
      const langKey = (currentLang?.slice(0, 2) as 'en' | 'hi' | 'ml') || 'en';
      const confirmationFn = KIOSK_VOICE_PROMPTS.tokenConfirmation[langKey] || KIOSK_VOICE_PROMPTS.tokenConfirmation.en;
      if (confirmationFn) {
        speak(confirmationFn(tokenNumber, room));
      }
    } catch (err) {
      console.warn('Voice confirmation speech error:', err);
    }

    setStep('ticket-issued');
  };

  // Reset to initial screen
  const handleReset = () => {
    stopCamera();
    setStep('select-dept');
    setSelectedDept(null);
    setPatientPublicId('');
    setPatientName('');
    setCardCodeInput('');
    setCardCodeError(null);
    setIsSeniorOrMobility(false);
    setIsHearingImpaired(false);
    setNeedsWheelchairRoute(false);
    setIssuedTicket(null);
  };

  // Print Thermal Slip
  const handlePrintSlip = () => {
    window.print();
  };

  // Base styling classes depending on high-contrast mode
  const bgClass = highContrast ? 'bg-black text-yellow-300' : 'bg-slate-50 text-slate-900';
  const cardBgClass = highContrast ? 'bg-neutral-900 border-2 border-yellow-400' : 'bg-white border border-slate-200 shadow-sm';
  const btnPrimary = highContrast 
    ? 'bg-yellow-400 text-black hover:bg-yellow-300 border-2 border-white font-black' 
    : 'bg-blue-600 text-white hover:bg-blue-700 shadow-md font-bold';

  return (
    <div className={`min-h-screen ${bgClass} transition-colors duration-200 p-4 md:p-8 font-sans`}>
      {/* Printable Thermal Slip (Only visible when printing) */}
      {issuedTicket && (
        <div className="hidden print:block font-mono text-black text-xs max-w-[280px] p-2 leading-tight">
          <div className="text-center font-bold text-sm border-b pb-1 mb-2">
            CARE-RECEIPT HOSPITAL<br/>
            BUILD 2036 PROTOTYPE
          </div>
          <div className="text-center my-2">
            <span className="text-lg font-black">{issuedTicket.tokenNumber}</span>
            {issuedTicket.attendantCoToken && (
              <div className="text-xs font-bold">+ COMPANION: {issuedTicket.attendantCoToken}</div>
            )}
          </div>
          <div className="border-t border-b py-1 my-1">
            DEPT: {issuedTicket.department}<br/>
            PATIENT ID: {issuedTicket.patientPublicId}<br/>
            PRIORITY: {issuedTicket.priorityFlag ? '1-in-10 PRIORITY' : 'REGULAR'}<br/>
            ALERT: {issuedTicket.alertMode === 'visual' ? 'VISUAL FLASH' : 'AUDIO CHIME'}<br/>
            TIME: {new Date(issuedTicket.createdAt).toLocaleTimeString()}
          </div>
          {needsWheelchairRoute && (
            <div className="font-bold my-1 text-[10px]">
              STEP-FREE ROUTE: Ground Floor Corridor via Platform Lift (All ramps)
            </div>
          )}
        </div>
      )}

      {/* Screen Container */}
      <div className="max-w-6xl mx-auto space-y-6 print:hidden">
        
        {/* Top Control Bar: Languages + Accessibility Toggles + Connection Status */}
        <header className={`${cardBgClass} rounded-2xl p-4 md:p-6 flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl ${highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white'}`}>
              CR
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black tracking-tight">
                {t('kiosk.welcome')}
              </h1>
              <p className={`text-xs md:text-sm ${highContrast ? 'text-yellow-200' : 'text-slate-500'}`}>
                {t('kiosk.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Connection Badge */}
            <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              isConnected 
                ? (highContrast ? 'bg-yellow-400 text-black' : 'bg-emerald-50 text-emerald-700 border border-emerald-200')
                : (highContrast ? 'bg-neutral-800 text-yellow-300' : 'bg-amber-50 text-amber-700 border border-amber-200')
            }`}>
              {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isConnected ? 'Live (Cloud Sync)' : 'Offline (Local Queue Active)'}</span>
            </div>

            {/* Language Switcher */}
            <div className="flex rounded-xl overflow-hidden border border-slate-300 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                  currentLang === 'en' 
                    ? (highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white')
                    : (highContrast ? 'bg-neutral-800 text-yellow-400' : 'bg-white text-slate-700 hover:bg-slate-100')
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                  currentLang === 'hi' 
                    ? (highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white')
                    : (highContrast ? 'bg-neutral-800 text-yellow-400' : 'bg-white text-slate-700 hover:bg-slate-100')
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ml')}
                className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                  currentLang === 'ml' 
                    ? (highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white')
                    : (highContrast ? 'bg-neutral-800 text-yellow-400' : 'bg-white text-slate-700 hover:bg-slate-100')
                }`}
              >
                മലയാളം
              </button>
            </div>

            {/* High Contrast Toggle */}
            <button
              type="button"
              onClick={() => {
                setHighContrast(!highContrast);
                speak(highContrast ? 'High contrast turned off' : 'High contrast turned on');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                highContrast 
                  ? 'bg-yellow-400 text-black border-yellow-300' 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
              }`}
              title="Toggle Ultra High Contrast"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t('kiosk.highContrast')}</span>
            </button>

            {/* Font Scale (Large Text) Toggle */}
            <button
              type="button"
              onClick={() => {
                setLargeText(!largeText);
                speak(!largeText ? 'Large text enabled' : 'Standard text enabled');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                largeText 
                  ? 'bg-amber-400 text-black border-amber-300' 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
              }`}
              title="Toggle Large Accessible Text Scale"
            >
              <span className="font-serif font-black">A+</span>
              <span>{largeText ? 'Standard Size' : 'Large Text'}</span>
            </button>

            {/* Voice Guidance Read-Aloud Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !voiceGuidance;
                setVoiceGuidance(next);
                if (next) {
                  speakPrompt('welcome');
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                voiceGuidance 
                  ? (highContrast ? 'bg-yellow-400 text-black' : 'bg-emerald-600 text-white border-emerald-700 shadow-sm') 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
              }`}
              title="Voice Assistant (Optional)"
            >
              {voiceGuidance ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{voiceGuidance ? 'Voice ON' : 'Voice Assistant'}</span>
            </button>

            {/* Exit to Home */}
            <Link
              to="/"
              className={`p-2 rounded-xl text-xs font-bold transition-colors ${
                highContrast ? 'text-yellow-400 hover:bg-neutral-800' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </div>
        </header>

        {/* Voice Optional & Profile Metadata Footnote */}
        <div className={`px-2 flex flex-wrap items-center justify-between text-[11px] ${highContrast ? 'text-yellow-200' : 'text-slate-400'}`}>
          <span>* Voice assistant is optional and never required to complete check-in.</span>
          <span>Profile-driven accessibility: Font scaling, alert modality & priority</span>
        </div>

        {/* Live On-Screen Voice Captions Display (Essential for Malayalam without TTS & hearing impaired) */}
        {activeVoiceCaption && (
          <div className="bg-sky-950 text-sky-100 border border-sky-700 px-4 py-3 rounded-xl text-xs md:text-sm font-medium flex items-center justify-between gap-3 shadow-md animate-fade-in">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <span className="font-bold text-[10px] uppercase tracking-wider text-sky-400 block">Voice Caption</span>
                <span>{activeVoiceCaption}</span>
              </div>
            </div>
            <button
              onClick={() => setActiveVoiceCaption(null)}
              className="text-xs text-sky-300 hover:text-white px-2 py-1 rounded bg-sky-900 border border-sky-800"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* STEP 1: 8 Large Touch Symbol Cards */}
        {step === 'select-dept' && (
          <main className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl md:text-2xl font-black">
                {t('kiosk.selectDepartment')}
              </h2>
              <span className={`text-xs ${highContrast ? 'text-yellow-300' : 'text-slate-500'}`}>
                Touch a card below • Large high-contrast targets
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {DEPARTMENTS.map((dept) => {
                const IconComponent = dept.icon;
                const deptName = t(`kiosk.departments.${dept.id.toLowerCase()}`);

                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => handleSelectDepartment(dept)}
                    onMouseEnter={() => {
                      if (voiceGuidance) speak(deptName);
                    }}
                    className={`${cardBgClass} rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-4 transition-all transform active:scale-95 hover:shadow-lg min-h-[160px] md:min-h-[200px] cursor-pointer`}
                  >
                    <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center text-white shadow-md ${
                      highContrast ? 'bg-yellow-400 text-black' : dept.color
                    }`}>
                      <IconComponent className="w-9 h-9 md:w-11 md:h-11" />
                    </div>
                    <div>
                      <h3 className="text-base md:text-lg font-black leading-tight">
                        {deptName}
                      </h3>
                      <p className={`text-xs mt-1 font-semibold ${highContrast ? 'text-yellow-200' : 'text-slate-400'}`}>
                        {dept.room}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </main>
        )}

        {/* STEP 2: Do you have a CareReceipt Health Card? */}
        {step === 'card-choice' && selectedDept && (
          <main className={`${cardBgClass} rounded-3xl p-6 md:p-10 space-y-8 max-w-3xl mx-auto`}>
            <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${selectedDept.color}`}>
                  <selectedDept.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">{t(`kiosk.departments.${selectedDept.id.toLowerCase()}`)}</h3>
                  <p className="text-xs opacity-75">{selectedDept.room}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep('select-dept')}
                className="text-xs font-bold underline p-2"
              >
                Change Department
              </button>
            </div>

            <div className="text-center space-y-3">
              <h2 className="text-2xl md:text-3xl font-black">
                {t('kiosk.haveCardQuestion')}
              </h2>
              <p className={`text-sm max-w-md mx-auto ${highContrast ? 'text-yellow-200' : 'text-slate-600'}`}>
                Existing cardholders get instant routing and automatic accessibility profile loading.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Option A: YES */}
              <button
                type="button"
                onClick={() => {
                  speak('Please tap your card or pick demo persona');
                  setStep('tap-card');
                }}
                className={`p-8 rounded-2xl text-left space-y-4 border-2 transition-all hover:scale-[1.02] ${
                  highContrast 
                    ? 'border-yellow-400 bg-neutral-900 hover:bg-neutral-800' 
                    : 'border-blue-500 bg-blue-50/60 hover:bg-blue-50'
                }`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white'}`}>
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black">{t('kiosk.yesHaveCard')}</h3>
                  <p className="text-xs mt-1 opacity-80">
                    Hold card to reader, scan QR code, or pick your demo profile
                  </p>
                </div>
              </button>

              {/* Option B: NO */}
              <button
                type="button"
                onClick={() => {
                  speak('Quick card registration');
                  setStep('quick-register');
                }}
                className={`p-8 rounded-2xl text-left space-y-4 border-2 transition-all hover:scale-[1.02] ${
                  highContrast 
                    ? 'border-yellow-400 bg-neutral-900 hover:bg-neutral-800' 
                    : 'border-emerald-500 bg-emerald-50/60 hover:bg-emerald-50'
                }`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${highContrast ? 'bg-yellow-400 text-black' : 'bg-emerald-600 text-white'}`}>
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black">{t('kiosk.noNeedCard')}</h3>
                  <p className="text-xs mt-1 opacity-80">
                    2 questions only. Real crypto keys generated on-device in 3 seconds.
                  </p>
                </div>
              </button>
            </div>
          </main>
        )}

        {/* STEP 3A: Tap Health Card / Scan QR / Enter Card Code (Privacy-First - Zero Patient Lists) */}
        {step === 'tap-card' && (
          <main className={`${cardBgClass} rounded-3xl p-6 md:p-10 space-y-6 max-w-2xl mx-auto`}>
            <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-neutral-800">
              <div>
                <h2 className="text-2xl font-black">Verify Health Card</h2>
                <p className={`text-xs mt-0.5 ${highContrast ? 'text-yellow-200' : 'text-slate-500'}`}>
                  Private self-service check-in • Scan QR or enter card ID
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setStep('card-choice');
                }}
                className="text-xs font-bold underline"
              >
                Back
              </button>
            </div>

            <div className={`p-4 rounded-xl border text-xs flex items-center gap-3 ${
              highContrast ? 'border-yellow-400 bg-neutral-900 text-yellow-300' : 'border-blue-200 bg-blue-50 text-blue-900'
            }`}>
              <Accessibility className="w-5 h-5 shrink-0" />
              <span>{t('kiosk.privacyNotice')}</span>
            </div>

            {/* (a) Camera QR Scanner */}
            <div className={`p-5 rounded-2xl border space-y-4 ${
              highContrast ? 'border-yellow-400 bg-neutral-900' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-blue-600 dark:text-yellow-400" />
                  <span className="font-bold text-sm">Scan Card QR Code</span>
                </div>
                {!isScanningQr ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Scan QR</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition flex items-center gap-1"
                  >
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>Close Camera</span>
                  </button>
                )}
              </div>

              {isScanningQr && (
                <div className="space-y-3 animate-in fade-in">
                  <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-h-56 flex items-center justify-center border-2 border-blue-500">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 border-2 border-dashed border-white/50 m-8 rounded-lg pointer-events-none flex items-center justify-center">
                      <span className="text-white text-xs bg-black/60 px-2 py-1 rounded">
                        Align card QR code in frame
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Camera stream active</span>
                    <button
                      type="button"
                      onClick={() => handleVerifyCardCode('P-1001')}
                      className="text-xs text-blue-600 dark:text-yellow-400 hover:underline font-semibold"
                    >
                      (Simulate Scan P-1001)
                    </button>
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{cameraError}</span>
                </div>
              )}
            </div>

            {/* (b) Text Field for Card Code / ID */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleVerifyCardCode();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-bold mb-1.5">
                  Enter Card Code / ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cardCodeInput}
                    onChange={(e) => {
                      setCardCodeInput(e.target.value);
                      setCardCodeError(null);
                    }}
                    placeholder="e.g. P-1001"
                    className={`w-full p-3.5 rounded-xl border text-base font-mono font-bold tracking-wider uppercase ${
                      highContrast 
                        ? 'bg-neutral-900 border-yellow-400 text-yellow-300' 
                        : 'bg-white border-slate-300 text-slate-900 focus:border-blue-500'
                    }`}
                  />
                  <button
                    type="submit"
                    className={`px-6 rounded-xl text-sm font-bold ${btnPrimary} flex items-center gap-2 shrink-0`}
                  >
                    <Search className="w-4 h-4" />
                    <span>Verify</span>
                  </button>
                </div>
                <p className="text-xs opacity-70 mt-1.5">
                  Enter the card code printed on your health card (e.g. P-1001).
                </p>
              </div>

              {cardCodeError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{cardCodeError}</span>
                </div>
              )}
            </form>

            <div className="text-center pt-2">
              <span className="text-xs text-slate-400">
                Don't have your card code?{' '}
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStep('quick-register');
                  }}
                  className="font-bold text-blue-600 hover:underline dark:text-yellow-400"
                >
                  Quick Register New Card
                </button>
              </span>
            </div>
          </main>
        )}

        {/* STEP 3B: Quick Register New Card */}
        {step === 'quick-register' && (
          <main className={`${cardBgClass} rounded-3xl p-6 md:p-10 space-y-6 max-w-2xl mx-auto`}>
            <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-neutral-800">
              <h2 className="text-2xl font-black">{t('kiosk.quickRegisterTitle')}</h2>
              <button
                type="button"
                onClick={() => setStep('card-choice')}
                className="text-xs font-bold underline"
              >
                Back
              </button>
            </div>

            <form onSubmit={handleQuickRegister} className="space-y-5">
              <div>
                <label className="block text-sm font-bold mb-1">
                  {t('kiosk.fullNameLabel')} *
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. S. Murugan"
                  className={`w-full p-3.5 rounded-xl border text-base font-semibold ${
                    highContrast 
                      ? 'bg-neutral-900 border-yellow-400 text-yellow-300' 
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">
                  {t('kiosk.birthYearLabel')} *
                </label>
                <input
                  type="number"
                  required
                  min="1910"
                  max={new Date().getFullYear()}
                  value={regBirthYear}
                  onChange={(e) => setRegBirthYear(e.target.value)}
                  placeholder="e.g. 1958"
                  className={`w-full p-3.5 rounded-xl border text-base font-semibold ${
                    highContrast 
                      ? 'bg-neutral-900 border-yellow-400 text-yellow-300' 
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
                <p className="text-xs opacity-70 mt-1">
                  Patients aged 60 and older are automatically enrolled in the 1-in-10 priority interleaving queue.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <label className="block text-sm font-bold">
                  {t('kiosk.accessibilityOptions')}
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regWheelchair}
                    onChange={(e) => setRegWheelchair(e.target.checked)}
                    className="w-5 h-5 accent-blue-600"
                  />
                  <div className="text-sm font-semibold">
                    <span>♿ {t('kiosk.wheelchair')}</span>
                    <span className="block text-xs opacity-75">Provides step-free route guidance and priority token</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regDeaf}
                    onChange={(e) => setRegDeaf(e.target.checked)}
                    className="w-5 h-5 accent-blue-600"
                  />
                  <div className="text-sm font-semibold">
                    <span>👁 {t('kiosk.hearing')}</span>
                    <span className="block text-xs opacity-75">Disables audio alerts and flashes high-contrast visuals</span>
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={isRegistering}
                className={`w-full py-4 rounded-xl text-base ${btnPrimary} flex items-center justify-center gap-2`}
              >
                {isRegistering ? (
                  <span>Generating WebCrypto ECDH Keys...</span>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Create Card & Proceed</span>
                  </>
                )}
              </button>
            </form>
          </main>
        )}

        {/* STEP 4: Companion / Attendant Choice */}
        {step === 'companion-choice' && (
          <main className={`${cardBgClass} rounded-3xl p-6 md:p-10 space-y-6 max-w-2xl mx-auto text-center`}>
            <div className="w-16 h-16 rounded-2xl bg-indigo-100 text-indigo-700 mx-auto flex items-center justify-center">
              <Users className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl md:text-3xl font-black">
                {t('kiosk.companionQuestion')}
              </h2>
              <p className="text-sm opacity-80 max-w-md mx-auto">
                Caregivers accompanying {patientName || 'you'} get a paired co-token (e.g. OPD-012-A) so you are called and seated together.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
              <button
                type="button"
                onClick={() => handleIssueToken(true)}
                className={`p-6 rounded-2xl border-2 text-center space-y-2 transition-all hover:scale-102 ${
                  highContrast 
                    ? 'border-yellow-400 bg-neutral-900' 
                    : 'border-indigo-500 bg-indigo-50 text-indigo-950'
                }`}
              >
                <div className="text-lg font-black">{t('kiosk.withAttendant')}</div>
                <div className="text-xs opacity-75">Generate patient + attendant pair</div>
              </button>

              <button
                type="button"
                onClick={() => handleIssueToken(false)}
                className={`p-6 rounded-2xl border-2 text-center space-y-2 transition-all hover:scale-102 ${
                  highContrast 
                    ? 'border-yellow-400/50 bg-neutral-900' 
                    : 'border-slate-300 bg-slate-50 text-slate-800'
                }`}
              >
                <div className="text-lg font-black">{t('kiosk.alone')}</div>
                <div className="text-xs opacity-75">Generate single patient token</div>
              </button>
            </div>
          </main>
        )}

        {/* STEP 5: Ticket Issued & Step-Free Route Display */}
        {step === 'ticket-issued' && issuedTicket && (
          <main className="space-y-6 max-w-3xl mx-auto">
            {/* 5-tokens-ahead Alert Banner */}
            <QueueAlertBanner
              userTokenNumber={issuedTicket.tokenNumber}
              queue={allQueue}
              servedCount={0}
              alertMode={issuedTicket.alertMode}
              department={issuedTicket.department}
            />

            <div className={`${cardBgClass} rounded-3xl p-6 md:p-10 space-y-6 text-center border-4 ${
              highContrast ? 'border-yellow-400' : 'border-blue-600'
            }`}>
              <div className="inline-flex p-3 rounded-2xl bg-emerald-100 text-emerald-800">
                <Check className="w-8 h-8" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                  {t('kiosk.ticketIssued')}
                </span>
                <h2 className="text-5xl md:text-6xl font-black tracking-tight mt-1">
                  {issuedTicket.tokenNumber}
                </h2>
                {issuedTicket.attendantCoToken && (
                  <div className="mt-2 inline-block px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-sm font-black">
                    {t('kiosk.companionToken')}: {issuedTicket.attendantCoToken}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-left border-y py-4 border-slate-200 dark:border-neutral-800">
                <div>
                  <span className="text-xs opacity-70 block">Department</span>
                  <span className="font-bold text-sm">{issuedTicket.department}</span>
                </div>
                <div>
                  <span className="text-xs opacity-70 block">{t('kiosk.tokensAhead')}</span>
                  <span className="font-black text-sm text-blue-600 dark:text-yellow-400">
                    {tokensAhead} ahead
                  </span>
                </div>
                <div>
                  <span className="text-xs opacity-70 block">Alert Modality</span>
                  <span className="font-bold text-sm">
                    {issuedTicket.alertMode === 'visual' ? '👁 Visual Flashing' : '🔔 Audio Chime'}
                  </span>
                </div>
              </div>

              {/* Priority Notice */}
              {issuedTicket.priorityFlag && (
                <div className={`p-4 rounded-2xl text-left text-xs font-bold flex items-center gap-3 ${
                  highContrast ? 'bg-yellow-400 text-black' : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}>
                  <Sparkles className="w-5 h-5 shrink-0" />
                  <span>{t('kiosk.prioritySlotNotice')}</span>
                </div>
              )}

              {/* Step-Free Accessibility Route */}
              {needsWheelchairRoute && (
                <div className={`p-5 rounded-2xl text-left border-2 space-y-2 ${
                  highContrast ? 'border-yellow-400 bg-neutral-900' : 'border-indigo-400 bg-indigo-50/70'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 text-indigo-800 dark:text-yellow-300">
                      <Accessibility className="w-4 h-4" />
                      {t('kiosk.stepFreeRouteLabel')}
                    </span>
                    <Link
                      to={`/map?dest=${selectedDept?.id || 'opd'}&stepFree=${needsWheelchairRoute}`}
                      className="text-xs font-bold text-blue-600 dark:text-yellow-400 hover:underline flex items-center gap-1"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {t('kiosk.viewMap')}
                    </Link>
                  </div>
                  <p className="text-sm font-black">
                    {selectedDept?.route || t('kiosk.stepFreeRouteDetails')}
                  </p>
                </div>
              )}

              {/* Action Buttons: Print Thermal Slip & Finish */}
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handlePrintSlip}
                  className="px-6 py-3.5 rounded-xl border-2 border-slate-400 font-bold text-sm flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t('kiosk.printTicket')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className={`px-8 py-3.5 rounded-xl text-sm ${btnPrimary}`}
                >
                  {t('kiosk.finish')}
                </button>
              </div>
            </div>
          </main>
        )}

      </div>
    </div>
  );
};
