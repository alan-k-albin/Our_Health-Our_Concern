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
  Building2
} from 'lucide-react';
import { storageService } from '../../services/storage';

export const DemoDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('carereceipt_demo_mode');
    return saved !== null ? saved === 'true' : false;
  });
  const [queueCount, setQueueCount] = useState<number>(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setQueueCount(storageService.getQueue().filter((q) => q.status === 'waiting').length);
    const unsub = storageService.subscribeToQueue((items) => {
      setQueueCount(items.filter((q) => q.status === 'waiting').length);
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
