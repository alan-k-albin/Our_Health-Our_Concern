import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Sparkles, 
  X, 
  Monitor, 
  CreditCard, 
  Stethoscope, 
  FlaskConical, 
  Scan, 
  Pill, 
  LockKeyhole, 
  RotateCcw, 
  ChevronRight,
  Sliders,
  Building2,
  Activity,
  Trash2
} from 'lucide-react';
import { storageService } from '../../services/storage';
import { liveTraceService, TraceEvent } from '../../services/liveTrace';
import { Patient } from '../../types';

export const DemoDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('carereceipt_demo_mode');
    return saved !== null ? saved === 'true' : false;
  });
  const [queueCount, setQueueCount] = useState<number>(0);
  const [showTrace, setShowTrace] = useState<boolean>(false);
  const [traceEvents, setTraceEvents] = useState<TraceEvent[]>([]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setQueueCount(storageService.getQueue().filter((q) => q.status === 'waiting').length);
    const unsub = storageService.subscribeToQueue((items) => {
      setQueueCount(items.filter((q) => q.status === 'waiting').length);
    });

    setTraceEvents(liveTraceService.getEvents());
    const unsubTrace = liveTraceService.subscribe(() => {
      setTraceEvents(liveTraceService.getEvents());
    });

    return () => {
      unsub();
      unsubTrace();
    };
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

  const handleSelectDemoPatient = (p: Patient) => {
    window.dispatchEvent(new CustomEvent('carereceipt_persona_selected', { detail: p }));
    navigate('/kiosk');
    setIsOpen(false);
  };

  const roles = [
    { to: '/', label: 'Demo Control Room', badge: 'Overview', icon: Building2, desc: 'Central system status & persona launcher' },
    { to: '/kiosk', label: 'Hospital Kiosk', badge: 'Fullscreen', icon: Monitor, desc: 'Touchscreen check-in with voice & symbol navigation' },
    { to: '/card', label: 'Patient Health Card', badge: 'Mobile-first', icon: CreditCard, desc: 'PIN-wrapped wallet, offline verifiable receipts' },
    { to: '/doctor', label: 'Doctor OPD Console', badge: 'Hero flow', icon: Stethoscope, desc: 'In-memory decryption, duplicate test warning, AI brief' },
    { to: '/lab', label: 'Diagnostic Lab Desk', badge: 'P1 Item 8', icon: FlaskConical, desc: 'Specimen orders, structured assays & signed receipts' },
    { to: '/radiology', label: 'Radiology Imaging', badge: 'P1 Item 8', icon: Scan, desc: 'Modality queue, DICOM preview & scan signing' },
    { to: '/pharmacy', label: 'Outpatient Pharmacy', badge: 'P1 Item 9', icon: Pill, desc: 'Pre-queued prescriptions, stock check & WhatsApp schedule' },
    { to: '/admin-proof', label: 'Audit Proof & Impact', badge: 'Live computed', icon: LockKeyhole, desc: 'Live ciphertext inspection & ECDSA verification' },
  ];

  return (
    <>
      {/* Floating launcher trigger button */}
      <div className="fixed bottom-4 right-4 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-full shadow-lg border border-slate-700 text-xs font-bold transition hover:scale-105 active:scale-95"
          title="Switch role view or adjust demo controls"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Roles / Demo</span>
          {queueCount > 0 && (
            <span className="bg-sky-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-mono">
              {queueCount}
            </span>
          )}
        </button>
      </div>

      {/* Drawer Overlay Backdrop */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 animate-fade-in"
        />
      )}

      {/* Slide-out Drawer Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-96 bg-white shadow-2xl z-50 border-l border-slate-200 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold">Hospital Roles & Demo Control</h2>
              <p className="text-[11px] text-slate-400">Switch terminal views instantly</p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Demo Mode Toggle Banner */}
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-slate-600" />
              <span>Demo Mode Overlay</span>
            </div>
            <div className="text-[11px] text-slate-500">
              {isDemoMode ? 'Guide overlays & test badges visible' : 'Clean operational hospital look'}
            </div>
          </div>
          <button
            onClick={handleToggleDemoMode}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition ${
              isDemoMode
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-slate-200 text-slate-700 border-slate-300'
            }`}
          >
            {isDemoMode ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Live Trace Drawer Toggle & Stream (F7) */}
        <div className="p-3 bg-indigo-50/70 border-b border-indigo-100 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
              <Activity className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
              <span>Live System Trace Stream</span>
              <span className="text-[10px] font-mono bg-indigo-200/80 text-indigo-900 px-1.5 py-0.2 rounded-full">
                {traceEvents.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTrace(!showTrace)}
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white transition"
              >
                {showTrace ? 'Hide Stream' : 'View Stream'}
              </button>
              {traceEvents.length > 0 && showTrace && (
                <button
                  type="button"
                  onClick={() => liveTraceService.clear()}
                  className="p-1 text-slate-400 hover:text-rose-600 transition"
                  title="Clear trace events"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
          <div className="text-[10px] text-indigo-800/80">
            Real sanitised event stream from running services (0 PII, 0 names, 0 IDs, 0 notes)
          </div>

          {showTrace && (
            <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto pr-1 text-left font-mono text-[10px]">
              {traceEvents.length === 0 ? (
                <div className="p-3 bg-white/80 rounded border border-indigo-100 text-slate-400 text-center italic">
                  No trace events recorded yet. Perform actions (tap card, decrypt, order test, run brief) to stream live events.
                </div>
              ) : (
                traceEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-2 rounded bg-white border border-indigo-100 space-y-0.5 shadow-2xs"
                  >
                    <div className="flex items-center justify-between text-[9px] text-slate-400">
                      <span className="font-bold text-indigo-900 bg-indigo-100 px-1 py-0.2 rounded font-sans">
                        {evt.type}
                      </span>
                      <span>{new Date(evt.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-slate-800 font-sans font-medium text-[11px] leading-tight">
                      {evt.summary}
                    </div>
                    {Object.keys(evt.payload).length > 0 && (
                      <div className="text-[9px] text-slate-500 truncate">
                        {JSON.stringify(evt.payload)}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Navigation Role Links */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
            Terminal / Role Views
          </div>
          {roles.map((r) => {
            const Icon = r.icon;
            const isActive = location.pathname === r.to;
            return (
              <button
                key={r.to}
                onClick={() => {
                  navigate(r.to);
                  setIsOpen(false);
                }}
                className={`w-full text-left p-2.5 rounded-xl border transition flex items-start justify-between ${
                  isActive
                    ? 'border-sky-500 bg-sky-50/70 text-sky-950 font-bold ring-1 ring-sky-400'
                    : 'border-slate-100 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className={`p-2 rounded-lg mt-0.5 ${isActive ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold flex items-center gap-2">
                      <span>{r.label}</span>
                      <span className="text-[9px] font-semibold font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                        {r.badge}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-normal leading-tight mt-0.5">
                      {r.desc}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 mt-2 shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Demo Patient Personas (Moved from Kiosk Screen for Privacy) */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
            <span>Demo Personas (Testing Shortcuts)</span>
            <span className="text-[9px] font-mono bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded font-semibold">
              Kiosk Shortcuts
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-tight">
            Select a synthetic profile for automated kiosk check-in:
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {storageService.getPatients().map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectDemoPatient(p)}
                className="w-full text-left p-2 rounded-xl bg-white border border-slate-200 hover:border-sky-400 hover:bg-sky-50 transition flex items-center justify-between shadow-2xs"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <span>{p.name}</span>
                    <span className="text-[10px] font-mono text-slate-400 font-normal">({p.id})</span>
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                    <span>{p.age}y</span>
                    <span>•</span>
                    <span>{p.accessibility.mobility === 'wheelchair' ? '♿ Wheelchair' : 'Standard'}</span>
                    <span>•</span>
                    <span>{p.accessibility.hearing === 'deaf' ? '👁 Deaf' : 'Audio'}</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                  Select
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50 space-y-2">
          <button
            onClick={handleResetData}
            className="w-full py-2 px-3 text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data (Re-seed Cryptographic Core)</span>
          </button>
        </div>
      </div>
    </>
  );
};
