import * as THREE from 'three';
import { GOL_CHOTTOR_CENTER, GOL_CHOTTOR_ISLAND_RADIUS } from '../data/routeData';
import { DhakaTextureLibrary } from './textures';
import { createCarModel, createLegunaModel, createRickshawModel } from './vehicles';

export interface LandmarkBuildResult {
  group: THREE.Group;
  clonedTextures: THREE.Texture[];
}

/**
 * Helper: Builds a curved elevated MRT Line-6 concrete viaduct deck (box girder + side parapets + catenary masts)
 * sweeping over the Gol Chottor roundabout — matching the 3 real Google Street View photos!
 */
function buildCurvedViaductBranch(
  points: THREE.Vector3[],
  deckWidth: number,
  pierFractions: number[],
  concreteMat: THREE.MeshStandardMaterial,
  concreteDarkMat: THREE.MeshStandardMaterial,
  pierPosterMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const segs = 36;
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  // Build continuous curved concrete box-girder ribbon (top, bottom, left side, right side)
  const halfW = deckWidth * 0.5;
  const deckH = 1.75;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tan).normalize();
    right.crossVectors(tan, up).normalize();

    const lx = p.x - right.x * halfW;
    const lz = p.z - right.z * halfW;
    const rx = p.x + right.x * halfW;
    const rz = p.z + right.z * halfW;

    // 4 corners per slice: 0=BL, 1=TL, 2=TR, 3=BR
    positions.push(
      lx, p.y - deckH, lz,
      lx, p.y, lz,
      rx, p.y, rz,
      rx, p.y - deckH, rz
    );

    if (i < segs) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // Left wall
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      // Top deck
      indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      // Right wall
      indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      // Underside soffit (prominently visible from street level beneath the roundabout!)
      indices.push(a + 3, a, b + 3, a, b, b + 3);
    }
  }

  const girderGeo = new THREE.BufferGeometry();
  girderGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  girderGeo.setIndex(indices);
  girderGeo.computeVertexNormals();
  const girderMesh = new THREE.Mesh(girderGeo, concreteMat);
  girderMesh.castShadow = true;
  girderMesh.receiveShadow = true;
  g.add(girderMesh);

  // Overhead catenary steel power masts along viaduct edge (signature Street View silhouette!)
  for (let m = 1; m < 7; m++) {
    const t = m / 7;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tan).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    const mast = new THREE.Group();
    mast.position.set(p.x, p.y, p.z);
    mast.rotation.y = yaw;

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), metalMat);
    post.position.set(-halfW + 0.25, 1.9, 0);
    mast.add(post);

    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, deckWidth * 0.72, 6), metalMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(-halfW + 0.25 + deckWidth * 0.36, 3.55, 0);
    mast.add(boom);

    g.add(mast);
  }

  // Tall Concrete Flared Y-Piers supporting the viaduct (with Dhaka posters wrapped on the lower shaft!)
  for (const frac of pierFractions) {
    curve.getPointAt(frac, p);
    curve.getTangentAt(frac, tan).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const pierTopY = p.y - deckH;
    const shaftH = Math.max(3, pierTopY - 2.1);

    const pier = new THREE.Group();
    pier.position.set(p.x, 0, p.z);
    pier.rotation.y = yaw;

    // Lower poster-covered shaft (exact Street View detail!)
    const posterH = Math.min(3.8, shaftH * 0.45);
    const lowerShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.16, posterH, 10),
      pierPosterMat
    );
    lowerShaft.position.y = posterH * 0.5;
    lowerShaft.castShadow = true;
    lowerShaft.receiveShadow = true;
    pier.add(lowerShaft);

    // Upper clean weathered concrete shaft
    const upperH = Math.max(1.2, shaftH - posterH);
    const upperShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.08, upperH, 10),
      concreteMat
    );
    upperShaft.position.y = posterH + upperH * 0.5;
    upperShaft.castShadow = true;
    pier.add(upperShaft);

    // Flared concrete pier hammerhead cap (Y-head supporting the box girder!)
    const capTaper = new THREE.Mesh(
      new THREE.CylinderGeometry(deckWidth * 0.48, 1.12, 1.75, 4),
      concreteDarkMat
    );
    capTaper.rotation.y = Math.PI / 4;
    capTaper.scale.set(1.05, 1, 0.52);
    capTaper.position.y = shaftH + 0.85;
    capTaper.castShadow = true;
    pier.add(capTaper);

    const capTop = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth * 0.88, 0.65, 2.2),
      concreteDarkMat
    );
    capTop.position.y = pierTopY - 0.12;
    pier.add(capTop);

    g.add(pier);
  }

  return g;
}

/**
 * Helper: Builds a grazing black-and-white cow (seen right on the Gol Chottor grass in Street View photo 2!).
 */
function createGrazingCow(): THREE.Group {
  const cow = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.65), blackMat);
  body.position.set(0, 0.96, 0);
  body.castShadow = true;
  cow.add(body);

  // White belly patch
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.36, 0.78), whiteMat);
  patch.position.set(0, 0.84, 0.05);
  cow.add(patch);

  // Lowered grazing head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.62), blackMat);
  head.position.set(0, 0.56, 0.96);
  head.rotation.x = 0.52;
  cow.add(head);

  // 4 legs
  for (const [lx, lz] of [
    [-0.24, -0.58],
    [0.24, -0.58],
    [-0.24, 0.54],
    [0.24, 0.54],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.68, 6), whiteMat);
    leg.position.set(lx, 0.34, lz);
    cow.add(leg);
  }
  return cow;
}

/**
 * 0. AUTHENTIC UTTARA NORTH METRO STATION + UNDERPASS + EXIT RICKSHAW STAND + PORTAL OVERPASS
 * Exact 1-to-1 Street View match for Photos 1, 2, 3 & 4 along Ahmed Sofa Sarani (x = 0, z = +10 to -216):
 * - Photo 1 (z = 0..-24): Red-brick Uttara North portal with white "উত্তরা উত্তর [MRT] Uttara North" fascia,
 *   curved green-edged steel truss roof, twin green-roofed pedestrian escalators, flared piers (P31 + green Exhibition sign).
 * - Photo 2 (z = -24..-102): 78m shadowed underpass with coffered waffle concrete ceiling beams,
 *   flag-mural median columns, and continuous stainless-steel silver guard railings along black-white curb.
 * - Photo 3 (z = -102..-156): Station north exit (শেষ মাথা) with concrete utility block walls on right,
 *   twin parallel elevated MRT viaducts with open sky strip overhead, and bustling Dhaka rickshaw stand on left!
 * - Photo 4 (z = -156..-216): Wide 3-column concrete portal-frame overpass (Pier P37 + dense parallel I-girders overhead),
 *   sandy left shoulder + Arab Ali Member Road side street + median palms heading straight into Gol Chottor!
 */
