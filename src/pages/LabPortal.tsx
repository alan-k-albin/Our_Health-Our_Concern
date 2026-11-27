import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  FlaskConical, 
  KeyRound, 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  User, 
  ArrowRight,
  Database,
  RefreshCw,
  Building2
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { storageService } from '../services/storage';
import { HOSPITALS, HOSPITAL_REGISTRY } from '../config/hospitals';
import { DEMO_ONLY_HOSPITAL_PRIVATE_KEYS } from '../config/DEMO_ONLY_hospital_keys';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { issueDiagnosticReceiptAndRecord } from '../crypto/core';
import { Patient, QueueItem, TestReceipt, EncryptedRecord } from '../types';

interface LabResultPreset {
  testCode: string;
  testName: string;
  category: 'lab';
  values: Record<string, string | number>;
  findings: string;
  impression: string;
}

const LAB_PRESETS: Record<string, LabResultPreset> = {
  'LAB-HBA1C': {
    testCode: 'LAB-HBA1C',
    testName: 'Glycated Hemoglobin (HbA1c)',
    category: 'lab',
    values: {
      'HbA1c (%)': '7.2',
      'Estimated Avg Glucose (mg/dL)': '160',
      'Reference Range': '<5.7% Normal, 5.7-6.4% Prediabetes, >=6.5% Diabetes',
    },
    findings: 'Automated HPLC assay: HbA1c 7.2%. Fasting venous plasma glucose equivalent ~160 mg/dL.',
    impression: 'Glycated hemoglobin reflects suboptimal glycemic control over preceding 8-12 weeks. Compatible with established Type 2 Diabetes Mellitus.',
  },
  'LAB-LIPID-PROFILE': {
    testCode: 'LAB-LIPID-PROFILE',
    testName: 'Fasting Lipid Profile',
    category: 'lab',
    values: {
      'Total Cholesterol (mg/dL)': '218',
      'Triglycerides (mg/dL)': '185',
      'HDL Cholesterol (mg/dL)': '42',
      'LDL Cholesterol (mg/dL)': '139',
      'VLDL Cholesterol (mg/dL)': '37',
    },
    findings: 'Enzymatic photometric determination: Total cholesterol 218 mg/dL, Triglycerides 185 mg/dL, HDL 42 mg/dL, LDL 139 mg/dL.',
    impression: 'Mixed dyslipidemia with moderate hypertriglyceridemia and elevated LDL cholesterol.',
  },
  'LAB-KFT-CREATININE': {
    testCode: 'LAB-KFT-CREATININE',
    testName: 'Renal Function Test / Serum Creatinine',
    category: 'lab',
    values: {
      'Serum Creatinine (mg/dL)': '1.05',
      'Blood Urea Nitrogen (mg/dL)': '16',
      'eGFR (mL/min/1.73m²)': '82',
    },
    findings: 'Modified Jaffe reaction: Serum creatinine 1.05 mg/dL. Calculated CKD-EPI eGFR 82 mL/min/1.73m².',
    impression: 'Preserved renal excretory function. Normal baseline creatinine.',
  },
  'LAB-CBC': {
    testCode: 'LAB-CBC',
    testName: 'Complete Blood Count (CBC/Hemogram)',
    category: 'lab',
    values: {
      'Hemoglobin (g/dL)': '13.4',
      'Total Leukocyte Count (/µL)': '7200',
      'Platelet Count (lakh/µL)': '2.45',
      'Packed Cell Volume (%)': '41.2',
    },
    findings: 'Automated 5-part differential: Hb 13.4 g/dL, TLC 7,200/µL with normal differential (N62, L30, E4, M4, B0). Platelets adequate on smear.',
    impression: 'Normocytic normochromic red cell indices. Normal total leukocyte and platelet counts.',
  },
  'LAB-THYROID-TSH': {
    testCode: 'LAB-THYROID-TSH',
    testName: 'Thyroid Stimulating Hormone (TSH)',
    category: 'lab',
    values: {
      'Serum TSH (µIU/mL)': '2.84',
      'Reference Range': '0.35 - 4.94 µIU/mL',
    },
    findings: 'Chemiluminescent microparticle immunoassay: Serum TSH 2.84 µIU/mL.',
    impression: 'Euthyroid state. Normal pituitary-thyroid baseline.',
  },
};

