import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  ShieldCheck, 
  CreditCard, 
  Stethoscope, 
  FlaskConical, 
  Scan, 
  Pill, 
  LockKeyhole, 
  MapPin, 
  Monitor 
} from 'lucide-react';

export const Header: React.FC = () => {
  const { t } = useTranslation();

  const navItems = [
    { to: '/kiosk', label: t('nav.kiosk'), icon: Monitor },
    { to: '/card', label: t('nav.card'), icon: CreditCard },
    { to: '/doctor', label: t('nav.doctor'), icon: Stethoscope },
    { to: '/lab', label: t('nav.lab'), icon: FlaskConical },
    { to: '/radiology', label: t('nav.radiology'), icon: Scan },
    { to: '/pharmacy', label: t('nav.pharmacy'), icon: Pill },
    { to: '/admin-proof', label: t('nav.adminProof'), icon: LockKeyhole },
    { to: '/map', label: t('nav.map'), icon: MapPin },
  ];

  return (
    <header className="bg-slate-900 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <NavLink to="/" className="flex items-center gap-2 group">
          <div className="w-9 h-9 rounded-lg bg-sky-500 flex items-center justify-center text-white shadow-sm group-hover:bg-sky-400 transition">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-lg leading-tight flex items-center gap-1.5">
              <span>CareReceipt</span>
              <span className="text-[10px] bg-sky-500/20 text-sky-300 font-semibold px-1.5 py-0.5 rounded">
                v0.1
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Verifiable Test Receipts & Privacy-First Flow
            </p>
          </div>
        </NavLink>

        {/* Role Navigation */}
        <nav className="flex items-center gap-1 overflow-x-auto py-1 max-w-full text-xs font-medium">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-md transition whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-600 text-white font-semibold shadow-inner'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
