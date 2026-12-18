import * as THREE from 'three';
import { VehicleType } from '../data/routeData';

/**
 * Helper to create a spoked or alloy wheel with tire + rim (bottom-centered when placed at radius y)
 */
function createWheel(radius: number, width: number, rimColor = 0xd1d5db): THREE.Group {
  const group = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.25,
    metalness: 0.78,
  });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  group.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12),
    rimMat
  );
  rim.rotation.z = Math.PI / 2;
  group.add(rim);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 })
  );
  hub.rotation.z = Math.PI / 2;
  group.add(hub);

  return group;
}

/**
 * Iconic Bangladeshi Rickshaw (12+ composite parts) with patterned hood, art backrest,
 * puller silhouette, spoked wheels, and brass headlight. Faces -Z (forward).
 */
export function createRickshawModel(hoodColor = 0x1d4ed8, accentColor = 0xfacc15): THREE.Group {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.45,
    metalness: 0.2,
  });
  const hoodMat = new THREE.MeshStandardMaterial({
    color: hoodColor,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.5,
    metalness: 0.25,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.82,
    metalness: 0.02,
  });

  // 3 slim Dhaka rickshaw wheels
  const rearL = createWheel(0.46, 0.09, 0xe2e8f0);
  rearL.position.set(-0.62, 0.46, 0.55);
  const rearR = createWheel(0.46, 0.09, 0xe2e8f0);
  rearR.position.set(0.62, 0.46, 0.55);
  const frontW = createWheel(0.42, 0.09, 0xe2e8f0);
  frontW.position.set(0, 0.42, -1.25);
  wheels.push(rearL, rearR, frontW);
  root.add(rearL, rearR, frontW);

  // Rear axle + footboard deck
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.32, 8), frameMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 0.46, 0.55);
  root.add(axle);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 1.2), bodyMat);
  deck.position.set(0, 0.62, 0.35);
  deck.castShadow = true;
  root.add(deck);

  // Yellow decorative side & rear panels (Dhaka rickshaw art trim)
  const rearArt = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.48, 0.08), accentMat);
  rearArt.position.set(0, 0.86, 0.96);
  rearArt.castShadow = true;
  root.add(rearArt);

  const artCenter = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.3, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 })
  );
  artCenter.position.set(0, 0.86, 0.97);
  root.add(artCenter);

  // Passenger seat + backrest
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.52), cushionMat);
  seat.position.set(0, 0.84, 0.62);
  root.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.14), cushionMat);
  backrest.position.set(0, 1.18, 0.88);
  backrest.rotation.x = -0.14;
  root.add(backrest);

  // Curved iconic Dhaka folding canopy hood
  const hoodGeo = new THREE.CylinderGeometry(
    0.66,
    0.66,
    1.12,
    14,
    1,
    true,
    -Math.PI * 0.15,
    Math.PI * 0.95
  );
  const hood = new THREE.Mesh(hoodGeo, hoodMat);
  hood.rotation.z = Math.PI / 2;
  hood.position.set(0, 1.38, 0.54);
  hood.castShadow = true;
  root.add(hood);

  // Decorative yellow hood visor arch
  const visor = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.04, 8, 18, Math.PI),
    accentMat
  );
  visor.position.set(0, 1.38, -0.02);
  root.add(visor);

  // Front bicycle spine, fork, & handlebars
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), frameMat);
  spine.rotation.x = Math.PI / 2;
  spine.position.set(0, 0.72, -0.58);
  root.add(spine);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), frameMat);
  fork.position.set(0, 0.84, -1.18);
  fork.rotation.x = 0.18;
  root.add(fork);

  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), frameMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 1.24, -1.08);
  root.add(handleBar);

  // Rickshaw puller figure (realistic stylized silhouette)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x9a6547, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.85 });
  const lungiMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.24), shirtMat);
  torso.position.set(0, 1.28, -0.64);
  torso.rotation.x = 0.22;
  torso.castShadow = true;
  root.add(torso);

  const hip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.26), lungiMat);
  hip.position.set(0, 0.96, -0.56);
  root.add(hip);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), skinMat);
  head.position.set(0, 1.66, -0.72);
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.position.set(0, 1.68, -0.71);
  root.add(hair);

  // Brass headlight
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    })
  );
  headlight.position.set(0, 1.12, -1.24);
  root.add(headlight);

  // Seated passenger silhouette inside Rickshaw (toggled visible once commuter boards!)
  const seatedPassenger = new THREE.Group();
  const passShirtMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78 });
  const passPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const passTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.24), passShirtMat);
  passTorso.position.set(0, 1.18, 0.62);
  passTorso.castShadow = true;
  seatedPassenger.add(passTorso);
  const passThighs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), passPantsMat);
  passThighs.position.set(0, 0.94, 0.46);
  seatedPassenger.add(passThighs);
  const passLegs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.16), passPantsMat);
  passLegs.position.set(0, 0.76, 0.3);
  seatedPassenger.add(passLegs);
  const passHead = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), skinMat);
  passHead.position.set(0, 1.56, 0.62);
  passHead.castShadow = true;
  seatedPassenger.add(passHead);
  const passHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  passHair.position.set(0, 1.58, 0.62);
  seatedPassenger.add(passHair);
  seatedPassenger.visible = true;
  root.add(seatedPassenger);

  root.userData.wheels = wheels;
  root.userData.seatedPassenger = seatedPassenger;
  return root;
}

