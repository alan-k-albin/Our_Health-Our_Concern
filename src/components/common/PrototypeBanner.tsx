import React from 'react';
import { useTranslation } from 'react-i18next';
import { isConnected } from '../../services/firebase';
import { storageService } from '../../services/storage';
import { AlertCircle, Wifi, WifiOff, RotateCcw, Globe } from 'lucide-react';
import { LanguageCode } from '../../types';

export const PrototypeBanner: React.FC = () => {
  const { t, i18n } = useTranslation();

  const handleLanguageChange = (lang: LanguageCode) => {
    i18n.changeLanguage(lang);
  };

  const handleReset = () => {
    if (window.confirm('Reset demo state to default seed data (5 patients, receipts & queue)?')) {
      storageService.resetDemoData();
      window.location.reload();
    }
  };

  return (
    <div className="bg-amber-500 text-amber-950 px-4 py-2 text-xs md:text-sm font-semibold flex flex-wrap items-center justify-between gap-2 shadow-sm border-b border-amber-600 sticky top-0 z-50">
      <div className="flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-amber-950" />
        <span>{t('app.prototypeBanner')}</span>
        <span className="hidden sm:inline bg-amber-600/30 text-amber-950 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">
          {t('app.heroTag')}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Offline / Online Status Badge */}
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-600/20 text-amber-950 text-xs font-medium">
          {isConnected ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-800" />
              <span>{t('app.onlineBadge')}</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-900" />
              <span>{t('app.offlineBadge')}</span>
            </>
          )}
        </div>

        {/* Language Switcher */}
        <div className="flex items-center gap-1 bg-amber-600/20 rounded px-1 py-0.5">
          <Globe className="w-3.5 h-3.5 ml-1 text-amber-950" />
          <button
            onClick={() => handleLanguageChange('en')}
            className={`px-1.5 py-0.5 rounded text-xs transition ${
              i18n.language === 'en' ? 'bg-amber-950 text-white font-bold' : 'hover:bg-amber-600/30'
            }`}
          >
            EN
          </button>
          <button
            onClick={() => handleLanguageChange('hi')}
            className={`px-1.5 py-0.5 rounded text-xs transition ${
              i18n.language === 'hi' ? 'bg-amber-950 text-white font-bold' : 'hover:bg-amber-600/30'
            }`}
          >
            हिन्दी
          </button>
          <button
            onClick={() => handleLanguageChange('ml')}
            className={`px-1.5 py-0.5 rounded text-xs transition ${
              i18n.language === 'ml' ? 'bg-amber-950 text-white font-bold' : 'hover:bg-amber-600/30'
            }`}
          >
            മലയാളം
          </button>
        </div>

        {/* Demo Reset Button */}
        <button
          onClick={handleReset}
          title={t('app.resetDemo')}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/10 hover:bg-amber-950/20 text-amber-950 transition active:scale-95"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t('app.resetDemo')}</span>
        </button>
      </div>
    </div>
  );
};
