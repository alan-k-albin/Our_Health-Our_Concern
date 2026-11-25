import React from 'react';
import { useTranslation } from 'react-i18next';
import { LockKeyhole, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AdminProof: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center">
              <LockKeyhole className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t('nav.adminProof')}</h1>
              <p className="text-sm text-slate-500">Zero-knowledge proof, raw ciphertext auditor & impact dashboard</p>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-sky-600 hover:underline flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
        </div>

        <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
          <p className="font-semibold text-slate-700">Privacy Proof & Raw Ciphertext Auditor</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Toggle showing raw Firestore ciphertext proving zero plaintext leaks, hash-chained audit log viewer, and duplicate tests avoided ₹ savings calculator. (Scaffold ready for Phase 1).
          </p>
        </div>
      </div>
    </div>
  );
};