export function buildUttaraNorthStationCorridor(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.88, metalness: 0.04 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x9c968a, roughness: 0.9, metalness: 0.04 });
  const concreteLightMat = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.85, metalness: 0.04 });
  const redBrickMat = new THREE.MeshStandardMaterial({ map: textures.fireServiceBrick, roughness: 0.86 });
  const greenCanopyMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52, metalness: 0.15 });
  const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.55 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.55 });
  const pierPosterMat = new THREE.MeshStandardMaterial({ map: textures.viaductPierPosters, roughness: 0.78 });

  // Helper: Flared Concrete MRT Viaduct Pier
  const makeFlaredPier = (x: number, z: number, height: number, withPosters = false): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    const shaftH = height - 2.4;
    if (withPosters) {
      const lowH = Math.min(3.4, shaftH * 0.45);
      const low = new THREE.Mesh(new THREE.BoxGeometry(1.75, lowH, 1.75), pierPosterMat);
      low.position.y = lowH * 0.5;
      low.castShadow = true;
      p.add(low);
      const hiH = shaftH - lowH;
      const hi = new THREE.Mesh(new THREE.BoxGeometry(1.72, hiH, 1.72), concreteMat);
      hi.position.y = lowH + hiH * 0.5;
      hi.castShadow = true;
      p.add(hi);
    } else {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.85, shaftH, 1.85), concreteMat);
      shaft.position.y = shaftH * 0.5;
      shaft.castShadow = true;
      p.add(shaft);
    }
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.35, 2.0, 4), concreteDarkMat);
    flare.rotation.y = Math.PI / 4;
    flare.scale.set(1.2, 1, 0.72);
    flare.position.y = shaftH + 0.95;
    p.add(flare);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.7, 2.4), concreteDarkMat);
    cap.position.y = height - 0.25;
    p.add(cap);
    return p;
  };

  // =========================================================================
  // PHOTO 1: IN FRONT OF UTTARA NORTH METRO STATION (z = +8 to -24)
  // =========================================================================
  // Twin approaching elevated viaduct decks leading into the station portal (z = +18 to -24)
  for (const vx of [-8.8, 1.2]) {
    const appDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.7, 42), concreteMat);
    appDeck.position.set(vx, 11.4, -3);
    appDeck.castShadow = true;
    g.add(appDeck);
    // Underside dark shadow soffit trim
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 42), concreteDarkMat);
    soffit.position.set(vx, 10.48, -3);
    g.add(soffit);
  }
  // Third far-right curving spur viaduct visible on right side of Photo 1!
  const rightSpurDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.65, 36), concreteMat);
  rightSpurDeck.position.set(12.2, 11.2, -8);
  rightSpurDeck.rotation.y = -0.22;
  g.add(rightSpurDeck);

  // Foreground massive flared viaduct piers right in front of the station (x = -9.6 left, x = +0.5 Pier P31 right median!)
  g.add(makeFlaredPier(-9.6, -13.5, 10.6, true));
  g.add(makeFlaredPier(0.6, -13.5, 10.6, false));
  g.add(makeFlaredPier(11.6, -15.0, 10.4, false));

  // Crisp Green "↑ মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র" roadside sign right beside Pier P31 (exact Photo 1 detail!)
  const p31SignGroup = new THREE.Group();
  p31SignGroup.position.set(2.15, 0.32, -10.8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
  for (const px of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6), poleMat);
    post.position.set(px, 1.4, 0);
    p31SignGroup.add(post);
  }
  const p31SignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 1.05, 0.1),
    new THREE.MeshStandardMaterial({ map: textures.metroExDirectionSign, roughness: 0.36 })
  );
  p31SignBoard.position.set(0, 2.35, 0);
  p31SignGroup.add(p31SignBoard);
  g.add(p31SignGroup);

  // KSRM concrete jersey barriers on right median foreground (Photo 1 detail!)
  const ksrmWhiteMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.85 });
  const ksrmRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 });
  for (let b = 0; b < 3; b++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 2.2), b === 0 ? ksrmRedMat : ksrmWhiteMat);
    blk.position.set(2.4, 0.55, -2.5 - b * 2.5);
    blk.rotation.y = 0.08;
    g.add(blk);
  }

  // UTTARA NORTH METRO STATION FRONT PORTAL (z = -24)
  // Off-white horizontal station name beam directly spanning over our lane: "উত্তরা উত্তর [MRT] Uttara North"
  const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(22.8, 1.55, 1.4), concreteLightMat);
  portalBeam.position.set(0.2, 7.65, -24.0);
  portalBeam.castShadow = true;
  g.add(portalBeam);

  // Crisp sign face centered squarely over our driving lane (x = -4.5) AND across full concourse!
  const portalSignMat = new THREE.MeshStandardMaterial({
    map: textures.uttaraNorthPortalSign,
    roughness: 0.36,
  });
  const portalSignMesh = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.45, 0.16), [
    concreteLightMat,
    concreteLightMat,
    concreteLightMat,
    concreteLightMat,
    portalSignMat,
    portalSignMat,
  ]);
  portalSignMesh.position.set(-4.6, 7.65, -23.25);
  g.add(portalSignMesh);

  // Terracotta-orange & raw concrete upper station concourse wall (matching real Uttara North photo!)
  const terracottaWallMat = new THREE.MeshStandardMaterial({ color: 0xc25e32, roughness: 0.82 });
  const redRoofFasciaMat = new THREE.MeshStandardMaterial({ color: 0xc83737, roughness: 0.48, metalness: 0.14 });
  const louverMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72, metalness: 0.18 });
  const plazaTileMat = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.86 });
  const concourseGlassMat = new THREE.MeshStandardMaterial({
    color: 0x7aa2c4,
    roughness: 0.16,
    metalness: 0.65,
  });

  const brickFascia = new THREE.Mesh(new THREE.BoxGeometry(22.4, 4.1, 2.2), terracottaWallMat);
  brickFascia.position.set(0.2, 10.45, -24.4);
  brickFascia.castShadow = true;
  g.add(brickFascia);

  for (const wx of [-8.0, -6.2, -3.0, -1.0, 3.2, 6.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.2), concourseGlassMat);
    win.position.set(wx, 10.1, -23.25);
    g.add(win);
  }

  // Iconic Curved Steel Truss Station Roof Canopy with RED upper trim & GREEN lower eave (exact real photo!)
  const stationRoof = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.85, 82), redRoofFasciaMat);
  stationRoof.position.set(0.2, 16.3, -63.0);
  stationRoof.castShadow = true;
  g.add(stationRoof);

  // Lower sloped GREEN canopy eaves running along BOTH sides of the station concourse!
  for (const sideX of [-13.4, 13.8]) {
    const greenEave = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 82), greenCanopyMat);
    greenEave.position.set(sideX, 14.55, -63.0);
    greenEave.rotation.z = sideX < 0 ? 0.26 : -0.26;
    g.add(greenEave);

    const redUpperLip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 82), redRoofFasciaMat);
    redUpperLip.position.set(sideX + (sideX < 0 ? 0.5 : -0.5), 16.45, -63.0);
    g.add(redUpperLip);

    // Diagonal white/cream steel V-trusses under the overhanging green/red roof
    for (let tz = -26; tz >= -100; tz -= 5.2) {
      const vStrutA = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.35, 6), whiteSteelMat);
      vStrutA.position.set(sideX + (sideX < 0 ? 0.85 : -0.85), 15.1, tz);
      vStrutA.rotation.x = 0.42;
      g.add(vStrutA);
      const vStrutB = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.35, 6), whiteSteelMat);
      vStrutB.position.set(sideX + (sideX < 0 ? 0.85 : -0.85), 15.1, tz - 1.6);
      vStrutB.rotation.x = -0.42;
      g.add(vStrutB);
    }
  }

  // Green & red architectural fascia edge across the front & back portals
  const greenTrimFront = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.65, 0.85), greenCanopyMat);
  greenTrimFront.position.set(0.2, 15.1, -22.9);
  g.add(greenTrimFront);
  const redTrimFront = new THREE.Mesh(new THREE.BoxGeometry(26.8, 0.58, 0.9), redRoofFasciaMat);
  redTrimFront.position.set(0.2, 16.4, -22.8);
  g.add(redTrimFront);
  const greenTrimBack = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.65, 0.85), greenCanopyMat);
  greenTrimBack.position.set(0.2, 15.1, -103.1);
  g.add(greenTrimBack);

  // White diagonal tubular steel roof truss struts visible under the front canopy overhang!
  for (let tx = -10.5; tx <= 10.5; tx += 3.5) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 6), whiteSteelMat);
    strut.position.set(tx, 14.0, -23.8);
    strut.rotation.z = tx < 0 ? 0.38 : -0.38;
    g.add(strut);
  }

  // Wide Grey-Tiled Pedestrian Exit Plaza at the foot of the Left Metro Exit Stairs (exact real photo!)
  const exitPlaza = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 24.0), plazaTileMat);
  exitPlaza.position.set(-14.6, 0.12, -5.0);
  exitPlaza.receiveShadow = true;
  g.add(exitPlaza);

  // Subtle tile grid lines along the grey pedestrian plaza
  const groutMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.92 });
  for (let gz = -16; gz <= 6; gz += 2.2) {
    const grout = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.02, 0.06), groutMat);
    grout.position.set(-14.6, 0.245, gz);
    g.add(grout);
  }
  // Tactile yellow pedestrian strip along the exit plaza curb
  const tactileStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.03, 21.0),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78 })
  );
  tactileStrip.position.set(-10.65, 0.25, -5.0);
  g.add(tactileStrip);

  // Twin Covered Pedestrian Entry/Exit Escalators & Stepped Stairways on LEFT (x = -15.2) & RIGHT (x = +15.2)
  for (const side of [-1, 1]) {
    const escGroup = new THREE.Group();
    escGroup.position.set(side === -1 ? -15.2 : 15.2, 0, -20.5);

    // Concrete base ramp spine & raw concrete side parapets
    const stairRamp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.58, 18.2), concreteLightMat);
    stairRamp.position.set(0, 3.62, 0);
    stairRamp.rotation.x = -0.34;
    stairRamp.castShadow = true;
    stairRamp.receiveShadow = true;
    escGroup.add(stairRamp);

    for (const px of [-1.85, 1.85]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 18.2), concreteMat);
      parapet.position.set(px, 4.22, 0);
      parapet.rotation.x = -0.34;
      escGroup.add(parapet);
    }

    // Visible concrete steps along the ramp (18 real treads so commuter visibly walks step-by-step!)
    const stepCount = 18;
    for (let s = 0; s < stepCount; s++) {
      const frac = s / (stepCount - 1);
      const sz = -7.6 + frac * 15.8;
      const sy = 6.32 - frac * 5.75;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.28, 0.92), concreteLightMat);
      tread.position.set(0, sy, sz);
      tread.receiveShadow = true;
      escGroup.add(tread);
    }

    // Supporting concrete piers beneath the staircase
    for (const [pz, ph] of [
      [-6.0, 5.6],
      [-1.0, 3.9],
      [4.0, 2.2],
    ]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, ph, 1.15), concreteMat);
      pier.position.set(0, ph * 0.5, pz);
      pier.castShadow = true;
      escGroup.add(pier);
    }

    // Arched bright EMERALD-GREEN sheet-metal staircase canopy roof!
    const escRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.38, 19.0, 12, 1, true, -Math.PI / 2, Math.PI),
      greenCanopyMat
    );
    escRoof.rotation.z = Math.PI / 2;
    escRoof.rotation.y = Math.PI / 2;
    escRoof.rotation.x = -0.34;
    escRoof.position.set(0, 6.45, 0);
    escGroup.add(escRoof);

    // Diagonal white/cream steel V-truss posts on BOTH sides supporting the green arched roof (exact photo detail!)
    for (const tx of [-1.78, 1.78]) {
      for (let ez = -7.2; ez <= 7.2; ez += 2.4) {
        const hOff = -ez * Math.sin(0.34);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.55, 6), whiteSteelMat);
        post.position.set(tx, 5.25 + hOff, ez);
        post.rotation.x = 0.26;
        escGroup.add(post);

        const diag = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.65, 6), whiteSteelMat);
        diag.position.set(tx, 5.25 + hOff, ez + 1.0);
        diag.rotation.x = -0.45;
        escGroup.add(diag);
      }
    }

    // Ground-level green arched entry/exit canopy hood at the foot of the stairs
    const entryHood = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.35, 4.2, 12, 1, true, -Math.PI / 2, Math.PI),
      greenCanopyMat
    );
    entryHood.rotation.z = Math.PI / 2;
    entryHood.rotation.y = Math.PI / 2;
    entryHood.position.set(0, 3.05, 9.6);
    escGroup.add(entryHood);

    // Overhead connecting walkway bridge from top of left staircase into the Metro concourse!
    if (side === -1) {
      const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.65, 4.4), concreteMat);
      skyBridge.position.set(2.4, 6.75, -9.2);
      escGroup.add(skyBridge);
      const skyRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 4.8), greenCanopyMat);
      skyRoof.position.set(2.4, 9.6, -9.2);
      escGroup.add(skyRoof);
    }

    g.add(escGroup);
  }

  // =========================================================================
  // PHOTO 2: DIRECTLY UNDERNEATH UTTARA NORTH METRO STATION (z = -24 to -102)
  // =========================================================================
  const underpassLen = 78;
  const underpassMidZ = -63;

  // Main overhead concourse deck slab creating the real shadowed underpass tunnel
  const underpassSlab = new THREE.Mesh(new THREE.BoxGeometry(24.5, 1.35, underpassLen), concreteMat);
  underpassSlab.position.set(0.2, 8.2, underpassMidZ);
  underpassSlab.castShadow = true;
  underpassSlab.receiveShadow = true;
  g.add(underpassSlab);

  // Upper solid concourse enclosure walls: vibrant terracotta-orange stucco + concrete structural pilasters & multi-pane windows (exact real photo!)
  for (const sx of [-11.8, 12.2]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.4, underpassLen), terracottaWallMat);
    sideWall.position.set(sx, 11.75, underpassMidZ);
    g.add(sideWall);

    // Concrete horizontal spandrel beams (lower & upper framing of the terracotta bays)
    for (const by of [9.0, 13.75, 14.55]) {
      const spandrel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, underpassLen), concreteLightMat);
      spandrel.position.set(sx, by, underpassMidZ);
      g.add(spandrel);
    }

    // Raw concrete vertical structural pilasters & wide glazed windows / horizontal louvers every 7.2m!
    for (let bz = -25; bz >= -100; bz -= 7.2) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.1, 1.15), concreteLightMat);
      pilaster.position.set(sx, 11.7, bz);
      g.add(pilaster);

      if (bz > -98) {
        const bayMidZ = bz - 3.6;
        const winOutX = sx < 0 ? sx - 0.52 : sx + 0.52;
        const bayWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 5.4), concourseGlassMat);
        bayWin.position.set(winOutX, 11.35, bayMidZ);
        g.add(bayWin);

        // Alternating horizontal cream louver bands like the real station concourse
        if (Math.round(Math.abs(bz) / 7.2) % 2 === 0) {
          const louver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 5.35), louverMat);
          louver.position.set(winOutX, 11.95, bayMidZ);
          g.add(louver);
        }
      }
    }
  }

  // COFFERED / WAFFLE CONCRETE CEILING BEAMS (exact Photo 2 overhead architectural grid!)
  for (let cz = -26; cz >= -100; cz -= 6.5) {
    const transBeam = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.85, 0.65), concreteDarkMat);
    transBeam.position.set(0.2, 7.18, cz);
    g.add(transBeam);
  }
  for (const lx of [-10.2, -6.6, -3.0, 0.6, 4.4, 8.2, 11.4]) {
    const longRib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.68, underpassLen), concreteDarkMat);
    longRib.position.set(lx, 7.26, underpassMidZ);
    g.add(longRib);
  }

  // Massive square station columns along RIGHT median (with Photo 2 Bangladesh flag mosaic mural!) & LEFT sidewalk edge
  const muralMat = new THREE.MeshStandardMaterial({
    map: textures.stationColumnFlagMural,
    roughness: 0.65,
  });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });

  for (let pz = -26; pz >= -100; pz -= 14.5) {
    // Central median square column (right edge of our lane!)
    const medCol = new THREE.Mesh(new THREE.BoxGeometry(1.75, 7.4, 1.75), concreteMat);
    medCol.position.set(0.5, 3.7, pz);
    medCol.castShadow = true;
    medCol.receiveShadow = true;
    g.add(medCol);

    // Green & Red Bangladesh Flag Mosaic Mural painted on the side facing our lane (exact Photo 2!)
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.55), muralMat);
    mural.position.set(-0.39, 3.35, pz);
    mural.rotation.y = -Math.PI / 2;
    g.add(mural);

    // Left sidewalk column with subtle red base accent (visible on far-left of Photo 2!)
    const leftCol = new THREE.Mesh(new THREE.BoxGeometry(1.55, 7.4, 1.55), concreteMat);
    leftCol.position.set(-10.4, 3.7, pz);
    leftCol.castShadow = true;
    g.add(leftCol);

    const redBase = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.6, 1.62), redAccentMat);
    redBase.position.set(-10.4, 0.85, pz);
    g.add(redBase);

    // Far-right sidewalk column across oncoming lane
    const rightCol = new THREE.Mesh(new THREE.BoxGeometry(1.55, 7.4, 1.55), concreteMat);
    rightCol.position.set(11.4, 3.7, pz);
    g.add(rightCol);
  }

  // CONTINUOUS SILVER STAINLESS-STEEL MEDIAN GUARD RAILINGS (Photos 1, 2 & 3 — z = +8 to -130!)
  const railLen = 138;
  const railMidZ = -61;
  for (const rx of [-0.62, 1.52]) {
    for (const ry of [1.28, 0.92, 0.56]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, railLen, 6), stainlessMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(rx, ry, railMidZ);
      g.add(pipe);
    }
  }
  // Instanced vertical stainless-steel railing pickets (ultra-fast draw call!)
  const picketGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.98, 5);
  const picketRows = 110;
  const picketInst = new THREE.InstancedMesh(picketGeo, stainlessMat, picketRows * 2);
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < picketRows; i++) {
    const pz = 7.5 - (i / (picketRows - 1)) * 136;
    for (const rx of [-0.62, 1.52]) {
      dummy.position.set(rx, 0.84, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      picketInst.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  picketInst.instanceMatrix.needsUpdate = true;
  picketInst.computeBoundingSphere();
  g.add(picketInst);

  // =========================================================================
  // PHOTO 3: STATION NORTH EXIT / LAST END ("মেট্রো স্টেশনের শেষ মাথা", z = -102 to -158)
  // =========================================================================
  // Light-grey/cream Concrete Station Utility Block Wall along right median (exact Photo 3 right foreground!)
  const utilWall1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.4, 18.0), concreteLightMat);
  utilWall1.position.set(1.6, 2.2, -112.0);
  utilWall1.castShadow = true;
  g.add(utilWall1);

  const utilWall2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 8.5), concreteMat);
  utilWall2.position.set(1.6, 1.9, -126.0);
  g.add(utilWall2);

  // Twin Parallel Elevated MRT Viaducts emerging from the station exit with bright open sky strip between them (Photo 3!)
  for (const vx of [-8.2, 2.2]) {
    const twinDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.65, 58), concreteMat);
    twinDeck.position.set(vx, 11.4, -131);
    twinDeck.castShadow = true;
    g.add(twinDeck);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 58), concreteLightMat);
    parapet.position.set(vx + (vx < 0 ? -2.4 : 2.4), 12.6, -131);
    g.add(parapet);
  }
  // Flared T-head piers supporting the twin viaducts along Photo 3 stretch
  for (const pz of [-118, -138, -155]) {
    g.add(makeFlaredPier(-8.2, pz, 10.6, true));
    g.add(makeFlaredPier(2.2, pz, 10.6, true));
  }

  // BUSTLING DHAKA METRO RICKSHAW STAND & LEGUNA STAND on Left Roadside (exact Image 1 composition!)
  const standColors = [0x1d4ed8, 0xdc2626, 0x059669, 0x7c3aed, 0xd97706, 0xe11d48, 0x0284c7, 0x16a34a];
  const hoodColors = [0xfacc15, 0xfef08a, 0xf43f5e, 0x38bdf8, 0x4ade80, 0xfb923c, 0xfde047, 0xc084fc];
  for (let r = 0; r < 8; r++) {
    const rick = createRickshawModel(standColors[r], hoodColors[r]);
    rick.position.set(-10.5 - (r % 2) * 1.45, 0.03, -106 - r * 4.9);
    rick.rotation.y = Math.PI + ((r % 3) - 1) * 0.22;
    g.add(rick);
  }

  // QUEUE OF 5 DHAKA LEGUNAS (লেগুনা স্ট্যান্ড) lined up right behind/beside the rickshaws (exact Image 1 left bay!)
  const legunaPalettes: [number, number, number][] = [
    [0xf8fafc, 0xfacc15, 0xdc2626],
    [0xfef9c3, 0x2563eb, 0xf59e0b],
    [0xf1f5f9, 0x16a34a, 0xfacc15],
    [0xf8fafc, 0xea580c, 0x1d4ed8],
    [0xfef3c7, 0xdc2626, 0x22c55e],
  ];
  for (let lg = 0; lg < 5; lg++) {
    const [cab, art, stripe] = legunaPalettes[lg];
    const leguna = createLegunaModel(cab, art, stripe);
    leguna.position.set(-15.8 - (lg % 2) * 0.6, 0.03, -110 - lg * 7.8);
    leguna.rotation.y = -0.14 + (lg % 2) * 0.08;
    g.add(leguna);
  }

  // Crisp Green & Yellow "উত্তরা উত্তর লেগুনা ও রিকশা স্ট্যান্ড" Signboard right at the North End Stand!
  const standSignGroup = new THREE.Group();
  standSignGroup.position.set(-14.2, 0, -104);
  standSignGroup.rotation.y = 0.22;
  for (const sx of [-2.4, 2.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 4.4, 6), poleMat);
    p.position.set(sx, 2.2, 0);
    standSignGroup.add(p);
  }
  const standBoard = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.85, 0.16),
    new THREE.MeshStandardMaterial({ map: textures.legunaStandSign, roughness: 0.36 })
  );
  standBoard.position.set(0, 3.85, 0);
  standBoard.castShadow = true;
  standSignGroup.add(standBoard);
  g.add(standSignGroup);

  // Commuters waiting to board Legunas & Rickshaws at the stand (Image 1 crowd detail!)
  const skinMatStand = new THREE.MeshStandardMaterial({ color: 0xa16a4c, roughness: 0.78 });
  const crowdColors = [0x1e293b, 0x2563eb, 0xdc2626, 0x0f766e, 0xe2e8f0, 0x7c3aed];
  for (let c = 0; c < 6; c++) {
    const ped = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 1.18, 7),
      new THREE.MeshStandardMaterial({ color: crowdColors[c], roughness: 0.85 })
    );
    body.position.y = 0.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMatStand);
    head.position.y = 1.38;
    ped.add(body, head);
    ped.position.set(-12.8 - (c % 2) * 1.4, 0.03, -112 - c * 6.2);
    g.add(ped);
  }

  // Dense Mid-Rise White, Blue & Brick Block-G Residential Apartments rising directly behind the Leguna/Rickshaw Stand (Image 1!)
  const winMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.4 });
  const aptSpecs = [
    { x: -31, z: -108, w: 14, h: 23, d: 13, col: 0xe2e8f0 },
    { x: -33, z: -126, w: 15, h: 26, d: 13, col: 0xdbeafe },
    { x: -32, z: -145, w: 14, h: 21, d: 12, col: 0xf1f5f9 },
    { x: -46, z: -118, w: 13, h: 25, d: 12, col: 0xd9c2b2 },
    { x: -46, z: -138, w: 14, h: 22, d: 12, col: 0xe5e7eb },
  ];
  for (const a of aptSpecs) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(a.w, a.h, a.d),
      new THREE.MeshStandardMaterial({ color: a.col, roughness: 0.78 })
    );
    body.position.set(a.x, a.h * 0.5, a.z);
    body.castShadow = true;
    g.add(body);
    for (let fl = 1; fl < Math.floor(a.h / 3.4); fl++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(a.w + 0.2, 1.2, a.d - 1.5), winMat);
      strip.position.set(a.x, fl * 3.3, a.z);
      g.add(strip);
    }
  }

  // =========================================================================
  // PHOTO 4: WIDE MULTI-GIRDER MRT PORTAL OVERPASS & ARAB ALI MEMBER RD (z = -158 to -218)
  // =========================================================================
  // 4 Monumental 3-Column Concrete Portal-Frame Bents (Left Pier, Median Pier P37, Far-Right Pier + Arched Crossbeam!)
  const portalZs = [-164, -182, -200, -214];
  for (const pz of portalZs) {
    // Left, Center (P37), and Far-Right thick concrete columns
    for (const cx of [-11.8, 0.5, 12.2]) {
      const lowP = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.6, 1.85), pierPosterMat);
      lowP.position.set(cx, 1.8, pz);
      lowP.castShadow = true;
      g.add(lowP);
      const hiP = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.8, 1.8), concreteMat);
      hiP.position.set(cx, 6.5, pz);
      hiP.castShadow = true;
      g.add(hiP);
    }
    // Deep spanning portal crossbeam joining all 3 piers overhead!
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(26.4, 2.0, 2.1), concreteDarkMat);
    crossBeam.position.set(0.2, 9.9, pz);
    crossBeam.castShadow = true;
    g.add(crossBeam);

    // Subtle arched concrete knee haunches at the beam-column joints (signature Photo 4 silhouette!)
    for (const [hx, dir] of [
      [-10.4, 1],
      [-0.9, -1],
      [1.9, 1],
      [10.8, -1],
    ] as [number, number][]) {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.6), concreteMat);
      haunch.position.set(hx, 8.5, pz);
      haunch.rotation.z = dir * 0.45;
      g.add(haunch);
    }
  }

  // Dense Row of 11 Parallel Longitudinal Precast Concrete I-Girders overhead (exact ribbed ceiling of Photo 4!)
  const overpassLen = 54;
  const overpassMidZ = -188;
  const topOverpassDeck = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.85, overpassLen), concreteMat);
  topOverpassDeck.position.set(0.2, 11.85, overpassMidZ);
  topOverpassDeck.castShadow = true;
  g.add(topOverpassDeck);

  for (let gx = -10.5; gx <= 11.0; gx += 2.15) {
    const iGirder = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, overpassLen), concreteDarkMat);
    iGirder.position.set(gx, 10.95, overpassMidZ);
    g.add(iGirder);
  }

  // Sandy/Dusty Left Roadside Shoulder + Arab Ali Member Road branching off to the LEFT (Photo 4!)
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xbda98d, roughness: 0.96 });
  const sandyShoulder = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 90), sandMat);
  sandyShoulder.rotation.x = -Math.PI / 2;
  sandyShoulder.position.set(-16.2, 0.03, -198);
  sandyShoulder.receiveShadow = true;
  g.add(sandyShoulder);

  // Arab Ali Member Road intersecting from the Left at z = -178
  const arabAliRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 10.5),
    new THREE.MeshStandardMaterial({ color: 0x84878c, roughness: 0.9 })
  );
  arabAliRoad.rotation.x = -Math.PI / 2;
  arabAliRoad.position.set(-28, 0.04, -178);
  g.add(arabAliRoad);

  // Crisp Blue "← আরব আলী মেম্বার রোড / Arab Ali Member Road" street sign at the left corner
  const arabSignGroup = new THREE.Group();
  arabSignGroup.position.set(-12.5, 0, -172);
  const aPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.4, 6), poleMat);
  aPole.position.y = 1.7;
  const aBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.0, 0.1),
    new THREE.MeshStandardMaterial({ map: textures.arabAliRoadSign, roughness: 0.38 })
  );
  aBoard.position.y = 3.05;
  arabSignGroup.add(aPole, aBoard);
  g.add(arabSignGroup);

  // =========================================================================
  // IMAGE 2 SURROUNDING BUILDINGS ALONG AHMED SOFA SARANI PORTAL OVERPASS (z = -156 .. -238)
  // LEFT: Low tin-roofed roadside shops, white microbus, 7-story Block-G grey apartment + under-construction tower!
  // RIGHT: Red/charcoal corrugated-tin motor workshops & car garages + 4 parked silver/white cars + flowering trees + apartments!
  // =========================================================================
  const tinWallMat2 = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.72, metalness: 0.3 });
  const tinRoofMat2 = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.65, metalness: 0.4 });
  const garageRedMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });
  const garageBayMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const rawConcreteFrameMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });
  const scaffoldMat = new THREE.MeshStandardMaterial({ color: 0x785a3a, roughness: 0.9 });
  const leafDark2 = new THREE.MeshStandardMaterial({ color: 0x2f6b29, roughness: 0.86 });
  const leafBlossom = new THREE.MeshStandardMaterial({ color: 0xd9e2d5, roughness: 0.88 });
  const trunkMat2 = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });

  // LEFT SIDE (Image 2): Corrugated-tin roadside shops along the dusty shoulder + parked white microbus
  const leftShopRow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 18.0), tinWallMat2);
  leftShopRow.position.set(-24.0, 1.65, -166);
  leftShopRow.castShadow = true;
  const leftShopRoof = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.22, 19.0), tinRoofMat2);
  leftShopRoof.position.set(-23.6, 3.45, -166);
  leftShopRoof.rotation.z = -0.09;
  g.add(leftShopRow, leftShopRoof);

  const parkedMicro = createCarModel(0xf8fafc);
  parkedMicro.position.set(-17.8, 0.03, -168);
  parkedMicro.rotation.y = Math.PI * 0.42;
  g.add(parkedMicro);

  // LEFT SIDE (Image 2): 7-story Off-White/Grey Block-G Residential Apartment Building
  const blockGApt = new THREE.Mesh(
    new THREE.BoxGeometry(16.5, 24.5, 16.0),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[2], roughness: 0.8 })
  );
  blockGApt.position.set(-38.0, 12.25, -184);
  blockGApt.castShadow = true;
  g.add(blockGApt);

  // LEFT SIDE (Image 2): Under-Construction Multi-Story Concrete Frame Building with Scaffolding right next to it!
  const ucGroup = new THREE.Group();
  ucGroup.position.set(-36.5, 0, -206);
  for (let fl = 0; fl < 6; fl++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.42, 12.5), rawConcreteFrameMat);
    slab.position.y = 3.2 + fl * 3.1;
    slab.castShadow = true;
    ucGroup.add(slab);
    if (fl < 3) {
      const brickCore = new THREE.Mesh(
        new THREE.BoxGeometry(11.6, 2.6, 10.6),
        new THREE.MeshStandardMaterial({ color: 0xa15c48, roughness: 0.9 })
      );
      brickCore.position.y = 1.6 + fl * 3.1;
      ucGroup.add(brickCore);
    }
  }
  for (const cx of [-6.4, 0, 6.4]) {
    for (const cz of [-5.8, 5.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 20.5, 0.55), rawConcreteFrameMat);
      col.position.set(cx, 10.25, cz);
      ucGroup.add(col);
    }
  }
  // Bamboo/steel scaffolding poles framing front face
  for (let sx = -6.2; sx <= 6.2; sx += 3.1) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 19.5, 5), scaffoldMat);
    pole.position.set(sx, 9.75, 6.55);
    ucGroup.add(pole);
  }
  g.add(ucGroup);

  // Additional left-side mid-rise buildings extending toward Gol Chottor (z = -226)
  const leftApt226 = new THREE.Mesh(
    new THREE.BoxGeometry(15.0, 18.5, 14.5),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[1], roughness: 0.82 })
  );
  leftApt226.position.set(-35.5, 9.25, -226);
  leftApt226.castShadow = true;
  g.add(leftApt226);

  // RIGHT SIDE (Image 2): Long Row of Red/Charcoal Corrugated-Tin Auto Repair Garages & Motor Workshops!
  const garageRow = new THREE.Group();
  garageRow.position.set(22.8, 0, -178);
  const gMain = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.3, 30.0), garageRedMat);
  gMain.position.y = 2.15;
  gMain.castShadow = true;
  garageRow.add(gMain);

  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.25, 31.2), tinRoofMat2);
  gRoof.position.set(-0.5, 4.45, 0);
  gRoof.rotation.z = 0.08;
  garageRow.add(gRoof);

  // 4 Dark open mechanic bay doorways facing Ahmed Sofa Sarani (-X)
  for (let b = 0; b < 4; b++) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.1, 4.8), garageBayMat);
    bay.position.set(-4.18, 1.55, -10.5 + b * 7.0);
    garageRow.add(bay);
  }
  // Crisp Bengali "দিয়াবাড়ি মোটর ওয়ার্কশপ ও কার গ্যারেজ" fascia banner on top of workshop!
  const workshopSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.45, 15.0),
    new THREE.MeshStandardMaterial({ map: textures.motorWorkshopSign, roughness: 0.4 })
  );
  workshopSign.position.set(-4.35, 3.85, 0);
  garageRow.add(workshopSign);
  g.add(garageRow);

  // 4 Silver & White Sedans parked nose-in right outside the right-hand motor workshops (exact Image 2 right foreground!)
  const workshopCarColors = [0xd1d5db, 0xf8fafc, 0x94a3b8, 0xe2e8f0];
  for (let c = 0; c < 4; c++) {
    const wCar = createCarModel(workshopCarColors[c]);
    wCar.position.set(15.2, 0.03, -166 - c * 6.8);
    wCar.rotation.y = -Math.PI * 0.36;
    g.add(wCar);
  }

  // Lush Green & White-Blossom Trees rising behind the motor workshops & left shoulder (exact Image 2 tree canopy!)
  for (const [tx, tz, rad, blossom] of [
    [29.5, -168, 3.8, true],
    [29.0, -182, 3.4, false],
    [28.5, -198, 3.6, true],
    [24.5, -214, 3.2, false],
    [-22.5, -190, 2.8, false],
    [-21.5, -212, 2.6, false],
  ] as [number, number, number, boolean][]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 4.2, 7), trunkMat2);
    tr.position.set(tx, 2.1, tz);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), blossom ? leafBlossom : leafDark2);
    cr.position.set(tx, 5.4 + rad * 0.35, tz);
    cr.castShadow = true;
    g.add(tr, cr);
  }

  // Background Apartment Towers behind Right Motor Workshops (z = -165 .. -210)
  for (const [bx, bz, bh, fi] of [
    [40.5, -166, 20.0, 1],
    [42.0, -192, 23.0, 2],
    [39.5, -214, 17.5, 0],
  ] as [number, number, number, number][]) {
    const rb = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, bh, 14.0),
      new THREE.MeshStandardMaterial({ map: textures.buildingFacades[fi], roughness: 0.82 })
    );
    rb.position.set(bx, bh * 0.5, bz);
    rb.castShadow = true;
    g.add(rb);
  }

  // Spiky Young Median Palm Tufts along Ahmed Sofa Sarani median (Photos 2, 4 & 5 detail!)
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x2f6b29, roughness: 0.85 });
  for (let mz = -12; mz >= -236; mz -= 9.5) {
    if (mz < -102 && mz > -130) continue; // utility wall zone
    const palm = new THREE.Group();
    palm.position.set(0.45, 0.42, mz);
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 5), palmMat);
      frond.position.set(Math.cos(ang) * 0.25, 0.48, Math.sin(ang) * 0.25);
      frond.rotation.z = -Math.cos(ang) * 0.55;
      frond.rotation.x = Math.sin(ang) * 0.55;
      palm.add(frond);
    }
    g.add(palm);
  }

  return g;
}

