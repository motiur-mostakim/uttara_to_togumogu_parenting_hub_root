import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BasketItemsState,
  CameraMode,
  createRouteCurve,
  DialogueSpeaker,
  DriveControlMode,
  GOL_CHOTTOR_CENTER,
  InteriorZone,
  LEGUNA_STOPS,
  LegunaStopSpec,
  SONARGAON_BOULEVARD_Z,
  TOGUMOGU_HUB_X,
  TOTAL_ROUTE_KM,
  TourPhase,
  VEHICLES,
  VehicleType,
} from '../data/routeData';
import { buildDhakaWorld, TrafficAgent } from '../three/buildDhakaWorld';
import {
  _satOut,
  buildRoadColliderWorld,
  ObstacleHitKind,
  resolveStrictRoadAndObstacles,
  testObbOverlap2D,
} from '../three/roadPhysics';
import { createDhakaTextures } from '../three/textures';
import {
  createCommuterModel,
  createLegunaModel,
  createRickshawModel,
  createRoadsidePassengerModel,
  createVehicleByType,
} from '../three/vehicles';

export interface ManualDriveInput {
  accelerate: boolean;
  decelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

export interface RouteTelemetry {
  progressT: number;
  headingRad: number;
  speedKmh: number;
  worldX: number;
  worldZ: number;
  gear: 'P' | 'D' | 'R';
  isBraking: boolean;
  targetDistKm?: number;
  targetTurnHintBn?: string;
  passengerScreen?: { x: number; y: number };
  driverScreen?: { x: number; y: number };
  staffScreen?: { x: number; y: number };
  helperScreen?: { x: number; y: number };
  otherDriverScreen?: { x: number; y: number };
}

export interface VehicleCollisionInfo {
  speedKmh: number;
  severity: number;
  hitVehicleKind: VehicleType;
}

export interface VehicleNearMissInfo {
  speedKmh: number;
  hitVehicleKind: VehicleType;
}

export interface ObstacleCollisionInfo {
  speedKmh: number;
  severity: number;
  kind: ObstacleHitKind;
}

export interface LegunaStopActivity {
  stopId: LegunaStopSpec['id'];
  stage: 'alighting' | 'calling' | 'boarding';
  progress01: number;
}

export type MetroMenuStep = 'main' | 'hub_vehicles' | 'game_vehicles';
export type GameRouteTarget = 'hub' | 'metro' | 'freeroam';

interface DhakaRouteCanvasProps {
  vehicleType: VehicleType;
  cameraMode: CameraMode;
  tourPhase: TourPhase;
  controlMode: DriveControlMode;
  metroMenuStep?: MetroMenuStep;
  isGameMode?: boolean;
  gameRouteTarget?: GameRouteTarget;
  activeDialogueSpeaker?: DialogueSpeaker | null;
  interiorZone: InteriorZone;
  basketItems?: BasketItemsState;
  isPickingItem?: boolean;
  isCheckingOut?: boolean;
  legunaStopPause?: boolean;
  legunaOccupiedExtraSeats?: number;
  legunaStopActivity?: LegunaStopActivity | null;
  legunaHandingCash?: boolean;
  liftRide?: { targetFloor: 'G' | '2' | '3' | '5'; seq: number } | null;
  isPlaying: boolean;
  speedMultiplier: number;
  showRouteRibbon: boolean;
  manualInputRef: React.MutableRefObject<ManualDriveInput>;
  seekRequest: { t: number; seq: number } | null;
  onTelemetry: (telemetry: RouteTelemetry) => void;
  onTourPhaseChange: (phase: TourPhase) => void;
  onLegunaStopReached?: (stop: LegunaStopSpec) => void;
  onVehicleCollision?: (info: VehicleCollisionInfo) => void;
  onVehicleNearMiss?: (info: VehicleNearMissInfo) => void;
  onObstacleCollision?: (info: ObstacleCollisionInfo) => void;
  onManualBrake?: (speedKmh: number) => void;
  onGameFinish?: () => void;
  onLiftRideComplete?: (floor: 'G' | '2' | '3' | '5') => void;
  onLiftChime?: (dir: 'up' | 'down' | 'arrive') => void;
}

// Module-scope reusable math temporaries (Zero GC inside render loop)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredCamLook = new THREE.Vector3();
const _currentCamLook = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _trafficPos = new THREE.Vector3();
const _trafficTan = new THREE.Vector3();
const _trafficRight = new THREE.Vector3();
const _walkFrom = new THREE.Vector3();
const _walkTo = new THREE.Vector3();
const _exitDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _rel = new THREE.Vector3();

const VEHICLE_BOUNDS: Record<VehicleType, { hw: number; hl: number }> = {
  rickshaw: { hw: 0.78, hl: 1.5 },
  cng: { hw: 0.82, hl: 1.48 },
  leguna: { hw: 0.96, hl: 2.12 },
  car: { hw: 1.02, hl: 2.32 },
  bus: { hw: 1.42, hl: 4.65 },
};

// Realistic per-vehicle Game Mode physics (Rickshaw is realistic pedal speed <= 18 km/h; Car/Leguna/Bus feel authentic!)
const GAME_VEHICLE_PHYSICS: Record<
  VehicleType,
  { maxKmh: number; maxWorldMps: number; accelMps2: number; brakeMps2: number; turnRate: number }
> = {
  rickshaw: { maxKmh: 18, maxWorldMps: 9.2, accelMps2: 6.2, brakeMps2: 18, turnRate: 1.95 },
  cng: { maxKmh: 48, maxWorldMps: 20.0, accelMps2: 11.0, brakeMps2: 24, turnRate: 1.9 },
  leguna: { maxKmh: 54, maxWorldMps: 22.0, accelMps2: 10.5, brakeMps2: 24, turnRate: 1.65 },
  car: { maxKmh: 82, maxWorldMps: 31.5, accelMps2: 14.5, brakeMps2: 30, turnRate: 1.75 },
  bus: { maxKmh: 62, maxWorldMps: 24.0, accelMps2: 7.8, brakeMps2: 22, turnRate: 1.25 },
};

// 2D Oriented Bounding Box & strict road/divider collision solvers imported from ../three/roadPhysics

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const DhakaRouteCanvas: React.FC<DhakaRouteCanvasProps> = ({
  vehicleType,
  cameraMode,
  tourPhase,
  controlMode,
  metroMenuStep = 'main',
  isGameMode = false,
  gameRouteTarget = 'hub',
  activeDialogueSpeaker = null,
  interiorZone,
  basketItems,
  isPickingItem = false,
  isCheckingOut = false,
  legunaStopPause = false,
  legunaOccupiedExtraSeats = 0,
  legunaStopActivity = null,
  legunaHandingCash = false,
  liftRide = null,
  isPlaying,
  speedMultiplier,
  showRouteRibbon,
  manualInputRef,
  seekRequest,
  onTelemetry,
  onTourPhaseChange,
  onLegunaStopReached,
  onVehicleCollision,
  onVehicleNearMiss,
  onObstacleCollision,
  onManualBrake,
  onGameFinish,
  onLiftRideComplete,
  onLiftChime,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const stateRef = useRef({
    vehicleType,
    cameraMode,
    tourPhase,
    controlMode,
    metroMenuStep,
    isGameMode,
    gameRouteTarget,
    activeDialogueSpeaker,
    interiorZone,
    basketItems,
    isPickingItem,
    isCheckingOut,
    legunaStopPause,
    legunaOccupiedExtraSeats,
    legunaStopActivity,
    legunaHandingCash,
    liftRide,
    isPlaying,
    speedMultiplier,
    showRouteRibbon,
    manualInputRef,
    onTelemetry,
    onTourPhaseChange,
    onLegunaStopReached,
    onVehicleCollision,
    onVehicleNearMiss,
    onObstacleCollision,
    onManualBrake,
    onGameFinish,
    onLiftRideComplete,
    onLiftChime,
  });
  stateRef.current = {
    vehicleType,
    cameraMode,
    tourPhase,
    controlMode,
    metroMenuStep,
    isGameMode,
    gameRouteTarget,
    activeDialogueSpeaker,
    interiorZone,
    basketItems,
    isPickingItem,
    isCheckingOut,
    legunaStopPause,
    legunaOccupiedExtraSeats,
    legunaStopActivity,
    legunaHandingCash,
    liftRide,
    isPlaying,
    speedMultiplier,
    showRouteRibbon,
    manualInputRef,
    onTelemetry,
    onTourPhaseChange,
    onLegunaStopReached,
    onVehicleCollision,
    onVehicleNearMiss,
    onObstacleCollision,
    onManualBrake,
    onGameFinish,
    onLiftRideComplete,
    onLiftChime,
  };

  const simRef = useRef({
    progressT: 0.004,
    laneOffset: VEHICLES.rickshaw.laneOffset,
    autoOvertakeOffset: 0,
    manualSpeedFactor: 0,
    steerYawOffset: 0,
    steerRoll: 0,
    isBraking: false,
    // True free-roam world-space driving state (NO auto-turning around curves!)
    freeInitialized: false,
    freeX: -3.8,
    freeZ: -4.0,
    freeYaw: 0,
    freeSpeedMps: 0,
    freeDistanceTraveled: 0,
    // Fellow Leguna arrival passengers walking into ToguMogu Hub together
    legunaArrivalFellowCount: 0,
    collisionCooldown: 0,
    obstacleCooldown: 0,
    nearMissCooldown: 0,
    lastReactAgent: null as TrafficAgent | null,
    reactAgentTimer: 0,
    cameraShake: 0,
    impactPitch: 0,
    impactRoll: 0,
    phaseTimer: 0,
    lastPhase: 'metro_exit' as TourPhase,
    cameFromLegunaFare: false,
    gameFinishedFired: false,
    triggeredStops: new Set<LegunaStopSpec['id']>(),
    resetStopCrowds: null as (() => void) | null,
    doorOpenAmount: 0,
    liftAnimActive: false,
    liftSeqProcessed: 0,
    liftFromFloor: 'G' as 'G' | '2' | '3' | '5',
    liftTargetFloor: '2' as 'G' | '2' | '3' | '5',
    liftTimer: 0,
    liftStartChimeFired: false,
    liftArriveChimeFired: false,
    liftDoorG: 0,
    liftDoor2: 0,
    liftDoor3: 0,
    liftDoor5: 0,
    circleDoorOpen: 0,
    pathshalaDoorOpen: 0,
    liftCabinLocalY: 1.08,
    yawLookOffset: 0,
    pitchLookOffset: 0,
    dragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    commuterPos: new THREE.Vector3(-15.2, 5.45, -25.2),
    boardStartPos: new THREE.Vector3(-11.4, 0.24, -7.2),
    boardingCaptured: false,
    swapVehicle: null as ((type: VehicleType) => void) | null,
    setRibbonVisible: null as ((visible: boolean) => void) | null,
  });

  useEffect(() => {
    simRef.current.swapVehicle?.(vehicleType);
  }, [vehicleType]);

  useEffect(() => {
    simRef.current.setRibbonVisible?.(!isGameMode && showRouteRibbon);
  }, [showRouteRibbon, isGameMode]);

  // Reset phase timer whenever tourPhase changes from React
  useEffect(() => {
    if (simRef.current.lastPhase !== tourPhase) {
      const prevPhase = simRef.current.lastPhase;
      simRef.current.lastPhase = tourPhase;
      simRef.current.phaseTimer = 0;
      simRef.current.yawLookOffset = 0;
      simRef.current.pitchLookOffset = 0;
      if (tourPhase === 'entering') {
        simRef.current.cameFromLegunaFare = prevPhase === 'leguna_fare';
      } else {
        simRef.current.cameFromLegunaFare = false;
      }
      if (tourPhase === 'boarding') {
        simRef.current.boardingCaptured = false;
        simRef.current.manualSpeedFactor = 0;
        simRef.current.freeSpeedMps = 0;
        simRef.current.freeInitialized = false;
        simRef.current.freeDistanceTraveled = 0;
        simRef.current.autoOvertakeOffset = 0;
        simRef.current.legunaArrivalFellowCount = 0;
        simRef.current.isBraking = false;
        simRef.current.gameFinishedFired = false;
        simRef.current.triggeredStops.clear();
        simRef.current.resetStopCrowds?.();
      } else if (tourPhase === 'negotiating') {
        simRef.current.manualSpeedFactor = 0;
        simRef.current.freeSpeedMps = 0;
        simRef.current.isBraking = false;
      } else if (tourPhase === 'metro_exit') {
        simRef.current.progressT = 0.004;
        simRef.current.manualSpeedFactor = 0;
        simRef.current.freeSpeedMps = 0;
        simRef.current.freeInitialized = false;
        simRef.current.freeDistanceTraveled = 0;
        simRef.current.autoOvertakeOffset = 0;
        simRef.current.legunaArrivalFellowCount = 0;
        simRef.current.isBraking = false;
        simRef.current.gameFinishedFired = false;
        simRef.current.triggeredStops.clear();
        simRef.current.resetStopCrowds?.();
        simRef.current.commuterPos.set(-15.2, 5.45, -25.2);
      } else if (tourPhase === 'entering' && stateRef.current.vehicleType === 'leguna') {
        simRef.current.legunaArrivalFellowCount = Math.max(
          2,
          stateRef.current.legunaOccupiedExtraSeats || 4
        );
      } else if (tourPhase === 'leguna_fare') {
        simRef.current.legunaArrivalFellowCount = Math.max(
          2,
          stateRef.current.legunaOccupiedExtraSeats || 4
        );
      } else if (tourPhase === 'driving' && stateRef.current.controlMode === 'manual') {
        simRef.current.manualSpeedFactor = 0;
        simRef.current.freeSpeedMps = 0;
        simRef.current.freeInitialized = false;
        simRef.current.gameFinishedFired = false;
      }
    }
  }, [tourPhase]);

  useEffect(() => {
    if (!seekRequest) return;
    const nextT = THREE.MathUtils.clamp(seekRequest.t, 0.002, 0.994);
    simRef.current.progressT = nextT;
    simRef.current.phaseTimer = 0;
    simRef.current.freeInitialized = false;
    simRef.current.freeSpeedMps = 0;
    simRef.current.gameFinishedFired = false;
    // Allow re-triggering stops ahead of seek position
    for (const stop of LEGUNA_STOPS) {
      if (nextT < stop.t - 0.01) {
        simRef.current.triggeredStops.delete(stop.id);
      } else {
        simRef.current.triggeredStops.add(stop.id);
      }
    }
    if (nextT < 0.02) {
      simRef.current.freeDistanceTraveled = 0;
      simRef.current.resetStopCrowds?.();
    }
  }, [seekRequest]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    // Scene & bright Dhaka daylight atmosphere matching reference image
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#c6d9e8');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#c6d9e8', 70, 320);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.15,
      500
    );

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x8f8578, 1.08);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4de, 1.52);
    sunLight.position.set(42, 78, 35);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -80;
      sunLight.shadow.camera.right = 80;
      sunLight.shadow.camera.top = 80;
      sunLight.shadow.camera.bottom = -80;
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 240;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    fillLight.position.set(-40, 32, -50);
    scene.add(fillLight);

    // Build Procedural Textures & 3D Dhaka Uttara Street World + Full ToguMogu Hub
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createDhakaTextures(maxAniso);
    const routeCurve = createRouteCurve();
    const world = buildDhakaWorld(routeCurve, textures);
    scene.add(world.worldGroup);
    const roadColliders = buildRoadColliderWorld(world.getFrameAt);

    // Precompute world-space camera anchors for ToguMogu Building Showcase & Interior Walkthrough
    const hubAnchors = world.togumoguHub.getWorldAnchors();

    // Player Vehicle Container
    const playerAnchor = new THREE.Group();
    scene.add(playerAnchor);
    let currentVehicleMesh = createVehicleByType(stateRef.current.vehicleType);
    playerAnchor.add(currentVehicleMesh);

    // Articulated 3D Commuter descending Uttara North Metro Station stairs & boarding Rickshaw/Leguna
    const commuterMesh = createCommuterModel();
    commuterMesh.position.set(-15.2, 5.45, -25.2);
    scene.add(commuterMesh);

    // Waiting secondary vehicles parked right at the Metro Station Exit stand so BOTH Rickshaw & Leguna are visible!
    const standbyLeguna = createLegunaModel(0xf8fafc, 0xfacc15, 0xdc2626);
    if (standbyLeguna.userData.seatedPassenger) {
      (standbyLeguna.userData.seatedPassenger as THREE.Object3D).visible = false;
    }
    standbyLeguna.position.set(-8.1, 0.03, -9.8);
    standbyLeguna.rotation.y = 0.08;
    scene.add(standbyLeguna);

    const standbyRickshaw = createRickshawModel(0x1d4ed8, 0xfacc15);
    if (standbyRickshaw.userData.seatedPassenger) {
      (standbyRickshaw.userData.seatedPassenger as THREE.Object3D).visible = false;
    }
    standbyRickshaw.position.set(-8.4, 0.03, -9.4);
    standbyRickshaw.rotation.y = 0.06;
    scene.add(standbyRickshaw);

