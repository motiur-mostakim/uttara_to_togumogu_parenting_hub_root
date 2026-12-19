import React, { useMemo } from 'react';
import { Building2, MapPin, Navigation, X } from 'lucide-react';
import {
  createRouteCurve,
  DEST_COORDS,
  formatBengaliNumber,
  GOL_CHOTTOR_CENTER,
  ROUTE_WAYPOINTS,
  START_COORDS,
  TOTAL_ROUTE_KM,
  VEHICLES,
  VehicleType,
} from '../data/routeData';

interface FullRouteMapModalProps {
  isOpen: boolean;
  progressT: number;
  activeWaypointIdx: number;
  vehicleType: VehicleType;
  onClose: () => void;
  onSelectWaypoint: (t: number, idx: number) => void;
  onPreviewBuilding: () => void;
}

export const FullRouteMapModal: React.FC<FullRouteMapModalProps> = ({
  isOpen,
  progressT,
  activeWaypointIdx,
  vehicleType,
  onClose,
  onSelectWaypoint,
  onPreviewBuilding,
}) => {
  const mapGeometry = useMemo(() => {
    const curve = createRouteCurve();
    const samples: { x: number; z: number }[] = [];
    for (let i = 0; i <= 120; i++) {
      const p = curve.getPointAt(i / 120);
      samples.push({ x: p.x, z: p.z });
    }

    // Map real Google Maps world bounds X: [-35..895], Z: [-330..20] into SVG 600x420
    const toSvg = (wx: number, wz: number): [number, number] => {
      const x = 44 + ((wx + 32) / 925) * 522;
      const y = 378 + (wz / 345) * 296;
      return [x, y];
    };

    const fullPath = samples
      .map((p, i) => {
        const [sx, sy] = toSvg(p.x, p.z);
        return `${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      })
      .join(' ');

    const waypoints = ROUTE_WAYPOINTS.map((wp) => {
      const p = curve.getPointAt(wp.t);
      const [sx, sy] = toSvg(p.x, p.z);
      return { ...wp, sx, sy };
    });

    const [gcX, gcY] = toSvg(GOL_CHOTTOR_CENTER.x, GOL_CHOTTOR_CENTER.z);
    const [exX, exY] = toSvg(-28, -324);
    const khalparBridgeWp = ROUTE_WAYPOINTS.find((w) => w.id === 'khalpar-bridge');
    const khalparMorWp = ROUTE_WAYPOINTS.find((w) => w.id === 'khalpar-mor');
    const khalparPt = curve.getPointAt(khalparBridgeWp?.t ?? 0.568);
    const morPt = curve.getPointAt(khalparMorWp?.t ?? 0.626);
    const [canalX] = toSvg(khalparPt.x, khalparPt.z);
    const [morX, morY] = toSvg(morPt.x, morPt.z);
    const [uturnX, uturnY] = toSvg(866, -274);

    return { curve, toSvg, fullPath, waypoints, gcX, gcY, exX, exY, canalX, morX, morY, uturnX, uturnY };
  }, []);

  if (!isOpen) return null;

  const playerPt = mapGeometry.curve.getPointAt(Math.min(0.994, Math.max(0.002, progressT)));
  const [playerX, playerY] = mapGeometry.toSvg(playerPt.x, playerPt.z);
  const vehicle = VEHICLES[vehicleType];

  // Clean alternating SVG label map (keeps 2D map readable while all 19 stops stay clickable in map & list!)
  const labelById: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end'; shortBn: string }> = {
    'uttara-north-front': { dx: 12, dy: 4, anchor: 'start', shortBn: 'উত্তরা উত্তর (সামনে)' },
    'uttara-north-exit': { dx: 12, dy: 4, anchor: 'start', shortBn: 'লেগুনা ও রিকশা স্ট্যান্ড' },
    'diabari-gol-chottor': { dx: 0, dy: 30, anchor: 'middle', shortBn: 'গোল চত্বর' },
    'uttara-fire-service': { dx: -8, dy: -16, anchor: 'middle', shortBn: 'ফায়ার সার্ভিস' },
    'diabari-model-school': { dx: 0, dy: 20, anchor: 'middle', shortBn: 'দিয়াবাড়ি মডেল স্কুল' },
    'brta-office': { dx: 0, dy: -16, anchor: 'middle', shortBn: 'বিআরটিএ / সার্ভিসিং' },
    'rupayan-city-uttara': { dx: -4, dy: 20, anchor: 'middle', shortBn: 'রূপায়ণ সিটি (বামে)' },
    'khalpar-bridge': { dx: 0, dy: -16, anchor: 'middle', shortBn: 'খালপাড় মসজিদ (ডানে)' },
    'khalpar-mor': { dx: 8, dy: -16, anchor: 'middle', shortBn: 'খালপাড় মোড়' },
    'dhaka-women-college': { dx: 0, dy: 22, anchor: 'middle', shortBn: 'ঢাকা উইমেন কলেজ' },
    'national-bank-akij': { dx: 0, dy: -16, anchor: 'middle', shortBn: 'ন্যাশনাল ব্যাংক / আকিজ' },
    'best-buy-supershop': { dx: 0, dy: 22, anchor: 'middle', shortBn: 'বেস্ট বাই' },
    'bengal-tiles-hong-kong': { dx: -4, dy: -28, anchor: 'middle', shortBn: 'হংকং সেন্টার' },
    'sector12-uturn': { dx: 6, dy: -22, anchor: 'end', shortBn: 'ইউটার্ন (আদ্রিয়ান/কম্বে) ↶' },
    'bengal-agencies': { dx: 10, dy: 24, anchor: 'start', shortBn: 'বেঙ্গল এজেন্সীজ' },
    'togumogu-arrival': { dx: -8, dy: 36, anchor: 'end', shortBn: '★ টগুমগু হাব (হাউজ ৯)' },
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google Maps Uttara North to ToguMogu Visual Route Guide"
    >
      <div className="w-full max-w-5xl max-h-[92dvh] bg-[#141922] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between gap-3 px-3.5 py-3 sm:px-5 sm:py-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
              গুগল ম্যাপস রুট — উত্তরা উত্তর → গোল চত্বর → খালপাড় মোড় → হংকং সেন্টার → ইউটার্ন → বেঙ্গল এজেন্সীজ → টগুমগু হাব
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 font-mono-num break-words">
              {START_COORDS.lat.toFixed(4)}°N, {START_COORDS.lng.toFixed(4)}°E → {DEST_COORDS.lat.toFixed(4)}°N,{' '}
              {DEST_COORDS.lng.toFixed(4)}°E · হাউজ ৯, সোনারগাঁও জনপথ রোড, সেক্টর ১২ · {formatBengaliNumber(TOTAL_ROUTE_KM)} কিমি
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="ম্যাপ বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Real Google Maps Geometry SVG + Turn-by-Turn Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          {/* Left: Accurate Uttara Google Maps Geometry */}
          <div className="lg:col-span-7 p-3 sm:p-4 bg-[#0f141c] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#1a2230]">
              <svg viewBox="0 0 600 420" className="w-full h-auto block">
                <rect x="0" y="0" width="600" height="420" fill="#18212e" />

                {/* Uttara Urban Sector Zones matching Google Maps geography */}
                <rect x="14" y="210" width="104" height="192" rx="8" fill="#1f2a3a" />
                <text x="66" y="396" textAnchor="middle" fill="#64748b" fontSize="9.5" fontWeight="600">
                  আহমদ ছফা সরণি
                </text>

                <rect x="132" y="24" width="150" height="72" rx="8" fill="#1e293b" />
                <text x="207" y="46" textAnchor="middle" fill="#64748b" fontSize="9.5" fontWeight="600">
                  ফায়ার সার্ভিস · বিআরটিএ · রূপায়ণ
                </text>

                <rect x="330" y="34" width="256" height="346" rx="8" fill="#1e2b3c" />
                <text x="458" y="366" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="600">
                  উত্তরা সেক্টর ১২ · সোনারগাঁও জনপথ (ডিভাইডার ও ইউটার্ন)
                </text>

                {/* North-South Uttara Khalpar Canal (After Rupayan City!) */}
                <path
                  d={`M ${mapGeometry.canalX + 3} 18 Q ${mapGeometry.canalX - 8} 150 ${mapGeometry.canalX} 265 T ${mapGeometry.canalX - 9} 412`}
                  fill="none"
                  stroke="#0e4f68"
                  strokeWidth="18"
                  strokeLinecap="round"
                />
                <text x={mapGeometry.canalX} y="318" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="600">
                  খালপাড় খাল
                </text>

                {/* Noyanogor Road Crossing at Khalpar Mor */}
                <line
                  x1={mapGeometry.morX}
                  y1="45"
                  x2={mapGeometry.morX}
                  y2="375"
                  stroke="#283548"
                  strokeWidth="8"
                />
                <text x={mapGeometry.morX + 5} y="352" fill="#94a3b8" fontSize="9" fontWeight="600">
                  নয়নগর রোড
                </text>

                {/* MRT Line-6 Elevated Metro Track straight up Ahmed Sofa Sarani + Splitting Branches OVER Gol Chottor */}
                <line
                  x1={mapGeometry.gcX - 12}
                  y1="406"
                  x2={mapGeometry.gcX - 12}
                  y2={mapGeometry.gcY + 34}
                  stroke="#10b981"
                  strokeWidth="4"
                  strokeDasharray="8 4"
                  opacity="0.72"
                />
                <path
                  d={`M ${mapGeometry.gcX - 12} ${mapGeometry.gcY + 34} Q ${mapGeometry.gcX} ${mapGeometry.gcY - 6} ${mapGeometry.gcX + 42} ${mapGeometry.gcY - 30}`}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeDasharray="6 4"
                  opacity="0.78"
                />
                <path
                  d={`M ${mapGeometry.gcX - 16} ${mapGeometry.gcY + 34} Q ${mapGeometry.gcX - 18} ${mapGeometry.gcY - 2} ${mapGeometry.gcX - 40} ${mapGeometry.gcY - 28}`}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  opacity="0.7"
                />

                {/* Red-Brick Metro Rail Exhibition & Information Centre Landmark Building NW of Gol Chottor */}
                <rect
                  x={mapGeometry.exX - 12}
                  y={mapGeometry.exY - 8}
                  width="24"
                  height="16"
                  rx="3"
                  fill="#b94b38"
                  stroke="#f8fafc"
                  strokeWidth="1.2"
                />
                <text x={mapGeometry.exX + 8} y={mapGeometry.exY - 12} textAnchor="start" fill="#fca5a5" fontSize="8.5" fontWeight="700">
                  মেট্রোরেল প্রদর্শনী কেন্দ্র
                </text>

                {/* Diabari / Ahmed Sofa Sarani Gol Chottor Roundabout */}
                <circle
                  cx={mapGeometry.gcX}
                  cy={mapGeometry.gcY}
                  r="16"
                  fill="#0f172a"
                  stroke="#334155"
                  strokeWidth="7"
                />
                <circle
                  cx={mapGeometry.gcX}
                  cy={mapGeometry.gcY}
                  r="8"
                  fill="#3f7a2c"
                  stroke="#f8fafc"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                />

                {/* Highlighted Main U-Turn Loop Badge in Sector 12 */}
                <circle
                  cx={mapGeometry.uturnX}
                  cy={mapGeometry.uturnY}
                  r="14"
                  fill="rgba(245, 158, 11, 0.16)"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />

                {/* Compass Indicator */}
                <g transform="translate(566, 34)">
                  <circle r="15" fill="#0f172a" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
                  <text y="4" textAnchor="middle" fill="#f43f5e" fontSize="11.5" fontWeight="700">
                    N
                  </text>
                </g>

                {/* Google Maps Route Road Casing & Active Route Line (showing real U-Turn loop back to ToguMogu!) */}
                <path
                  d={mapGeometry.fullPath}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={mapGeometry.fullPath}
                  fill="none"
                  stroke="#ec4899"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Clickable Waypoint Nodes */}
                {mapGeometry.waypoints.map((wp, idx) => {
                  const isActive = idx === activeWaypointIdx;
                  const isDest = idx === ROUTE_WAYPOINTS.length - 1;
                  const isUTurn = wp.id === 'sector12-uturn';
                  const lbl = labelById[wp.id];
                  return (
                    <g
                      key={wp.id}
                      onClick={() => {
                        if (isDest) {
                          onPreviewBuilding();
                        } else {
                          onSelectWaypoint(wp.t, idx);
                        }
                        onClose();
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={wp.sx}
                        cy={wp.sy}
                        r={isDest ? 8.5 : isUTurn ? 7 : isActive ? 7 : 4.5}
                        fill={
                          isDest
                            ? '#f59e0b'
                            : isUTurn
                            ? '#eab308'
                            : wp.id === 'uttara-fire-service' || wp.id === 'best-buy-supershop'
                            ? '#dc2626'
                            : wp.id === 'brta-office' || wp.id === 'national-bank-akij'
                            ? '#2563eb'
                            : wp.id === 'rupayan-city-uttara' || wp.id === 'khalpar-bridge' || wp.id === 'dhaka-women-college'
                            ? '#16a34a'
                            : isActive
                            ? '#ec4899'
                            : '#1e293b'
                        }
                        stroke="#ffffff"
                        strokeWidth="1.6"
                      />
                      {lbl && (
                        <text
                          x={wp.sx + lbl.dx}
                          y={wp.sy + lbl.dy}
                          textAnchor={lbl.anchor}
                          fill={isDest ? '#fde68a' : isUTurn ? '#fcd34d' : '#f1f5f9'}
                          fontSize={isDest ? '10' : '8.8'}
                          fontWeight="700"
                        >
                          {lbl.shortBn}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Live Vehicle Marker */}
                <g transform={`translate(${playerX}, ${playerY})`}>
                  <circle r="11" fill="rgba(56, 189, 248, 0.28)" />
                  <circle r="6" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
                </g>
              </svg>
            </div>

            {/* Quick Vehicle Info & Jump to Full Building CTA */}
            <div className="mt-3 p-2.5 sm:p-3 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-200 flex-1 min-w-0">
                <span className="font-semibold text-white">
                  {vehicle.nameBn} ({vehicle.nameEn}):
                </span>{' '}
                সময় ~{formatBengaliNumber(vehicle.etaMinutes)} মিনিট · ভাড়া{' '}
                <span className="text-amber-300 font-semibold">{vehicle.fareEstimateBn}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onPreviewBuilding();
                  onClose();
                }}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>টগুমগু বিল্ডিং ও ভেতর দেখুন</span>
              </button>
            </div>
          </div>

          {/* Right: Turn-by-Turn Google Maps Directions List */}
          <div className="lg:col-span-5 p-3 sm:p-4 flex flex-col gap-2 lg:overflow-y-auto">
            <div className="text-xs font-semibold text-slate-400 px-1 pb-1">
              গুগল ম্যাপস টার্ন-বাই-টার্ন ধাপ (ক্লিক করে সরাসরি সেই মোড়ে যান)
            </div>
            {ROUTE_WAYPOINTS.map((wp, idx) => {
              const isActive = idx === activeWaypointIdx;
              const isDest = idx === ROUTE_WAYPOINTS.length - 1;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => {
                    if (isDest) {
                      onPreviewBuilding();
                    } else {
                      onSelectWaypoint(wp.t, idx);
                    }
                    onClose();
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-pink-500/15 border-pink-400/50 text-white'
                      : 'bg-white/[0.03] border-white/10 text-slate-200 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isDest ? (
                        <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <Navigation className="w-4 h-4 text-pink-400 shrink-0" />
                      )}
                      <span className="font-semibold text-sm">{wp.titleBn}</span>
                    </div>
                    <span className="font-mono-num text-xs text-slate-400 shrink-0">
                      {formatBengaliNumber(wp.distanceKm.toFixed(1))} কিমি
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{wp.instructionBn}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{wp.landmarkNoteBn}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
