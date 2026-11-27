import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Scan, 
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
  Building2,
  Eye
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { storageService } from '../services/storage';
import { HOSPITALS, HOSPITAL_REGISTRY } from '../config/hospitals';
import { DEMO_ONLY_HOSPITAL_PRIVATE_KEYS } from '../config/DEMO_ONLY_hospital_keys';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { issueDiagnosticReceiptAndRecord } from '../crypto/core';
import { Patient, QueueItem, TestReceipt, EncryptedRecord } from '../types';

interface RadiologyPreset {
  testCode: string;
  testName: string;
  category: 'radiology';
  modality: 'MRI' | 'CT' | 'X-Ray' | 'USG';
  protocol: string;
  findings: string;
  impression: string;
}

const RADIOLOGY_PRESETS: Record<string, RadiologyPreset> = {
  'RAD-MRI-BRAIN': {
    testCode: 'RAD-MRI-BRAIN',
    testName: 'MRI Brain (Plain / Contrast)',
    category: 'radiology',
    modality: 'MRI',
    protocol: 'Axial T1, T2, FLAIR, DWI, ADC, and Sagittal T1 3.0T sequences',
    findings: 'Symmetrical cerebral hemispheres. Normal gray-white matter differentiation. No evidence of acute territorial infarction, acute intracranial hemorrhage, or mass effect. Ventricles and basal cisterns are within normal caliber for age.',
    impression: 'Normal Brain MRI study. Negative for acute stroke or intracranial lesion.',
  },
  'RAD-CT-CHEST': {
    testCode: 'RAD-CT-CHEST',
    testName: 'HRCT Chest',
    category: 'radiology',
    modality: 'CT',
    protocol: 'High-resolution volumetric chest scan (1.0mm slice thickness, inspiratory phase)',
    findings: 'Lung parenchyma demonstrates normal attenuation without focal consolidation, architectural distortion, or active ground-glass opacities. Tracheobronchial tree is patent. No pleural effusion or mediastinal lymphadenopathy.',
    impression: 'Clear HRCT Chest study. No active infectious, fibrotic, or neoplastic pulmonary findings.',
  },
  'RAD-XRAY-CHEST': {
    testCode: 'RAD-XRAY-CHEST',
    testName: 'Chest X-Ray PA View',
    category: 'radiology',
    modality: 'X-Ray',
    protocol: 'Erect standard posteroanterior projection (110 kVp)',
    findings: 'Cardiac silhouette is within normal limits. Both costophrenic and cardiophrenic angles are well visualized and clear. Lung parenchyma is normally aerated without focal infiltrates. Bony thorax intact.',
    impression: 'Unremarkable baseline chest radiograph.',
  },
  'RAD-USG-ABDOMEN': {
    testCode: 'RAD-USG-ABDOMEN',
    testName: 'Ultrasound Whole Abdomen & Pelvis',
    category: 'radiology',
    modality: 'USG',
    protocol: 'High-resolution curvilinear 3.5MHz transducer grayscale evaluation',
    findings: 'Liver demonstrates normal size, smooth contour, and homogeneous echotexture. Gallbladder is well distended with thin walls and no calculi. Bilateral kidneys are normal in size with intact corticomedullary differentiation.',
    impression: 'Normal sonographic examination of the whole abdomen and pelvis.',
  },
};