/**
 * Iconic Dhaka Green CNG Auto-Rickshaw (3-wheeler) matching the reference image. Faces -Z.
 */
export function createCNGModel(): THREE.Group {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const cngGreen = new THREE.MeshStandardMaterial({
    color: 0x0d7a3e,
    roughness: 0.38,
    metalness: 0.28,
  });
  const roofDark = new THREE.MeshStandardMaterial({
    color: 0x164e31,
    roughness: 0.82,
    metalness: 0.05,
  });
  const trimBlack = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.72,
    metalness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.85,
  });
  const yellowAccent = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.45,
    metalness: 0.2,
  });

  // 3 compact wheels
  const rearL = createWheel(0.32, 0.16, 0x94a3b8);
  rearL.position.set(-0.68, 0.32, 0.74);
  const rearR = createWheel(0.32, 0.16, 0x94a3b8);
  rearR.position.set(0.68, 0.32, 0.74);
  const frontW = createWheel(0.32, 0.16, 0x94a3b8);
  frontW.position.set(0, 0.32, -1.02);
  wheels.push(rearL, rearR, frontW);
  root.add(rearL, rearR, frontW);

  // Lower body shell
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.66, 2.25), cngGreen);
  lowerHull.position.set(0, 0.66, 0.04);
  lowerHull.castShadow = true;
  root.add(lowerHull);

  // Tapered nose shield
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.58, 0.46), cngGreen);
  nose.position.set(0, 0.66, -1.16);
  nose.castShadow = true;
  root.add(nose);

  // Yellow Dhaka CNG stripe & bumper
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.11, 2.28), yellowAccent);
  stripe.position.set(0, 0.72, 0.04);
  root.add(stripe);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.16), trimBlack);
  bumper.position.set(0, 0.36, -1.4);
  root.add(bumper);

  // Front windshield frame + glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.54, 0.08), glassMat);
  windshield.position.set(0, 1.24, -1.04);
  windshield.rotation.x = -0.24;
  root.add(windshield);

  // Rear enclosed cabin back
  const rearCabin = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.42), cngGreen);
  rearCabin.position.set(0, 1.38, 0.96);
  rearCabin.castShadow = true;
  root.add(rearCabin);

  // Rounded dark green canvas canopy top
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 2.18), roofDark);
  canopy.position.set(0, 1.78, 0.05);
  canopy.castShadow = true;
  root.add(canopy);

  // Protective side cage pillars
  for (const sx of [-0.66, 0.66]) {
    for (const sz of [-0.88, 0.08]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), trimBlack);
      post.position.set(sx, 1.38, sz);
      root.add(post);
    }
  }

  // Headlight + Rear red taillights
  const headlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.9 })
  );
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.68, -1.41);
  root.add(headlight);

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.75,
  });
  for (const sx of [-0.52, 0.52]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), tailMat);
    tail.position.set(sx, 0.68, 1.18);
    root.add(tail);
  }

  root.userData.wheels = wheels;
  return root;
}