export const LabPortal: React.FC = () => {
  const { t } = useTranslation();
  // Storage data
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('LAB-APEX-03');

  // Active form selection
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedQueueItemId, setSelectedQueueItemId] = useState<string | null>(null);
  const [selectedTestCode, setSelectedTestCode] = useState<string>('LAB-HBA1C');
  const [technicianName, setTechnicianName] = useState<string>('Dr. S. Nambiar (Lab Director)');

  // Form values
  const [customValues, setCustomValues] = useState<Record<string, string | number>>(
    LAB_PRESETS['LAB-HBA1C'].values
  );
  const [findings, setFindings] = useState<string>(LAB_PRESETS['LAB-HBA1C'].findings);
  const [impression, setImpression] = useState<string>(LAB_PRESETS['LAB-HBA1C'].impression);

  // Status & confirmation
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [issuedReceipt, setIssuedReceipt] = useState<TestReceipt | null>(null);
  const [issuedRecord, setIssuedRecord] = useState<EncryptedRecord | null>(null);
  const [recentIssuedList, setRecentIssuedList] = useState<TestReceipt[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setPatients(storageService.getPatients());
    setQueue(storageService.getQueue('Lab'));
    setRecentIssuedList(
      storageService.getReceipts().filter((r) => r.category === 'lab').slice(0, 5)
    );

    const unsubQueue = storageService.subscribeToQueue((items) => {
      const labItems = items.filter((q) => q.department === 'Lab' && q.status === 'waiting');
      setQueue(labItems);
    });

    const unsubReceipts = storageService.subscribeToReceipts((receipts) => {
      setRecentIssuedList(receipts.filter((r) => r.category === 'lab').slice(0, 5));
    });

    return () => {
      unsubQueue();
      unsubReceipts();
    };
  }, []);

  // Update form when test selection changes
  const handleTestChange = (code: string) => {
    setSelectedTestCode(code);
    const preset = LAB_PRESETS[code];
    if (preset) {
      setCustomValues({ ...preset.values });
      setFindings(preset.findings);
      setImpression(preset.impression);
    }
  };

  // Pick order from queue
  const handlePickQueueItem = (item: QueueItem) => {
    setSelectedQueueItemId(item.id);
    setSelectedPatientId(item.patientPublicId);
    setErrorMsg(null);
    setIssuedReceipt(null);
  };

  // Sign & Issue Receipt
  const handleIssueReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) {
      setErrorMsg('Please select a patient before issuing results.');
      return;
    }

    const patient = storageService.getPatient(selectedPatientId);
    if (!patient) {
      setErrorMsg(`Patient ${selectedPatientId} not found.`);
      return;
    }

    const hospital = HOSPITAL_REGISTRY.get(selectedHospitalId);
    const privateKeyJwk = DEMO_ONLY_HOSPITAL_PRIVATE_KEYS[selectedHospitalId];

    if (!hospital || !privateKeyJwk) {
      setErrorMsg(`Signing keys for ${selectedHospitalId} are unavailable.`);
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const rule = DUPLICATE_RULES[selectedTestCode];
      const testName = rule ? rule.testName : selectedTestCode;

      // 1. Core Cryptographic Issuance: Hash + ECDSA Sign + Ephemeral ECDH Encrypt
      const { receipt, record } = await issueDiagnosticReceiptAndRecord({
        patient,
        issuerHospital: hospital,
        hospitalPrivateKeyJwk: privateKeyJwk,
        testCode: selectedTestCode,
        testName,
        category: 'lab',
        findings,
        impression,
        prescribingDoctor: technicianName,
        values: customValues,
      });

      // 2. Persist to storage (Zero central plaintext)
      storageService.addReceipt(receipt);
      storageService.addEncryptedRecord(record);

      // 3. Mark queue ticket complete if linked
      if (selectedQueueItemId) {
        storageService.updateQueueStatus(selectedQueueItemId, 'completed');
        setSelectedQueueItemId(null);
      }

      setIssuedReceipt(receipt);
      setIssuedRecord(record);
    } catch (err: any) {
      console.error('Receipt issuance failed:', err);
      setErrorMsg(err.message || 'Failed to sign and encrypt lab receipt.');
    } finally {
      setIsProcessing(false);
    }
  };

  const activePatientObj = patients.find((p) => p.id === selectedPatientId);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Operational Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-bold">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{t('lab.title')}</h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                Operational Terminal
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t('lab.subtitle')}
            </p>
          </div>
        </div>

        {/* DEMO KEYS Notice */}
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-2 rounded-lg text-xs">
          <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
          <div>
            <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded mr-1.5">
              DEMO KEYS
            </span>
            <span>Signing with client-bundled prototype ECDSA P-256 keys.</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Queue & Patient Selection (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Station Context */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Issuing Facility</span>
            </div>
            <select
              value={selectedHospitalId}
              onChange={(e) => setSelectedHospitalId(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {HOSPITALS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.shortName} ({h.type.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          {/* Pending Specimen Queue */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Pending Lab Orders ({queue.length})</span>
              </div>
              <button 
                onClick={() => setQueue(storageService.getQueue('Lab').filter((q) => q.status === 'waiting'))}
                className="text-[11px] text-slate-400 hover:text-slate-600 flex items-center gap-1"
                title="Refresh queue"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            {/* Step 4: Visible order text prototype notice */}
            <div className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200 flex items-center gap-1.5 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700" />
              <span>Demo: order text is not encrypted in this prototype</span>
            </div>

            {queue.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                No orders waiting in Lab queue. Select patient below for walk-in or demo test.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {queue.map((item) => {
                  const p = patients.find((pt) => pt.id === item.patientPublicId);
                  const isSelected = selectedQueueItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handlePickQueueItem(item)}
                      className={`w-full text-left p-2.5 rounded-lg border transition text-xs flex items-center justify-between ${
                        isSelected 
                          ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-400' 
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-2">
                          <span>{item.tokenNumber}</span>
                          {item.priorityFlag && (
                            <span className="text-[10px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-semibold">
                              Priority
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Patient: {p ? p.name : item.patientPublicId}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded">
                        Pick Order
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direct Patient Picker */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>Direct Patient Selection</span>
            </div>
            <select
              value={selectedPatientId}
              onChange={(e) => {
                setSelectedPatientId(e.target.value);
                setSelectedQueueItemId(null);
                setIssuedReceipt(null);
                setErrorMsg(null);
              }}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- Choose Patient --</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id}) • {p.age}y/{p.gender[0].toUpperCase()}
                </option>
              ))}
            </select>

            {activePatientObj && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">{activePatientObj.name}</span>
                  <span className="text-[11px] font-mono text-slate-500">{activePatientObj.id}</span>
                </div>
                <div className="flex flex-wrap gap-1 text-[10px]">
                  <span className="px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded font-medium">
                    Blood: {activePatientObj.bloodGroup}
                  </span>
                  {activePatientObj.drugAllergies.length > 0 ? (
                    <span className="px-1.5 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded font-medium">
                      Allergy: {activePatientObj.drugAllergies.join(', ')}
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">No known allergies</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Station Activity: Recently Signed */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              <span>Recently Issued Lab Receipts</span>
            </div>
            {recentIssuedList.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No receipts issued yet this session.</p>
            ) : (
              <div className="space-y-1.5">
                {recentIssuedList.map((r) => (
                  <div key={r.receiptId} className="p-2 border border-slate-100 bg-slate-50 rounded text-[11px] space-y-0.5">
                    <div className="flex justify-between font-medium text-slate-700">
                      <span>{r.testName}</span>
                      <span className="text-[10px] text-emerald-600 font-mono">SIGNED</span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                      <span>{r.patientPublicId}</span>
                      <span>{new Date(r.performedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Result Entry & Signing Form (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleIssueReceipt} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h2 className="text-base font-bold text-slate-900">Structured Result Entry</h2>
                <p className="text-xs text-slate-500">
                  Values are encrypted locally to patient's ECDH key. Central database never receives plaintext findings.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-1 rounded">
                ECDSA P-256 / AES-GCM
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Test Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Diagnostic Test Code
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.keys(LAB_PRESETS).map((code) => {
                  const preset = LAB_PRESETS[code];
                  const isSelected = selectedTestCode === code;
                  return (
                    <button
                      type="button"
                      key={code}
                      onClick={() => handleTestChange(code)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-500'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="font-mono text-[10px] text-slate-500">{code}</div>
                      <div className="truncate">{preset.testName}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Structured Numerical Values */}
            <div className="space-y-2 bg-slate-50/70 border border-slate-200 rounded-lg p-4">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>Quantitative Assay Values</span>
                <span className="text-[10px] text-slate-400 font-normal">Stored in encrypted payload values</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(customValues).map(([key, val]) => (
                  <div key={key} className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">{key}</label>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setCustomValues((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                      className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Findings & Clinical Impression */}
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Detailed Laboratory Findings
                </label>
                <textarea
                  rows={2}
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="Clinical observation, analyzer flags, reference standards..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Diagnostic Impression / Summary
                </label>
                <textarea
                  rows={2}
                  value={impression}
                  onChange={(e) => setImpression(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  placeholder="Primary clinical interpretation..."
                />
              </div>
            </div>

            {/* Signatory */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Reporting Pathologist / Analyst</label>
                <input
                  type="text"
                  value={technicianName}
                  onChange={(e) => setTechnicianName(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-2 bg-white text-slate-800"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isProcessing || !selectedPatientId}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 px-4 rounded-lg shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Encrypting & Signing...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Encrypt & Issue Hospital Receipt</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Success Cryptographic Trace Display */}
          {issuedReceipt && issuedRecord && (
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5 text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold">Lab Receipt Cryptographically Signed & Issued</h3>
                    <p className="text-xs text-emerald-800">
                      Issued into patient <span className="font-mono font-semibold">{issuedReceipt.patientPublicId}</span>'s card wallet.
                    </p>
                  </div>
                </div>
                <Link
                  to="/doctor"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 rounded-lg shadow-sm transition"
                >
                  <span>Verify in Doctor Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Cryptographic Inspector details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white/90 border border-emerald-200 rounded-lg p-3.5">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Receipt ID & Signature
                  </span>
                  <div className="font-mono text-[11px] text-slate-800 font-semibold">{issuedReceipt.receiptId}</div>
                  <div className="text-[10px] font-mono text-emerald-700 truncate" title={issuedReceipt.signatureHex}>
                    ECDSA: {issuedReceipt.signatureHex.slice(0, 32)}...
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Report Hash (Canonical SHA-256)
                  </span>
                  <div className="font-mono text-[10px] text-slate-700 truncate" title={issuedReceipt.reportHash}>
                    {issuedReceipt.reportHash}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Issuer: {issuedReceipt.issuerHospitalName}
                  </div>
                </div>

                <div className="col-span-1 md:col-span-2 space-y-1 pt-1 border-t border-slate-100">
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>Encrypted Record Stored Centrally (Zero Plaintext)</span>
                    </span>
                    <span className="font-mono text-emerald-700">{issuedRecord.recordId}</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 bg-slate-50 p-2 rounded border border-slate-200 truncate">
                    Ciphertext: {issuedRecord.ciphertextHex.slice(0, 64)}...
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