/**
 * 1. REAL STREET VIEW DIABARI / AHMED SOFA SARANI GOL CHOTTOR (Exact match to Photos 5 & 6!)
 * Positioned at GOL_CHOTTOR_CENTER (21, 0, -274) with radius 19.5m so as you arrive straight north
 * from Ahmed Sofa Sarani and curve clockwise around it:
 * - Gol Chottor sits directly on your RIGHT ("dan pase gol chottor")!
 * - Black-and-white striped curbs, lush bushes, red plastic New Jersey road barriers right beside your lane,
 *   grazing black-and-white cow, dirt walking paths, and green roadside sign!
 * - 3 dramatic curving elevated MRT Line-6 viaduct branches seamlessly splitting from z = -214:
 *   1 curving LEFT toward Depot/Exhibition Centre (Photo 5!) and 2 sweeping diagonally RIGHT over Gol Chottor (Photos 5 & 6!)
 */
export function buildRealGolChottor(textures: DhakaTextureLibrary): LandmarkBuildResult {
  const golChottorGroup = new THREE.Group();
  golChottorGroup.position.copy(GOL_CHOTTOR_CENTER);
  const clonedTextures: THREE.Texture[] = [];

  const islandR = GOL_CHOTTOR_ISLAND_RADIUS;
  const outerAsphaltR = 39.5;

  // Full 360° circular asphalt roundabout ring
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x84878c,
    roughness: 0.9,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roundaboutAsphalt = new THREE.Mesh(
    new THREE.RingGeometry(islandR - 0.3, outerAsphaltR, 64),
    asphaltMat
  );
  roundaboutAsphalt.rotation.x = -Math.PI / 2;
  roundaboutAsphalt.position.y = 0.022;
  roundaboutAsphalt.receiveShadow = true;
  golChottorGroup.add(roundaboutAsphalt);

  // Intersecting North & South-East feeder road stubs
  const southStub = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 56), asphaltMat);
  southStub.rotation.x = -Math.PI / 2;
  southStub.position.set(-14, 0.015, 52);
  golChottorGroup.add(southStub);

  const northStub = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 52), asphaltMat);
  northStub.rotation.x = -Math.PI / 2;
  northStub.position.set(4, 0.015, -56);
  golChottorGroup.add(northStub);

  // AUTHENTIC BLACK-AND-WHITE STRIPED DHAKA ROUNDABOUT CURB (matching Photos 5 & 6!)
  const bwCurbTex = textures.curbBlackWhite.clone();
  bwCurbTex.needsUpdate = true;
  bwCurbTex.wrapS = THREE.RepeatWrapping;
  bwCurbTex.repeat.set(22, 1);
  clonedTextures.push(bwCurbTex);

  const islandCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(islandR, islandR + 0.34, 0.56, 64, 1, true),
    new THREE.MeshStandardMaterial({ map: bwCurbTex, roughness: 0.84 })
  );
  islandCurb.position.y = 0.28;
  islandCurb.castShadow = true;
  islandCurb.receiveShadow = true;
  golChottorGroup.add(islandCurb);

  // Natural open green grassy roundabout field
  const grassField = new THREE.Mesh(
    new THREE.CircleGeometry(islandR, 56),
    new THREE.MeshStandardMaterial({ color: 0x4f7d32, roughness: 0.96 })
  );
  grassField.rotation.x = -Math.PI / 2;
  grassField.position.y = 0.56;
  grassField.receiveShadow = true;
  golChottorGroup.add(grassField);

  // Worn sandy-dirt footpaths cutting across the grassy roundabout
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0xb09f82, roughness: 0.96 });
  const dirtPath1 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, islandR * 1.92), dirtMat);
  dirtPath1.rotation.x = -Math.PI / 2;
  dirtPath1.rotation.z = 0.42;
  dirtPath1.position.set(0.4, 0.575, 0);
  golChottorGroup.add(dirtPath1);

  const dirtPath2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, islandR * 1.78), dirtMat);
  dirtPath2.rotation.x = -Math.PI / 2;
  dirtPath2.rotation.z = -1.12;
  dirtPath2.position.set(-1.2, 0.576, 1.5);
  golChottorGroup.add(dirtPath2);

  // Dense natural green bushes & wild shrubs clustered around the edges of the roundabout grass (exact Photo 6 lush right verge!)
  const shrubMatA = new THREE.MeshStandardMaterial({ color: 0x43782c, roughness: 0.92 });
  const shrubMatB = new THREE.MeshStandardMaterial({ color: 0x5c8c38, roughness: 0.9 });
  for (let i = 0; i < 42; i++) {
    const theta = (i / 42) * Math.PI * 2;
    const rad = islandR - 1.8 - ((i * 7) % 5) * 0.95;
    const sx = Math.cos(theta) * rad;
    const sz = Math.sin(theta) * rad;
    if (Math.abs(sx) < 2.2 && Math.abs(sz) < 2.5) continue;
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.1 + (i % 3) * 0.38, 1),
      i % 2 === 0 ? shrubMatA : shrubMatB
    );
    bush.position.set(sx, 0.94, sz);
    bush.scale.set(1.5, 0.65, 1.4);
    golChottorGroup.add(bush);
  }

  // Bright Red-Orange Plastic New Jersey Road Barriers right along the WEST curve (exact detail from Photo 6!)
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const barrierAngles = [Math.PI * 0.88, Math.PI * 0.96, Math.PI * 1.06, Math.PI * 1.18, Math.PI * 1.32];
  for (const ang of barrierAngles) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.98, 0.56), barrierMat);
    b.position.set(Math.cos(ang) * (islandR + 1.15), 0.49, Math.sin(ang) * (islandR + 1.15));
    b.rotation.y = -ang;
    b.castShadow = true;
    golChottorGroup.add(b);
  }

  // Grazing black-and-white cow + pedestrians on the grass
  const cow = createGrazingCow();
  cow.position.set(6.5, 0.56, -4.8);
  cow.rotation.y = -0.8;
  golChottorGroup.add(cow);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa16a4c, roughness: 0.78 });
  const pedColors = [0x94a3b8, 0x1d4ed8, 0xe2e8f0];
  for (const [px, pz, ci] of [
    [-4.2, -5.8, 0],
    [2.0, 5.6, 1],
    [-7.4, 3.2, 2],
  ] as [number, number, number][]) {
    const ped = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 1.15, 7),
      new THREE.MeshStandardMaterial({ color: pedColors[ci], roughness: 0.85 })
    );
    torso.position.y = 0.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMat);
    head.position.y = 1.36;
    ped.add(torso, head);
    ped.position.set(px, 0.56, pz);
    golChottorGroup.add(ped);
  }

  // Green Roadside Street Signboard right on the NW grass rim (exact Photo 6 green sign!)
  const metalPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
  const gcSignGroup = new THREE.Group();
  gcSignGroup.position.set(-islandR + 2.4, 0.56, -7.8);
  gcSignGroup.rotation.y = -Math.PI * 0.12;
  for (const px of [-1.25, 1.25]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), metalPoleMat);
    p.position.set(px, 1.5, 0);
    gcSignGroup.add(p);
  }
  const gcSignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.25, 0.1),
    new THREE.MeshStandardMaterial({ map: textures.golChottorRoadSign, roughness: 0.38 })
  );
  gcSignBoard.position.set(0, 2.55, 0);
  gcSignGroup.add(gcSignBoard);
  golChottorGroup.add(gcSignGroup);

  // SIGNATURE VISUAL (Photos 5 & 6): 3 SWEEPING CURVED ELEVATED MRT LINE-6 VIADUCT BRANCHES
  // Seamlessly splitting from our Ahmed Sofa Sarani portal overpass (world z = -214 -> local z = +60, local x = -21)!
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.88, metalness: 0.04 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x9c968a, roughness: 0.9, metalness: 0.04 });
  const pierPosterMat = new THREE.MeshStandardMaterial({
    map: textures.viaductPierPosters,
    roughness: 0.78,
  });

  // Viaduct Branch 1 (Left Curve in Photo 5!): Curves dramatically LEFT toward Depot & Red-Brick Exhibition Centre!
  const branchLeft = buildCurvedViaductBranch(
    [
      new THREE.Vector3(-29, 11.8, 60),
      new THREE.Vector3(-29, 11.8, 30),
      new THREE.Vector3(-34, 11.7, 6),
      new THREE.Vector3(-48, 11.6, -16),
      new THREE.Vector3(-72, 11.4, -36),
    ],
    5.4,
    [0.24, 0.52, 0.82],
    concreteMat,
    concreteDarkMat,
    pierPosterMat,
    metalPoleMat
  );
  golChottorGroup.add(branchLeft);

  // Viaduct Branch 2 (Main Right-Sweeping Trunk in Photos 5 & 6!): Sweeps diagonally RIGHT across the grassy roundabout!
  const branchRightMain = buildCurvedViaductBranch(
    [
      new THREE.Vector3(-21, 12.2, 60),
      new THREE.Vector3(-16, 12.3, 28),
      new THREE.Vector3(-2, 12.3, 0),
      new THREE.Vector3(24, 12.2, -26),
      new THREE.Vector3(62, 12.0, -48),
    ],
    6.2,
    [0.18, 0.44, 0.68, 0.9],
    concreteMat,
    concreteDarkMat,
    pierPosterMat,
    metalPoleMat
  );
  golChottorGroup.add(branchRightMain);

  // Viaduct Branch 3 (Parallel Right-Sweeping Track in Photos 5 & 6!): Arches over the eastern side of the roundabout!
  const branchRightOuter = buildCurvedViaductBranch(
    [
      new THREE.Vector3(-12, 11.2, 60),
      new THREE.Vector3(-5, 11.3, 30),
      new THREE.Vector3(10, 11.4, 8),
      new THREE.Vector3(36, 11.3, -10),
      new THREE.Vector3(70, 11.2, -26),
    ],
    5.4,
    [0.26, 0.56, 0.84],
    concreteMat,
    concreteDarkMat,
    pierPosterMat,
    metalPoleMat
  );
  golChottorGroup.add(branchRightOuter);

  // =========================================================================
  // LEFT-SIDE OPEN DIRT LOT, ROADSIDE STORES, YELLOW EXCAVATOR & DISTANT APARTMENTS
  // (Exact visual match to Street View Image 1 — left of Ahmed Sofa Sarani curving into Gol Chottor!)
  // =========================================================================
  const dirtLotMat = new THREE.MeshStandardMaterial({ color: 0xc4b092, roughness: 0.96 });
  const leftDirtLot = new THREE.Mesh(new THREE.PlaneGeometry(34, 62), dirtLotMat);
  leftDirtLot.rotation.x = -Math.PI / 2;
  leftDirtLot.position.set(-54, 0.018, 16);
  leftDirtLot.receiveShadow = true;
  golChottorGroup.add(leftDirtLot);

  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x646b73, roughness: 0.68, metalness: 0.42 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.58, metalness: 0.45 });
  const plasterStoreMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc4, roughness: 0.86 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.9 });

  // Row of low-rise roadside shops/shacks set back across the open dirt lot (local X = -58, facing +X toward curve!)
  const leftStoreSpecs: { z: number; len: number; h: number; wallCol: number; signCol: number; signIdx: number }[] = [
    { z: 36, len: 10.5, h: 4.2, wallCol: 0xd1c7bc, signCol: 0x4338ca, signIdx: 2 },
    { z: 24.5, len: 10.0, h: 4.4, wallCol: 0xbfb8ae, signCol: 0x64748b, signIdx: 3 },
    { z: 12.5, len: 9.5, h: 3.9, wallCol: 0xb91c1c, signCol: 0x15803d, signIdx: 0 },
    { z: 2.0, len: 8.5, h: 3.5, wallCol: 0x8f969e, signCol: 0xd97706, signIdx: 4 },
    { z: -7.5, len: 8.0, h: 3.4, wallCol: 0xa89f92, signCol: 0x1d4ed8, signIdx: 1 },
  ];
  for (const st of leftStoreSpecs) {
    const shop = new THREE.Group();
    shop.position.set(-59.5, 0, st.z);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, st.h, st.len),
      new THREE.MeshStandardMaterial({ color: st.wallCol, roughness: 0.84 })
    );
    body.position.y = st.h * 0.5;
    body.castShadow = true;
    shop.add(body);

    // Corrugated tin sloped awning jutting forward toward the dirt lot
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, st.len + 0.4), tinRoofMat);
    awning.position.set(4.6, st.h - 0.55, 0);
    awning.rotation.z = -0.14;
    shop.add(awning);

    // Shuttered/open storefront bays on +X face
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.16, st.h * 0.64, st.len * 0.72), shutterMat);
    shutter.position.set(3.62, st.h * 0.34, 0);
    shop.add(shutter);

    // Colorful Dhaka shop signboard banner facing the roundabout
    const sBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.15, st.len * 0.86),
      new THREE.MeshStandardMaterial({ map: textures.shopSigns[st.signIdx % textures.shopSigns.length], roughness: 0.42 })
    );
    sBoard.position.set(3.75, st.h - 0.55, 0);
    shop.add(sBoard);

    golChottorGroup.add(shop);
  }

  // ICONIC BRIGHT YELLOW EXCAVATOR (ভেকু) parked right on the dusty lot outside the left stores (exact Image 1!)
  const excavator = new THREE.Group();
  excavator.position.set(-51.5, 0, 22.5);
  excavator.rotation.y = Math.PI * 0.42;
  const excYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.25 });
  const excTrackMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 });
  const excGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.16, metalness: 0.7 });

  // Heavy crawler tracks
  for (const tx of [-1.05, 1.05]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 3.85), excTrackMat);
    track.position.set(tx, 0.39, 0);
    track.castShadow = true;
    excavator.add(track);
  }
  const undercarriage = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 2.6), excTrackMat);
  undercarriage.position.set(0, 0.65, 0);
  excavator.add(undercarriage);

  // Rotating yellow engine house + glazed operator cabin
  const house = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 3.1), excYellowMat);
  house.position.set(0, 1.55, -0.2);
  house.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 1.55), excYellowMat);
  cab.position.set(-0.62, 2.35, 0.55);
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.92, 1.25), excGlassMat);
  cabWin.position.set(-0.62, 2.48, 0.62);
  excavator.add(house, cab, cabWin);

  // Angled hydraulic boom + stick + digging bucket reaching forward
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 3.9), excYellowMat);
  boom.position.set(0.45, 2.85, 2.35);
  boom.rotation.x = -0.68;
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 2.6), excYellowMat);
  stick.position.set(0.45, 2.6, 4.15);
  stick.rotation.x = 0.85;
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 0.95), excTrackMat);
  bucket.position.set(0.45, 1.45, 4.55);
  excavator.add(boom, stick, bucket);
  golChottorGroup.add(excavator);

  // Parked white microbus/car + dark shade stalls near the stores (exact Image 1!)
  const lotWhiteCar = createCarModel(0xf8fafc);
  lotWhiteCar.position.set(-51.0, 0.03, 10.2);
  lotWhiteCar.rotation.y = Math.PI * 0.48;
  golChottorGroup.add(lotWhiteCar);

  const lotVan = createLegunaModel(0xe2e8f0, 0x0284c7, 0x1e293b);
  lotVan.position.set(-49.5, 0.03, 33.5);
  lotVan.rotation.y = -0.22;
  golChottorGroup.add(lotVan);

  // Mid-to-high-rise Uttara residential apartment towers rising further behind the left stores (Image 1 skyline!)
  const bgTowerSpecs: [number, number, number, number, number, number][] = [
    [-78, 34, 15, 24, 13, 2],
    [-80, 12, 14, 19, 12, 1],
    [-77, -12, 16, 22, 13, 0],
  ];
  for (const [bx, bz, bw, bh, bd, fi] of bgTowerSpecs) {
    const apt = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ map: textures.buildingFacades[fi], roughness: 0.82 })
    );
    apt.position.set(bx, bh * 0.5, bz);
    apt.castShadow = true;
    golChottorGroup.add(apt);
    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.7, bd + 0.4), plasterStoreMat);
    roofParapet.position.set(bx, bh + 0.35, bz);
    golChottorGroup.add(roofParapet);
  }
  // Subtle recessed shade under tin shack
  const shadePatch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), darkRecessMat);
  shadePatch.position.set(-59.5, 0.05, 12.5);
  golChottorGroup.add(shadePatch);

  return { group: golChottorGroup, clonedTextures };
}