/**
 * Private Car / Ride-Share Sedan (White Toyota Axio style popular in Dhaka). Faces -Z.
 */
export function createCarModel(bodyColor = 0xf1f5f9): THREE.Group {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.22,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.35,
  });

  // 4 alloy wheels
  const wheelPositions: [number, number, number][] = [
    [-0.86, 0.36, -1.26],
    [0.86, 0.36, -1.26],
    [-0.86, 0.36, 1.24],
    [0.86, 0.36, 1.24],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = createWheel(0.36, 0.22, 0xe2e8f0);
    w.position.set(wx, wy, wz);
    wheels.push(w);
    root.add(w);
  }

  // Main sedan lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 4.15), paintMat);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;
  root.add(chassis);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.08), paintMat);
  cabin.position.set(0, 1.16, 0.14);
  cabin.castShadow = true;
  root.add(cabin);

  // Tinted side windows band
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.42, 1.84), glassMat);
  sideGlass.position.set(0, 1.15, 0.14);
  root.add(sideGlass);

  // Sloped front & rear windshields
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.54, 0.08), glassMat);
  frontGlass.position.set(0, 1.14, -0.94);
  frontGlass.rotation.x = -0.45;
  root.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.52, 0.08), glassMat);
  rearGlass.position.set(0, 1.14, 1.22);
  rearGlass.rotation.x = 0.45;
  root.add(rearGlass);

  // Front grille & headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.06), trimMat);
  grille.position.set(0, 0.58, -2.08);
  root.add(grille);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 0.9,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
  });
  for (const sx of [-0.64, 0.64]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.06), headMat);
    hl.position.set(sx, 0.66, -2.08);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), tailMat);
    tl.position.set(sx, 0.68, 2.08);
    root.add(tl);
  }

  root.userData.wheels = wheels;
  return root;
}

/**
 * Iconic Dhaka Red BRTC Double-Decker Bus (matches the red double-decker buses in the image!). Faces -Z.
 */
export function createDoubleDeckerBusModel(): THREE.Group {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const brtcRed = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.36,
    metalness: 0.25,
  });
  const creamStripe = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.1,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.14,
    metalness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.55,
    metalness: 0.15,
  });

  // 4 heavy wheels
  const wheelCoords: [number, number, number][] = [
    [-1.16, 0.52, -2.5],
    [1.16, 0.52, -2.5],
    [-1.16, 0.52, 2.35],
    [1.16, 0.52, 2.35],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = createWheel(0.52, 0.3, 0x94a3b8);
    w.position.set(wx, wy, wz);
    wheels.push(w);
    root.add(w);
  }

  // Tall double-decker body
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.42, 3.65, 7.6), brtcRed);
  body.position.set(0, 2.32, 0);
  body.castShadow = true;
  root.add(body);

  // Cream mid-deck stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.24, 7.64), creamStripe);
  stripe.position.set(0, 2.25, 0);
  root.add(stripe);

  // Lower & upper window bands
  const lowerWindows = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.92, 6.9), glassMat);
  lowerWindows.position.set(0, 1.56, 0.05);
  root.add(lowerWindows);

  const upperWindows = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.95, 7.1), glassMat);
  upperWindows.position.set(0, 3.22, -0.05);
  root.add(upperWindows);

  // Front lower + upper windshields
  const frontLower = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.95, 0.08), glassMat);
  frontLower.position.set(0, 1.56, -3.81);
  root.add(frontLower);

  const frontUpper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.98, 0.08), glassMat);
  frontUpper.position.set(0, 3.22, -3.81);
  root.add(frontUpper);

  // Roof cap + AC unit
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.14, 7.5), roofMat);
  roof.position.set(0, 4.2, 0);
  root.add(roof);

  // Headlights & taillights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
  });
  for (const sx of [-0.85, 0.85]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), hlMat);
    hl.position.set(sx, 0.84, -3.82);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), tlMat);
    tl.position.set(sx, 0.92, 3.82);
    root.add(tl);
  }

  root.userData.wheels = wheels;
  return root;
}

