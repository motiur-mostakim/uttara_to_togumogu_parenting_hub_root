import * as THREE from 'three';
import { SONARGAON_BOULEVARD_Z } from '../data/routeData';
import { DhakaTextureLibrary } from './textures';
import { createRickshawModel, createYellowCargoTruckModel } from './vehicles';

/**
 * Helper: Creates a lush tall Dhaka boulevard neem/mahogany tree for the raised central planter median (Images 3–11).
 */
function createMedianTree(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x266c31, roughness: 0.86 });
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x35873e, roughness: 0.84 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x4b9e49, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 3.6, 7), trunkMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  g.add(trunk);

  const crowns: [number, number, number, number, THREE.MeshStandardMaterial][] = [
    [0, 4.4, 0, 1.85, leafDark],
    [0.9, 5.2, 0.35, 1.45, leafMid],
    [-0.85, 5.0, -0.3, 1.4, leafMid],
    [0.2, 6.0, -0.2, 1.25, leafBright],
  ];
  for (const [cx, cy, cz, r, mat] of crowns) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    c.position.set(cx, cy, cz);
    c.rotation.y = seed * 0.7;
    c.castShadow = true;
    g.add(c);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Helper: Creates a double-armed Dhaka concrete/steel streetlight pole down the center median (Images 2, 7, 8, 9, 10, 11).
 */
function createMedianDoubleLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.65 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.8,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 8.8, 8), poleMat);
  shaft.position.y = 4.4;
  shaft.castShadow = true;
  g.add(shaft);

  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 6), poleMat);
    arm.rotation.x = dir * 1.18;
    arm.position.set(0, 9.0, dir * 1.0);
    g.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.62), glowMat);
    head.position.set(0, 9.42, dir * 2.05);
    g.add(head);
  }
  return g;
}

/**
 * Helper: Creates a realistic commercial/institutional Dhaka building with a prominent front signboard panel.
 * Local front faces +Z.
 */
function createSignedBuilding(opts: {
  width: number;
  height: number;
  depth: number;
  bodyColor: number;
  facadeTex?: THREE.Texture;
  signTex: THREE.Texture;
  signWidth: number;
  signHeight: number;
  signY: number;
  glassTint?: number;
  upperBandColor?: number;
}): THREE.Group {
  const g = new THREE.Group();
  const sideMat = new THREE.MeshStandardMaterial({ color: opts.bodyColor, roughness: 0.84 });
  const frontMat = opts.facadeTex
    ? new THREE.MeshStandardMaterial({ map: opts.facadeTex, roughness: 0.72 })
    : new THREE.MeshStandardMaterial({ color: opts.bodyColor, roughness: 0.76 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(opts.width, opts.height, opts.depth), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    frontMat,
    frontMat,
  ]);
  body.position.y = opts.height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Optional reflective curtain-glass upper facade bay
  if (opts.glassTint !== undefined) {
    const glassPanel = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width * 0.88, opts.height * 0.58, 0.16),
      new THREE.MeshStandardMaterial({
        color: opts.glassTint,
        roughness: 0.16,
        metalness: 0.72,
      })
    );
    glassPanel.position.set(0, opts.height * 0.66, opts.depth * 0.5 + 0.08);
    g.add(glassPanel);
  }

  // Optional colored architectural roof parapet band
  if (opts.upperBandColor !== undefined) {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width + 0.3, 0.85, opts.depth + 0.25),
      new THREE.MeshStandardMaterial({ color: opts.upperBandColor, roughness: 0.6 })
    );
    band.position.y = opts.height + 0.4;
    g.add(band);
  }

  // Prominent Street View signboard
  const signBackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const signFrontMat = new THREE.MeshStandardMaterial({ map: opts.signTex, roughness: 0.36 });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(opts.signWidth, opts.signHeight, 0.24), [
    signBackMat,
    signBackMat,
    signBackMat,
    signBackMat,
    signFrontMat,
    signBackMat,
  ]);
  signMesh.position.set(0, opts.signY, opts.depth * 0.5 + 0.22);
  signMesh.castShadow = true;
  g.add(signMesh);

  // Classic Dhaka rooftop water tank
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 })
  );
  tank.position.set(opts.width * 0.26, opts.height + 0.85, -1.0);
  g.add(tank);

  return g;
}

