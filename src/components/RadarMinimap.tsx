import React, { useMemo } from 'react';
import { createRouteCurve, ROUTE_WAYPOINTS } from '../data/routeData';

interface RadarMinimapProps {
  progressT: number;
  headingRad: number;
  worldX: number;
  worldZ: number;
  onOpenFullMap: () => void;
}

export const RadarMinimap: React.FC<RadarMinimapProps> = ({
  headingRad,
  worldX,
  worldZ,
  onOpenFullMap,
}) => {
  // Pre-sample route points once for radar SVG path
  const sampledPoints = useMemo(() => {
    const curve = createRouteCurve();
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i <= 70; i++) {
      const p = curve.getPointAt(i / 70);
      pts.push({ x: p.x, z: p.z });
    }
    const dest = curve.getPointAt(0.99);
    const wpPts = ROUTE_WAYPOINTS.map((wp) => {
      const p = curve.getPointAt(wp.t);
      return { id: wp.id, x: p.x, z: p.z };
    });
    return { pts, dest, wpPts };
  }, []);

  // Scale world coordinates around player into a 140x140 circular radar (center = 70, 70)
  const scale = 0.28;
  const cx = 70;
  const cy = 70;
  const cos = Math.cos(-headingRad);
  const sin = Math.sin(-headingRad);

  const project = (wx: number, wz: number): [number, number] => {
    const dx = wx - worldX;
    const dz = wz - worldZ;
    // Rotate so player's current forward heading always points straight UP on radar!
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    return [cx + rx * scale, cy + rz * scale];
  };

  const routePathD = sampledPoints.pts
    .map((pt, idx) => {
      const [sx, sy] = project(pt.x, pt.z);
      return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    })
    .join(' ');

  const [destX, destY] = project(sampledPoints.dest.x, sampledPoints.dest.z);

  // Subtle rotating compass labels around perimeter
  const compassDeg = (-headingRad * 180) / Math.PI;

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="পূর্ণ ২ডি রুট ম্যাপ দেখুন (M)"
      className="group relative w-[92px] h-[92px] sm:w-[138px] sm:h-[138px] md:w-[152px] md:h-[152px] rounded-full bg-[#151a22]/90 border-2 border-white/25 shadow-xl overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-pink-400 transition-transform duration-150 hover:scale-[1.03]"
    >
      <svg viewBox="0 0 140 140" className="w-full h-full">
        <defs>
          <clipPath id="radarClip">
            <circle cx="70" cy="70" r="66" />
          </clipPath>
        </defs>

        <g clipPath="url(#radarClip)">
          {/* Subtle Uttara sector street grid lines */}
          <g
            transform={`rotate(${compassDeg.toFixed(1)} 70 70)`}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          >
            <line x1="-20" y1="35" x2="160" y2="35" />
            <line x1="-20" y1="70" x2="160" y2="70" />
            <line x1="-20" y1="105" x2="160" y2="105" />
            <line x1="35" y1="-20" x2="35" y2="160" />
            <line x1="70" y1="-20" x2="70" y2="160" />
            <line x1="105" y1="-20" x2="105" y2="160" />
            {/* Secondary Dhaka road outlines */}
            <path d="M 10 20 L 130 20 M 20 120 L 125 90" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
          </g>

          {/* Outer road halo & bright magenta route curve (matches attached image!) */}
          <path
            d={routePathD}
            fill="none"
            stroke="rgba(236, 72, 153, 0.28)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={routePathD}
            fill="none"
            stroke="#ec4899"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Destination pin dot when inside radar view */}
          <circle cx={destX} cy={destY} r="5.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />

          {/* Player Directional Pointer Arrow (Pink with crisp white border, matching image!) */}
          <polygon
            points="70,53 79,78 70,73 61,78"
            fill="#ec4899"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Outer circular ring */}
        <circle cx="70" cy="70" r="67" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />

        {/* N / E / S / W Compass Markers */}
        <text x="70" y="15" textAnchor="middle" fill="#f43f5e" fontSize="11" fontWeight="700">
          N
        </text>
        <text x="128" y="74" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="600">
          E
        </text>
        <text x="70" y="133" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="600">
          S
        </text>
        <text x="12" y="74" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="600">
          W
        </text>
      </svg>

      {/* Bottom radar label matching attached image ("Sector 12 / ToguMogu Hub") */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2 sm:bottom-4 text-center leading-tight px-1 sm:px-2">
        <div className="text-[8px] sm:text-[10px] font-semibold text-white/95 drop-shadow">Sector 12</div>
        <div className="hidden sm:block text-[10px] font-medium text-pink-200 drop-shadow">ToguMogu Hub</div>
      </div>
    </button>
  );
};