    // 3D Roadside Waiting Passengers at every Dhaka Leguna Stop (Leguna Stand, Gol Chottor, Khalpar!)
    interface StopCrowdSlot {
      mesh: THREE.Group;
      homePos: THREE.Vector3;
      homeYaw: number;
      boarded: boolean;
    }
    const stopCrowdMap = new Map<LegunaStopSpec['id'], StopCrowdSlot[]>();
    const crowdColors: [number, number][] = [
      [0xd97706, 0x1e293b],
      [0x2563eb, 0x334155],
      [0xdb2777, 0x1f2937],
      [0x059669, 0x1e293b],
      [0x7c3aed, 0x1e293b],
      [0xe11d48, 0x334155],
    ];
    let colorIdx = 0;
    for (const stop of LEGUNA_STOPS) {
      world.getFrameAt(stop.t, _pos, _tan, _right);
      const slots: StopCrowdSlot[] = [];
      for (let k = 0; k < stop.boardingCount; k++) {
        const [shirt, pants] = crowdColors[colorIdx % crowdColors.length];
        colorIdx += 1;
        const pMesh = createRoadsidePassengerModel(shirt, pants);
        const alongOff = (k - 0.5) * 1.15 - 1.2;
        const curbOff = -8.7 - (k % 2) * 0.45;
        const homePos = new THREE.Vector3(
          _pos.x + _right.x * curbOff + _tan.x * alongOff,
          0.08,
          _pos.z + _right.z * curbOff + _tan.z * alongOff
        );
        const homeYaw = Math.atan2(_right.x, _right.z);
        pMesh.position.copy(homePos);
        pMesh.rotation.y = homeYaw;
        scene.add(pMesh);
        slots.push({ mesh: pMesh, homePos, homeYaw, boarded: false });
      }
      stopCrowdMap.set(stop.id, slots);
    }

    // 4 Reusable Alighting & Fellow-Shopper Passenger Actors (step off at Khalpar Mor AND all 4 disembark at ToguMogu Hub to enter the shop together!)
    const alightingActors: THREE.Group[] = [
      createRoadsidePassengerModel(0xdb2777, 0x1f2937),
      createRoadsidePassengerModel(0x059669, 0x1e293b),
      createRoadsidePassengerModel(0x2563eb, 0x334155),
      createRoadsidePassengerModel(0xd97706, 0x1e293b),
    ];
    for (const actor of alightingActors) {
      actor.visible = false;
      scene.add(actor);
    }

    // Pre-sample 280 route spline points once for fast O(N) free-roam world-to-road projection & curb bounds!
    const SPLINE_SAMPLE_COUNT = 280;
    const splineSamples: {
      t: number;
      x: number;
      z: number;
      rx: number;
      rz: number;
      tx: number;
      tz: number;
    }[] = [];
    for (let i = 0; i <= SPLINE_SAMPLE_COUNT; i++) {
      const t = i / SPLINE_SAMPLE_COUNT;
      world.getFrameAt(t, _pos, _tan, _right);
      splineSamples.push({
        t,
        x: _pos.x,
        z: _pos.z,
        rx: _right.x,
        rz: _right.z,
        tx: _tan.x,
        tz: _tan.z,
      });
    }

    const findNearestSplineSample = (wx: number, wz: number) => {
      let bestIdx = 0;
      let bestDistSq = Infinity;
      for (let i = 0; i < splineSamples.length; i++) {
        const s = splineSamples[i];
        const dx = wx - s.x;
        const dz = wz - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      return { sample: splineSamples[bestIdx], distSq: bestDistSq };
    };

    simRef.current.resetStopCrowds = () => {
      stopCrowdMap.forEach((slots) => {
        for (const s of slots) {
          s.boarded = false;
          s.mesh.visible = true;
          s.mesh.scale.setScalar(1);
          s.mesh.position.copy(s.homePos);
          s.mesh.rotation.y = s.homeYaw;
        }
      });
      for (const actor of alightingActors) {
        actor.visible = false;
      }
    };

    const syncStandbyVehicles = (activeType: VehicleType) => {
      standbyLeguna.visible = activeType !== 'leguna';
      standbyRickshaw.visible = activeType !== 'rickshaw';
      if (activeType !== 'rickshaw' && activeType !== 'leguna') {
        standbyLeguna.position.set(-8.1, 0.03, -14.2);
        standbyRickshaw.position.set(-8.4, 0.03, -8.8);
      } else {
        standbyLeguna.position.set(-8.1, 0.03, -9.8);
        standbyRickshaw.position.set(-8.4, 0.03, -9.4);
      }
    };
    syncStandbyVehicles(stateRef.current.vehicleType);

    const disposeGroup = (group: THREE.Object3D) => {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    };

    simRef.current.swapVehicle = (nextType: VehicleType) => {
      playerAnchor.remove(currentVehicleMesh);
      disposeGroup(currentVehicleMesh);
      currentVehicleMesh = createVehicleByType(nextType);
      playerAnchor.add(currentVehicleMesh);
      syncStandbyVehicles(nextType);
    };

    simRef.current.setRibbonVisible = (visible: boolean) => {
      world.routeGuideMesh.visible = visible;
    };
    world.routeGuideMesh.visible = !stateRef.current.isGameMode && stateRef.current.showRouteRibbon;

    // Position player & camera cleanly at Uttara North Metro Station start (t = 0.004)
    world.getFrameAt(simRef.current.progressT, _pos, _tan, _right);
    const startCfg = VEHICLES[stateRef.current.vehicleType];
    simRef.current.laneOffset = startCfg.laneOffset;
    playerAnchor.position.set(
      _pos.x + _right.x * simRef.current.laneOffset,
      0.03,
      _pos.z + _right.z * simRef.current.laneOffset
    );
    playerAnchor.rotation.y = Math.atan2(-_tan.x, -_tan.z);

    if (stateRef.current.tourPhase === 'metro_exit') {
      // Hero opening angle matching the real Uttara North Metro Station exit stairs & terracotta concourse!
      camera.position.set(-17.4, 4.8, -1.8);
      _currentCamLook.set(-8.5, 4.4, -24.5);
    } else {
      camera.position.set(
        playerAnchor.position.x - _tan.x * startCfg.chaseCameraOffset[2] + _right.x * 1.15,
        startCfg.chaseCameraOffset[1],
        playerAnchor.position.z - _tan.z * startCfg.chaseCameraOffset[2] + _right.z * 1.15
      );
      _currentCamLook.set(
        playerAnchor.position.x + _tan.x * 24,
        2.6,
        playerAnchor.position.z + _tan.z * 24
      );
    }
    camera.lookAt(_currentCamLook);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Keyboard Controls
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Pointer Drag to Look Around 360° (both on road and INSIDE ToguMogu Parenting Hub!)
    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    const onPointerDown = (e: PointerEvent) => {
      simRef.current.dragging = true;
      simRef.current.lastPointerX = e.clientX;
      simRef.current.lastPointerY = e.clientY;
      dom.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!simRef.current.dragging) return;
      const dx = e.clientX - simRef.current.lastPointerX;
      const dy = e.clientY - simRef.current.lastPointerY;
      simRef.current.lastPointerX = e.clientX;
      simRef.current.lastPointerY = e.clientY;
      const maxYaw = stateRef.current.tourPhase === 'interior' ? 2.6 : 1.35;
      simRef.current.yawLookOffset = THREE.MathUtils.clamp(
        simRef.current.yawLookOffset - dx * 0.005,
        -maxYaw,
        maxYaw
      );
      simRef.current.pitchLookOffset = THREE.MathUtils.clamp(
        simRef.current.pitchLookOffset + dy * 0.0038,
        -0.38,
        0.55
      );
    };
    const onPointerUp = () => {
      simRef.current.dragging = false;
      dom.style.cursor = 'grab';
    };
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Main Render Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastTelemetryTime = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;
      const sim = simRef.current;
      const vehicleCfg = VEHICLES[st.vehicleType];

      const useFreeRoam = st.tourPhase === 'driving' && st.controlMode === 'manual';
      let effectiveSpeedT = 0;
      let displaySpeedKmh = 0;
      sim.isBraking = false;

      // 1. PHASE MOVEMENT: Metro Exit -> Negotiating -> Boarding -> Driving (True Free-Roam Manual OR Solid Auto) -> Arrival
      if (
        st.tourPhase === 'metro_exit' ||
        st.tourPhase === 'negotiating' ||
        st.tourPhase === 'boarding'
      ) {
        sim.progressT = 0.004;
        sim.manualSpeedFactor = 0;
        sim.freeSpeedMps = 0;
        sim.freeInitialized = false;
        sim.steerYawOffset = THREE.MathUtils.damp(sim.steerYawOffset, 0, 6, delta);
        sim.steerRoll = THREE.MathUtils.damp(sim.steerRoll, 0, 8, delta);
        sim.laneOffset = THREE.MathUtils.damp(sim.laneOffset, vehicleCfg.laneOffset, 5.0, delta);
        sim.phaseTimer += delta;
      } else if (st.tourPhase === 'driving') {
        const mi = st.manualInputRef.current;
        const accelPressed = keys['KeyW'] || keys['ArrowUp'] || mi.accelerate;
        const decelPressed = keys['KeyS'] || keys['ArrowDown'] || mi.decelerate;
        const brakePressed = (st.controlMode === 'manual' && keys['Space']) || mi.brake;
        const leftPressed = keys['KeyA'] || keys['ArrowLeft'] || mi.left;
        const rightPressed = keys['KeyD'] || keys['ArrowRight'] || mi.right;

        if (useFreeRoam) {
          // TRUE FREE-ROAM 2D WORLD DRIVING PHYSICS (ZERO AUTO-TURN AROUND CORNERS! Full manual steering & route switching!)
          const gPhys = GAME_VEHICLE_PHYSICS[st.vehicleType];
          if (!sim.freeInitialized) {
            world.getFrameAt(sim.progressT, _pos, _tan, _right);
            sim.freeX = _pos.x + _right.x * sim.laneOffset;
            sim.freeZ = _pos.z + _right.z * sim.laneOffset;
            sim.freeYaw = Math.atan2(-_tan.x, -_tan.z);
            sim.freeSpeedMps = 0;
            sim.freeInitialized = true;
          }

          if (brakePressed) {
            sim.isBraking = true;
            const currentKmh = Math.round(
              (Math.abs(sim.freeSpeedMps) / gPhys.maxWorldMps) * gPhys.maxKmh
            );
            if (currentKmh > 6) {
              st.onManualBrake?.(currentKmh);
            }
            if (sim.freeSpeedMps > 0) {
              sim.freeSpeedMps = Math.max(0, sim.freeSpeedMps - gPhys.brakeMps2 * delta);
            } else if (sim.freeSpeedMps < 0) {
              sim.freeSpeedMps = Math.min(0, sim.freeSpeedMps + gPhys.brakeMps2 * delta);
            }
          } else if (accelPressed) {
            sim.freeSpeedMps = Math.min(
              gPhys.maxWorldMps,
              sim.freeSpeedMps + gPhys.accelMps2 * delta
            );
          } else if (decelPressed) {
            if (sim.freeSpeedMps > 0.25) {
              sim.freeSpeedMps = Math.max(0, sim.freeSpeedMps - gPhys.brakeMps2 * 0.72 * delta);
            } else {
              sim.freeSpeedMps = Math.max(
                -gPhys.maxWorldMps * 0.36,
                sim.freeSpeedMps - gPhys.accelMps2 * 0.65 * delta
              );
            }
          } else {
            // Natural rolling resistance when pedals released
            sim.freeSpeedMps = THREE.MathUtils.damp(sim.freeSpeedMps, 0, 1.05, delta);
            if (Math.abs(sim.freeSpeedMps) < 0.08) sim.freeSpeedMps = 0;
          }

          // Manual steering rotates vehicle's ACTUAL world heading (never auto-turns around curves!)
          let steerInput = 0;
          if (leftPressed) steerInput += 1;
          if (rightPressed) steerInput -= 1;

          const speedAbs = Math.abs(sim.freeSpeedMps);
          const speedRatio = THREE.MathUtils.clamp(speedAbs / gPhys.maxWorldMps, 0, 1);
          const dirSign = sim.freeSpeedMps < -0.1 ? -1 : 1;
          // Responsive steering once moving; slight pivot allowed at low speed so player can turn cleanly
          const turnAuthority =
            speedAbs > 0.2 ? 0.42 + 0.58 * Math.min(1, speedAbs / 6.5) : 0.12;
          sim.freeYaw += steerInput * gPhys.turnRate * turnAuthority * dirSign * delta;

          sim.steerRoll = THREE.MathUtils.damp(
            sim.steerRoll,
            -steerInput * 0.048 * speedRatio,
            9.5,
            delta
          );

          const fwdX = -Math.sin(sim.freeYaw);
          const fwdZ = -Math.cos(sim.freeYaw);
          const pBoundsFree = VEHICLE_BOUNDS[st.vehicleType];

          // 3-substep integration + strict solid divider, roundabout, curb & parked-obstacle collision
          // Guarantees ZERO tunneling, ZERO climbing over dividers, and ZERO leaving the asphalt road!
          const SUBSTEPS = 3;
          const subDt = delta / SUBSTEPS;
          let frameObstacleHit = false;
          let frameObstacleKind: ObstacleHitKind = 'curb';
          let frameObstacleNx = 0;
          let frameObstacleNz = 0;

          for (let sub = 0; sub < SUBSTEPS; sub++) {
            const subDist = sim.freeSpeedMps * subDt;
            sim.freeX += fwdX * subDist;
            sim.freeZ += fwdZ * subDist;
            sim.freeDistanceTraveled += Math.abs(subDist);

            // 2 solid passes per substep handle tight corners (e.g., curb + divider or bullnose) cleanly
            for (let rp = 0; rp < 2; rp++) {
              const res = resolveStrictRoadAndObstacles(
                roadColliders,
                sim.freeX,
                sim.freeZ,
                sim.freeYaw,
                pBoundsFree.hw,
                pBoundsFree.hl
              );
              sim.freeX = res.x;
              sim.freeZ = res.z;
              if (res.hit) {
                frameObstacleHit = true;
                frameObstacleKind = res.hitKind;
                frameObstacleNx = res.nx;
                frameObstacleNz = res.nz;
              } else {
                break;
              }
            }
          }

          if (sim.obstacleCooldown > 0) {
            sim.obstacleCooldown = Math.max(0, sim.obstacleCooldown - delta);
          }

          if (frameObstacleHit) {
            const hitAlign = fwdX * frameObstacleNx + fwdZ * frameObstacleNz;
            const impactSpeedMps = Math.abs(sim.freeSpeedMps);
            const impactKmh = Math.round((impactSpeedMps / gPhys.maxWorldMps) * gPhys.maxKmh);

            // Solid physical recoil when striking a divider, roundabout, curb, or parked car
            if (hitAlign < -0.32 && sim.freeSpeedMps > 0.6) {
              sim.freeSpeedMps = -Math.min(3.4, sim.freeSpeedMps * 0.26 + 0.9);
            } else if (hitAlign > 0.32 && sim.freeSpeedMps < -0.6) {
              sim.freeSpeedMps = Math.min(2.2, Math.abs(sim.freeSpeedMps) * 0.3 + 0.7);
            } else {
              // Glancing scrape along curb or divider: bleed speed smoothly without tunneling
              sim.freeSpeedMps *= 0.82;
            }

            if (sim.obstacleCooldown <= 0 && impactSpeedMps > 1.8) {
              const severity = THREE.MathUtils.clamp(
                (impactKmh / Math.max(18, gPhys.maxKmh * 0.75)) *
                  (0.45 + 0.55 * Math.abs(hitAlign)),
                0.32,
                1.0
              );
              sim.cameraShake = Math.max(sim.cameraShake, 0.22 + severity * 0.48);
              sim.impactPitch = (hitAlign < 0 ? 1 : -1) * (0.045 + severity * 0.055);
              sim.impactRoll = (frameObstacleNx >= 0 ? 1 : -1) * (0.055 + severity * 0.06);
              sim.obstacleCooldown = 0.58;
              st.onObstacleCollision?.({
                speedKmh: Math.max(6, impactKmh),
                severity,
                kind: frameObstacleKind,
              });
            }
          }

          const { sample: nearS } = findNearestSplineSample(sim.freeX, sim.freeZ);
          sim.progressT = nearS.t;

          displaySpeedKmh = Math.round((sim.freeSpeedMps / gPhys.maxWorldMps) * gPhys.maxKmh);
          sim.manualSpeedFactor = sim.freeSpeedMps / Math.max(1, gPhys.maxWorldMps);
          effectiveSpeedT = sim.freeSpeedMps / Math.max(100, world.routeLength);

          // Check destination arrival based on active Game Route Target ('hub' | 'metro' | 'freeroam')
          if (st.isGameMode && !sim.gameFinishedFired) {
            if (st.gameRouteTarget === 'hub') {
              const dHub = Math.hypot(
                sim.freeX - TOGUMOGU_HUB_X,
                sim.freeZ - (SONARGAON_BOULEVARD_Z + 7.2)
              );
              if (dHub < 15.5) {
                sim.gameFinishedFired = true;
                sim.freeSpeedMps = 0;
                st.onGameFinish?.();
              }
            } else if (st.gameRouteTarget === 'metro' && sim.freeDistanceTraveled > 110) {
              const dMetro = Math.hypot(sim.freeX - 0, sim.freeZ - -10);
              if (dMetro < 19) {
                sim.gameFinishedFired = true;
                sim.freeSpeedMps = 0;
                st.onGameFinish?.();
              }
            }
          } else if (!st.isGameMode && sim.progressT >= 0.991) {
            sim.freeSpeedMps = 0;
            sim.manualSpeedFactor = 0;
            sim.phaseTimer = 0;
            sim.lastPhase = 'exterior';
            st.onTourPhaseChange('exterior');
          }
        } else {
          // AUTO DRIVE MODE (Solid obstacle-aware auto-driving: overtakes or yields smoothly so player NEVER clips through traffic!)
          sim.freeInitialized = false;
          sim.steerRoll = THREE.MathUtils.damp(sim.steerRoll, 0, 8, delta);

          if (st.vehicleType === 'leguna' && st.legunaStopPause) {
            effectiveSpeedT = 0;
            sim.manualSpeedFactor = 0;
            sim.laneOffset = THREE.MathUtils.damp(sim.laneOffset, -5.6, 4.5, delta);
            sim.steerYawOffset = THREE.MathUtils.damp(sim.steerYawOffset, 0, 6, delta);
          } else {
            // Pure locked-in Auto Journey: zero keyboard speed-up, slow-down, or left/right steering!
            const desiredSpeedT = vehicleCfg.simSpeedT;

            // Look ahead in our lane for any slower traffic vehicle: smoothly overtake around it OR match speed (ZERO ghosting!)
            const playerBounds = VEHICLE_BOUNDS[st.vehicleType];
            const routeLen = Math.max(100, world.routeLength);
            let blockedSpeedCapT = Infinity;
            let needOvertakeShift = 0;
            if (desiredSpeedT > 0) {
              for (let i = 0; i < world.traffic.length; i++) {
                const ag = world.traffic[i];
                if (ag.direction !== 1) continue;
                const dDist = (ag.t - sim.progressT) * routeLen;
                const minGap = playerBounds.hl + ag.halfLength + 2.6;
                if (dDist > -1.0 && dDist < minGap + 11.5) {
                  const latDiff = Math.abs(sim.laneOffset - ag.laneOffset);
                  const minLat = playerBounds.hw + ag.halfWidth + 0.55;
                  if (latDiff < minLat) {
                    // Try passing on the open side of the left carriageway (-7.2 to -1.9)
                    needOvertakeShift = ag.laneOffset < -4.2 ? 2.4 : -2.4;
                    if (dDist < minGap + 3.2) {
                      blockedSpeedCapT = Math.min(
                        blockedSpeedCapT,
                        dDist < minGap + 0.5 ? 0 : ag.speedT * 0.92
                      );
                    }
                  }
                }
              }
            }

            sim.autoOvertakeOffset = THREE.MathUtils.damp(
              sim.autoOvertakeOffset,
              needOvertakeShift,
              3.5,
              delta
            );
            effectiveSpeedT = Math.min(desiredSpeedT, blockedSpeedCapT);
            sim.manualSpeedFactor = effectiveSpeedT / vehicleCfg.simSpeedT;
            sim.progressT = THREE.MathUtils.clamp(sim.progressT + effectiveSpeedT * delta, 0.002, 0.992);

            const targetLane = THREE.MathUtils.clamp(
              vehicleCfg.laneOffset + sim.autoOvertakeOffset,
              -7.4,
              -1.8
            );
            sim.laneOffset = THREE.MathUtils.damp(sim.laneOffset, targetLane, 4.5, delta);
            sim.steerYawOffset = THREE.MathUtils.damp(sim.steerYawOffset, 0, 6, delta);

            displaySpeedKmh =
              Math.abs(effectiveSpeedT) < 0.00005
                ? 0
                : Math.round(vehicleCfg.cruiseSpeedKmh * (effectiveSpeedT / vehicleCfg.simSpeedT));

            // Trigger Dhaka Leguna stops (Leguna Stand -> Gol Chottor -> Khalpar) ONLY when riding Leguna in Auto mode!
            if (st.vehicleType === 'leguna') {
              for (const stop of LEGUNA_STOPS) {
                if (!sim.triggeredStops.has(stop.id) && sim.progressT >= stop.t) {
                  sim.triggeredStops.add(stop.id);
                  sim.progressT = stop.t;
                  effectiveSpeedT = 0;
                  displaySpeedKmh = 0;
                  sim.manualSpeedFactor = 0;
                  st.onLegunaStopReached?.(stop);
                  break;
                }
              }
            }
          }

          // Arrived right in front of House 9 ToguMogu Parenting Hub!
          if (sim.progressT >= 0.991) {
            sim.manualSpeedFactor = 0;
            sim.phaseTimer = 0;
            // Leguna passengers skip fare talk completely and step straight off together into ToguMogu Parenting Hub!
            const nextArrivalPhase: TourPhase =
              st.vehicleType === 'leguna' && st.controlMode === 'auto' ? 'entering' : 'exterior';
            if (nextArrivalPhase === 'entering' && st.vehicleType === 'leguna') {
              sim.legunaArrivalFellowCount = Math.max(2, st.legunaOccupiedExtraSeats || 4);
            }
            sim.lastPhase = nextArrivalPhase;
            st.onTourPhaseChange(nextArrivalPhase);
          }
        }
      } else {
        // Vehicle parked neatly at House 9 drop-off spot on Sonargaon Janapath Road (South carriageway)
        sim.progressT = 0.99;
        sim.manualSpeedFactor = 0;
        sim.freeSpeedMps = 0;
        sim.freeInitialized = false;
        sim.steerYawOffset = THREE.MathUtils.damp(sim.steerYawOffset, 0, 6, delta);
        sim.steerRoll = THREE.MathUtils.damp(sim.steerRoll, 0, 8, delta);
        sim.laneOffset = THREE.MathUtils.damp(sim.laneOffset, -5.8, 4.0, delta);
        sim.phaseTimer += delta;
      }

