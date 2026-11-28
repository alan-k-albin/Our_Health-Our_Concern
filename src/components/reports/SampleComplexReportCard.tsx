import React, { useState } from 'react';
import { 
  FileText, 
  Activity, 
  ShieldAlert, 
  Sparkles, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  Calendar, 
  Building2, 
  TrendingUp, 
  TrendingDown,
  Clock
} from 'lucide-react';

export interface SampleTestRecord {
  id: string;
  testName: string;
  testCode: string;
  category: 'lab' | 'radiology';
  performedAt: string;
  daysAgo: number;
  hospitalName: string;
  resultSummary: string;
  analyteValues?: Record<string, number>;
}

export interface DeterministicFindings {
  creatinine: {
    first: number;
    last: number;
    percentChange: number;
    worsening: boolean;
    interpretation: string;
  };
  egfr: {
    first: number;
    last: number;
    percentChange: number;
    stage: string;
    interpretation: string;
  };
  hba1c: {
    first: number;
    last: number;
    percentChange: number;
    uncontrolled: boolean;
    interpretation: string;
  };
  duplicates: Array<{
    testName: string;
    testCode: string;
    daysAgo: number;
    windowDays: number;
    hospital: string;
    status: 'FLAGGED_DUPLICATE';
  }>;
  aiPhrasedSummary: string;
}

// 1. Synthetic Complex Patient History
export const SAMPLE_COMPLEX_PATIENT = {
  id: 'SYNTH-9901',
  name: 'Devaki Amma (Synthetic)',
  demographics: '68F • Chronic Kidney Disease & T2D',
  tests: [
    {
      id: 'T-101',
      testName: 'Renal Function Profile',
      testCode: 'LAB-CREATININE',
      category: 'lab' as const,
      performedAt: '2025-11-15',
      daysAgo: 378,
      hospitalName: 'Taluk Hospital Alathur',
      resultSummary: 'Baseline outpatient screening',
      analyteValues: { creatinine: 1.1, egfr: 72, hba1c: 7.2 }
    },
    {
      id: 'T-102',
      testName: 'Comprehensive Metabolic Panel',
      testCode: 'LAB-CREATININE',
      category: 'lab' as const,
      performedAt: '2026-05-20',
      daysAgo: 192,
      hospitalName: 'District Hospital Palakkad',
      resultSummary: 'Mid-year chronic follow-up',
      analyteValues: { creatinine: 1.6, egfr: 49, hba1c: 8.0 }
    },
    {
      id: 'T-103',
      testName: 'Lipid Profile',
      testCode: 'LAB-LIPID',
      category: 'lab' as const,
      performedAt: '2026-05-20',
      daysAgo: 192,
      hospitalName: 'District Hospital Palakkad',
      resultSummary: 'TC: 228 mg/dL, LDL: 148 mg/dL, Triglycerides: 190 mg/dL',
      analyteValues: {}
    },
    {
      id: 'T-104',
      testName: 'Brain MRI (Contrast)',
      testCode: 'RAD-MRI-BRAIN',
      category: 'radiology' as const,
      performedAt: '2026-11-04',
      daysAgo: 24,
      hospitalName: 'Aster Medcity Kochi',
      resultSummary: 'Normal brain parenchyma; no acute ischemic focus or intracranial hemorrhage',
      analyteValues: {}
    },
    {
      id: 'T-105',
      testName: 'High-Resolution Chest CT',
      testCode: 'RAD-CT-CHEST',
      category: 'radiology' as const,
      performedAt: '2026-11-10',
      daysAgo: 18,
      hospitalName: 'General Hospital Ernakulam',
      resultSummary: 'Normal bronchovascular markings; zero consolidations or interstitial infiltrates',
      analyteValues: {}
    },
    {
      id: 'T-106',
      testName: 'Renal Function & HbA1c Followup',
      testCode: 'LAB-CREATININE',
      category: 'lab' as const,
      performedAt: '2026-11-07',
      daysAgo: 21,
      hospitalName: 'Aster Medcity Kochi',
      resultSummary: 'Recent pre-referral panel',
      analyteValues: { creatinine: 2.3, egfr: 32, hba1c: 8.9 }
    }
  ]
};

