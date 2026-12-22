import * as THREE from 'three';
import { InteriorZone } from '../data/routeData';
import { DhakaTextureLibrary } from './textures';
import { createShopStaffModel } from './vehicles';

export interface HubCameraAnchor {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

export interface ToguMoguHubHandles {
  group: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
  destinationPin: THREE.Group;
  setDoorOpenAmount: (open01: number) => void;
  setLiftDoorOpenAmount: (floor: 'G' | '2', open01: number) => void;
  setLiftCabinY: (localY: number) => void;
  /** Transforms local hub camera anchors to world coordinates after group is positioned & rotated */
  getWorldAnchors: () => {
    exteriorWide: HubCameraAnchor;
    exteriorSweepRight: HubCameraAnchor;
    disembarkCam: HubCameraAnchor;
    walkUpFollowCam: HubCameraAnchor;
    doorThreshold: HubCameraAnchor;
    walkPath: {
      curb: THREE.Vector3;
      midLanding: THREE.Vector3;
      porch: THREE.Vector3;
      insideDoor: THREE.Vector3;
      shopCenter: THREE.Vector3;
    };
    liftWaitingG: HubCameraAnchor;
    liftCabinG: HubCameraAnchor;
    liftCabin2: HubCameraAnchor;
    liftExit2: HubCameraAnchor;
    commuterSpots: Record<InteriorZone, HubCameraAnchor>;
    zones: Record<InteriorZone, HubCameraAnchor>;
    staffHeadWorld: THREE.Vector3;
  };
}

/**
 * Helper: Builds a lush ornamental potted palm/planter matching the sidewalk corners in the final building photo.
 */
function createPottedPalm(): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.78 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.95 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2c6e2f, roughness: 0.75 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x4b8f3b, roughness: 0.72 });

  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), potMat);
  pot.position.y = 0.43;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.84), soilMat);
  soil.position.y = 0.85;
  g.add(soil);

  // Radiating tropical palm fronds
  for (let f = 0; f < 9; f++) {
    const ang = (f / 9) * Math.PI * 2;
    const frond = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 1.55, 5),
      f % 2 === 0 ? leafDark : leafLight
    );
    frond.position.set(Math.cos(ang) * 0.32, 1.48 + (f % 2) * 0.2, Math.sin(ang) * 0.32);
    frond.rotation.z = -Math.cos(ang) * 0.52;
    frond.rotation.x = Math.sin(ang) * 0.52;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

/**
 * Builds the EXACT final 7-story architectural ToguMogu Parenting Hub (House 9, Sonargaon Janapath Road, Sector 12)
 * matching the user's reference building image:
 * - Fair-faced raw grey architectural concrete ground podium
 * - Left charcoal horizontal-slatted garage gate + sloped driveway ramp
 * - Center 4 stone steps + warm amber-lit sliding glass entrance framed by a lush 3D purple & lavender balloon arch
 *   topped by the glowing circular ToguMogu Mother-and-Baby emblem
 * - Right dark-obsidian UCB ATM Express Booth + far-right freestanding Map-Pin & 7-brand directory pylon
 * - 6 upper warm sand-beige stories with glowing violet-blue neon "ToguMogu PARENTING HUB" marquee &
 *   all 6 alternating backlit balcony signboards (Family & Kids Shop, KIDLAND, The Circle +, ToguMogu, kids time, ToguMogu daycare)
 * - Right-center bright off-white aluminum vertical glass stair/lift tower + cantilevered corner louvered bays
 * - Full walkable ground-floor interior (Reception, Kids Playzone & Daycare, Baby & Book Store, Parenting Lounge)
 *   right behind the animated sliding glass doors!
 */