      // Compute current player world position & heading BEFORE traffic update so traffic respects player solidly!
      world.getFrameAt(sim.progressT, _pos, _tan, _right);
      const bobY =
        Math.abs(effectiveSpeedT) > 0.0001
          ? Math.sin(elapsed * (st.vehicleType === 'rickshaw' ? 14 : 18)) *
            (st.vehicleType === 'rickshaw' ? 0.025 : 0.01)
          : 0;

      if (useFreeRoam && sim.freeInitialized) {
        playerAnchor.position.set(sim.freeX, 0.03 + bobY, sim.freeZ);
      } else {
        playerAnchor.position.set(
          _pos.x + _right.x * sim.laneOffset,
          0.03 + bobY,
          _pos.z + _right.z * sim.laneOffset
        );
      }

      // 1A. ADVANCE LIVE DHAKA TRAFFIC WITH SOLID TRAFFIC-TO-TRAFFIC & TRAFFIC-TO-PLAYER SPACING (ZERO GHOSTING!)
      const routeLenM = Math.max(100, world.routeLength);
      const pBounds = VEHICLE_BOUNDS[st.vehicleType];
      for (let i = 0; i < world.traffic.length; i++) {
        const agent = world.traffic[i];
        if (agent.slowdownTimer > 0) {
          agent.slowdownTimer = Math.max(0, agent.slowdownTimer - delta);
        }

        // Check if another traffic vehicle is directly ahead in the same direction & overlapping lane
        let speedScale = agent.slowdownTimer > 0 ? 0.25 : 1;
        for (let j = 0; j < world.traffic.length; j++) {
          if (i === j) continue;
          const other = world.traffic[j];
          if (other.direction !== agent.direction) continue;
          if (Math.abs(other.laneOffset - agent.laneOffset) >= agent.halfWidth + other.halfWidth + 0.55) {
            continue;
          }
          const aheadDist = (other.t - agent.t) * agent.direction * routeLenM;
          const safeGap = agent.halfLength + other.halfLength + 2.2;
          if (aheadDist > 0 && aheadDist < safeGap + 5.5) {
            if (aheadDist <= safeGap) {
              speedScale = 0;
            } else {
              speedScale = Math.min(speedScale, (other.speedT / Math.max(0.0001, agent.speedT)) * 0.92);
            }
          }
        }

        // Also check if the player's vehicle is directly ahead in this traffic agent's path -> brake instead of passing through player!
        const dPlayerT = (sim.progressT - agent.t) * agent.direction * routeLenM;
        const playerSafeGap = agent.halfLength + pBounds.hl + 2.5;
        if (dPlayerT > 0 && dPlayerT < playerSafeGap + 6.0) {
          const agX = agent.mesh.position.x;
          const agZ = agent.mesh.position.z;
          const distToPlayer = Math.hypot(playerAnchor.position.x - agX, playerAnchor.position.z - agZ);
          if (distToPlayer < playerSafeGap + 2.5) {
            // Check lateral alignment with agent's forward heading
            const agYaw = agent.mesh.rotation.y;
            const agFx = -Math.sin(agYaw);
            const agFz = -Math.cos(agYaw);
            const agRx = Math.cos(agYaw);
            const agRz = -Math.sin(agYaw);
            const rx = playerAnchor.position.x - agX;
            const rz = playerAnchor.position.z - agZ;
            const fwdProj = rx * agFx + rz * agFz;
            const latProj = Math.abs(rx * agRx + rz * agRz);
            if (fwdProj > 0 && fwdProj < playerSafeGap + 4.5 && latProj < agent.halfWidth + pBounds.hw + 0.65) {
              speedScale = fwdProj < playerSafeGap + 0.6 ? 0 : Math.min(speedScale, 0.2);
            }
          }
        }

        agent.t += agent.direction * agent.speedT * speedScale * delta;
        if (agent.t > 0.88) agent.t = 0.03;
        if (agent.t < 0.02) agent.t = 0.87;

        world.getFrameAt(agent.t, _trafficPos, _trafficTan, _trafficRight);
        agent.mesh.position.set(
          _trafficPos.x + _trafficRight.x * agent.laneOffset,
          0.03,
          _trafficPos.z + _trafficRight.z * agent.laneOffset
        );
        const dirSign = agent.direction;
        agent.mesh.rotation.y = Math.atan2(-_trafficTan.x * dirSign, -_trafficTan.z * dirSign);

        if (Math.abs(agent.impactWobble) > 0.002) {
          agent.impactWobble = THREE.MathUtils.damp(agent.impactWobble, 0, 5.5, delta);
          agent.mesh.rotation.z = Math.sin(elapsed * 26) * agent.impactWobble;
        } else {
          agent.impactWobble = 0;
          agent.mesh.rotation.z = 0;
        }

        const tWheels = agent.mesh.userData.wheels as THREE.Object3D[] | undefined;
        if (tWheels && speedScale > 0.01) {
          for (let w = 0; w < tWheels.length; w++) {
            tWheels[w].rotation.x -= agent.speedT * speedScale * delta * 320;
          }
        }
      }

      // Hard Traffic-to-Traffic SAT overlap guard (guarantees no two traffic cars EVER clip even after route wrap!)
      for (let i = 0; i < world.traffic.length; i++) {
        const a = world.traffic[i];
        for (let j = i + 1; j < world.traffic.length; j++) {
          const b = world.traffic[j];
          if (
            testObbOverlap2D(
              a.mesh.position.x,
              a.mesh.position.z,
              a.mesh.rotation.y,
              a.halfWidth,
              a.halfLength,
              b.mesh.position.x,
              b.mesh.position.z,
              b.mesh.rotation.y,
              b.halfWidth,
              b.halfLength
            )
          ) {
            const sepT = (_satOut.depth + 0.45) / routeLenM;
            b.t = THREE.MathUtils.clamp(b.t - b.direction * sepT, 0.02, 0.88);
            world.getFrameAt(b.t, _trafficPos, _trafficTan, _trafficRight);
            b.mesh.position.set(
              _trafficPos.x + _trafficRight.x * b.laneOffset,
              0.03,
              _trafficPos.z + _trafficRight.z * b.laneOffset
            );
          }
        }
      }

      // 1B. SOLID 2D SAT COLLISION RESOLUTION FOR PLAYER VEHICLE VS ALL TRAFFIC (ZERO PASS-THROUGH IN BOTH MANUAL & AUTO!)
      if (sim.collisionCooldown > 0) {
        sim.collisionCooldown = Math.max(0, sim.collisionCooldown - delta);
      }
      if (sim.nearMissCooldown > 0) {
        sim.nearMissCooldown = Math.max(0, sim.nearMissCooldown - delta);
      }
      if (sim.reactAgentTimer > 0) {
        sim.reactAgentTimer = Math.max(0, sim.reactAgentTimer - delta);
        if (sim.reactAgentTimer <= 0) sim.lastReactAgent = null;
      }

      const currentPlayerYaw = useFreeRoam
        ? sim.freeYaw
        : Math.atan2(-_tan.x, -_tan.z) + sim.steerYawOffset;

      if (st.tourPhase === 'driving') {
        let collidedThisFrame = false;

        // 3-pass iterative solid SAT solver ensures player NEVER clips or passes through any single or grouped traffic vehicles!
        const solverPasses = useFreeRoam ? 3 : 2;
        for (let pass = 0; pass < solverPasses; pass++) {
          for (let i = 0; i < world.traffic.length; i++) {
            const agent = world.traffic[i];
            if (
              testObbOverlap2D(
                playerAnchor.position.x,
                playerAnchor.position.z,
                currentPlayerYaw,
                pBounds.hw,
                pBounds.hl,
                agent.mesh.position.x,
                agent.mesh.position.z,
                agent.mesh.rotation.y,
                agent.halfWidth,
                agent.halfLength
              )
            ) {
              collidedThisFrame = true;
              if (useFreeRoam) {
                sim.freeX += _satOut.pushX;
                sim.freeZ += _satOut.pushZ;
                playerAnchor.position.x = sim.freeX;
                playerAnchor.position.z = sim.freeZ;

                if (pass === 0 && sim.collisionCooldown <= 0) {
                  const gPhys = GAME_VEHICLE_PHYSICS[st.vehicleType];
                  const impactKmh = Math.max(
                    8,
                    Math.round((Math.abs(sim.freeSpeedMps) / gPhys.maxWorldMps) * gPhys.maxKmh)
                  );
                  const speedRatio = THREE.MathUtils.clamp(impactKmh / 48, 0.25, 1);
                  const oncomingBonus = agent.direction === -1 ? 0.22 : 0;
                  const severity = THREE.MathUtils.clamp(speedRatio + oncomingBonus, 0.28, 1);

                  // Solid physical bounce-back along impact axis (kills forward velocity into struck vehicle!)
                  const pFx = -Math.sin(sim.freeYaw);
                  const pFz = -Math.cos(sim.freeYaw);
                  const hitHeadOn = pFx * _satOut.nx + pFz * _satOut.nz;
                  if (hitHeadOn < -0.25 && sim.freeSpeedMps > 0.5) {
                    sim.freeSpeedMps = -Math.min(4.2, sim.freeSpeedMps * 0.28 + 1.1);
                  } else if (hitHeadOn > 0.25 && sim.freeSpeedMps < -0.5) {
                    sim.freeSpeedMps = Math.min(2.5, Math.abs(sim.freeSpeedMps) * 0.35 + 0.8);
                  } else {
                    sim.freeSpeedMps *= 0.58;
                  }

                  sim.cameraShake = THREE.MathUtils.clamp(0.28 + severity * 0.62, 0.26, 0.9);
                  sim.impactPitch = (hitHeadOn < 0 ? 1 : -1) * (0.055 + severity * 0.065);
                  sim.impactRoll = (_satOut.nx >= 0 ? 1 : -1) * (0.065 + severity * 0.075);
                  agent.impactWobble = (_satOut.nx >= 0 ? -1 : 1) * (0.14 + severity * 0.12);
                  agent.slowdownTimer = 1.75;
                  sim.collisionCooldown = 0.68;
                  sim.nearMissCooldown = 2.0;
                  sim.lastReactAgent = agent;
                  sim.reactAgentTimer = 3.6;

                  st.onVehicleCollision?.({
                    speedKmh: impactKmh,
                    severity,
                    hitVehicleKind: agent.kind,
                  });
                }
              } else {
                // Auto-drive hard safety push-out so auto vehicle NEVER clips through traffic!
                const pushLat = _satOut.pushX * _right.x + _satOut.pushZ * _right.z;
                const pushAlong = _satOut.pushX * _tan.x + _satOut.pushZ * _tan.z;
                sim.laneOffset = THREE.MathUtils.clamp(sim.laneOffset + pushLat, -7.6, -1.6);
                sim.progressT = THREE.MathUtils.clamp(
                  sim.progressT + pushAlong / routeLenM,
                  0.002,
                  0.992
                );
                world.getFrameAt(sim.progressT, _pos, _tan, _right);
                playerAnchor.position.set(
                  _pos.x + _right.x * sim.laneOffset,
                  0.03 + bobY,
                  _pos.z + _right.z * sim.laneOffset
                );
              }
            }
          }
          // After each traffic SAT push-out in Free-Roam, re-enforce strict road/divider containment so traffic NEVER shoves player off-road or over a divider!
          if (useFreeRoam && collidedThisFrame) {
            const clampedAfterTraffic = resolveStrictRoadAndObstacles(
              roadColliders,
              sim.freeX,
              sim.freeZ,
              sim.freeYaw,
              pBounds.hw,
              pBounds.hl
            );
            sim.freeX = clampedAfterTraffic.x;
            sim.freeZ = clampedAfterTraffic.z;
            playerAnchor.position.x = sim.freeX;
            playerAnchor.position.z = sim.freeZ;
          }
        }

        // Near-miss close-shave detection in Manual/Game Mode ("আরে মামা, আরেকটু হলেই তো লাগায় দিতেন!")
        if (
          useFreeRoam &&
          !collidedThisFrame &&
          sim.nearMissCooldown <= 0 &&
          sim.collisionCooldown <= 0 &&
          Math.abs(sim.freeSpeedMps) > 4.2
        ) {
          for (let i = 0; i < world.traffic.length; i++) {
            const agent = world.traffic[i];
            if (
              testObbOverlap2D(
                playerAnchor.position.x,
                playerAnchor.position.z,
                currentPlayerYaw,
                pBounds.hw + 0.82,
                pBounds.hl + 1.05,
                agent.mesh.position.x,
                agent.mesh.position.z,
                agent.mesh.rotation.y,
                agent.halfWidth,
                agent.halfLength
              )
            ) {
              sim.nearMissCooldown = 3.6;
              sim.lastReactAgent = agent;
              sim.reactAgentTimer = 3.4;
              const gPhys = GAME_VEHICLE_PHYSICS[st.vehicleType];
              const speedKmh = Math.round(
                (Math.abs(sim.freeSpeedMps) / gPhys.maxWorldMps) * gPhys.maxKmh
              );
              st.onVehicleNearMiss?.({ speedKmh, hitVehicleKind: agent.kind });
              break;
            }
          }
        }
      }