/**
 * Dhaka MRT Line-6 Metro Train (4-car sleek silver/green/red train gliding overhead).
 */
export function createMetroTrainModel(): THREE.Group {
  const train = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.65,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.35,
    metalness: 0.2,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.88,
  });

  const carLength = 15;
  const gap = 0.7;
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Group();
    const zPos = (i - 1.5) * (carLength + gap);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.2, carLength), silverMat);
    hull.position.set(0, 1.8, 0);
    car.add(hull);

    const greenBand = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.42, carLength + 0.02), greenMat);
    greenBand.position.set(0, 1.15, 0);
    car.add(greenBand);

    const redBand = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.22, carLength + 0.02), redMat);
    redBand.position.set(0, 0.82, 0);
    car.add(redBand);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(3.03, 0.95, carLength - 1.2), glassMat);
    windows.position.set(0, 2.25, 0);
    car.add(windows);

    car.position.z = zPos;
    train.add(car);
  }
  return train;
}

/**
 * Iconic Dhaka Leguna / Human Hauler (লেগুনা — composite 12+ part model matching Image 1 & Image 4!).
 * Compact white/yellow pickup cab with slanted windshield, colorful Bangladeshi truck-art rear body,
 * arched passenger bench canopy, roof luggage rack, rear conductor footboard & 4 rotating wheels. Faces -Z.
 */
