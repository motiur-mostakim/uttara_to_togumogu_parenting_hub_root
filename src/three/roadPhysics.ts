import * as THREE from 'three';
import {
  GOL_CHOTTOR_CENTER,
  GOL_CHOTTOR_ISLAND_RADIUS,
  LANDMARK_T,
  SONARGAON_BOULEVARD_Z,
} from '../data/routeData';

export type ObstacleHitKind = 'divider' | 'curb' | 'roundabout' | 'parked';

export interface SplineSample {
  t: number;
  x: number;
  z: number;
  rx: number;
  rz: number;
  tx: number;
  tz: number;
}

export interface StaticBoxCollider {
  cx: number;
  cz: number;
  yaw: number;
  hw: number;
  hl: number;
  kind: ObstacleHitKind;
}

export interface StaticCircleCollider {
  cx: number;
  cz: number;
  radius: number;
  kind: ObstacleHitKind;
}

export interface SatResult {
  hit: boolean;
  pushX: number;
  pushZ: number;
  nx: number;
  nz: number;
  depth: number;
}

// Reusable zero-GC SAT result buffer
export const _satOut: SatResult = { hit: false, pushX: 0, pushZ: 0, nx: 0, nz: 0, depth: 0 };

/**
 * Zero-GC 2D Oriented Bounding Box (OBB vs OBB) Separating Axis Theorem test.
 * Vehicle local forward is (-sin(yaw), -cos(yaw)) and local right is (cos(yaw), -sin(yaw)).
 */
export function testObbOverlap2D(
  ax: number,
  az: number,
  aYaw: number,
  aHw: number,
  aHl: number,
  bx: number,
  bz: number,
  bYaw: number,
  bHw: number,
  bHl: number
): boolean {
  const aFx = -Math.sin(aYaw);
  const aFz = -Math.cos(aYaw);
  const aRx = Math.cos(aYaw);
  const aRz = -Math.sin(aYaw);
  const bFx = -Math.sin(bYaw);
  const bFz = -Math.cos(bYaw);
  const bRx = Math.cos(bYaw);
  const bRz = -Math.sin(bYaw);

  const dx = ax - bx;
  const dz = az - bz;
  const maxR = aHw + aHl + bHw + bHl + 0.15;
  if (dx * dx + dz * dz > maxR * maxR) {
    _satOut.hit = false;
    return false;
  }

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNz = 0;

  for (let axis = 0; axis < 4; axis++) {
    const nx = axis === 0 ? aRx : axis === 1 ? aFx : axis === 2 ? bRx : bFx;
    const nz = axis === 0 ? aRz : axis === 1 ? aFz : axis === 2 ? bRz : bFz;

    const projA = aHw * Math.abs(aRx * nx + aRz * nz) + aHl * Math.abs(aFx * nx + aFz * nz);
    const projB = bHw * Math.abs(bRx * nx + bRz * nz) + bHl * Math.abs(bFx * nx + bFz * nz);
    const dist = dx * nx + dz * nz;
    const overlap = projA + projB - Math.abs(dist);
    if (overlap <= 0) {
      _satOut.hit = false;
      return false;
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dist >= 0 ? 1 : -1;
      bestNx = nx * sign;
      bestNz = nz * sign;
    }
  }

  _satOut.hit = true;
  _satOut.nx = bestNx;
  _satOut.nz = bestNz;
  _satOut.depth = minOverlap;
  _satOut.pushX = bestNx * (minOverlap + 0.04);
  _satOut.pushZ = bestNz * (minOverlap + 0.04);
  return true;
}

/**
 * Zero-GC 2D OBB vs Circle test (exact for roundabouts, bullnoses, and pillars).
 */