      sim.impactPitch = THREE.MathUtils.damp(sim.impactPitch, 0, 7.5, delta);
      sim.impactRoll = THREE.MathUtils.damp(sim.impactRoll, 0, 7.5, delta);
      sim.cameraShake = THREE.MathUtils.damp(sim.cameraShake, 0, 6.2, delta);

      const targetYaw = currentPlayerYaw;
      let yawDiff = targetYaw - playerAnchor.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      playerAnchor.rotation.y += yawDiff * (1 - Math.exp(-(useFreeRoam ? 14 : 8) * delta));
      playerAnchor.rotation.x = sim.impactPitch;
      playerAnchor.rotation.z = sim.impactRoll + sim.steerRoll;

      // Dynamic Metro-Exit staging: Pull Rickshaw & Leguna visibly right in front of the passenger when user clicks "টগুমগু প্যারেন্টিং হাবে যান"!
      if (st.tourPhase === 'metro_exit') {
        if (st.metroMenuStep === 'game_vehicles') {
          standbyLeguna.visible = false;
          standbyRickshaw.visible = false;
        } else {
          standbyLeguna.visible = st.vehicleType !== 'leguna';
          standbyRickshaw.visible = st.vehicleType !== 'rickshaw';
          const pullUp = st.metroMenuStep === 'hub_vehicles';
          const targetLegunaZ = pullUp ? -9.2 : -15.6;
          const targetLegunaX = pullUp ? -7.6 : -8.3;
          const targetRickshawZ = pullUp ? -8.8 : -14.8;
          const targetRickshawX = pullUp ? -7.9 : -8.5;

          const prevLegZ = standbyLeguna.position.z;
          standbyLeguna.position.x = THREE.MathUtils.damp(standbyLeguna.position.x, targetLegunaX, 3.6, delta);
          standbyLeguna.position.z = THREE.MathUtils.damp(standbyLeguna.position.z, targetLegunaZ, 3.6, delta);
          const legMove = standbyLeguna.position.z - prevLegZ;
          const legWheels = standbyLeguna.userData.wheels as THREE.Object3D[] | undefined;
          if (legWheels && Math.abs(legMove) > 0.0005) {
            for (let w = 0; w < legWheels.length; w++) legWheels[w].rotation.x -= legMove * 1.4;
          }

          const prevRickZ = standbyRickshaw.position.z;
          standbyRickshaw.position.x = THREE.MathUtils.damp(standbyRickshaw.position.x, targetRickshawX, 3.6, delta);
          standbyRickshaw.position.z = THREE.MathUtils.damp(standbyRickshaw.position.z, targetRickshawZ, 3.6, delta);
          const rickMove = standbyRickshaw.position.z - prevRickZ;
          const rickWheels = standbyRickshaw.userData.wheels as THREE.Object3D[] | undefined;
          if (rickWheels && Math.abs(rickMove) > 0.0005) {
            for (let w = 0; w < rickWheels.length; w++) rickWheels[w].rotation.x -= rickMove * 1.4;
          }
        }
      } else if (st.isGameMode) {
        // Never leave non-solid metro-exit staging vehicles sitting on the street during Game Mode
        standbyLeguna.visible = false;
        standbyRickshaw.visible = false;
      }

      const wheels = currentVehicleMesh.userData.wheels as THREE.Object3D[] | undefined;
      if (wheels && Math.abs(effectiveSpeedT) > 0.0001) {
        const spin = effectiveSpeedT * delta * 360;
        for (let i = 0; i < wheels.length; i++) {
          wheels[i].rotation.x -= spin;
        }
      }

      // Animate Dhaka Leguna Helper waving/beckoning passengers from the rear footboard whenever he shouts, or receiving ৳10 note!
      const helperArm = currentVehicleMesh.userData.helperArm as THREE.Object3D | undefined;
      if (helperArm) {
        if (st.vehicleType === 'leguna' && st.tourPhase === 'leguna_fare' && st.legunaHandingCash) {
          // Reaching out to accept the pink ৳10 note from the passenger
          helperArm.rotation.z = THREE.MathUtils.damp(helperArm.rotation.z, 0.55, 10, delta);
          helperArm.rotation.x = THREE.MathUtils.damp(helperArm.rotation.x, -1.05, 10, delta);
        } else if (st.vehicleType === 'leguna' && st.activeDialogueSpeaker === 'helper') {
          const waveZ = 1.95 + Math.sin(elapsed * 13.5) * 0.42;
          const waveX = -0.35 + Math.cos(elapsed * 9.0) * 0.2;
          helperArm.rotation.z = THREE.MathUtils.damp(helperArm.rotation.z, waveZ, 12, delta);
          helperArm.rotation.x = THREE.MathUtils.damp(helperArm.rotation.x, waveX, 10, delta);
        } else {
          helperArm.rotation.z = THREE.MathUtils.damp(helperArm.rotation.z, 0.14 + Math.sin(elapsed * 2.8) * 0.05, 7, delta);
          helperArm.rotation.x = THREE.MathUtils.damp(helperArm.rotation.x, 0, 7, delta);
        }
      }

      // Sync extra seated Leguna bench passengers (hide once everyone disembarks at ToguMogu Hub!)
      const legunaEveryoneOff =
        st.vehicleType === 'leguna' &&
        (st.tourPhase === 'leguna_fare' ||
          st.tourPhase === 'entering' ||
          st.tourPhase === 'interior' ||
          st.tourPhase === 'exterior');
      const extraSeats = currentVehicleMesh.userData.extraSeatPassengers as THREE.Group[] | undefined;
      if (extraSeats) {
        const visibleSeats =
          st.vehicleType === 'leguna' && !legunaEveryoneOff ? st.legunaOccupiedExtraSeats : 0;
        for (let sIdx = 0; sIdx < extraSeats.length; sIdx++) {
          extraSeats[sIdx].visible = sIdx < visibleSeats;
        }
      }

      // Animate roadside boarding/alighting crowds at Dhaka stops + ALL Leguna passengers disembarking & entering ToguMogu Parenting Hub!
      const activeStopAct = st.legunaStopActivity;
      const legunaRearX = playerAnchor.position.x - _tan.x * 2.35;
      const legunaRearZ = playerAnchor.position.z - _tan.z * 2.35;
      if (activeStopAct && st.vehicleType === 'leguna' && st.tourPhase === 'driving') {
        const slots = stopCrowdMap.get(activeStopAct.stopId);
        if (activeStopAct.stage === 'boarding' && slots) {
          const u = THREE.MathUtils.clamp(activeStopAct.progress01, 0, 1);
          for (let k = 0; k < slots.length; k++) {
            const slot = slots[k];
            const sub = THREE.MathUtils.clamp((u - k * 0.16) / 0.84, 0, 1);
            if (sub >= 0.98) {
              slot.boarded = true;
              slot.mesh.visible = false;
            } else {
              slot.mesh.visible = true;
              slot.mesh.position.set(
                THREE.MathUtils.lerp(slot.homePos.x, legunaRearX, sub),
                THREE.MathUtils.lerp(0.08, 0.42, Math.max(0, (sub - 0.72) / 0.28)),
                THREE.MathUtils.lerp(slot.homePos.z, legunaRearZ, sub)
              );
              slot.mesh.rotation.y = Math.atan2(legunaRearX - slot.homePos.x, legunaRearZ - slot.homePos.z);
              const lLeg = slot.mesh.userData.leftLeg as THREE.Object3D | undefined;
              const rLeg = slot.mesh.userData.rightLeg as THREE.Object3D | undefined;
              if (lLeg && rLeg) {
                const swing = Math.sin(elapsed * 10 + k * 1.4) * 0.5;
                lLeg.rotation.x = swing;
                rLeg.rotation.x = -swing;
              }
            }
          }
        }
        if (activeStopAct.stage === 'alighting') {
          const u = THREE.MathUtils.clamp(activeStopAct.progress01, 0, 1);
          for (let k = 0; k < alightingActors.length; k++) {
            const actor = alightingActors[k];
            if (k >= 2) {
              actor.visible = false;
              continue;
            }
            const sub = THREE.MathUtils.clamp((u - k * 0.14) / 0.86, 0, 1);
            const curbX = _pos.x + _right.x * (-9.3 - k * 0.6) + _tan.x * (k * 1.1 + 0.8);
            const curbZ = _pos.z + _right.z * (-9.3 - k * 0.6) + _tan.z * (k * 1.1 + 0.8);
            actor.visible = true;
            actor.position.set(
              THREE.MathUtils.lerp(legunaRearX, curbX, sub),
              THREE.MathUtils.lerp(0.42, 0.08, Math.min(1, sub * 3.2)),
              THREE.MathUtils.lerp(legunaRearZ, curbZ, sub)
            );
            actor.rotation.y = Math.atan2(curbX - legunaRearX, curbZ - legunaRearZ);
            const lLeg = actor.userData.leftLeg as THREE.Object3D | undefined;
            const rLeg = actor.userData.rightLeg as THREE.Object3D | undefined;
            if (lLeg && rLeg) {
              const swing = sub < 0.96 ? Math.sin(elapsed * 9.5 + k) * 0.48 : 0;
              lLeg.rotation.x = swing;
              rLeg.rotation.x = -swing;
            }
          }
        } else {
          for (const actor of alightingActors) actor.visible = false;
        }
      } else if (
        st.vehicleType === 'leguna' &&
        (st.tourPhase === 'leguna_fare' ||
          st.tourPhase === 'entering' ||
          st.tourPhase === 'interior')
      ) {
        // ALL FELLOW LEGUNA PASSENGERS STEP OFF AT TOGUMOGU HUB, CLIMB THE MARBLE STEPS, AND ENTER THE SHOP TOGETHER!
        const fellowCount = Math.min(
          alightingActors.length,
          Math.max(2, sim.legunaArrivalFellowCount || st.legunaOccupiedExtraSeats || 4)
        );
        const wp = hubAnchors.walkPath;
        const shopBrowseSpots: { x: number; y: number; z: number; lx: number; lz: number }[] = [
          {
            x: hubAnchors.commuterSpots.playzone.pos.x + 1.15,
            y: hubAnchors.commuterSpots.playzone.pos.y,
            z: hubAnchors.commuterSpots.playzone.pos.z + 1.05,
            lx: hubAnchors.commuterSpots.playzone.look.x,
            lz: hubAnchors.commuterSpots.playzone.look.z,
          },
          {
            x: hubAnchors.commuterSpots.lounge.pos.x - 1.1,
            y: hubAnchors.commuterSpots.lounge.pos.y,
            z: hubAnchors.commuterSpots.lounge.pos.z + 1.0,
            lx: hubAnchors.commuterSpots.lounge.look.x,
            lz: hubAnchors.commuterSpots.lounge.look.z,
          },
          {
            x: hubAnchors.commuterSpots.shop.pos.x + 1.45,
            y: hubAnchors.commuterSpots.shop.pos.y,
            z: hubAnchors.commuterSpots.shop.pos.z + 0.9,
            lx: hubAnchors.commuterSpots.shop.look.x,
            lz: hubAnchors.commuterSpots.shop.look.z,
          },
          {
            x: hubAnchors.commuterSpots.lobby.pos.x - 2.1,
            y: hubAnchors.commuterSpots.lobby.pos.y,
            z: hubAnchors.commuterSpots.lobby.pos.z + 0.55,
            lx: hubAnchors.commuterSpots.lobby.look.x,
            lz: hubAnchors.commuterSpots.lobby.look.z,
          },
        ];

        for (let k = 0; k < alightingActors.length; k++) {
          const actor = alightingActors[k];
          if (k >= fellowCount) {
            actor.visible = false;
            continue;
          }
          actor.visible = true;
          const lLeg = actor.userData.leftLeg as THREE.Object3D | undefined;
          const rLeg = actor.userData.rightLeg as THREE.Object3D | undefined;
          const lArm = actor.userData.leftArm as THREE.Object3D | undefined;
          const rArm = actor.userData.rightArm as THREE.Object3D | undefined;

          if (st.tourPhase === 'leguna_fare') {
            // Fellow passengers step down right behind our commuter and gather on the sidewalk facing ToguMogu Hub
            const delay = 0.22 + k * 0.28;
            const sub = THREE.MathUtils.clamp((sim.phaseTimer - delay) / 1.35, 0, 1);
            const gatherX = wp.curb.x + (k - 1.5) * 1.05;
            const gatherZ = wp.curb.z - 1.5 - (k % 2) * 0.65;
            actor.position.set(
              THREE.MathUtils.lerp(legunaRearX, gatherX, sub),
              THREE.MathUtils.lerp(0.45, 0.04, Math.min(1, sub * 3.0)),
              THREE.MathUtils.lerp(legunaRearZ, gatherZ, sub)
            );
            const faceTargetX = sub < 0.96 ? gatherX : wp.midLanding.x;
            const faceTargetZ = sub < 0.96 ? gatherZ : wp.midLanding.z;
            actor.rotation.y = Math.atan2(
              faceTargetX - actor.position.x,
              faceTargetZ - actor.position.z
            );
            const swing = sub > 0 && sub < 0.96 ? Math.sin(elapsed * 9.0 + k * 1.3) * 0.45 : 0;
            if (lLeg && rLeg) {
              lLeg.rotation.x = swing;
              rLeg.rotation.x = -swing;
            }
            if (lArm && rArm) {
              lArm.rotation.x = -swing * 0.6;
              rArm.rotation.x = swing * 0.6;
            }
          } else if (st.tourPhase === 'entering') {
            // Direct step-down from the rear of the parked Leguna -> climb granite & marble steps -> walk straight into ToguMogu Hub!
            const tF = Math.max(0, sim.phaseTimer - (0.32 + k * 0.36));
            const laneShift = (k - 1.5) * 0.48;
            const browseTarget = shopBrowseSpots[k % shopBrowseSpots.length];
            const startX = sim.cameFromLegunaFare
              ? wp.curb.x + (k - 1.5) * 1.05
              : legunaRearX + (k - 1.5) * 0.28;
            const startZ = sim.cameFromLegunaFare
              ? wp.curb.z - 1.5 - (k % 2) * 0.65
              : legunaRearZ + (k % 2) * 0.25;
            const startY = sim.cameFromLegunaFare ? 0.04 : 0.44;

            let walking = true;
            if (tF < 1.45) {
              const sub = THREE.MathUtils.smoothstep(tF / 1.45, 0, 1);
              _walkFrom.set(startX, startY, startZ);
              _walkTo.set(wp.curb.x + laneShift, wp.curb.y, wp.curb.z);
              actor.position.lerpVectors(_walkFrom, _walkTo, sub);
              actor.position.y = THREE.MathUtils.lerp(startY, wp.curb.y, Math.min(1, sub * 2.4));
              actor.rotation.y = Math.atan2(_walkTo.x - _walkFrom.x, _walkTo.z - _walkFrom.z);
            } else if (tF < 2.45) {
              const sub = THREE.MathUtils.clamp((tF - 1.45) / 1.0, 0, 1);
              _walkFrom.set(wp.curb.x + laneShift, wp.curb.y, wp.curb.z);
              _walkTo.set(wp.midLanding.x + laneShift * 0.7, wp.midLanding.y, wp.midLanding.z);
              actor.position.lerpVectors(_walkFrom, _walkTo, sub);
              actor.rotation.y = Math.atan2(_walkTo.x - _walkFrom.x, _walkTo.z - _walkFrom.z);
            } else if (tF < 3.45) {
              const sub = THREE.MathUtils.clamp((tF - 2.45) / 1.0, 0, 1);
              _walkFrom.set(wp.midLanding.x + laneShift * 0.7, wp.midLanding.y, wp.midLanding.z);
              _walkTo.set(wp.porch.x + laneShift * 0.55, wp.porch.y, wp.porch.z);
              actor.position.lerpVectors(_walkFrom, _walkTo, sub);
              actor.rotation.y = Math.atan2(_walkTo.x - _walkFrom.x, _walkTo.z - _walkFrom.z);
            } else if (tF < 5.05) {
              const sub = THREE.MathUtils.smoothstep((tF - 3.45) / 1.6, 0, 1);
              _walkFrom.set(wp.porch.x + laneShift * 0.55, wp.porch.y, wp.porch.z);
              _walkTo.set(browseTarget.x, browseTarget.y, browseTarget.z);
              actor.position.lerpVectors(_walkFrom, _walkTo, sub);
              actor.rotation.y = Math.atan2(_walkTo.x - _walkFrom.x, _walkTo.z - _walkFrom.z);
            } else {
              walking = false;
              actor.position.set(browseTarget.x, browseTarget.y, browseTarget.z);
              actor.rotation.y = Math.atan2(
                browseTarget.lx - browseTarget.x,
                browseTarget.lz - browseTarget.z
              );
            }
            const swing = walking && tF > 0 ? Math.sin(elapsed * 9.0 + k * 1.4) * 0.48 : 0;
            if (lLeg && rLeg) {
              lLeg.rotation.x = swing;
              rLeg.rotation.x = -swing;
            }
            if (lArm && rArm) {
              lArm.rotation.x = -swing * 0.65;
              rArm.rotation.x = swing * 0.65;
            }
          } else {
            // Inside ToguMogu Parenting Hub: fellow Leguna passengers happily browse shelves across the shop!
            const browseTarget = shopBrowseSpots[k % shopBrowseSpots.length];
            actor.position.set(browseTarget.x, browseTarget.y, browseTarget.z);
            const lookYaw = Math.atan2(
              browseTarget.lx - browseTarget.x,
              browseTarget.lz - browseTarget.z
            );
            actor.rotation.y = lookYaw + Math.sin(elapsed * 0.8 + k * 1.7) * 0.14;
            if (lLeg && rLeg) {
              lLeg.rotation.x = 0;
              rLeg.rotation.x = 0;
            }
            if (lArm && rArm) {
              lArm.rotation.x = 0.05 * Math.sin(elapsed * 2 + k);
              rArm.rotation.x = -0.18 + 0.08 * Math.sin(elapsed * 1.7 + k);
            }
          }
        }
      } else {
        for (const actor of alightingActors) actor.visible = false;
      }