export function createLegunaModel(
  cabColor = 0xf5f5f0,
  artColor = 0xeab308,
  stripeColor = 0xdc2626
): THREE.Group {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.42, metalness: 0.22 });
  const artMat = new THREE.MeshStandardMaterial({ color: artColor, roughness: 0.48, metalness: 0.16 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.28 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.12, metalness: 0.72 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });

  // 4 wheels
  const wheelCoords: [number, number][] = [
    [-0.78, -1.28],
    [0.78, -1.28],
    [-0.78, 1.18],
    [0.78, 1.18],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = createWheel(0.36, 0.2, 0xcbd5e1);
    w.position.set(wx, 0.36, wz);
    wheels.push(w);
    root.add(w);
  }

  // Chassis frame & lower skirt
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 3.85), darkMetal);
  chassis.position.set(0, 0.48, 0.02);
  root.add(chassis);

  // Front pickup cab hood & cabin
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.85, 1.45), cabMat);
  frontNose.position.set(0, 0.98, -1.22);
  frontNose.castShadow = true;
  root.add(frontNose);

  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.88, 1.1), cabMat);
  cabUpper.position.set(0, 1.72, -1.04);
  cabUpper.castShadow = true;
  root.add(cabUpper);

  // Front windshield + yellow sun-visor brow
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.64, 0.08), glassMat);
  windshield.position.set(0, 1.72, -1.62);
  windshield.rotation.x = -0.18;
  root.add(windshield);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 0.22), artMat);
  brow.position.set(0, 2.1, -1.65);
  root.add(brow);

  // Rear colorful Dhaka Leguna passenger compartment (lower decorative art body + open bench windows!)
  const rearLower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.86, 2.45), artMat);
  rearLower.position.set(0, 0.98, 0.72);
  rearLower.castShadow = true;
  root.add(rearLower);

  // Bold red/green Dhaka decorative side stripes along the passenger bay
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 2.42), stripeMat);
  sideStripe.position.set(0, 0.96, 0.72);
  root.add(sideStripe);

  // Open side steel roof pillars (6 posts holding the arched passenger canopy!)
  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-0.36, 0.72, 1.82]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), darkMetal);
      post.position.set(sx, 1.82, sz);
      root.add(post);
    }
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 2.2), seatMat);
    bench.position.set(sx * 0.74, 0.95, 0.72);
    root.add(bench);
  }

  // Arched metal canopy roof + luggage carrier trim
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.22, 2.55), roofMat);
  canopyRoof.position.set(0, 2.34, 0.72);
  canopyRoof.castShadow = true;
  root.add(canopyRoof);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 2.58), stripeMat);
  roofTrim.position.set(0, 2.26, 0.72);
  root.add(roofTrim);

  // Rear conductor hanging footboard
  const stepPlate = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.34), darkMetal);
  stepPlate.position.set(0, 0.44, 2.08);
  root.add(stepPlate);

  // Headlights & red taillights
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.9 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85 });
  for (const sx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), hlMat);
    hl.position.set(sx, 0.82, -1.96);
    root.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), tlMat);
    tl.position.set(sx, 0.74, 1.96);
    root.add(tl);
  }

  // Seated passenger inside Leguna rear bench (toggled visible once commuter boards!)
  const legunaPassenger = new THREE.Group();
  const lpSkinMat = new THREE.MeshStandardMaterial({ color: 0x9a6547, roughness: 0.75 });
  const lpShirtMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78 });
  const lpPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const lpHairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });
  const lpTorso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.38), lpShirtMat);
  lpTorso.position.set(-0.48, 1.32, 0.82);
  legunaPassenger.add(lpTorso);
  const lpLegs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), lpPantsMat);
  lpLegs.position.set(-0.26, 0.98, 0.82);
  legunaPassenger.add(lpLegs);
  const lpHead = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), lpSkinMat);
  lpHead.position.set(-0.48, 1.7, 0.82);
  legunaPassenger.add(lpHead);
  const lpHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    lpHairMat
  );
  lpHair.position.set(-0.48, 1.72, 0.82);
  legunaPassenger.add(lpHair);
  legunaPassenger.visible = true;
  root.add(legunaPassenger);

  // Iconic Dhaka Leguna Helper ("হেল্পার") standing on the rear footboard, holding the roof bar & waving to passersby!
  const helperGroup = new THREE.Group();
  helperGroup.position.set(0.46, 0.49, 2.08);
  const hSkinMat = new THREE.MeshStandardMaterial({ color: 0xb67a50, roughness: 0.74 });
  const hShirtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.76 }); // classic blue tee
  const hStripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 });
  const hPantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const hHairMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });

  for (const sx of [-0.09, 0.09]) {
    const hLeg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.68, 0.14), hPantsMat);
    hLeg.position.set(sx, 0.34, 0);
    helperGroup.add(hLeg);
  }
  const hTorso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.2), hShirtMat);
  hTorso.position.set(0, 0.9, 0);
  helperGroup.add(hTorso);
  const hChestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.345, 0.08, 0.205), hStripeMat);
  hChestStripe.position.set(0, 0.96, 0);
  helperGroup.add(hChestStripe);

  const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 12), hSkinMat);
  hHead.position.set(0, 1.28, 0.01);
  helperGroup.add(hHead);
  const hHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hHairMat
  );
  hHair.position.set(0, 1.3, 0);
  helperGroup.add(hHair);

  // Left arm raised gripping the rear metal roof bar
  const hGripArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), hSkinMat);
  hGripArm.position.set(-0.22, 1.24, -0.14);
  hGripArm.rotation.x = -0.65;
  hGripArm.rotation.z = 0.25;
  helperGroup.add(hGripArm);

  // Right arm articulated for waving/beckoning passengers ("টগুমগু প্যারেন্টিং হাব গেলে একজন!")
  const helperRightArm = new THREE.Group();
  helperRightArm.position.set(0.22, 1.08, 0.02);
  const hSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.11), hShirtMat);
  hSleeve.position.set(0, -0.09, 0);
  const hForearm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.28, 0.088), hSkinMat);
  hForearm.position.set(0, -0.29, 0.04);
  helperRightArm.add(hSleeve, hForearm);
  helperGroup.add(helperRightArm);

  root.add(helperGroup);

  // 4 extra toggleable seated passenger slots on the left & right Leguna benches (boarded at Leguna Stand, Gol Chottor & Khalpar!)
  const extraSeatPassengers: THREE.Group[] = [];
  const seatSpecs: { x: number; z: number; shirt: number; pants: number }[] = [
    { x: 0.48, z: 0.85, shirt: 0xd97706, pants: 0x1e293b },
    { x: 0.48, z: 1.38, shirt: 0x2563eb, pants: 0x334155 },
    { x: -0.48, z: 1.38, shirt: 0xdb2777, pants: 0x1f2937 },
    { x: 0.48, z: 0.34, shirt: 0x059669, pants: 0x1e293b },
  ];
  for (const sp of seatSpecs) {
    const pg = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({ color: sp.shirt, roughness: 0.78 });
    const pMat = new THREE.MeshStandardMaterial({ color: sp.pants, roughness: 0.85 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.36), sMat);
    torso.position.set(sp.x, 1.3, sp.z);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), pMat);
    legs.position.set(sp.x > 0 ? sp.x - 0.22 : sp.x + 0.22, 0.96, sp.z);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lpSkinMat);
    head.position.set(sp.x, 1.67, sp.z);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.146, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
      lpHairMat
    );
    hair.position.set(sp.x, 1.69, sp.z);
    pg.add(torso, legs, head, hair);
    pg.visible = false;
    root.add(pg);
    extraSeatPassengers.push(pg);
  }

  root.userData.wheels = wheels;
  root.userData.seatedPassenger = legunaPassenger;
  root.userData.extraSeatPassengers = extraSeatPassengers;
  root.userData.helperGroup = helperGroup;
  root.userData.helperArm = helperRightArm;
  return root;
}

