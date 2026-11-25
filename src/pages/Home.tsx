import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  CreditCard, 
  Stethoscope, 
  Monitor, 
  FlaskConical, 
  Scan, 
  Pill, 
  LockKeyhole, 
  MapPin, 
  CheckCircle2, 
  ShieldAlert, 
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Users
} from 'lucide-react';
import { SEED_PATIENTS } from '../data/seedData';
import { HOSPITALS } from '../config/hospitals';
import { storageService } from '../services/storage';

export const Home: React.FC = () => {
  const { t } = useTranslation();

  const roleCards = [
    {
      to: '/kiosk',
      title: t('nav.kiosk'),
      subtitle: t('kiosk.subtitle'),
      icon: Monitor,
      color: 'from-blue-600 to-sky-600',
      badge: 'P0 Item 4',
    },
    {
      to: '/card',
      title: t('card.title'),
      subtitle: t('card.subtitle'),
      icon: CreditCard,
      color: 'from-emerald-600 to-teal-600',
      badge: 'P0 Item 2 (Hero)',
    },
    {
      to: '/doctor',
      title: t('doctor.title'),
      subtitle: t('doctor.tapPrompt'),
      icon: Stethoscope,
      color: 'from-indigo-600 to-purple-600',
      badge: 'P0 Item 6 (Hero)',
    },
    {
      to: '/lab',
      title: t('nav.lab'),
      subtitle: 'Diagnostic specimen queue & result issuance',
      icon: FlaskConical,
      color: 'from-amber-600 to-orange-600',
      badge: 'P1 Item 8',
    },
    {
      to: '/radiology',
      title: t('nav.radiology'),
      subtitle: 'X-Ray, CT, and MRI imaging queues',
      icon: Scan,
      color: 'from-cyan-600 to-blue-700',
      badge: 'P1 Item 8',
    },
    {
      to: '/pharmacy',
      title: t('nav.pharmacy'),
      subtitle: 'Prescription dispensation & pictorial schedule',
      icon: Pill,
      color: 'from-rose-600 to-pink-600',
      badge: 'P1 Item 9',
    },
    {
      to: '/admin-proof',
      title: t('adminProof.badge'),
      subtitle: t('adminProof.description'),
      icon: LockKeyhole,
      color: 'from-violet-600 to-indigo-800',
      badge: 'P0 Item 3',
    },
    {
      to: '/map',
      title: t('nav.map'),
      subtitle: t('kiosk.stepFreeRouteLabel'),
      icon: MapPin,
      color: 'from-teal-600 to-emerald-700',
      badge: 'P2 Item 13',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Hero Header */}
      <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 text-white rounded-3xl p-8 md:p-12 shadow-xl border border-sky-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-3xl space-y-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('home.badge')}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            {t('home.headlinePart1')} <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-emerald-400">
              {t('home.headlinePart2')}
            </span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            {t('home.heroDesc')}
          </p>

          {/* Quick Demo CTA */}
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/doctor"
              className="px-6 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl shadow-lg shadow-sky-500/20 transition flex items-center gap-2"
            >
              <span>{t('home.tryDoctorFlow')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/card"
              className="px-6 py-3 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-white font-semibold rounded-xl transition flex items-center gap-2"
            >
              <span>{t('home.viewCard')}</span>
              <CreditCard className="w-4 h-4" />
            </Link>
            <Link
              to="/admin-proof"
              className="px-6 py-3 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-white font-semibold rounded-xl transition flex items-center gap-2"
            >
              <span>{t('home.verifyProofs')}</span>
              <LockKeyhole className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* 90-Second Hero Flow Quick Tour */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>{t('home.demoTourTitle')}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="font-bold text-sky-700">{t('home.step1Title')}</div>
            <p className="text-slate-600 text-xs">
              {t('home.step1Desc')}
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="font-bold text-indigo-700">{t('home.step2Title')}</div>
            <p className="text-slate-600 text-xs">
              {t('home.step2Desc')}
            </p>
          </div>
          <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-1">
            <div className="font-bold text-amber-800 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{t('home.step3Title')}</span>
            </div>
            <p className="text-amber-900 text-xs">
              {t('home.step3Desc')}
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="font-bold text-purple-700">{t('home.step4Title')}</div>
            <p className="text-slate-600 text-xs">
              {t('home.step4Desc')}
            </p>
          </div>
        </div>
      </div>

      {/* Role Navigation Cards */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t('home.portalsTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roleCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group relative bg-white rounded-2xl p-5 shadow-sm border border-slate-200 hover:shadow-md hover:border-sky-300 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${card.color} text-white flex items-center justify-center shadow-sm`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 group-hover:text-sky-600 transition text-base">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {card.subtitle}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end text-xs font-semibold text-sky-600 group-hover:translate-x-1 transition">
                  <span>{t('home.openPortal')} &rarr;</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Seeded Patients & Hospitals Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Seeded Patients */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-600" />
              <span>{t('home.seededPatientsTitle')}</span>
            </h3>
            <span className="text-xs bg-sky-50 text-sky-700 px-2 py-0.5 rounded font-medium">
              Demo Personas
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {SEED_PATIENTS.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between gap-3 hover:bg-slate-100/80 transition"
              >
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span>{p.name}</span>
                    <span className="text-[11px] text-slate-500 font-normal">({p.id}, {p.age}y, {p.gender})</span>
                    {p.accessibility.mobility === 'wheelchair' && (
                      <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.2 rounded font-semibold">
                        {t('card.wheelchairPriority')}
                      </span>
                    )}
                    {p.accessibility.vision === 'low-vision' && (
                      <span className="bg-blue-100 text-blue-800 text-[10px] px-1.5 py-0.2 rounded font-semibold">
                        {t('card.highContrast')}
                      </span>
                    )}
                    {p.accessibility.hearing === 'deaf' && (
                      <span className="bg-purple-100 text-purple-800 text-[10px] px-1.5 py-0.2 rounded font-semibold">
                        {t('card.visualAlert')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    PIN: <code className="bg-white px-1 rounded border border-slate-200">{storageService.getDemoPin(p.id)}</code> | 
                    Recovery: <code className="bg-white px-1 rounded border border-slate-200">{p.recoveryCode}</code> | 
                    Allergies: {p.drugAllergies.length ? p.drugAllergies.join(', ') : 'None'}
                  </div>
                </div>

                <Link
                  to={`/card?patientId=${p.id}`}
                  className="px-2.5 py-1 bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 rounded-lg text-xs font-semibold shrink-0"
                >
                  {t('home.viewCard')}
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Participating Hospitals */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>{t('home.bundledHospitalsTitle')}</span>
            </h3>
            <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-medium">
              Offline Verification
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {HOSPITALS.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span>{h.name}</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                      {h.type}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    ID: {h.id} • Key: {h.publicKeyJwk.crv} (ECDSA P-256)
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Public Key Bundled</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