      // 1B. ANIMATE ARTICULATED 3D COMMUTER DESCENDING METRO STAIRS, BOARDING, PAYING ৳10 LEGUNA FARE & SHOPPING WITH BASKET
      const seatedPass = currentVehicleMesh.userData.seatedPassenger as THREE.Object3D | undefined;
      const bodyGrp = commuterMesh.userData.bodyGroup as THREE.Object3D;
      const leftArm = commuterMesh.userData.leftArm as THREE.Object3D;
      const rightArm = commuterMesh.userData.rightArm as THREE.Object3D;
      const leftLeg = commuterMesh.userData.leftLeg as THREE.Object3D;
      const rightLeg = commuterMesh.userData.rightLeg as THREE.Object3D;
      const shoppingBasket = commuterMesh.userData.shoppingBasket as THREE.Object3D | undefined;
      const basketDiaper = commuterMesh.userData.basketDiaper as THREE.Object3D | undefined;
      const basketBook = commuterMesh.userData.basketBook as THREE.Object3D | undefined;
      const basketToy = commuterMesh.userData.basketToy as THREE.Object3D | undefined;
      const takaNote = commuterMesh.userData.takaNote as THREE.Object3D | undefined;

      const holdingBasket =
        st.tourPhase === 'interior' || (st.tourPhase === 'entering' && sim.phaseTimer >= 4.4);
      if (shoppingBasket) {
        shoppingBasket.visible = holdingBasket;
      }
      if (basketDiaper) basketDiaper.visible = Boolean(st.basketItems?.diapers);
      if (basketBook) basketBook.visible = Boolean(st.basketItems?.books);
      if (basketToy) basketToy.visible = Boolean(st.basketItems?.toys);
      if (takaNote) {
        takaNote.visible =
          (st.tourPhase === 'leguna_fare' && Boolean(st.legunaHandingCash)) ||
          (st.tourPhase === 'interior' && Boolean(st.isCheckingOut));
      }