/**
 * Iconic Bright Yellow-Cabbed Dhaka Mini Cargo Truck loaded with wooden boxes (exact Image 4 Khalpar U-Turn prop!).
 */
export function createYellowCargoTruckModel(): THREE.Group {
  const truck = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.2 });
  const blueBedMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.72 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xc29563, roughness: 0.85 });
  const crateMatB = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.88 });

  for (const [wx, wz] of [
    [-0.9, -1.6],
    [0.9, -1.6],
    [-0.9, 1.35],
    [0.9, 1.35],
  ] as [number, number][]) {
    const w = createWheel(0.42, 0.24, 0x94a3b8);
    w.position.set(wx, 0.42, wz);
    truck.add(w);
  }

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.32, 4.9), darkMetal);
  frame.position.set(0, 0.56, 0);
  truck.add(frame);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.72, 1.65), yellowMat);
  cab.position.set(0, 1.54, -1.62);
  cab.castShadow = true;
  truck.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.72, 0.1), glassMat);
  windshield.position.set(0, 1.82, -2.45);
  truck.add(windshield);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.28, 3.15), blueBedMat);
  bedFloor.position.set(0, 0.84, 0.92);
  bedFloor.castShadow = true;
  truck.add(bedFloor);

  for (const sx of [-0.94, 0.94]) {
    for (const ry of [1.18, 1.52]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 3.12), blueBedMat);
      rail.position.set(sx, ry, 0.92);
      truck.add(rail);
    }
  }

  const crateSpecs: [number, number, number, number, number, number][] = [
    [-0.36, 1.32, 0.15, 0.85, 0.72, 0.95],
    [0.42, 1.28, 0.25, 0.78, 0.64, 0.88],
    [-0.25, 1.36, 1.25, 0.9, 0.78, 0.96],
    [0.44, 1.32, 1.45, 0.76, 0.68, 0.84],
    [0.05, 1.86, 0.65, 1.15, 0.56, 1.12],
  ];
  crateSpecs.forEach(([cx, cy, cz, cw, ch, cd], i) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), i % 2 === 0 ? crateMat : crateMatB);
    box.position.set(cx, cy, cz);
    box.castShadow = true;
    truck.add(box);
  });

  return truck;
}

export function createVehicleByType(type: VehicleType): THREE.Group {
  switch (type) {
    case 'rickshaw':
      return createRickshawModel(0x1d4ed8, 0xfacc15);
    case 'leguna':
      return createLegunaModel(0xf8fafc, 0xfacc15, 0xdc2626);
    case 'cng':
      return createCNGModel();
    case 'car':
      return createCarModel(0xf8fafc);
    case 'bus':
      return createDoubleDeckerBusModel();
  }
}

/**
 * Articulated 3D Dhaka Metro Commuter (faces +Z locally) with pivoted arms & legs
 * for smooth stair descent from Uttara North Metro Station and boarding into Rickshaw/Leguna.
 */