export function testObbCircleOverlap2D(
  ax: number,
  az: number,
  aYaw: number,
  aHw: number,
  aHl: number,
  cx: number,
  cz: number,
  radius: number
): boolean {
  const dx = cx - ax;
  const dz = cz - az;
  const maxR = aHw + aHl + radius + 0.2;
  if (dx * dx + dz * dz > maxR * maxR) {
    _satOut.hit = false;
    return false;
  }

  const aFx = -Math.sin(aYaw);
  const aFz = -Math.cos(aYaw);
  const aRx = Math.cos(aYaw);
  const aRz = -Math.sin(aYaw);

  // Transform circle center into OBB local space
  const localR = dx * aRx + dz * aRz;
  const localF = dx * aFx + dz * aFz;

  const clampedR = THREE.MathUtils.clamp(localR, -aHw, aHw);
  const clampedF = THREE.MathUtils.clamp(localF, -aHl, aHl);

  const diffR = localR - clampedR;
  const diffF = localF - clampedF;
  const distSq = diffR * diffR + diffF * diffF;

  if (distSq >= radius * radius) {
    _satOut.hit = false;
    return false;
  }

  let nx: number;
  let nz: number;
  let depth: number;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    // Normal pointing from circle toward OBB (push OBB away from circle)
    const inv = -1 / dist;
    const nLocalR = diffR * inv;
    const nLocalF = diffF * inv;
    nx = nLocalR * aRx + nLocalF * aFx;
    nz = nLocalR * aRz + nLocalF * aFz;
    depth = radius - dist;
  } else {
    // Center of circle is inside OBB; push outward along center-to-center vector
    const cDist = Math.hypot(dx, dz) || 1;
    nx = -dx / cDist;
    nz = -dz / cDist;
    depth = radius + Math.min(aHw, aHl);
  }

  _satOut.hit = true;
  _satOut.nx = nx;
  _satOut.nz = nz;
  _satOut.depth = depth;
  _satOut.pushX = nx * (depth + 0.04);
  _satOut.pushZ = nz * (depth + 0.04);
  return true;
}

/**
 * Helper: Computes the projected half-extent of a rotated vehicle OBB onto an arbitrary unit axis (nx, nz).
 */
function obbExtentAlongAxis(yaw: number, hw: number, hl: number, nx: number, nz: number): number {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  return hw * Math.abs(rx * nx + rz * nz) + hl * Math.abs(fx * nx + fz * nz);
}

export interface RoadColliderWorld {
  staticBoxes: StaticBoxCollider[];
  staticCircles: StaticCircleCollider[];
  doubleRoadSamples: SplineSample[];
}

/**
 * Precomputes ALL physical solid dividers, barriers, U-turn bullnoses, roundabout island,
 * and parked road vehicles matching buildDhakaWorld.ts & buildSector12Corridor.ts 1-to-1!
 */
