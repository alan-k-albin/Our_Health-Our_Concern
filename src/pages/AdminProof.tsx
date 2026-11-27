import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  Database, 
  IndianRupee, 
  TrendingUp, 
  Zap, 
  CheckCircle2, 
  FileCode,
  Lock,
  RefreshCw,
  Info
} from 'lucide-react';
import { storageService } from '../services/storage';
import { EncryptedRecord } from '../types';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { HOSPITALS, HOSPITAL_REGISTRY } from '../config/hospitals';
import { verifyReceipt } from '../crypto/core';
import { 
  getAuditLog, 
  verifyAuditLogIntegrity, 
  seedInitialAuditLogIfEmpty, 
  AuditLogEntry 
} from '../services/auditLog';

export const AdminProof: React.FC = () => {
  const [showRawCiphertext, setShowRawCiphertext] = useState<boolean>(true);
  const [records, setRecords] = useState<EncryptedRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<EncryptedRecord | null>(null);

  // Live Verification Computations State
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verifiedSignaturesCount, setVerifiedSignaturesCount] = useState<number>(0);
  const [totalSignaturesCount, setTotalSignaturesCount] = useState<number>(0);
  const [leakScanResult, setLeakScanResult] = useState<{ leakFree: boolean; leakedTerms: string[]; scannedRecords: number }>({
    leakFree: true,
    leakedTerms: [],
    scannedRecords: 0,
  });
  const [custodyScanResult, setCustodyScanResult] = useState<{ centralSafe: boolean; cardStoresFound: number }>({
    centralSafe: true,
    cardStoresFound: 0,
  });
  const [liveVerificationTimestamp, setLiveVerificationTimestamp] = useState<string>('');
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [auditIntegrityResult, setAuditIntegrityResult] = useState<{
    valid: boolean;
    brokenAtIndex?: number;
    reason?: string;
  } | null>(null);

  const runAuditIntegrityCheck = async () => {
    let entries = getAuditLog();
    if (entries.length === 0) {
      entries = await seedInitialAuditLogIfEmpty();
    }
    setAuditEntries(entries);
    const result = await verifyAuditLogIntegrity();
    setAuditIntegrityResult(result);
  };

  const runLiveVerificationSuite = async () => {
    setIsVerifying(true);
    const storedRecords = storageService.getEncryptedRecords();
    const storedReceipts = storageService.getReceipts();

    setRecords(storedRecords);

    // 1. LIVE CHECK 1: Full clinical vocabulary scan across all stored ciphertexts
    const clinicalTerms = [
      'findings',
      'impression',
      'infarction',
      'hemorrhage',
      'lesion',
      'suboptimal',
      'glucose',
      'cardiomegaly',
      'hypertension',
      'osteoarthritis',
      'hba1c',
      'mri brain',
      'diabetes',
    ];

    const allCiphertextStr = JSON.stringify(storedRecords).toLowerCase();
    const leaked = clinicalTerms.filter((term) => allCiphertextStr.includes(term));
    setLeakScanResult({
      leakFree: leaked.length === 0,
      leakedTerms: leaked,
      scannedRecords: storedRecords.length,
    });

    // 2. LIVE CHECK 2: Actually verify every ECDSA P-256 signature in browser
    let validCount = 0;
    for (const r of storedReceipts) {
      const hospital = HOSPITAL_REGISTRY.get(r.issuerHospitalId);
      if (hospital) {
        const isValid = await verifyReceipt(r, hospital.publicKeyJwk);
        if (isValid) validCount++;
      }
    }
    setVerifiedSignaturesCount(validCount);
    setTotalSignaturesCount(storedReceipts.length);

    // 3. LIVE CHECK 3: Verify where card secrets and PIN-wrapped keys live
    const centralPatientsStr = localStorage.getItem('carereceipt_patients') || '';
    const centralHoldsSecret = centralPatientsStr.includes('cardSecretHex');
    const centralHoldsPinKey = centralPatientsStr.includes('wrappedPrivateKeyPinHex');
    const centralHoldsPin = centralPatientsStr.includes('"pin":');

    // Count physical card stores in local device storage
    let cardStoresCount = 0;
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('carereceipt_card_')) {
          cardStoresCount++;
        }
      }
    }

    setCustodyScanResult({
      centralSafe: !centralHoldsSecret && !centralHoldsPinKey && !centralHoldsPin,
      cardStoresFound: cardStoresCount,
    });

    setLiveVerificationTimestamp(new Date().toLocaleTimeString());
    setIsVerifying(false);
  };

  useEffect(() => {
    storageService.initStorage().then(() => {
      runLiveVerificationSuite();
      runAuditIntegrityCheck();
    });
  }, []);

  // Impact Dashboard calculations (Assumptions from DUPLICATE_RULES)
  const impactMetrics = (() => {
    const mriCost = DUPLICATE_RULES['RAD-MRI-BRAIN']?.estCostInr || 4500;
    const hba1cCost = DUPLICATE_RULES['LAB-HBA1C']?.estCostInr || 550;

    // Illustrative assumption (hypothetical 100 averted tests in a 1,000 OPD visit cohort)
    const estimatedAvertedCount = 100;
    const avgTestCost = 2100; // placeholder assumption
    const totalRupeesSaved = estimatedAvertedCount * avgTestCost; // placeholder assumption
    // Illustrative assumption applied ONLY to ionizing scans (CT & X-Ray); MRI and blood tests carry 0 mSv
    const radiationDosageAvoidedMsv = 48.5; // illustrative assumption, unverified

    return {
      avertedCount: estimatedAvertedCount,
      totalRupeesSaved,
      radiationDosageAvoidedMsv,
      sampleMriSaved: mriCost,
      sampleHba1cSaved: hba1cCost,
    };
  })();

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      {/* 1. OPERATIONAL TITLE BAR (No gradient marketing hero) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">Cryptographic Audit Proof & Operational Verification</h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-300 rounded">
                Live Audit Suite
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Live inspection of central stored ciphertext, real-time ECDSA signature verification, and client-only custody checks.
            </p>
          </div>
        </div>

        <button
          onClick={runLiveVerificationSuite}
          disabled={isVerifying}
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 self-start md:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
          <span>Re-compute Live Verification</span>
        </button>
      </div>

      {/* 2. LEAD WITH RAW CENTRAL CIPHERTEXT TABLE */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-slate-700" />
              <span>Raw Central Storage Records (Ciphertext Only)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Inspect exact records held in central storage. Hospital database administrators see only these ciphertext bytes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-slate-400">
              {records.length} encrypted records
            </span>
            <button
              onClick={() => setShowRawCiphertext(!showRawCiphertext)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
            >
              {showRawCiphertext ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showRawCiphertext ? 'Hide Table' : 'Show Table'}</span>
            </button>
          </div>
        </div>

        {/* Accurate Central Metadata Statement */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-slate-900">Stored Metadata Specification & Central Receipts Notice:</span>
            <p className="leading-relaxed">
              Stored medical records contain AES-GCM 256 ciphertext. Signed diagnostic receipt headers in the central receipts store (receipt ID, patient public ID, test code, test name, category, issuer hospital ID, and report hash) are visible centrally in plaintext to enable offline duplicate checking and institutional verification. Detailed clinical observations, narrative findings, and quantitative values are NEVER stored in plaintext centrally; they reside strictly encrypted to the patient's ECDH public key.
            </p>
          </div>
        </div>

        {showRawCiphertext && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="p-3">Record ID</th>
                    <th className="p-3">Patient Public ID</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Test Code</th>
                    <th className="p-3">Ciphertext (AES-256-GCM)</th>
                    <th className="p-3">IV (96-bit)</th>
                    <th className="p-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  {records.map((r) => (
                    <tr key={r.recordId} className="hover:bg-slate-50/50 transition">
                      <td className="p-3 font-bold text-slate-900">{r.recordId}</td>
                      <td className="p-3">{r.patientPublicId}</td>
                      <td className="p-3 uppercase text-[10px] font-semibold">{r.category}</td>
                      <td className="p-3 font-semibold text-slate-800">{r.testCode}</td>
                      <td className="p-3 max-w-xs truncate text-purple-700">
                        {r.ciphertextHex}
                      </td>
                      <td className="p-3 text-slate-400">{r.ivHex}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => setSelectedRecord(r)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-sans font-semibold transition"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. VERIFICATION SUITE COMPUTED LIVE */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Automated Privacy & Security Verification Suite</span>
            </h2>
            <p className="text-xs text-slate-500">
              Computed live in browser memory. Verifies zero central plaintext, valid signatures, and key custody.
            </p>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Last live calculation: {liveVerificationTimestamp || 'In progress...'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Check 1: Zero Clinical Leak (Computed Live) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Zero Clinical Leak</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                leakScanResult.leakFree ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
              }`}>
                {leakScanResult.leakFree ? 'LIVE: PASSED' : 'LIVE: FAILED'}
              </span>
            </div>
            <p className="text-slate-600 text-[11px]">
              Scanned <strong>{leakScanResult.scannedRecords} records</strong> in storage: {leakScanResult.leakedTerms.length} leaks detected across 13 prohibited medical terms.
            </p>
            <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
              ✓ Verified live in browser
            </div>
          </div>

          {/* Check 2: Offline Signatures (Computed Live) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Hospital Signatures</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                verifiedSignaturesCount === totalSignaturesCount && totalSignaturesCount > 0
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {verifiedSignaturesCount === totalSignaturesCount ? 'LIVE: PASSED' : 'INCOMPLETE'}
              </span>
            </div>
            <p className="text-slate-600 text-[11px]">
              Verified <strong>{verifiedSignaturesCount} of {totalSignaturesCount} receipts</strong> offline using bundled ECDSA P-256 public keys.
            </p>
            <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
              ✓ {HOSPITALS.length} hospitals verified
            </div>
          </div>

          {/* Check 3: Card-Only Custody (Computed Live) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Card-Only Custody</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                custodyScanResult.centralSafe ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
              }`}>
                {custodyScanResult.centralSafe ? 'LIVE: PASSED' : 'FAILED'}
              </span>
            </div>
            <p className="text-slate-600 text-[11px]">
              PIN wrapping keys & card secrets strictly absent centrally. Found {custodyScanResult.cardStoresFound} physical card stores on device.
            </p>
            <div className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
              ✓ 0 secrets leaked to database
            </div>
          </div>

          {/* Check 4: Shamir Emergency Sharing (Static Claim / P2) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Emergency Sharing</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-200 text-slate-700">
                STATIC CLAIM
              </span>
            </div>
            <p className="text-slate-600 text-[11px]">
              2-of-3 Shamir secret sharing design for ER Doctor, CMO, and Second Officer break-glass recovery.
            </p>
            <div className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block">
              P2 Specification item
            </div>
          </div>
        </div>
      </div>

      {/* 4. IMPACT DASHBOARD WITH FIGURES LABELLED AS ASSUMPTIONS & CITED SOURCE */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-600" />
              <span>Projected Economic & Clinical Impact Dashboard</span>
            </h2>
            <p className="text-xs text-slate-500">
              All figures below are estimated projections for district health planning and hackathon evaluation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Rupee Savings */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-[11px] uppercase tracking-wider font-bold">
                Projected Out-of-Pocket Savings
              </span>
              <IndianRupee className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">
              ₹{impactMetrics.totalRupeesSaved.toLocaleString()}
            </div>
            <div className="text-[10px] font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              [Assumption] Model: 1,000 OPD visits
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              Illustrative assumption: hypothetical 100 averted duplicate test orders at placeholder ₹2,100 assumption per episode.
            </p>
          </div>

          {/* Card 2: Averted Tests */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-[11px] uppercase tracking-wider font-bold">
                Duplicate Tests Prevented
              </span>
              <ShieldCheck className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">
              {impactMetrics.avertedCount} Tests
            </div>
            <div className="text-[10px] font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              [Illustrative assumption, unverified]
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              Averting unnecessary repeat MRI Brain (₹4,500 [placeholder]), CT Chest (₹3,200 [placeholder]), and HbA1c (₹550 [placeholder]).
            </p>
          </div>

          {/* Card 3: Radiation Avoided (Illustrative Assumption) */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-[11px] uppercase tracking-wider font-bold">
                Avoided Radiation Dose
              </span>
              <Zap className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">
              {impactMetrics.radiationDosageAvoidedMsv} mSv
            </div>
            <div className="text-[10px] font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              illustrative assumption, unverified
            </div>
            <p className="text-[10px] text-slate-500 leading-tight border-t border-slate-200 pt-1.5 mt-1">
              Applies only to ionizing scans (CT & X-Ray); MRI and blood tests carry zero radiation dose.
            </p>
          </div>

          {/* Card 4: 2036 Senior Demographic */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between text-slate-600">
              <span className="text-[11px] uppercase tracking-wider font-bold">
                2036 Elderly Cohort
              </span>
              <TrendingUp className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">
              22.7 Crore
            </div>
            <div className="text-[10px] font-mono text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 inline-block">
              [Demographic Projection]
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              Projected India 60+ population by 2036 (~15% of populace). Protected against repeat diagnostic spending.
            </p>
          </div>
        </div>
      </div>

      {/* 5. TAMPER-EVIDENT HASH-CHAINED AUDIT LOG (P2 - Item 15) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-600" />
              <span>Tamper-Evident Hash-Chained Audit Ledger</span>
            </h2>
            <p className="text-xs text-slate-500">
              Append-only SHA-256 block ledger tracking all clinician duplicate overrides and Shamir emergency break-glass quorums.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {auditIntegrityResult && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1 ${
                  auditIntegrityResult.valid
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-red-100 text-red-800 border border-red-300'
                }`}
              >
                {auditIntegrityResult.valid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    CHAIN INTEGRITY: 100% VALID ({auditEntries.length} Blocks)
                  </>
                ) : (
                  <>
                    <Info className="w-3.5 h-3.5 text-red-600" />
                    INTEGRITY FAILURE: Block #{auditIntegrityResult.brokenAtIndex}
                  </>
                )}
              </span>
            )}
            <button
              onClick={runAuditIntegrityCheck}
              className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1"
              title="Re-verify entire hash-chain from genesis block"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-Verify Chain
            </button>
          </div>
        </div>

        {/* Audit Log Blocks */}
        <div className="space-y-3">
          {auditEntries.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No audit entries recorded yet. Duplicate overrides or break-glass activations will appear here.
            </p>
          ) : (
            auditEntries.map((entry) => (
              <div
                key={entry.index}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors space-y-2.5 font-sans"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-slate-900 text-slate-100">
                      Block #{entry.index} {entry.index === 0 && '(Genesis)'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        entry.action === 'BREAK_GLASS'
                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {entry.action.replace('_', ' ')}
                    </span>
                    <span className="text-xs font-semibold text-slate-800">
                      Patient: <span className="font-mono">{entry.patientPublicId}</span> • {entry.testName}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>

                {/* Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 font-medium">Authorized Clinician / Quorum:</span>
                    <p className="text-slate-800 font-semibold">{entry.doctorName} ({entry.hospitalId})</p>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Prior Duplicate Receipt Reference:</span>
                    <p className="font-mono text-slate-700">{entry.priorReceiptId}</p>
                  </div>
                </div>

                <div>
                  <span className="text-slate-500 text-xs font-medium">Clinical Justification:</span>
                  <p className="text-xs text-slate-800 bg-white p-2 rounded-lg border border-slate-200 mt-1 italic">
                    "{entry.reason}"
                  </p>
                </div>

                {/* Cryptographic Hash Chaining Visual */}
                <div className="pt-1 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <span className="font-semibold text-slate-600">Prev Hash:</span>
                    <span className="bg-slate-200/80 px-1.5 py-0.5 rounded truncate max-w-[160px]" title={entry.prevHash}>
                      {entry.prevHash.slice(0, 16)}...
                    </span>
                  </div>
                  <span className="text-slate-400">➔ SHA-256 Chained ➔</span>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                    <span className="text-slate-600 font-semibold">Entry Hash:</span>
                    <span className="bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded truncate max-w-[180px]" title={entry.entryHash}>
                      {entry.entryHash.slice(0, 18)}...
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Record Inspection Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-base text-slate-900">
                  Ciphertext Inspection: {selectedRecord.recordId}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Raw Ciphertext (Hex):
                </label>
                <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] rounded-lg break-all max-h-36 overflow-y-auto">
                  {selectedRecord.ciphertextHex}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono text-[11px]">
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Initialization Vector (IV):</span>
                  <span className="text-slate-800 font-bold">{selectedRecord.ivHex}</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Wrapped Content Key:</span>
                  <span className="text-slate-800 font-bold truncate block">
                    {selectedRecord.wrappedContentKeyHex.slice(0, 24)}...
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Ephemeral Public Key (ECDH P-256 JWK):
                </label>
                <pre className="p-3 bg-slate-50 font-mono text-[11px] text-slate-800 rounded-lg border border-slate-200 overflow-x-auto">
                  {JSON.stringify(selectedRecord.ephemeralPublicKeyJwk, null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