export const RadiologyPortal: React.FC = () => {
  const { t } = useTranslation();
  // Storage state
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('LAB-APEX-03');

  // Form selections
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedQueueItemId, setSelectedQueueItemId] = useState<string | null>(null);
  const [selectedTestCode, setSelectedTestCode] = useState<string>('RAD-MRI-BRAIN');
  const [radiologistName, setRadiologistName] = useState<string>('Dr. Maya Raman (Consultant Radiologist)');

  // Clinical content
  const [protocol, setProtocol] = useState<string>(RADIOLOGY_PRESETS['RAD-MRI-BRAIN'].protocol);
  const [findings, setFindings] = useState<string>(RADIOLOGY_PRESETS['RAD-MRI-BRAIN'].findings);
  const [impression, setImpression] = useState<string>(RADIOLOGY_PRESETS['RAD-MRI-BRAIN'].impression);

  // DICOM Viewer simulation state
  const [contrastWindow, setContrastWindow] = useState<number>(50);
  const [isInverted, setIsInverted] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Status & output
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [issuedReceipt, setIssuedReceipt] = useState<TestReceipt | null>(null);
  const [issuedRecord, setIssuedRecord] = useState<EncryptedRecord | null>(null);
  const [recentIssuedList, setRecentIssuedList] = useState<TestReceipt[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setPatients(storageService.getPatients());
    setRecentIssuedList(
      storageService.getReceipts().filter((r) => r.category === 'radiology').slice(0, 5)
    );

    const filterRadQueue = (items: QueueItem[]) => {
      return items.filter(
        (q) => (q.department === 'X-Ray' || q.department === 'CT' || q.department === 'MRI') && q.status === 'waiting'
      );
    };

    setQueue(filterRadQueue(storageService.getQueue()));

    const unsubQueue = storageService.subscribeToQueue((items) => {
      setQueue(filterRadQueue(items));
    });

    const unsubReceipts = storageService.subscribeToReceipts((receipts) => {
      setRecentIssuedList(receipts.filter((r) => r.category === 'radiology').slice(0, 5));
    });

    return () => {
      unsubQueue();
      unsubReceipts();
    };
  }, []);

  // Synthetic DICOM Slice Canvas Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // Background base
    ctx.fillStyle = isInverted ? '#f1f5f9' : '#090d16';
    ctx.fillRect(0, 0, w, h);

    // Simulated scan rings / anatomy
    const cx = w / 2;
    const cy = h / 2;
    const scale = (contrastWindow / 50);

    // Anatomical contour
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 75 * scale, 95 * scale, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = isInverted ? '#475569' : '#94a3b8';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Internal brain/tissue lobes
    ctx.beginPath();
    ctx.ellipse(cx - 30, cy - 10, 32 * scale, 48 * scale, -0.15, 0, 2 * Math.PI);
    ctx.ellipse(cx + 30, cy - 10, 32 * scale, 48 * scale, 0.15, 0, 2 * Math.PI);
    ctx.fillStyle = isInverted ? 'rgba(100, 116, 139, 0.35)' : 'rgba(148, 163, 184, 0.35)';
    ctx.fill();

    // Ventricular silhouette
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy, 8, 24, 0.1, 0, 2 * Math.PI);
    ctx.ellipse(cx + 8, cy, 8, 24, -0.1, 0, 2 * Math.PI);
    ctx.fillStyle = isInverted ? '#cbd5e1' : '#1e293b';
    ctx.fill();
    ctx.restore();

    // Watermark overlay
    ctx.font = '10px monospace';
    ctx.fillStyle = isInverted ? '#0f172a' : '#38bdf8';
    ctx.fillText(`SYNTHETIC DICOM SLICE 16/32`, 10, 18);
    ctx.fillText(`ID: ${selectedPatientId || 'UNASSIGNED'}`, 10, 32);
    ctx.fillText(`MODALITY: ${selectedTestCode}`, 10, 46);
    ctx.fillText(`WW/WL: ${contrastWindow * 20}/40`, w - 95, h - 12);
  }, [contrastWindow, isInverted, selectedPatientId, selectedTestCode]);

  const handleTestChange = (code: string) => {
    setSelectedTestCode(code);
    const preset = RADIOLOGY_PRESETS[code];
    if (preset) {
      setProtocol(preset.protocol);
      setFindings(preset.findings);
      setImpression(preset.impression);
    }
  };

  const handlePickQueueItem = (item: QueueItem) => {
    setSelectedQueueItemId(item.id);
    setSelectedPatientId(item.patientPublicId);
    setErrorMsg(null);
    setIssuedReceipt(null);

    // Map department to test code
    if (item.department === 'MRI') handleTestChange('RAD-MRI-BRAIN');
    else if (item.department === 'CT') handleTestChange('RAD-CT-CHEST');
    else if (item.department === 'X-Ray') handleTestChange('RAD-XRAY-CHEST');
  };

  const handleIssueReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) {
      setErrorMsg('Please select a patient before issuing imaging receipt.');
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

      const values: Record<string, string | number> = {
        'Protocol': protocol,
        'Contrast Setting': `${contrastWindow}%`,
        'Window Preset': isInverted ? 'Inverted High-Density' : 'Standard Soft Tissue',
      };

      // 1. Core Cryptographic Issuance: Hash + ECDSA Sign + Ephemeral ECDH Encrypt
      const { receipt, record } = await issueDiagnosticReceiptAndRecord({
        patient,
        issuerHospital: hospital,
        hospitalPrivateKeyJwk: privateKeyJwk,
        testCode: selectedTestCode,
        testName,
        category: 'radiology',
        findings,
        impression,
        prescribingDoctor: radiologistName,
        values,
      });

      // 2. Persist to storage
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
      console.error('Imaging receipt issuance failed:', err);
      setErrorMsg(err.message || 'Failed to sign and encrypt radiology receipt.');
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
          <div className="w-10 h-10 rounded-lg bg-cyan-700 text-white flex items-center justify-center font-bold">
            <Scan className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{t('radiology.title')}</h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase bg-cyan-50 text-cyan-800 border border-cyan-200 rounded">
                Operational Terminal
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {t('radiology.subtitle')}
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
        {/* LEFT COLUMN: Queue & Modality Context (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Facility Selection */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Imaging Facility</span>
            </div>
            <select
              value={selectedHospitalId}
              onChange={(e) => setSelectedHospitalId(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              {HOSPITALS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.shortName} ({h.type.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          {/* Pending Imaging Queue */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Pending Imaging Queue ({queue.length})</span>
              </div>
              <button
                onClick={() => {
                  const items = storageService.getQueue();
                  setQueue(
                    items.filter(
                      (q) => (q.department === 'X-Ray' || q.department === 'CT' || q.department === 'MRI') && q.status === 'waiting'
                    )
                  );
                }}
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
                No orders waiting in X-Ray, CT, or MRI queues. Select patient below for walk-in scan.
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
                          ? 'border-cyan-600 bg-cyan-50/70 ring-1 ring-cyan-500'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-slate-800 flex items-center gap-2">
                          <span>{item.tokenNumber}</span>
                          <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-semibold">
                            {item.department}
                          </span>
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
                      <span className="text-[10px] font-semibold text-cyan-800 bg-cyan-100 px-2 py-0.5 rounded">
                        Load Modality
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Patient Selector */}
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
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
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
                  <span className="px-1.5 py-0.5 bg-cyan-50 text-cyan-800 border border-cyan-200 rounded font-medium">
                    Mobility: {activePatientObj.accessibility.mobility}
                  </span>
                  {activePatientObj.drugAllergies.length > 0 && (
                    <span className="px-1.5 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded font-medium">
                      Allergy: {activePatientObj.drugAllergies.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Recent Imaging Receipts */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              <span>Recently Signed Scans</span>
            </div>
            {recentIssuedList.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No scans issued yet this session.</p>
            ) : (
              <div className="space-y-1.5">
                {recentIssuedList.map((r) => (
                  <div key={r.receiptId} className="p-2 border border-slate-100 bg-slate-50 rounded text-[11px] space-y-0.5">
                    <div className="flex justify-between font-medium text-slate-700">
                      <span>{r.testName}</span>
                      <span className="text-[10px] text-cyan-700 font-mono">SIGNED</span>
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

        {/* RIGHT COLUMN: Modality Form & Synthetic DICOM Preview (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={handleIssueReceipt} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h2 className="text-base font-bold text-slate-900">Radiological Impression & Modality Report</h2>
                <p className="text-xs text-slate-500">
                  Full scan observations encrypted to patient's public key; tamper-proof signed receipt issued to card store.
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

            {/* Modality Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Imaging Modality & Region
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.keys(RADIOLOGY_PRESETS).map((code) => {
                  const preset = RADIOLOGY_PRESETS[code];
                  const isSelected = selectedTestCode === code;
                  return (
                    <button
                      type="button"
                      key={code}
                      onClick={() => handleTestChange(code)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition ${
                        isSelected
                          ? 'border-cyan-600 bg-cyan-50 text-cyan-900 font-bold ring-1 ring-cyan-500'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="font-mono text-[10px] text-slate-500">{preset.modality}</div>
                      <div className="truncate font-semibold">{preset.testName}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Synthetic DICOM Slice Acquisition Preview */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-white space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-cyan-400 font-mono">
                  <Eye className="w-4 h-4" />
                  <span>Interactive DICOM Slice Reconstruction Preview</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsInverted((prev) => !prev)}
                    className="text-[11px] font-mono text-slate-400 hover:text-white px-2 py-0.5 rounded border border-slate-700 bg-slate-800"
                  >
                    {isInverted ? 'Inverted' : 'Standard'} Grayscale
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-7 flex justify-center">
                  <canvas
                    ref={canvasRef}
                    width={280}
                    height={200}
                    className="border border-slate-700 rounded-lg shadow-inner bg-black"
                  />
                </div>

                <div className="md:col-span-5 space-y-3 text-xs text-slate-300">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                      <span>Window Contrast Level</span>
                      <span>{contrastWindow}%</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="100"
                      value={contrastWindow}
                      onChange={(e) => setContrastWindow(Number(e.target.value))}
                      className="w-full accent-cyan-500 bg-slate-800"
                    />
                  </div>

                  <div className="p-2.5 bg-slate-800/80 rounded border border-slate-700 space-y-1 text-[11px]">
                    <div className="text-slate-400">Scan Metadata:</div>
                    <div className="font-mono text-cyan-300">{protocol}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Findings & Clinical Impression */}
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Radiological Findings & Morphometry
                </label>
                <textarea
                  rows={3}
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder="Systematic anatomical observations..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Diagnostic Impression / Conclusion
                </label>
                <textarea
                  rows={2}
                  value={impression}
                  onChange={(e) => setImpression(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder="Primary diagnostic impression..."
                />
              </div>
            </div>

            {/* Signatory & Action Button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600">Reporting Radiologist</label>
                <input
                  type="text"
                  value={radiologistName}
                  onChange={(e) => setRadiologistName(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-3 py-2 bg-white text-slate-800"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isProcessing || !selectedPatientId}
                  className="w-full bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs py-2.5 px-4 rounded-lg shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Encrypting & Signing Scan...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Encrypt Scan & Issue Hospital Receipt</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Success Cryptographic Trace Display */}
          {issuedReceipt && issuedRecord && (
            <div className="bg-cyan-50/70 border border-cyan-300 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5 text-cyan-950">
                  <CheckCircle2 className="w-5 h-5 text-cyan-700 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold">Radiology Scan Cryptographically Signed & Issued</h3>
                    <p className="text-xs text-cyan-800">
                      Receipt registered for patient <span className="font-mono font-semibold">{issuedReceipt.patientPublicId}</span>.
                    </p>
                  </div>
                </div>
                <Link
                  to="/doctor"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-cyan-700 hover:bg-cyan-800 px-3 py-1.5 rounded-lg shadow-sm transition"
                >
                  <span>Test Duplicate in Doctor Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white/90 border border-cyan-200 rounded-lg p-3.5">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Receipt ID & Signature
                  </span>
                  <div className="font-mono text-[11px] text-slate-800 font-semibold">{issuedReceipt.receiptId}</div>
                  <div className="text-[10px] font-mono text-cyan-700 truncate" title={issuedReceipt.signatureHex}>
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
                      <Lock className="w-3 h-3 text-cyan-600" />
                      <span>Encrypted Scan Payload Stored Centrally (Zero Plaintext)</span>
                    </span>
                    <span className="font-mono text-cyan-700">{issuedRecord.recordId}</span>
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