export function buildRoadColliderWorld(
  getFrameAt: (t: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3) => void
): RoadColliderWorld {
  const staticBoxes: StaticBoxCollider[] = [];
  const staticCircles: StaticCircleCollider[] = [];
  const doubleRoadSamples: SplineSample[] = [];

  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  // 1. Sample Double-Road spline section (Gol Chottor East exit t=0.294 .. Khalpar Mor t=0.628)
  const DR_SAMPLES = 96;
  for (let i = 0; i <= DR_SAMPLES; i++) {
    const t = 0.294 + (i / DR_SAMPLES) * (0.628 - 0.294);
    getFrameAt(t, p, tan, right);
    doubleRoadSamples.push({
      t,
      x: p.x,
      z: p.z,
      rx: right.x,
      rz: right.z,
      tx: tan.x,
      tz: tan.z,
    });
  }

  // 2. AHMED SOFA SARANI CENTRAL MEDIAN DIVIDER (z = +6 .. -236, x = +0.45 ± 0.94)
  //    Stops cleanly before Gol Chottor so traffic flows into the roundabout!
  staticBoxes.push({
    cx: 0.45,
    cz: -115.0,
    yaw: 0,
    hw: 0.95,
    hl: 121.0,
    kind: 'divider',
  });

  // KSRM concrete jersey barriers right beside Metro Station right median (x = 2.4, z = -2.5..-7.5)
  staticBoxes.push({
    cx: 2.4,
    cz: -5.0,
    yaw: 0.08,
    hw: 0.62,
    hl: 3.7,
    kind: 'divider',
  });

  // 3. GOL CHOTTOR ROUNDABOUT CENTER ISLAND (Exact radius 19.5m + 0.35m striped curb = 19.85m!)
  staticCircles.push({
    cx: GOL_CHOTTOR_CENTER.x,
    cz: GOL_CHOTTOR_CENTER.z,
    radius: GOL_CHOTTOR_ISLAND_RADIUS + 0.35,
    kind: 'roundabout',
  });

  // 4. DOUBLE-ROAD KHALPAR U-TURN BULLNOSE END-CAPS (t = 0.5145 & t = 0.5555, radius = 2.15m)
  for (const endT of [0.5145, 0.5555]) {
    getFrameAt(endT, p, tan, right);
    staticCircles.push({
      cx: p.x + right.x * 1.1,
      cz: p.z + right.z * 1.1,
      radius: 2.18,
      kind: 'divider',
    });
  }

  // 5. STATIC PARKED ROAD VEHICLES ON THE ASPHALT (Khalpar U-Turn yellow truck, silver van, Mosque sedan, Rupayan Leguna)
  getFrameAt(LANDMARK_T.rupayanCity, p, tan, right);
  const rupayanYaw = Math.atan2(tan.x, tan.z);
  // Yellow cargo truck at Khalpar U-Turn
  staticBoxes.push({
    cx: p.x + tan.x * 2.5 + right.x * 6.8,
    cz: p.z + tan.z * 2.5 + right.z * 6.8,
    yaw: rupayanYaw - Math.PI * 0.62,
    hw: 1.05,
    hl: 2.45,
    kind: 'parked',
  });
  // Silver Noah van near Khalpar U-Turn
  staticBoxes.push({
    cx: p.x - tan.x * 4.5 + right.x * 8.4,
    cz: p.z - tan.z * 4.5 + right.z * 8.4,
    yaw: rupayanYaw + Math.PI * 0.96,
    hw: 0.98,
    hl: 2.25,
    kind: 'parked',
  });
  // Parked Leguna on left edge of Rupayan stand
  staticBoxes.push({
    cx: p.x + tan.x * 7.8 - right.x * 8.4,
    cz: p.z + tan.z * 7.8 - right.z * 8.4,
    yaw: rupayanYaw + 0.08,
    hw: 0.96,
    hl: 2.12,
    kind: 'parked',
  });

  // Silver sedan on right carriageway beside Khalpar Grand Mosque
  getFrameAt(LANDMARK_T.khalparBridge, p, tan, right);
  const canalAngle = Math.atan2(tan.x, tan.z);
  staticBoxes.push({
    cx: p.x - tan.x * 4.0 + right.x * 7.8,
    cz: p.z - tan.z * 4.0 + right.z * 7.8,
    yaw: canalAngle + Math.PI,
    hw: 0.98,
    hl: 2.25,
    kind: 'parked',
  });

  // 6. SECTOR 12 SONARGAON JANAPATH DIVIDED BOULEVARD CENTRAL MEDIANS (zC = -274.0)
  //    Leaves BOTH real U-Turn openings (X = 682..704 & X = 852..884) 100% open & drivable!
  const zC = SONARGAON_BOULEVARD_Z;

  // (a) Yellow-Green WALTON Steel Median Barriers (X = 502 .. 534.5)
  staticBoxes.push({
    cx: 518.2,
    cz: zC,
    yaw: Math.PI / 2,
    hw: 0.34,
    hl: 16.4,
    kind: 'divider',
  });

  // (b) Concrete Tree-Planter Median 1 (X = 538 .. 682, width 2.24m along Z)
  staticBoxes.push({
    cx: 610.0,
    cz: zC,
    yaw: Math.PI / 2,
    hw: 1.15,
    hl: 72.1,
    kind: 'divider',
  });

  // (c) Concrete Tree-Planter Median 2 (X = 704 .. 852, width 2.24m along Z)
  staticBoxes.push({
    cx: 778.0,
    cz: zC,
    yaw: Math.PI / 2,
    hw: 1.15,
    hl: 74.1,
    kind: 'divider',
  });

  // (d) Concrete Tree-Planter Median 3 (X = 884 .. 924, east of Main U-Turn)
  staticBoxes.push({
    cx: 904.0,
    cz: zC,
    yaw: Math.PI / 2,
    hw: 1.15,
    hl: 20.1,
    kind: 'divider',
  });

  return { staticBoxes, staticCircles, doubleRoadSamples };
}

export interface RoadResolveResult {
  x: number;
  z: number;
  hit: boolean;
  hitKind: ObstacleHitKind;
  nx: number;
  nz: number;
  depth: number;
}

