import * as THREE from 'three';
import {
  GOL_CHOTTOR_CENTER,
  LANDMARK_T,
  ROUTE_WAYPOINTS,
  SONARGAON_BOULEVARD_Z,
  TOGUMOGU_HUB_X,
} from '../data/routeData';
import { buildSector12SonargaonCorridor } from './buildSector12Corridor';
import { buildToguMoguHubBuilding, ToguMoguHubHandles } from './buildToguMoguHub';
import {
  buildBrtaMetro3Office,
  buildDiabariModelHighSchool,
  buildKhalparGrandMosque,
  buildKhalparMorJunction,
  buildMetroExhibitionCentre,
  buildRealGolChottor,
  buildRightSideCarServicingRow,
  buildRupayanCityUttara,
  buildUttaraFireServiceStation,
  buildUttaraNorthStationCorridor,
  createSolarStreetLamp,
} from './buildUttaraLandmarks';
import { DhakaTextureLibrary } from './textures';
import {
  createCarModel,
  createCNGModel,
  createDoubleDeckerBusModel,
  createLegunaModel,
  createMetroTrainModel,
  createRickshawModel,
  createYellowCargoTruckModel,
} from './vehicles';

export interface TrafficAgent {
  mesh: THREE.Group;
  kind: 'rickshaw' | 'leguna' | 'cng' | 'bus' | 'car';
  t: number;
  speedT: number;
  laneOffset: number;
  direction: 1 | -1; // 1 = forward along route, -1 = oncoming opposite lane
  halfWidth: number;
  halfLength: number;
  impactWobble: number;
  slowdownTimer: number;
}

export interface DhakaWorldHandles {
  worldGroup: THREE.Group;
  traffic: TrafficAgent[];
  metroTrain: THREE.Group;
  flags: THREE.Mesh[];
  destinationPin: THREE.Group;
  togumoguHub: ToguMoguHubHandles;
  routeGuideMesh: THREE.Mesh;
  routeLength: number;
  getFrameAt: (t: number, outPos: THREE.Vector3, outTangent: THREE.Vector3, outRight: THREE.Vector3) => void;
  dispose: () => void;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Builds a flat ribbon BufferGeometry following a 3D curve at lateral offsets [leftOff, rightOff] and height y.
 */
function buildCurveRibbon(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  leftOffset: number,
  rightOffset: number,
  yHeight: number,
  uvRepeatLength: number,
  tStart = 0,
  tEnd = 1
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const totalLen = curve.getLength() * (tEnd - tStart);
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = tStart + (tEnd - tStart) * frac;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tan).normalize();
    right.crossVectors(tan, UP).normalize();

    const lx = p.x + right.x * leftOffset;
    const lz = p.z + right.z * leftOffset;
    const rx = p.x + right.x * rightOffset;
    const rz = p.z + right.z * rightOffset;

    positions.push(lx, yHeight, lz);
    positions.push(rx, yHeight, rz);

    normals.push(0, 1, 0, 0, 1, 0);

    const vCoord = (frac * totalLen) / uvRepeatLength;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a raised 3D curb / median prism along the curve (top + two vertical side faces).
 */
function buildCurbAlongCurve(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  centerOffset: number,
  halfWidth: number,
  height: number,
  uvLength: number,
  tStart = 0,
  tEnd = 1
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const totalLen = curve.getLength() * (tEnd - tStart);
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();

  // Build 4 cross-section vertices per sample: bottom-left, top-left, top-right, bottom-right
  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = tStart + (tEnd - tStart) * frac;
    curve.getPointAt(t, p);
    curve.getTangentAt(t, tan).normalize();
    right.crossVectors(tan, UP).normalize();

    const lo = centerOffset - halfWidth;
    const ro = centerOffset + halfWidth;
    const uDist = (frac * totalLen) / uvLength;

    const lx = p.x + right.x * lo;
    const lz = p.z + right.z * lo;
    const rx = p.x + right.x * ro;
    const rz = p.z + right.z * ro;

    // 0: BL, 1: TL, 2: TR, 3: BR
    positions.push(
      lx, 0, lz,
      lx, height, lz,
      rx, height, rz,
      rx, 0, rz
    );
    normals.push(
      -right.x, 0.2, -right.z,
      -right.x * 0.4, 0.9, -right.z * 0.4,
      right.x * 0.4, 0.9, right.z * 0.4,
      right.x, 0.2, right.z
    );
    uvs.push(
      uDist, 0,
      uDist, 1,
      uDist, 1,
      uDist, 0
    );

    if (i < segments) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // Left wall
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      // Top cap
      indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      // Right wall
      indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Creates a stylized Bangladeshi street vendor stall with colorful umbrella & people.
 */
function createStreetStall(umbrellaColor: number, seed: number): THREE.Group {
  const g = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: umbrellaColor,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // Wooden tea/snack table
  const cart = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.9), woodMat);
  cart.position.set(0, 0.45, 0);
  cart.castShadow = true;
  g.add(cart);

  // Colorful snacks/tea jars on table
  const jarColors = [0xf59e0b, 0xef4444, 0x22c55e];
  for (let j = 0; j < 3; j++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: jarColors[(j + seed) % 3], roughness: 0.35 })
    );
    jar.position.set(-0.4 + j * 0.4, 1.0, 0);
    g.add(jar);
  }

  // Umbrella pole + octagonal canopy
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.45, 6), poleMat);
  pole.position.set(0, 1.25, 0);
  g.add(pole);

  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 8), canopyMat);
  umbrella.position.set(0, 2.55, 0);
  umbrella.castShadow = true;
  g.add(umbrella);

  // 2 pedestrians/customers standing near stall in colorful attire
  const attirePalette = [0xdb2777, 0x0d9488, 0x7c3aed, 0xea580c, 0x2563eb];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa16a4c, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });

  for (let p = 0; p < 2; p++) {
    const person = new THREE.Group();
    const outfitMat = new THREE.MeshStandardMaterial({
      color: attirePalette[(seed + p * 2) % attirePalette.length],
      roughness: 0.85,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.18, 8), outfitMat);
    body.position.y = 0.62;
    body.castShadow = true;
    person.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
    head.position.y = 1.38;
    person.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    hair.position.y = 1.4;
    person.add(hair);

    person.position.set(p === 0 ? 1.15 : -1.05, 0, p === 0 ? 0.35 : -0.2);
    g.add(person);
  }

  return g;
}