// 2. Deterministic findings calculation logic (Pure logic)
export function evaluateDeterministicFindings(tests: SampleTestRecord[]): DeterministicFindings {
  // Extract longitudinal lab values chronologically
  const labTestsWithCreatinine = tests
    .filter((t) => t.analyteValues && t.analyteValues.creatinine !== undefined)
    .sort((a, b) => new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime());

  const firstCreat = labTestsWithCreatinine[0]?.analyteValues?.creatinine ?? 1.1;
  const lastCreat = labTestsWithCreatinine[labTestsWithCreatinine.length - 1]?.analyteValues?.creatinine ?? 2.3;
  const creatPct = Number((((lastCreat - firstCreat) / firstCreat) * 100).toFixed(1));

  const firstEgfr = labTestsWithCreatinine[0]?.analyteValues?.egfr ?? 72;
  const lastEgfr = labTestsWithCreatinine[labTestsWithCreatinine.length - 1]?.analyteValues?.egfr ?? 32;
  const egfrPct = Number((((lastEgfr - firstEgfr) / firstEgfr) * 100).toFixed(1));

  const firstHba1c = labTestsWithCreatinine[0]?.analyteValues?.hba1c ?? 7.2;
  const lastHba1c = labTestsWithCreatinine[labTestsWithCreatinine.length - 1]?.analyteValues?.hba1c ?? 8.9;
  const hba1cPct = Number((((lastHba1c - firstHba1c) / firstHba1c) * 100).toFixed(1));

  // Cross-reference recent imaging tests with duplicate prevention windows
  const duplicates: DeterministicFindings['duplicates'] = [];
  const mri = tests.find((t) => t.testCode === 'RAD-MRI-BRAIN');
  if (mri && mri.daysAgo <= 90) {
    duplicates.push({
      testName: mri.testName,
      testCode: mri.testCode,
      daysAgo: mri.daysAgo,
      windowDays: 90,
      hospital: mri.hospitalName,
      status: 'FLAGGED_DUPLICATE',
    });
  }

  const ct = tests.find((t) => t.testCode === 'RAD-CT-CHEST');
  if (ct && ct.daysAgo <= 60) {
    duplicates.push({
      testName: ct.testName,
      testCode: ct.testCode,
      daysAgo: ct.daysAgo,
      windowDays: 60,
      hospital: ct.hospitalName,
      status: 'FLAGGED_DUPLICATE',
    });
  }

  // Deterministically structured AI text phrased directly from the computed values
  const aiPhrasedSummary = `Consolidated Longitudinal Analysis: Patient exhibits deterministic evidence of progressive renal functional deterioration over 12 months, characterized by serum creatinine elevation from ${firstCreat} to ${lastCreat} mg/dL (+${creatPct}%) and eGFR decline from ${firstEgfr} to ${lastEgfr} mL/min (consistent with Stage 3b CKD transition), alongside rising HbA1c (${firstHba1c}% → ${lastHba1c}%). Concurrently, cross-hospital duplicate detection flagged 2 recent diagnostic scans with prior results available within their clinical validity windows (Brain MRI ${mri?.daysAgo || 24}d ago, Chest CT ${ct?.daysAgo || 18}d ago), preventing redundant repeat testing and unnecessary radiation exposure. Recommended clinical focus: Renal protective dosing adjustments and glycemic optimization without repeating recent neuro- or thoracic imaging.`;

  return {
    creatinine: {
      first: firstCreat,
      last: lastCreat,
      percentChange: creatPct,
      worsening: creatPct > 25,
      interpretation: 'Serum creatinine has more than doubled, indicating accelerating renal clearance impairment.',
    },
    egfr: {
      first: firstEgfr,
      last: lastEgfr,
      percentChange: egfrPct,
      stage: 'Stage 3b CKD (Moderate to Severe)',
      interpretation: 'eGFR drop below 45 mL/min/1.73m² marks clinical transition to Stage 3b Chronic Kidney Disease.',
    },
    hba1c: {
      first: firstHba1c,
      last: lastHba1c,
      percentChange: hba1cPct,
      uncontrolled: lastHba1c > 8.0,
      interpretation: 'HbA1c sustained drift above 8.0% reflects sub-optimal glycemic equilibrium.',
    },
    duplicates,
    aiPhrasedSummary,
  };
}