      const setCommuterPose = (phase: number, amp: number, idle = false, withBasket = false) => {
        if (idle) {
          leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, delta);
          rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, delta);
          leftArm.rotation.x = THREE.MathUtils.damp(
            leftArm.rotation.x,
            withBasket ? -0.34 + 0.03 * Math.sin(elapsed * 2.1) : 0.04 * Math.sin(elapsed * 2.2),
            7,
            delta
          );
          rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.04 * Math.sin(elapsed * 2.2), 6, delta);
          bodyGrp.position.y = 0.92 + Math.sin(elapsed * 2.4) * 0.012;
        } else {
          const swing = Math.sin(phase) * amp;
          leftLeg.rotation.x = swing;
          rightLeg.rotation.x = -swing;
          leftArm.rotation.x = withBasket ? -0.32 - swing * 0.22 : -swing * 0.72;
          rightArm.rotation.x = swing * 0.72;
          bodyGrp.position.y = 0.92 + Math.abs(Math.sin(phase)) * 0.045;
        }
      };

      const talkX = playerAnchor.position.x - 1.65;
      const talkZ = playerAnchor.position.z - 0.85;
      const driverX = playerAnchor.position.x;
      const driverZ = playerAnchor.position.z - 0.95;

      if (st.tourPhase === 'metro_exit') {
        commuterMesh.visible = true;
        commuterMesh.scale.setScalar(1);
        if (seatedPass) seatedPass.visible = false;

        if (sim.phaseTimer < 2.2) {
          // Walking step-by-step DOWN the left green-canopy Metro Exit Staircase!
          const u = THREE.MathUtils.clamp(sim.phaseTimer / 2.2, 0, 1);
          const cx = -15.2;
          const cz = THREE.MathUtils.lerp(-25.2, -11.4, u);
          const cy = THREE.MathUtils.lerp(5.45, 0.25, u) + Math.abs(Math.sin(sim.phaseTimer * 9.5)) * 0.04;
          commuterMesh.position.set(cx, cy, cz);
          commuterMesh.rotation.y = 0; // facing +Z down the stairs
          setCommuterPose(sim.phaseTimer * 8.4, 0.54, false);
        } else if (sim.phaseTimer < 3.45) {
          // Walking off the stairs across the Metro plaza toward the curb — then WAIT for user choice ("টগুমগু প্যারেন্টিং হাবে যান" or "গেম খেলুন")!
          const u = THREE.MathUtils.smoothstep((sim.phaseTimer - 2.2) / 1.25, 0, 1);
          const standX = talkX - 1.05;
          const standZ = talkZ - 0.6;
          const cx = THREE.MathUtils.lerp(-15.2, standX, u);
          const cz = THREE.MathUtils.lerp(-11.4, standZ, u);
          const cy = u < 0.65 ? 0.24 : THREE.MathUtils.lerp(0.24, 0.04, (u - 0.65) / 0.35);
          commuterMesh.position.set(cx, cy, cz);
          const walkYaw = Math.atan2(standX - -15.2, standZ - -11.4);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, walkYaw, 7.5, delta);
          setCommuterPose(sim.phaseTimer * 8.4, 0.52, false);
        } else {
          // Standing calmly at the Metro exit curb waiting for the user to tap "টগুমগু প্যারেন্টিং হাবে যান" or "গেম খেলুন"
          const standX = st.metroMenuStep === 'hub_vehicles' ? talkX - 0.35 : talkX - 1.05;
          const standZ = st.metroMenuStep === 'hub_vehicles' ? talkZ - 0.2 : talkZ - 0.6;
          commuterMesh.position.x = THREE.MathUtils.damp(commuterMesh.position.x, standX, 5.5, delta);
          commuterMesh.position.y = THREE.MathUtils.damp(commuterMesh.position.y, 0.04, 6, delta);
          commuterMesh.position.z = THREE.MathUtils.damp(commuterMesh.position.z, standZ, 5.5, delta);
          const lookTargetX = st.metroMenuStep === 'hub_vehicles' ? -7.8 : driverX;
          const lookTargetZ = st.metroMenuStep === 'hub_vehicles' ? -6.5 : driverZ;
          const lookYaw = Math.atan2(lookTargetX - commuterMesh.position.x, lookTargetZ - commuterMesh.position.z);
          let diffYaw = lookYaw - commuterMesh.rotation.y;
          while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
          while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
          commuterMesh.rotation.y += diffYaw * (1 - Math.exp(-7 * delta));
          setCommuterPose(0, 0, true);
        }
        sim.commuterPos.copy(commuterMesh.position);
      } else if (st.tourPhase === 'negotiating') {
        // Passenger stands right beside the Driver having the Bangla fare conversation ("ওই মামা... চলেন... কত?... ৪০ টাকা।")
        commuterMesh.visible = true;
        commuterMesh.scale.setScalar(1);
        if (seatedPass) seatedPass.visible = false;

        commuterMesh.position.x = THREE.MathUtils.damp(commuterMesh.position.x, talkX, 7, delta);
        commuterMesh.position.y = THREE.MathUtils.damp(commuterMesh.position.y, 0.04, 7, delta);
        commuterMesh.position.z = THREE.MathUtils.damp(commuterMesh.position.z, talkZ, 7, delta);

        const lookDriverYaw = Math.atan2(driverX - talkX, driverZ - talkZ);
        let diffYaw = lookDriverYaw - commuterMesh.rotation.y;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        commuterMesh.rotation.y += diffYaw * (1 - Math.exp(-8 * delta));

        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, delta);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, delta);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0.05 * Math.sin(elapsed * 2.4), 6, delta);

        if (st.activeDialogueSpeaker === 'passenger') {
          // Natural Dhaka hailing / asking hand gesture while speaking to the driver
          const gestureAngle = -1.12 + Math.sin(elapsed * 5.6) * 0.16;
          rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, gestureAngle, 9, delta);
          bodyGrp.position.y = 0.92 + Math.sin(elapsed * 4.5) * 0.018;
        } else {
          // Listening attentively while the driver replies
          rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.08 + Math.sin(elapsed * 2.2) * 0.04, 6, delta);
          bodyGrp.position.y = 0.92 + Math.sin(elapsed * 2.4) * 0.012;
        }
        sim.commuterPos.copy(commuterMesh.position);
      } else if (st.tourPhase === 'boarding') {
        if (!sim.boardingCaptured) {
          sim.boardingCaptured = true;
          sim.boardStartPos.copy(sim.commuterPos);
          // If user clicked immediately while passenger was still high on stairs, start briskly from foot of stairs
          if (sim.boardStartPos.y > 0.6) {
            sim.boardStartPos.set(-14.6, 0.24, -10.8);
          }
        }

        const isLeguna = st.vehicleType === 'leguna';
        const doorX = isLeguna ? playerAnchor.position.x - 0.55 : playerAnchor.position.x - 1.05;
        const doorZ = isLeguna ? playerAnchor.position.z + 2.3 : playerAnchor.position.z + 0.55;
        const seatX = playerAnchor.position.x;
        const seatZ = isLeguna ? playerAnchor.position.z + 0.95 : playerAnchor.position.z + 0.58;
        const seatY = isLeguna ? 0.58 : 0.46;

        const walkDist = Math.hypot(doorX - sim.boardStartPos.x, doorZ - sim.boardStartPos.z);
        const walkDur = THREE.MathUtils.clamp(walkDist / 3.4, 0.75, 1.55);
        const climbEnd = walkDur + 0.44;
        const departTime = climbEnd + 0.32;

        if (sim.phaseTimer < walkDur) {
          // Walking around to the Rickshaw seat / Leguna rear entry!
          commuterMesh.visible = true;
          commuterMesh.scale.setScalar(1);
          if (seatedPass) seatedPass.visible = false;
          const u = THREE.MathUtils.smoothstep(sim.phaseTimer / walkDur, 0, 1);
          const cx = THREE.MathUtils.lerp(sim.boardStartPos.x, doorX, u);
          const cz = THREE.MathUtils.lerp(sim.boardStartPos.z, doorZ, u);
          const cy = THREE.MathUtils.lerp(sim.boardStartPos.y, 0.04, u);
          commuterMesh.position.set(cx, cy, cz);
          const faceYaw = Math.atan2(doorX - sim.boardStartPos.x, doorZ - sim.boardStartPos.z);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
          setCommuterPose(sim.phaseTimer * 9.5, 0.54, false);
        } else if (sim.phaseTimer < climbEnd) {
          // Stepping up and climbing onto the Rickshaw seat / Leguna rear bench!
          commuterMesh.visible = true;
          const sub = THREE.MathUtils.clamp((sim.phaseTimer - walkDur) / 0.44, 0, 1);
          const cx = THREE.MathUtils.lerp(doorX, seatX, sub);
          const cz = THREE.MathUtils.lerp(doorZ, seatZ, sub);
          const cy = THREE.MathUtils.lerp(0.04, seatY, sub) + Math.sin(sub * Math.PI) * 0.22;
          commuterMesh.position.set(cx, cy, cz);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, playerAnchor.rotation.y + Math.PI, 8, delta);
          commuterMesh.scale.setScalar(1 - sub * 0.35);
          setCommuterPose(sim.phaseTimer * 6.0, 0.32, false);
          if (seatedPass) seatedPass.visible = sub > 0.78;
        } else {
          // Seated inside the Rickshaw / Leguna — ready to roll!
          commuterMesh.visible = false;
          if (seatedPass) seatedPass.visible = true;
        }

        if (sim.phaseTimer >= departTime) {
          sim.phaseTimer = 0;
          sim.lastPhase = 'driving';
          st.onTourPhaseChange('driving');
        }
      } else if (st.tourPhase === 'leguna_fare') {
        // LEGUNA ARRIVAL AT TOGUMOGU HUB: Passenger steps off the rear of the Leguna, asks "মামা, কত?" -> Helper says "দশ টাকা দেন।" -> hands pink ৳10 note!
        if (seatedPass) seatedPass.visible = false;
        commuterMesh.visible = true;
        commuterMesh.scale.setScalar(1);

        const standX = playerAnchor.position.x - _tan.x * 3.05 - _right.x * 0.95;
        const standZ = playerAnchor.position.z - _tan.z * 3.05 - _right.z * 0.95;
        const helperWorldX = playerAnchor.position.x - _tan.x * 2.08 + _right.x * 0.45;
        const helperWorldZ = playerAnchor.position.z - _tan.z * 2.08 + _right.z * 0.45;

        if (sim.phaseTimer < 0.72) {
          const sub = THREE.MathUtils.smoothstep(sim.phaseTimer / 0.72, 0, 1);
          const startX = playerAnchor.position.x - _tan.x * 1.8;
          const startZ = playerAnchor.position.z - _tan.z * 1.8;
          commuterMesh.position.set(
            THREE.MathUtils.lerp(startX, standX, sub),
            THREE.MathUtils.lerp(0.55, 0.04, sub) + Math.sin(sub * Math.PI) * 0.14,
            THREE.MathUtils.lerp(startZ, standZ, sub)
          );
          setCommuterPose(sim.phaseTimer * 7.5, 0.35, false);
        } else {
          commuterMesh.position.x = THREE.MathUtils.damp(commuterMesh.position.x, standX, 8, delta);
          commuterMesh.position.y = THREE.MathUtils.damp(commuterMesh.position.y, 0.04, 8, delta);
          commuterMesh.position.z = THREE.MathUtils.damp(commuterMesh.position.z, standZ, 8, delta);
          setCommuterPose(0, 0, true);
        }

        const faceHelperYaw = Math.atan2(helperWorldX - standX, helperWorldZ - standZ);
        let diffYaw = faceHelperYaw - commuterMesh.rotation.y;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        commuterMesh.rotation.y += diffYaw * (1 - Math.exp(-9 * delta));

        if (st.legunaHandingCash) {
          // Reaching forward with pink ৳10 banknote in right hand to pay the Leguna Helper!
          rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -1.24, 10, delta);
        } else if (st.activeDialogueSpeaker === 'passenger') {
          rightArm.rotation.x = THREE.MathUtils.damp(
            rightArm.rotation.x,
            -0.95 + Math.sin(elapsed * 5.2) * 0.14,
            9,
            delta
          );
        }
        sim.commuterPos.copy(commuterMesh.position);
      } else if (st.tourPhase === 'entering') {
        // ARRIVAL AT TOGUMOGU HUB: Commuter steps down from Rickshaw/Leguna/Car/CNG/Bus -> walks across sidewalk -> climbs granite & marble steps -> enters open glass doors!
        if (seatedPass) seatedPass.visible = false;
        commuterMesh.visible = true;

        // Compute Hub-facing exit side of whichever vehicle the user arrived in
        _exitDir.subVectors(hubAnchors.walkPath.curb, playerAnchor.position);
        _exitDir.y = 0;
        if (_exitDir.lengthSq() < 0.001) _exitDir.set(0, 0, 1);
        else _exitDir.normalize();

        const isLeguna = st.vehicleType === 'leguna';
        const isBus = st.vehicleType === 'bus';
        const seatStartX = sim.cameFromLegunaFare
          ? sim.commuterPos.x
          : playerAnchor.position.x + (isLeguna ? 0.8 : 0);
        const seatStartZ = sim.cameFromLegunaFare ? sim.commuterPos.z : playerAnchor.position.z;
        const seatStartY = sim.cameFromLegunaFare ? 0.04 : isBus ? 0.95 : isLeguna ? 0.58 : 0.48;
        const stepOutDist = isBus ? 1.85 : st.vehicleType === 'car' ? 1.45 : 1.25;
        const exitGroundX = sim.cameFromLegunaFare
          ? sim.commuterPos.x
          : playerAnchor.position.x + _exitDir.x * stepOutDist;
        const exitGroundZ = sim.cameFromLegunaFare
          ? sim.commuterPos.z
          : playerAnchor.position.z + _exitDir.z * stepOutDist;

        const wp = hubAnchors.walkPath;
        const t = sim.phaseTimer;

        if (t < 0.95 && !sim.cameFromLegunaFare) {
          // Step 1: Stepping down from the parked vehicle onto the road/curbside!
          const sub = THREE.MathUtils.smoothstep(t / 0.95, 0, 1);
          const cx = THREE.MathUtils.lerp(seatStartX, exitGroundX, sub);
          const cz = THREE.MathUtils.lerp(seatStartZ, exitGroundZ, sub);
          const cy = THREE.MathUtils.lerp(seatStartY, 0.04, sub) + Math.sin(sub * Math.PI) * 0.16;
          commuterMesh.position.set(cx, cy, cz);
          commuterMesh.scale.setScalar(0.7 + sub * 0.3);
          const faceYaw = Math.atan2(_exitDir.x, _exitDir.z);
          commuterMesh.rotation.y = faceYaw;
          setCommuterPose(t * 7.0, 0.35, false);
        } else if (t < 2.45) {
          // Step 2: Walking from the parked vehicle across the sidewalk to the base of the granite steps!
          const startAt = sim.cameFromLegunaFare ? 0 : 0.95;
          const dur = sim.cameFromLegunaFare ? 2.45 : 1.5;
          const sub = THREE.MathUtils.smoothstep((t - startAt) / dur, 0, 1);
          _walkFrom.set(exitGroundX, 0.04, exitGroundZ);
          _walkTo.copy(wp.curb);
          commuterMesh.position.lerpVectors(_walkFrom, _walkTo, sub);
          commuterMesh.scale.setScalar(1);
          const faceYaw = Math.atan2(_walkTo.x - _walkFrom.x, _walkTo.z - _walkFrom.z);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
          setCommuterPose(t * 8.8, 0.56, false);
        } else if (t < 3.4) {
          // Step 3A: Climbing the 3 dark-granite outdoor steps up onto the marble landing & brown doormat!
          const sub = THREE.MathUtils.clamp((t - 2.45) / 0.95, 0, 1);
          commuterMesh.position.lerpVectors(wp.curb, wp.midLanding, sub);
          commuterMesh.position.y += Math.abs(Math.sin(t * 10.5)) * 0.04;
          commuterMesh.scale.setScalar(1);
          const faceYaw = Math.atan2(wp.midLanding.x - wp.curb.x, wp.midLanding.z - wp.curb.z);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
          setCommuterPose(t * 9.2, 0.54, false);
        } else if (t < 4.4) {
          // Step 3B: Climbing the 5 veined marble steps up into the covered porcelain porch!
          const sub = THREE.MathUtils.clamp((t - 3.4) / 1.0, 0, 1);
          commuterMesh.position.lerpVectors(wp.midLanding, wp.porch, sub);
          commuterMesh.position.y += Math.abs(Math.sin(t * 10.5)) * 0.04;
          commuterMesh.scale.setScalar(1);
          const faceYaw = Math.atan2(wp.porch.x - wp.midLanding.x, wp.porch.z - wp.midLanding.z);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
          setCommuterPose(t * 9.2, 0.52, false);
        } else {
          // Step 4: Walking straight through the open frameless glass doors with a royal-blue shopping basket up to Reception/Staff!
          const sub = THREE.MathUtils.smoothstep((t - 4.4) / 1.45, 0, 1);
          const targetLobbyPos = hubAnchors.commuterSpots.lobby.pos;
          commuterMesh.position.lerpVectors(wp.porch, targetLobbyPos, sub);
          commuterMesh.scale.setScalar(1);
          const faceYaw = Math.atan2(targetLobbyPos.x - wp.porch.x, targetLobbyPos.z - wp.porch.z);
          commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
          setCommuterPose(t * 8.2, 0.44, false, true);
        }
      } else if (st.tourPhase === 'interior') {
        const floorYFor = (f: 'G' | '2' | '3' | '5') =>
          f === 'G' ? 1.08 : f === '2' ? 5.65 : f === '3' ? 9.65 : 13.85;
        const floorRank = (f: 'G' | '2' | '3' | '5') =>
          f === 'G' ? 0 : f === '2' ? 1 : f === '3' ? 2 : 3;
        const zoneToFloor = (z: InteriorZone): 'G' | '2' | '3' | '5' =>
          z === 'pathshala_lobby' ||
          z === 'pathshala_yellow' ||
          z === 'pathshala_glass1' ||
          z === 'pathshala_glass2'
            ? '5'
            : z === 'circle_cafe' || z === 'circle_games' || z === 'circle_counter'
            ? '3'
            : z === 'upper_floor'
            ? '2'
            : 'G';

        // Trigger smooth interactive Lift Ride (G <-> 2 <-> 3 <-> 5) whenever a new liftRide seq arrives!
        if (st.liftRide && st.liftRide.seq !== sim.liftSeqProcessed) {
          sim.liftSeqProcessed = st.liftRide.seq;
          sim.liftFromFloor = zoneToFloor(st.interiorZone);
          sim.liftTargetFloor = st.liftRide.targetFloor;
          sim.liftAnimActive = true;
          sim.liftTimer = 0;
          sim.liftStartChimeFired = false;
          sim.liftArriveChimeFired = false;
        }

        if (seatedPass) seatedPass.visible = false;
        commuterMesh.visible = true;
        commuterMesh.scale.setScalar(1);

        if (sim.liftAnimActive) {
          sim.liftTimer += delta;
          const lt = sim.liftTimer;
          const fromF = sim.liftFromFloor;
          const toF = sim.liftTargetFloor;
          const goingUp = floorRank(toF) >= floorRank(fromF);
          const toCircle = toF === '3';
          const toPathshala = toF === '5';
          // No shopping basket in hand when visiting Floor 3 (The Circle) or Floor 5 (Pathshala)!
          const carryBasket = fromF !== '3' && fromF !== '5' && toF !== '3' && toF !== '5';

          const startCabinPos =
            fromF === 'G'
              ? hubAnchors.liftCabinG.pos
              : fromF === '2'
              ? hubAnchors.liftCabin2.pos
              : fromF === '3'
              ? hubAnchors.liftCabin3.pos
              : hubAnchors.liftCabin5.pos;
          const endCabinPos =
            toF === 'G'
              ? hubAnchors.liftCabinG.pos
              : toF === '2'
              ? hubAnchors.liftCabin2.pos
              : toF === '3'
              ? hubAnchors.liftCabin3.pos
              : hubAnchors.liftCabin5.pos;
          const startWaitPos =
            fromF === 'G'
              ? hubAnchors.liftWaitingG.pos
              : fromF === '2'
              ? hubAnchors.liftExit2.pos
              : fromF === '3'
              ? hubAnchors.liftWaiting3.pos
              : hubAnchors.liftWaiting5.pos;
          const endExitPos =
            toF === 'G'
              ? hubAnchors.commuterSpots.lift_stairs.pos
              : toF === '2'
              ? hubAnchors.commuterSpots.upper_floor.pos
              : toF === '3'
              ? hubAnchors.commuterSpots.circle_cafe.pos
              : hubAnchors.commuterSpots.pathshala_lobby.pos;
          const startFaceOut =
            fromF === 'G'
              ? hubAnchors.liftCabinG.look
              : fromF === '2'
              ? hubAnchors.liftCabin2.look
              : fromF === '3'
              ? hubAnchors.liftCabin3.look
              : hubAnchors.liftCabin5.look;

          if (lt < 1.15) {
            const sub = THREE.MathUtils.smoothstep(lt / 1.15, 0, 1);
            commuterMesh.position.lerpVectors(startWaitPos, startCabinPos, sub);
            const faceYaw = Math.atan2(startCabinPos.x - startWaitPos.x, startCabinPos.z - startWaitPos.z);
            commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, faceYaw, 9, delta);
            setCommuterPose(elapsed * 8.0, 0.36, false, carryBasket);
          } else if (lt < 1.9) {
            if (!sim.liftStartChimeFired) {
              sim.liftStartChimeFired = true;
              st.onLiftChime?.(goingUp ? 'up' : 'down');
            }
            commuterMesh.position.copy(startCabinPos);
            const outYaw = Math.atan2(startFaceOut.x - startCabinPos.x, startFaceOut.z - startCabinPos.z);
            commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, outYaw, 8, delta);
            setCommuterPose(0, 0, true, carryBasket);
          } else if (lt < 3.95) {
            const rideU = THREE.MathUtils.smoothstep((lt - 1.9) / 2.05, 0, 1);
            sim.liftCabinLocalY = THREE.MathUtils.lerp(floorYFor(fromF), floorYFor(toF), rideU);
            commuterMesh.position.lerpVectors(startCabinPos, endCabinPos, rideU);
            setCommuterPose(0, 0, true, carryBasket);
          } else if (toCircle) {
            // Floor 3 realistic arrival: step OFF the lift outside the gate -> walnut door opens -> walk INSIDE The Circle (NO basket!)
            if (!sim.liftArriveChimeFired) {
              sim.liftArriveChimeFired = true;
              st.onLiftChime?.('arrive');
            }
            sim.liftCabinLocalY = floorYFor('3');
            if (lt < 5.0) {
              const u1 = THREE.MathUtils.smoothstep((lt - 4.0) / 1.0, 0, 1);
              commuterMesh.position.lerpVectors(endCabinPos, hubAnchors.liftWaiting3.pos, u1);
              const yaw1 = Math.atan2(
                hubAnchors.liftWaiting3.pos.x - endCabinPos.x,
                hubAnchors.liftWaiting3.pos.z - endCabinPos.z
              );
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, yaw1, 9, delta);
              setCommuterPose(elapsed * 8.0, 0.34, false, false);
            } else if (lt < 6.0) {
              // Walk straight ahead through the opening walnut arched-glass door directly across from the lift!
              const u2 = THREE.MathUtils.smoothstep((lt - 5.0) / 1.0, 0, 1);
              commuterMesh.position.lerpVectors(hubAnchors.liftWaiting3.pos, hubAnchors.circleDoorPass.pos, u2);
              const yaw2 = Math.atan2(
                hubAnchors.circleDoorPass.pos.x - hubAnchors.liftWaiting3.pos.x,
                hubAnchors.circleDoorPass.pos.z - hubAnchors.liftWaiting3.pos.z
              );
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, yaw2, 9, delta);
              setCommuterPose(elapsed * 8.2, 0.36, false, false);
            } else if (lt < 7.15) {
              const u3 = THREE.MathUtils.smoothstep((lt - 6.0) / 1.15, 0, 1);
              commuterMesh.position.lerpVectors(hubAnchors.circleDoorPass.pos, endExitPos, u3);
              const yaw3 = Math.atan2(
                endExitPos.x - hubAnchors.circleDoorPass.pos.x,
                endExitPos.z - hubAnchors.circleDoorPass.pos.z
              );
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, yaw3, 9, delta);
              setCommuterPose(elapsed * 8.2, 0.36, false, false);
            } else {
              sim.liftAnimActive = false;
              sim.liftCabinLocalY = floorYFor('3');
              commuterMesh.position.copy(endExitPos);
              st.onLiftRideComplete?.('3');
            }
          } else if (toPathshala) {
            // Floor 5 ToguMogu Pathshala full automated guided walkthrough ("video show")!
            if (!sim.liftArriveChimeFired) {
              sim.liftArriveChimeFired = true;
              st.onLiftChime?.('arrive');
            }
            sim.liftCabinLocalY = floorYFor('5');
            if (lt < 5.05) {
              const u1 = THREE.MathUtils.smoothstep((lt - 4.0) / 1.05, 0, 1);
              commuterMesh.position.lerpVectors(endCabinPos, hubAnchors.liftWaiting5.pos, u1);
              const yaw1 = Math.atan2(
                hubAnchors.liftWaiting5.pos.x - endCabinPos.x,
                hubAnchors.liftWaiting5.pos.z - endCabinPos.z
              );
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, yaw1, 9, delta);
              setCommuterPose(elapsed * 8.0, 0.34, false, false);
            } else if (lt < 6.45) {
              const u2 = THREE.MathUtils.smoothstep((lt - 5.05) / 1.4, 0, 1);
              commuterMesh.position.lerpVectors(hubAnchors.liftWaiting5.pos, hubAnchors.pathshalaDoorPass.pos, u2);
              const yaw2 = Math.atan2(
                hubAnchors.pathshalaDoorPass.pos.x - hubAnchors.liftWaiting5.pos.x,
                hubAnchors.pathshalaDoorPass.pos.z - hubAnchors.liftWaiting5.pos.z
              );
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, yaw2, 9, delta);
              setCommuterPose(elapsed * 8.0, 0.34, false, false);
            } else if (lt < 28.2) {
              // Keep visitor standing nicely inside Pathshala entrance facing forward during guided camera tour
              commuterMesh.position.copy(hubAnchors.commuterSpots.pathshala_lobby.pos);
              commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, -Math.PI * 0.5, 4, delta);
              setCommuterPose(0, 0, false, false);
            } else {
              sim.liftAnimActive = false;
              sim.liftCabinLocalY = floorYFor('5');
              commuterMesh.position.copy(endExitPos);
              st.onLiftRideComplete?.('5');
            }
          } else if (lt < 5.25) {
            if (!sim.liftArriveChimeFired) {
              sim.liftArriveChimeFired = true;
              st.onLiftChime?.('arrive');
            }
            sim.liftCabinLocalY = floorYFor(toF);
            const exitU = THREE.MathUtils.smoothstep((lt - 4.0) / 1.15, 0, 1);
            commuterMesh.position.lerpVectors(endCabinPos, endExitPos, exitU);
            const exitYaw = Math.atan2(endExitPos.x - endCabinPos.x, endExitPos.z - endCabinPos.z);
            commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, exitYaw, 9, delta);
            setCommuterPose(elapsed * 8.0, 0.36, false, carryBasket);
          } else {
            sim.liftAnimActive = false;
            sim.liftCabinLocalY = floorYFor(toF);
            commuterMesh.position.copy(endExitPos);
            st.onLiftRideComplete?.(toF);
          }
        } else {
          // Active shopping or exploring Ground Floor / 2nd Floor / 3rd Floor / 5th Floor Pathshala
          const currentFloor = zoneToFloor(st.interiorZone);
          const showBasket = currentFloor !== '3' && currentFloor !== '5';
          const desiredCabinY = floorYFor(currentFloor);
          sim.liftCabinLocalY = THREE.MathUtils.damp(sim.liftCabinLocalY, desiredCabinY, 3.0, delta);

          const spot = hubAnchors.commuterSpots[st.interiorZone];
          const distToSpot = commuterMesh.position.distanceTo(spot.pos);
          // Snap vertically cleanly when switching floors directly via tab so commuter doesn't walk through walls
          if (Math.abs(commuterMesh.position.y - spot.pos.y) > 1.8) {
            commuterMesh.position.copy(spot.pos);
          } else if (distToSpot > 0.14) {
            // Smoothly walk (with basket on G/2, empty-handed on Floor 3!)
            const stepMove = Math.min(distToSpot, 3.6 * delta);
            _walkTo.subVectors(spot.pos, commuterMesh.position).normalize();
            commuterMesh.position.addScaledVector(_walkTo, stepMove);
            commuterMesh.position.y = spot.pos.y;
            const walkYaw = Math.atan2(_walkTo.x, _walkTo.z);
            commuterMesh.rotation.y = THREE.MathUtils.damp(commuterMesh.rotation.y, walkYaw, 8, delta);
            setCommuterPose(elapsed * 8.5, 0.42, false, showBasket);
          } else {
            commuterMesh.position.lerp(spot.pos, 1 - Math.exp(-8 * delta));
            const lookYaw = Math.atan2(spot.look.x - spot.pos.x, spot.look.z - spot.pos.z);
            const browseSway = st.isPickingItem || st.activeDialogueSpeaker ? 0 : Math.sin(elapsed * 0.9) * 0.12;
            let diffYaw = lookYaw + browseSway - commuterMesh.rotation.y;
            while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
            while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
            commuterMesh.rotation.y += diffYaw * (1 - Math.exp(-6 * delta));
            setCommuterPose(0, 0, true, showBasket);

            if (st.isPickingItem) {
              const reachAngle = -1.25 + Math.sin(elapsed * 6.2) * 0.28;
              rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, reachAngle, 10, delta);
              leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.52, 8, delta);
              bodyGrp.position.y = 0.92 + Math.sin(elapsed * 6.2) * 0.025;
            } else if (st.isCheckingOut) {
              rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -1.18, 9, delta);
              leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.56, 8, delta);
            } else if (st.activeDialogueSpeaker === 'passenger') {
              const askGesture = -0.95 + Math.sin(elapsed * 5.2) * 0.16;
              rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, askGesture, 9, delta);
            }
          }
        }
      } else {
        commuterMesh.visible = false;
        if (seatedPass) seatedPass.visible = true;
      }

      // Keep sun shadow frustum centered near camera/player
      sunLight.position.set(playerAnchor.position.x + 38, 72, playerAnchor.position.z + 32);
      sunLight.target.position.copy(playerAnchor.position);
      sunLight.target.updateMatrixWorld();

      // 2. ANIMATE SLIDING GLASS DOORS & FLOOR G / FLOOR 2 ELEVATOR DOORS + CABIN
      const targetDoorOpen =
        st.tourPhase === 'interior' || (st.tourPhase === 'entering' && sim.phaseTimer >= 2.6) ? 1 : 0;
      sim.doorOpenAmount = THREE.MathUtils.damp(sim.doorOpenAmount, targetDoorOpen, 3.8, delta);
      world.togumoguHub.setDoorOpenAmount(sim.doorOpenAmount);

      let targetLiftG = 0;
      let targetLift2 = 0;
      let targetLift3 = 0;
      let targetLift5 = 0;
      let targetCircleDoor = 0;
      let targetPathshalaDoor = 0;
      if (sim.liftAnimActive) {
        const lt = sim.liftTimer;
        if (lt < 1.15) {
          if (sim.liftFromFloor === 'G') targetLiftG = 1;
          else if (sim.liftFromFloor === '2') targetLift2 = 1;
          else if (sim.liftFromFloor === '3') targetLift3 = 1;
          else targetLift5 = 1;
        } else if (lt >= 3.95 && lt < 5.25) {
          if (sim.liftTargetFloor === 'G') targetLiftG = 1;
          else if (sim.liftTargetFloor === '2') targetLift2 = 1;
          else if (sim.liftTargetFloor === '3') targetLift3 = 1;
          else targetLift5 = 1;
        }
        // Swing open The Circle walnut arched-glass door as visitor steps through from outside lift lobby!
        if (sim.liftTargetFloor === '3' && lt >= 4.75 && lt < 6.45) {
          targetCircleDoor = 1;
        }
        // Swing open ToguMogu Pathshala floral glass door as visitor enters from Lift 5!
        if (sim.liftTargetFloor === '5' && lt >= 4.8 && lt < 6.85) {
          targetPathshalaDoor = 1;
        }
      }
      sim.liftDoorG = THREE.MathUtils.damp(sim.liftDoorG, targetLiftG, 4.6, delta);
      sim.liftDoor2 = THREE.MathUtils.damp(sim.liftDoor2, targetLift2, 4.6, delta);
      sim.liftDoor3 = THREE.MathUtils.damp(sim.liftDoor3, targetLift3, 4.6, delta);
      sim.liftDoor5 = THREE.MathUtils.damp(sim.liftDoor5, targetLift5, 4.6, delta);
      sim.circleDoorOpen = THREE.MathUtils.damp(sim.circleDoorOpen, targetCircleDoor, 4.2, delta);
      sim.pathshalaDoorOpen = THREE.MathUtils.damp(sim.pathshalaDoorOpen, targetPathshalaDoor, 4.2, delta);
      world.togumoguHub.setLiftDoorOpenAmount('G', sim.liftDoorG);
      world.togumoguHub.setLiftDoorOpenAmount('2', sim.liftDoor2);
      world.togumoguHub.setLiftDoorOpenAmount('3', sim.liftDoor3);
      world.togumoguHub.setLiftDoorOpenAmount('5', sim.liftDoor5);
      world.togumoguHub.setCircleDoorOpenAmount(sim.circleDoorOpen);
      world.togumoguHub.setPathshalaDoorOpenAmount(sim.pathshalaDoorOpen);
      const isViewingFloor5 =
        st.tourPhase === 'interior' &&
        (st.interiorZone.startsWith('pathshala_') || (sim.liftAnimActive && sim.liftTargetFloor === '5'));
      world.togumoguHub.setFloor5InteriorView(isViewingFloor5);
      world.togumoguHub.setLiftCabinY(sim.liftCabinLocalY);

      // 3. CAMERA CHOREOGRAPHY ACROSS ALL PHASES
      if (st.tourPhase === 'metro_exit') {
        currentVehicleMesh.visible = true;
        if (!sim.dragging) {
          sim.yawLookOffset = THREE.MathUtils.damp(sim.yawLookOffset, 0, 1.8, delta);
          sim.pitchLookOffset = THREE.MathUtils.damp(sim.pitchLookOffset, 0, 1.8, delta);
        }
        // Metro Exit camera adapts smoothly to the active card step (main / Rickshaw & Leguna pull-up / Game vehicle showcase!)
        const glideT = THREE.MathUtils.smoothstep((sim.phaseTimer - 0.9) / 2.3, 0, 1);
        if (st.metroMenuStep === 'hub_vehicles') {
          _desiredCamPos.set(
            playerAnchor.position.x - 6.8,
            2.9 + sim.pitchLookOffset * 2.2,
            playerAnchor.position.z + 5.6
          );
          const baseLookX = playerAnchor.position.x - 0.8;
          const baseLookY = 1.45;
          const baseLookZ = playerAnchor.position.z - 3.4;
          _lookDir.set(baseLookX - _desiredCamPos.x, baseLookY - _desiredCamPos.y, baseLookZ - _desiredCamPos.z);
        } else if (st.metroMenuStep === 'game_vehicles') {
          _desiredCamPos.set(
            playerAnchor.position.x - 4.6,
            2.45 + sim.pitchLookOffset * 2.0,
            playerAnchor.position.z + 5.4
          );
          const baseLookX = playerAnchor.position.x;
          const baseLookY = 1.35;
          const baseLookZ = playerAnchor.position.z - 0.8;
          _lookDir.set(baseLookX - _desiredCamPos.x, baseLookY - _desiredCamPos.y, baseLookZ - _desiredCamPos.z);
        } else {
          _desiredCamPos.set(
            THREE.MathUtils.lerp(-17.4, playerAnchor.position.x - 5.6, glideT),
            THREE.MathUtils.lerp(4.8, 2.55, glideT) + sim.pitchLookOffset * 2.4,
            THREE.MathUtils.lerp(-1.8, playerAnchor.position.z + 4.8, glideT)
          );
          const baseLookX = THREE.MathUtils.lerp(-8.5, playerAnchor.position.x - 1.1, glideT);
          const baseLookY = THREE.MathUtils.lerp(4.4, 1.55, glideT);
          const baseLookZ = THREE.MathUtils.lerp(-24.5, playerAnchor.position.z - 1.6, glideT);
          _lookDir.set(baseLookX - _desiredCamPos.x, baseLookY - _desiredCamPos.y, baseLookZ - _desiredCamPos.z);
        }
        const cosY = Math.cos(sim.yawLookOffset);
        const sinY = Math.sin(sim.yawLookOffset);
        _desiredCamLook.set(
          _desiredCamPos.x + (_lookDir.x * cosY - _lookDir.z * sinY),
          _desiredCamPos.y + _lookDir.y + sim.pitchLookOffset * 4.0,
          _desiredCamPos.z + (_lookDir.x * sinY + _lookDir.z * cosY)
        );
      } else if (st.tourPhase === 'negotiating') {
        // Intimate cinematic two-shot framing Passenger (left) & Driver on Rickshaw/Leguna (right) during Bangla bargaining!
        currentVehicleMesh.visible = true;
        if (!sim.dragging) {
          sim.yawLookOffset = THREE.MathUtils.damp(sim.yawLookOffset, 0, 2.0, delta);
          sim.pitchLookOffset = THREE.MathUtils.damp(sim.pitchLookOffset, 0, 2.0, delta);
        }
        const speakerFocusX =
          st.activeDialogueSpeaker === 'passenger'
            ? -0.35
            : st.activeDialogueSpeaker === 'driver'
            ? 0.35
            : 0;
        _desiredCamPos.set(
          playerAnchor.position.x - 4.35,
          2.1 + sim.pitchLookOffset * 1.8,
          playerAnchor.position.z + 3.55
        );
        const midX = playerAnchor.position.x - 0.85 + speakerFocusX;
        const midY = 1.4;
        const midZ = playerAnchor.position.z - 0.9;
        _lookDir.set(
          midX - _desiredCamPos.x,
          midY - _desiredCamPos.y,
          midZ - _desiredCamPos.z
        );
        const cosY = Math.cos(sim.yawLookOffset);
        const sinY = Math.sin(sim.yawLookOffset);
        _desiredCamLook.set(
          _desiredCamPos.x + (_lookDir.x * cosY - _lookDir.z * sinY),
          _desiredCamPos.y + _lookDir.y + sim.pitchLookOffset * 3.0,
          _desiredCamPos.z + (_lookDir.x * sinY + _lookDir.z * cosY)
        );
      } else if (st.tourPhase === 'boarding') {
        currentVehicleMesh.visible = true;
        const [offX, offY, offBack] = vehicleCfg.chaseCameraOffset;
        const visualOffsetRight = st.vehicleType === 'bus' ? 0.6 : 1.15;
        const chasePosX = playerAnchor.position.x - _tan.x * offBack + _right.x * (offX + visualOffsetRight);
        const chasePosY = offY;
        const chasePosZ = playerAnchor.position.z - _tan.z * offBack + _right.z * (offX + visualOffsetRight);

        const sweepU = THREE.MathUtils.smoothstep(sim.phaseTimer / 1.65, 0, 1);
        _desiredCamPos.set(
          THREE.MathUtils.lerp(playerAnchor.position.x - 4.35, chasePosX, sweepU),
          THREE.MathUtils.lerp(2.15, chasePosY, sweepU),
          THREE.MathUtils.lerp(playerAnchor.position.z + 3.55, chasePosZ, sweepU)
        );
        _desiredCamLook.set(
          THREE.MathUtils.lerp(playerAnchor.position.x - 0.7, playerAnchor.position.x + _tan.x * 26 + _right.x * 1.4, sweepU),
          THREE.MathUtils.lerp(1.45, 2.5, sweepU),
          THREE.MathUtils.lerp(playerAnchor.position.z - 0.6, playerAnchor.position.z + _tan.z * 26 + _right.z * 1.4, sweepU)
        );
      } else if (st.tourPhase === 'driving') {
        if (!sim.dragging) {
          sim.yawLookOffset = THREE.MathUtils.damp(sim.yawLookOffset, 0, 2.2, delta);
          sim.pitchLookOffset = THREE.MathUtils.damp(sim.pitchLookOffset, 0, 2.2, delta);
        }

        // In Free-Roam Game Mode, camera tracks the vehicle's ACTUAL manually-steered heading (never spline-locked!)
        const baseTanX = useFreeRoam ? -Math.sin(sim.freeYaw) : _tan.x;
        const baseTanZ = useFreeRoam ? -Math.cos(sim.freeYaw) : _tan.z;
        const baseRightX = useFreeRoam ? Math.cos(sim.freeYaw) : _right.x;
        const baseRightZ = useFreeRoam ? -Math.sin(sim.freeYaw) : _right.z;

        const cosLook = Math.cos(sim.yawLookOffset);
        const sinLook = Math.sin(sim.yawLookOffset);
        const rotatedTanX = baseTanX * cosLook - baseTanZ * sinLook;
        const rotatedTanZ = baseTanX * sinLook + baseTanZ * cosLook;

        if (st.cameraMode === 'chase') {
          const [offX, offY, offBack] = vehicleCfg.chaseCameraOffset;
          const visualOffsetRight = useFreeRoam ? 0 : st.vehicleType === 'bus' ? 0.6 : 1.15;
          _desiredCamPos.set(
            playerAnchor.position.x -
              rotatedTanX * offBack +
              baseRightX * (offX + visualOffsetRight),
            offY + sim.pitchLookOffset * 3.5,
            playerAnchor.position.z -
              rotatedTanZ * offBack +
              baseRightZ * (offX + visualOffsetRight)
          );
          _desiredCamLook.set(
            playerAnchor.position.x + rotatedTanX * 26 + baseRightX * (useFreeRoam ? 0 : 1.4),
            2.4 + sim.pitchLookOffset * 5.0,
            playerAnchor.position.z + rotatedTanZ * 26 + baseRightZ * (useFreeRoam ? 0 : 1.4)
          );
          currentVehicleMesh.visible = true;
        } else if (st.cameraMode === 'rider') {
          const [rx, ry, rz] = vehicleCfg.riderCameraOffset;
          _desiredCamPos.set(
            playerAnchor.position.x + baseRightX * rx - baseTanX * rz,
            ry,
            playerAnchor.position.z + baseRightZ * rx - baseTanZ * rz
          );
          _desiredCamLook.set(
            _desiredCamPos.x + rotatedTanX * 28,
            ry - 0.15 + sim.pitchLookOffset * 7.5,
            _desiredCamPos.z + rotatedTanZ * 28
          );
          currentVehicleMesh.visible = st.vehicleType === 'rickshaw';
        } else {
          _desiredCamPos.set(
            playerAnchor.position.x - baseTanX * 34 + baseRightX * 18,
            44,
            playerAnchor.position.z - baseTanZ * 34 + baseRightZ * 18
          );
          _desiredCamLook.set(
            playerAnchor.position.x + baseTanX * 24,
            1.2,
            playerAnchor.position.z + baseTanZ * 24
          );
          currentVehicleMesh.visible = true;
        }
      } else if (st.tourPhase === 'leguna_fare') {
        // Close-up two-shot right behind the parked Leguna framing Passenger handing ৳10 to the Leguna Helper!
        currentVehicleMesh.visible = true;
        _desiredCamPos.set(
          playerAnchor.position.x - _tan.x * 6.4 - _right.x * 2.5,
          2.25,
          playerAnchor.position.z - _tan.z * 6.4 - _right.z * 2.5
        );
        _desiredCamLook.set(
          playerAnchor.position.x - _tan.x * 2.4 - _right.x * 0.2,
          1.45,
          playerAnchor.position.z - _tan.z * 2.4 - _right.z * 0.2
        );
      } else if (st.tourPhase === 'exterior') {
        // FULL BUILDING ARCHITECTURAL SHOWCASE (4.4s smooth sweep showing entire 4-story ToguMogu Hub!)
        currentVehicleMesh.visible = true;
        const sweepT = THREE.MathUtils.smoothstep(sim.phaseTimer / 4.2, 0, 1);
        _desiredCamPos.lerpVectors(
          hubAnchors.exteriorWide.pos,
          hubAnchors.exteriorSweepRight.pos,
          sweepT
        );
        _desiredCamLook.lerpVectors(
          hubAnchors.exteriorWide.look,
          hubAnchors.exteriorSweepRight.look,
          sweepT
        );
        // Automatically proceed to walk through the sliding glass doors into the Hub!
        if (st.isPlaying && sim.phaseTimer >= 4.4) {
          sim.phaseTimer = 0;
          sim.lastPhase = 'entering';
          st.onTourPhaseChange('entering');
        }
      } else if (st.tourPhase === 'entering') {
        // WALK-IN SEQUENCE: Watch commuter step down from vehicle -> walk across sidewalk -> climb marble steps -> enter open glass doors into Shop!
        currentVehicleMesh.visible = true;
        const t = sim.phaseTimer;
        if (t < 2.2) {
          // Stage 1: Street-side shot showing parked vehicle & commuter stepping down and walking toward the Hub steps
          const sub = THREE.MathUtils.smoothstep(t / 2.2, 0, 1);
          _desiredCamPos.lerpVectors(
            hubAnchors.disembarkCam.pos,
            hubAnchors.walkUpFollowCam.pos,
            sub
          );
          _desiredCamLook.set(
            THREE.MathUtils.lerp(commuterMesh.position.x, hubAnchors.walkUpFollowCam.look.x, sub * 0.45),
            THREE.MathUtils.lerp(commuterMesh.position.y + 1.25, hubAnchors.walkUpFollowCam.look.y, sub * 0.5),
            THREE.MathUtils.lerp(commuterMesh.position.z, hubAnchors.walkUpFollowCam.look.z, sub * 0.45)
          );
        } else if (t < 4.25) {
          // Stage 2: Follow closely up the 3 granite + 5 veined marble steps past brown doormat & Pathshala standee!
          const sub = THREE.MathUtils.smoothstep((t - 2.2) / 2.05, 0, 1);
          _desiredCamPos.lerpVectors(
            hubAnchors.walkUpFollowCam.pos,
            hubAnchors.doorThreshold.pos,
            sub
          );
          _desiredCamLook.lerpVectors(
            hubAnchors.walkUpFollowCam.look,
            hubAnchors.doorThreshold.look,
            sub
          );
        } else {
          // Stage 3: Glide smoothly through the open frameless glass storefront directly to the POS Reception Counter & Staff!
          const sub = THREE.MathUtils.smoothstep((t - 4.25) / 1.55, 0, 1);
          _desiredCamPos.lerpVectors(
            hubAnchors.doorThreshold.pos,
            hubAnchors.zones.lobby.pos,
            sub
          );
          _desiredCamLook.lerpVectors(
            hubAnchors.doorThreshold.look,
            hubAnchors.zones.lobby.look,
            sub
          );
        }
        if (sim.phaseTimer >= 5.9) {
          sim.phaseTimer = 0;
          sim.lastPhase = 'interior';
          st.onTourPhaseChange('interior');
        }
      } else {
        // INSIDE TOGUMOGU PARENTING HUB (Interactive 360° Look-Around, Multi-Zone Tour & Animated Lift Ride!)
        currentVehicleMesh.visible = true;
        if (sim.liftAnimActive) {
          const lt = sim.liftTimer;
          const anchorForFloor = (f: 'G' | '2' | '3' | '5') =>
            f === 'G'
              ? hubAnchors.zones.lift_stairs
              : f === '2'
              ? hubAnchors.zones.upper_floor
              : f === '3'
              ? hubAnchors.circleLobbyCam
              : hubAnchors.pathshalaLobbyCam;
          const fromAnchor = anchorForFloor(sim.liftFromFloor);
          const toAnchor = anchorForFloor(sim.liftTargetFloor);
          if (lt < 1.85) {
            _desiredCamPos.copy(fromAnchor.pos);
            _desiredCamLook.copy(fromAnchor.look);
          } else if (lt < 3.95) {
            const rideU = THREE.MathUtils.smoothstep((lt - 1.9) / 2.05, 0, 1);
            _desiredCamPos.lerpVectors(fromAnchor.pos, toAnchor.pos, rideU);
            _desiredCamLook.lerpVectors(fromAnchor.look, toAnchor.look, rideU);
          } else if (sim.liftTargetFloor === '3' && lt < 5.35) {
            _desiredCamPos.copy(hubAnchors.circleLobbyCam.pos);
            _desiredCamLook.copy(hubAnchors.circleLobbyCam.look);
          } else if (sim.liftTargetFloor === '3') {
            const inU = THREE.MathUtils.smoothstep((lt - 5.35) / 1.55, 0, 1);
            _desiredCamPos.lerpVectors(hubAnchors.circleLobbyCam.pos, hubAnchors.zones.circle_cafe.pos, inU);
            _desiredCamLook.lerpVectors(hubAnchors.circleLobbyCam.look, hubAnchors.zones.circle_cafe.look, inU);
          } else if (sim.liftTargetFloor === '5') {
            // Guided "video show" walkthrough matching exact panoramic layout of Floor 5 ToguMogu Pathshala!
            if (lt < 5.45) {
              // 1) Lift 5 lobby, shoe rack & floral ToguMogu PATHSHALA glass entrance door
              _desiredCamPos.copy(hubAnchors.pathshalaLobbyCam.pos);
              _desiredCamLook.copy(hubAnchors.pathshalaLobbyCam.look);
            } else if (lt < 8.2) {
              // 2) Panorama inside entrance (Image 1!): far-left Office goli, white wall, central bunting corridor & right Glass Classroom
              const u = THREE.MathUtils.smoothstep((lt - 5.45) / 1.75, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaLobbyCam.pos, hubAnchors.pathshalaPanoramaCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaLobbyCam.look, hubAnchors.pathshalaPanoramaCam.look, u);
            } else if (lt < 10.6) {
              // 3) Peek LEFT down the narrow white Office corridor (goli)
              const u = THREE.MathUtils.smoothstep((lt - 8.2) / 1.45, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaPanoramaCam.pos, hubAnchors.pathshalaOfficeCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaPanoramaCam.look, hubAnchors.pathshalaOfficeCam.look, u);
            } else if (lt < 13.6) {
              // 4) Straight down the Central bunting corridor (Image 2!): white bi-fold door left, beige wall & stool ahead, mint shelf right
              const u = THREE.MathUtils.smoothstep((lt - 10.6) / 1.65, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaOfficeCam.pos, hubAnchors.pathshalaCorridorCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaOfficeCam.look, hubAnchors.pathshalaCorridorCam.look, u);
            } else if (lt < 16.4) {
              // 5) Inside Big Yellow & Charcoal Carpet Classroom — West yellow wall, 5x2 cubby shelf, AC, clock & alphabet charts
              const u = THREE.MathUtils.smoothstep((lt - 13.6) / 1.7, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaCorridorCam.pos, hubAnchors.pathshalaYellowCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaCorridorCam.look, hubAnchors.pathshalaYellowCam.look, u);
            } else if (lt < 19.2) {
              // 6) Pan inside Yellow Classroom toward balcony sliding glass, pink planters & square grey table w/ 8 chairs
              const u = THREE.MathUtils.smoothstep((lt - 16.4) / 1.65, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaYellowCam.pos, hubAnchors.pathshalaYellowBalconyCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaYellowCam.look, hubAnchors.pathshalaYellowBalconyCam.look, u);
            } else if (lt < 21.8) {
              // 7) Right side Glass Classroom 1 (kids art glass, black waiting chairs & petal wooden table)
              const u = THREE.MathUtils.smoothstep((lt - 19.2) / 1.65, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaYellowBalconyCam.pos, hubAnchors.pathshalaGlass1Cam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaYellowBalconyCam.look, hubAnchors.pathshalaGlass1Cam.look, u);
            } else if (lt < 24.4) {
              // 8) Mint-blue shelf alcove (Image 7!): QR stand, Fresh tissue box, water pitcher & crimson photo pin-board
              const u = THREE.MathUtils.smoothstep((lt - 21.8) / 1.55, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaGlass1Cam.pos, hubAnchors.pathshalaMintShelfCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaGlass1Cam.look, hubAnchors.pathshalaMintShelfCam.look, u);
            } else if (lt < 26.3) {
              // 9) Glass Classroom 2
              const u = THREE.MathUtils.smoothstep((lt - 24.4) / 1.25, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaMintShelfCam.pos, hubAnchors.pathshalaGlass2Cam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaMintShelfCam.look, hubAnchors.pathshalaGlass2Cam.look, u);
            } else {
              // 10) Far RIGHT end -> Washroom (ওয়াশরুম)
              const u = THREE.MathUtils.smoothstep((lt - 26.3) / 1.25, 0, 1);
              _desiredCamPos.lerpVectors(hubAnchors.pathshalaGlass2Cam.pos, hubAnchors.pathshalaWashroomCam.pos, u);
              _desiredCamLook.lerpVectors(hubAnchors.pathshalaGlass2Cam.look, hubAnchors.pathshalaWashroomCam.look, u);
            }
          } else {
            _desiredCamPos.copy(toAnchor.pos);
            _desiredCamLook.copy(toAnchor.look);
          }
        } else {
          const zoneAnchor = hubAnchors.zones[st.interiorZone];
          _desiredCamPos.copy(zoneAnchor.pos);

          // Apply manual drag yaw/pitch look-around cleanly inside the Hub!
          _lookDir.subVectors(zoneAnchor.look, zoneAnchor.pos);
          const cosY = Math.cos(sim.yawLookOffset);
          const sinY = Math.sin(sim.yawLookOffset);
          const rx = _lookDir.x * cosY - _lookDir.z * sinY;
          const rz = _lookDir.x * sinY + _lookDir.z * cosY;
          _desiredCamLook.set(
            zoneAnchor.pos.x + rx,
            zoneAnchor.pos.y + _lookDir.y + sim.pitchLookOffset * 4.5,
            zoneAnchor.pos.z + rz
          );
        }
      }

      const camLambda =
        st.tourPhase === 'driving'
          ? st.cameraMode === 'rider'
            ? 12
            : 5.5
          : st.tourPhase === 'interior'
          ? 4.2
          : 3.2;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, camLambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, camLambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, camLambda, delta);

      if (sim.cameraShake > 0.005) {
        const shakeAmt = sim.cameraShake * 0.34;
        camera.position.x += Math.sin(elapsed * 58) * shakeAmt;
        camera.position.y += Math.cos(elapsed * 71) * shakeAmt * 0.72;
        camera.position.z += Math.sin(elapsed * 49) * shakeAmt * 0.55;
      }

      _currentCamLook.x = THREE.MathUtils.damp(_currentCamLook.x, _desiredCamLook.x, camLambda, delta);
      _currentCamLook.y = THREE.MathUtils.damp(_currentCamLook.y, _desiredCamLook.y, camLambda, delta);
      _currentCamLook.z = THREE.MathUtils.damp(_currentCamLook.z, _desiredCamLook.z, camLambda, delta);
      camera.lookAt(_currentCamLook);

      // Dynamic speed-rush camera FOV expansion in Game Mode + spacious wide-angle architectural FOV inside Floor 5 Pathshala!
      const targetFov =
        st.tourPhase === 'driving' && st.controlMode === 'manual' && st.isGameMode
          ? 56 + THREE.MathUtils.clamp(Math.abs(sim.manualSpeedFactor), 0, 1) * 11
          : isViewingFloor5
          ? camera.aspect < 1
            ? 86
            : 82
          : 55;
      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5.5, delta);
        camera.updateProjectionMatrix();
      }

      // (Live Dhaka Traffic updated above prior to solid collision check)

      // 5. Animate Overhead MRT-6 Metro Train, Waving Flags & Rooftop Destination Pin
      const trainCycle = ((elapsed * 16) % 240) - 210;
      world.metroTrain.position.z = trainCycle;

      for (let i = 0; i < world.flags.length; i++) {
        const flag = world.flags[i];
        const phase = (flag.userData.phase as number) || 0;
        flag.rotation.y = Math.sin(elapsed * 3.4 + phase) * 0.14;
      }

      world.destinationPin.rotation.y = elapsed * 1.4;
      world.destinationPin.position.y = 23.2 + Math.sin(elapsed * 2.6) * 0.65;

      // 6. Emit Throttled Telemetry to HUD & Radar Minimap (~12Hz)
      if (elapsed - lastTelemetryTime > 0.08) {
        lastTelemetryTime = elapsed;
        const rawSpeedKmh = displaySpeedKmh;
        const gear: 'P' | 'D' | 'R' =
          rawSpeedKmh < -1 ? 'R' : rawSpeedKmh > 0 ? 'D' : 'P';
        const fwdXNow = useFreeRoam ? -Math.sin(sim.freeYaw) : _tan.x;
        const fwdZNow = useFreeRoam ? -Math.cos(sim.freeYaw) : _tan.z;
        const rightXNow = useFreeRoam ? Math.cos(sim.freeYaw) : _right.x;
        const rightZNow = useFreeRoam ? -Math.sin(sim.freeYaw) : _right.z;
        const headingRad = Math.atan2(fwdXNow, -fwdZNow);

        // Compute live compass turn guidance toward active Game Route Target ('hub' | 'metro' | 'freeroam')
        let targetDistKm: number | undefined;
        let targetTurnHintBn: string | undefined;
        if (st.isGameMode && st.tourPhase === 'driving') {
          if (st.gameRouteTarget === 'freeroam') {
            targetTurnHintBn = 'ফ্রি ড্রাইভ · ইচ্ছামতো ঘুরুন';
          } else {
            const tx = st.gameRouteTarget === 'hub' ? TOGUMOGU_HUB_X : 0;
            const tz = st.gameRouteTarget === 'hub' ? SONARGAON_BOULEVARD_Z + 7.2 : -10;
            const dxT = tx - playerAnchor.position.x;
            const dzT = tz - playerAnchor.position.z;
            const dWorld = Math.hypot(dxT, dzT);
            targetDistKm = (dWorld / routeLenM) * TOTAL_ROUTE_KM;
            if (dWorld > 1) {
              const ndx = dxT / dWorld;
              const ndz = dzT / dWorld;
              const dot = fwdXNow * ndx + fwdZNow * ndz;
              const cross = rightXNow * ndx + rightZNow * ndz;
              if (dot < -0.35) targetTurnHintBn = '↺ ঘুরে যান';
              else if (cross > 0.34) targetTurnHintBn = '↱ ডানে ঘোরান';
              else if (cross < -0.34) targetTurnHintBn = '↰ বামে ঘোরান';
              else targetTurnHintBn = '↑ সোজা চলুন';
            }
          }
        }

        let passengerScreen: { x: number; y: number } | undefined;
        let driverScreen: { x: number; y: number } | undefined;
        let staffScreen: { x: number; y: number } | undefined;
        let helperScreen: { x: number; y: number } | undefined;
        let otherDriverScreen: { x: number; y: number } | undefined;
        if (st.tourPhase === 'negotiating') {
          _projVec.set(commuterMesh.position.x, commuterMesh.position.y + 1.98, commuterMesh.position.z);
          _projVec.project(camera);
          passengerScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 18, 74),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 56),
          };
          _projVec.set(playerAnchor.position.x, playerAnchor.position.y + 1.95, playerAnchor.position.z - 0.9);
          _projVec.project(camera);
          driverScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 26, 78),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 56),
          };
        } else if (st.tourPhase === 'leguna_fare') {
          _projVec.set(commuterMesh.position.x, commuterMesh.position.y + 1.98, commuterMesh.position.z);
          _projVec.project(camera);
          passengerScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 18, 76),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 56),
          };
          _projVec.set(
            playerAnchor.position.x - _tan.x * 2.1 + _right.x * 0.45,
            playerAnchor.position.y + 2.15,
            playerAnchor.position.z - _tan.z * 2.1 + _right.z * 0.45
          );
          _projVec.project(camera);
          helperScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 22, 80),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 56),
          };
        } else if (st.tourPhase === 'interior') {
          _projVec.set(commuterMesh.position.x, commuterMesh.position.y + 1.98, commuterMesh.position.z);
          _projVec.project(camera);
          passengerScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 20, 78),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 58),
          };
          _projVec.copy(hubAnchors.staffHeadWorld);
          _projVec.project(camera);
          staffScreen = {
            x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 24, 80),
            y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 58),
          };
        } else if (st.tourPhase === 'driving') {
          if (st.vehicleType === 'leguna' && st.cameraMode !== 'rider') {
            _projVec.set(
              playerAnchor.position.x - fwdXNow * 2.1 + rightXNow * 0.45,
              playerAnchor.position.y + 2.15,
              playerAnchor.position.z - fwdZNow * 2.1 + rightZNow * 0.45
            );
            _projVec.project(camera);
            if (_projVec.z < 1) {
              helperScreen = {
                x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 22, 76),
                y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 54),
              };
            }
          }
          if (sim.lastReactAgent && sim.reactAgentTimer > 0) {
            _projVec.set(
              sim.lastReactAgent.mesh.position.x,
              sim.lastReactAgent.mesh.position.y + 2.2,
              sim.lastReactAgent.mesh.position.z
            );
            _projVec.project(camera);
            if (_projVec.z < 1) {
              otherDriverScreen = {
                x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 22, 78),
                y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 50),
              };
            }
          }
        }

        st.onTelemetry({
          progressT: sim.progressT,
          headingRad,
          speedKmh: Math.abs(rawSpeedKmh),
          worldX: playerAnchor.position.x,
          worldZ: playerAnchor.position.z,
          gear,
          isBraking: sim.isBraking,
          targetDistKm,
          targetTurnHintBn,
          passengerScreen,
          driverScreen,
          staffScreen,
          helperScreen,
          otherDriverScreen,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('webglcontextlost', onContextLost);
      disposeGroup(currentVehicleMesh);
      disposeGroup(commuterMesh);
      disposeGroup(standbyLeguna);
      disposeGroup(standbyRickshaw);
      stopCrowdMap.forEach((slots) => {
        for (const s of slots) disposeGroup(s.mesh);
      });
      for (const actor of alightingActors) {
        disposeGroup(actor);
      }
      world.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === mount) {
        mount.removeChild(dom);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#12161c] text-slate-200 p-8 text-center">
        <div className="max-w-md space-y-2">
          <h2 className="text-xl font-semibold">3D WebGL ভিউ লোড করা যাচ্ছে না</h2>
          <p className="text-sm text-slate-400">
            আপনার ব্রাউজারে হার্ডওয়্যার অ্যাক্সেলারেশন চালু করুন অথবা ২ডি রুট ম্যাপ ব্যবহার করুন।
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative touch-none"
      aria-label="Uttara North Metro Station to ToguMogu Parenting Hub 3D Google Maps street route and interior walkthrough"
    />
  );
};
