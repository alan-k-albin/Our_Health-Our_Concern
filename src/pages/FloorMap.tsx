import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  MapPin, 
  ArrowLeft, 
  Accessibility, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles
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
  const initialDest = searchParams.get('dest') || 'opd';
  const initialStepFree = searchParams.get('stepFree') === 'true';

  const [startNodeId, setStartNodeId] = useState<string>('kiosk');
  const [destNodeId, setDestNodeId] = useState<string>(
    HOSPITAL_NODES[initialDest] ? initialDest : 'opd'
  );
  const [requireStepFree, setRequireStepFree] = useState<boolean>(initialStepFree);
  const [selectedFloorTab, setSelectedFloorTab] = useState<0 | 1 | 'both'>('both');

  // Update URL params when user changes selections
  useEffect(() => {
    setSearchParams({ dest: destNodeId, stepFree: String(requireStepFree) });
  }, [destNodeId, requireStepFree, setSearchParams]);

  // Compute Dijkstra route
  const route: RouteResult | null = useMemo(() => {
    try {
      return navigationService.findRoute(startNodeId, destNodeId, requireStepFree);
    } catch {
      return null;
    }
  }, [startNodeId, destNodeId, requireStepFree]);

  const audit = useMemo(() => navigationService.getAccessibilityAudit(), []);

  // Language-aware directions
  const currentLang = (i18n.language?.slice(0, 2) || 'en') as 'en' | 'hi' | 'ml';
  const localizedDirections = route?.directions[currentLang] || route?.directions.en || [];

  const destinationOptions = [
    { id: 'opd', label: '1st Floor Outpatient Consultation (OPD)', icon: '🩺' },
    { id: 'lab', label: 'Central Diagnostic & Biochemistry Lab', icon: '🧪' },
    { id: 'xray', label: 'Digital X-Ray Suite (Room 104)', icon: '🩻' },
    { id: 'ct', label: '128-Slice CT Scanner (Room 106)', icon: '🔬' },
    { id: 'mri', label: '1.5T MRI Scanner Suite (Room 108)', icon: '🧲' },
    { id: 'pharmacy', label: 'Ground Floor Outpatient Pharmacy', icon: '💊' },
    { id: 'toilets_gf', label: 'Ground Floor Accessible Restrooms', icon: '🚻' },
    { id: 'toilets_1f', label: '1st Floor Accessible Restrooms', icon: '🚻' },
  ];

  // Build SVG path coordinate points
  const svgPathData = useMemo(() => {
    if (!route || route.path.length < 2) return '';
    return route.path
      .map((id, index) => {
        const node = HOSPITAL_NODES[id];
        return `${index === 0 ? 'M' : 'L'} ${node.x} ${node.y}`;
      })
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
                  Dijkstra Accessible Routing
                </span>
              </div>
              <p className="text-sm text-slate-500">
                Palakkad District Hospital • Step-Free Accessible Graph Routing Engine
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

        {/* Route Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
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
              <option value="kiosk">📍 Self-Service Kiosk (Ground Floor)</option>
              <option value="entrance">🚪 Main Hospital Entrance</option>
              <option value="opd">🩺 1st Floor OPD Consultation</option>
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

          {/* Accessibility Toggle */}
          <div className="flex flex-col justify-end">
            <button
              onClick={() => setRequireStepFree(!requireStepFree)}
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-sm font-semibold ${
                requireStepFree
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <Accessibility className={`w-5 h-5 ${requireStepFree ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>Step-Free Routing</span>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  requireStepFree
                    ? 'bg-emerald-200 text-emerald-900'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {requireStepFree ? 'ENABLED (Wheelchair)' : 'DISABLED (Standard)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: SVG Map + Directions Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* SVG Floor Map (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Interactive Hospital Graph</span>
              {route?.isStepFree ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Step-Free Certified
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Staircase Route
                </span>
              )}
            </h2>

            {/* Floor filter tabs */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg text-xs font-semibold text-slate-600">
              <button
                onClick={() => setSelectedFloorTab('both')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  selectedFloorTab === 'both' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                }`}
              >
                Multi-Floor
              </button>
              <button
                onClick={() => setSelectedFloorTab(0)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  selectedFloorTab === 0 ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                }`}
              >
                Ground Floor
              </button>
              <button
                onClick={() => setSelectedFloorTab(1)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  selectedFloorTab === 1 ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                }`}
              >
                1st Floor
              </button>
            </div>
          </div>

          {/* SVG Map Container */}
          <div className="relative rounded-xl border border-slate-200 bg-slate-900/5 p-4 overflow-x-auto">
            <svg
              viewBox="0 0 850 420"
              className="w-full h-auto min-w-[650px] select-none"
              style={{ maxHeight: '420px' }}
            >
              {/* Grid Background */}
              <defs>
                <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(148, 163, 184, 0.15)" strokeWidth="1" />
                </pattern>
                {/* Glow filter for active route */}
                <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#0d9488" floodOpacity="0.8" />
                </filter>
              </defs>
              <rect width="850" height="420" fill="url(#grid)" />

              {/* Floor Labels */}
              <text x="30" y="390" fill="#64748b" fontSize="12" fontWeight="bold">
                GROUND FLOOR: Entrance • Kiosk • Pharmacy • Restrooms • Central Atrium
              </text>
              <text x="30" y="30" fill="#64748b" fontSize="12" fontWeight="bold">
                1st FLOOR: OPD • Central Diagnostic Lab • Radiology Suites (X-Ray / CT / MRI)
              </text>

              {/* Floor dividing dashed line */}
              <line x1="20" y1="230" x2="830" y2="230" stroke="#cbd5e1" strokeDasharray="6,6" strokeWidth="1.5" />

              {/* Render Map Edges (corridors) */}
              {HOSPITAL_EDGES.map((edge, idx) => {
                const nodeFrom = HOSPITAL_NODES[edge.from];
                const nodeTo = HOSPITAL_NODES[edge.to];
                if (!nodeFrom || !nodeTo) return null;

                const isPartOfRoute =
                  route?.path.includes(edge.from) &&
                  route?.path.includes(edge.to) &&
                  Math.abs(route.path.indexOf(edge.from) - route.path.indexOf(edge.to)) === 1;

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
                          : edge.stepFree
                          ? '#e2e8f0'
                          : '#fca5a5'
                      }
                      strokeWidth={isPartOfRoute ? 4 : 2}
                      strokeDasharray={edge.stepFree ? undefined : '4,4'}
                      opacity={
                        selectedFloorTab === 'both'
                          ? 1
                          : nodeFrom.floor === selectedFloorTab
                          ? 1
                          : 0.15
                      }
                    />
                  </g>
                );
              })}

              {/* Render Animated Polyline for Active Route */}
              {svgPathData && (
                <path
                  d={svgPathData}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#routeGlow)"
                  className="animate-pulse"
                />
              )}

              {/* Render Nodes */}
              {Object.values(HOSPITAL_NODES).map((node) => {
                const isStart = node.id === startNodeId;
                const isDest = node.id === destNodeId;
                const isWaypoint = route?.path.includes(node.id);
                const isFloorVisible =
                  selectedFloorTab === 'both' || node.floor === selectedFloorTab;

                let fillColor = '#ffffff';
                let strokeColor = '#94a3b8';
                let radius = 10;

                if (isStart) {
                  fillColor = '#3b82f6';
                  strokeColor = '#1d4ed8';
                  radius = 14;
                } else if (isDest) {
                  fillColor = '#ef4444';
                  strokeColor = '#b91c1c';
                  radius = 14;
                } else if (isWaypoint) {
                  fillColor = '#14b8a6';
                  strokeColor = '#0f766e';
                  radius = 11;
                } else if (node.category === 'clinical' || node.category === 'diagnostic') {
                  fillColor = '#f8fafc';
                  strokeColor = '#0ea5e9';
                }

                return (
                  <g
                    key={node.id}
                    className="cursor-pointer transition-opacity"
                    opacity={isFloorVisible ? 1 : 0.2}
                    onClick={() => setDestNodeId(node.id)}
                  >
                    {/* Node circle */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={isStart || isDest ? 3 : 2}
                    />

                    {/* Node pulsing halo if start or dest */}
                    {(isStart || isDest) && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius + 6}
                        fill="none"
                        stroke={isStart ? '#60a5fa' : '#f87171'}
                        strokeWidth="2"
                        className="animate-ping origin-center"
                        style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                      />
                    )}

                    {/* Node Label */}
                    <text
                      x={node.x}
                      y={node.y > 200 ? node.y + 20 : node.y - 15}
                      textAnchor="middle"
                      fill={isStart || isDest ? '#0f172a' : '#475569'}
                      fontSize={isStart || isDest ? '11' : '9.5'}
                      fontWeight={isStart || isDest ? 'bold' : 'normal'}
                      className="pointer-events-none"
                    >
                      {node.name.split(' (')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-600 border-t border-slate-100">
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-blue-500 border border-blue-700" /> Start (Kiosk)
            </span>
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-red-500 border border-red-700" /> Destination
            </span>
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-3 h-3 rounded-full bg-teal-500 border border-teal-700" /> Route Waypoint
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-teal-600" /> Accessible Step-Free Pathway
            </span>
            <span className="flex items-center gap-1.5 text-amber-700">
              <span className="w-4 h-0.5 bg-red-400 border-b border-dashed border-red-500" /> Staircase (Non-Step-Free)
            </span>
          </div>
        </div>

        {/* Directions & Accessibility Panel (1 col) */}
        <div className="space-y-6">
          {/* Turn-by-Turn Directions */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <span>Turn-by-Turn Route</span>
              </h2>
              {route && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {route.totalDistanceMeters} meters (~{Math.ceil(route.totalDistanceMeters / 1.1)}s)
                </span>
              )}
            </div>

            {route ? (
              <div className="space-y-3">
                {localizedDirections.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-3 text-xs text-slate-700">
                    <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-bold flex items-center justify-center shrink-0 border border-teal-200 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="leading-relaxed">{step}</p>
                  </div>
                ))}

                {/* Corridor Width Metric */}
                <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Minimum Doorway Clearance:</span>
                  <span className="font-bold text-slate-800">{route.minWidthCm} cm (ADA Compliant &gt;= 90cm)</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No route found between selected points.</p>
            )}
          </div>

          {/* Accessibility Barriers & Audit Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Accessibility className="w-4 h-4 text-teal-600" />
                <span>Accessibility Audit</span>
              </h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {audit.accessibilityPercentage}% Accessible
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Total Navigation Pathways:</span>
                <span className="font-semibold text-slate-900">{audit.totalEdges} corridors</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>100% Step-Free Pathways:</span>
                <span className="font-semibold text-emerald-700">{audit.stepFreeEdges} pathways</span>
              </div>

              {/* Identified Barriers */}
              <div className="pt-2">
                <p className="font-semibold text-slate-800 mb-2 flex items-center gap-1.5 text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Identified Architectural Barriers:</span>
                </p>
                <div className="space-y-2">
                  {audit.barrierEdges.map((b, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-slate-700">
                      <p className="font-semibold text-amber-900">
                        {b.from} ➔ {b.to}
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        {b.reason}. Bypassed by Central Bed Elevator #1 or East Wing Ramp.
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