const _roadOut: RoadResolveResult = {
  x: 0,
  z: 0,
  hit: false,
  hitKind: 'curb',
  nx: 0,
  nz: 0,
  depth: 0,
};

/**
 * Enforces STRICT 100% solid road containment + zero-clipping against EVERY divider, curb,
 * Gol Chottor island, U-turn bullnose, and parked road vehicle!
 * Runs fast with zero heap allocations inside each physics sub-step.
 */
export function resolveStrictRoadAndObstacles(
  world: RoadColliderWorld,
  inX: number,
  inZ: number,
  yaw: number,
  hw: number,
  hl: number
): RoadResolveResult {
  let x = inX;
  let z = inZ;
  let hit = false;
  let hitKind: ObstacleHitKind = 'curb';
  let bestNx = 0;
  let bestNz = 0;
  let maxDepth = 0;

  const recordHit = (kind: ObstacleHitKind, nx: number, nz: number, depth: number) => {
    hit = true;
    if (depth >= maxDepth) {
      maxDepth = depth;
      hitKind = kind;
      bestNx = nx;
      bestNz = nz;
    }
  };

  // --- PASS 1: STATIC SOLID BOXES (Ahmed Sofa median, Walton barriers, Sector 12 tree medians, parked cars) ---
  for (let i = 0; i < world.staticBoxes.length; i++) {
    const b = world.staticBoxes[i];
    if (testObbOverlap2D(x, z, yaw, hw, hl, b.cx, b.cz, b.yaw, b.hw, b.hl)) {
      x += _satOut.pushX;
      z += _satOut.pushZ;
      recordHit(b.kind, _satOut.nx, _satOut.nz, _satOut.depth);
    }
  }

  // --- PASS 2: STATIC SOLID CIRCLES (Gol Chottor inner roundabout island & Khalpar U-Turn bullnoses) ---
  for (let i = 0; i < world.staticCircles.length; i++) {
    const c = world.staticCircles[i];
    if (testObbCircleOverlap2D(x, z, yaw, hw, hl, c.cx, c.cz, c.radius)) {
      x += _satOut.pushX;
      z += _satOut.pushZ;
      recordHit(c.kind, _satOut.nx, _satOut.nz, _satOut.depth);
    }
  }

  // --- PASS 3: DOUBLE-ROAD CENTRAL MEDIAN + STRICT OUTER ASPHALT CURB CONTAINMENT BY ROAD ZONE ---
  const dxGc = x - GOL_CHOTTOR_CENTER.x;
  const dzGc = z - GOL_CHOTTOR_CENTER.z;
  const distGc = Math.hypot(dxGc, dzGc);

  // Identify which road zone the vehicle occupies so asphalt borders are 100% exact with ZERO off-road escape!
  if (x >= 488) {
    // ZONE 4: Sector 12 Sonargaon Janapath Divided Boulevard (X = 488..914, Z = -286.3 .. -261.7)
    const extZ = obbExtentAlongAxis(yaw, hw, hl, 0, 1);
    const extX = obbExtentAlongAxis(yaw, hw, hl, 1, 0);
    const minZ = SONARGAON_BOULEVARD_Z - 12.25 + extZ;
    const maxZ = SONARGAON_BOULEVARD_Z + 12.25 - extZ;
    if (z < minZ) {
      const pen = minZ - z;
      z = minZ;
      recordHit('curb', 0, 1, pen);
    } else if (z > maxZ) {
      const pen = z - maxZ;
      z = maxZ;
      recordHit('curb', 0, -1, pen);
    }
    const maxX = 914 - extX;
    if (x > maxX) {
      const pen = x - maxX;
      x = maxX;
      recordHit('curb', -1, 0, pen);
    }
  } else if (x >= 56 && distGc >= 36.5) {
    // ZONE 3: Wide Double Road (Gol Chottor East Exit -> Fire Service -> BRTA -> Rupayan -> Khalpar Mosque -> Khalpar Mor)
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const samples = world.doubleRoadSamples;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const dSq = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const s = samples[bestIdx];
    const offX = x - s.x;
    const offZ = z - s.z;
    const lat = offX * s.rx + offZ * s.rz;
    const extLat = obbExtentAlongAxis(yaw, hw, hl, s.rx, s.rz);

    // (a) SOLID Double-Road Wide Grassy Tree-Lined Central Median (lat ∈ [-1.18, +3.38])
    //     Opens cleanly ONLY at Khalpar U-Turn (t ∈ (0.514, 0.556)) & Khalpar Mor (t > 0.608)!
    const hasDoubleMedian =
      (s.t >= 0.296 && s.t <= 0.514) || (s.t >= 0.556 && s.t <= 0.608);
    if (hasDoubleMedian) {
      const medMin = -1.18 - extLat;
      const medMax = 3.38 + extLat;
      if (lat > medMin && lat < medMax) {
        const medCenter = 1.1;
        if (lat < medCenter) {
          const pen = lat - medMin;
          x -= s.rx * (pen + 0.04);
          z -= s.rz * (pen + 0.04);
          recordHit('divider', -s.rx, -s.rz, pen);
        } else {
          const pen = medMax - lat;
          x += s.rx * (pen + 0.04);
          z += s.rz * (pen + 0.04);
          recordHit('divider', s.rx, s.rz, pen);
        }
      }
    }

    // (b) STRICT Outer Left & Right Asphalt Curbs of Double Road ([-9.9, +12.45])
    const updatedLat = (x - s.x) * s.rx + (z - s.z) * s.rz;
    const minLat = -9.9 + extLat;
    const maxLat = 12.45 - extLat;
    if (updatedLat < minLat) {
      const pen = minLat - updatedLat;
      x += s.rx * (pen + 0.03);
      z += s.rz * (pen + 0.03);
      recordHit('curb', s.rx, s.rz, pen);
    } else if (updatedLat > maxLat) {
      const pen = updatedLat - maxLat;
      x -= s.rx * (pen + 0.03);
      z -= s.rz * (pen + 0.03);
      recordHit('curb', -s.rx, -s.rz, pen);
    }
  } else if (z > -246 && x < 42) {
    // ZONE 1: Ahmed Sofa Sarani (Uttara North Metro Station -> Portal Overpass -> Gol Chottor Approach)
    const extX = obbExtentAlongAxis(yaw, hw, hl, 1, 0);
    const extZ = obbExtentAlongAxis(yaw, hw, hl, 0, 1);
    const minX = -9.05 + extX;
    const maxX = 9.05 - extX;
    if (x < minX) {
      const pen = minX - x;
      x = minX;
      recordHit('curb', 1, 0, pen);
    } else if (x > maxX) {
      const pen = x - maxX;
      x = maxX;
      recordHit('curb', -1, 0, pen);
    }
    const maxZ = 6.5 - extZ;
    if (z > maxZ) {
      const pen = z - maxZ;
      z = maxZ;
      recordHit('curb', 0, -1, pen);
    }
  } else {
    // ZONE 2: Gol Chottor Roundabout Outer Asphalt Ring Boundary (radius 39.2m)
    // Open seamlessly at the South mouth (connecting to Ahmed Sofa Sarani) & East mouth (connecting to Double Road)!
    const inSouthMouth = x >= -9.2 && x <= 9.2 && z > GOL_CHOTTOR_CENTER.z + 18;
    const inEastMouth = x > GOL_CHOTTOR_CENTER.x + 28 && z >= -284.2 && z <= -261.2;

    if (!inSouthMouth && !inEastMouth && distGc > 0.01) {
      const radNx = dxGc / distGc;
      const radNz = dzGc / distGc;
      const extRad = obbExtentAlongAxis(yaw, hw, hl, radNx, radNz);
      const maxOuterR = 39.2 - extRad;
      if (distGc > maxOuterR) {
        const pen = distGc - maxOuterR;
        x = GOL_CHOTTOR_CENTER.x + radNx * maxOuterR;
        z = GOL_CHOTTOR_CENTER.z + radNz * maxOuterR;
        recordHit('curb', -radNx, -radNz, pen);
      }
    }
  }

  _roadOut.x = x;
  _roadOut.z = z;
  _roadOut.hit = hit;
  _roadOut.hitKind = hitKind;
  _roadOut.nx = bestNx;
  _roadOut.nz = bestNz;
  _roadOut.depth = maxDepth;
  return _roadOut;
}