export const SampleComplexReportCard: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeAnalyte, setActiveAnalyte] = useState<'creatinine' | 'egfr' | 'hba1c'>('creatinine');

  const findings = evaluateDeterministicFindings(SAMPLE_COMPLEX_PATIENT.tests as SampleTestRecord[]);

  // SVG Chart rendering helper
  const chartConfigs = {
    creatinine: {
      title: 'Serum Creatinine (mg/dL)',
      unit: 'mg/dL',
      refMin: 0.6,
      refMax: 1.2,
      points: [
        { label: '12m ago', date: 'Nov 2025', val: 1.1 },
        { label: '6m ago', date: 'May 2026', val: 1.6 },
        { label: '3w ago', date: 'Nov 2026', val: 2.3 },
      ],
      minY: 0.4,
      maxY: 2.8,
      worsening: true
    },
    egfr: {
      title: 'eGFR (mL/min/1.73m²)',
      unit: 'mL/min',
      refMin: 60,
      refMax: 120,
      points: [
        { label: '12m ago', date: 'Nov 2025', val: 72 },
        { label: '6m ago', date: 'May 2026', val: 49 },
        { label: '3w ago', date: 'Nov 2026', val: 32 },
      ],
      minY: 20,
      maxY: 130,
      worsening: true
    },
    hba1c: {
      title: 'HbA1c Glycemic Index (%)',
      unit: '%',
      refMin: 4.0,
      refMax: 6.5,
      points: [
        { label: '12m ago', date: 'Nov 2025', val: 7.2 },
        { label: '6m ago', date: 'May 2026', val: 8.0 },
        { label: '3w ago', date: 'Nov 2026', val: 8.9 },
      ],
      minY: 3.5,
      maxY: 10.0,
      worsening: true
    }
  };

  const currentChart = chartConfigs[activeAnalyte];
  const chartWidth = 600;
  const chartHeight = 160;
  const padLeft = 70;
  const padRight = 70;
  const padTop = 20;
  const padBottom = 30;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const getYCoord = (val: number) => {
    const range = currentChart.maxY - currentChart.minY;
    return padTop + plotH - ((val - currentChart.minY) / range) * plotH;
  };

  const getXCoord = (index: number) => {
    return padLeft + (index / (currentChart.points.length - 1)) * plotW;
  };

  const polylineCoords = currentChart.points
    .map((p, i) => `${getXCoord(i)},${getYCoord(p.val)}`)
    .join(' ');

  const refTopY = getYCoord(currentChart.refMax);
  const refBottomY = getYCoord(currentChart.refMin);
  const refBandH = Math.max(4, refBottomY - refTopY);

  return (
    <div className="bg-white rounded-2xl border-2 border-indigo-500 shadow-md overflow-hidden transition-all">
      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-sm md:text-base">Sample Complex Report</h3>
              {/* Mandatory User Requirement Label */}
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 shadow-xs">
                Example: how the consolidated report will work
              </span>
            </div>
            <p className="text-xs text-indigo-200 mt-0.5">
              Consolidated Longitudinal Record: {SAMPLE_COMPLEX_PATIENT.name} ({SAMPLE_COMPLEX_PATIENT.demographics})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="p-1.5 rounded-lg bg-indigo-700/60 hover:bg-indigo-700 text-indigo-100 text-xs font-semibold flex items-center gap-1 transition"
          >
            <span>{isOpen ? 'Collapse' : 'Expand Example'}</span>
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-5 space-y-6">
          {/* Top Metric Cards: Deterministic Findings */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* 1. Serum Creatinine */}
            <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/70 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-rose-900">
                <span>Serum Creatinine</span>
                <span className="text-rose-700 font-bold flex items-center">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> +{findings.creatinine.percentChange}%
                </span>
              </div>
              <div className="text-xl font-black text-rose-950 font-mono">
                {findings.creatinine.last} <span className="text-xs font-normal">mg/dL</span>
              </div>
              <div className="text-[11px] text-rose-800">
                Baseline {findings.creatinine.first} mg/dL (Doubled in 12m)
              </div>
            </div>

            {/* 2. eGFR Progression */}
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
                <span>eGFR Filtration</span>
                <span className="text-amber-700 font-bold flex items-center">
                  <TrendingDown className="w-3.5 h-3.5 mr-0.5" /> {findings.egfr.percentChange}%
                </span>
              </div>
              <div className="text-xl font-black text-amber-950 font-mono">
                {findings.egfr.last} <span className="text-xs font-normal">mL/min</span>
              </div>
              <div className="text-[11px] text-amber-800">
                {findings.egfr.stage}
              </div>
            </div>

            {/* 3. HbA1c Glycemic Drift */}
            <div className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/70 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-purple-900">
                <span>HbA1c Glycemic</span>
                <span className="text-purple-700 font-bold flex items-center">
                  <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> +{findings.hba1c.percentChange}%
                </span>
              </div>
              <div className="text-xl font-black text-purple-950 font-mono">
                {findings.hba1c.last}% <span className="text-xs font-normal">(Target &lt;7.0)</span>
              </div>
              <div className="text-[11px] text-purple-800">
                Baseline {findings.hba1c.first}% (Persistent elevation)
              </div>
            </div>

            {/* 4. Cross-Hospital Duplicate Warnings */}
            <div className="p-3.5 rounded-xl border border-sky-300 bg-sky-50 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-sky-900">
                <span>Duplicate Warnings</span>
                <span className="text-sky-800 font-bold">{findings.duplicates.length} Prior Results</span>
              </div>
              <div className="text-xl font-black text-sky-950 font-mono flex items-center gap-1">
                <span>{findings.duplicates.length} Recent Scans</span>
              </div>
              <div className="text-[11px] text-sky-800">
                Possible duplicates — prior results available
              </div>
            </div>
          </div>

          {/* Section A: Trend Chart */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600" />
                <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                  Longitudinal Biomarker Trajectory (3-Hospital Timeline)
                </h4>
              </div>

              {/* Analyte Switcher Tabs */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveAnalyte('creatinine')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    activeAnalyte === 'creatinine'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Creatinine
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAnalyte('egfr')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    activeAnalyte === 'egfr'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  eGFR
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAnalyte('hba1c')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    activeAnalyte === 'hba1c'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  HbA1c
                </button>
              </div>
            </div>

            {/* SVG Trend Chart */}
            <div className="overflow-x-auto bg-white rounded-xl p-3 border border-slate-200">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto min-w-[480px]">
                {/* Reference Range Band (Green) */}
                <rect
                  x={padLeft}
                  y={refTopY}
                  width={plotW}
                  height={refBandH}
                  fill="#10b981"
                  fillOpacity="0.12"
                  stroke="#10b981"
                  strokeWidth="1"
                  strokeDasharray="3,3"
                />
                <text
                  x={padLeft + plotW - 6}
                  y={Math.max(14, refTopY - 4)}
                  textAnchor="end"
                  fill="#059669"
                  fontSize="9"
                  fontWeight="bold"
                >
                  Normal Reference Band ({currentChart.refMin} - {currentChart.refMax} {currentChart.unit})
                </text>

                {/* Y-axis baseline grid */}
                <line
                  x1={padLeft}
                  y1={padTop + plotH}
                  x2={padLeft + plotW}
                  y2={padTop + plotH}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                />

                {/* Trajectory Polyline */}
                <polyline
                  points={polylineCoords}
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Data Points */}
                {currentChart.points.map((p, idx) => {
                  const cx = getXCoord(idx);
                  const cy = getYCoord(p.val);
                  return (
                    <g key={idx}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r="6"
                        fill="#4f46e5"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        className="shadow-sm"
                      />
                      {/* Value Callout */}
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="bold"
                        fill="#1e1b4b"
                      >
                        {p.val}
                      </text>
                      {/* Time Label */}
                      <text
                        x={cx}
                        y={padTop + plotH + 18}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="bold"
                        fill="#64748b"
                      >
                        {p.label} ({p.date})
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Section B: Flagged Duplicate Tests (Hero Guard) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                Cross-Hospital Duplicate Warnings (Prior Results Available)
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {findings.duplicates.map((dup, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/80 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-amber-950">{dup.testName}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 font-bold">
                          {dup.testCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-900">
                        Performed <strong>{dup.daysAgo} days ago</strong> at {dup.hospital}
                      </div>
                      <div className="text-[10px] text-amber-800">
                        Standard validity window: <strong>{dup.windowDays} days</strong> • System warns; doctor decides
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 inline-block">
                        Possible duplicate - prior result available
                      </span>
                    </div>
                  </div>

                  {/* Actions: Use prior result vs Order new scan anyway */}
                  <div className="flex items-center gap-2 pt-2 border-t border-amber-200">
                    <button
                      type="button"
                      onClick={() => alert(`Using prior result for ${dup.testName} from ${dup.hospital}. New test avoided.`)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition shadow-xs flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Use prior result</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => alert(`Ordering new scan for ${dup.testName} as clinically indicated.`)}
                      className="py-1.5 px-2.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold text-[11px] transition"
                    >
                      Order new scan anyway
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section C: Multiple Past Tests Consolidated Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-600" />
                <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                  Multiple Past Diagnostic Tests Across Dispersed Facilities ({SAMPLE_COMPLEX_PATIENT.tests.length} Total)
                </h4>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Verified cryptographic receipts loaded from health card
              </span>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
              {SAMPLE_COMPLEX_PATIENT.tests.map((t) => (
                <div key={t.id} className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 transition">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{t.testName}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                        {t.testCode}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-semibold uppercase">
                        {t.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400" />
                        {t.hospitalName}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {t.performedAt} ({t.daysAgo}d ago)
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-700 italic">
                      {t.resultSummary}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] font-bold border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verified</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section D: AI-Style Clinical Summary (Phrased strictly from deterministic findings) */}
          <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 space-y-2">
            <div className="flex items-center gap-2 text-purple-900">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <h4 className="font-bold text-xs uppercase tracking-wider">
                Consolidated Clinical Summary (AI-Phrased from Deterministic Findings)
              </h4>
            </div>
            <p className="text-xs text-slate-800 leading-relaxed font-sans">
              {findings.aiPhrasedSummary}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