/**
 * Helper: Creates the red diamond 999 emergency median sign seen across Images 2, 8, 9, 10 & 11.
 */
function createMedian999Post(tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, 4.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.65 })
  );
  pole.position.y = 2.2;
  g.add(pole);

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 });
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
  // Faces both -X (Eastbound approaching) and +X (Westbound after U-turn)!
  const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 1.35), [
    faceMat,
    faceMat,
    sideMat,
    sideMat,
    sideMat,
    sideMat,
  ]);
  diamond.rotation.x = Math.PI / 4;
  diamond.position.y = 4.15;
  diamond.castShadow = true;
  g.add(diamond);

  return g;
}

/**
 * Builds the ENTIRE real-life Sonargaon Janapath Road Sector 12 Divided Boulevard from Khalpar Mor (X = 480)
 * through Rd 17B, HUIDA, Dhaka Women College, National Bank PLC / Akij Ceramics, Nur Habib Pilot High School /
 * Eagle Agency / 1st U-Turn, Best Buy Supershop, Bengal Tiles, Hong Kong Center (Opposite ToguMogu Hub),
 * Main U-Turn (Adrian Trade / Unique Ceramic on Left & Combe Restaurant & Bar / Fresh Agency on Right),
 * and back West past Monalisa Sanitary & Bengal Agencies right up to ToguMogu Parenting Hub!
 */