/**
 * Helper: Creates a roadside Dhaka tree (multi-part trunk + 3 layered foliage crowns).
 */
function createRoadsideTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x246b35, roughness: 0.85 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x358c44, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.8, 7), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), leafDark);
  c1.position.set(0, 3.6, 0);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 1), leafBright);
  c2.position.set(0.8, 4.3, 0.4);
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), leafBright);
  c3.position.set(-0.75, 4.1, -0.35);
  g.add(c3);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Helper: Creates a cantilever green Bangladesh overhead highway road sign!
 */
function createOverheadRoadSign(signTexture: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.42,
    metalness: 0.65,
  });

  // Left vertical steel column on sidewalk
  const verticalPole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 7.2, 10), poleMat);
  verticalPole.position.set(0, 3.6, 0);
  verticalPole.castShadow = true;
  g.add(verticalPole);

  // Horizontal gantry arm overhanging the left traffic lanes
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 6.8, 10), poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(3.2, 6.45, 0);
  g.add(arm);

  // Sign board backing + crisp textured front face
  const boardGeo = new THREE.BoxGeometry(5.6, 2.75, 0.14);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x0d4f2f, roughness: 0.5 });
  const frontMat = new THREE.MeshStandardMaterial({
    map: signTexture,
    roughness: 0.35,
    metalness: 0.1,
  });
  // Box faces: +x, -x, +y, -y, +z (facing incoming viewer!), -z
  const board = new THREE.Mesh(boardGeo, [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    frontMat,
    sideMat,
  ]);
  board.position.set(3.9, 5.75, 0);
  board.castShadow = true;
  g.add(board);

  return g;
}

/**
 * Builds the entire 3D Dhaka Uttara route world from Uttara North Metro Station to ToguMogu Parenting Hub.
 */
