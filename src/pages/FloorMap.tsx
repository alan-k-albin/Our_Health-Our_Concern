import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  MapPin, 
  ArrowLeft, 
  Accessibility, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowUpDown,
  Info
} from 'lucide-react';
import { 
  navigationService, 
  HOSPITAL_NODES,
  HOSPITAL_EDGES,
  RouteResult
} from '../services/navigationGraph';

export const FloorMap: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  // URL query params or defaults
  const rawDest = searchParams.get('dest') || 'opd1';
  const initialDest = navigationService.resolveNodeId(rawDest);
  const initialStepFree = searchParams.get('stepFree') === 'true';

  const [startNodeId, setStartNodeId] = useState<string>('kiosk');
  const [destNodeId, setDestNodeId] = useState<string>(
    HOSPITAL_NODES[initialDest] ? initialDest : 'opd1'
  );
  const [requireWheelchair, setRequireWheelchair] = useState<boolean>(initialStepFree);
  const [liftOutOfService, setLiftOutOfService] = useState<boolean>(false);

  // Update URL params when user changes selections
  useEffect(() => {
    setSearchParams({ dest: destNodeId, stepFree: String(requireWheelchair) });
  }, [destNodeId, requireWheelchair, setSearchParams]);

  // Compute Dijkstra route using pure service (C2)
  const route: RouteResult | null = useMemo(() => {
    try {
      return navigationService.findRoute(
        startNodeId, 
        destNodeId, 
        requireWheelchair, 
        liftOutOfService
      );
    } catch {
      return null;
    }
  }, [startNodeId, destNodeId, requireWheelchair, liftOutOfService]);

  const audit = useMemo(() => navigationService.getAccessibilityAudit(), []);

  // Language-aware directions
  const currentLang = (i18n.language?.slice(0, 2) || 'en') as 'en' | 'hi' | 'ml';
  const localizedDirections = route?.directions[currentLang] || route?.directions.en || [];

  const destinationOptions = [
    { id: 'opd1', label: 'Consultation Room 1', icon: '🩺' },
    { id: 'opd2', label: 'Consultation Room 2', icon: '🩺' },
    { id: 'lab', label: 'Diagnostic Lab', icon: '🧪' },
    { id: 'radiology', label: 'Radiology & Imaging', icon: '🩻' },
    { id: 'pharmacy', label: 'Outpatient Pharmacy', icon: '💊' },
    { id: 'waiting', label: 'Waiting Hall', icon: '🪑' },
    { id: 'lift', label: 'Lift / Exit', icon: '🛗' },
    { id: 'kiosk', label: 'Kiosk / Entrance', icon: '🚪' },
  ];

  // Build SVG path coordinate points
  const svgPathData = useMemo(() => {
    if (!route || route.path.length < 2) return '';
    return route.path
      .map((id, index) => {
        const node = HOSPITAL_NODES[id];
        if (!node) return '';
        return `${index === 0 ? 'M' : 'L'} ${node.x} ${node.y}`;
      })
      .filter(Boolean)
      .join(' ');
  }, [route]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">{t('nav.map', 'Hospital Floor Plan')}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                  Dijkstra Accessible Routing (Single Floor • 8 Nodes)
                </span>
              </div>
              <p className="text-sm text-slate-500">
                District Hospital Palakkad • Step-Free Accessible Graph Routing Engine
              </p>
            </div>
          </div>
          <Link
            to="/"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline flex items-center gap-1 self-start md:self-auto"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
        </div>

        {/* Route Controls (C1 & C2) */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-6">
          {/* Start Point */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Start Location
            </label>
            <select
              value={startNodeId}
              onChange={(e) => setStartNodeId(e.target.value)}
              className="w-full text-sm rounded-xl border-slate-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 bg-slate-50 p-2.5"
            >
              <option value="kiosk">🚪 Kiosk / Entrance</option>
              <option value="waiting">🪑 Waiting Hall</option>
              <option value="opd1">🩺 Consultation Room 1</option>
              <option value="opd2">🩺 Consultation Room 2</option>
              <option value="lab">🧪 Diagnostic Lab</option>
              <option value="radiology">🩻 Radiology</option>
              <option value="pharmacy">💊 Outpatient Pharmacy</option>
              <option value="lift">🛗 Lift / Exit</option>
            </select>
          </div>

          {/* Destination */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Destination Department
            </label>
            <select
              value={destNodeId}
              onChange={(e) => setDestNodeId(e.target.value)}
              className="w-full text-sm rounded-xl border-slate-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 bg-slate-50 p-2.5"
            >
              {destinationOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.icon} {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Wheelchair Accessibility Toggle (C2) */}
          <div className="flex flex-col justify-end">
            <button
              onClick={() => setRequireWheelchair(!requireWheelchair)}
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-xs font-semibold ${
                requireWheelchair
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Accessibility className={`w-4 h-4 ${requireWheelchair ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>Wheelchair Route</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  requireWheelchair
                    ? 'bg-emerald-200 text-emerald-900'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {requireWheelchair ? 'ON (≥80cm, No Stairs)' : 'OFF (Standard)'}
              </span>
            </button>
          </div>

          {/* Lift Out of Service Toggle (C2) */}
          <div className="flex flex-col justify-end">
            <button
              onClick={() => setLiftOutOfService(!liftOutOfService)}
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-xs font-semibold ${
                liftOutOfService
                  ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-sm'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <ArrowUpDown className={`w-4 h-4 ${liftOutOfService ? 'text-amber-600' : 'text-slate-400'}`} />
                <span>Platform Lift Out of Service</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  liftOutOfService
                    ? 'bg-amber-200 text-amber-900'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {liftOutOfService ? 'MAINTENANCE (Offline)' : 'OPERATIONAL'}
              </span>
            </button>
          </div>
        </div>

        {/* Metric Disclaimer Banner (C1 & Step 5 single floor context) */}
        <div className="mt-4 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              <strong>Single Ground Floor Plan:</strong> The platform lift spans the split-level transit ramp between the lower waiting hall and elevated north consultation corridor. Distances and widths are <strong>placeholder / synthetic assumptions, facilities team to validate</strong>.
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: SVG Map + Directions Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* SVG Floor Map (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Ground Floor Navigation Graph (8 Nodes)</span>
              {route && route.path.length > 0 && (
                route.isStepFree ? (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Step-Free Certified
                  </span>
                ) : (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Contains Stairs
                  </span>
                )
              )}
            </h2>

            <div className="text-xs text-slate-500 font-mono">
              Total Nodes: 8 • Floor: Single Pavilion
            </div>
          </div>

          {/* Fallback Notice Banner (C3) */}
          {route?.fallbackNotice && (
            <div className="p-4 rounded-xl bg-red-50 border-2 border-red-300 text-red-900 flex items-center gap-3 animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                <strong className="block text-sm font-bold">Route Blocked Under Current Constraints</strong>
                <span className="text-xs">{route.fallbackNotice}</span>
              </div>
            </div>
          )}

          {/* SVG Map Container (C2) */}
          <div className="relative rounded-xl border border-slate-200 bg-slate-900/5 p-4 overflow-x-auto">
            <svg
              viewBox="0 0 820 400"
              className="w-full h-auto min-w-[650px] select-none"
              style={{ maxHeight: '400px' }}
            >
              {/* Grid Background */}
              <defs>
                <pattern id="mapGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
                </pattern>
                <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#0d9488" floodOpacity="0.9" />
                </filter>
              </defs>
              <rect width="820" height="400" fill="url(#mapGrid)" />

              {/* Render Map Edges (corridors) */}
              {HOSPITAL_EDGES.filter((e, i, arr) => arr.findIndex(t => (t.from === e.to && t.to === e.from) || (t.from === e.from && t.to === e.to)) === i).map((edge, idx) => {
                const nodeFrom = HOSPITAL_NODES[edge.from];
                const nodeTo = HOSPITAL_NODES[edge.to];
                if (!nodeFrom || !nodeTo) return null;

                const isPartOfRoute =
                  route &&
                  route.path.length > 1 &&
                  route.path.includes(edge.from) &&
                  route.path.includes(edge.to) &&
                  Math.abs(route.path.indexOf(edge.from) - route.path.indexOf(edge.to)) === 1;

                const isLiftEdge = edge.from === 'lift' || edge.to === 'lift';

                return (
                  <g key={`edge-${idx}`}>
                    <line
                      x1={nodeFrom.x}
                      y1={nodeFrom.y}
                      x2={nodeTo.x}
                      y2={nodeTo.y}
                      stroke={
                        isPartOfRoute
                          ? '#0d9488'
                          : edge.isStairOnly
                          ? '#ef4444'
                          : edge.isNarrowDoor
                          ? '#f59e0b'
                          : '#cbd5e1'
                      }
                      strokeWidth={isPartOfRoute ? 5 : edge.isNarrowDoor ? 2 : 3}
                      strokeDasharray={edge.isStairOnly ? '4,4' : edge.isNarrowDoor ? '2,4' : undefined}
                      opacity={liftOutOfService && isLiftEdge ? 0.2 : 1}
                      filter={isPartOfRoute ? 'url(#routeGlow)' : undefined}
                    />

                    {/* Edge Midpoint Label (Disclaimers) */}
                    <text
                      x={(nodeFrom.x + nodeTo.x) / 2}
                      y={(nodeFrom.y + nodeTo.y) / 2 - 6}
                      fill={edge.isStairOnly ? '#b91c1c' : edge.isNarrowDoor ? '#b45309' : '#64748b'}
                      fontSize="9"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="select-none"
                    >
                      {edge.lengthM}m {edge.isStairOnly ? '⚠️Stairs' : edge.isNarrowDoor ? '⚠️72cm Door' : `${edge.clearWidthCm}cm`}
                    </text>
                  </g>
                );
              })}

              {/* Render Active Dijkstra Route Polyline (Highlighted Path) */}
              {svgPathData && (
                <path
                  d={svgPathData}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#routeGlow)"
                  className="animate-pulse"
                />
              )}

              {/* Render Map Nodes (8 Exactly) */}
              {Object.values(HOSPITAL_NODES).map((node) => {
                const isStart = node.id === startNodeId;
                const isDest = node.id === destNodeId;
                const isInPath = route?.path.includes(node.id);
                const isDisabledLift = liftOutOfService && node.id === 'lift';

                return (
                  <g key={node.id} className="cursor-pointer" onClick={() => setDestNodeId(node.id)}>
                    {/* Outer pulse ring for start/destination */}
                    {(isStart || isDest) && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isDest ? 24 : 20}
                        fill="none"
                        stroke={isDest ? '#10b981' : '#0284c7'}
                        strokeWidth="2"
                        className="animate-ping opacity-75"
                      />
                    )}

                    {/* Node circle */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isStart || isDest ? 18 : 14}
                      fill={
                        isDisabledLift
                          ? '#94a3b8'
                          : isDest
                          ? '#10b981'
                          : isStart
                          ? '#0284c7'
                          : isInPath
                          ? '#14b8a6'
                          : '#ffffff'
                      }
                      stroke={
                        isDisabledLift
                          ? '#64748b'
                          : isDest
                          ? '#047857'
                          : isStart
                          ? '#0369a1'
                          : isInPath
                          ? '#0f766e'
                          : '#94a3b8'
                      }
                      strokeWidth={isStart || isDest || isInPath ? 3 : 2}
                      className="transition-all hover:scale-110"
                    />

                    {/* Node Label */}
                    <text
                      x={node.x}
                      y={node.y + 28}
                      fill={isDisabledLift ? '#94a3b8' : isStart || isDest ? '#0f172a' : '#475569'}
                      fontSize="11"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="select-none pointer-events-none"
                    >
                      {node.name}
                      {isDisabledLift && ' (Out of Service)'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap gap-4 text-xs text-slate-600 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-teal-600" />
              <span>Active Route</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-slate-300" />
              <span>Step-Free Corridor (&ge;80cm)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-0.5 border-t-2 border-dashed border-red-500" />
              <span>Stair-Only Link (6 Steps)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-0.5 border-t-2 border-dashed border-amber-500" />
              <span>Narrow Doorway (&lt;80cm)</span>
            </div>
          </div>
        </div>

        {/* Directions & Barriers Panel (1 col) */}
        <div className="space-y-6">
          {/* Route Summary Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center justify-between">
              <span>Turn-by-Turn Route</span>
              {route && route.path.length > 0 && (
                <span className="text-teal-700 font-mono text-xs font-bold">
                  {route.totalLengthM} meters
                </span>
              )}
            </h3>

            {/* Metrics Snapshot */}
            {route && route.path.length > 0 && (
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Total Distance</span>
                  <strong className="text-slate-900 text-sm font-mono">{route.totalLengthM}m</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block text-[10px]">Min Clear Width</span>
                  <strong className="text-slate-900 text-sm font-mono">{route.minClearWidthCm}cm</strong>
                </div>
              </div>
            )}

            {/* Turn-by-Turn Step List (C2) */}
            <div className="space-y-2.5 text-xs">
              {localizedDirections.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0 font-bold text-[10px] mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-slate-700 leading-relaxed font-medium">
                    {step}
                  </span>
                </div>
              ))}
            </div>

            {/* Barriers Encountered Warning */}
            {route && route.barriersEncountered.length > 0 && !route.fallbackNotice && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Physical Barriers on this Route:</span>
                </div>
                {route.barriersEncountered.map((b, idx) => (
                  <div key={idx} className="text-[11px] text-amber-800">
                    • {b}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Facilities Accessibility Audit Box */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-sm border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Accessibility className="w-5 h-5 text-teal-400" />
                <h4 className="font-bold text-sm">Facilities Audit</h4>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-bold">
                {audit.accessibilityPercentage}% Step-Free
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Automated Dijkstra topological audit of all {audit.totalEdges} corridor segments in the pavilion.
            </p>

            <div className="space-y-2 text-xs">
              {audit.barrierEdges.map((b, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-300 truncate">
                    {b.from} &rarr; {b.to}
                  </span>
                  <span className="text-[10px] text-red-400 font-semibold shrink-0">
                    {b.reason}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