export function buildSector12SonargaonCorridor(textures: DhakaTextureLibrary): {
  group: THREE.Group;
  clonedTextures: THREE.Texture[];
} {
  const group = new THREE.Group();
  const clonedTextures: THREE.Texture[] = [];
  const zC = SONARGAON_BOULEVARD_Z; // -274.0

  // =========================================================================
  // 1. STRAIGHT 25M-WIDE DIVIDED BOULEVARD ASPHALT + SIDEWALKS + CURBS
  //    X = 478 .. 926, Z = -286.5 (North edge) .. -261.5 (South edge)
  // =========================================================================
  const roadLen = 448;
  const roadCenterX = 702;

  const roadTex = textures.roadAsphalt.clone();
  roadTex.wrapS = THREE.ClampToEdgeWrapping;
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 30);
  roadTex.needsUpdate = true;
  clonedTextures.push(roadTex);

  // Rotate PlaneGeometry so U runs along Z (road width 25m) and V runs along X (length 448m)
  const boulevardRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(25.0, roadLen),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0.04 })
  );
  boulevardRoad.rotation.x = -Math.PI / 2;
  boulevardRoad.rotation.z = Math.PI / 2;
  boulevardRoad.position.set(roadCenterX, 0.015, zC);
  boulevardRoad.receiveShadow = true;
  group.add(boulevardRoad);

  // Zebra crosswalk at Rd 17/A near HUIDA Sanitary (exact detail from Image 3!)
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
  for (let sz = -10.5; sz <= 10.5; sz += 1.6) {
    if (Math.abs(sz) < 1.8) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 0.72), stripeMat);
    bar.position.set(576, 0.025, zC + sz);
    group.add(bar);
  }

  // North & South brick-red sidewalks + yellow-black outer curbs (X = 496 .. 924)
  const swTex = textures.brickSidewalk.clone();
  swTex.wrapS = THREE.RepeatWrapping;
  swTex.wrapT = THREE.RepeatWrapping;
  swTex.repeat.set(55, 2);
  swTex.needsUpdate = true;
  clonedTextures.push(swTex);
  const swMat = new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.9 });

  const curbTex = textures.curbStripes.clone();
  curbTex.wrapS = THREE.RepeatWrapping;
  curbTex.wrapT = THREE.ClampToEdgeWrapping;
  curbTex.repeat.set(62, 1);
  curbTex.needsUpdate = true;
  clonedTextures.push(curbTex);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.82 });

  // North sidewalk & curb split cleanly around the open Rd No. 18 (Dhaka Women College) side road (X = 583 .. 599)!
  for (const [segStart, segEnd] of [
    [496, 583],
    [599, 924],
  ]) {
    const segW = segEnd - segStart;
    const segCx = (segStart + segEnd) * 0.5;
    const nWalk = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.28, 5.2), swMat);
    nWalk.position.set(segCx, 0.14, zC - 15.1);
    nWalk.receiveShadow = true;
    group.add(nWalk);

    const nCurb = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.32, 0.45), curbMat);
    nCurb.position.set(segCx, 0.16, zC - 12.6);
    group.add(nCurb);
  }

  // South sidewalk & curb (Z = -261.5 .. -256.5) — leave clean drop-off apron in front of ToguMogu Hub (X = 776..800)!
  const southWalk = new THREE.Mesh(new THREE.BoxGeometry(428, 0.28, 5.2), swMat);
  southWalk.position.set(710, 0.14, zC + 15.1);
  southWalk.receiveShadow = true;
  group.add(southWalk);

  const southCurb = new THREE.Mesh(new THREE.BoxGeometry(428, 0.32, 0.45), curbMat);
  southCurb.position.set(710, 0.16, zC + 12.6);
  group.add(southCurb);

  // =========================================================================
  // 2. CENTRAL MEDIAN: WALTON BARRIERS (Image 2) + RAISED CONCRETE TREE PLANTER
  //    WITH EXACT TWO REAL U-TURN OPENINGS (X = 682..704 & X = 852..884)!
  // =========================================================================

  // (a) Yellow-Green WALTON Steel Median Barriers right after Khalpar Mor (X = 502 .. 534 — Image 2!)
  const waltonMat = new THREE.MeshStandardMaterial({ map: textures.waltonBarrier, roughness: 0.45 });
  const yellowBarMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.3 });
  for (let wx = 504; wx <= 532; wx += 4.6) {
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.15, 0.22), waltonMat);
    barrier.position.set(wx, 0.72, zC);
    barrier.castShadow = true;
    group.add(barrier);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.12, 0.28), yellowBarMat);
    topRail.position.set(wx, 1.32, zC);
    group.add(topRail);
  }

  // (b) Continuous Raised Concrete Tree-Planter Median Wall with Murals (Images 3–11!)
  const medianWallMat = new THREE.MeshStandardMaterial({
    map: textures.medianMuralWall,
    roughness: 0.88,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b4236, roughness: 0.96 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f7a34, roughness: 0.86 });

  const medianSegments: [number, number][] = [
    [538, 682], // Rd 17/A -> Dhaka Women College -> National Bank / Akij -> Nur Habib School
    [704, 852], // After 1st U-Turn -> Best Buy -> Bengal Tiles -> Hong Kong Center / Opposite ToguMogu -> Bengal Agencies
    [884, 922], // East of Main U-Turn toward Zamzam Tower
  ];

  for (const [xStart, xEnd] of medianSegments) {
    const len = xEnd - xStart;
    const cx = (xStart + xEnd) * 0.5;

    // Raised concrete planter box
    const planter = new THREE.Mesh(new THREE.BoxGeometry(len, 0.86, 2.2), medianWallMat);
    planter.position.set(cx, 0.43, zC);
    planter.castShadow = true;
    planter.receiveShadow = true;
    group.add(planter);

    // Dark soil bed inside planter top
    const soil = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.08, 1.75), soilMat);
    soil.position.set(cx, 0.88, zC);
    group.add(soil);

    // Tall lush green neem/mahogany trees & shrubs down the median!
    for (let tx = xStart + 4; tx <= xEnd - 4; tx += 11.5) {
      const tree = createMedianTree(0.88 + ((Math.round(tx) * 7) % 5) * 0.07, tx);
      tree.position.set(tx, 0.86, zC);
      group.add(tree);

      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), bushMat);
      shrub.position.set(tx + 5.2, 1.25, zC);
      shrub.scale.set(1.3, 0.72, 1.1);
      group.add(shrub);
    }

    // Double-armed Dhaka streetlight poles along the median
    for (let lx = xStart + 12; lx <= xEnd - 8; lx += 34) {
      const lamp = createMedianDoubleLamp();
      lamp.position.set(lx, 0.82, zC);
      group.add(lamp);
    }
  }

  // (c) Iconic Red 999 Diamond Emergency Signs on the median (especially at BOTH U-Turn noses!)
  for (const x999 of [536, 681, 782, 851]) {
    const sign999 = createMedian999Post(textures.median999Sign);
    sign999.position.set(x999, 0.85, zC);
    group.add(sign999);
  }

  // (d) Orange GOLDEN BUDS INTERNATIONAL SCHOOL median signboard near Dhaka Women College (Image 4!)
  const gbBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.9, 2.5),
    [
      new THREE.MeshStandardMaterial({ map: textures.goldenBudsMedianSign, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: textures.goldenBudsMedianSign, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
    ]
  );
  gbBoard.position.set(604, 2.25, zC);
  gbBoard.castShadow = true;
  group.add(gbBoard);

  // =========================================================================
  // 3. REAL STREET VIEW BUILDINGS — NORTH SIDE (LEFT WHEN DRIVING EAST, Z ≈ -299, FACING +Z)
  // =========================================================================
  const northZ = zC - 24.5; // -298.5 (front wall at z = -292.0, flush with North sidewalk!)

  // IMAGE 2 (X = 524): XTREME FITNESS GYM + Standard Bank PLC + Tehari Ghar + Notary Public
  const xtremeBuilding = createSignedBuilding({
    width: 24,
    height: 22,
    depth: 13,
    bodyColor: 0x8e918a,
    facadeTex: textures.buildingFacades[1],
    signTex: textures.xtremeGymBanner,
    signWidth: 21.5,
    signHeight: 11.2,
    signY: 6.4,
    upperBandColor: 0x166534,
  });
  xtremeBuilding.position.set(524, 0, northZ);
  group.add(xtremeBuilding);

  // IMAGE 3 (X = 562): Iconic Bright-Blue HUIDA — THE DHAKA SANITARY (SMAB) Showroom!
  const huidaGroup = new THREE.Group();
  huidaGroup.position.set(562, 0, northZ);
  const huidaBody = new THREE.Mesh(
    new THREE.BoxGeometry(26, 13.5, 13),
    new THREE.MeshStandardMaterial({ color: 0xdce4ed, roughness: 0.72 })
  );
  huidaBody.position.y = 6.75;
  huidaBody.castShadow = true;
  huidaGroup.add(huidaBody);
  // Wide dark-blue reflective showroom glass windows on ground & 2nd floor
  const huidaGlass = new THREE.Mesh(
    new THREE.BoxGeometry(24.5, 9.8, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.14, metalness: 0.75 })
  );
  huidaGlass.position.set(0, 5.4, 6.55);
  huidaGroup.add(huidaGlass);
  // Signature electric-blue horizontal HUIDA fascia!
  const huidaSign = new THREE.Mesh(
    new THREE.BoxGeometry(26.2, 3.2, 0.55),
    new THREE.MeshStandardMaterial({ map: textures.huidaSanitarySign, roughness: 0.34 })
  );
  huidaSign.position.set(0, 5.6, 6.75);
  huidaGroup.add(huidaSign);
  group.add(huidaGroup);

  // IMAGES 4 & 5 (X = 578..624): OPEN SIDE ROAD (Rd No. 18 / Road 07/A) + OVERHEAD "DHAKA WOMEN COLLEGE" ARCHWAY SIGNBOARD!
  // (NOT a solid building on the main road — an authentic open side street with stacked steel gantry signboards & Rahat's IELTS on the right corner building!)
  const sideRoadX = 591;
  const sideRoadGroup = new THREE.Group();
  sideRoadGroup.position.set(sideRoadX, 0, zC);

  // Open paved asphalt side road branching North (-Z) off Sonargaon Janapath Rd right after HUIDA!
  const sideAsphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 58),
    new THREE.MeshStandardMaterial({
      color: 0x868a8f,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  sideAsphalt.rotation.x = -Math.PI / 2;
  sideAsphalt.position.set(0, 0.045, -39.0);
  sideAsphalt.receiveShadow = true;
  sideRoadGroup.add(sideAsphalt);

  // Brick footpaths flanking both sides of Rd No. 18
  const sideWalkMat = new THREE.MeshStandardMaterial({ map: textures.brickSidewalk, roughness: 0.9 });
  for (const swX of [-8.2, 8.2]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 50), sideWalkMat);
    sw.position.set(swX, 0.11, -43.0);
    sideRoadGroup.add(sw);
  }

  // Tall steel overhead gateway archway spanning across Rd No. 18 with the exact 4 stacked signboards from Image 5!
  const gantrySteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.65 });
  const gateZ = -15.6;
  const gateSpan = 13.8;

  // Left & Right tall steel gantry support columns (leaving full open road clearance underneath!)
  for (const gx of [-gateSpan * 0.5, gateSpan * 0.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9.6, 8), gantrySteelMat);
    col.position.set(gx, 4.8, gateZ);
    col.castShadow = true;
    sideRoadGroup.add(col);
    const colFoot = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.65), gantrySteelMat);
    colFoot.position.set(gx, 0.38, gateZ);
    sideRoadGroup.add(colFoot);
  }

  // Overhead stacked horizontal signboard ("SEC INSTITUTE OF TECHNOLOGY" -> "বায়তুল মামুর মসজিদ" -> "ঢাকা উইমেন কলেজ" -> "এস এস এন্টারপ্রাইজ")
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: textures.dhakaWomenCollegeGateSign,
    roughness: 0.36,
  });
  const overheadSign = new THREE.Mesh(new THREE.BoxGeometry(gateSpan + 0.6, 4.5, 0.32), [
    gantrySteelMat,
    gantrySteelMat,
    gantrySteelMat,
    gantrySteelMat,
    gateSignMat,
    gateSignMat,
  ]);
  overheadSign.position.set(0, 7.25, gateZ);
  overheadSign.castShadow = true;
  sideRoadGroup.add(overheadSign);

  // Authentic concrete utility poles + overhead cables right at the corner of HUIDA & Rd No. 18 (exact Image 5!)
  const poleConcreteMat = new THREE.MeshStandardMaterial({ color: 0xb8b5ae, roughness: 0.88 });
  for (const [px, pz] of [
    [-7.9, -13.6],
    [7.9, -13.6],
    [-7.9, -29.0],
    [7.9, -29.0],
  ]) {
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 10.2, 7), poleConcreteMat);
    uPole.position.set(px, 5.1, pz);
    sideRoadGroup.add(uPole);
  }

  // Yellow-cabbed Dhaka pickup parked near the HUIDA/Rd 18 corner + pedal rickshaw turning down Rd No. 18 (exact Image 5!)
  const cornerTruck = createYellowCargoTruckModel();
  cornerTruck.position.set(-10.5, 0.04, -12.6);
  cornerTruck.rotation.y = Math.PI * 0.5;
  sideRoadGroup.add(cornerTruck);

  const sideRick = createRickshawModel(0x1d4ed8, 0xfacc15);
  sideRick.position.set(-2.4, 0.05, -21.5);
  sideRick.rotation.y = Math.PI;
  sideRoadGroup.add(sideRick);

  // Mid-rise Uttara residential/institutional buildings visible further INSIDE Rd No. 18 (giving true urban street depth!)
  const innerRoadBuildings: [number, number, number, number, number, number][] = [
    [-14.5, -36, 11, 18, 14, 1],
    [-14.5, -54, 11, 20, 14, 3],
    [15.0, -38, 11, 19, 14, 0],
    [15.0, -56, 11, 17, 14, 2],
  ];
  for (const [bx, bz, bw, bh, bd, fi] of innerRoadBuildings) {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ map: textures.buildingFacades[fi], roughness: 0.8 })
    );
    bldg.position.set(bx, bh * 0.5, bz);
    bldg.castShadow = true;
    sideRoadGroup.add(bldg);
  }
  group.add(sideRoadGroup);

  // RIGHT CORNER COMMERCIAL BUILDING PAST RD NO. 18 (X = 614): Features tall vertical red "RAHAT'S ENGLISH CARE · IELTS SPOKEN" billboard (exact Image 5 upper-right!)
  const rahCornerGroup = new THREE.Group();
  rahCornerGroup.position.set(614, 0, northZ);
  const rahBody = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, 22.0, 13.0),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[2], roughness: 0.78 })
  );
  rahBody.position.y = 11.0;
  rahBody.castShadow = true;
  rahCornerGroup.add(rahBody);

  // Ground-floor dark glass retail bays ("Nusrat Marble / Stonex")
  const rahGroundGlass = new THREE.Mesh(
    new THREE.BoxGeometry(17.2, 4.4, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.65 })
  );
  rahGroundGlass.position.set(0, 2.3, 6.55);
  rahCornerGroup.add(rahGroundGlass);

  // Tall vertical crimson RAHAT'S ENGLISH CARE / IELTS SPOKEN billboard mounted on upper-left facade (exact Image 5!)
  const rahSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 10.6, 0.36),
    new THREE.MeshStandardMaterial({ map: textures.rahatsIeltsBillboard, roughness: 0.34 })
  );
  rahSign.position.set(-4.6, 13.6, 6.72);
  rahCornerGroup.add(rahSign);
  group.add(rahCornerGroup);

  // IMAGE 5 (X = 642): NATIONAL BANK PLC + SAMSUNG / LG / Haier / TOSHIBA Showroom (Left!)
  const natBank = createSignedBuilding({
    width: 26,
    height: 23,
    depth: 13,
    bodyColor: 0xcbe0ee,
    facadeTex: textures.buildingFacades[2],
    signTex: textures.nationalBankSign,
    signWidth: 25.0,
    signHeight: 7.4,
    signY: 4.5,
    glassTint: 0x1d4ed8,
    upperBandColor: 0x0f766e,
  });
  natBank.position.set(642, 0, northZ);
  group.add(natBank);

  // IMAGE 6A (X = 676): NUR HABIB PILOT HIGH SCHOOL (নূর হাবীব পাইলট হাই স্কুল — Left!)
  const nurHabibSchool = createSignedBuilding({
    width: 22,
    height: 17,
    depth: 13,
    bodyColor: 0xe6dcc8,
    facadeTex: textures.buildingFacades[1],
    signTex: textures.nurHabibSchoolSign,
    signWidth: 21.0,
    signHeight: 4.6,
    signY: 5.4,
    upperBandColor: 0x0e7490,
  });
  nurHabibSchool.position.set(676, 0, northZ);
  group.add(nurHabibSchool);

  // IMAGE 6B (X = 702): EAGLE AGENCY (ঈগল এজেন্সী — Right beside Nur Habib School!)
  const eagleAgency = createSignedBuilding({
    width: 22,
    height: 22,
    depth: 13,
    bodyColor: 0xe5e7eb,
    facadeTex: textures.buildingFacades[2],
    signTex: textures.eagleAgencySign,
    signWidth: 21.0,
    signHeight: 4.4,
    signY: 5.6,
    glassTint: 0x334155,
    upperBandColor: 0xdc2626,
  });
  eagleAgency.position.set(702, 0, northZ);
  group.add(eagleAgency);

  // IMAGE 7 (X = 732): Mid-rise apartment / construction tower opposite Best Buy Supershop
  const northMid7 = new THREE.Mesh(
    new THREE.BoxGeometry(22, 20, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[0], roughness: 0.85 })
  );
  northMid7.position.set(732, 10, northZ);
  northMid7.castShadow = true;
  group.add(northMid7);

  // IMAGE 8 (X = 762): BENGAL TILES & SANITARY (বেঙ্গল টাইলস্ এন্ড স্যানিটারী + Fresh + CHARU — Left!)
  const bengalTiles = createSignedBuilding({
    width: 26,
    height: 19,
    depth: 13,
    bodyColor: 0xe2ddd4,
    facadeTex: textures.buildingFacades[1],
    signTex: textures.bengalTilesSign,
    signWidth: 25.4,
    signHeight: 7.4,
    signY: 4.6,
    upperBandColor: 0xdc2626,
  });
  bengalTiles.position.set(762, 0, northZ);
  group.add(bengalTiles);

  // IMAGE 9 (X = 792): HONG KONG CENTER + SWISH Tower (Left — DIRECTLY OPPOSITE TOGUMOGU PARENTING HUB!)
  const hongKongCenter = createSignedBuilding({
    width: 26,
    height: 24,
    depth: 13,
    bodyColor: 0x334155,
    facadeTex: textures.buildingFacades[2],
    signTex: textures.hongKongCenterSign,
    signWidth: 25.0,
    signHeight: 7.6,
    signY: 4.6,
    glassTint: 0x1e293b,
    upperBandColor: 0xcbb992,
  });
  hongKongCenter.position.set(792, 0, northZ);
  group.add(hongKongCenter);

  // Commercial block between Hong Kong Center & Main U-Turn (X = 826)
  const northBlock826 = new THREE.Mesh(
    new THREE.BoxGeometry(24, 21, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[4], roughness: 0.82 })
  );
  northBlock826.position.set(826, 10.5, northZ);
  northBlock826.castShadow = true;
  group.add(northBlock826);

  // IMAGE 10 LEFT OF U-TURN (X = 864): ADRIAN TRADE INTERNATIONAL + DBL CERAMICS + M/S UNIQUE CERAMIC AGENCY (RAK) + BRIGHT CERAMICS!
  const uturnAdrianBuilding = createSignedBuilding({
    width: 30,
    height: 24,
    depth: 13,
    bodyColor: 0xc7c2b8,
    facadeTex: textures.buildingFacades[1],
    signTex: textures.uturnLeftAdrianSign,
    signWidth: 28.6,
    signHeight: 11.4,
    signY: 6.4,
    glassTint: 0x1e293b,
    upperBandColor: 0x15803d,
  });
  uturnAdrianBuilding.position.set(864, 0, northZ);
  group.add(uturnAdrianBuilding);

  // Continuation building east of U-Turn (North side, X = 902)
  const northEastEnd = new THREE.Mesh(
    new THREE.BoxGeometry(24, 22, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[3], roughness: 0.84 })
  );
  northEastEnd.position.set(902, 11, northZ);
  group.add(northEastEnd);

  // =========================================================================
  // 4. REAL STREET VIEW BUILDINGS — SOUTH SIDE (RIGHT WHEN DRIVING EAST, LEFT AFTER U-TURN!)
  //    Z ≈ -249.5, ROTATED Math.PI SO FRONT FACES -Z (NORTH TOWARD ROAD)!
  //    *SLOT X = 774..802 IS KEPT CLEAR FOR FULL 4-STORY TOGUMOGU PARENTING HUB!*
  // =========================================================================
  const southZ = zC + 24.5; // -249.5 (front wall at z = -256.0, flush with South sidewalk!)

  // IMAGE 2 South (X = 526): Blue-glass commercial tower across from Xtreme Gym
  const southGlass526 = new THREE.Mesh(
    new THREE.BoxGeometry(24, 23, 13),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.25, metalness: 0.55 })
  );
  southGlass526.position.set(526, 11.5, southZ);
  southGlass526.castShadow = true;
  group.add(southGlass526);

  // IMAGE 3 South (X = 564): Uttara commercial building across from HUIDA
  const south564 = new THREE.Mesh(
    new THREE.BoxGeometry(24, 19, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[4], roughness: 0.82 })
  );
  south564.position.set(564, 9.5, southZ);
  south564.rotation.y = Math.PI;
  group.add(south564);

  // IMAGE 4 South (X = 602): Marble & Rosa Sanitary building across from Dhaka Women College
  const south602 = new THREE.Mesh(
    new THREE.BoxGeometry(24, 18, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[0], roughness: 0.82 })
  );
  south602.position.set(602, 9, southZ);
  south602.rotation.y = Math.PI;
  group.add(south602);

  // IMAGE 5 RIGHT (X = 642): AKIJ CERAMICS EXCLUSIVE DISPLAY CENTER + ASLAM LIGHTING PROJECT!
  const akijCeramics = createSignedBuilding({
    width: 26,
    height: 22,
    depth: 13,
    bodyColor: 0x18181b,
    signTex: textures.akijCeramicsSign,
    signWidth: 25.0,
    signHeight: 8.6,
    signY: 5.2,
    glassTint: 0x0f172a,
    upperBandColor: 0xdc2626,
  });
  akijCeramics.position.set(642, 0, southZ);
  akijCeramics.rotation.y = Math.PI;
  group.add(akijCeramics);

  // IMAGE 6 RIGHT (X = 692): CERAMIC GALLERY (Right across 1st U-Turn!)
  const ceramicGallery = createSignedBuilding({
    width: 26,
    height: 21,
    depth: 13,
    bodyColor: 0xcbd5e1,
    facadeTex: textures.buildingFacades[2],
    signTex: textures.ceramicGallerySign,
    signWidth: 22.0,
    signHeight: 4.8,
    signY: 4.8,
    glassTint: 0x1e3a5f,
    upperBandColor: 0xdc2626,
  });
  ceramicGallery.position.set(692, 0, southZ);
  ceramicGallery.rotation.y = Math.PI;
  group.add(ceramicGallery);

  // IMAGE 7 RIGHT (X = 732): Iconic Tall CRIMSON-RED FRAMED GLASS TOWER — BEST BUY SUPERSHOP!
  const bestBuyMatSide = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 });
  const bestBuyMatFront = new THREE.MeshStandardMaterial({
    map: textures.bestBuyFacade,
    roughness: 0.28,
    metalness: 0.25,
  });
  const bestBuyTower = new THREE.Mesh(new THREE.BoxGeometry(28, 25, 13.5), [
    bestBuyMatSide,
    bestBuyMatSide,
    bestBuyMatSide,
    bestBuyMatSide,
    bestBuyMatFront,
    bestBuyMatFront,
  ]);
  bestBuyTower.position.set(732, 12.5, southZ);
  bestBuyTower.rotation.y = Math.PI;
  bestBuyTower.castShadow = true;
  group.add(bestBuyTower);

  // Adjacent sleek showroom west of ToguMogu Hub (X = 762, opposite Bengal Tiles: Sun Power Display Center)
  const sunPowerBuilding = new THREE.Mesh(
    new THREE.BoxGeometry(18, 20, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[2], roughness: 0.78 })
  );
  sunPowerBuilding.position.set(762, 10, southZ);
  sunPowerBuilding.rotation.y = Math.PI;
  group.add(sunPowerBuilding);

  // === X = 774 .. 804 ON SOUTH SIDE IS RESERVED FOR FULL 4-STORY TOGUMOGU PARENTING HUB (DIRECTLY OPPOSITE HONG KONG CENTER!) ===

  // IMAGE 11 LEFT RIGHT AFTER U-TURN (X = 819): BENGAL AGENCIES (বেঙ্গল এজেন্সীজ + GREAT WALL CERAMIC)
  // Positioned immediately EAST of ToguMogu Hub (X = 788) so after U-turn driving West: Bengal Agencies -> NEXT BUILDING = ToguMogu Hub!
  const bengalAgencies = createSignedBuilding({
    width: 24,
    height: 25,
    depth: 13.5,
    bodyColor: 0x1e293b,
    signTex: textures.bengalAgenciesSign,
    signWidth: 23.0,
    signHeight: 8.0,
    signY: 5.0,
    glassTint: 0x334155,
    upperBandColor: 0xef4444,
  });
  // Wide grey granite entrance steps seen in Image 11!
  const steps = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.9, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 })
  );
  steps.position.set(0, 0.45, 7.2);
  bengalAgencies.add(steps);
  bengalAgencies.position.set(819, 0, southZ);
  bengalAgencies.rotation.y = Math.PI;
  group.add(bengalAgencies);

  // IMAGE 11 FAR-LEFT JUST BEFORE BENGAL AGENCIES (X = 841): MONALISA স্যানিটারী (Monalisa Sanitary!)
  const monalisaBuilding = createSignedBuilding({
    width: 15,
    height: 17,
    depth: 13,
    bodyColor: 0xd8cfc2,
    facadeTex: textures.buildingFacades[1],
    signTex: textures.monalisaSanitarySign,
    signWidth: 14.2,
    signHeight: 4.4,
    signY: 4.5,
    upperBandColor: 0xdc2626,
  });
  monalisaBuilding.position.set(841, 0, southZ);
  monalisaBuilding.rotation.y = Math.PI;
  group.add(monalisaBuilding);

  // IMAGE 10 RIGHT OF U-TURN (X = 868): COMBE RESTAURANT & BAR + DBL CERAMICS + FRESH AGENCY (ফ্রেশ এজেন্সী) + Stella + Bengal Marble!
  const combeBuilding = createSignedBuilding({
    width: 32,
    height: 24,
    depth: 13.5,
    bodyColor: 0xf1f5f9,
    facadeTex: textures.buildingFacades[2],
    signTex: textures.uturnRightCombeSign,
    signWidth: 30.5,
    signHeight: 11.4,
    signY: 6.4,
    glassTint: 0x0f172a,
    upperBandColor: 0x18181b,
  });
  combeBuilding.position.set(868, 0, southZ);
  combeBuilding.rotation.y = Math.PI;
  group.add(combeBuilding);

  // Continuation building east of U-Turn (South side, X = 904)
  const southEastEnd = new THREE.Mesh(
    new THREE.BoxGeometry(24, 21, 13),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[0], roughness: 0.84 })
  );
  southEastEnd.position.set(904, 10.5, southZ);
  southEastEnd.rotation.y = Math.PI;
  group.add(southEastEnd);

  return { group, clonedTextures };
}