export function buildDhakaWorld(
  curve: THREE.CatmullRomCurve3,
  textures: DhakaTextureLibrary
): DhakaWorldHandles {
  const worldGroup = new THREE.Group();
  const routeLength = curve.getLength();
  const flags: THREE.Mesh[] = [];
  const traffic: TrafficAgent[] = [];

  const getFrameAt = (
    t: number,
    outPos: THREE.Vector3,
    outTangent: THREE.Vector3,
    outRight: THREE.Vector3
  ) => {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    curve.getPointAt(clamped, outPos);
    curve.getTangentAt(clamped, outTangent).normalize();
    outRight.crossVectors(outTangent, UP).normalize();
  };

  // 1. Extended Urban Ground Plane (prevents horizon void all the way past Sector 12 U-Turn!)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x767c72,
    roughness: 0.96,
    metalness: 0.0,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1800), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(420, -0.08, -200);
  groundPlane.receiveShadow = true;
  worldGroup.add(groundPlane);

  // 2. Curved Road Ribbons:
  //    (a) Ahmed Sofa Sarani through Gol Chottor (t = 0 .. 0.300)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ahmedSofaRoadMesh = new THREE.Mesh(
    buildCurveRibbon(curve, 95, -9.2, 9.2, 0.01, 14, 0, 0.302),
    roadMat
  );
  ahmedSofaRoadMesh.receiveShadow = true;
  worldGroup.add(ahmedSofaRoadMesh);

  //    (b) AUTHENTIC WIDE DOUBLE ROAD (ডাবল রোড) from Gol Chottor Exit -> Fire Service -> Diabari School ->
  //        BRTA -> Car Servicing Row -> Rupayan City -> Khalpar Grand Mosque -> Khalpar Mor (exact Images 2 & 3!):
  //        - North/Left Eastbound Carriageway: [-10.0 .. -1.0]
  //        - Wide Tree-Lined Grassy Central Median Divider: [-1.0 .. +3.2] (opens cleanly at Khalpar U-Turn!)
  //        - South/Right Parallel Second Carriageway: [+3.2 .. +12.6]
  const doubleRoadLeftMesh = new THREE.Mesh(
    buildCurveRibbon(curve, 115, -10.0, -1.0, 0.012, 14, 0.294, LANDMARK_T.khalparMor + 0.008),
    roadMat
  );
  doubleRoadLeftMesh.receiveShadow = true;
  worldGroup.add(doubleRoadLeftMesh);

  const doubleRoadRightMesh = new THREE.Mesh(
    buildCurveRibbon(curve, 115, 3.2, 12.6, 0.012, 14, 0.294, LANDMARK_T.khalparMor + 0.008),
    roadMat
  );
  doubleRoadRightMesh.receiveShadow = true;
  worldGroup.add(doubleRoadRightMesh);

  // Subtle glowing Magenta/Pink Navigation Guide Strip following the FULL route including the Sector 12 U-Turn!
  const guideGeo = buildCurveRibbon(curve, 320, -4.3, -3.5, 0.052, 16);
  const guideMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: 0xdb2777,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.44,
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const routeGuideMesh = new THREE.Mesh(guideGeo, guideMat);
  worldGroup.add(routeGuideMesh);

  // 3. Road Curbs & Wide Double-Road Central Grassy Median Divider (exact Images 2 & 3!)
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curbStripes,
    roughness: 0.82,
    metalness: 0.05,
  });
  const bwMedianMat = new THREE.MeshStandardMaterial({
    map: textures.curbBlackWhite,
    roughness: 0.84,
    metalness: 0.04,
  });
  const medianGrassMat = new THREE.MeshStandardMaterial({
    color: 0x567d39,
    roughness: 0.95,
  });

  // Black-and-white central median divider along Ahmed Sofa Sarani (Photos 1–5, stops before Gol Chottor!)
  const ahmedSofaMedian = new THREE.Mesh(
    buildCurbAlongCurve(curve, 80, 0.45, 0.92, 0.36, 5.2, 0.0, 0.194),
    bwMedianMat
  );
  ahmedSofaMedian.castShadow = true;
  ahmedSofaMedian.receiveShadow = true;
  worldGroup.add(ahmedSofaMedian);

  // WIDE TREE-LINED DOUBLE-ROAD CENTRAL MEDIAN ISLAND (t = 0.296..0.514, opens cleanly for Khalpar U-Turn!)
  const medianTurf1 = new THREE.Mesh(
    buildCurveRibbon(curve, 90, -0.85, 3.05, 0.28, 8, 0.296, 0.514),
    medianGrassMat
  );
  medianTurf1.receiveShadow = true;
  worldGroup.add(medianTurf1);

  for (const edgeOff of [-0.95, 3.15]) {
    const mCurb = new THREE.Mesh(
      buildCurbAlongCurve(curve, 90, edgeOff, 0.22, 0.32, 4.6, 0.296, 0.514),
      bwMedianMat
    );
    mCurb.castShadow = true;
    mCurb.receiveShadow = true;
    worldGroup.add(mCurb);
  }

  // Wide central median resuming right past Khalpar U-Turn beside Khalpar Mosque & Bridge (exact Image 2 Double Road!)
  const medianTurf2 = new THREE.Mesh(
    buildCurveRibbon(curve, 26, -0.85, 3.05, 0.28, 8, 0.556, 0.606),
    medianGrassMat
  );
  medianTurf2.receiveShadow = true;
  worldGroup.add(medianTurf2);

  for (const edgeOff of [-0.95, 3.15]) {
    const mCurb2 = new THREE.Mesh(
      buildCurbAlongCurve(curve, 26, edgeOff, 0.22, 0.32, 4.6, 0.556, 0.606),
      bwMedianMat
    );
    mCurb2.castShadow = true;
    worldGroup.add(mCurb2);
  }

  // Outer right curb along Fire Service stretch (stops before the sandy Car Servicing shoulder starts!)
  const rCurbDiabari = new THREE.Mesh(
    buildCurbAlongCurve(curve, 36, 12.85, 0.26, 0.28, 4.4, 0.296, 0.398),
    curbMat
  );
  worldGroup.add(rCurbDiabari);

  // 4. Brick-Red Interlocking Footpath along early right side before Car Servicing row
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.brickSidewalk,
    roughness: 0.9,
    metalness: 0.02,
  });
  const rWalkDiabari = new THREE.Mesh(
    buildCurveRibbon(curve, 36, 13.1, 17.5, 0.24, 4.0, 0.296, 0.398),
    sidewalkMat
  );
  rWalkDiabari.receiveShadow = true;
  worldGroup.add(rWalkDiabari);

  // 5. Instanced Green Median Shrubs along the wide Double-Road Central Divider
  const bushGeo = new THREE.DodecahedronGeometry(0.48, 1);
  const bushMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a2a,
    roughness: 0.88,
    metalness: 0.02,
  });
  const bushCount = 64;
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  const dummy = new THREE.Object3D();
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tintColor = new THREE.Color();

  for (let i = 0; i < bushCount; i++) {
    const t = 0.302 + (i / bushCount) * 0.208;
    getFrameAt(t, tmpPos, tmpTan, tmpRight);
    dummy.position.set(tmpPos.x + tmpRight.x * 1.1, 0.56, tmpPos.z + tmpRight.z * 1.1);
    const s = 0.85 + ((i * 37) % 10) * 0.032;
    dummy.scale.set(s * 1.15, s * 0.82, s * 1.15);
    dummy.rotation.y = (i * 1.1) % Math.PI;
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.28 + ((i % 5) - 2) * 0.015, 0.52, 0.34 + (i % 3) * 0.03);
    bushInst.setColorAt(i, tintColor);
  }
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  worldGroup.add(bushInst);

  // 6. AUTHENTIC 6-PHOTO STREET VIEW CORRIDOR (Photos 1, 2, 3 & 4):
  //    Uttara North Metro Station Portal -> Coffered Underpass -> North Exit & Rickshaw Stand -> Wide Portal Overpass!
  const stationCorridorGroup = buildUttaraNorthStationCorridor(textures);
  worldGroup.add(stationCorridorGroup);

  // Left foreground residential apartment behind Uttara North Station left escalator (visible on far-left of Photo 1!)
  const photo1Apt = new THREE.Mesh(
    new THREE.BoxGeometry(14, 22, 16),
    new THREE.MeshStandardMaterial({ map: textures.buildingFacades[1], roughness: 0.8 })
  );
  photo1Apt.position.set(-34, 11, -18);
  photo1Apt.castShadow = true;
  worldGroup.add(photo1Apt);

  // Overhead gliding MRT-6 Metro Train on top of the right-hand elevated viaduct track!
  const metroTrain = createMetroTrainModel();
  metroTrain.position.set(2.2, 12.6, -60);
  worldGroup.add(metroTrain);

  // 7B. REAL STREET VIEW LANDMARKS (Photos 5 & 6 + Fire Service, BRTA, Rupayan City, Khalpar Bridge & Mosque, Khalpar Mor):
  const clonedLandmarkTextures: THREE.Texture[] = [];

  // (a) Real Street View Gol Chottor on our RIGHT (centered at 21, 0, -274) under 3 sweeping MRT-6 viaduct branches!
  const golChottorResult = buildRealGolChottor(textures);
  clonedLandmarkTextures.push(...golChottorResult.clonedTextures);
  worldGroup.add(golChottorResult.group);

  // (b) Authentic 8-Story RED-BRICK Metro Rail Exhibition & Information Centre ("মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র")
  //     Positioned directly ahead-left of Gol Chottor (exact Photo 5 & Photo 6 landmark!)
  const metroExGroup = buildMetroExhibitionCentre(textures);
  metroExGroup.position.set(-28, 0, -324);
  metroExGroup.rotation.y = 0.24;
  worldGroup.add(metroExGroup);

  // (c) Uttara Fire Service & Civil Defence Station (Left side right after passing Gol Chottor!)
  getFrameAt(LANDMARK_T.fireService, tmpPos, tmpTan, tmpRight);
  const fireYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const fireStationGroup = buildUttaraFireServiceStation(textures);
  fireStationGroup.position.set(
    tmpPos.x - tmpRight.x * 24.5,
    0,
    tmpPos.z - tmpRight.z * 24.5
  );
  fireStationGroup.rotation.y = fireYaw - Math.PI / 2;
  worldGroup.add(fireStationGroup);

  // (c2) DIABARI MODEL HIGH SCHOOL ("দিয়াবাড়ি মডেল হাই স্কুল" — exact Image 1!)
  //      Immediately after Uttara Fire Service Station on the LEFT side of the Double Road!
  getFrameAt(LANDMARK_T.diabariModelSchool, tmpPos, tmpTan, tmpRight);
  const schoolYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const diabariSchoolGroup = buildDiabariModelHighSchool(textures);
  diabariSchoolGroup.position.set(
    tmpPos.x - tmpRight.x * 22.5,
    0,
    tmpPos.z - tmpRight.z * 22.5
  );
  diabariSchoolGroup.rotation.y = schoolYaw - Math.PI / 2;
  worldGroup.add(diabariSchoolGroup);

  // (d) BRTA Dhaka Metro-3 Circle Office (Left side right after Diabari Model High School, before Rupayan City!)
  getFrameAt(LANDMARK_T.brtaOffice, tmpPos, tmpTan, tmpRight);
  const brtaYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const brtaResult = buildBrtaMetro3Office(textures);
  clonedLandmarkTextures.push(...brtaResult.clonedTextures);
  brtaResult.group.position.set(
    tmpPos.x - tmpRight.x * 23.5,
    0,
    tmpPos.z - tmpRight.z * 23.5
  );
  brtaResult.group.rotation.y = brtaYaw - Math.PI / 2;
  worldGroup.add(brtaResult.group);

  // (d2) RIGHT-SIDE CAR SERVICING, TYRE & ALLOY-WHEEL STORES (Double Road right side heading toward Khalpar Mosque!)
  getFrameAt(0.452, tmpPos, tmpTan, tmpRight);
  const servicingYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const carServicingRow = buildRightSideCarServicingRow(textures);
  carServicingRow.position.set(
    tmpPos.x + tmpRight.x * 22.5,
    0,
    tmpPos.z + tmpRight.z * 22.5
  );
  carServicingRow.rotation.y = servicingYaw + Math.PI / 2;
  worldGroup.add(carServicingRow);

  // (d3) LEFT-SIDE CAR SERVICING & TYRE STORES RIGHT BEFORE RUPAYAN CITY (exact Image 2: image_7981d50d.png!)
  getFrameAt(0.494, tmpPos, tmpTan, tmpRight);
  const leftServicingYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const leftCarServicingRow = buildRightSideCarServicingRow(textures);
  leftCarServicingRow.scale.set(0.54, 1, 1);
  leftCarServicingRow.position.set(
    tmpPos.x - tmpRight.x * 21.8,
    0,
    tmpPos.z - tmpRight.z * 21.8
  );
  // Placed on LEFT side (-tmpRight) -> yaw - Math.PI / 2 makes open bays, tyres & parked cars face directly onto the road!
  leftCarServicingRow.rotation.y = leftServicingYaw - Math.PI / 2;
  worldGroup.add(leftCarServicingRow);

  // Small white/blue "HETDCL · 01713332003" sign on the grassy median right before the Khalpar U-Turn tree (exact Image 2!)
  getFrameAt(0.506, tmpPos, tmpTan, tmpRight);
  const hetdclYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const hetdclGroup = new THREE.Group();
  hetdclGroup.position.set(tmpPos.x + tmpRight.x * 1.2, 0.26, tmpPos.z + tmpRight.z * 1.2);
  hetdclGroup.rotation.y = hetdclYaw + Math.PI;
  const darkPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  for (const lx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 6), darkPostMat);
    leg.position.set(lx, 0.78, 0);
    hetdclGroup.add(leg);
  }
  const hetdclBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.92, 0.08),
    new THREE.MeshStandardMaterial({ map: textures.hetdclMedianSign, roughness: 0.36 })
  );
  hetdclBoard.position.set(0, 1.48, 0);
  hetdclGroup.add(hetdclBoard);
  worldGroup.add(hetdclGroup);

  // (e) IMAGE 3 EXACT KHALPAR U-TURN + SET-BACK RUPAYAN CITY + RICKSHAW/AUTO STAND:
  //     - LEFT (set further back from road!): RUPAYAN CITY UTTARA Grand Entrance Gate (-tmpRight * 34.0)!
  //     - LEFT ROADSIDE APRON: Busy Rickshaw, Battery Auto-Rickshaw (Easybike) & Leguna Stand!
  //     - CENTER / OPPOSITE RUPAYAN CITY: CRYSTAL-CLEAR KHALPAR U-TURN with bold white painted asphalt U-turn arrows,
  //       black-and-white concrete median bullnoses, reflective blue "U-TURN · ইউ-টার্ন" signs, huge banyan tree & turning yellow cargo truck!
  getFrameAt(LANDMARK_T.rupayanCity, tmpPos, tmpTan, tmpRight);
  const rupayanYaw = Math.atan2(tmpTan.x, tmpTan.z);

  // CRYSTAL-CLEAR PAVED KHALPAR U-TURN APRON WITH PAINTED WHITE U-TURN ARROWS & DASHED GUIDE LINES!
  const uturnApron = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 22.0),
    new THREE.MeshStandardMaterial({
      map: textures.khalparUTurnRoadMark,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  uturnApron.rotation.x = -Math.PI / 2;
  uturnApron.rotation.z = -rupayanYaw + Math.PI / 2;
  uturnApron.position.set(tmpPos.x + tmpRight.x * 1.4, 0.032, tmpPos.z + tmpRight.z * 1.4);
  uturnApron.receiveShadow = true;
  worldGroup.add(uturnApron);

  // Rounded Black-and-White Concrete Median Bullnose Curbs + Tall Reflective Blue "U-TURN · ইউ-টার্ন" Signs framing BOTH ends of the U-Turn!
  const uturnSignMat = new THREE.MeshStandardMaterial({ map: textures.khalparUTurnSign, roughness: 0.32 });
  const bullnoseMat = new THREE.MeshStandardMaterial({ map: textures.curbBlackWhite, roughness: 0.8 });
  for (const [endT, faceFlip] of [
    [0.5145, Math.PI],
    [0.5555, 0],
  ] as [number, number][]) {
    const ePos = new THREE.Vector3();
    const eTan = new THREE.Vector3();
    const eRight = new THREE.Vector3();
    getFrameAt(endT, ePos, eTan, eRight);
    const eYaw = Math.atan2(eTan.x, eTan.z);

    // Concrete bullnose end-cap at median opening
    const bullnose = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.42, 16), bullnoseMat);
    bullnose.position.set(ePos.x + eRight.x * 1.1, 0.21, ePos.z + eRight.z * 1.1);
    bullnose.castShadow = true;
    worldGroup.add(bullnose);

    // Tall reflective blue "U-TURN / ইউ-টার্ন" roadside signpost right on the median bullnose!
    const signGroup = new THREE.Group();
    signGroup.position.set(ePos.x + eRight.x * 1.1, 0.42, ePos.z + eRight.z * 1.1);
    signGroup.rotation.y = eYaw + faceFlip;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.8, 8), darkPostMat);
    pole.position.y = 1.9;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.85, 0.12), [
      darkPostMat,
      darkPostMat,
      darkPostMat,
      darkPostMat,
      uturnSignMat,
      uturnSignMat,
    ]);
    panel.position.y = 3.55;
    panel.castShadow = true;
    signGroup.add(pole, panel);
    worldGroup.add(signGroup);
  }

  // RUPAYAN CITY UTTARA GRAND ENTRANCE GATE — SET FURTHER BACK FROM THE MAIN ROAD (exact distance of Image 3!)
  const rupayanGroup = buildRupayanCityUttara(textures);
  rupayanGroup.position.set(
    tmpPos.x - tmpRight.x * 34.0,
    0,
    tmpPos.z - tmpRight.z * 34.0
  );
  rupayanGroup.rotation.y = rupayanYaw - Math.PI / 2;
  worldGroup.add(rupayanGroup);

  // BUSTLING RUPAYAN CITY RICKSHAW, AUTO-RICKSHAW (EASYBIKE) & LEGUNA STAND right along the left roadside bay (exact Image 3 left!)
  const standPad = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 14),
    new THREE.MeshStandardMaterial({ color: 0x9b958b, roughness: 0.94 })
  );
  standPad.rotation.x = -Math.PI / 2;
  standPad.rotation.z = -rupayanYaw + Math.PI / 2;
  standPad.position.set(tmpPos.x - tmpRight.x * 14.5, 0.024, tmpPos.z - tmpRight.z * 14.5);
  standPad.receiveShadow = true;
  worldGroup.add(standPad);

  // Lined-up colorful Rickshaws & Auto-Rickshaws waiting for passengers in front of Rupayan City!
  const standRickSpecs: [number, number, number, number, number][] = [
    [-12.5, 11.2, 0xdc2626, 0xfacc15, 0.45],
    [-6.5, 12.2, 0x16a34a, 0xf97316, 0.25],
    [-1.2, 10.6, 0x2563eb, 0xfef08a, 0.62],
    [5.0, 12.8, 0xe11d48, 0x38bdf8, 0.15],
    [11.0, 11.4, 0x7c3aed, 0xfbbf24, -0.2],
  ];
  for (const [fwd, leftDist, bodyCol, hoodCol, yawOff] of standRickSpecs) {
    const rk = createRickshawModel(bodyCol, hoodCol);
    rk.position.set(
      tmpPos.x + tmpTan.x * fwd - tmpRight.x * leftDist,
      0.03,
      tmpPos.z + tmpTan.z * fwd - tmpRight.z * leftDist
    );
    rk.rotation.y = rupayanYaw + yawOff;
    worldGroup.add(rk);
  }

  // Green CNG / Battery Auto-Rickshaws parked at the Rupayan stand (exact Image 3!)
  for (const [fwd, leftDist, yawOff] of [
    [-9.2, 14.8, 0.18],
    [2.4, 15.2, 0.35],
    [14.2, 14.4, -0.15],
  ]) {
    const auto = createCNGModel();
    auto.position.set(
      tmpPos.x + tmpTan.x * fwd - tmpRight.x * leftDist,
      0.03,
      tmpPos.z + tmpTan.z * fwd - tmpRight.z * leftDist
    );
    auto.rotation.y = rupayanYaw + yawOff;
    worldGroup.add(auto);
  }

  // Colorful Dhaka Leguna parked at the stand + another maneuvering forward in front of Rupayan City!
  const standLeguna = createLegunaModel(0xfef9c3, 0xf59e0b, 0xdc2626);
  standLeguna.position.set(
    tmpPos.x + tmpTan.x * 7.8 - tmpRight.x * 8.4,
    0.03,
    tmpPos.z + tmpTan.z * 7.8 - tmpRight.z * 8.4
  );
  standLeguna.rotation.y = rupayanYaw + 0.08;
  worldGroup.add(standLeguna);

  // Waiting passengers standing beside the Rupayan Rickshaw/Auto stand (exact Image 3 commuters!)
  const commuterSkin = new THREE.MeshStandardMaterial({ color: 0x9a6448, roughness: 0.78 });
  const commuterCols = [0x111827, 0x1e3a8a, 0xb91c1c, 0x0f766e, 0x18181b];
  commuterCols.forEach((col, ci) => {
    const p = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 1.18, 7),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
    );
    torso.position.y = 0.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), commuterSkin);
    head.position.y = 1.38;
    p.add(torso, head);
    p.position.set(
      tmpPos.x + tmpTan.x * (-4.5 + ci * 3.4) - tmpRight.x * (12.8 + (ci % 2) * 1.4),
      0.03,
      tmpPos.z + tmpTan.z * (-4.5 + ci * 3.4) - tmpRight.z * (12.8 + (ci % 2) * 1.4)
    );
    worldGroup.add(p);
  });

  // Iconic HUGE dark-green leafy banyan/neem tree right on the RIGHT edge of the Khalpar U-Turn (Image 3 right!)
  const khalparHeroTree = createRoadsideTree(2.4);
  khalparHeroTree.position.set(
    tmpPos.x + tmpTan.x * 10.5 + tmpRight.x * 14.2,
    0,
    tmpPos.z + tmpTan.z * 10.5 + tmpRight.z * 14.2
  );
  worldGroup.add(khalparHeroTree);

  // Bright YELLOW-CABBED BLUE-BED CARGO MINI-TRUCK actively turning across the Khalpar U-Turn (exact Image 3 right!)
  const khalparYellowTruck = createYellowCargoTruckModel();
  khalparYellowTruck.position.set(
    tmpPos.x + tmpTan.x * 2.5 + tmpRight.x * 6.8,
    0.03,
    tmpPos.z + tmpTan.z * 2.5 + tmpRight.z * 6.8
  );
  khalparYellowTruck.rotation.y = rupayanYaw - Math.PI * 0.62;
  worldGroup.add(khalparYellowTruck);

  // Silver Noah/Microbus passing right in the foreground next to the yellow truck (Image 3 bottom-right!)
  const khalparSilverVan = createCarModel(0xcbd5e1);
  khalparSilverVan.position.set(
    tmpPos.x - tmpTan.x * 4.5 + tmpRight.x * 8.4,
    0.03,
    tmpPos.z - tmpTan.z * 4.5 + tmpRight.z * 8.4
  );
  khalparSilverVan.rotation.y = rupayanYaw + Math.PI * 0.96;
  worldGroup.add(khalparSilverVan);

  // 8. KHALPAR GRAND MOSQUE RIGHT BESIDE THE DOUBLE ROAD (+5 Parked Green-Red Raida Buses — exact Image 2!) + KHALPAR BRIDGE!
  getFrameAt(LANDMARK_T.khalparBridge, tmpPos, tmpTan, tmpRight);
  const canalAngle = Math.atan2(tmpTan.x, tmpTan.z);

  const mosqueGroup = buildKhalparGrandMosque(textures);
  mosqueGroup.position.set(
    tmpPos.x + tmpRight.x * 30.8,
    0,
    tmpPos.z + tmpRight.z * 30.8
  );
  // Placed on RIGHT side (+tmpRight) -> yaw + Math.PI / 2 makes local +Z face directly toward the Double Road!
  mosqueGroup.rotation.y = canalAngle + Math.PI / 2;
  worldGroup.add(mosqueGroup);

  // Silver Noah & Silver Sedan driving along the parallel right carriageway right beside Khalpar Mosque (exact Image 2!)
  const mosqueRoadSedan = createCarModel(0xe2e8f0);
  mosqueRoadSedan.position.set(
    tmpPos.x - tmpTan.x * 4.0 + tmpRight.x * 7.8,
    0.03,
    tmpPos.z - tmpTan.z * 4.0 + tmpRight.z * 7.8
  );
  mosqueRoadSedan.rotation.y = canalAngle + Math.PI;
  worldGroup.add(mosqueRoadSedan);

  const canalGroup = new THREE.Group();
  canalGroup.position.set(tmpPos.x + tmpTan.x * 8.0, -0.02, tmpPos.z + tmpTan.z * 8.0);
  canalGroup.rotation.y = canalAngle;

  // Shimmering canal water cutting perpendicularly beneath Khalpar Bridge
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 28),
    new THREE.MeshStandardMaterial({
      map: textures.canalWater,
      roughness: 0.22,
      metalness: 0.35,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.02, 0);
  canalGroup.add(waterMesh);

  // Authentic Khalpar Bridge concrete parapet walls spanning the full Double Road width!
  const bridgeWallMat = new THREE.MeshStandardMaterial({
    map: textures.khalparBridgeRailWall,
    roughness: 0.85,
  });
  const bridgePipeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.32,
    metalness: 0.8,
  });
  for (const sx of [-13.2, 10.6]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.05, 24), bridgeWallMat);
    parapet.position.set(sx, 0.56, 14);
    parapet.castShadow = true;
    canalGroup.add(parapet);

    for (const py of [1.26, 1.56]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 24, 8), bridgePipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx, py, 14);
      canalGroup.add(pipe);
    }
  }

  for (const sz of [6, 20]) {
    const bSolar = createSolarStreetLamp(textures, sz > 12);
    bSolar.position.set(-10.6, 0.1, sz);
    bSolar.rotation.y = Math.PI / 2;
    canalGroup.add(bSolar);
  }
  worldGroup.add(canalGroup);

  // 8B. KHALPAR MOR INTERSECTION ("খালপাড় মোড় · নয়নগর রোড") + CURVED 6-STORY HABIB COMPLEX ON RIGHT CORNER!
  getFrameAt(LANDMARK_T.khalparMor, tmpPos, tmpTan, tmpRight);
  const khalparMorYaw = Math.atan2(tmpTan.x, tmpTan.z);
  const khalparMorGroup = buildKhalparMorJunction(textures);
  khalparMorGroup.position.set(tmpPos.x, 0, tmpPos.z);
  khalparMorGroup.rotation.y = khalparMorYaw;
  worldGroup.add(khalparMorGroup);

  // 8C. REAL 11-PHOTO STREET VIEW SECTOR 12 SONARGAON JANAPATH BOULEVARD + BOTH U-TURNS + ALL LANDMARKS!
  //     (Xtreme Gym, HUIDA Sanitary, Dhaka Women College, National Bank PLC / Akij Ceramics, Nur Habib School / Eagle Agency / 1st U-Turn,
  //      Best Buy Supershop, Bengal Tiles, Hong Kong Center, Main U-Turn [Adrian Trade / Combe Restaurant], Monalisa & Bengal Agencies!)
  const sector12Result = buildSector12SonargaonCorridor(textures);
  clonedLandmarkTextures.push(...sector12Result.clonedTextures);
  worldGroup.add(sector12Result.group);

  // 9. OVERHEAD GREEN BENGALI HIGHWAY SIGNS AT KEY GOOGLE MAPS WAYPOINTS
  const signSpecs = [
    { t: 0.184, id: 'ahmed-sofa-overpass' },
    { t: 0.328, id: 'uttara-fire-service' },
    { t: 0.506, id: 'rupayan-city-uttara' },
    { t: 0.854, id: 'bengal-tiles-hong-kong' },
  ];
  for (const sp of signSpecs) {
    const wp = ROUTE_WAYPOINTS.find((w) => w.id === sp.id);
    if (!wp || !wp.signTopBn) continue;
    getFrameAt(sp.t, tmpPos, tmpTan, tmpRight);
    const tex = textures.createHighwaySign(
      wp.signTopBn,
      wp.signMidBn || '',
      wp.signBottomBn || ''
    );
    const signObj = createOverheadRoadSign(tex);
    const lateralSign = sp.t > 0.62 ? 12.2 : 10.6;
    signObj.position.set(
      tmpPos.x - tmpRight.x * lateralSign,
      0.26,
      tmpPos.z - tmpRight.z * lateralSign
    );
    const yaw = Math.atan2(-tmpTan.x, -tmpTan.z);
    signObj.rotation.y = yaw;
    worldGroup.add(signObj);
  }

  // 10. DOUBLE-ROAD DIABARI STREETSCAPE (Tall Overhanging Rain Trees & Solar Streetlamps on the Wide Central Median
  //     matching Images 1, 2 & 3 — keeping the Right Carriageway & Car Servicing Row 100% open & unobstructed!)
  const buildingStepCount = 16;
  for (let i = 0; i < buildingStepCount; i++) {
    const t = 0.302 + (i / buildingStepCount) * 0.206; // Stops cleanly at t = 0.508 before Khalpar U-Turn!
    getFrameAt(t, tmpPos, tmpTan, tmpRight);
    const yaw = Math.atan2(tmpTan.x, tmpTan.z);

    const isGolChottorZone = tmpPos.distanceTo(GOL_CHOTTOR_CENTER) < 46;
    if (isGolChottorZone) continue;

    // Solar streetlamp pole centered cleanly on the wide Double-Road grassy median!
    const solarPole = createSolarStreetLamp(textures, i % 2 === 0);
    solarPole.position.set(
      tmpPos.x + tmpRight.x * 1.1,
      0.28,
      tmpPos.z + tmpRight.z * 1.1
    );
    solarPole.rotation.y = yaw + Math.PI / 2;
    worldGroup.add(solarPole);

    // Tall lush overhanging Dhaka Rain Trees planted along the Double-Road Central Median (exact Image 1 & Image 3!)
    const medianTree = createRoadsideTree(1.45 + (i % 3) * 0.18);
    medianTree.position.set(
      tmpPos.x + tmpTan.x * 5.2 + tmpRight.x * 1.15,
      0.22,
      tmpPos.z + tmpTan.z * 5.2 + tmpRight.z * 1.15
    );
    worldGroup.add(medianTree);

    // Early right-side roadside trees & tea stalls ONLY before the Car Servicing Row starts (t < 0.395)!
    if (t < 0.392) {
      const rTree = createRoadsideTree(1.15 + (i % 2) * 0.2);
      rTree.position.set(
        tmpPos.x + tmpRight.x * 16.5,
        0.1,
        tmpPos.z + tmpRight.z * 16.5
      );
      worldGroup.add(rTree);

      if (i % 2 === 1) {
        const stall = createStreetStall(0x0284c7, i);
        stall.position.set(
          tmpPos.x + tmpRight.x * 15.0,
          0.24,
          tmpPos.z + tmpRight.z * 15.0
        );
        stall.rotation.y = yaw - Math.PI / 2;
        worldGroup.add(stall);
      }
    }
  }

  // 11. FULL ARCHITECTURAL TOGUMOGU PARENTING HUB BUILDING + WALKABLE INTERIOR (House 9, Sector 12)
  //     Positioned on the SOUTH side of Sonargaon Janapath Rd (X = 788, Z = -246.0, facing NORTH = Math.PI):
  //     - DIRECTLY OPPOSITE Hong Kong Center across the tree-lined median!
  //     - IMMEDIATELY THE VERY NEXT BUILDING ON YOUR LEFT AFTER PASSING BENGAL AGENCIES POST-U-TURN!
  const togumoguHub = buildToguMoguHubBuilding(textures);
  togumoguHub.group.position.set(TOGUMOGU_HUB_X, 0, SONARGAON_BOULEVARD_Z + 28.0);
  togumoguHub.group.rotation.y = Math.PI;
  worldGroup.add(togumoguHub.group);

  const destinationPin = togumoguHub.destinationPin;

  // Glowing golden arrival drop-off ring right on the South (Westbound) carriageway in front of House 9 gate
  const arrivalRing = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 3.25, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  arrivalRing.rotation.x = -Math.PI / 2;
  arrivalRing.position.set(TOGUMOGU_HUB_X, 0.08, SONARGAON_BOULEVARD_Z + 7.2);
  worldGroup.add(arrivalRing);

  // 12. LIVE DHAKA TRAFFIC (Rickshaws, Dhaka Legunas, Green CNGs, Red Double-Decker BRTC Buses, Sedans!)
  // Right from t=0, place visible vehicles ahead matching the attached image composition!
  const trafficSpecs: {
    kind: 'rickshaw' | 'leguna' | 'cng' | 'bus' | 'car';
    t: number;
    laneOffset: number;
    direction: 1 | -1;
    speedT: number;
    color?: number;
  }[] = [
    // Forward left-hand traffic (visible right ahead at Uttara North start!)
    { kind: 'rickshaw', t: 0.055, laneOffset: -6.4, direction: 1, speedT: 0.011, color: 0x1d4ed8 },
    { kind: 'cng', t: 0.075, laneOffset: -2.6, direction: 1, speedT: 0.017 },
    { kind: 'leguna', t: 0.105, laneOffset: -4.2, direction: 1, speedT: 0.015 },
    { kind: 'bus', t: 0.145, laneOffset: -4.2, direction: 1, speedT: 0.014 },
    { kind: 'car', t: 0.185, laneOffset: -2.5, direction: 1, speedT: 0.021, color: 0xf8fafc },
    { kind: 'cng', t: 0.28, laneOffset: -3.2, direction: 1, speedT: 0.016 },
    { kind: 'rickshaw', t: 0.39, laneOffset: -6.4, direction: 1, speedT: 0.01 },
    { kind: 'leguna', t: 0.49, laneOffset: -4.1, direction: 1, speedT: 0.014 },
    { kind: 'car', t: 0.59, laneOffset: -2.7, direction: 1, speedT: 0.02, color: 0x334155 },
    { kind: 'cng', t: 0.72, laneOffset: -3.4, direction: 1, speedT: 0.017 },
    { kind: 'rickshaw', t: 0.84, laneOffset: -6.3, direction: 1, speedT: 0.011, color: 0x059669 },
    // Oncoming right-hand traffic (riding cleanly along the Right Carriageway of the Double Road!)
    { kind: 'bus', t: 0.11, laneOffset: 5.2, direction: -1, speedT: 0.013 },
    { kind: 'cng', t: 0.07, laneOffset: 6.4, direction: -1, speedT: 0.016 },
    { kind: 'rickshaw', t: 0.04, laneOffset: 7.4, direction: -1, speedT: 0.009, color: 0xdc2626 },
    { kind: 'car', t: 0.36, laneOffset: 7.2, direction: -1, speedT: 0.02, color: 0xe2e8f0 },
    { kind: 'car', t: 0.48, laneOffset: 8.6, direction: -1, speedT: 0.018, color: 0x94a3b8 },
    { kind: 'bus', t: 0.64, laneOffset: 5.2, direction: -1, speedT: 0.014 },
    { kind: 'cng', t: 0.82, laneOffset: 5.8, direction: -1, speedT: 0.016 },
  ];

  for (const spec of trafficSpecs) {
    let mesh: THREE.Group;
    if (spec.kind === 'rickshaw') {
      mesh = createRickshawModel(spec.color ?? 0x1d4ed8, 0xfacc15);
    } else if (spec.kind === 'leguna') {
      mesh = createLegunaModel(0xf8fafc, 0xfacc15, 0xdc2626);
    } else if (spec.kind === 'cng') {
      mesh = createCNGModel();
    } else if (spec.kind === 'bus') {
      mesh = createDoubleDeckerBusModel();
    } else {
      mesh = createCarModel(spec.color ?? 0xf8fafc);
    }
    const boundsByKind: Record<
      'rickshaw' | 'leguna' | 'cng' | 'bus' | 'car',
      { hw: number; hl: number }
    > = {
      rickshaw: { hw: 0.72, hl: 1.45 },
      cng: { hw: 0.76, hl: 1.42 },
      leguna: { hw: 0.92, hl: 2.05 },
      car: { hw: 0.98, hl: 2.25 },
      bus: { hw: 1.38, hl: 4.55 },
    };
    const bounds = boundsByKind[spec.kind];
    worldGroup.add(mesh);
    traffic.push({
      mesh,
      kind: spec.kind,
      t: spec.t,
      speedT: spec.speedT,
      laneOffset: spec.laneOffset,
      direction: spec.direction,
      halfWidth: bounds.hw,
      halfLength: bounds.hl,
      impactWobble: 0,
      slowdownTimer: 0,
    });
  }

  return {
    worldGroup,
    traffic,
    metroTrain,
    flags,
    destinationPin,
    togumoguHub,
    routeGuideMesh,
    routeLength,
    getFrameAt,
    dispose: () => {
      clonedLandmarkTextures.forEach((tex) => tex.dispose());
      worldGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else if (m.material) {
            m.material.dispose();
          }
        }
      });
    },
  };
}