/**
 * 2. METRO RAIL EXHIBITION & INFORMATION CENTRE ("মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র")
 * Exact match to the iconic 8-STORY TERRACOTTA RED-BRICK BUILDING seen straight ahead-left in Photos 5 & 6
 * ("sixth image tar dan pase gol chottor same lal building ta metroral prodorshoni and information kentro")!
 * - Tall 8-story exposed terracotta red-brick institutional tower with crisp horizontal cream concrete floor bands
 *   and recessed dark-glass vertical window bays + stepped rooftop penthouse
 * - Secondary adjacent DMTCL Depot brick-and-white building to the far left (Photo 6 skyline!)
 * - Official DMTCL green signboard + perimeter wall + low roadside corrugated-tin tea stall in left foreground!
 */
export function buildMetroExhibitionCentre(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const redBrickFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.metroExRedBrickFacade,
    roughness: 0.8,
    metalness: 0.06,
  });
  const brickSideMat = new THREE.MeshStandardMaterial({
    map: textures.fireServiceBrick,
    roughness: 0.85,
  });
  const creamBandMat = new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });

  // Paved institutional compound ground pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(52, 0.22, 34),
    new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.92 })
  );
  pad.position.set(-4, 0.11, -4);
  pad.receiveShadow = true;
  g.add(pad);

  // MAIN 8-STORY RED-BRICK METRO RAIL EXHIBITION & INFORMATION CENTRE TOWER (Exact Photo 5 & 6 Landmark!)
  const mainW = 26.5;
  const mainH = 29.0;
  const mainD = 16.5;
  const mainTower = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), [
    redBrickFacadeMat,
    redBrickFacadeMat,
    roofMat,
    roofMat,
    redBrickFacadeMat,
    redBrickFacadeMat,
  ]);
  mainTower.position.set(2.5, mainH * 0.5 + 0.2, -7.5);
  mainTower.castShadow = true;
  mainTower.receiveShadow = true;
  g.add(mainTower);

  // Architectural 3D Vertical Corner Brick Pilasters & Central Glazed Entry Bay for crisp silhouette depth!
  for (const px of [-10.6, -2.5, 7.5, 15.6]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.15, mainH + 0.4, 0.65), brickSideMat);
    pilaster.position.set(px, mainH * 0.5 + 0.2, 0.9);
    g.add(pilaster);
  }

  // Crisp 3D projecting horizontal cream concrete cornice slabs wrapping the tower
  for (let f = 1; f <= 8; f++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.7, 0.36, mainD + 0.7), creamBandMat);
    slab.position.set(2.5, f * 3.6 + 0.2, -7.5);
    g.add(slab);
  }

  // Stepped Rooftop Penthouse & Mechanical Crown (exact roof profile in Photos 5 & 6!)
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.6, 8.5), creamBandMat);
  penthouse.position.set(2.5, mainH + 2.0, -8.5);
  penthouse.castShadow = true;
  g.add(penthouse);

  const stairCore = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.8, 4.4), darkGlassMat);
  stairCore.position.set(2.5, mainH + 2.4, -3.5);
  g.add(stairCore);

  // Secondary adjacent Red-Brick & Grey Depot Building to the far left (visible on left edge of Photo 6!)
  const secTower = new THREE.Mesh(new THREE.BoxGeometry(18.0, 20.5, 13.0), [
    redBrickFacadeMat,
    redBrickFacadeMat,
    roofMat,
    roofMat,
    redBrickFacadeMat,
    redBrickFacadeMat,
  ]);
  secTower.position.set(-25.5, 10.4, -12.0);
  secTower.castShadow = true;
  g.add(secTower);

  // Official Green DMTCL "মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র" Entrance Signboard right in front of the red-brick tower!
  const roadSignGroup = new THREE.Group();
  roadSignGroup.position.set(4.5, 0, 8.8);
  for (const px of [-4.0, 4.0]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.2, 8), metalMat);
    post.position.set(px, 3.1, 0);
    post.castShadow = true;
    roadSignGroup.add(post);
  }
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: textures.metroExhibitionSign,
    roughness: 0.34,
  });
  const signFrameMat = new THREE.MeshStandardMaterial({ color: 0x0a4d2c, roughness: 0.5 });
  const roadBoard = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.25, 0.24), [
    signFrameMat,
    signFrameMat,
    signFrameMat,
    signFrameMat,
    signFaceMat,
    signFaceMat,
  ]);
  roadBoard.position.set(0, 4.95, 0);
  roadBoard.castShadow = true;
  roadSignGroup.add(roadBoard);
  g.add(roadSignGroup);

  // Low Concrete Compound Wall + Roadside Corrugated-Tin Tea Stall on left foreground (exact Photo 6 left foreground detail!)
  const compoundWall = new THREE.Mesh(new THREE.BoxGeometry(36, 1.85, 0.45), creamBandMat);
  compoundWall.position.set(-2, 0.95, 4.5);
  g.add(compoundWall);

  const tinWallMat = new THREE.MeshStandardMaterial({ color: 0xb5aea2, roughness: 0.72, metalness: 0.25 });
  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: 0.65, metalness: 0.38 });
  const stallBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.7, 3.6), tinWallMat);
  stallBody.position.set(-14.5, 1.35, 11.2);
  stallBody.castShadow = true;
  const stallRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 4.4), tinRoofMat);
  stallRoof.position.set(-14.5, 2.82, 11.2);
  stallRoof.rotation.x = 0.08;
  g.add(stallBody, stallRoof);

  // Lush young trees along the compound frontage
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b762a, roughness: 0.88 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
  for (const [tx, tz] of [
    [-8.5, 6.2],
    [14.2, 6.5],
    [-19.5, 4.0],
  ]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.6, 6), trunkMat);
    tr.position.set(tx, 1.3, tz);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), leafMat);
    cr.position.set(tx, 3.6, tz);
    g.add(tr, cr);
  }

  // =========================================================================
  // IMAGE 3 EXACT ADDITION: EXTENDED DMTCL PERIMETER WALL + ORANGE TRAFFIC CONES +
  // FULL DIABARI / SECTOR 15 BACKGROUND SKYLINE BUILDINGS FILLING THE OPEN SPACE BESIDE EXHIBITION CENTRE!
  // (Local +X extends Eastward past the red-brick Exhibition Centre across North Point Rd behind Gol Chottor!)
  // =========================================================================
  const extWall = new THREE.Mesh(new THREE.BoxGeometry(68, 2.4, 0.45), creamBandMat);
  extWall.position.set(49, 1.2, 2.5);
  extWall.rotation.y = -0.18;
  g.add(extWall);

  // Bright Orange Roadside Traffic Cones along the curve in front of Exhibition Centre (exact Image 3 detail!)
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42 });
  const coneBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  for (let ci = 0; ci < 6; ci++) {
    const cone = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), coneMat);
    cBody.position.y = 0.36;
    const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.14, 10), coneBandMat);
    cBand.position.y = 0.44;
    cone.add(cBody, cBand);
    cone.position.set(-4.0 + ci * 4.6, 0.05, 11.8 - ci * 0.55);
    g.add(cone);
  }

  // Realistic Cluster of 9 Multi-Story Diabari & Sector 15 Skyline Buildings filling the open area right beside
  // Metro Rail Exhibition Centre & across Gol Chottor / North Point Rd (exact Image 3 skyline!)
  const skylineSpecs: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    facadeIdx: number;
    tint?: number;
  }[] = [
    // Distant sleek white-and-blue high-rise apartment rising right over the perimeter wall beside Exhibition Centre
    { x: 26, z: -26, w: 14, h: 28, d: 13, facadeIdx: 2 },
    // Mid-rise cream & terracotta residential cluster visible beneath/behind the sweeping MRT viaducts
    { x: 46, z: -16, w: 15, h: 19, d: 13, facadeIdx: 1 },
    { x: 64, z: -12, w: 14, h: 22, d: 12, facadeIdx: 0 },
    { x: 82, z: -8, w: 16, h: 25, d: 14, facadeIdx: 2 },
    { x: 98, z: -14, w: 14, h: 18, d: 12, facadeIdx: 3 },
    // Second rear row adding realistic Dhaka urban depth
    { x: 38, z: -42, w: 16, h: 24, d: 14, facadeIdx: 4 },
    { x: 60, z: -38, w: 15, h: 27, d: 14, facadeIdx: 1 },
    { x: 84, z: -34, w: 16, h: 21, d: 13, facadeIdx: 0 },
    // Low white/blue commercial block & roadside shops right across North Point Rd (Image 3 right horizon!)
    { x: 108, z: 8, w: 16, h: 14, d: 12, facadeIdx: 2 },
  ];

  for (const sb of skylineSpecs) {
    const bMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sb.w, sb.h, sb.d),
      new THREE.MeshStandardMaterial({ map: textures.buildingFacades[sb.facadeIdx], roughness: 0.8 })
    );
    bMesh.position.set(sb.x, sb.h * 0.5, sb.z);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    g.add(bMesh);

    // Classic Dhaka rooftop parapet & black water tank
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 1.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 })
    );
    tank.position.set(sb.x + sb.w * 0.2, sb.h + 0.72, sb.z);
    g.add(tank);
  }

  // Low corrugated-tin roadside bazaar shops & tall palm trees along the far edge of Gol Chottor (Image 3 right horizon!)
  for (let s = 0; s < 4; s++) {
    const shop = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.2, 5.2), tinWallMat);
    shop.position.set(52 + s * 14, 1.6, 5.5 + s * 1.4);
    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.2, 5.8), tinRoofMat);
    sRoof.position.set(52 + s * 14, 3.3, 5.5 + s * 1.4);
    g.add(shop, sRoof);
  }
  for (const [px, pz] of [
    [42, -2],
    [74, 2],
    [94, 4],
    [112, 16],
  ]) {
    const pTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 6.2, 6), trunkMat);
    pTrunk.position.set(px, 3.1, pz);
    const pCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), leafMat);
    pCrown.position.set(px, 6.8, pz);
    g.add(pTrunk, pCrown);
  }

  return g;
}