export function buildToguMoguHubBuilding(textures: DhakaTextureLibrary): ToguMoguHubHandles {
  const group = new THREE.Group();

  // Shared architectural PBR materials tuned to the exact warm golden-hour palette of the final building photo
  const rawConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.tmRawConcrete,
    color: 0x9c968e,
    roughness: 0.86,
    metalness: 0.04,
  });
  const beigeCladdingMat = new THREE.MeshStandardMaterial({
    color: 0xcab095,
    roughness: 0.72,
    metalness: 0.05,
  });
  const warmStoneAccentMat = new THREE.MeshStandardMaterial({
    color: 0xb6997d,
    roughness: 0.76,
    metalness: 0.04,
  });
  const whiteAlumMat = new THREE.MeshStandardMaterial({
    color: 0xe9ecee,
    roughness: 0.38,
    metalness: 0.25,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1c1d21,
    roughness: 0.34,
    metalness: 0.72,
  });
  const darkBronzeLouverMat = new THREE.MeshStandardMaterial({
    color: 0x26211e,
    roughness: 0.38,
    metalness: 0.62,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb07d4f, roughness: 0.68 });
  const warmWindowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x2c2520,
    emissive: 0xd97706,
    emissiveIntensity: 0.26,
    roughness: 0.14,
    metalness: 0.65,
  });
  const brightWindowGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f23,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.38,
    roughness: 0.16,
    metalness: 0.52,
  });
  const soffitLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 1.4,
  });

  // Entrance X-center (matching the photo where left is wide garage gate, center-right is glass door, far-right is UCB!)
  const doorCenterX = 0.6;
  const frontZ = 6.2;

  // =========================================================================
  // 1. REAL TWO-FLIGHT ENTRANCE STEPS: DARK GRANITE + MARBLE LANDING + BROWN MAT + 5 VEINED MARBLE STEPS (EXACT IMAGE 2!)
  // =========================================================================
  const marbleStepMat = new THREE.MeshStandardMaterial({
    map: textures.tmMarbleSteps,
    roughness: 0.28,
    metalness: 0.08,
  });
  const darkGraniteStepMat = new THREE.MeshStandardMaterial({ color: 0x5c626b, roughness: 0.65 });
  const taupeTileMat = new THREE.MeshStandardMaterial({ color: 0x87776c, roughness: 0.42, metalness: 0.08 });
  const oakWoodMat = new THREE.MeshStandardMaterial({ color: 0xc99c6e, roughness: 0.52 });
  const stainlessRailMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2e8,
    roughness: 0.2,
    metalness: 0.88,
  });

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(27.5, 0.3, 19.0),
    new THREE.MeshStandardMaterial({ color: 0xcfc9bf, roughness: 0.88 })
  );
  plaza.position.set(0.6, 0.15, 2.0);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Sloped concrete ramp on Left leading into the slatted charcoal garage gate
  const leftRamp = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.24, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xbcb5aa, roughness: 0.88 })
  );
  leftRamp.position.set(-6.2, 0.32, 8.0);
  leftRamp.rotation.x = 0.08;
  group.add(leftRamp);

  // Low architectural concrete planter retaining cheek walls flanking ramp & steps
  for (const wx of [-9.7, -2.7]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 3.3), rawConcreteMat);
    cheek.position.set(wx, 0.65, 8.05);
    group.add(cheek);
  }

  // Lower Flight: 3 Dark-Grey Granite Outdoor Steps rising from sidewalk (Z = 10.6 -> 9.2)
  for (let gs = 0; gs < 3; gs++) {
    const gStep = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 1.8 - gs * 0.44), darkGraniteStepMat);
    gStep.position.set(doorCenterX + 0.6, 0.32 + gs * 0.12, 10.1 - gs * 0.22);
    gStep.receiveShadow = true;
    group.add(gStep);
  }

  // Middle White-Grey Veined Marble Landing + Long Brown Woven Doormat (exact Image 2!)
  const midLanding = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 1.9), marbleStepMat);
  midLanding.position.set(doorCenterX + 0.6, 0.56, 8.65);
  midLanding.receiveShadow = true;
  group.add(midLanding);

  const brownDoormat = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.025, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x6b584d, roughness: 0.96 })
  );
  brownDoormat.position.set(doorCenterX - 0.35, 0.64, 8.28);
  group.add(brownDoormat);

  // Upper Flight: 5 White-and-Grey Veined Marble Steps leading up into the Covered Marble Porch (Y = 0.64 -> 1.08!)
  for (let ms = 0; ms < 5; ms++) {
    const mStep = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 1.95 - ms * 0.34), marbleStepMat);
    mStep.position.set(doorCenterX + 0.15, 0.66 + ms * 0.095, 7.25 - ms * 0.17);
    mStep.receiveShadow = true;
    group.add(mStep);
  }

  // Brushed Stainless-Steel Handrail along the LEFT edge of the 5 marble steps (exact Image 2 left!)
  const leftHandrailGroup = new THREE.Group();
  for (const [rz, ry] of [
    [7.85, 1.05],
    [7.1, 1.25],
    [6.35, 1.46],
  ]) {
    const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.85, 8), stainlessRailMat);
    rPost.position.set(-2.95, ry, rz);
    leftHandrailGroup.add(rPost);
  }
  const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.8, 8), stainlessRailMat);
  topRail.rotation.x = Math.PI / 2 - 0.26;
  topRail.position.set(-2.95, 1.66, 7.1);
  const midRail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.8, 8), stainlessRailMat);
  midRail.rotation.x = Math.PI / 2 - 0.26;
  midRail.position.set(-2.95, 1.38, 7.1);
  leftHandrailGroup.add(topRail, midRail);
  group.add(leftHandrailGroup);

  // =========================================================================
  // 2. GROUND FLOOR RAW-CONCRETE PODIUM (GARAGE GATE + REAL MARBLE PORCH & GLASS SHOP DOOR + UCB ATM)
  // =========================================================================
  const podiumTopBeam = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.92, 1.3), rawConcreteMat);
  podiumTopBeam.position.set(0.4, 4.96, frontZ + 0.15);
  podiumTopBeam.castShadow = true;
  group.add(podiumTopBeam);

  // Smooth white porch soffit ceiling studded with recessed round LED downlights (exact Image 2 ceiling!)
  const porchSoffit = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.18, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.72 })
  );
  porchSoffit.position.set(doorCenterX, 4.58, frontZ - 0.25);
  group.add(porchSoffit);

  for (const lx of [-1.6, 0.6, 2.8]) {
    for (const lz of [6.9, 5.5, 4.4]) {
      const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10), soffitLightMat);
      dl.position.set(lx, 4.48, lz);
      group.add(dl);
    }
  }

  const pilasterSpecs: [number, number][] = [
    [-9.8, 1.0],
    [-2.5, 0.82],
    [3.7, 0.72],
    [10.5, 1.1],
  ];
  for (const [px, pw] of pilasterSpecs) {
    const isEntranceCol = px === -2.5 || px === 3.7;
    const pil = new THREE.Mesh(
      new THREE.BoxGeometry(pw, 4.6, 1.25),
      isEntranceCol ? taupeTileMat : rawConcreteMat
    );
    pil.position.set(px, 2.5, frontZ + 0.12);
    pil.castShadow = true;
    pil.receiveShadow = true;
    group.add(pil);
  }

  // Yellow "CCTV 24HR MONITORED" sticker on the left taupe entrance pillar + dome CCTV cameras (exact Image 2!)
  const cctvSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.35),
    new THREE.MeshStandardMaterial({ map: textures.tmCctvSticker, roughness: 0.4 })
  );
  cctvSticker.position.set(-2.5, 3.85, frontZ + 0.76);
  group.add(cctvSticker);

  const camBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const camLensMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
  for (const [cx, cy, cz] of [
    [-1.75, 4.25, 4.25],
    [3.2, 4.32, 6.4],
  ]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), camBodyMat);
    dome.position.set(cx, cy, cz);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), camLensMat);
    lens.position.set(cx, cy - 0.04, cz + 0.08);
    group.add(dome, lens);
  }

  // --- A. LEFT BAY: CHARCOAL HORIZONTAL-SLATTED METAL GARAGE GATE (X = -9.3..-2.9) ---
  const garageBacking = new THREE.Mesh(
    new THREE.BoxGeometry(6.35, 4.15, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
  );
  garageBacking.position.set(-6.1, 2.42, frontZ - 0.15);
  group.add(garageBacking);

  for (const gx of [-9.15, -6.1, -3.05]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.15, 0.18), darkMetalMat);
    stile.position.set(gx, 2.42, frontZ + 0.05);
    group.add(stile);
  }
  for (let sl = 0; sl < 16; sl++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(6.18, 0.11, 0.14), darkMetalMat);
    slat.position.set(-6.1, 0.62 + sl * 0.24, frontZ + 0.06);
    group.add(slat);
  }

  // --- B. REAL MARBLE PORCH STANDEES, RECEPTION DESK, "DROP YOUR CV" BOX, STAFF & GREEN FAN (EXACT IMAGE 2!) ---
  const standeeBackMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

  // 1. Left Standee on Top of Marble Steps: "ToguMogu PATHSHALA · ADMISSIONS OPEN · PLAYGROUP · 01805-036908"
  const pathshalaStandee = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.95, 0.04),
    [
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      new THREE.MeshStandardMaterial({ map: textures.tmPathshalaBanner, roughness: 0.42 }),
      standeeBackMat,
    ]
  );
  pathshalaStandee.position.set(-2.2, 2.08, 6.72);
  pathshalaStandee.rotation.y = 0.08;
  pathshalaStandee.castShadow = true;
  group.add(pathshalaStandee);

  // 2. Far-Right Lower Landing Standee: "টগুমগু ডে-কেয়ার · ADMISSION OPEN" (exact Image 2 far right!)
  const daycareStandee = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 2.0, 0.04),
    [
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      new THREE.MeshStandardMaterial({ map: textures.tmDaycareBanner, roughness: 0.42 }),
      standeeBackMat,
    ]
  );
  daycareStandee.position.set(4.15, 1.62, 8.25);
  daycareStandee.rotation.y = -0.22;
  daycareStandee.castShadow = true;
  group.add(daycareStandee);

  // 3. Purple Illuminated Toy Claw / Kids Kiosk Machine tucked just inside the left taupe pillar (Image 2!)
  const clawMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.85, 0.75),
    new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.32, emissive: 0x4c1d95, emissiveIntensity: 0.28 })
  );
  clawMachine.position.set(-1.92, 2.0, 5.65);
  group.add(clawMachine);

  // 4. Top-Right Oak Security / Reception Desk + Black Monitor + Seated Staff + "Drop Your CV" Box + Green Fan (exact Image 2!)
  const porchDesk = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.08, 1.15), oakWoodMat);
  porchDesk.position.set(2.35, 1.62, 5.65);
  porchDesk.castShadow = true;
  group.add(porchDesk);

  const porchMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.06), darkMetalMat);
  porchMonitor.position.set(2.35, 2.34, 5.75);
  group.add(porchMonitor);

  // Staff member in black shirt seated behind the oak reception desk (exact Image 2!)
  const porchStaff = new THREE.Group();
  porchStaff.position.set(2.92, 1.08, 5.52);
  const psTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.85, 10),
    new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85 })
  );
  psTorso.position.y = 0.88;
  const psHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x8d5c42, roughness: 0.72 })
  );
  psHead.position.y = 1.48;
  const psHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
  );
  psHair.position.y = 1.5;
  porchStaff.add(psTorso, psHead, psHair);
  group.add(porchStaff);

  // Brown wooden stand + crisp white "Drop Your CV" box right in front of the oak desk (exact Image 2!)
  const cvStand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.42), woodMat);
  cvStand.position.set(2.85, 1.45, 6.28);
  cvStand.castShadow = true;
  const cvBoxMat = new THREE.MeshStandardMaterial({ map: textures.tmDropCvBox, roughness: 0.42 });
  const cvWhiteSide = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const cvBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.44), [
    cvWhiteSide,
    cvWhiteSide,
    cvWhiteSide,
    cvWhiteSide,
    cvBoxMat,
    cvWhiteSide,
  ]);
  cvBox.position.set(2.85, 1.98, 6.28);
  group.add(cvStand, cvBox);

  // Bright Green Pedestal Stand Fan on the far right behind the reception desk (exact Image 2!)
  const greenFanMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.42 });
  const fanPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 6), greenFanMat);
  fanPole.position.set(3.45, 1.7, 5.45);
  const fanCage = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), greenFanMat);
  fanCage.rotation.x = Math.PI / 2;
  fanCage.position.set(3.45, 2.32, 5.45);
  group.add(fanPole, fanCage);

  // --- C. EXACT IMAGE 1 GLASS STOREFRONT: PASTEL "ToguMogu Family & Kids Shop" HEADER + FRAMELESS GLASS DOORS ---
  const glassWallZ = 3.85;

  // Glossy cream-white marble foyer floor between top of marble steps (Z = 6.3) and glass doors (Z = 3.85)!
  const foyerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 3.0),
    new THREE.MeshStandardMaterial({ map: textures.tmShopMarbleFloor, roughness: 0.16, metalness: 0.08 })
  );
  foyerFloor.rotation.x = -Math.PI / 2;
  foyerFloor.position.set(doorCenterX, 1.09, 5.1);
  foyerFloor.receiveShadow = true;
  group.add(foyerFloor);

  // Soft Pastel Blush/Cream Overhead Fascia Banner: "ToguMogu · Family & Kids Shop" (exact Image 1 & Image 2!)
  const shopHeaderMat = new THREE.MeshStandardMaterial({
    map: textures.tmFamilyShopHeader,
    emissive: 0xffffff,
    emissiveMap: textures.tmFamilyShopHeader,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });
  const shopHeaderFascia = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 0.18), [
    whiteAlumMat,
    whiteAlumMat,
    whiteAlumMat,
    whiteAlumMat,
    shopHeaderMat,
    shopHeaderMat,
  ]);
  shopHeaderFascia.position.set(doorCenterX, 4.02, glassWallZ + 0.08);
  group.add(shopHeaderFascia);

  // Fixed Clear Frameless Glass Side Panels flanking the center double glass doors
  const clearGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f4f8,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.35,
    depthWrite: false,
  });
  for (const sx of [-1.72, 2.92]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.65, 0.06), clearGlassMat);
    sideGlass.position.set(sx, 2.4, glassWallZ);
    group.add(sideGlass);
  }
  const glassTransom = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 0.06), clearGlassMat);
  glassTransom.position.set(doorCenterX, 3.55, glassWallZ);
  group.add(glassTransom);

  // Animated Crystal-Clear Double Glass Entrance Doors with Curved S-Shaped Stainless-Steel Handles + Pink "PUSH" Sticker!
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.55, 0.07), clearGlassMat);
  leftDoor.position.set(doorCenterX - 0.6, 2.36, glassWallZ + 0.02);
  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.55, 0.07), clearGlassMat);
  rightDoor.position.set(doorCenterX + 0.6, 2.36, glassWallZ + 0.02);

  // Silver patch fittings at bottom of glass doors (exact Image 1!)
  for (const doorMesh of [leftDoor, rightDoor]) {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.11), stainlessRailMat);
    patch.position.set(0, -1.2, 0);
    doorMesh.add(patch);
  }

  // Curved S-shaped stainless-steel twin pull handles (exact Image 1!)
  const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 8), stainlessRailMat);
  handleL.position.set(0.45, -0.05, 0.09);
  handleL.rotation.z = 0.08;
  leftDoor.add(handleL);
  const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 8), stainlessRailMat);
  handleR.position.set(-0.45, -0.05, 0.09);
  handleR.rotation.z = -0.08;
  rightDoor.add(handleR);

  // Vertical Soft-Pink "PUSH" Decal Sticker on Left Glass Door (exact Image 1!)
  const pushSticker = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.42, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.4 })
  );
  pushSticker.position.set(0.2, 0.04, 0.05);
  leftDoor.add(pushSticker);

  group.add(leftDoor, rightDoor);

  // ICONIC FESTIVE 3D PURPLE & LAVENDER BALLOON ARCH framing the glass doorway (exact photo signature!)
  const balloonColors = [0x6d28d9, 0x7c3aed, 0xa78bfa, 0xc4b5fd, 0x8b5cf6];
  const balloonGeo = new THREE.SphereGeometry(0.24, 10, 10);
  const balloonMats = balloonColors.map(
    (col) =>
      new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.22,
        metalness: 0.08,
      })
  );
  const archGroup = new THREE.Group();
  archGroup.position.set(doorCenterX, 0.65, frontZ + 0.62);

  // Parametric arch path: straight up left column -> rounded top arch -> straight down right column!
  const archSamples: THREE.Vector3[] = [];
  const halfSpan = 2.55;
  const straightH = 2.6;
  const arcR = halfSpan;
  for (let i = 0; i <= 7; i++) {
    archSamples.push(new THREE.Vector3(-halfSpan, (i / 7) * straightH, 0));
  }
  for (let i = 1; i <= 15; i++) {
    const theta = Math.PI - (i / 16) * Math.PI;
    archSamples.push(
      new THREE.Vector3(
        Math.cos(theta) * arcR,
        straightH + Math.sin(theta) * (arcR * 0.48),
        0
      )
    );
  }
  for (let i = 0; i <= 7; i++) {
    archSamples.push(new THREE.Vector3(halfSpan, straightH - (i / 7) * straightH, 0));
  }

  // Cluster 4 glossy purple/lavender balloons around each arch node so it looks full, organic & lush!
  archSamples.forEach((pt, idx) => {
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + idx * 0.65;
      const rOff = 0.19;
      const b = new THREE.Mesh(balloonGeo, balloonMats[(idx * 3 + k) % balloonMats.length]);
      b.position.set(
        pt.x + Math.cos(ang) * rOff,
        pt.y + Math.sin(ang) * rOff * 0.7,
        Math.sin(ang + 0.8) * rOff
      );
      const sc = 0.88 + ((idx + k) % 3) * 0.14;
      b.scale.setScalar(sc);
      b.castShadow = true;
      archGroup.add(b);
    }
  });
  group.add(archGroup);

  // Glowing Circular ToguMogu Mother-and-Baby Emblem mounted at the apex of the Purple Balloon Arch!
  const emblemMat = new THREE.MeshStandardMaterial({
    map: textures.tmDoorEmblem,
    emissive: 0xffffff,
    emissiveMap: textures.tmDoorEmblem,
    emissiveIntensity: 0.35,
    roughness: 0.28,
  });
  const emblemRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 0.18, 28),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  emblemRim.rotation.x = Math.PI / 2;
  emblemRim.position.set(doorCenterX, 4.45, frontZ + 0.92);
  group.add(emblemRim);

  const emblemFace = new THREE.Mesh(new THREE.CircleGeometry(1.12, 28), emblemMat);
  emblemFace.position.set(doorCenterX, 4.45, frontZ + 1.03);
  group.add(emblemFace);

  // --- C. RIGHT BAY: DARK OBSIDIAN UCB ATM / BANKING BOOTH (X = 4.1..9.9) ---
  const ucbMat = new THREE.MeshStandardMaterial({
    map: textures.tmUcbBooth,
    emissive: 0xfef3c7,
    emissiveMap: textures.tmUcbBooth,
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.35,
  });
  const ucbBooth = new THREE.Mesh(new THREE.BoxGeometry(5.9, 4.15, 0.36), [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    ucbMat,
    darkMetalMat,
  ]);
  ucbBooth.position.set(7.05, 2.52, frontZ + 0.05);
  group.add(ucbBooth);

  // --- D. FAR-RIGHT FREESTANDING SIDEWALK DIRECTORY PYLON TOTEM (MAP PIN + 7 BRANDS!) ---
  const pylonGroup = new THREE.Group();
  pylonGroup.position.set(12.2, 0.25, frontZ + 1.75);
  pylonGroup.rotation.y = -0.06;

  // Stone base plinth
  const pylonBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 0.85), rawConcreteMat);
  pylonBase.position.y = 0.36;
  pylonGroup.add(pylonBase);

  // Dark metallic vertical pylon body
  const pylonBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 5.2, 0.52), darkMetalMat);
  pylonBody.position.y = 3.32;
  pylonBody.castShadow = true;
  pylonGroup.add(pylonBody);

  // Backlit 7-brand directory stack (front & back!)
  const dirMat = new THREE.MeshStandardMaterial({
    map: textures.tmPylonDirectory,
    emissive: 0xffffff,
    emissiveMap: textures.tmPylonDirectory,
    emissiveIntensity: 0.24,
    roughness: 0.32,
  });
  const dirFront = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.95), dirMat);
  dirFront.position.set(0, 3.32, 0.28);
  const dirBack = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 4.95), dirMat);
  dirBack.rotation.y = Math.PI;
  dirBack.position.set(0, 3.32, -0.28);
  pylonGroup.add(dirFront, dirBack);

  // Top Square Colorful Map-Pin Lightbox Crown (exact icon from the photo!)
  const pinBoxMat = new THREE.MeshStandardMaterial({
    map: textures.tmPylonMapPin,
    emissive: 0xffffff,
    emissiveMap: textures.tmPylonMapPin,
    emissiveIntensity: 0.3,
    roughness: 0.28,
  });
  const pinCrown = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.05, 0.56), [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    pinBoxMat,
    pinBoxMat,
  ]);
  pinCrown.position.y = 7.05;
  pinCrown.castShadow = true;
  pylonGroup.add(pinCrown);
  group.add(pylonGroup);

  // Lush Potted Tropical Palms framing far-right beside the pylon & left beside garage ramp!
  const palmRight = createPottedPalm();
  palmRight.position.set(13.6, 0.28, frontZ + 3.4);
  palmRight.scale.setScalar(1.2);
  const palmLeft = createPottedPalm();
  palmLeft.position.set(-10.8, 0.28, frontZ + 2.8);
  palmLeft.scale.setScalar(1.1);
  group.add(palmRight, palmLeft);

  // =========================================================================
  // 3. UPPER 6 STORIES (EXACT 7-STORY ASYMMETRIC ARCHITECTURAL SILHOUETTE!)
  //    Total Height: ~28.6m (Main Left/Center Mass + White Glass Stair Shaft + Cantilevered Right Corner Bay)
  // =========================================================================
  const upperBaseY = 5.42;
  const upperH = 22.8; // Y = 5.42 .. 28.22

  // --- A. MAIN BUILDING STRUCTURAL SHELL (HOLLOWED FLOOR 2: Y=5.42..9.40, SOLID CORE ABOVE Y=9.40) ---
  const fl2ClearTopY = 9.4;
  const upperSolidH = upperBaseY + upperH - fl2ClearTopY; // Y = 9.40 .. 28.22
  const mainBackCore = new THREE.Mesh(
    new THREE.BoxGeometry(20.6, upperSolidH, 13.0),
    beigeCladdingMat
  );
  mainBackCore.position.set(0.4, fl2ClearTopY + upperSolidH * 0.5, -1.5);
  mainBackCore.castShadow = true;
  mainBackCore.receiveShadow = true;
  group.add(mainBackCore);

  // Thin exterior beige perimeter walls enclosing the hollowed 2nd Floor (keeps 7-story silhouette 100% identical!)
  const fl2WallH = fl2ClearTopY - upperBaseY; // 3.98m
  const fl2WallMidY = upperBaseY + fl2WallH * 0.5;
  const fl2BackShell = new THREE.Mesh(new THREE.BoxGeometry(20.6, fl2WallH, 0.35), beigeCladdingMat);
  fl2BackShell.position.set(0.4, fl2WallMidY, -7.82);
  fl2BackShell.castShadow = true;
  const fl2LeftShell = new THREE.Mesh(new THREE.BoxGeometry(0.35, fl2WallH, 13.0), beigeCladdingMat);
  fl2LeftShell.position.set(-9.72, fl2WallMidY, -1.5);
  fl2LeftShell.castShadow = true;
  const fl2RightShell = new THREE.Mesh(new THREE.BoxGeometry(0.35, fl2WallH, 13.0), beigeCladdingMat);
  fl2RightShell.position.set(10.52, fl2WallMidY, -1.5);
  fl2RightShell.castShadow = true;
  const fl2FrontRightShell = new THREE.Mesh(new THREE.BoxGeometry(8.5, fl2WallH, 0.35), beigeCladdingMat);
  fl2FrontRightShell.position.set(6.45, fl2WallMidY, frontZ - 0.55);
  group.add(fl2BackShell, fl2LeftShell, fl2RightShell, fl2FrontRightShell);

  // Left vertical sand-beige structural architectural wing framing the stacked balconies
  const leftFin = new THREE.Mesh(new THREE.BoxGeometry(1.1, upperH + 0.4, 2.2), beigeCladdingMat);
  leftFin.position.set(-9.4, upperBaseY + upperH * 0.5 + 0.2, frontZ - 0.5);
  leftFin.castShadow = true;
  group.add(leftFin);

  // --- B. FLOOR 2 (Y = 5.4..8.6): RECESSED DARK GLASS + GLOWING VIOLET NEON "ToguMogu PARENTING HUB" ---
  const fl2Glass = new THREE.Mesh(new THREE.BoxGeometry(11.0, 3.15, 0.25), warmWindowGlassMat);
  fl2Glass.position.set(-3.3, 7.0, frontZ - 0.6);
  group.add(fl2Glass);

  // Glowing 3D Neon Marquee ("ToguMogu PARENTING HUB") shining right above the balloon arch!
  const neonMat = new THREE.MeshStandardMaterial({
    map: textures.tmParentingHubNeon,
    emissive: 0xa78bfa,
    emissiveMap: textures.tmParentingHubNeon,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const neonSign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.85, 0.26), [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    neonMat,
    darkMetalMat,
  ]);
  neonSign.position.set(-1.35, 6.92, frontZ + 0.28);
  group.add(neonSign);

  // --- C. FLOORS 3 TO 8: 6 ALTERNATING PROTRUDING BACKLIT BALCONY SIGNBOXES (EXACT PHOTO STACK!) ---
  const floorSignSpecs: {
    y: number;
    align: 'left' | 'right';
    tex: THREE.CanvasTexture;
    isCream: boolean;
  }[] = [
    { y: 9.0, align: 'right', tex: textures.tmFamilyShopSign, isCream: true },
    { y: 12.6, align: 'left', tex: textures.tmKidlandSign, isCream: false },
    { y: 16.2, align: 'right', tex: textures.tmTheCircleSign, isCream: true },
    { y: 19.8, align: 'left', tex: textures.tmMainBrandSign, isCream: false },
    { y: 23.4, align: 'right', tex: textures.tmKidsTimeSign, isCream: true },
    { y: 27.0, align: 'left', tex: textures.tmDaycareSign, isCream: false },
  ];

  floorSignSpecs.forEach((spec, idx) => {
    // Full-width tinted amber-lit glass floor bay behind each balcony
    if (idx < 5) {
      const floorGlass = new THREE.Mesh(
        new THREE.BoxGeometry(11.1, 3.25, 0.22),
        idx % 2 === 0 ? brightWindowGlowMat : warmWindowGlassMat
      );
      floorGlass.position.set(-3.3, spec.y + 1.8, frontZ - 0.62);
      group.add(floorGlass);

      // Vertical dark aluminum window mullions dividing the glass storefront bays
      for (const mx of [-6.4, -3.3, -0.4]) {
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 0.28), darkMetalMat);
        mul.position.set(mx, spec.y + 1.8, frontZ - 0.56);
        group.add(mul);
      }
    }

    // Horizontal sand-beige slab band spanning the full left/center facade
    const slab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 1.85), beigeCladdingMat);
    slab.position.set(-3.3, spec.y - 0.65, frontZ - 0.2);
    group.add(slab);

    // Protruding Balcony Signbox alternating Right (X = -1.65) and Left (X = -5.15)!
    const boxW = 6.75;
    const boxH = 1.62;
    const boxX = spec.align === 'left' ? -5.15 : -1.55;
    const boxZ = frontZ + 0.55;

    const signFaceMat = new THREE.MeshStandardMaterial({
      map: spec.tex,
      emissive: spec.isCream ? 0xfef3c7 : 0xf1f5f9,
      emissiveMap: spec.tex,
      emissiveIntensity: 0.34,
      roughness: 0.32,
    });
    const boxSides = spec.isCream ? warmStoneAccentMat : whiteAlumMat;

    const signBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, 0.92), [
      boxSides,
      boxSides,
      boxSides,
      boxSides,
      signFaceMat,
      boxSides,
    ]);
    signBox.position.set(boxX, spec.y, boxZ);
    signBox.castShadow = true;
    group.add(signBox);

    // Dark-metal horizontal balcony railing bars rising just behind each backlit signbox (exact photo detail!)
    if (idx < 5) {
      for (let r = 0; r < 3; r++) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.12, 0.06, 0.06), darkMetalMat);
        rail.position.set(boxX, spec.y + 0.95 + r * 0.22, boxZ + 0.35);
        group.add(rail);
      }
    }
  });

  // --- D. CENTER-RIGHT VERTICAL OFF-WHITE GLASS STAIRCASE / LIFT TOWER (X = 2.4..5.5, Y = 5.4..30.2!) ---
  const shaftX = 3.95;
  const shaftW = 3.1;
  const shaftH = 24.8; // Rises 2m taller than the main roof — iconic penthouse silhouette!
  const shaftBody = new THREE.Mesh(new THREE.BoxGeometry(shaftW, shaftH, 3.6), whiteAlumMat);
  shaftBody.position.set(shaftX, upperBaseY + shaftH * 0.5, frontZ - 0.65);
  shaftBody.castShadow = true;
  group.add(shaftBody);

  // Stacked tall reflective stair-tower windows + dark louvered ventilation bands between each level!
  for (let sf = 0; sf < 6; sf++) {
    const sy = 7.2 + sf * 3.65;
    const sWin = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 2.55, 0.22),
      sf === 0 || sf === 3 ? brightWindowGlowMat : warmWindowGlassMat
    );
    sWin.position.set(shaftX, sy, frontZ + 1.12);
    group.add(sWin);

    // Crisp horizontal white spandrel + dark louver strip
    const band = new THREE.Mesh(new THREE.BoxGeometry(shaftW + 0.16, 0.36, 0.28), whiteAlumMat);
    band.position.set(shaftX, sy + 1.48, frontZ + 1.15);
    group.add(band);

    const vent = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 0.18), darkBronzeLouverMat);
    vent.position.set(shaftX, sy + 1.88, frontZ + 1.13);
    group.add(vent);
  }
  // Stepped white modern penthouse crown on top of the stair tower
  const shaftCrown = new THREE.Mesh(new THREE.BoxGeometry(shaftW + 0.45, 0.65, 4.1), whiteAlumMat);
  shaftCrown.position.set(shaftX, upperBaseY + shaftH + 0.3, frontZ - 0.65);
  group.add(shaftCrown);

  // --- E. FAR-RIGHT CANTILEVERED SAND-BEIGE CORNER BALCONY BAY WITH DARK METAL LOUVERS (X = 5.5..10.6) ---
  const rightBayX = 8.1;
  const rightBayW = 5.1;
  const rightBack = new THREE.Mesh(new THREE.BoxGeometry(rightBayW, upperH + 0.2, 3.2), beigeCladdingMat);
  rightBack.position.set(rightBayX, upperBaseY + upperH * 0.5 + 0.1, frontZ - 0.8);
  rightBack.castShadow = true;
  group.add(rightBack);

  // 3 Stacked dramatic 2-story cantilevered beige/glass corner blocks with dark horizontal metal louver screens!
  const rightLevels = [7.4, 14.8, 22.2];
  rightLevels.forEach((ry) => {
    // Tall dark corner window bay
    const cornerWin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.6, 0.28), warmWindowGlassMat);
    cornerWin.position.set(rightBayX - 0.15, ry + 0.8, frontZ + 0.78);
    group.add(cornerWin);

    // Protruding warm sand-beige cantilevered parapet block wrapping the right edge
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.55, 1.75), beigeCladdingMat);
    overhang.position.set(rightBayX + 0.72, ry + 2.55, frontZ + 1.25);
    overhang.castShadow = true;
    group.add(overhang);

    // Dark-bronze horizontal architectural privacy louvers wrapping the left corner of each bay!
    for (let lv = 0; lv < 7; lv++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 1.55), darkBronzeLouverMat);
      louver.position.set(rightBayX - 1.35, ry + 2.3 + lv * 0.22, frontZ + 1.28);
      group.add(louver);
    }

    // Glowing warm recessed ceiling soffit downlight under each cantilevered balcony!
    const soffitLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8), soffitLightMat);
    soffitLamp.position.set(rightBayX + 0.65, ry + 1.26, frontZ + 1.55);
    group.add(soffitLamp);
  });

  // Clean horizontal beige roof parapet crowning the right wing
  const rightRoofCap = new THREE.Mesh(new THREE.BoxGeometry(rightBayW + 0.4, 0.55, 3.8), warmStoneAccentMat);
  rightRoofCap.position.set(rightBayX, upperBaseY + upperH + 0.4, frontZ - 0.65);
  group.add(rightRoofCap);

  // =========================================================================
  // 4. REAL GROUND-FLOOR "TOGUMOGU FAMILY & KIDS SHOP" INTERIOR
  //    (EXACT 1-TO-1 MATCH TO ALL 5 REAL INTERIOR SHOP PHOTOS + ENTRANCE PHOTO 1!)
  // =========================================================================
  const floorY = 1.08;
  const crispWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.58 });
  const shopCreamWallMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.78 });
  const royalBlueTrimMat = new THREE.MeshStandardMaterial({ color: 0x1565c0, roughness: 0.36, metalness: 0.08 });
  const wireRailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.38 });
  const powderBlueCounterMat = new THREE.MeshStandardMaterial({ color: 0xb4d7e3, roughness: 0.38, metalness: 0.08 });
  const royalBlueBasketMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
  const conduitBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.52, metalness: 0.48 });
  const openSignGreenMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x16a34a,
    emissiveIntensity: 0.48,
    roughness: 0.35,
  });

  // Shared Retail Product & Signage Materials (reused cleanly across all aisles!)
  const promoDanglerMat = new THREE.MeshStandardMaterial({
    map: textures.tmPromoDangler,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const diaperKidzMat = new THREE.MeshStandardMaterial({ map: textures.tmDiaperKidz, roughness: 0.44 });
  const diaperTwinkleMat = new THREE.MeshStandardMaterial({ map: textures.tmDiaperTwinkle, roughness: 0.42 });
  const diaperSmartCareMat = new THREE.MeshStandardMaterial({ map: textures.tmDiaperSmartCare, roughness: 0.46 });
  const anlilyDollMat = new THREE.MeshStandardMaterial({ map: textures.tmAnlilyDollBox, roughness: 0.32 });
  const toyActionMat = new THREE.MeshStandardMaterial({ map: textures.tmToyActionShelf, roughness: 0.38 });
  const boardGamesUnoMat = new THREE.MeshStandardMaterial({ map: textures.tmBoardGamesUno, roughness: 0.4 });
  const storybookMat = new THREE.MeshStandardMaterial({ map: textures.tmKidsStorybookCover, roughness: 0.46 });
  const pegboardMat = new THREE.MeshStandardMaterial({ map: textures.tmPegboard, roughness: 0.65 });

  // Glossy large-format cream-white porcelain tile floor (matching ALL 5 photos!)
  const interiorFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(20.2, 11.8),
    new THREE.MeshStandardMaterial({
      map: textures.tmShopMarbleFloor,
      roughness: 0.16,
      metalness: 0.08,
    })
  );
  interiorFloor.rotation.x = -Math.PI / 2;
  interiorFloor.position.set(0.4, floorY, -1.9);
  interiorFloor.receiveShadow = true;
  group.add(interiorFloor);

  // Smooth matte-white ceiling slab
  const ceilingY = 5.18;
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.32, 12.2), crispWhiteMat);
  ceilingSlab.position.set(0.4, ceilingY, -1.9);
  group.add(ceilingSlab);

  // --- REAL CEILING INFRASTRUCTURE (EXPOSED BLACK CONDUIT PIPES + CABLE TRAYS + SUSPENDED LED BARS + CASSETTE AC!) ---
  for (const cz of [2.4, -0.4, -3.4, -6.0]) {
    const pipeX = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 19.6, 6), conduitBlackMat);
    pipeX.rotation.z = Math.PI / 2;
    pipeX.position.set(0.4, ceilingY - 0.24, cz);
    group.add(pipeX);
  }
  for (const cx of [-6.8, -2.2, 2.4, 7.2]) {
    const pipeZ = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 11.2, 6), conduitBlackMat);
    pipeZ.rotation.x = Math.PI / 2;
    pipeZ.position.set(cx, ceilingY - 0.26, -1.9);
    group.add(pipeZ);
  }
  // White perforated metallic cable tray running front-to-back near the cassette AC (exact Photos 2 & 3!)
  const cableTray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 10.6), wireRailMat);
  cableTray.position.set(3.85, ceilingY - 0.34, -1.9);
  group.add(cableTray);

  // Suspended crisp-white linear LED light bars on thin suspension rods (exact across ALL 5 photos!)
  const linearLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.85,
  });
  const ledFixturePositions: [number, number, boolean][] = [
    [-7.2, 1.4, false],
    [-7.2, -2.0, false],
    [-7.2, -5.2, false],
    [-3.6, 1.4, false],
    [-3.6, -2.0, false],
    [-3.6, -5.2, false],
    [0.2, 2.8, true], // Horizontal entry tube right behind glass doors!
    [0.2, -0.2, false],
    [0.2, -3.8, false],
    [4.4, 1.2, false],
    [4.4, -2.4, false],
    [4.4, -5.5, false],
    [8.0, 0.6, false],
    [8.0, -2.6, false],
    [8.0, -5.6, false],
  ];
  for (const [lx, lz, isHoriz] of ledFixturePositions) {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? 2.45 : 0.16, 0.09, isHoriz ? 0.16 : 2.25),
      crispWhiteMat
    );
    housing.position.set(lx, 4.58, lz);
    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? 2.4 : 0.13, 0.04, isHoriz ? 0.13 : 2.2),
      linearLedMat
    );
    diffuser.position.set(lx, 4.53, lz);
    group.add(housing, diffuser);

    for (const off of [-0.85, 0.85]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 5), wireRailMat);
      rod.position.set(isHoriz ? lx + off : lx, 4.82, isHoriz ? lz : lz + off);
      group.add(rod);
    }
  }

  // Exposed black ceiling cassette AC units with crisp white 4-way diffuser grille (exact Photos 2 & 3!)
  for (const [ax, az] of [
    [-3.4, 2.3],
    [2.6, -0.8],
    [6.6, -4.6],
  ]) {
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 1.18), conduitBlackMat);
    acBox.position.set(ax, 4.72, az);
    const acGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.36), crispWhiteMat);
    acGrille.position.set(ax, 4.49, az);
    group.add(acBox, acGrille);
  }

  // --- ICONIC HANGING BALLOON TRIOS (ORANGE + PASTEL LAVENDER + WHITE) + "ছাতা ফ্রি! *২০০০ টাকার পণ্য কিনলে" PROMO DANGLERS! ---
  const bOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.22, metalness: 0.05 });
  const bLavenderMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.24, metalness: 0.05 });
  const bWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.04 });

  const createPromoBalloonCluster = (x: number, z: number, hangY: number, yaw = 0) => {
    const cluster = new THREE.Group();
    cluster.position.set(x, hangY, z);
    cluster.rotation.y = yaw;

    // Suspension thread up to ceiling
    const threadH = Math.max(0.3, ceilingY - 0.16 - hangY);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, threadH, 4), wireRailMat);
    thread.position.y = threadH * 0.5 + 0.14;
    cluster.add(thread);

    // 3 plump glossy balloons (Orange, Pastel Lavender/Purple, Pure White — exact across ALL 5 photos!)
    const bSpecs: [number, number, number, THREE.Material][] = [
      [-0.14, 0.14, 0.05, bOrangeMat],
      [0.14, 0.18, -0.05, bLavenderMat],
      [0.01, 0.02, 0.13, bWhiteMat],
    ];
    for (const [bx, by, bz, mat] of bSpecs) {
      const bal = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), mat);
      bal.scale.set(0.95, 1.12, 0.95);
      bal.position.set(bx, by, bz);
      cluster.add(bal);
    }

    // Hanging rectangular "ছাতা ফ্রি! *২০০০ টাকার পণ্য কিনলে" promo dangler card right beneath the balloons!
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.48), promoDanglerMat);
    card.position.set(0.02, -0.34, 0.02);
    cluster.add(card);

    return cluster;
  };

  const balloonSpots: [number, number, number, number][] = [
    [-7.3, 0.9, 3.88, 0.35],
    [-7.3, -2.4, 3.92, 0.2],
    [-4.1, 1.4, 3.85, -0.25],
    [-4.1, -1.6, 3.9, 0.15],
    [-4.1, -4.6, 3.88, -0.15],
    [-1.4, 0.6, 3.84, 0.1],
    [0.5, -0.8, 3.9, -0.1],
    [0.2, -3.8, 3.86, 0.25],
    [2.6, 0.4, 3.88, -0.2],
    [3.3, -2.5, 3.92, 0.2],
    [5.8, -0.3, 3.86, -0.35],
    [7.6, -1.5, 3.88, -0.15],
    [7.6, -4.3, 3.85, 0.15],
    [5.2, -5.2, 3.9, 0.05],
  ];
  for (const [bx, bz, by, rot] of balloonSpots) {
    group.add(createPromoBalloonCluster(bx, bz, by, rot));
  }

  // Bright neutral-daylight retail lighting illuminating all aisles evenly
  const shopFrontLight = new THREE.PointLight(0xffffff, 3.8, 28, 1.25);
  shopFrontLight.position.set(doorCenterX, 4.35, 2.2);
  group.add(shopFrontLight);

  const shopLeftLight = new THREE.PointLight(0xffffff, 2.8, 22, 1.3);
  shopLeftLight.position.set(-6.0, 4.35, -1.8);
  group.add(shopLeftLight);

  const shopRightLight = new THREE.PointLight(0xffffff, 2.8, 22, 1.3);
  shopRightLight.position.set(6.4, 4.35, -2.2);
  group.add(shopRightLight);

  // Crisp bright-white interior perimeter walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(20.6, 4.2, 0.4), shopCreamWallMat);
  backWall.position.set(0.4, floorY + 2.1, -7.6);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 12.0), shopCreamWallMat);
  leftWall.position.set(-9.7, floorY + 2.1, -1.9);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 12.0), shopCreamWallMat);
  rightWall.position.set(10.5, floorY + 2.1, -1.9);
  group.add(rightWall);

  // White Structural Interior Columns (front-left pillar, mid-store pillar, right pegboard column!)
  const pillarPositions: [number, number][] = [
    [-1.65, 2.25],
    [-1.65, -2.85],
    [4.55, -2.55],
  ];
  for (const [px, pz] of pillarPositions) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.1, 0.75), crispWhiteMat);
    col.position.set(px, floorY + 2.05, pz);
    col.castShadow = true;
    group.add(col);
  }

  // --- HELPER: WHITE RETAIL GONDOLA WITH ROYAL-BLUE PRICE STRIPS & WHITE WIRE GUARD RAILS (SIGNATURE OF ALL 5 PHOTOS!) ---
  const addWireGuardRail = (
    parent: THREE.Group,
    length: number,
    x: number,
    y: number,
    z: number,
    alongZ: boolean
  ) => {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, length, 6), wireRailMat);
    if (alongZ) bar.rotation.x = Math.PI / 2;
    else bar.rotation.z = Math.PI / 2;
    bar.position.set(x, y + 0.075, z);
    parent.add(bar);

    // Lower rail bar for authentic double-wire guard look
    const barLow = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, length, 6), wireRailMat);
    if (alongZ) barLow.rotation.x = Math.PI / 2;
    else barLow.rotation.z = Math.PI / 2;
    barLow.position.set(x, y + 0.035, z);
    parent.add(barLow);

    // Small vertical wire struts
    const numPosts = Math.max(2, Math.round(length / 0.65) + 1);
    for (let i = 0; i < numPosts; i++) {
      const frac = -0.48 + (i / (numPosts - 1)) * 0.96;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 5), wireRailMat);
      post.position.set(alongZ ? x : x + frac * length, y + 0.04, alongZ ? z + frac * length : z);
      parent.add(post);
    }
  };

  // --- HELPER: MULTI-PART WHITE BABY FEEDING HIGH CHAIR (EXACT PHOTOS 1 & 5!) ---
  const createBabyHighChair = () => {
    const chair = new THREE.Group();
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.45 });
    const seatShell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.42), crispWhiteMat);
    seatShell.position.set(0, 0.88, 0);
    const seatCushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.42, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 })
    );
    seatCushion.position.set(0, 0.9, 0.03);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.34), crispWhiteMat);
    tray.position.set(0, 0.84, 0.3);
    const footrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.16), navyMat);
    footrest.position.set(0, 0.44, 0.24);
    chair.add(seatShell, seatCushion, tray, footrest);

    // 4 angled navy/white tubular legs + caster wheels
    for (const lx of [-0.24, 0.24]) {
      for (const lz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.86, 6), navyMat);
        leg.position.set(lx * 1.15, 0.43, lz * 1.15);
        leg.rotation.z = lx > 0 ? 0.12 : -0.12;
        leg.rotation.x = lz > 0 ? -0.12 : 0.12;
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), conduitBlackMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(lx * 1.35, 0.035, lz * 1.35);
        chair.add(leg, wheel);
      }
    }
    return chair;
  };

  // --- HELPER: MULTI-PART WHITE FOLDABLE BABY STROLLER / PRAM (EXACT PHOTO 5 END OF AISLE!) ---
  const createWhiteBabyStroller = () => {
    const stroller = new THREE.Group();
    // White X-frame folding chassis
    for (const sx of [-0.23, 0.23]) {
      const frontStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.92, 6), crispWhiteMat);
      frontStrut.position.set(sx, 0.46, 0.04);
      frontStrut.rotation.x = 0.56;
      const rearStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.84, 6), crispWhiteMat);
      rearStrut.position.set(sx, 0.42, 0.02);
      rearStrut.rotation.x = -0.52;
      const pushArm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 6), crispWhiteMat);
      pushArm.position.set(sx, 0.86, -0.34);
      pushArm.rotation.x = -0.68;
      stroller.add(frontStrut, rearStrut, pushArm);
    }
    // Cross push handle bar
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), wireRailMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.08, -0.52);
    stroller.add(handle);

    // 4 clean black-rimmed caster wheels
    for (const wx of [-0.25, 0.25]) {
      for (const wz of [-0.3, 0.34]) {
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12), conduitBlackMat);
        tire.rotation.z = Math.PI / 2;
        tire.position.set(wx, 0.085, wz);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 10), crispWhiteMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.085, wz);
        stroller.add(tire, hub);
      }
    }

    // Reclining white padded bassinet seat + raised pleated white sun canopy!
    const bassinet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.72), crispWhiteMat);
    bassinet.position.set(0, 0.68, 0.06);
    bassinet.rotation.x = -0.18;
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.46, 12, 1, false, 0, Math.PI),
      crispWhiteMat
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI * 0.5;
    canopy.position.set(0, 0.82, -0.14);
    stroller.add(bassinet, canopy);

    return stroller;
  };

  // --- A. FRONT-LEFT PILLAR (ENTRANCE PHOTO 1): GREEN "OPEN" SIGN + HOT WHEELS PEGBOARD + ROYAL-BLUE BASKETS ---
  const openSign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.06), openSignGreenMat);
  openSign.position.set(-1.12, floorY + 1.48, 2.66);
  group.add(openSign);

  const frontPeg = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.2, 0.05), pegboardMat);
  frontPeg.position.set(-1.65, floorY + 1.5, 2.64);
  group.add(frontPeg);

  const blisterColors = [0x2563eb, 0xef4444, 0xfacc15, 0x10b981, 0xf97316];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.19, 0.05),
        new THREE.MeshStandardMaterial({ color: blisterColors[(row * 3 + col) % blisterColors.length], roughness: 0.4 })
      );
      card.position.set(-1.96 + col * 0.2, floorY + 1.32 + row * 0.24, 2.69);
      group.add(card);
    }
  }

  for (let bk = 0; bk < 5; bk++) {
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.36), royalBlueBasketMat);
    basket.position.set(-2.45, floorY + 0.08 + bk * 0.11, 2.35);
    basket.castShadow = true;
    group.add(basket);
  }

  // --- B. FRONT-RIGHT (ENTRANCE PHOTO 1): POWDER-BLUE POS CHECKOUT COUNTER + "25% WINTER WARMUP" STANDEE ---
  const posCounter = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.12, 1.05), powderBlueCounterMat);
  posCounter.position.set(2.35, floorY + 0.56, 2.15);
  posCounter.castShadow = true;
  group.add(posCounter);

  const posMonitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), darkMetalMat);
  posMonitorStand.position.set(2.35, floorY + 1.24, 2.05);
  const posMonitorScreen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.06), darkMetalMat);
  posMonitorScreen.position.set(2.35, floorY + 1.44, 2.05);
  group.add(posMonitorStand, posMonitorScreen);

  // Friendly ToguMogu Family & Kids Shop Staff standing behind the POS counter ready to help customers!
  const shopStaff = createShopStaffModel();
  shopStaff.position.set(2.35, floorY, 1.32);
  shopStaff.rotation.y = -0.42;
  group.add(shopStaff);

  const winterStandee = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.98, 0.04),
    [
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      standeeBackMat,
      new THREE.MeshStandardMaterial({ map: textures.tmWinterWarmupBanner, roughness: 0.4 }),
      standeeBackMat,
    ]
  );
  winterStandee.position.set(3.45, floorY + 1.02, 3.22);
  winterStandee.castShadow = true;
  group.add(winterStandee);

  // =========================================================================
  // C. CENTER ACTION TOYS, TRANSFORMER ROBOTS, HOT WHEELS & RC CAR GONDOLA (EXACT PHOTOS 1 & 4!)
  // =========================================================================
  const toyGondola = new THREE.Group();
  toyGondola.position.set(-0.25, floorY, -1.9);
  const toyLen = 4.6;

  // White slotted upright frame + center back spine
  const toySpine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.72, toyLen), crispWhiteMat);
  toySpine.position.y = 0.86;
  toyGondola.add(toySpine);
  for (const uz of [-toyLen * 0.5, 0, toyLen * 0.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.78, 0.1), crispWhiteMat);
    post.position.set(0, 0.89, uz);
    toyGondola.add(post);
  }

  // 4 Double-Sided Shelves with ROYAL-BLUE Price-Tag Strips + White Wire Guard Rails + Boxed Action Toys (Hot Wheels, RC, Aircraft)!
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.16 + tier * 0.42;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, toyLen), crispWhiteMat);
    deck.position.y = sy;
    toyGondola.add(deck);

    for (const side of [-1, 1]) {
      // Vibrant royal-blue front price-tag strip (signature across ALL 5 photos!)
      const blueStrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.062, toyLen), royalBlueTrimMat);
      blueStrip.position.set(side * 0.535, sy - 0.005, 0);
      toyGondola.add(blueStrip);

      // White double-wire front guard rail
      addWireGuardRail(toyGondola, toyLen - 0.08, side * 0.525, sy + 0.02, 0, true);

      // Richly textured Hot Wheels Stunt Garage / ZERO Aircraft / Motorcycle / Drift Go RC toy boxes!
      for (let b = 0; b < 7; b++) {
        const bz = -toyLen * 0.43 + b * 0.65;
        const boxH = tier === 3 ? 0.44 : 0.34;
        const boxW = 0.38;
        const boxD = 0.54;
        const toyBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), toyActionMat);
        toyBox.position.set(side * 0.28, sy + 0.025 + boxH * 0.5, bz);
        toyGondola.add(toyBox);
      }
    }
  }

  // FRONT ENDCAP FACING GLASS DOORS (EXACT PHOTO 1 HERO: YELLOW BUMBLEBEE & RED OPTIMUS ROBOTS + DIECAST RED/BLACK SPORTS CARS!)
  const endcapZ = toyLen * 0.5 + 0.26;
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.16 + tier * 0.42;
    const eDeck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.05, 0.52), crispWhiteMat);
    eDeck.position.set(0, sy, endcapZ);
    const eBlue = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.062, 0.028), royalBlueTrimMat);
    eBlue.position.set(0, sy - 0.005, endcapZ + 0.26);
    toyGondola.add(eDeck, eBlue);
    addWireGuardRail(toyGondola, 1.02, 0, sy + 0.02, endcapZ + 0.25, false);

    if (tier === 3) {
      // Top Tier: Row of 4 iconic Yellow Bumblebee & Red Optimus Prime Transformer Robot boxes!
      const botColors = [0xfacc15, 0xfacc15, 0xdc2626, 0xdc2626];
      botColors.forEach((col, bi) => {
        const botBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.42, 0.26),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
        );
        botBox.position.set(-0.36 + bi * 0.24, sy + 0.23, endcapZ + 0.02);
        const chest = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.22, 0.04),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 })
        );
        chest.position.set(-0.36 + bi * 0.24, sy + 0.23, endcapZ + 0.16);
        toyGondola.add(botBox, chest);
      });
    } else if (tier === 1) {
      // Tier 2: Row of sleek glossy red & dark-grey diecast sports cars (exact Photo 1 lower shelf!)
      const carCols = [0xdc2626, 0x334155, 0xb91c1c, 0x1e293b];
      carCols.forEach((col, ci) => {
        const carBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.11, 0.36),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.2, metalness: 0.55 })
        );
        carBody.position.set(-0.36 + ci * 0.24, sy + 0.1, endcapZ + 0.03);
        const carCabin = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.08, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 })
        );
        carCabin.position.set(-0.36 + ci * 0.24, sy + 0.18, endcapZ + 0.01);
        toyGondola.add(carBody, carCabin);
      });
    } else {
      // Tiers 1 & 3: Action vehicle & jeep playset boxes
      for (let bx = 0; bx < 3; bx++) {
        const vBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.34), toyActionMat);
        vBox.position.set(-0.33 + bx * 0.33, sy + 0.19, endcapZ + 0.02);
        toyGondola.add(vBox);
      }
    }
  }
  group.add(toyGondola);

  // White Perforated Pegboard Side Panel hanging Cyan & Purple Water Guns (exact Photos 1 & 4 left edge!)
  const gunPeg = new THREE.Group();
  gunPeg.position.set(-2.05, floorY, 0.25);
  const pegPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.05, 0.92), pegboardMat);
  pegPanel.position.y = 1.05;
  gunPeg.add(pegPanel);
  const waterGunCols = [0x38bdf8, 0x38bdf8, 0xa855f7, 0xa855f7, 0x38bdf8, 0xa855f7];
  waterGunCols.forEach((col, gi) => {
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.42, 0.22),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.32 })
    );
    gun.position.set(0.09, 0.48 + Math.floor(gi / 2) * 0.56, -0.22 + (gi % 2) * 0.44);
    gunPeg.add(gun);
  });
  group.add(gunPeg);

  // White Baby Feeding High Chair parked beside the toy gondola (exact Photo 1 far-left!)
  const highChairFront = createBabyHighChair();
  highChairFront.position.set(-2.35, floorY, 1.35);
  highChairFront.rotation.y = 0.65;
  group.add(highChairFront);

  // =========================================================================
  // D. ANLILY & BARBIE FASHION DOLL GONDOLA + HOT WHEELS PEGBOARD COLUMN (EXACT PHOTOS 2 & 3!)
  // =========================================================================
  const dollGondola = new THREE.Group();
  dollGondola.position.set(2.95, floorY, -1.75);
  const dollW = 1.85;

  const dollSpine = new THREE.Mesh(new THREE.BoxGeometry(dollW, 1.68, 0.1), crispWhiteMat);
  dollSpine.position.y = 0.84;
  dollGondola.add(dollSpine);
  for (const ux of [-dollW * 0.5, dollW * 0.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.74, 0.12), crispWhiteMat);
    post.position.set(ux, 0.87, 0);
    dollGondola.add(post);
  }

  for (let tier = 0; tier < 3; tier++) {
    const sy = 0.16 + tier * 0.52;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(dollW, 0.05, 0.86), crispWhiteMat);
    deck.position.y = sy;
    dollGondola.add(deck);

    for (const side of [-1, 1]) {
      const blueStrip = new THREE.Mesh(new THREE.BoxGeometry(dollW, 0.06, 0.028), royalBlueTrimMat);
      blueStrip.position.set(0, sy - 0.005, side * 0.435);
      dollGondola.add(blueStrip);
      addWireGuardRail(dollGondola, dollW - 0.08, 0, sy + 0.02, side * 0.425, false);

      // Tall purple/magenta windowed Anlily & Barbie fashion doll boxes lined shoulder-to-shoulder (exact Photos 2 & 3!)
      for (let d = 0; d < 6; d++) {
        const dx = -dollW * 0.41 + d * 0.3;
        const dollBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.16), anlilyDollMat);
        dollBox.position.set(dx, sy + 0.24, side * 0.24);
        dollGondola.add(dollBox);
      }
    }
  }
  group.add(dollGondola);

  // Hot Wheels Pegboard Column right beside the Doll Gondola (exact Photo 2 far-right white perforated column!)
  const hwColumnPeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.76), pegboardMat);
  hwColumnPeg.position.set(4.15, floorY + 1.3, -2.55);
  group.add(hwColumnPeg);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.19, 0.17),
        new THREE.MeshStandardMaterial({ color: blisterColors[(r * 2 + c) % blisterColors.length], roughness: 0.38 })
      );
      card.position.set(4.11, floorY + 0.72 + r * 0.25, -2.78 + c * 0.23);
      group.add(card);
    }
  }

  // =========================================================================
  // E. LEFT WING: BABY DIAPERS & CARE AISLE (EXACT PHOTO 2 — KIDZ, SMART CARE & LONG TWINKLE GONDOLA!)
  // =========================================================================
  // 1. Left Perimeter Wall Shelving packed with mint-green "Kidz" & cream/blue "Smart Care" diaper packs!
  const diaperWall = new THREE.Group();
  diaperWall.position.set(-9.18, floorY, -2.1);
  const dWallLen = 8.4;
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.22 + tier * 0.56;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, dWallLen), crispWhiteMat);
    shelf.position.y = sy;
    const bStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, dWallLen), royalBlueTrimMat);
    bStrip.position.set(0.315, sy - 0.005, 0);
    diaperWall.add(shelf, bStrip);

    for (let p = 0; p < 16; p++) {
      const pz = -dWallLen * 0.46 + p * 0.52;
      const mat = p < 8 ? diaperKidzMat : diaperSmartCareMat;
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.44), mat);
      pack.position.set(0.02, sy + 0.25, pz);
      diaperWall.add(pack);
    }
  }
  group.add(diaperWall);

  // 2. Long Center Double-Sided Diaper Gondola (exact Photo 2: Kidz/Smart Care endcap + full length deep-blue TWINKLE packs!)
  const diaperGondola = new THREE.Group();
  diaperGondola.position.set(-5.65, floorY, -1.9);
  const dgLen = 6.2;

  const dgSpine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.72, dgLen), crispWhiteMat);
  dgSpine.position.y = 0.86;
  diaperGondola.add(dgSpine);
  for (const uz of [-dgLen * 0.5, 0, dgLen * 0.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.78, 0.1), crispWhiteMat);
    post.position.set(0, 0.89, uz);
    diaperGondola.add(post);
  }

  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.16 + tier * 0.43;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, dgLen), crispWhiteMat);
    deck.position.y = sy;
    diaperGondola.add(deck);

    for (const side of [-1, 1]) {
      const blueStrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.062, dgLen), royalBlueTrimMat);
      blueStrip.position.set(side * 0.535, sy - 0.005, 0);
      diaperGondola.add(blueStrip);
      addWireGuardRail(diaperGondola, dgLen - 0.08, side * 0.525, sy + 0.02, 0, true);

      // Packed shoulder-to-shoulder: Deep royal-blue TWINKLE jumbo diaper packs on front 70% + Smart Care on rear 30% (exact Photo 2!)
      for (let d = 0; d < 12; d++) {
        const dz = dgLen * 0.44 - d * 0.5;
        const packMat = d < 8 ? diaperTwinkleMat : diaperSmartCareMat;
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.43), packMat);
        pack.position.set(side * 0.27, sy + 0.205, dz);
        diaperGondola.add(pack);
      }
    }
  }

  // Diaper Gondola Front Endcap (exact Photo 2 foreground: Kidz mint-green, Smart Care yellow, KeiAnn sky-blue packs!)
  const dgEndZ = dgLen * 0.5 + 0.26;
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.16 + tier * 0.43;
    const eDeck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.05, 0.5), crispWhiteMat);
    eDeck.position.set(0, sy, dgEndZ);
    const eBlue = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.062, 0.028), royalBlueTrimMat);
    eBlue.position.set(0, sy - 0.005, dgEndZ + 0.25);
    diaperGondola.add(eDeck, eBlue);
    addWireGuardRail(diaperGondola, 1.02, 0, sy + 0.02, dgEndZ + 0.24, false);

    const endMats = [diaperSmartCareMat, diaperSmartCareMat, diaperKidzMat];
    for (let k = 0; k < 3; k++) {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, tier === 3 ? 0.44 : 0.34, 0.36),
        endMats[(tier + k) % 3]
      );
      pack.position.set(-0.34 + k * 0.34, sy + (tier === 3 ? 0.24 : 0.19), dgEndZ + 0.02);
      diaperGondola.add(pack);
    }
  }
  group.add(diaperGondola);

  // Rear Diaper Wall (exact Photo 2 background: blue/red diaper packs spanning behind the diaper aisle!)
  const rearDiaperWall = new THREE.Group();
  rearDiaperWall.position.set(-5.2, floorY, -7.12);
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.22 + tier * 0.52;
    const rShelf = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.05, 0.55), crispWhiteMat);
    rShelf.position.y = sy;
    const rBlue = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.055, 0.025), royalBlueTrimMat);
    rBlue.position.set(0, sy - 0.005, 0.28);
    rearDiaperWall.add(rShelf, rBlue);
    for (let p = 0; p < 14; p++) {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.42, 0.38),
        p % 3 === 0 ? diaperSmartCareMat : diaperTwinkleMat
      );
      pack.position.set(-3.4 + p * 0.52, sy + 0.23, 0.02);
      rearDiaperWall.add(pack);
    }
  }
  group.add(rearDiaperWall);

  // =========================================================================
  // F. RIGHT WING: SLANTED STORYBOOKS AISLE, UNO / BOARD GAMES WALL & WHITE BABY STROLLER (EXACT PHOTO 5!)
  // =========================================================================
  // 1. Slanted Children's Storybook Gondola (exact Photo 5 left: angled shelves with colorful illustrated book covers facing up!)
  const bookGondola = new THREE.Group();
  bookGondola.position.set(6.35, floorY, -1.75);
  const bookLen = 4.6;

  const bSpine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.62, bookLen), crispWhiteMat);
  bSpine.position.y = 0.81;
  bookGondola.add(bSpine);
  for (const uz of [-bookLen * 0.5, 0, bookLen * 0.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.68, 0.1), crispWhiteMat);
    post.position.set(0, 0.84, uz);
    bookGondola.add(post);
  }

  for (let tier = 0; tier < 3; tier++) {
    const sy = 0.38 + tier * 0.44;
    for (const side of [-1, 1]) {
      // Slanted shelf tilted 32° outward so kids & parents see full colorful book covers!
      const slantedHolder = new THREE.Group();
      slantedHolder.position.set(side * 0.28, sy, 0);
      slantedHolder.rotation.z = side * -0.52;

      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, bookLen), crispWhiteMat);
      const blueLip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.065, bookLen), royalBlueTrimMat);
      blueLip.position.set(side * 0.24, 0.015, 0);
      slantedHolder.add(plank, blueLip);

      // Row of colorful illustrated children's storybooks displayed face-up on the slanted shelf!
      for (let bk = 0; bk < 12; bk++) {
        const bz = -bookLen * 0.45 + bk * 0.37;
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.3), storybookMat);
        book.position.set(0, 0.042, bz);
        slantedHolder.add(book);
      }
      bookGondola.add(slantedHolder);
    }
  }
  group.add(bookGondola);

  // 2. Right Perimeter Wall Shelving: UNO Card Games, Board Games (Business / Twister) & Puzzles (exact Photo 5 right!)
  const gamesWall = new THREE.Group();
  gamesWall.position.set(9.88, floorY, -1.95);
  const gWallLen = 8.4;

  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.24 + tier * 0.52;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, gWallLen), crispWhiteMat);
    shelf.position.y = sy;
    const bStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.058, gWallLen), royalBlueTrimMat);
    bStrip.position.set(-0.295, sy - 0.005, 0);
    gamesWall.add(shelf, bStrip);
    addWireGuardRail(gamesWall, gWallLen - 0.1, -0.285, sy + 0.02, 0, true);

    for (let g = 0; g < 16; g++) {
      const gz = -gWallLen * 0.46 + g * 0.51;
      const gBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, tier === 3 ? 0.42 : 0.34, 0.42),
        g % 3 === 0 ? storybookMat : boardGamesUnoMat
      );
      gBox.position.set(-0.04, sy + (tier === 3 ? 0.23 : 0.19), gz);
      gamesWall.add(gBox);
    }
  }
  group.add(gamesWall);

  // 3. Rear Wall Puzzles & Board Games Shelving behind the Stroller (exact Photo 5 background!)
  const rearGamesWall = new THREE.Group();
  rearGamesWall.position.set(6.4, floorY, -7.12);
  for (let tier = 0; tier < 4; tier++) {
    const sy = 0.24 + tier * 0.5;
    const rShelf = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.05, 0.52), crispWhiteMat);
    rShelf.position.y = sy;
    const rBlue = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.055, 0.025), royalBlueTrimMat);
    rBlue.position.set(0, sy - 0.005, 0.26);
    rearGamesWall.add(rShelf, rBlue);
    for (let p = 0; p < 11; p++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.36, 0.34),
        tier % 2 === 0 ? toyActionMat : boardGamesUnoMat
      );
      box.position.set(-2.75 + p * 0.54, sy + 0.2, 0.02);
      rearGamesWall.add(box);
    }
  }
  group.add(rearGamesWall);

  // 4. White Foldable Baby Stroller / Pram + White Baby High Chair parked at the end of the Book/UNO aisle (exact Photo 5!)
  const whiteStroller = createWhiteBabyStroller();
  whiteStroller.position.set(7.75, floorY, -5.55);
  whiteStroller.rotation.y = -2.25;
  group.add(whiteStroller);

  const highChairRear = createBabyHighChair();
  highChairRear.position.set(8.68, floorY, -5.75);
  highChairRear.rotation.y = -0.35;
  group.add(highChairRear);

  // Rear Center Brand Accent Sign high on the back wall between the Diaper & Games aisles
  const welcomeBackdrop = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.55, 0.14),
    new THREE.MeshStandardMaterial({
      map: textures.togumoguWelcomeWall,
      emissive: 0x0f766e,
      emissiveIntensity: 0.12,
      roughness: 0.4,
    })
  );
  welcomeBackdrop.position.set(0.6, floorY + 2.95, -7.28);
  group.add(welcomeBackdrop);

  // =========================================================================
  // 4B. GROUND FLOOR STAIRS + LIFT LOBBY (EXACT MATCH TO REAL PHOTO BESIDE EXTERIOR RECEPTION!)
  //     Located east of porchDesk/porchStaff (X = 4.05..9.35, Z = 2.55..6.0), facing WEST (-X)
  // =========================================================================
  const upperFloorY = 5.65;
  const liftCenterZ = 3.46;
  const liftDoorWallX = 5.02;
  const liftDoorW = 0.62;
  const liftDoorH = 2.18;

  const greyMarbleMat = new THREE.MeshStandardMaterial({
    map: textures.tmGreyMarbleWall,
    roughness: 0.24,
    metalness: 0.08,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d9df,
    roughness: 0.28,
    metalness: 0.78,
  });
  const darkShaftMat = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.85,
  });
  const darkMatFloor = new THREE.MeshStandardMaterial({
    color: 0x2a2f35,
    roughness: 0.96,
  });
  const whiteTileStepMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f1,
    roughness: 0.16,
    metalness: 0.06,
  });
  const stepGroutMat = new THREE.MeshStandardMaterial({
    color: 0xb6bec4,
    roughness: 0.75,
  });
  const lobbyWallCreamMat = new THREE.MeshStandardMaterial({
    color: 0xebe6db,
    roughness: 0.78,
  });
  const lobbyFloorTileMat = new THREE.MeshStandardMaterial({
    map: textures.tmShopMarbleFloor,
    roughness: 0.14,
    metalness: 0.08,
  });

  // Ground-floor alcove floor extending seamlessly from foyerFloor into Stairs & Lift Lobby
  const liftLobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.55, 3.65), lobbyFloorTileMat);
  liftLobbyFloor.rotation.x = -Math.PI / 2;
  liftLobbyFloor.position.set(6.55, floorY + 0.012, 4.3);
  liftLobbyFloor.receiveShadow = true;
  group.add(liftLobbyFloor);

  // Enclosing walls around the Ground Floor Lift + Stairs alcove
  // South wall behind UCB ATM (Z = 6.02)
  const alcoveSouthWall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.05, 0.18), lobbyWallCreamMat);
  alcoveSouthWall.position.set(6.75, floorY + 2.02, 5.96);
  // North partition separating shop gamesWall from the Lift shaft
  const alcoveNorthWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.05, 0.18), lobbyWallCreamMat);
  alcoveNorthWall.position.set(6.7, floorY + 2.02, 2.52);
  // Back East landing wall (X = 9.25)
  const alcoveBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.15, 3.6), lobbyWallCreamMat);
  alcoveBackWall.position.set(9.28, floorY + 2.06, 4.25);
  group.add(alcoveSouthWall, alcoveNorthWall, alcoveBackWall);

  // Ground-floor warm ceiling downlight inside the alcove so the real photo signs & steps gleam cleanly
  const alcoveLamp = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.06, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e7, emissiveIntensity: 1.55 })
  );
  alcoveLamp.position.set(6.1, floorY + 3.45, 4.75);
  group.add(alcoveLamp);

  // Soft interior fill light for Stairs + Lift Lobby
  const liftLobbyLight = new THREE.PointLight(0xfff6e5, 1.35, 10);
  liftLobbyLight.position.set(4.8, floorY + 3.05, 4.55);
  group.add(liftLobbyLight);

  // --- LEFT SIDE (SMALLER Z): GREY MARBLE LIFT FRONT, SIGNS & ANIMATED SLIDING DOORS ("G") ---
  const buildLiftPortal = (
    baseY: number,
    displayTex: THREE.CanvasTexture
  ): { leftDoor: THREE.Mesh; rightDoor: THREE.Mesh } => {
    const portalGrp = new THREE.Group();
    // Side pillar jamb left (north of door opening: Z = 2.56..2.84)
    const jambN = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.25, 0.34), greyMarbleMat);
    jambN.position.set(liftDoorWallX, baseY + 1.62, 2.71);
    // Side pillar jamb right (south of door opening: Z = 4.08..4.52) — holds Bangla rules, LED & Priority signs!
    const jambS = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.25, 0.56), greyMarbleMat);
    jambS.position.set(liftDoorWallX, baseY + 1.62, 4.36);
    // Lintel above doors (Y = baseY + 2.18 .. baseY + 3.25)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.07, 1.98), greyMarbleMat);
    lintel.position.set(liftDoorWallX, baseY + 2.715, 3.55);
    portalGrp.add(jambN, jambS, lintel);

    // Side marble return wall protruding slightly forward on the left (matches photo depth framing!)
    const leftReturn = new THREE.Mesh(new THREE.BoxGeometry(0.68, 3.25, 0.24), greyMarbleMat);
    leftReturn.position.set(liftDoorWallX - 0.36, baseY + 1.62, 2.62);
    portalGrp.add(leftReturn);

    // Brushed stainless steel doorframe trim
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.28), brushedSteelMat);
    trimTop.position.set(liftDoorWallX, baseY + liftDoorH + 0.04, liftCenterZ);
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(0.32, liftDoorH, 0.06), brushedSteelMat);
    trimN.position.set(liftDoorWallX, baseY + liftDoorH * 0.5, liftCenterZ - 0.63);
    const trimS = new THREE.Mesh(new THREE.BoxGeometry(0.32, liftDoorH, 0.06), brushedSteelMat);
    trimS.position.set(liftDoorWallX, baseY + liftDoorH * 0.5, liftCenterZ + 0.63);
    portalGrp.add(trimTop, trimN, trimS);

    // Animated brushed stainless-steel sliding lift doors (slide along ±Z)
    const dLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, liftDoorH - 0.02, liftDoorW), brushedSteelMat);
    dLeft.position.set(liftDoorWallX, baseY + liftDoorH * 0.5, liftCenterZ - liftDoorW * 0.5);
    const dRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, liftDoorH - 0.02, liftDoorW), brushedSteelMat);
    dRight.position.set(liftDoorWallX, baseY + liftDoorH * 0.5, liftCenterZ + liftDoorW * 0.5);
    portalGrp.add(dLeft, dRight);

    // Dark recessed doormat on the lobby floor directly outside the lift doors
    const mat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.026, 1.18), darkMatFloor);
    mat.position.set(liftDoorWallX - 0.44, baseY + 0.015, liftCenterZ);
    portalGrp.add(mat);

    // Upper Yellow Bangla Lift Safety Rules Sign (facing -X!)
    const safetySign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.52),
      new THREE.MeshStandardMaterial({ map: textures.tmLiftSafetySign, roughness: 0.42 })
    );
    safetySign.rotation.y = -Math.PI / 2;
    safetySign.position.set(liftDoorWallX - 0.146, baseY + 1.98, 4.37);
    portalGrp.add(safetySign);

    // Dark vertical LED Floor Indicator ("G" or "2") + call button panel
    const dispBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.46, 0.14),
      darkShaftMat
    );
    dispBezel.position.set(liftDoorWallX - 0.14, baseY + 1.38, 4.18);
    const dispFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.2),
      new THREE.MeshStandardMaterial({
        map: displayTex,
        emissive: 0x38bdf8,
        emissiveMap: displayTex,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
    dispFace.rotation.y = -Math.PI / 2;
    dispFace.position.set(liftDoorWallX - 0.165, baseY + 1.48, 4.18);
    const callBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, emissive: 0xfef08a, emissiveIntensity: 0.35 })
    );
    callBtn.rotation.z = Math.PI / 2;
    callBtn.position.set(liftDoorWallX - 0.165, baseY + 1.24, 4.18);
    portalGrp.add(dispBezel, dispFace, callBtn);

    // Lower Purple "Please Allow Priority Access" Sign (facing -X!)
    const prioSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.24),
      new THREE.MeshStandardMaterial({ map: textures.tmLiftPrioritySign, roughness: 0.4 })
    );
    prioSign.rotation.y = -Math.PI / 2;
    prioSign.position.set(liftDoorWallX - 0.146, baseY + 1.29, 4.44);
    portalGrp.add(prioSign);

    group.add(portalGrp);
    return { leftDoor: dLeft, rightDoor: dRight };
  };

  const liftPortalG = buildLiftPortal(floorY, textures.tmLiftDisplayG);
  const liftPortal2 = buildLiftPortal(upperFloorY, textures.tmLiftDisplay2);

  // Continuous vertical elevator shaft backing behind the doors (G through Floor 2!)
  const shaftTotalH = upperFloorY + 3.55 - floorY;
  const shaftMidY = floorY + shaftTotalH * 0.5;
  const shaftBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, shaftTotalH, 1.56), darkShaftMat);
  shaftBack.position.set(6.58, shaftMidY, liftCenterZ);
  const shaftSideN = new THREE.Mesh(new THREE.BoxGeometry(1.62, shaftTotalH, 0.14), darkShaftMat);
  shaftSideN.position.set(5.8, shaftMidY, 2.74);
  const shaftSideS = new THREE.Mesh(new THREE.BoxGeometry(1.62, shaftTotalH, 0.14), darkShaftMat);
  shaftSideS.position.set(5.8, shaftMidY, 4.18);
  group.add(shaftBack, shaftSideN, shaftSideS);

  // --- TRAVELING ELEVATOR CABIN (Slides smoothly between floorY=1.08 and upperFloorY=5.65!) ---
  const liftCabin = new THREE.Group();
  liftCabin.position.set(5.78, floorY, liftCenterZ);
  const cabSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    metalness: 0.55,
  });
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 1.28), darkMatFloor);
  cabFloor.position.y = 0.04;
  const cabCeil = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 1.28), cabSteelMat);
  cabCeil.position.y = 2.2;
  const cabLight = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfffbeb, emissiveIntensity: 1.65 })
  );
  cabLight.rotation.x = Math.PI / 2;
  cabLight.position.y = 2.13;
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.22, 1.28), cabSteelMat);
  cabBack.position.set(0.66, 1.12, 0);
  // Mirror panel on back wall of elevator
  const cabMirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.06, metalness: 0.9 })
  );
  cabMirror.rotation.y = -Math.PI / 2;
  cabMirror.position.set(0.61, 1.28, 0);
  const cabRail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 10), brushedSteelMat);
  cabRail.rotation.x = Math.PI / 2;
  cabRail.position.set(0.54, 0.92, 0);
  const cabSideN = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.22, 0.08), cabSteelMat);
  cabSideN.position.set(0, 1.12, -0.62);
  const cabSideS = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.22, 0.08), cabSteelMat);
  cabSideS.position.set(0, 1.12, 0.62);
  liftCabin.add(cabFloor, cabCeil, cabLight, cabBack, cabMirror, cabRail, cabSideN, cabSideS);
  group.add(liftCabin);

  // --- RIGHT SIDE (LARGER Z): 7 GLOSSY WHITE TILED STAIR RISERS + STAINLESS RAILING ---
  const stairsGrp = new THREE.Group();
  const numSteps = 7;
  const stepRise = 0.2;
  const stepRun = 0.3;
  const stairWidth = 1.62;
  const stairStartX = 5.45;
  const stairCenterZ = 5.05;

  for (let i = 0; i < numSteps; i++) {
    const stepTopY = floorY + (i + 1) * stepRise;
    const h = (i + 1) * stepRise;
    const stepMesh = new THREE.Mesh(
      new THREE.BoxGeometry(stepRun, h, stairWidth),
      whiteTileStepMat
    );
    stepMesh.position.set(stairStartX + i * stepRun + stepRun * 0.5, floorY + h * 0.5, stairCenterZ);
    stepMesh.receiveShadow = true;
    stairsGrp.add(stepMesh);

    // Subtle crisp dark grout nosing edge on each step (matches real photo!)
    const nosing = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.018, stairWidth + 0.01),
      stepGroutMat
    );
    nosing.position.set(stairStartX + i * stepRun + 0.01, stepTopY - 0.01, stairCenterZ);
    stairsGrp.add(nosing);
  }

  // Upper stair landing platform leading up behind the Explore Upper Floor poster
  const landingY = floorY + numSteps * stepRise;
  const landingSlab = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, numSteps * stepRise, stairWidth + 0.04),
    whiteTileStepMat
  );
  landingSlab.position.set(stairStartX + numSteps * stepRun + 0.875, floorY + numSteps * stepRise * 0.5, stairCenterZ);
  stairsGrp.add(landingSlab);

  // Inner dividing cheek wall between elevator shaft (Z ~ 4.22) and stairs (Z ~ 4.28)
  const cheekWall = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 3.6, 0.14),
    lobbyWallCreamMat
  );
  cheekWall.position.set(7.35, floorY + 1.8, 4.21);
  stairsGrp.add(cheekWall);

  // Tubular Brushed Stainless-Steel Handrail & Iconic Ball Finial Post on Right Edge (Z = 5.74)
  const railZ = 5.74;
  const postBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 12), brushedSteelMat);
  postBottom.position.set(stairStartX + 0.06, floorY + 0.525, railZ);
  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), brushedSteelMat);
  finialBall.position.set(stairStartX + 0.06, floorY + 1.08, railZ);
  const postTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.02, 12), brushedSteelMat);
  postTop.position.set(stairStartX + numSteps * stepRun, landingY + 0.51, railZ);
  stairsGrp.add(postBottom, finialBall, postTop);

  // Sloped top rail bar & 2 mid guard rails
  const slopeLen = Math.hypot(numSteps * stepRun, numSteps * stepRise);
  const slopeAngle = Math.atan2(numSteps * stepRise, numSteps * stepRun);
  for (const rOff of [0.98, 0.66, 0.36]) {
    const railBar = new THREE.Mesh(
      new THREE.CylinderGeometry(rOff === 0.98 ? 0.028 : 0.015, rOff === 0.98 ? 0.028 : 0.015, slopeLen, 10),
      brushedSteelMat
    );
    railBar.rotation.z = Math.PI / 2 - slopeAngle;
    railBar.position.set(
      stairStartX + (numSteps * stepRun) * 0.5,
      floorY + (numSteps * stepRise) * 0.5 + rOff,
      railZ
    );
    stairsGrp.add(railBar);
  }

  // Back landing wall mounted ToguMogu "Explore Upper Floor" Tiger Poster! (EXACT REAL PHOTO SIGNATURE!)
  const explorePoster = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.72),
    new THREE.MeshStandardMaterial({ map: textures.tmExploreUpperPoster, roughness: 0.44 })
  );
  explorePoster.rotation.y = -Math.PI / 2;
  explorePoster.position.set(9.14, landingY + 1.25, 5.05);
  stairsGrp.add(explorePoster);

  // Foreground right cream panel with bold purple arch & coral-red 6-point flower star (EXACT REAL PHOTO!)
  const purpleStarPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.55, 0.68),
    [
      lobbyWallCreamMat,
      new THREE.MeshStandardMaterial({ map: textures.tmPurpleStarPanel, roughness: 0.4 }),
      lobbyWallCreamMat,
      lobbyWallCreamMat,
      lobbyWallCreamMat,
      lobbyWallCreamMat,
    ]
  );
  purpleStarPanel.position.set(4.12, floorY + 1.28, 5.64);
  stairsGrp.add(purpleStarPanel);

  group.add(stairsGrp);

  // =========================================================================
  // 4C. HOLLOWED 2ND FLOOR: TOGUMOGU UPPER FLOOR SHOWROOM (Y = 5.65..9.15)
  //     Features all 7 Poster Categories: Books, Learning, Stationery, School, Clothes, Beauty, Mom!
  // =========================================================================
  const fl2Grp = new THREE.Group();
  const fl2CeilingY = 9.18;

  // Glossy marble showroom floor on Floor 2
  const fl2Floor = new THREE.Mesh(new THREE.PlaneGeometry(20.0, 13.4), lobbyFloorTileMat);
  fl2Floor.rotation.x = -Math.PI / 2;
  fl2Floor.position.set(0.4, upperFloorY, -0.95);
  fl2Floor.receiveShadow = true;
  fl2Grp.add(fl2Floor);

  // Clean bright white ceiling slab + recessed linear LEDs
  const fl2Ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(20.0, 13.4),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, side: THREE.DoubleSide })
  );
  fl2Ceil.rotation.x = Math.PI / 2;
  fl2Ceil.position.set(0.4, fl2CeilingY, -0.95);
  fl2Grp.add(fl2Ceil);

  // Interior crisp cream wall liners inside Floor 2
  const fl2InnerBack = new THREE.Mesh(new THREE.PlaneGeometry(19.9, 3.65), lobbyWallCreamMat);
  fl2InnerBack.position.set(0.4, upperFloorY + 1.82, -7.62);
  const fl2InnerLeft = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 3.65), lobbyWallCreamMat);
  fl2InnerLeft.rotation.y = Math.PI / 2;
  fl2InnerLeft.position.set(-9.52, upperFloorY + 1.82, -0.95);
  const fl2InnerRight = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 3.65), lobbyWallCreamMat);
  fl2InnerRight.rotation.y = -Math.PI / 2;
  fl2InnerRight.position.set(10.32, upperFloorY + 1.82, -0.95);
  fl2Grp.add(fl2InnerBack, fl2InnerLeft, fl2InnerRight);

  // Warm interior showroom lighting on Floor 2
  for (const [lx, lz] of [
    [-4.8, -1.8],
    [0.5, -1.2],
    [5.8, -1.6],
    [3.8, 3.6],
  ]) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.16), linearLedMat);
    led.position.set(lx, fl2CeilingY - 0.12, lz);
    fl2Grp.add(led);
  }
  const fl2LightMain = new THREE.PointLight(0xfff9f0, 1.8, 22);
  fl2LightMain.position.set(0.4, fl2CeilingY - 0.55, -0.8);
  const fl2LightLift = new THREE.PointLight(0xf3e8ff, 1.2, 12);
  fl2LightLift.position.set(4.1, fl2CeilingY - 0.65, 3.6);
  fl2Grp.add(fl2LightMain, fl2LightLift);

  // Bright "ToguMogu Upper Floor" feature banner mounted high on the center back wall
  const fl2Banner = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.55, 0.14),
    new THREE.MeshStandardMaterial({
      map: textures.tmUpperFloorBanner,
      emissive: 0x7c3aed,
      emissiveMap: textures.tmUpperFloorBanner,
      emissiveIntensity: 0.18,
      roughness: 0.36,
    })
  );
  fl2Banner.position.set(-0.2, upperFloorY + 2.45, -7.5);
  fl2Grp.add(fl2Banner);

  // Friendly Upper Floor balloon trios
  for (const [bx, bz] of [
    [-3.2, 0.4],
    [2.4, 1.2],
    [5.6, -2.4],
  ]) {
    const bal = new THREE.Group();
    bal.position.set(bx, upperFloorY + 2.55, bz);
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bOrangeMat);
    b1.position.set(-0.14, 0.12, 0);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bLavenderMat);
    b2.position.set(0.14, 0.16, 0.04);
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), bWhiteMat);
    b3.position.set(0.0, 0.0, 0.12);
    bal.add(b1, b2, b3);
    fl2Grp.add(bal);
  }

  // Category 1 & 2: BOOKS & LEARNING (Left-Front Zone: slanted colorful racks + learning blocks!)
  const booksRack2 = new THREE.Group();
  booksRack2.position.set(-5.2, upperFloorY, -1.8);
  const b2Base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.9), crispWhiteMat);
  b2Base.position.y = 0.09;
  const b2Back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.55, 0.1), crispWhiteMat);
  b2Back.position.y = 0.85;
  booksRack2.add(b2Base, b2Back);
  for (let tier = 0; tier < 3; tier++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.05, 0.38), crispWhiteMat);
    shelf.position.set(0, 0.42 + tier * 0.42, 0.24);
    shelf.rotation.x = 0.28;
    booksRack2.add(shelf);
    for (let k = 0; k < 8; k++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.32, 0.06),
        k % 2 === 0 ? storybookMat : boardGamesUnoMat
      );
      book.position.set(-1.62 + k * 0.46, 0.56 + tier * 0.42, 0.28);
      book.rotation.x = -0.2;
      booksRack2.add(book);
    }
  }
  fl2Grp.add(booksRack2);

  // Category 3 & 4: STATIONERY & SCHOOL (Left-Back Wall: colorful backpacks & notebook stacks!)
  const bagColors = [0xf43f5e, 0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6];
  const schoolShelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.72), oakWoodMat);
  schoolShelf.position.set(-5.2, upperFloorY + 0.88, -6.95);
  fl2Grp.add(schoolShelf);
  for (let s = 0; s < 5; s++) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.68, 0.34),
      new THREE.MeshStandardMaterial({ color: bagColors[s], roughness: 0.55 })
    );
    bag.position.set(-7.2 + s * 1.0, upperFloorY + 1.28, -6.9);
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.26, 0.08),
      crispWhiteMat
    );
    pocket.position.set(-7.2 + s * 1.0, upperFloorY + 1.15, -6.7);
    fl2Grp.add(bag, pocket);
  }

  // Category 5: CLOTHES & BABYWEAR (Center Minimalist Garment Rack with hanging pastel kids outfits!)
  const clothRack = new THREE.Group();
  clothRack.position.set(-0.2, upperFloorY, -2.5);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 0.65), oakWoodMat);
  rackBase.position.y = 0.04;
  const rackL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8), darkMetalMat);
  rackL.position.set(-1.42, 0.78, 0);
  const rackR = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8), darkMetalMat);
  rackR.position.set(1.42, 0.78, 0);
  const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.9, 8), brushedSteelMat);
  rackBar.rotation.z = Math.PI / 2;
  rackBar.position.y = 1.52;
  clothRack.add(rackBase, rackL, rackR, rackBar);

  const dressColors = [0xfbcfe8, 0xbae6fd, 0xfde68a, 0xddd6fe, 0xbbf7d0, 0xfed7aa, 0xfecdd3];
  for (let c = 0; c < 7; c++) {
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.56, 0.14),
      new THREE.MeshStandardMaterial({ color: dressColors[c], roughness: 0.7 })
    );
    shirt.position.set(-1.14 + c * 0.38, 1.14, 0);
    clothRack.add(shirt);
  }
  fl2Grp.add(clothRack);

  // Category 6 & 7: BEAUTY & MOM CARE (Right-Back pastel boutique display + glowing mirror!)
  const momBeautyWall = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 2.2, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.45 })
  );
  momBeautyWall.position.set(5.4, upperFloorY + 1.1, -6.95);
  const vanityMirror = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.08, metalness: 0.92 })
  );
  vanityMirror.position.set(5.4, upperFloorY + 1.48, -6.66);
  fl2Grp.add(momBeautyWall, vanityMirror);

  const bottleColors = [0xf472b6, 0xc084fc, 0x38bdf8, 0xfb923c, 0x34d399];
  for (let b = 0; b < 5; b++) {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: bottleColors[b], roughness: 0.3 })
    );
    bottle.position.set(3.9 + b * 0.74, upperFloorY + 0.98, -6.4);
    fl2Grp.add(bottle);
  }

  // Friendly Upper Floor Staff Member standing beside a sleek welcome podium near the Lift Exit!
  const fl2Desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.96, 0.55), oakWoodMat);
  fl2Desk.position.set(2.45, upperFloorY + 0.48, 0.65);
  const fl2Staff = createShopStaffModel();
  fl2Staff.position.set(2.45, upperFloorY, -0.02);
  fl2Staff.rotation.y = 0.2;
  fl2Grp.add(fl2Desk, fl2Staff);

  // Subtle decorative stair guard wall on Floor 2 beside the lift lobby
  const fl2LiftGuard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 1.55), lobbyWallCreamMat);
  fl2LiftGuard.position.set(5.2, upperFloorY + 0.52, 5.1);
  fl2Grp.add(fl2LiftGuard);

  group.add(fl2Grp);

  // =========================================================================
  // 5. FLOATING 3D DESTINATION MAP PIN BEACON OVER THE 7-STORY ROOF
  // =========================================================================
  const destinationPin = new THREE.Group();
  destinationPin.position.set(1.2, 33.4, 4.2);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.48,
    roughness: 0.25,
    metalness: 0.3,
  });
  const pinHead = new THREE.Mesh(new THREE.SphereGeometry(1.55, 16, 16), pinMat);
  pinHead.position.y = 1.65;
  const pinTip = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.55, 16), pinMat);
  pinTip.rotation.x = Math.PI;
  pinTip.position.y = -0.18;
  const pinCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.55 })
  );
  pinCore.position.set(0, 1.65, 1.15);
  destinationPin.add(pinHead, pinTip, pinCore);
  group.add(destinationPin);

  // Door open controller (0 = closed, 1 = frameless glass doors slid cleanly wide open!)
  const setDoorOpenAmount = (open01: number) => {
    const clamped = THREE.MathUtils.clamp(open01, 0, 1);
    const slideDist = clamped * 1.08;
    leftDoor.position.x = doorCenterX - 0.6 - slideDist;
    rightDoor.position.x = doorCenterX + 0.6 + slideDist;
  };

  // Lift sliding steel door controller per floor (slides cleanly along ±Z!)
  const setLiftDoorOpenAmount = (floor: 'G' | '2', open01: number) => {
    const clamped = THREE.MathUtils.clamp(open01, 0, 1);
    const slideDist = clamped * 0.54;
    const portal = floor === 'G' ? liftPortalG : liftPortal2;
    portal.leftDoor.position.z = liftCenterZ - liftDoorW * 0.5 - slideDist;
    portal.rightDoor.position.z = liftCenterZ + liftDoorW * 0.5 + slideDist;
  };

  // Traveling elevator cabin height controller
  const setLiftCabinY = (localY: number) => {
    liftCabin.position.y = THREE.MathUtils.clamp(localY, floorY, upperFloorY);
  };

  // Helper to transform local anchor positions/lookTargets into world coordinates
  const getWorldAnchors = () => {
    group.updateMatrixWorld(true);
    const toWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(lx, ly, lz).applyMatrix4(group.matrixWorld);

    return {
      // Hero full-height architectural showcase framing ALL 7 stories, balloon arch, UCB ATM & map-pin pylon!
      exteriorWide: {
        pos: toWorld(-4.2, 9.2, 34.5),
        look: toWorld(1.2, 13.4, 3.0),
      },
      exteriorSweepRight: {
        pos: toWorld(8.6, 7.6, 31.0),
        look: toWorld(0.6, 12.2, 3.5),
      },
      // Close street-level shot framing the parked Rickshaw/Leguna/Car as the passenger steps down toward the Hub!
      disembarkCam: {
        pos: toWorld(-6.8, 2.85, 19.2),
        look: toWorld(0.6, 1.85, 9.6),
      },
      // Over-the-shoulder follow shot as the passenger walks up the granite & veined marble steps!
      walkUpFollowCam: {
        pos: toWorld(doorCenterX - 1.35, 2.55, 12.2),
        look: toWorld(doorCenterX, 2.25, 3.8),
      },
      // EXACT ENTRANCE PHOTO 2 ANGLE: Looking up the veined marble steps past brown doormat, Pathshala standee, oak desk & "Drop Your CV" box!
      doorThreshold: {
        pos: toWorld(doorCenterX, 2.25, 10.6),
        look: toWorld(doorCenterX, 2.65, 2.6),
      },
      walkPath: {
        curb: toWorld(doorCenterX, 0.28, 11.15),
        midLanding: toWorld(doorCenterX, 0.65, 8.65),
        porch: toWorld(doorCenterX, 1.12, 5.35),
        insideDoor: toWorld(doorCenterX, 1.12, 2.35),
        shopCenter: toWorld(0.28, 1.12, -0.55),
      },
      liftWaitingG: {
        pos: toWorld(4.32, floorY + 0.04, 3.46),
        look: toWorld(5.8, floorY + 0.4, 3.46),
      },
      liftCabinG: {
        pos: toWorld(5.68, floorY + 0.08, 3.46),
        look: toWorld(4.2, floorY + 0.45, 3.46),
      },
      liftCabin2: {
        pos: toWorld(5.68, upperFloorY + 0.08, 3.46),
        look: toWorld(4.2, upperFloorY + 0.45, 3.46),
      },
      liftExit2: {
        pos: toWorld(3.55, upperFloorY + 0.04, 2.2),
        look: toWorld(-0.4, upperFloorY + 0.4, -2.0),
      },
      staffHeadWorld: toWorld(2.35, floorY + 1.98, 1.32),
      // Exact visible standing spots for the commuter inside ToguMogu Hub (chatting with Staff at POS, shopping & using Lift!)
      commuterSpots: {
        lobby: {
          pos: toWorld(1.05, 1.12, 2.35),
          look: toWorld(2.35, 1.48, 1.32),
        },
        shop: {
          pos: toWorld(0.45, 1.12, -0.65),
          look: toWorld(-0.45, 1.35, -1.05),
        },
        playzone: {
          pos: toWorld(-6.05, 1.12, -0.55),
          look: toWorld(-8.35, 1.45, -0.85),
        },
        lounge: {
          pos: toWorld(7.35, 1.12, -1.55),
          look: toWorld(5.85, 1.45, -1.75),
        },
        lift_stairs: {
          // Standing cleanly in the Stairs & Lift Lobby facing the grey marble elevator & Explore Upper Floor stairs!
          pos: toWorld(4.25, floorY + 0.04, 4.18),
          look: toWorld(6.8, floorY + 0.45, 4.35),
        },
        upper_floor: {
          // Standing inside the bright 2nd Floor Showroom near Clothes, Books & Staff!
          pos: toWorld(1.35, upperFloorY + 0.04, 0.85),
          look: toWorld(-1.2, upperFloorY + 0.4, -2.4),
        },
      },
      zones: {
        lobby: {
          pos: toWorld(-0.65, 2.45, 3.35),
          look: toWorld(1.85, 1.85, 1.45),
        },
        shop: {
          pos: toWorld(1.85, 2.52, 2.35),
          look: toWorld(0.25, 1.88, -1.55),
        },
        playzone: {
          pos: toWorld(-7.25, 2.58, 2.75),
          look: toWorld(-5.65, 1.92, -2.0),
        },
        lounge: {
          pos: toWorld(8.35, 2.55, 1.55),
          look: toWorld(7.35, 1.92, -3.2),
        },
        lift_stairs: {
          // Exact Real Photo framing: Grey marble lift + signs LEFT, 7 white tiled steps + railing RIGHT, Tiger Poster BACK, Purple/Star panel FG RIGHT!
          pos: toWorld(2.15, floorY + 1.52, 4.78),
          look: toWorld(6.85, floorY + 1.38, 4.48),
        },
        upper_floor: {
          // Bright sweeping shot framing Books/Learning, Clothes rack, School/Beauty shelves, Staff & Floor 2 Banner!
          pos: toWorld(4.15, upperFloorY + 1.92, 3.65),
          look: toWorld(-1.05, upperFloorY + 1.12, -2.5),
        },
      },
    };
  };

  return {
    group,
    leftDoor,
    rightDoor,
    destinationPin,
    setDoorOpenAmount,
    setLiftDoorOpenAmount,
    setLiftCabinY,
    getWorldAnchors,
  };
}