export function createCommuterModel(): THREE.Group {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa46b4c, roughness: 0.74 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.78 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  const bagZipMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });

  // Upper body group (subtle bob + forward lean while walking/climbing)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.92, 0);
  root.add(bodyGroup);

  // Torso (teal casual shirt)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), shirtMat);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10), collarMat);
  collar.position.set(0, 0.56, 0);
  bodyGroup.add(collar);

  // Commuter backpack on back (-Z side)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.16), bagMat);
  backpack.position.set(0, 0.28, -0.18);
  backpack.castShadow = true;
  bodyGroup.add(backpack);
  const bagStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.02), bagZipMat);
  bagStripe.position.set(0, 0.36, -0.265);
  bodyGroup.add(bagStripe);

  // Neck + Head + Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat);
  neck.position.set(0, 0.6, 0);
  bodyGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 14), skinMat);
  head.position.set(0, 0.76, 0.01);
  head.castShadow = true;
  bodyGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.position.set(0, 0.78, -0.01);
  bodyGroup.add(hair);

  // Pivoted Left & Right Arms
  const makeArm = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.5, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.14), shirtMat);
    sleeve.position.set(0, -0.12, 0);
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), skinMat);
    forearm.position.set(0, -0.36, 0.02);
    forearm.castShadow = true;
    pivot.add(forearm);
    return pivot;
  };
  const leftArm = makeArm(0.27);
  const rightArm = makeArm(-0.27);
  bodyGroup.add(leftArm, rightArm);

  // Pivoted Left & Right Legs
  const makeLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.17), pantsMat);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    pivot.add(thigh);
    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.15), pantsMat);
    calf.position.set(0, -0.62, 0);
    calf.castShadow = true;
    pivot.add(calf);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.26), shoeMat);
    shoe.position.set(0, -0.86, 0.04);
    shoe.castShadow = true;
    pivot.add(shoe);
    return pivot;
  };
  const leftLeg = makeLeg(0.11);
  const rightLeg = makeLeg(-0.11);
  root.add(leftLeg, rightLeg);

  // Handheld Royal-Blue Shopping Basket (matches ToguMogu Family & Kids Shop entrance baskets!)
  const basketGroup = new THREE.Group();
  basketGroup.position.set(0.06, -0.52, 0.08);
  basketGroup.visible = false;

  const basketBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
  const basketRimMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.36 });
  const handleWireMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.45,
  });

  // Basket hollow-look tub + upper lip + twin raised handles gripped in hand
  const bBottom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42), basketBlueMat);
  bBottom.position.set(0, -0.22, 0);
  const bSideL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.42), basketBlueMat);
  bSideL.position.set(-0.15, -0.11, 0);
  const bSideR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.42), basketBlueMat);
  bSideR.position.set(0.15, -0.11, 0);
  const bFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.03), basketBlueMat);
  bFront.position.set(0, -0.11, 0.2);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.03), basketBlueMat);
  bBack.position.set(0, -0.11, -0.2);
  const bRim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.035, 0.45), basketRimMat);
  bRim.position.set(0, 0.0, 0);
  basketGroup.add(bBottom, bSideL, bSideR, bFront, bBack, bRim);

  // Twin arched silver/white carry handles meeting at the shopper's hand
  for (const hz of [-0.12, 0.12]) {
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), handleWireMat);
    postL.position.set(-0.08, 0.06, hz);
    postL.rotation.z = -0.42;
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), handleWireMat);
    postR.position.set(0.08, 0.06, hz);
    postR.rotation.z = 0.42;
    basketGroup.add(postL, postR);
  }
  const gripBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 8), handleWireMat);
  gripBar.rotation.x = Math.PI / 2;
  gripBar.position.set(0, 0.12, 0);
  basketGroup.add(gripBar);

  // 3 Individually Fillable Colorful Products Inside Basket (Diaper Pack, Kids Storybook, Toy Box!)
  const basketDiaper = new THREE.Group();
  const diaperPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.2, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
  );
  const diaperStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.185, 0.06, 0.165),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  diaperStripe.position.y = 0.03;
  basketDiaper.add(diaperPack, diaperStripe);
  basketDiaper.position.set(-0.04, -0.08, -0.08);
  basketDiaper.rotation.y = 0.12;
  basketDiaper.visible = false;
  basketGroup.add(basketDiaper);

  const basketBook = new THREE.Group();
  const bookCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.22, 0.17),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 })
  );
  const bookPages = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.2, 0.155),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
  );
  bookPages.position.x = 0.01;
  basketBook.add(bookCover, bookPages);
  basketBook.position.set(0.08, -0.07, 0.03);
  basketBook.rotation.z = -0.18;
  basketBook.visible = false;
  basketGroup.add(basketBook);

  const basketToy = new THREE.Group();
  const toyBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.18, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.36 })
  );
  const toyWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.1, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 })
  );
  basketToy.add(toyBox, toyWindow);
  basketToy.position.set(-0.03, -0.08, 0.09);
  basketToy.rotation.y = -0.22;
  basketToy.visible = false;
  basketGroup.add(basketToy);

  leftArm.add(basketGroup);

  // Pink-magenta 10-Taka Bangladeshi banknote held in right hand when paying Leguna helper!
  const takaNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.08, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 })
  );
  takaNote.position.set(0, -0.49, 0.09);
  takaNote.rotation.x = 0.35;
  takaNote.visible = false;
  rightArm.add(takaNote);

  root.userData.bodyGroup = bodyGroup;
  root.userData.leftArm = leftArm;
  root.userData.rightArm = rightArm;
  root.userData.leftLeg = leftLeg;
  root.userData.rightLeg = rightLeg;
  root.userData.shoppingBasket = basketGroup;
  root.userData.basketDiaper = basketDiaper;
  root.userData.basketBook = basketBook;
  root.userData.basketToy = basketToy;
  root.userData.takaNote = takaNote;

  return root;
}