/**
 * Helper: Builds a detailed 3D Bright Red Dhaka Fire Service Truck (ফায়ার সার্ভিসের গাড়ি)!
 */
function createFireTruck(): THREE.Group {
  const truck = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.22 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.7 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.28, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });

  // Main rear pump/tank body
  const rear = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.15, 4.4), redMat);
  rear.position.set(0, 1.52, -0.75);
  rear.castShadow = true;
  truck.add(rear);

  // Front crew cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.32, 2.1, 2.15), redMat);
  cab.position.set(0, 1.5, 2.42);
  cab.castShadow = true;
  truck.add(cab);

  // Panoramic front windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.88, 0.12), glassMat);
  windshield.position.set(0, 1.9, 3.48);
  truck.add(windshield);

  // Crisp white Fire Service side & front stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 6.48), whiteMat);
  stripe.position.set(0, 1.25, 0.28);
  truck.add(stripe);

  // Chrome front bumper & headlights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.34, 0.28), chromeMat);
  bumper.position.set(0, 0.62, 3.56);
  truck.add(bumper);

  // Silver roof extension ladder
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 5.1), chromeMat);
  ladder.position.set(0, 2.74, -0.2);
  truck.add(ladder);

  // Red & Blue emergency lightbar on cab roof
  const barRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.2, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9 })
  );
  barRed.position.set(-0.48, 2.66, 2.75);
  const barBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.2, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.9 })
  );
  barBlue.position.set(0.48, 2.66, 2.75);
  truck.add(barRed, barBlue);

  // 4 chunky wheels
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-1.12, 2.25],
    [1.12, 2.25],
    [-1.12, -1.65],
    [1.12, -1.65],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.48, wz);
    truck.add(w);
  }
  return truck;
}

/**
 * 3. UTTARA FIRE SERVICE & CIVIL DEFENCE STATION (Exact match to Street View photo 4 — image_9005b635.png!)
 * Placed on the LEFT side of Sonargaon Janapath Rd right after passing Diabari Gol Chottor:
 * - Red-brick flanking wings + off-white cream 3-story colonnade center
 * - Wide bright crimson red header signboard: "উত্তরা ফায়ার সার্ভিস ও সিভিল ডিফেন্স স্টেশন, ঢাকা"
 * - Open ground-floor garage bays with 2 bright red fire engines parked inside
 * - Natural grassy verge + banana/shrub plants + tall white adjacent institutional building behind
 */
export function buildUttaraFireServiceStation(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xeae5d9, roughness: 0.78 });
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.82 });
  const brickMat = new THREE.MeshStandardMaterial({ map: textures.fireServiceBrick, roughness: 0.86 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.35 });

  // Natural sandy-dirt roadside verge + green grassy shoulder in front of station (matching image_9005b635.png!)
  const dirtVerge = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 7.5),
    new THREE.MeshStandardMaterial({ color: 0xb9a88b, roughness: 0.96 })
  );
  dirtVerge.rotation.x = -Math.PI / 2;
  dirtVerge.position.set(0, 0.04, 11.2);
  g.add(dirtVerge);

  const grassShoulder = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 10.5),
    new THREE.MeshStandardMaterial({ color: 0x4b7f2c, roughness: 0.95 })
  );
  grassShoulder.rotation.x = -Math.PI / 2;
  grassShoulder.position.set(0, 0.05, 4.5);
  grassShoulder.receiveShadow = true;
  g.add(grassShoulder);

  // Paved concrete station apron right in front of fire truck bays
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(32, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88 })
  );
  apron.position.set(0, 0.1, -3.5);
  apron.receiveShadow = true;
  g.add(apron);

  // Low white perimeter boundary curb with small iron pillars along the apron front
  const fenceBase = new THREE.Mesh(new THREE.BoxGeometry(31, 0.65, 0.35), creamMat);
  fenceBase.position.set(0, 0.42, 1.8);
  g.add(fenceBase);

  // MAIN 3-STORY FIRE STATION BUILDING (Center Cream Colonnade + Red Brick Flanking Wings!)
  const bldgZ = -9.5;

  // Back solid structural block
  const backCore = new THREE.Mesh(new THREE.BoxGeometry(28.5, 11.2, 7.5), creamMat);
  backCore.position.set(0, 5.6, bldgZ - 2.2);
  backCore.castShadow = true;
  backCore.receiveShadow = true;
  g.add(backCore);

  // Red-brick Left & Right architectural wings (exact match to image_9005b635.png!)
  for (const sx of [-11.6, 11.6]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10.6, 5.0), brickMat);
    wing.position.set(sx, 5.3, bldgZ + 3.4);
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);

    // Concrete floor slab bands & horizontal windows on brick wings
    for (let f = 0; f < 3; f++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.32, 5.2), creamTrimMat);
      band.position.set(sx, 3.4 + f * 3.4, bldgZ + 3.4);
      g.add(band);

      const win = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.45, 0.18), winMat);
      win.position.set(sx, 1.9 + f * 3.4, bldgZ + 5.95);
      g.add(win);
    }
  }

  // Central Off-White Cream Facade Structure (Garage Bays on Ground + Open Veranda on 2nd & 3rd Floors)
  // Dark shadowed garage interior bay behind the trucks
  const garageInterior = new THREE.Mesh(new THREE.BoxGeometry(17.0, 3.9, 4.4), darkRecessMat);
  garageInterior.position.set(0, 2.05, bldgZ + 3.1);
  g.add(garageInterior);

  // Horizontal concrete floor slabs separating Ground, 2nd Floor, 3rd Floor, and Roof Parapet
  for (const slabY of [4.1, 7.5, 10.75]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.55, 5.2), creamMat);
    slab.position.set(0, slabY, bldgZ + 3.4);
    slab.castShadow = true;
    g.add(slab);
  }

  // Tall square off-white veranda columns across the front face
  for (const cx of [-8.4, -4.2, 0, 4.2, 8.4]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.62, 10.8, 0.62), creamMat);
    col.position.set(cx, 5.4, bldgZ + 5.7);
    col.castShadow = true;
    g.add(col);
  }

  // Veranda parapet railings on 2nd and 3rd floors
  for (const railY of [4.85, 8.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.95, 0.25), creamTrimMat);
    rail.position.set(0, railY, bldgZ + 5.7);
    g.add(rail);
  }

  // Recessed dark veranda shadows on 2nd & 3rd floors
  for (const floorY of [5.8, 9.2]) {
    const recess = new THREE.Mesh(new THREE.BoxGeometry(16.8, 2.6, 0.2), darkRecessMat);
    recess.position.set(0, floorY, bldgZ + 1.8);
    g.add(recess);
  }

  // Raised Roof Parapet Wall holding the signature WIDE RED FIRE SERVICE SIGNBOARD!
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(18.2, 2.45, 0.5), creamMat);
  roofParapet.position.set(0, 12.15, bldgZ + 5.65);
  g.add(roofParapet);

  const fireSignBoard = new THREE.Mesh(
    new THREE.BoxGeometry(16.6, 2.15, 0.22),
    new THREE.MeshStandardMaterial({ map: textures.fireServiceSign, roughness: 0.34 })
  );
  fireSignBoard.position.set(0, 12.15, bldgZ + 5.95);
  g.add(fireSignBoard);

  // TWO BRIGHT RED 3D FIRE ENGINES parked nose-out in the open garage bays!
  const truck1 = createFireTruck();
  truck1.position.set(-4.2, 0.2, bldgZ + 4.4);
  g.add(truck1);

  const truck2 = createFireTruck();
  truck2.position.set(4.1, 0.2, bldgZ + 4.4);
  g.add(truck2);

  // Adjacent Tall White Institutional Building just east/behind the Fire Station (exact detail from image_9005b635.png!)
  const adjWhite = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 16.5, 11.0),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 })
  );
  adjWhite.position.set(22.5, 8.25, bldgZ - 1.5);
  adjWhite.castShadow = true;
  g.add(adjWhite);
  for (let f = 0; f < 4; f++) {
    const wStrip = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.35, 11.2), winMat);
    wStrip.position.set(22.5, 3.2 + f * 3.4, bldgZ - 1.5);
    g.add(wStrip);
  }

  // Lush roadside banana bushes & shrubs along the green grass shoulder (matching left foreground of image_9005b635.png!)
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3f7a24, roughness: 0.88 });
  for (const [bx, bz, bs] of [
    [-12.5, 4.2, 1.4],
    [-8.5, 3.6, 1.2],
    [11.8, 4.4, 1.6],
    [15.6, 5.2, 1.85],
    [18.8, 4.0, 1.45],
  ]) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(bs, 1), bushMat);
    bush.position.set(bx, bs * 0.75, bz);
    bush.scale.set(1.25, 0.9, 1.15);
    g.add(bush);
  }

  return g;
}

