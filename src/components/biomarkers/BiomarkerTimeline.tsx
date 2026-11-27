import React, { useState } from 'react';
import { BiomarkerTrendResult } from '../../services/trendEngine';
import { Activity, AlertTriangle, Table as TableIcon, LineChart as ChartIcon, CheckCircle2 } from 'lucide-react';

interface BiomarkerTimelineProps {
  trends: BiomarkerTrendResult[];
}

export const BiomarkerTimeline: React.FC<BiomarkerTimelineProps> = ({ trends }) => {
  const [selectedCode, setSelectedCode] = useState<string>(() => trends[0]?.analyteCode || 'LAB-CREATININE');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  if (trends.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 text-center">
        No longitudinal biomarker panels available for trend analysis.
      </div>
    );
  }

  const activeTrend = trends.find((t) => t.analyteCode === selectedCode) || trends[0];

  // SVG Chart Dimensions & Scaling
  const width = 600;
  const height = 220;
  const padding = { top: 30, right: 30, bottom: 40, left: 55 };

  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const points = activeTrend.points;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values, activeTrend.referenceMin * 0.9);
  const maxVal = Math.max(...values, activeTrend.referenceMax * 1.1);
  const valRange = maxVal - minVal || 1;

  const datesMs = points.map((p) => new Date(p.date).getTime());
  const minDate = Math.min(...datesMs);
  const maxDate = Math.max(...datesMs);
  const dateRange = maxDate - minDate || 1;

  const getX = (dateStr: string) => {
    const t = new Date(dateStr).getTime();
    return padding.left + ((t - minDate) / dateRange) * plotWidth;
  };

  const getY = (val: number) => {
    return padding.top + plotHeight - ((val - minVal) / valRange) * plotHeight;
  };

  const refBandTop = getY(Math.min(maxVal, activeTrend.referenceMax));
  const refBandBottom = getY(Math.max(minVal, activeTrend.referenceMin));
  const refBandHeight = Math.max(2, refBandBottom - refBandTop);

  const polylineCoords = points.map((p) => `${getX(p.date)},${getY(p.value)}`).join(' ');

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
      {/* Header & Analyte Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-600" />
            <span>Biomarker Longitudinal Trajectory & Drift Engine</span>
          </h3>
          <p className="text-xs text-slate-500">
            Multi-hospital trend analysis over ~14 months. Flags sustained drift across distinct care facilities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="bg-slate-100 p-0.5 rounded-lg flex items-center text-xs">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              className={`px-2.5 py-1 rounded-md font-semibold transition flex items-center gap-1 ${
                viewMode === 'chart' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ChartIcon className="w-3.5 h-3.5" />
              <span>Chart</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md font-semibold transition flex items-center gap-1 ${
                viewMode === 'table' ? 'bg-white shadow-xs text-slate-900 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Analyte Tab Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {trends.map((t) => (
          <button
            key={t.analyteCode}
            type="button"
            onClick={() => setSelectedCode(t.analyteCode)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
              t.analyteCode === activeTrend.analyteCode
                ? 'bg-sky-50 text-sky-900 border-sky-300 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <span>{t.analyteName}</span>
            {t.isSustainedWorsening && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Sustained worsening flagged" />
            )}
          </button>
        ))}
      </div>

      {/* Flag / Trend Summary Banner */}
      <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
        activeTrend.isSustainedWorsening
          ? 'bg-amber-50/90 border-amber-300 text-amber-950'
          : 'bg-slate-50 border-slate-200 text-slate-800'
      }`}>
        {activeTrend.isSustainedWorsening ? (
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5 flex-1">
          <div className="font-bold flex flex-wrap items-center gap-2">
            <span>{activeTrend.summarySentence}</span>
            <span className="text-[10px] font-mono font-normal px-1.5 py-0.2 rounded bg-white/80 border border-amber-200 text-amber-900">
              {activeTrend.thresholdLabel}
            </span>
          </div>
          <div className="text-[11px] text-slate-600">
            Baseline: <strong>{activeTrend.firstValue} {activeTrend.unit}</strong> → Current: <strong>{activeTrend.lastValue} {activeTrend.unit}</strong> | Linear Slope: <strong>{activeTrend.linearSlopePerDay > 0 ? `+${activeTrend.linearSlopePerDay}` : activeTrend.linearSlopePerDay} {activeTrend.unit}/day</strong>
          </div>
        </div>
      </div>

      {/* Screen-Reader Accessible Summary (Hidden visually, accessible to screen-readers) */}
      <div className="sr-only" aria-live="polite">
        <h4>{activeTrend.analyteName} Trend Analysis</h4>
        <p>{activeTrend.summarySentence}</p>
        <p>
          Reference band: {activeTrend.referenceMin} to {activeTrend.referenceMax} {activeTrend.unit}.
          Total observations: {activeTrend.observationCount}.
          First value was {activeTrend.firstValue} on {activeTrend.points[0]?.date.slice(0, 10)}.
          Latest value is {activeTrend.lastValue} on {activeTrend.points[activeTrend.points.length - 1]?.date.slice(0, 10)}.
        </p>
      </div>

      {/* View Mode: SVG Chart View */}
      {viewMode === 'chart' && (
        <div className="relative overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-64 font-sans select-none">
            {/* Shaded Reference Band (Normal Range) */}
            <rect
              x={padding.left}
              y={refBandTop}
              width={plotWidth}
              height={refBandHeight}
              fill="#10b981"
              fillOpacity={0.08}
              stroke="#10b981"
              strokeOpacity={0.25}
              strokeDasharray="4 4"
            />
            <text
              x={padding.left + plotWidth - 6}
              y={refBandTop + 14}
              textAnchor="end"
              className="text-[9px] fill-emerald-700 font-mono"
            >
              Ref Band ({activeTrend.referenceMin} - {activeTrend.referenceMax} {activeTrend.unit}) [placeholder]
            </text>

            {/* Grid & Y-Axis Labels */}
            {[0, 0.5, 1].map((pct, i) => {
              const yVal = minVal + pct * valRange;
              const yPos = padding.top + plotHeight - pct * plotHeight;
              return (
                <g key={i}>
                  <line
                    x1={padding.left}
                    y1={yPos}
                    x2={padding.left + plotWidth}
                    y2={yPos}
                    stroke="#e2e8f0"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={padding.left - 8}
                    y={yPos + 3}
                    textAnchor="end"
                    className="text-[10px] fill-slate-400 font-mono"
                  >
                    {yVal.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Connecting Trend Polyline */}
            <polyline
              points={polylineCoords}
              fill="none"
              stroke={activeTrend.isSustainedWorsening ? '#ea580c' : '#0284c7'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Plotted Data Points */}
            {points.map((p, idx) => {
              const cx = getX(p.date);
              const cy = getY(p.value);
              const isOut = p.value < activeTrend.referenceMin || p.value > activeTrend.referenceMax;
              const isFlagged = activeTrend.isSustainedWorsening && idx > 0;

              return (
                <g key={idx}>
                  {/* Highlight ring for flagged points */}
                  {isFlagged && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r="9"
                      fill="none"
                      stroke="#f97316"
                      strokeWidth="2"
                      strokeOpacity="0.4"
                      className="animate-ping"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isOut ? '6' : '4.5'}
                    fill={isOut ? '#ef4444' : '#0284c7'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {/* Point value label */}
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    className="text-[10px] font-bold fill-slate-800 font-mono"
                  >
                    {p.value}
                  </text>
                  {/* X-axis date stamp */}
                  <text
                    x={cx}
                    y={height - padding.bottom + 18}
                    textAnchor="middle"
                    className="text-[9px] fill-slate-400 font-mono"
                  >
                    ~{p.daysAgo}d ago
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* View Mode: Accessible Table View */}
      {viewMode === 'table' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-700 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="p-3">Visit Date</th>
                <th className="p-3">Relative Recency</th>
                <th className="p-3">Measured Value</th>
                <th className="p-3">Reference Range</th>
                <th className="p-3">Clinical Evaluation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              {points.map((p, idx) => {
                const isOut = p.value < activeTrend.referenceMin || p.value > activeTrend.referenceMax;
                return (
                  <tr key={idx} className="hover:bg-slate-50 transition">
                    <td className="p-3 font-semibold text-slate-900">{p.date.slice(0, 10)}</td>
                    <td className="p-3">~{p.daysAgo} days ago</td>
                    <td className="p-3 font-bold text-slate-900">
                      {p.value} {p.unit}
                    </td>
                    <td className="p-3 text-slate-500">
                      {activeTrend.referenceMin} - {activeTrend.referenceMax} {activeTrend.unit}
                    </td>
                    <td className="p-3">
                      {isOut ? (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          Outside Reference Range
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Within Reference Band
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
