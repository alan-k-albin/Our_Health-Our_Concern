import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  CreditCard, 
  Stethoscope, 
  Monitor, 
  FlaskConical, 
  Scan, 
  Pill, 
  LockKeyhole, 
  Sparkles, 
  ArrowRight, 
  Wifi, 
  WifiOff, 
  RotateCcw, 
  Sliders, 
  ChevronDown, 
  ChevronUp, 
  X, 
  Clock, 
  Building2
} from 'lucide-react';
import { storageService } from '../services/storage';
import { isConnected } from '../services/firebase';
import { Patient, QueueItem } from '../types';

export const Home: React.FC = () => {
  const navigate = useNavigate();

  // Control Room State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [showFlowGuide, setShowFlowGuide] = useState<boolean>(true);
  const [showAboutSection, setShowAboutSection] = useState<boolean>(false);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>('P-1005');

  // Demo Mode toggle
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('carereceipt_demo_mode');
    return saved !== null ? saved === 'true' : false;
  });

  useEffect(() => {
    storageService.initStorage().then(() => {
      setPatients(storageService.getPatients());
      setQueue(storageService.getQueue());
      setLastSyncTime(new Date().toLocaleTimeString());
    });

    const unsub = storageService.subscribeToQueue((items) => {
      setQueue(items);
      setLastSyncTime(new Date().toLocaleTimeString());
    });

    return unsub;
  }, []);

  const handleToggleDemoMode = () => {
    const next = !isDemoMode;
    setIsDemoMode(next);
    localStorage.setItem('carereceipt_demo_mode', String(next));
    window.dispatchEvent(new Event('carereceipt_demo_mode_changed'));
  };

  const handleResetData = () => {
    if (window.confirm('Reset all demo data to initial cryptographic state?')) {
      storageService.resetDemoData();
      window.location.reload();
    }
  };

  // Queue counts per department
  const opdWaiting = queue.filter((q) => q.department === 'OPD' && q.status === 'waiting').length;
  const labWaiting = queue.filter((q) => q.department === 'Lab' && q.status === 'waiting').length;
  const radWaiting = queue.filter((q) => (q.department === 'X-Ray' || q.department === 'CT' || q.department === 'MRI') && q.status === 'waiting').length;
  const pharmWaiting = queue.filter((q) => q.department === 'Pharmacy' && q.status === 'waiting').length;

  const roleTerminals = [
    {
      to: '/kiosk',
      title: 'Hospital Kiosk',
      subtitle: 'Fullscreen touch check-in with symbol & Web Speech API navigation',
      icon: Monitor,
      badge: 'Fullscreen Mode',
      color: 'bg-blue-700 text-white',
      border: 'border-blue-200 hover:border-blue-400',
    },
    {
      to: '/card',
      title: 'Patient Health Card',
      subtitle: 'Mobile-first encrypted credential wallet & offline verifiable receipts',
      icon: CreditCard,
      badge: 'Mobile Viewport',
      color: 'bg-emerald-700 text-white',
      border: 'border-emerald-200 hover:border-emerald-400',
    },
    {
      to: '/doctor',
      title: 'Doctor OPD Console',
      subtitle: 'In-memory PIN decryption, offline duplicate test warning, Gemini AI brief',
      icon: Stethoscope,
      badge: 'Core Hero Flow',
      color: 'bg-indigo-700 text-white',
      border: 'border-indigo-200 hover:border-indigo-400',
    },
    {
      to: '/lab',
      title: 'Diagnostic Lab Desk',
      subtitle: 'Specimen pickup, structured assay values, ECDSA signing & encryption',
      icon: FlaskConical,
      badge: 'P1 Item 8',
      color: 'bg-teal-700 text-white',
      border: 'border-teal-200 hover:border-teal-400',
    },
    {
      to: '/radiology',
      title: 'Radiology Imaging Desk',
      subtitle: 'Modality queue, synthetic DICOM slice preview, signed scan receipts',
      icon: Scan,
      badge: 'P1 Item 8',
      color: 'bg-cyan-700 text-white',
      border: 'border-cyan-200 hover:border-cyan-400',
    },
    {
      to: '/pharmacy',
      title: 'Outpatient Pharmacy',
      subtitle: 'Pre-queued prescriptions, stock verification & multilingual WhatsApp schedule',
      icon: Pill,
      badge: 'P1 Item 9',
      color: 'bg-rose-700 text-white',
      border: 'border-rose-200 hover:border-rose-400',
    },
    {
      to: '/admin-proof',
      title: 'Audit Proof & Impact',
      subtitle: 'Live-computed ciphertext scanner, ECDSA verification suite, impact figures',
      icon: LockKeyhole,
      badge: 'Live Verification',
      color: 'bg-slate-800 text-white',
      border: 'border-slate-300 hover:border-slate-400',
    },
  ];

  const heroSteps = [
    { num: '1', title: 'Tap Card at Kiosk', desc: 'Select Ananya Sen (P-1005) or Priya Nair (deaf) at /kiosk', route: '/kiosk' },
    { num: '2', title: 'Doctor Order Entry', desc: 'Doctor opens /doctor with Ananya Sen and attempts to order MRI Brain', route: '/doctor' },
    { num: '3', title: 'Duplicate Warning', desc: 'Offline warning flags scan done 12 days ago at Apex Diagnostic, saving [Assumption] ₹4,500', route: '/doctor' },
    { num: '4', title: 'PIN Decryption', desc: "Enter Ananya's 6-digit PIN to decrypt prior MRI findings in-memory (10m session)", route: '/doctor' },
    { num: '5', title: 'AI Clinical Brief', desc: 'Gemini serverless brief synthesizes lab trends & prior scans with rule-based fallback', route: '/doctor' },
    { num: '6', title: 'Lab Issues Receipt', desc: 'Lab at /lab signs result with ECDSA; doctor console syncs in real-time', route: '/lab' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* 1. COMPACT DEMO CONTROL ROOM HEADER */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-500 text-slate-950 flex items-center justify-center font-black">
              CR
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">CareReceipt Demo Control Room</h1>
                <span className="text-[10px] bg-sky-500/20 text-sky-300 font-mono font-semibold px-2 py-0.5 rounded border border-sky-400/30">
                  LIVE PROTOTYPE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Operational control cockpit for evaluating privacy-preserving hospital workflows & verifiable receipts.
              </p>
            </div>
          </div>
        </div>

        {/* Control Room Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Demo Mode Toggle */}
          <button
            onClick={handleToggleDemoMode}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition flex items-center gap-1.5 ${
              isDemoMode
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
            title="Controls whether guide overlays and demo badges are displayed"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Demo Mode: {isDemoMode ? 'ON' : 'OFF'}</span>
          </button>

          {/* Reset Demo Data Button */}
          <button
            onClick={handleResetData}
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-300 bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800 transition flex items-center gap-1.5"
            title="Re-seeds cryptographic core and resets queues"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>

      {/* 2. LIVE SYSTEM STATUS BAR */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            {isConnected ? <Wifi className="w-3 h-3 text-emerald-600" /> : <WifiOff className="w-3 h-3 text-amber-600" />}
            <span>Cloud Sync</span>
          </span>
          <div className="font-semibold text-slate-800">
            {isConnected ? 'Firestore Realtime' : 'Offline Local Queue'}
          </div>
        </div>

        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">OPD Waiting</span>
          <div className="font-mono font-bold text-slate-800 text-sm">{opdWaiting} tickets</div>
        </div>

        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lab Orders</span>
          <div className="font-mono font-bold text-slate-800 text-sm">{labWaiting} pending</div>
        </div>

        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Radiology</span>
          <div className="font-mono font-bold text-slate-800 text-sm">{radWaiting} scans</div>
        </div>

        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pharmacy</span>
          <div className="font-mono font-bold text-slate-800 text-sm">{pharmWaiting} waiting</div>
        </div>

        <div className="space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Last Sync</span>
          </span>
          <div className="font-mono text-slate-700">{lastSyncTime || 'Active'}</div>
        </div>
      </div>

      {/* 3. DISMISSIBLE "HERO FLOW GUIDE" STEPPER */}
      {showFlowGuide && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-700" />
              <h2 className="text-sm font-bold text-sky-950">Recommended 90-Second Hero Flow Walkthrough</h2>
            </div>
            <button
              onClick={() => setShowFlowGuide(false)}
              className="text-xs text-sky-700 hover:text-sky-900 font-semibold flex items-center gap-1"
            >
              <span>Dismiss Guide</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {heroSteps.map((step) => (
              <button
                key={step.num}
                onClick={() => navigate(step.route)}
                className="text-left bg-white p-3 rounded-lg border border-sky-200 hover:border-sky-400 transition shadow-2xs flex flex-col justify-between group"
              >
                <div>
                  <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 font-bold text-[10px] flex items-center justify-center mb-1.5 font-mono">
                    {step.num}
                  </div>
                  <div className="font-bold text-xs text-slate-900 group-hover:text-sky-700 transition">
                    {step.title}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight mt-1">
                    {step.desc}
                  </div>
                </div>
                <div className="text-[10px] font-mono text-sky-600 font-semibold mt-2 flex items-center gap-1">
                  <span>Open</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. INTERACTIVE PERSONA PICKER */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Synthetic Test Personas</h2>
            <p className="text-xs text-slate-500">
              Select a persona to inspect their credentials, view their card, or simulate doctor consultation.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono">{patients.length} seeded personas</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {patients.map((p) => {
            const isSelected = selectedPersonaId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPersonaId(p.id)}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition flex flex-col justify-between ${
                  isSelected
                    ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-500 shadow-xs'
                    : 'border-slate-200 bg-slate-50/40 hover:bg-slate-100/70'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{p.name}</span>
                    <span className="font-mono text-[10px] text-slate-500">{p.id}</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {p.age}y • {p.gender[0].toUpperCase()} • Blood: <span className="font-semibold">{p.bloodGroup}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 text-[9px] pt-1">
                    {p.accessibility.mobility === 'wheelchair' && (
                      <span className="bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-semibold">
                        Wheelchair
                      </span>
                    )}
                    {p.accessibility.attendant && (
                      <span className="bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-semibold">
                        Attendant
                      </span>
                    )}
                    {p.accessibility.hearing === 'deaf' && (
                      <span className="bg-rose-100 text-rose-800 px-1.5 py-0.2 rounded font-semibold">
                        Deaf / Visual Alert
                      </span>
                    )}
                    {p.accessibility.vision === 'low-vision' && (
                      <span className="bg-cyan-100 text-cyan-800 px-1.5 py-0.2 rounded font-semibold">
                        Low Vision
                      </span>
                    )}
                    {p.id === 'P-1005' && (
                      <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-semibold">
                        Prior MRI (12d ago)
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/60 mt-3 flex items-center justify-between text-[11px]">
                  <Link
                    to={`/card?patient=${p.id}`}
                    className="text-sky-700 hover:text-sky-900 font-semibold"
                  >
                    View Card
                  </Link>
                  <Link
                    to="/doctor"
                    className="text-slate-500 hover:text-slate-900 font-semibold"
                  >
                    Consult
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. ROLE TERMINALS LAUNCHPAD */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Hospital Operational Role Terminals</h2>
          <span className="text-xs text-slate-400">Click any terminal to launch role</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {roleTerminals.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`bg-white rounded-xl p-5 border ${item.border} shadow-2xs hover:shadow-md transition flex flex-col justify-between group`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-lg ${item.color} flex items-center justify-center shadow-xs`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {item.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700 transition">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed mt-1">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between text-xs font-semibold text-slate-600 group-hover:text-slate-900">
                  <span>Open Terminal</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 6. COLLAPSED "ABOUT THIS PROTOTYPE" SECTION */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <button
          onClick={() => setShowAboutSection(!showAboutSection)}
          className="w-full p-4 text-left flex items-center justify-between hover:bg-slate-50 transition"
        >
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-slate-500" />
            <div>
              <span className="text-sm font-bold text-slate-900">About this Prototype & Demographics</span>
              <span className="text-xs text-slate-500 block">
                Problem frame, 2036 elderly projections, and cryptographic security architecture.
              </span>
            </div>
          </div>
          {showAboutSection ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showAboutSection && (
          <div className="p-6 border-t border-slate-200 bg-slate-50/50 space-y-6 text-xs text-slate-700 leading-relaxed">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  1. The 2036 Healthcare Problem
                </h4>
                <p>
                  By 2036, India's population aged 60+ will reach approximately <strong>22.7 crore</strong> (~15% of the total populace). Over 65% suffer from multiple chronic comorbidities (diabetes, hypertension, osteoarthritis) requiring recurring diagnostics across dispersed healthcare facilities.
                </p>
                <p className="text-slate-500">
                  Patients routinely carry physical paper reports or forget prior dates, leading to unnecessary repeat MRI, CT, and blood tests that waste out-of-pocket savings and strain clinical capacity.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  2. Verifiable Receipts (Zero Data Sharing)
                </h4>
                <p>
                  Instead of centralizing medical dossiers, hospitals issue small <strong>cryptographically signed receipts</strong> (ECDSA P-256) directly onto the patient's Health Card.
                </p>
                <p>
                  Receipts contain: test code, category, date, issuing hospital, report hash, and digital signature. The doctor's terminal verifies receipts offline in the browser and warns if an equivalent recent test exists.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  3. In-Memory Privacy Model
                </h4>
                <p>
                  Central databases store <strong>ONLY AES-GCM ciphertext</strong>. Full medical records decrypt strictly in-memory when the patient taps their card and enters a 6-digit PIN.
                </p>
                <p>
                  Sessions automatically re-lock after 10 minutes or on route departure, instantly destroying all decrypted clinical memory.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
              <span>CareReceipt • Hackathon prototype (BUILD 2036, TiE Global Summit)</span>
              <span>Synthetic data demonstration. Not a certified medical device.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