/**
 * 3B. DIABARI MODEL HIGH SCHOOL ("দিয়াবাড়ি মডেল হাই স্কুল" — Exact match to Street View Image 1!)
 * Placed on the LEFT side of Sonargaon Janapath Rd immediately after Uttara Fire Service Station:
 * - Crisp 4-story white-and-forest-green institutional school building with rhythmic dark classroom windows
 * - Raised central rooftop stair penthouse & green architectural cornice bands
 * - Bold green & white Bengali signboard banner: "দিয়াবাড়ি মডেল হাই স্কুল"
 * - Foreground row of corrugated-tin & bamboo-mat roadside stalls (red/orange tarps) + parked colorful easybikes
 * - Modern blue-glass office tower & white residential apartments rising in the background!
 */
export function buildDiabariModelHighSchool(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const whitePlasterMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.76 });
  const greenTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.65 });
  const darkWindowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.22,
    metalness: 0.48,
  });
  const dirtShoulderMat = new THREE.MeshStandardMaterial({ color: 0xc2b298, roughness: 0.96 });
  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.68, metalness: 0.35 });
  const bambooWallMat = new THREE.MeshStandardMaterial({ color: 0x8d6e53, roughness: 0.92 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, metalness: 0.45 });

  // Wide dusty school roadside shoulder & courtyard
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(44, 34), dirtShoulderMat);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.04, -2.0);
  yard.receiveShadow = true;
  g.add(yard);

  // Main 4-Story Crisp White Institutional School Building (exact Image 1 left-background landmark!)
  const bW = 28.0;
  const bH = 14.8;
  const bD = 12.0;
  const bZ = -9.5;

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), whitePlasterMat);
  mainBody.position.set(-2.0, bH * 0.5, bZ);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Raised central rooftop penthouse / stair room (signature Image 1 silhouette!)
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.8, 7.5), whitePlasterMat);
  penthouse.position.set(-2.0, bH + 1.4, bZ);
  penthouse.castShadow = true;
  g.add(penthouse);

  // Forest-green horizontal architectural cornice & floor bands across the white facade
  for (const bandY of [4.2, 7.6, 11.0, 14.55]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.35, 0.42, bD + 0.35), greenTrimMat);
    band.position.set(-2.0, bandY, bZ);
    g.add(band);
  }
  const pentBand = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.38, 7.8), greenTrimMat);
  pentBand.position.set(-2.0, bH + 2.75, bZ);
  g.add(pentBand);

  // Rhythmic rows of dark rectangular classroom windows (4 floors x 8 columns!)
  for (let fl = 0; fl < 4; fl++) {
    const wy = 2.2 + fl * 3.35;
    for (let c = 0; c < 8; c++) {
      const wx = -13.5 + c * 3.28;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.18), darkWindowMat);
      win.position.set(wx, wy, bZ + bD * 0.5 + 0.06);
      g.add(win);
    }
  }

  // Prominent Green & White "দিয়াবাড়ি মডেল হাই স্কুল" Signboard across the 2nd/3rd floor front facade!
  const schoolSignMat = new THREE.MeshStandardMaterial({
    map: textures.diabariModelSchoolSign,
    roughness: 0.38,
  });
  const facadeSign = new THREE.Mesh(new THREE.BoxGeometry(18.5, 2.15, 0.18), [
    greenTrimMat,
    greenTrimMat,
    greenTrimMat,
    greenTrimMat,
    schoolSignMat,
    schoolSignMat,
  ]);
  facadeSign.position.set(-2.0, 9.25, bZ + bD * 0.5 + 0.22);
  g.add(facadeSign);

  // Angled Roadside School Gate Signboard right near the shoulder so approaching travelers read it clearly!
  const gateSignGroup = new THREE.Group();
  gateSignGroup.position.set(11.5, 0, 5.2);
  gateSignGroup.rotation.y = -0.35;
  for (const px of [-2.8, 2.8]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6), poleMat);
    p.position.set(px, 2.2, 0);
    gateSignGroup.add(p);
  }
  const roadSign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.35, 0.14), [
    greenTrimMat,
    greenTrimMat,
    greenTrimMat,
    greenTrimMat,
    schoolSignMat,
    schoolSignMat,
  ]);
  roadSign.position.set(0, 3.85, 0);
  gateSignGroup.add(roadSign);
  g.add(gateSignGroup);

  // Foreground Dhaka Roadside Bamboo-Mat & Corrugated-Tin Bazaar Stalls with red/orange tarps (exact Image 1 foreground!)
  const tarpColors = [0xdc2626, 0x0284c7, 0x15803d, 0xea580c];
  for (let s = 0; s < 4; s++) {
    const sx = -13.5 + s * 7.2;
    const stallBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.7, 4.2), bambooWallMat);
    stallBody.position.set(sx, 1.35, 2.6);
    stallBody.castShadow = true;
    const stallRoof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 5.2), tinRoofMat);
    stallRoof.position.set(sx, 2.85, 2.8);
    stallRoof.rotation.x = 0.1;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.12, 1.8),
      new THREE.MeshStandardMaterial({ color: tarpColors[s], roughness: 0.78 })
    );
    awning.position.set(sx, 2.45, 5.4);
    awning.rotation.x = 0.25;
    g.add(stallBody, stallRoof, awning);
  }

  // Colorful Parked Dhaka Electric Auto-Rickshaws / Rickshaws clustered outside the roadside stalls (Image 1!)
  const r1 = createRickshawModel(0x2563eb, 0xef4444);
  r1.position.set(-10.5, 0.04, 8.2);
  r1.rotation.y = Math.PI * 0.44;
  const r2 = createRickshawModel(0x16a34a, 0xfacc15);
  r2.position.set(-4.2, 0.04, 8.6);
  r2.rotation.y = Math.PI * 0.56;
  const r3 = createRickshawModel(0xdc2626, 0x38bdf8);
  r3.position.set(2.5, 0.04, 8.4);
  r3.rotation.y = Math.PI * 0.48;
  g.add(r1, r2, r3);

  // Concrete Electric Utility Pole standing in front of the school stalls (Image 1!)
  const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 9.6, 7), poleMat);
  uPole.position.set(5.5, 4.8, 6.2);
  g.add(uPole);

  // Modern Blue-Glass Commercial Office Tower & White Residential Buildings visible behind/right (exact Image 1 skyline!)
  const blueGlassMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.16,
    metalness: 0.62,
  });
  const blueTower = new THREE.Mesh(new THREE.BoxGeometry(10.5, 19.5, 9.5), blueGlassMat);
  blueTower.position.set(17.5, 9.75, -16.5);
  blueTower.castShadow = true;
  g.add(blueTower);

  const whiteBgApt = new THREE.Mesh(
    new THREE.BoxGeometry(13.0, 17.5, 11.0),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[2], roughness: 0.8 })
  );
  whiteBgApt.position.set(30.5, 8.75, -18.0);
  whiteBgApt.castShadow = true;
  g.add(whiteBgApt);

  return g;
}

/**
 * Helper: Builds the Yellow/Amber Dhaka Bus parked inside the BRTA Fitness Yard (exact detail from image_47f5734f.png!)
 */
function createBrtaYellowBus(): THREE.Group {
  const bus = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.45, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.75, 8.6), bodyMat);
  body.position.set(0, 1.85, 0);
  body.castShadow = true;
  bus.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.25, 8.4), roofMat);
  roof.position.set(0, 3.3, 0);
  bus.add(roof);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.36, 8.66), stripeMat);
  stripe.position.set(0, 1.35, 0);
  bus.add(stripe);

  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(2.24, 1.15, 0.12), glassMat);
  frontWin.position.set(0, 2.38, 4.28);
  bus.add(frontWin);

  for (const sx of [-1.27, 1.27]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 6.8), glassMat);
    sideWin.position.set(sx, 2.35, -0.2);
    bus.add(sideWin);
  }

  const wGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 12);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-1.18, 2.6],
    [1.18, 2.6],
    [-1.18, -2.5],
    [1.18, -2.5],
  ]) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(wx, 0.5, wz);
    bus.add(w);
  }

  return bus;
}

/**
 * 4. BRTA OFFICE — DHAKA METRO-3 CIRCLE, DIABARI (Exact match to Street View photo 5 — image_47f5734f.png!)
 * Placed on the LEFT side of Sonargaon Janapath Rd right after Fire Service, before Khalpar Bridge:
 * - Wide dusty gravel entrance yard
 * - Iconic tall BLACK-AND-WHITE STRIPED GATE POLES supporting the large ROYAL-BLUE BRTA OVERHEAD SIGNBOARD
 * - Small white-with-red-border entrance notice board
 * - Yellow Dhaka bus parked nose-out inside the fitness inspection yard + blue tin sheds & office buildings behind!
 */
export function buildBrtaMetro3Office(textures: DhakaTextureLibrary): LandmarkBuildResult {
  const g = new THREE.Group();
  const clonedTextures: THREE.Texture[] = [];

  // Wide dusty gravel & sandy entrance yard (exact match to foreground of image_47f5734f.png!)
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0xc2b296, roughness: 0.96 });
  const yardPad = new THREE.Mesh(new THREE.PlaneGeometry(38, 30), gravelMat);
  yardPad.rotation.x = -Math.PI / 2;
  yardPad.position.set(0, 0.05, -2.0);
  yardPad.receiveShadow = true;
  g.add(yardPad);

  // ICONIC BRTA OVERHEAD ENTRANCE GATE ON BLACK-AND-WHITE STRIPED POLES (right beside road!)
  const poleTex = textures.curbBlackWhite.clone();
  poleTex.needsUpdate = true;
  poleTex.wrapS = THREE.RepeatWrapping;
  poleTex.wrapT = THREE.RepeatWrapping;
  poleTex.repeat.set(1, 5);
  clonedTextures.push(poleTex);

  const stripedPoleMat = new THREE.MeshStandardMaterial({
    map: poleTex,
    roughness: 0.52,
    metalness: 0.25,
  });

  const gateGroup = new THREE.Group();
  gateGroup.position.set(-1.2, 0, 8.2);
  // Angle slightly toward approaching West-to-East travelers so the royal-blue BRTA sign reads crystal-clear (matches image_47f5734f.png!)
  gateGroup.rotation.y = -0.32;

  for (const px of [-4.6, 4.6]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.6, 10), stripedPoleMat);
    pole.position.set(px, 3.8, 0);
    pole.castShadow = true;
    gateGroup.add(pole);
  }

  // Royal-Blue & White Overhead BRTA Gate Signboard ("বাংলাদেশ সড়ক পরিবহন কর্তৃপক্ষ (বিআরটিএ)")
  const blueFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 });
  const brtaSignMat = new THREE.MeshStandardMaterial({
    map: textures.brtaGateSign,
    roughness: 0.34,
  });
  const brtaBoard = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.35, 0.24), [
    blueFrameMat,
    blueFrameMat,
    blueFrameMat,
    blueFrameMat,
    brtaSignMat,
    brtaSignMat,
  ]);
  brtaBoard.position.set(0, 6.2, 0);
  brtaBoard.castShadow = true;
  gateGroup.add(brtaBoard);
  g.add(gateGroup);

  // Small White-with-Red-Border Roadside Entrance Notice Board to the right of driveway (exact Street View detail!)
  const noticeGroup = new THREE.Group();
  noticeGroup.position.set(7.6, 0, 7.6);
  noticeGroup.rotation.y = -0.25;
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  for (const nx of [-1.0, 1.0]) {
    const np = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 6), ironMat);
    np.position.set(nx, 1.18, 0);
    noticeGroup.add(np);
  }
  const noticeFaceMat = new THREE.MeshStandardMaterial({ map: textures.brtaNoticeSign, roughness: 0.4 });
  const noticeBoard = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.35, 0.1), [
    ironMat,
    ironMat,
    ironMat,
    ironMat,
    noticeFaceMat,
    noticeFaceMat,
  ]);
  noticeBoard.position.set(0, 2.15, 0);
  noticeGroup.add(noticeBoard);
  g.add(noticeGroup);

  // YELLOW/AMBER DHAKA BUS parked inside BRTA inspection lot (exact visual anchor from image_47f5734f.png!)
  const yellowBus = createBrtaYellowBus();
  yellowBus.position.set(2.8, 0.05, -0.5);
  yellowBus.rotation.y = 0.18;
  g.add(yellowBus);

  // Blue Corrugated-Tin BRTA Vehicle Inspection Sheds & Low Counter Booths along left of yard
  const blueTinMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, metalness: 0.35 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6, metalness: 0.25 });
  const creamOfficeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });

  const shed = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.6, 5.5), blueTinMat);
  shed.position.set(-9.5, 1.8, -6.5);
  shed.castShadow = true;
  g.add(shed);

  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.35, 6.4), greenRoofMat);
  shedRoof.position.set(-9.5, 3.75, -6.5);
  g.add(shedRoof);

  // BRTA Engineering & Circle Office Building in the rear of the yard
  const officeBlock = new THREE.Mesh(new THREE.BoxGeometry(16.0, 9.6, 8.5), creamOfficeMat);
  officeBlock.position.set(4.5, 4.8, -12.5);
  officeBlock.castShadow = true;
  officeBlock.receiveShadow = true;
  g.add(officeBlock);

  const officeWinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.45 });
  for (let fl = 0; fl < 2; fl++) {
    const wb = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.5, 8.7), officeWinMat);
    wb.position.set(4.5, 3.2 + fl * 3.6, -12.5);
    g.add(wb);
  }

  // Lush roadside shrubs & trees flanking both sides of the BRTA driveway
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x437a2b, roughness: 0.9 });
  for (const [sx, sz, sr] of [
    [-10.8, 7.2, 1.9],
    [-7.6, 6.4, 1.45],
    [10.8, 6.8, 1.7],
    [14.2, 5.6, 2.0],
  ]) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(sr, 1), shrubMat);
    sh.position.set(sx, sr * 0.75, sz);
    sh.scale.set(1.3, 0.85, 1.2);
    g.add(sh);
  }

  return { group: g, clonedTextures };
}