/**
 * Compact articulated Dhaka roadside passenger (used at Leguna Stand, Gol Chottor & Khalpar stops).
 */
export function createRoadsidePassengerModel(
  shirtColor = 0xd97706,
  pantsColor = 0x1e293b
): THREE.Group {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbf8457, roughness: 0.74 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.76 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.92 });

  const body = new THREE.Group();
  body.position.set(0, 0.88, 0);
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.21), shirtMat);
  torso.position.set(0, 0.26, 0);
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 10), skinMat);
  head.position.set(0, 0.68, 0.01);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hair.position.set(0, 0.7, -0.01);
  body.add(hair);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), shirtMat);
  leftArm.position.set(0.24, 0.24, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), shirtMat);
  rightArm.position.set(-0.24, 0.24, 0);
  body.add(leftArm, rightArm);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.15), pantsMat);
  leftLeg.position.set(0.1, 0.43, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.15), pantsMat);
  rightLeg.position.set(-0.1, 0.43, 0);
  root.add(leftLeg, rightLeg);

  root.userData.leftLeg = leftLeg;
  root.userData.rightLeg = rightLeg;
  root.userData.leftArm = leftArm;
  root.userData.rightArm = rightArm;
  return root;
}

/**
 * Friendly 3D ToguMogu Family & Kids Shop Staff member wearing ToguMogu pink-and-teal uniform polo + badge.
 */
export function createShopStaffModel(): THREE.Group {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b66, roughness: 0.72 });
  const poloMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.68 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

  const body = new THREE.Group();
  body.position.set(0, 0.9, 0);
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.54, 0.22), poloMat);
  torso.position.set(0, 0.27, 0);
  torso.castShadow = true;
  body.add(torso);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), apronMat);
  apron.position.set(0, 0.16, 0.12);
  body.add(apron);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.015), badgeMat);
  badge.position.set(0.1, 0.38, 0.12);
  body.add(badge);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.09, 8), skinMat);
  neck.position.set(0, 0.58, 0);
  body.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), skinMat);
  head.position.set(0, 0.74, 0.01);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.158, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.position.set(0, 0.76, -0.01);
  body.add(hair);

  // Arms (left gently gesturing to guide customers toward shelves)
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.48, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.13), poloMat);
    sleeve.position.set(0, -0.11, 0);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.26, 0.095), skinMat);
    forearm.position.set(0, -0.34, 0.02);
    arm.add(sleeve, forearm);
    if (side === -1) arm.rotation.x = -0.35;
    body.add(arm);
  }

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.88, 0.16), pantsMat);
    leg.position.set(side * 0.1, 0.44, 0);
    root.add(leg);
  }

  return root;
}

