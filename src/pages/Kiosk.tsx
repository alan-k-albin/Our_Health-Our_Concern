import React from 'react';
import { useTranslation } from 'react-i18next';
import { Monitor, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Kiosk: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Monitor className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t('kiosk.welcome')}</h1>
              <p className="text-sm text-slate-500">{t('kiosk.selectLanguage')}</p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        </div>

        <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
          <p className="font-semibold text-slate-700">Self-Service Symbol Kiosk</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            High-contrast symbol buttons, language switch, accessibility choice icons, and token generation with 1-in-10 senior priority. (Scaffold ready for Phase 2).
          </p>
        </div>
      </div>
    </div>
  );
};