/**
 * 5. DHAKA SOLAR-PANEL STREETLAMP POLE (Exact match to Street View photos 4 & 5 along Sonargaon Janapath Rd!)
 * Includes angled top photovoltaic panel, twin curved arms, and optional colorful Dhaka coaching banner!
 */
export function createSolarStreetLamp(
  textures: DhakaTextureLibrary,
  withCoachingAd: boolean
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.45, metalness: 0.65 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.22, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.75,
  });

  // Tall galvanized shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 8.2, 8), poleMat);
  shaft.position.y = 4.1;
  shaft.castShadow = true;
  g.add(shaft);

  // Twin curved cantilever arms extending over both road sides
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.08), poleMat);
    arm.position.set(dir * 1.05, 7.9, 0);
    arm.rotation.z = dir * 0.14;
    g.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.24), lampGlowMat);
    head.position.set(dir * 2.02, 8.05, 0);
    g.add(head);
  }

  // Angled top Solar Photovoltaic Panel (iconic feature in both Fire Service & BRTA Street View photos!)
  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.85), solarMat);
  solarPanel.position.set(0, 8.45, 0);
  solarPanel.rotation.x = 0.35;
  g.add(solarPanel);

  // Optional Dhaka colorful streetlamp ad poster ("জুনিয়র বৃত্তি · উত্তরা শাখা")
  if (withCoachingAd) {
    const adMat = new THREE.MeshStandardMaterial({
      map: textures.poleCoachingAd,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const adBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.45), adMat);
    adBoard.position.set(0, 4.35, 0.16);
    g.add(adBoard);
  }

  return g;
}

/**
 * 6. RUPAYAN CITY UTTARA GRAND ENTRANCE GATE (Exact match to Street View image_d53c19bc.png!)
 * Placed on the LEFT side of Sonargaon Janapath Rd right after BRTA Office (beginning of Khalpar):
 * - Monumental cream/stone colonnaded gate arch spanning ~34m wide with dark iron gates & lamp posts
 * - Sculpted crown emblem reading "RUPAYAN CITY UTTARA · রূপায়ণ সিটি উত্তরা" + "SALES OFFICE OPEN" banner
 * - Modern high-rise residential towers of Rupayan City rising behind the entrance plaza!
 */
export function buildRupayanCityUttara(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2dbcd, roughness: 0.72 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xc9bfa9, roughness: 0.78 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.72 });
  const roadPadMat = new THREE.MeshStandardMaterial({ color: 0xb6aca0, roughness: 0.9 });
  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.85,
  });

  // Grand stone-paved entrance driveway & extended forecourt plaza (so Rupayan City sits realistically set back from the main road — Image 3!)
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(54, 44), roadPadMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.04, 4.5);
  plaza.receiveShadow = true;
  g.add(plaza);

  // Lush roadside green tree/shrub boundary buffer in front of the outer Rupayan walls (exact Image 3 left foliage!)
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f7035, roughness: 0.88 });
  for (const hx of [-21.5, -14.5, 15.0, 21.5]) {
    const hedge = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), hedgeMat);
    hedge.scale.set(1.5, 0.9, 1.1);
    hedge.position.set(hx, 1.4, 13.8);
    g.add(hedge);
  }

  // Monumental Colonnaded Entrance Arch running along the compound frontage (z = 7.6)
  const gateZ = 7.6;

  // 6 Tall Architectural Stone Gate Piers
  const pierXs = [-16.5, -10.5, -4.5, 4.5, 10.5, 16.5];
  for (const px of pierXs) {
    const isMain = Math.abs(px) < 6;
    const w = isMain ? 1.55 : 1.15;
    const h = isMain ? 7.6 : 6.6;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stoneMat);
    pier.position.set(px, h * 0.5, gateZ);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);

    // Pedestal plinth & cornice cap
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.75, w + 0.35), stoneTrimMat);
    plinth.position.set(px, 0.38, gateZ);
    g.add(plinth);

    // Classic Victorian black gate lamp posts perched on outer & mid piers (exact detail from image_d53c19bc.png!)
    if (!isMain) {
      const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 6), ironMat);
      lPole.position.set(px, h + 1.15, gateZ);
      g.add(lPole);
      for (const gx of [-0.42, 0.42]) {
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampGlow);
        globe.position.set(px + gx, h + 2.2, gateZ);
        g.add(globe);
      }
    }
  }

  // Sweeping Horizontal Architrave Lintels spanning the colonnade
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(35.0, 1.35, 1.65), stoneMat);
  mainBeam.position.set(0, 6.85, gateZ);
  mainBeam.castShadow = true;
  g.add(mainBeam);

  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(35.8, 0.36, 1.95), stoneTrimMat);
  upperCornice.position.set(0, 7.65, gateZ);
  g.add(upperCornice);

  // Ornate Wrought-Iron Security Gate Bars between side piers
  for (const [xA, xB] of [
    [-16.0, -11.0],
    [-10.0, -5.0],
    [5.0, 10.0],
    [11.0, 16.0],
  ]) {
    const span = xB - xA;
    const cx = (xA + xB) * 0.5;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.14, 0.14), ironMat);
    topRail.position.set(cx, 3.6, gateZ);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.14, 0.14), ironMat);
    botRail.position.set(cx, 0.7, gateZ);
    g.add(topRail, botRail);

    const barCount = 7;
    for (let b = 0; b < barCount; b++) {
      const bx = xA + 0.4 + (b / (barCount - 1)) * (span - 0.8);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.1, 6), ironMat);
      bar.position.set(bx, 2.2, gateZ);
      g.add(bar);
    }
  }

  // Iconic Central Sculpted Parapet Crown holding "RUPAYAN CITY UTTARA" Logo!
  const crownBacking = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.3, 0.7), stoneMat);
  crownBacking.position.set(-2.4, 9.7, gateZ);
  crownBacking.castShadow = true;
  g.add(crownBacking);

  const logoMat = new THREE.MeshStandardMaterial({
    map: textures.rupayanCityLogo,
    roughness: 0.35,
  });
  const logoFace = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.0, 0.14), [
    stoneTrimMat,
    stoneTrimMat,
    stoneTrimMat,
    stoneTrimMat,
    logoMat,
    logoMat,
  ]);
  logoFace.position.set(-2.4, 9.7, gateZ + 0.36);
  g.add(logoFace);

  // "SALES OFFICE OPEN" Gold Banner on the right arch span (exact Street View detail!)
  const salesBanner = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.45, 0.2),
    new THREE.MeshStandardMaterial({ map: textures.rupayanSalesBanner, roughness: 0.38 })
  );
  salesBanner.position.set(9.8, 8.2, gateZ + 0.4);
  g.add(salesBanner);

  // Modern Rupayan City Uttara High-Rise Residential Towers rising behind the grand gate
  const winMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.22, metalness: 0.45 });
  const towerSpecs = [
    { x: -12.5, z: -12.0, w: 12.0, h: 24.0, d: 10.0, col: 0xebe6dc },
    { x: 2.5, z: -14.5, w: 13.5, h: 28.0, d: 10.5, col: 0xe2e8f0 },
    { x: 16.5, z: -11.5, w: 11.5, h: 22.0, d: 9.5, col: 0xddd6ca },
  ];
  for (const ts of towerSpecs) {
    const tBody = new THREE.Mesh(
      new THREE.BoxGeometry(ts.w, ts.h, ts.d),
      new THREE.MeshStandardMaterial({ color: ts.col, roughness: 0.75 })
    );
    tBody.position.set(ts.x, ts.h * 0.5, ts.z);
    tBody.castShadow = true;
    g.add(tBody);

    const floorCount = Math.floor(ts.h / 3.6);
    for (let f = 1; f < floorCount; f++) {
      const wStrip = new THREE.Mesh(new THREE.BoxGeometry(ts.w - 1.2, 1.4, ts.d + 0.2), winMat);
      wStrip.position.set(ts.x, f * 3.5, ts.z);
      g.add(wStrip);
    }
  }

  // Lush ornamental trees flanking the Rupayan City gate
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a33, roughness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  for (const [tx, tz] of [
    [-19.5, 6.2],
    [19.5, 5.8],
    [-14.0, 1.5],
    [13.5, 1.2],
  ]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 3.0, 7), trunkMat);
    tr.position.set(tx, 1.5, tz);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), leafMat);
    cr.position.set(tx, 4.2, tz);
    cr.castShadow = true;
    g.add(tr, cr);
  }

  return g;
}

/**
 * 7. KHALPAR GRAND MOSQUE ("খালপাড় বড় জামে মসজিদ" — Exact match to Street View image_9925a1c1.png!)
 * Placed on the RIGHT side right beside Khalpar Bridge:
 * - Impressive 4-story cream/sandstone grand mosque wrapped with golden-yellow Islamic pointed-arch jali windows
 * - 3 emerald-green bulbous domes on the rooftop + tall slender emerald-green & cream tiered minaret
 * - Lush trees & colorful roadside market umbrellas lining the canal bank in front!
 */
export function buildKhalparGrandMosque(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd3c9b6, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb7ab95, roughness: 0.82 });
  const facadeMat = new THREE.MeshStandardMaterial({
    map: textures.khalparMosqueFacade,
    roughness: 0.65,
  });
  const domeGreenMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.32,
    metalness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.78,
  });

  // Elevated stone plinth terrace along the Khalpar canal bank
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 22), trimMat);
  plinth.position.set(0, 0.55, -2.5);
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main 4-Story Grand Mosque Hall with golden pointed-arch jali windows on all 4 facades!
  const hallW = 19.5;
  const hallH = 16.5;
  const hallD = 17.5;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, hallD), [
    facadeMat,
    facadeMat,
    stoneMat,
    stoneMat,
    facadeMat,
    facadeMat,
  ]);
  hall.position.set(0, 1.1 + hallH * 0.5, -2.5);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Decorative stepped rooftop cornice parapet
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.9, 0.95, hallD + 0.9), trimMat);
  cornice.position.set(0, 1.1 + hallH + 0.45, -2.5);
  g.add(cornice);

  // Roof penthouse / staircase block (matches image_9925a1c1.png roof silhouette!)
  const roofBox = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 5.2), stoneMat);
  roofBox.position.set(3.2, 1.1 + hallH + 1.5, -1.2);
  g.add(roofBox);

  // Iconic EMERALD-GREEN BULBOUS DOMES with golden spires on rooftop!
  const domeSpecs = [
    { x: -2.2, z: -2.5, r: 3.6, yOff: 0 },
    { x: 5.5, z: -6.2, r: 2.1, yOff: -0.3 },
    { x: -6.2, z: -6.2, r: 2.1, yOff: -0.3 },
  ];
  for (const ds of domeSpecs) {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(ds.r * 0.94, ds.r * 0.98, 1.3, 16),
      stoneMat
    );
    drum.position.set(ds.x, 1.1 + hallH + 1.1 + ds.yOff, ds.z);
    g.add(drum);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(ds.r, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      domeGreenMat
    );
    dome.position.set(ds.x, 1.1 + hallH + 1.5 + ds.yOff, ds.z);
    dome.castShadow = true;
    g.add(dome);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.9, 8), goldMat);
    spire.position.set(ds.x, 1.1 + hallH + 1.5 + ds.r + 0.7 + ds.yOff, ds.z);
    g.add(spire);
  }

  // Tall Slender Tiered Emerald-Green & Sandstone MINARET (মিনার) rising prominently beside the mosque!
  const minaret = new THREE.Group();
  minaret.position.set(10.8, 0, 4.8);
  const mBase = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 14.0, 8), stoneMat);
  mBase.position.y = 7.0;
  mBase.castShadow = true;
  minaret.add(mBase);

  const mBalcony1 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.5, 0.85, 8), domeGreenMat);
  mBalcony1.position.y = 14.3;
  minaret.add(mBalcony1);

  const mUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 7.2, 8), stoneMat);
  mUpper.position.y = 18.2;
  minaret.add(mUpper);

  const mBalcony2 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.2, 0.75, 8), domeGreenMat);
  mBalcony2.position.y = 22.0;
  minaret.add(mBalcony2);

  const mCupola = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.6, 8), domeGreenMat);
  mCupola.position.y = 24.1;
  minaret.add(mCupola);

  const mFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.6, 6), goldMat);
  mFinial.position.y = 26.5;
  minaret.add(mFinial);
  g.add(minaret);

  // Roadside trees & colorful Dhaka market umbrellas in front of the mosque (exact detail from image_9925a1c1.png!)
  const umbrellaColors = [0xdc2626, 0x2563eb, 0xeab308, 0x16a34a, 0x9333ea];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  for (let u = 0; u < 5; u++) {
    const ux = -9.5 + u * 4.6;
    const uz = 9.4 + (u % 2) * 1.1;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), poleMat);
    pole.position.set(ux, 1.25, uz);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 0.55, 8),
      new THREE.MeshStandardMaterial({
        color: umbrellaColors[u % umbrellaColors.length],
        roughness: 0.72,
        side: THREE.DoubleSide,
      })
    );
    canopy.position.set(ux, 2.55, uz);
    g.add(pole, canopy);
  }

  // Signature Row of 5 GREEN & RED DHAKA LOCAL BUSES ("রাইদা পরিবহন") parked side-by-side right in front of
  // Khalpar Grand Mosque along the double-road shoulder (exact visual match to Street View Image 2!)
  const busGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.14 });
  const busRedStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const busYellowStripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  const busGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.16, metalness: 0.55 });
  const busTireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });
  const busWheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 10);
  busWheelGeo.rotateZ(Math.PI / 2);

  for (let b = 0; b < 5; b++) {
    const bus = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.75, 8.2), busGreenMat);
    bBody.position.y = 1.78;
    bBody.castShadow = true;
    bus.add(bBody);

    const redBand = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.45, 8.26), busRedStripeMat);
    redBand.position.y = 1.28;
    bus.add(redBand);

    const yelBand = new THREE.Mesh(new THREE.BoxGeometry(2.47, 0.18, 8.28), busYellowStripeMat);
    yelBand.position.y = 1.56;
    bus.add(yelBand);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.05, 0.1), busGlassMat);
    frontGlass.position.set(0, 2.38, 4.08);
    bus.add(frontGlass);

    for (const sx of [-1.22, 1.22]) {
      const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 6.4), busGlassMat);
      sWin.position.set(sx, 2.34, -0.2);
      bus.add(sWin);
    }

    for (const [wx, wz] of [
      [-1.12, 2.45],
      [1.12, 2.45],
      [-1.12, -2.35],
      [1.12, -2.35],
    ]) {
      const w = new THREE.Mesh(busWheelGeo, busTireMat);
      w.position.set(wx, 0.46, wz);
      bus.add(w);
    }

    // Parked nose-out toward the double road (+Z local), lined up cleanly right in front of the Mosque!
    bus.position.set(-10.2 + b * 4.9, 0.04, 10.6);
    bus.rotation.y = 0.24;
    g.add(bus);
  }

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a33, roughness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  for (const [tx, tz] of [
    [-13.2, 6.8],
    [14.2, 6.2],
  ]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 3.2, 7), trunkMat);
    tr.position.set(tx, 1.6, tz);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), leafMat);
    cr.position.set(tx, 4.4, tz);
    g.add(tr, cr);
  }

  return g;
}

/**
 * 8. KHALPAR MOR INTERSECTION ("খালপাড় মোড় · নয়নগর রোড" — Exact match to Street View image_668316e6.png!)
 * Oriented with rotation.y = yaw:
 *   +Z local = Forward (Eastbound toward Sector 12)
 *   -X local = RIGHT side (South) -> ICONIC CURVED 6-STORY HABIB COMPLEX / KHALPAR MARKET!
 *   +X local = LEFT side (North)  -> Bustling Khalpar Mor Bazaar Stalls + Multi-Story Corner Apartments!
 */
export function buildKhalparMorJunction(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  // Crossroad: Noyanogor Road cutting perpendicularly across Sonargaon Janapath Rd
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x86898e,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(118, 17.5), roadMat);
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(0, 0.025, 0);
  crossRoad.receiveShadow = true;
  g.add(crossRoad);

  // Low concrete traffic-channeling blocks at the Noyanogor Rd mouth (seen in image_668316e6.png!)
  const divMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  for (let d = 0; d < 4; d++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.55), divMat);
    blk.position.set(-14.5 - d * 2.8, 0.33, 6.2);
    blk.castShadow = true;
    g.add(blk);
  }

  // ICONIC RIGHT-FRONT CORNER LANDMARK: 6-STORY CURVED HABIB COMPLEX / KHALPAR MARKET!
  // (Clearly visible in Street View photos 2, 3, AND 4 at the exact right corner of Khalpar Mor!)
  const habibGroup = new THREE.Group();
  habibGroup.position.set(-22.5, 0, 18.5);

  const habibFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.habibComplexFacade,
    roughness: 0.68,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });

  // Sweeping Cylindrical Curved Corner Facade (matches the signature curved drum of Habib Complex!)
  const drumH = 21.0;
  const drumR = 11.2;
  const curvedDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(drumR, drumR, drumH, 24, 1, false),
    [habibFacadeMat, roofMat, roofMat]
  );
  curvedDrum.position.set(0, drumH * 0.5, 0);
  // Rotate so the bright front text wraps right toward approaching West-to-East travelers!
  curvedDrum.rotation.y = Math.PI * 0.72;
  curvedDrum.castShadow = true;
  curvedDrum.receiveShadow = true;
  habibGroup.add(curvedDrum);

  // Connected rectangular commercial wing extending back along the right corner
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, drumH - 0.5, 13.5),
    new THREE.MeshStandardMaterial({ color: 0xc2bbb0, roughness: 0.85 })
  );
  wing.position.set(-6.5, (drumH - 0.5) * 0.5, 5.5);
  wing.castShadow = true;
  habibGroup.add(wing);

  // Rooftop telecom antenna & concrete parapet accents
  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.25, 5.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.7 })
  );
  antenna.position.set(0, drumH + 2.6, 0);
  habibGroup.add(antenna);
  g.add(habibGroup);

  // LEFT SIDE OF KHALPAR MOR: Bustling Dhaka Roadside Tarpaulin Bazaar Stalls & Corner Apartments (image_668316e6.png!)
  const tarpColors = [0x15803d, 0x0284c7, 0xdc2626, 0xd97706];
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });

  for (let s = 0; s < 4; s++) {
    const stall = new THREE.Group();
    const sx = 14.5 + (s % 2) * 2.4;
    const sz = -13.5 + s * 4.4;
    stall.position.set(sx, 0, sz);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 3.2), woodMat);
    counter.position.y = 0.5;
    stall.add(counter);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.14, 3.8),
      new THREE.MeshStandardMaterial({ color: tarpColors[s % tarpColors.length], roughness: 0.78 })
    );
    roof.position.y = 2.65;
    roof.rotation.z = -0.14;
    roof.castShadow = true;
    stall.add(roof);

    for (const pz of [-1.4, 1.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), poleMat);
      p.position.set(-1.1, 1.3, pz);
      stall.add(p);
    }
    g.add(stall);
  }

  // Tall weathered grey Dhaka corner apartment behind the left bazaar stalls (exact silhouette in image_668316e6.png!)
  const leftCornerBldg = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 23.0, 15.5),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[1], roughness: 0.85 })
  );
  leftCornerBldg.position.set(24.5, 11.5, 15.5);
  leftCornerBldg.castShadow = true;
  g.add(leftCornerBldg);

  // Yellow & Red Bengali roadside shop signboards on the RIGHT-NEAR corner (before Noyanogor Rd!)
  const shopRow = new THREE.Group();
  shopRow.position.set(-17.5, 0, -13.5);
  const shopBody = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 4.4, 11.0),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 })
  );
  shopBody.position.y = 2.2;
  shopRow.add(shopBody);

  const yellowBanner = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.45, 8.8),
    new THREE.MeshStandardMaterial({ map: textures.shopSigns[1], roughness: 0.4 })
  );
  yellowBanner.position.set(4.35, 3.4, 0);
  shopRow.add(yellowBanner);
  g.add(shopRow);

  // Lush corner tree framing the right side of Khalpar Mor
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2a6630, roughness: 0.86 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 3.6, 7), trunkMat);
  tr.position.set(-14.5, 1.8, -6.5);
  const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), leafMat);
  cr.position.set(-14.5, 5.2, -6.5);
  cr.castShadow = true;
  g.add(tr, cr);

  return g;
}

/**
 * 9. RIGHT-SIDE CAR SERVICING, TYRE & ALLOY-WHEEL STORES ("গাড়ির সার্ভিসিং, টায়ার ও রিম শপ")
 * Exact match to Street View Image 3 placed along the RIGHT side (+tmpRight) of the Double Road
 * heading from Fire Service / Diabari School / BRTA toward Khalpar Grand Mosque:
 * - Long ~96m continuous row of corrugated-tin-roofed open-front car servicing & tyre repair bays
 * - Stacks of black rubber car tyres piled 3-5 high right outside every stall on the dusty shoulder
 * - Rows of shiny silver alloy wheel rims displayed hanging inside the open shop bays
 * - Red/blue tarp curtains, red air-compressor hoses, mechanics, Bengali servicing banners
 * - Silver & white sedans parked along the sandy shoulder outside getting serviced!
 */
export function buildRightSideCarServicingRow(textures: DhakaTextureLibrary): THREE.Group {
  const g = new THREE.Group();

  const rowLen = 96.0;
  const sandShoulderMat = new THREE.MeshStandardMaterial({ color: 0xc4b397, roughness: 0.96 });
  const tinWallMat = new THREE.MeshStandardMaterial({ color: 0x767b82, roughness: 0.68, metalness: 0.4 });
  const tinRoofMat = new THREE.MeshStandardMaterial({ color: 0x5f656e, roughness: 0.64, metalness: 0.45 });
  const darkInteriorMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.88 });
  const redTarpMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 });
  const blueTarpMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8 });
  const rubberTyreMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.88 });
  const silverRimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.24,
    metalness: 0.82,
  });
  const hoseRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  // Wide dusty gravel service shoulder running in front of all servicing bays (local +Z faces the Double Road!)
  const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(rowLen + 8, 12.5), sandShoulderMat);
  shoulder.rotation.x = -Math.PI / 2;
  shoulder.position.set(0, 0.035, 3.8);
  shoulder.receiveShadow = true;
  g.add(shoulder);

  // Back wall + continuous sloped corrugated-tin roof spanning 10 connected car servicing bays
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(rowLen, 3.2, 0.35), tinWallMat);
  backWall.position.set(0, 1.6, -4.6);
  backWall.castShadow = true;
  g.add(backWall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(rowLen + 1.4, 0.18, 7.6), tinRoofMat);
  roof.position.set(0, 3.35, -1.2);
  roof.rotation.x = 0.09;
  roof.castShadow = true;
  g.add(roof);

  // Dark interior workshop recess + corrugated tin end-cap walls + partition walls between bays
  const bayInterior = new THREE.Mesh(new THREE.BoxGeometry(rowLen - 0.6, 3.05, 5.4), darkInteriorMat);
  bayInterior.position.set(0, 1.52, -1.9);
  g.add(bayInterior);

  const bayCount = 10;
  const bayW = rowLen / bayCount;
  const tyreGeo = new THREE.TorusGeometry(0.36, 0.14, 7, 14);
  tyreGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12);
  rimGeo.rotateX(Math.PI / 2);

  for (let i = 0; i <= bayCount; i++) {
    const px = -rowLen * 0.5 + i * bayW;
    // Front timber/iron shed support column
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 3.15, 6), postMat);
    post.position.set(px, 1.58, 2.0);
    g.add(post);

    // Side corrugated end walls & alternating red/blue tarp curtains
    if (i === 0 || i === bayCount) {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.15, 6.6), tinWallMat);
      endWall.position.set(px, 1.58, -1.3);
      g.add(endWall);
    } else if (i % 3 === 1) {
      const curtain = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 2.85, 2.4),
        i % 2 === 0 ? blueTarpMat : redTarpMat
      );
      curtain.position.set(px, 1.45, 0.9);
      g.add(curtain);
    }

    if (i < bayCount) {
      const bx = px + bayW * 0.5;

      // Iconic VERTICAL STACKS OF BLACK RUBBER TYRES piled outside every servicing shop (exact Image 3!)
      for (const [txOff, tzOff, stackH] of [
        [-2.8, 2.75, 4 + (i % 3)],
        [-1.95, 2.95, 3 + ((i + 1) % 3)],
        [2.3, 2.65, 3 + (i % 2)],
      ]) {
        for (let t = 0; t < stackH; t++) {
          const tyre = new THREE.Mesh(tyreGeo, rubberTyreMat);
          tyre.position.set(bx + txOff, 0.15 + t * 0.28, tzOff);
          tyre.castShadow = true;
          g.add(tyre);
        }
      }

      // Single loose tyre lying flat on the sandy shoulder
      const flatTyre = new THREE.Mesh(tyreGeo, rubberTyreMat);
      flatTyre.position.set(bx - 3.6, 0.15, 3.5);
      g.add(flatTyre);

      // SHINY SILVER ALLOY WHEEL RIMS displayed in a grid inside the open bay (exact Image 3 center stall!)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          const rim = new THREE.Mesh(rimGeo, silverRimMat);
          rim.position.set(bx - 1.5 + col * 0.85, 1.15 + row * 0.72, 0.85);
          g.add(rim);
        }
      }

      // Red compressed-air hose stand next to tyre stacks (exact Image 3 detail!)
      if (i % 2 === 0) {
        const airStand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), hoseRedMat);
        airStand.position.set(bx - 2.35, 0.7, 3.35);
        g.add(airStand);
      }
    }
  }

  // Crisp Bengali Servicing Shop Signboard Banners spaced along the tin roof fascia!
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.carServicingSign,
    roughness: 0.4,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  for (const sx of [-30, 0, 30]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.65, 0.16), [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      signMat,
      signMat,
    ]);
    board.position.set(sx, 3.95, 2.25);
    g.add(board);
  }

  // 4 Silver & White Sedans parked along the dusty shoulder right outside getting serviced (exact Image 3!)
  const serviceCarSpecs: [number, number, number, number][] = [
    [-34, 6.2, 0xcbd5e1, Math.PI * 0.52],
    [-10, 6.4, 0xf8fafc, Math.PI * 0.48],
    [14, 6.1, 0x94a3b8, Math.PI * 0.54],
    [36, 6.3, 0xe2e8f0, Math.PI * 0.46],
  ];
  for (const [cx, cz, col, ry] of serviceCarSpecs) {
    const car = createCarModel(col);
    car.position.set(cx, 0.04, cz);
    car.rotation.y = ry;
    g.add(car);
  }

  // Background leafy trees & mid-rise buildings rising behind the car servicing tin sheds (Image 3 backdrop!)
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a33, roughness: 0.86 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  for (let t = 0; t < 6; t++) {
    const tx = -40 + t * 16.0;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 4.0, 7), trunkMat);
    tr.position.set(tx, 2.0, -8.5);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2 + (t % 2) * 0.7, 1), leafMat);
    cr.position.set(tx, 5.8, -8.5);
    cr.castShadow = true;
    g.add(tr, cr);
  }
  for (const [bx, bh, fi] of [
    [-26, 15.5, 1],
    [8, 18.0, 2],
    [36, 14.5, 0],
  ]) {
    const bgBldg = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, bh, 11.5),
      new THREE.MeshStandardMaterial({ map: textures.buildingFacades[fi], roughness: 0.82 })
    );
    bgBldg.position.set(bx, bh * 0.5, -18.5);
    bgBldg.castShadow = true;
    g.add(bgBldg);
  }

  return g;
}


