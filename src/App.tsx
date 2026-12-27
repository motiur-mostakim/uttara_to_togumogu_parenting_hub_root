import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Bell,
  Building2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronUp,
  Compass,
  DoorOpen,
  Eye,
  Flame,
  Footprints,
  Gamepad2,
  Gauge,
  Map as MapIcon,
  MessageCircleQuestion,
  Navigation,
  OctagonX,
  Pause,
  Play,
  ReceiptText,
  RotateCcw,
  ShoppingBasket,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DhakaRouteCanvas,
  GameRouteTarget,
  LegunaStopActivity,
  ManualDriveInput,
  MetroMenuStep,
  ObstacleCollisionInfo,
  RouteTelemetry,
  VehicleCollisionInfo,
  VehicleNearMissInfo,
} from './components/DhakaRouteCanvas';
import { FullRouteMapModal } from './components/FullRouteMapModal';
import { RadarMinimap } from './components/RadarMinimap';
import {
  BasketItemsState,
  CameraMode,
  DialogueSpeaker,
  DriveControlMode,
  formatBengaliNumber,
  getActiveWaypointIndex,
  InteriorZone,
  LegunaStopSpec,
  ROUTE_WAYPOINTS,
  TOTAL_ROUTE_KM,
  TourPhase,
  VEHICLES,
  VehicleType,
} from './data/routeData';
import { voiceNavigator } from './utils/voiceNavigator';

interface DialogueStep {
  speaker: DialogueSpeaker;
  roleBn: string;
  textBn: string;
  minMs: number;
  maxMs: number;
}

const FARE_DIALOGUE: DialogueStep[] = [
  {
    speaker: 'passenger',
    roleBn: 'যাত্রী',
    textBn: 'ওই মামা, টগুমগু প্যারেন্টিং হাবে যাবেন?',
    minMs: 2400,
    maxMs: 5200,
  },
  {
    speaker: 'driver',
    roleBn: 'ড্রাইভার',
    textBn: 'চলেন।',
    minMs: 1100,
    maxMs: 3200,
  },
  {
    speaker: 'passenger',
    roleBn: 'যাত্রী',
    textBn: 'কত?',
    minMs: 1000,
    maxMs: 3000,
  },
  {
    speaker: 'driver',
    roleBn: 'ড্রাইভার',
    textBn: '৪০ টাকা।',
    minMs: 1450,
    maxMs: 3600,
  },
];

interface ShopDialogueBubble {
  speaker: DialogueSpeaker;
  roleBn: string;
  textBn: string;
  stepNum?: number;
  totalSteps?: number;
}

const SHOP_LINES: Record<number, { speaker: DialogueSpeaker; roleBn: string; textBn: string; minMs: number; maxMs: number }> = {
  4: {
    speaker: 'passenger',
    roleBn: 'ক্রেতা',
    textBn: 'ভাইয়া, ডায়াপার আর বাচ্চাদের বই কোন দিকে?',
    minMs: 2400,
    maxMs: 5200,
  },
  5: {
    speaker: 'staff',
    roleBn: 'টগুমগু স্টাফ',
    textBn: 'ডায়াপার বাম পাশের শেলফে, আর বাচ্চাদের বই ও স্ট্রলার ডান পাশের আইলে আছে।',
    minMs: 3200,
    maxMs: 6400,
  },
  6: {
    speaker: 'passenger',
    roleBn: 'ক্রেতা',
    textBn: 'ভাইয়া, বেবি ডায়াপার কোন দিকে?',
    minMs: 2000,
    maxMs: 4400,
  },
  7: {
    speaker: 'staff',
    roleBn: 'টগুমগু স্টাফ',
    textBn: 'বাম পাশের শেলফেই সব ব্র্যান্ডের বেবি ডায়াপার সাজানো আছে, চলুন দেখে নিন।',
    minMs: 3000,
    maxMs: 6000,
  },
  8: {
    speaker: 'passenger',
    roleBn: 'ক্রেতা',
    textBn: 'বাচ্চাদের গল্পের বই কোন দিকে?',
    minMs: 2000,
    maxMs: 4400,
  },
  9: {
    speaker: 'staff',
    roleBn: 'টগুমগু স্টাফ',
    textBn: 'ডান পাশের আইলেই বাচ্চাদের গল্পের বই আর স্ট্রলার রাখা আছে।',
    minMs: 2800,
    maxMs: 5600,
  },
  18: {
    speaker: 'passenger',
    roleBn: 'ক্রেতা',
    textBn: 'ভাইয়া, এগুলোর বিল করেন।',
    minMs: 1700,
    maxMs: 4000,
  },
  19: {
    speaker: 'staff',
    roleBn: 'টগুমগু রিসেপশন',
    textBn: 'জি ভাইয়া, হয়ে গেছে—আপনার মোট বিল ১,৪৫০ টাকা। ধন্যবাদ!',
    minMs: 3200,
    maxMs: 6500,
  },
};

const COLLISION_REACTION_LINES = [
  { id: 15, textBn: 'ওই মামা, চোখে দেখেন না?!' },
  { id: 16, textBn: 'কামটা করলেন কী?! গাড়ি লাগায় দিলেন!' },
] as const;

const NEAR_MISS_REACTION_LINE = {
  id: 17,
  textBn: 'আরে মামা, আরেকটু হলেই তো লাগায় দিতেন! কামটা করলেন কী?!',
} as const;

const GAME_VEHICLE_OPTIONS: { id: VehicleType; label: string; topSpeedBn: string }[] = [
  { id: 'leguna', label: 'লেগুনা', topSpeedBn: '৫৪ কিমি/ঘণ্টা' },
  { id: 'rickshaw', label: 'রিকশা', topSpeedBn: '১৮ কিমি/ঘণ্টা' },
  { id: 'car', label: 'কার', topSpeedBn: '৮২ কিমি/ঘণ্টা' },
  { id: 'bus', label: 'বাস', topSpeedBn: '৬২ কিমি/ঘণ্টা' },
];

const GAME_ROUTE_TARGET_META: Record<
  GameRouteTarget,
  { labelBn: string; destinationBn: string }
> = {
  hub: { labelBn: 'টগুমগু হাব', destinationBn: 'টগুমগু প্যারেন্টিং হাবে পৌঁছেছেন' },
  metro: { labelBn: 'মেট্রো স্টেশন', destinationBn: 'উত্তরা উত্তর মেট্রো স্টেশনে পৌঁছেছেন' },
  freeroam: { labelBn: 'ফ্রি ড্রাইভ', destinationBn: 'উত্তরা ফ্রি ড্রাইভ' },
};

export default function App() {
  const [vehicleType, setVehicleType] = useState<VehicleType>('rickshaw');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [tourPhase, setTourPhase] = useState<TourPhase>('metro_exit');
  const [controlMode, setControlMode] = useState<DriveControlMode>('auto');
  const [metroMenuStep, setMetroMenuStep] = useState<MetroMenuStep>('main');
  const [isGameMode, setIsGameMode] = useState<boolean>(false);
  const [gameRouteTarget, setGameRouteTarget] = useState<GameRouteTarget>('hub');
  const [gameFinished, setGameFinished] = useState<boolean>(false);
  const [gameScore, setGameScore] = useState<number>(0);
  const [maxSpeedKmh, setMaxSpeedKmh] = useState<number>(0);
  const [comboToast, setComboToast] = useState<string | null>(null);

  const [dialogueStepIdx, setDialogueStepIdx] = useState<number | null>(null);
  const [dialogueRunId, setDialogueRunId] = useState<number>(0);
  const [speechBlockedHint, setSpeechBlockedHint] = useState<boolean>(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [interiorZone, setInteriorZone] = useState<InteriorZone>('lobby');
  const [basketItems, setBasketItems] = useState<BasketItemsState>({
    diapers: false,
    books: false,
    toys: false,
  });
  const [isPickingItem, setIsPickingItem] = useState<boolean>(false);
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [billPaid, setBillPaid] = useState<boolean>(false);
  const [shopDialogue, setShopDialogue] = useState<ShopDialogueBubble | null>(null);
  const [liftRide, setLiftRide] = useState<{ targetFloor: 'G' | '2' | '3' | '5'; seq: number } | null>(null);
  const [isRidingLift, setIsRidingLift] = useState<boolean>(false);

  // Leguna stop-and-go state (Stand, Gol Chottor, Khalpar) & ৳10 arrival fare state
  const [legunaStopPause, setLegunaStopPause] = useState<boolean>(false);
  const [legunaOccupiedExtraSeats, setLegunaOccupiedExtraSeats] = useState<number>(0);
  const [legunaStopActivity, setLegunaStopActivity] = useState<LegunaStopActivity | null>(null);
  const [activeStopNameBn, setActiveStopNameBn] = useState<string | null>(null);
  const [legunaCallout, setLegunaCallout] = useState<ShopDialogueBubble | null>(null);
  const [legunaHandingCash, setLegunaHandingCash] = useState<boolean>(false);
  const [legunaFareBubble, setLegunaFareBubble] = useState<ShopDialogueBubble | null>(null);

  // Manual-drive game mode state (collision, near-miss, angry Dhaka driver shout & score)
  const [streetReactionBubble, setStreetReactionBubble] = useState<ShopDialogueBubble | null>(null);
  const [collisionAlert, setCollisionAlert] = useState<string | null>(null);
  const [collisionAlertTone, setCollisionAlertTone] = useState<'danger' | 'warn'>('danger');
  const [collisionFlash, setCollisionFlash] = useState<boolean>(false);
  const [manualGameStats, setManualGameStats] = useState<{ crashes: number; nearMisses: number }>({
    crashes: 0,
    nearMisses: 0,
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [showRouteRibbon, setShowRouteRibbon] = useState<boolean>(true);

  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [mapOpen, setMapOpen] = useState<boolean>(false);
  const [activePedal, setActivePedal] = useState<keyof ManualDriveInput | null>(null);

  const shopSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const legunaStopSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const legunaOccupiedExtraSeatsRef = useRef<number>(0);
  const streetReactionSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const collisionLineToggleRef = useRef<number>(0);
  const collisionTimerRef = useRef<number | null>(null);
  const collisionFlashTimerRef = useRef<number | null>(null);
  const comboToastTimerRef = useRef<number | null>(null);
  const isGameModeRef = useRef<boolean>(false);
  isGameModeRef.current = isGameMode;

  const manualInputRef = useRef<ManualDriveInput>({
    accelerate: false,
    decelerate: false,
    brake: false,
    left: false,
    right: false,
  });

  const [telemetry, setTelemetry] = useState<RouteTelemetry>({
    progressT: 0.004,
    headingRad: 0,
    speedKmh: 0,
    worldX: 0,
    worldZ: 0,
    gear: 'P',
    isBraking: false,
  });

  const setManualPedal = useCallback((key: keyof ManualDriveInput, pressed: boolean) => {
    manualInputRef.current[key] = pressed;
    setActivePedal((prev) => (pressed ? key : prev === key ? null : prev));
  }, []);

  const clearManualInputs = useCallback(() => {
    manualInputRef.current.accelerate = false;
    manualInputRef.current.decelerate = false;
    manualInputRef.current.brake = false;
    manualInputRef.current.left = false;
    manualInputRef.current.right = false;
    setActivePedal(null);
  }, []);

  const [seekRequest, setSeekRequest] = useState<{ t: number; seq: number } | null>(null);
  const voiceEnabledRef = useRef(voiceEnabled);
  const vehicleTypeRef = useRef(vehicleType);
  const isPlayingRef = useRef(isPlaying);
  const controlModeRef = useRef(controlMode);
  voiceEnabledRef.current = voiceEnabled;
  vehicleTypeRef.current = vehicleType;
  isPlayingRef.current = isPlaying;
  controlModeRef.current = controlMode;

  const activeWaypointIdx = getActiveWaypointIndex(telemetry.progressT);
  const activeWaypoint = ROUTE_WAYPOINTS[activeWaypointIdx];
  const activeVehicle = VEHICLES[vehicleType];
  const activeFareDialogue =
    tourPhase === 'negotiating' && dialogueStepIdx !== null
      ? FARE_DIALOGUE[dialogueStepIdx] ?? null
      : null;

  const activeBubble: ShopDialogueBubble | null = activeFareDialogue
    ? {
        speaker: activeFareDialogue.speaker,
        roleBn: activeFareDialogue.roleBn,
        textBn: activeFareDialogue.textBn,
        stepNum: (dialogueStepIdx ?? 0) + 1,
        totalSteps: FARE_DIALOGUE.length,
      }
    : tourPhase === 'leguna_fare'
    ? legunaFareBubble
    : tourPhase === 'interior'
    ? shopDialogue
    : tourPhase === 'driving' && controlMode === 'manual'
    ? streetReactionBubble
    : tourPhase === 'driving' && controlMode === 'auto' && vehicleType === 'leguna'
    ? legunaCallout
    : null;

  const basketCount =
    (basketItems.diapers ? 1 : 0) +
    (basketItems.books ? 1 : 0) +
    (basketItems.toys ? 1 : 0);

  const isAtHub =
    tourPhase === 'exterior' || tourPhase === 'entering' || tourPhase === 'interior';
  const hasArrivedAtHub = isAtHub || tourPhase === 'leguna_fare';
  const isAtMetroExit =
    tourPhase === 'metro_exit' || tourPhase === 'negotiating' || tourPhase === 'boarding';
  const coveredKm = hasArrivedAtHub
    ? TOTAL_ROUTE_KM
    : isAtMetroExit
    ? 0
    : Math.min(TOTAL_ROUTE_KM, telemetry.progressT * TOTAL_ROUTE_KM);
  const remainingKm = Math.max(0, TOTAL_ROUTE_KM - coveredKm);
  const remainingMin = hasArrivedAtHub
    ? 0
    : isAtMetroExit
    ? activeVehicle.etaMinutes
    : Math.max(0, Math.ceil(activeVehicle.etaMinutes * (1 - telemetry.progressT)));

  // Unlock Web Audio on first gesture (clips synthesize on-demand and cache permanently on server + client)
  useEffect(() => {
    const unlock = () => {
      voiceNavigator.unlockAudio();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      voiceNavigator.stopVehicleAudio();
    };
  }, []);

  const cancelLegunaStopSequence = useCallback(() => {
    legunaStopSignalRef.current.cancelled = true;
    setLegunaStopPause(false);
    setLegunaStopActivity(null);
    setActiveStopNameBn(null);
    setLegunaCallout(null);
  }, []);

  const cancelStreetReaction = useCallback(() => {
    streetReactionSignalRef.current.cancelled = true;
    setStreetReactionBubble(null);
  }, []);

  // Cancel active Leguna stop sequence if switching vehicle, entering manual mode, or leaving driving
  useEffect(() => {
    if (vehicleType !== 'leguna' || tourPhase !== 'driving' || controlMode !== 'auto') {
      cancelLegunaStopSequence();
    }
  }, [vehicleType, tourPhase, controlMode, cancelLegunaStopSequence]);

  // Cancel manual-drive street reactions when leaving manual driving
  useEffect(() => {
    if (tourPhase !== 'driving' || controlMode !== 'manual') {
      cancelStreetReaction();
    }
  }, [tourPhase, controlMode, cancelStreetReaction]);

  // Continuous speed-reactive background sound for whichever vehicle is currently selected!
  useEffect(() => {
    const drivingActive =
      voiceEnabled &&
      tourPhase === 'driving' &&
      !legunaStopPause &&
      (controlMode === 'manual' ? telemetry.speedKmh > 0 : isPlaying);
    voiceNavigator.updateVehicleAudio(vehicleType, telemetry.speedKmh, drivingActive);
  }, [
    vehicleType,
    telemetry.speedKmh,
    voiceEnabled,
    tourPhase,
    controlMode,
    isPlaying,
    legunaStopPause,
  ]);

  // Choreographed 4-line Bangla Rickshaw fare conversation with exact text-to-voice sync!
  useEffect(() => {
    if (tourPhase !== 'negotiating') {
      setDialogueStepIdx(null);
      setSpeechBlockedHint(false);
      setTtsError(null);
      return;
    }

    const signal = { cancelled: false };
    setSpeechBlockedHint(false);
    setTtsError(null);

    (async () => {
      for (let i = 0; i < FARE_DIALOGUE.length; i++) {
        if (signal.cancelled) return;
        const step = FARE_DIALOGUE[i];
        setDialogueStepIdx(null);

        const res = await voiceNavigator.playDialogueLine(i, {
          voiceEnabled: voiceEnabledRef.current,
          minDurationMs: step.minMs,
          maxDurationMs: step.maxMs,
          fallbackText: step.textBn,
          onAudioStart: () => {
            if (!signal.cancelled) setDialogueStepIdx(i);
          },
          signal,
        });

        if (signal.cancelled) return;
        if (res.error) {
          setTtsError(res.error);
        } else if (res.blockedByAutoplay) {
          setSpeechBlockedHint(true);
        } else if (res.speechStarted) {
          setSpeechBlockedHint(false);
          setTtsError(null);
        }
      }

      if (signal.cancelled) return;
      setDialogueStepIdx(null);
      if (vehicleTypeRef.current === 'rickshaw') {
        voiceNavigator.playRickshawBell();
      }
      setIsPlaying(true);
      setTourPhase('boarding');
    })();

    return () => {
      signal.cancelled = true;
      voiceNavigator.stop();
    };
  }, [tourPhase, dialogueRunId]);

  // Leguna Arrival ৳10 Fare Payment beside the rear helper ("মামা, কত?" -> "দশ টাকা দেন।" -> pink ৳10 note -> enter shop!)
  useEffect(() => {
    if (tourPhase !== 'leguna_fare') {
      setLegunaFareBubble(null);
      setLegunaHandingCash(false);
      return;
    }

    const signal = { cancelled: false };
    setLegunaFareBubble(null);
    setLegunaHandingCash(false);

    const waitMs = (ms: number) =>
      new Promise<void>((resolve) => {
        if (signal.cancelled) {
          resolve();
          return;
        }
        window.setTimeout(() => resolve(), ms);
      });

    (async () => {
      // Allow commuter to step off the rear of the Leguna and turn toward the helper
      await waitMs(680);
      if (signal.cancelled) return;

      await voiceNavigator.playDialogueLine(13, {
        voiceEnabled: voiceEnabledRef.current,
        minDurationMs: 1200,
        maxDurationMs: 3200,
        fallbackText: 'মামা, কত?',
        onAudioStart: () => {
          if (!signal.cancelled) {
            setLegunaFareBubble({
              speaker: 'passenger',
              roleBn: 'যাত্রী',
              textBn: 'মামা, কত?',
              stepNum: 1,
              totalSteps: 2,
            });
          }
        },
        signal,
      });
      if (signal.cancelled) return;
      setLegunaFareBubble(null);

      await waitMs(180);
      if (signal.cancelled) return;

      await voiceNavigator.playDialogueLine(14, {
        voiceEnabled: voiceEnabledRef.current,
        minDurationMs: 1450,
        maxDurationMs: 3600,
        fallbackText: 'দশ টাকা দেন।',
        onAudioStart: () => {
          if (!signal.cancelled) {
            setLegunaFareBubble({
              speaker: 'helper',
              roleBn: 'হেল্পার (লেগুনা)',
              textBn: 'দশ টাকা দেন।',
              stepNum: 2,
              totalSteps: 2,
            });
          }
        },
        signal,
      });
      if (signal.cancelled) return;

      // Passenger hands the pink ৳10 banknote to the helper, then walks straight into ToguMogu Shop!
      setLegunaHandingCash(true);
      if (voiceEnabledRef.current) {
        voiceNavigator.playBasketItemSound();
      }
      await waitMs(1150);
      if (signal.cancelled) return;

      setLegunaFareBubble(null);
      setLegunaHandingCash(false);
      setInteriorZone('lobby');
      setBasketItems({ diapers: false, books: false, toys: false });
      setTourPhase('entering');
    })();

    return () => {
      signal.cancelled = true;
      setLegunaFareBubble(null);
      setLegunaHandingCash(false);
      voiceNavigator.stop();
    };
  }, [tourPhase]);

  // Keyboard shortcuts (Game Mode manual controls handled in canvas; Hub Auto Tour is 100% hands-free!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
      } else if (e.code === 'KeyH') {
        setMenuOpen(false);
        setHudCollapsed((c) => !c);
      } else if (e.code === 'KeyM') {
        setMenuOpen(false);
        setMapOpen((m) => !m);
      } else if (e.code === 'Escape') {
        setMenuOpen(false);
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const waitShopMs = (ms: number, signal: { cancelled: boolean }) =>
    new Promise<void>((resolve) => {
      if (signal.cancelled) {
        resolve();
        return;
      }
      window.setTimeout(() => resolve(), ms);
    });

  const cancelShopSequence = useCallback(() => {
    shopSignalRef.current.cancelled = true;
    setShopDialogue(null);
    setIsPickingItem(false);
    setIsCheckingOut(false);
  }, []);

  const pickItemAtZone = useCallback(
    async (
      zone: 'playzone' | 'lounge' | 'shop',
      itemKey: keyof BasketItemsState,
      walkMs: number,
      signal: { cancelled: boolean }
    ) => {
      setInteriorZone(zone);
      await waitShopMs(walkMs, signal);
      if (signal.cancelled) return;
      setIsPickingItem(true);
      await waitShopMs(950, signal);
      if (signal.cancelled) return;
      setBasketItems((prev) => {
        if (!prev[itemKey] && voiceEnabledRef.current) {
          voiceNavigator.playBasketItemSound();
        }
        return { ...prev, [itemKey]: true };
      });
      await waitShopMs(480, signal);
      if (signal.cancelled) return;
      setIsPickingItem(false);
    },
    []
  );

  // Walk back to Reception counter -> "ভাইয়া, এগুলোর বিল করেন।" -> POS scan chime -> "জি ভাইয়া, হয়ে গেছে—আপনার মোট বিল ১,৪৫০ টাকা। ধন্যবাদ!"
  const executeReceptionCheckout = useCallback(
    async (signal: { cancelled: boolean }, walkBackMs = 1250) => {
      setInteriorZone('lobby');
      await waitShopMs(walkBackMs, signal);
      if (signal.cancelled) return;

      const askMeta = SHOP_LINES[18];
      setShopDialogue(null);
      await voiceNavigator.playDialogueLine(18, {
        voiceEnabled: voiceEnabledRef.current,
        minDurationMs: askMeta.minMs,
        maxDurationMs: askMeta.maxMs,
        fallbackText: askMeta.textBn,
        onAudioStart: () => {
          if (!signal.cancelled) {
            setShopDialogue({
              speaker: askMeta.speaker,
              roleBn: askMeta.roleBn,
              textBn: askMeta.textBn,
              stepNum: 1,
              totalSteps: 2,
            });
          }
        },
        signal,
      });
      if (signal.cancelled) return;
      setShopDialogue(null);

      // Customer hands payment at Reception while cashier scans items with realistic POS beep + ka-ching!
      setIsCheckingOut(true);
      if (voiceEnabledRef.current) {
        voiceNavigator.playCheckoutBillSound();
      }
      await waitShopMs(520, signal);
      if (signal.cancelled) return;

      const replyMeta = SHOP_LINES[19];
      await voiceNavigator.playDialogueLine(19, {
        voiceEnabled: voiceEnabledRef.current,
        minDurationMs: replyMeta.minMs,
        maxDurationMs: replyMeta.maxMs,
        fallbackText: replyMeta.textBn,
        onAudioStart: () => {
          if (!signal.cancelled) {
            setShopDialogue({
              speaker: replyMeta.speaker,
              roleBn: replyMeta.roleBn,
              textBn: replyMeta.textBn,
              stepNum: 2,
              totalSteps: 2,
            });
          }
        },
        signal,
      });
      if (signal.cancelled) return;

      setBillPaid(true);
      setIsCheckingOut(false);
      setShopDialogue(null);
    },
    []
  );

  const runCheckoutBilling = useCallback(async () => {
    voiceNavigator.unlockAudio();
    cancelShopSequence();
    voiceNavigator.stop();
    const signal = { cancelled: false };
    shopSignalRef.current = signal;
    setTourPhase('interior');
    await executeReceptionCheckout(signal, 900);
  }, [cancelShopSequence, executeReceptionCheckout]);

  // Interactive & automatic Bangla Shop Q&A + Basket Shopping + Reception Billing inside ToguMogu Family & Kids Shop!
  const runShopChoreography = useCallback(
    async (mode: 'intro' | 'diapers' | 'books') => {
      cancelShopSequence();
      voiceNavigator.stop();
      const signal = { cancelled: false };
      shopSignalRef.current = signal;

      const linePair =
        mode === 'intro' ? [4, 5] : mode === 'diapers' ? [6, 7] : [8, 9];

      setTourPhase('interior');
      setInteriorZone('lobby');
      if (mode === 'intro') {
        setBillPaid(false);
      }
      await waitShopMs(350, signal);
      if (signal.cancelled) return;

      for (let i = 0; i < linePair.length; i++) {
        if (signal.cancelled) return;
        const id = linePair[i];
        const meta = SHOP_LINES[id];
        setShopDialogue(null);
        await voiceNavigator.playDialogueLine(id, {
          voiceEnabled: voiceEnabledRef.current,
          minDurationMs: meta.minMs,
          maxDurationMs: meta.maxMs,
          fallbackText: meta.textBn,
          onAudioStart: () => {
            if (!signal.cancelled) {
              setShopDialogue({
                speaker: meta.speaker,
                roleBn: meta.roleBn,
                textBn: meta.textBn,
                stepNum: i + 1,
                totalSteps: linePair.length,
              });
            }
          },
          signal,
        });
        if (signal.cancelled) return;
      }

      setShopDialogue(null);

      if (mode === 'intro') {
        await pickItemAtZone('playzone', 'diapers', 1250, signal);
        if (signal.cancelled) return;
        await pickItemAtZone('lounge', 'books', 1450, signal);
        if (signal.cancelled) return;
        await pickItemAtZone('shop', 'toys', 1200, signal);
        if (signal.cancelled) return;
        // Shopping done! Walk back to Reception counter and ask cashier to make the bill!
        await executeReceptionCheckout(signal, 1350);
      } else if (mode === 'diapers') {
        await pickItemAtZone('playzone', 'diapers', 1250, signal);
      } else {
        await pickItemAtZone('lounge', 'books', 1350, signal);
      }
    },
    [cancelShopSequence, pickItemAtZone, executeReceptionCheckout]
  );

  // Automatically cancel shop shopping routine when leaving interior phase
  useEffect(() => {
    if (tourPhase !== 'interior') {
      cancelShopSequence();
    }
  }, [tourPhase, cancelShopSequence]);

  // Live arcade score ticker & max-speed tracker in Baper Rasta-style Game Mode!
  const speedRef = useRef<number>(0);
  speedRef.current = telemetry.speedKmh;
  useEffect(() => {
    if (!isGameMode || tourPhase !== 'driving' || controlMode !== 'manual' || gameFinished) {
      return;
    }
    const id = window.setInterval(() => {
      const spd = speedRef.current;
      if (spd > 6) {
        setGameScore((s) => s + Math.max(2, Math.round(spd * 0.45)));
        setMaxSpeedKmh((m) => (spd > m ? Math.round(spd) : m));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [isGameMode, tourPhase, controlMode, gameFinished]);

  const animateStopProgress = (
    durationMs: number,
    onStep: (p: number) => void,
    signal: { cancelled: boolean }
  ) =>
    new Promise<void>((resolve) => {
      if (signal.cancelled) {
        resolve();
        return;
      }
      const start = performance.now();
      const frame = (now: number) => {
        if (signal.cancelled) {
          resolve();
          return;
        }
        const p = Math.min(1, (now - start) / durationMs);
        onStep(p);
        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });

  // Choreographed Auto-Leguna Stop-and-Go sequence at Leguna Stand, Gol Chottor Mor, and Khalpar Mor!
  const handleLegunaStopReached = useCallback(
    (stop: LegunaStopSpec) => {
      if (vehicleTypeRef.current !== 'leguna' || controlModeRef.current !== 'auto') return;

      cancelLegunaStopSequence();
      voiceNavigator.stop();
      const signal = { cancelled: false };
      legunaStopSignalRef.current = signal;

      setLegunaStopPause(true);
      setActiveStopNameBn(stop.nameBn);

      (async () => {
        await waitShopMs(380, signal);
        if (signal.cancelled) return;

        // 1) Alighting passengers step down at Khalpar Mor (or any stop with alightingCount > 0)
        const alightingNow = Math.min(legunaOccupiedExtraSeatsRef.current, stop.alightingCount);
        if (alightingNow > 0) {
          legunaOccupiedExtraSeatsRef.current = Math.max(
            0,
            legunaOccupiedExtraSeatsRef.current - alightingNow
          );
          setLegunaOccupiedExtraSeats(legunaOccupiedExtraSeatsRef.current);

          await animateStopProgress(
            1450,
            (progress01) => {
              setLegunaStopActivity({ stopId: stop.id, stage: 'alighting', progress01 });
            },
            signal
          );
          if (signal.cancelled) return;
        }

        // 2) Rear helper calls out for passengers with 100% synced Bangla voice + bubble!
        setLegunaStopActivity({ stopId: stop.id, stage: 'calling', progress01: 0 });
        await voiceNavigator.playDialogueLine(stop.helperLineId, {
          voiceEnabled: voiceEnabledRef.current,
          minDurationMs: 2100,
          maxDurationMs: 5200,
          fallbackText: stop.helperTextBn,
          onAudioStart: () => {
            if (!signal.cancelled) {
              setLegunaCallout({
                speaker: 'helper',
                roleBn: `হেল্পার · ${stop.nameBn}`,
                textBn: stop.helperTextBn,
              });
            }
          },
          signal,
        });
        if (signal.cancelled) return;
        setLegunaCallout(null);

        // 3) Waiting roadside passengers walk from curb into the Leguna if seats are free
        const freeSeats = Math.max(0, 4 - legunaOccupiedExtraSeatsRef.current);
        const boardingNow = Math.min(freeSeats, stop.boardingCount);
        if (boardingNow > 0) {
          await animateStopProgress(
            1550,
            (progress01) => {
              setLegunaStopActivity({ stopId: stop.id, stage: 'boarding', progress01 });
            },
            signal
          );
          if (signal.cancelled) return;

          legunaOccupiedExtraSeatsRef.current = Math.min(
            4,
            legunaOccupiedExtraSeatsRef.current + boardingNow
          );
          setLegunaOccupiedExtraSeats(legunaOccupiedExtraSeatsRef.current);
        }

        await waitShopMs(340, signal);
        if (signal.cancelled) return;

        setLegunaStopActivity(null);
        setActiveStopNameBn(null);
        setLegunaStopPause(false);
      })();
    },
    [cancelLegunaStopSequence]
  );

  // Trigger synced Bangla angry Dhaka driver reaction in Manual Drive game mode
  const triggerStreetReaction = useCallback(
    (lineId: number, roleBn: string, textBn: string, delayMs = 0) => {
      cancelStreetReaction();
      voiceNavigator.stop();
      const signal = { cancelled: false };
      streetReactionSignalRef.current = signal;

      (async () => {
        if (delayMs > 0) {
          await waitShopMs(delayMs, signal);
          if (signal.cancelled) return;
        }
        await voiceNavigator.playDialogueLine(lineId, {
          voiceEnabled: voiceEnabledRef.current,
          minDurationMs: 1850,
          maxDurationMs: 4600,
          fallbackText: textBn,
          onAudioStart: () => {
            if (!signal.cancelled) {
              setStreetReactionBubble({
                speaker: 'other_driver',
                roleBn,
                textBn,
              });
            }
          },
          signal,
        });
        if (!signal.cancelled) {
          setStreetReactionBubble(null);
        }
      })();
    },
    [cancelStreetReaction]
  );

  // Manual Drive brake screech / rim-brake sound
  const handleManualBrake = useCallback((speedKmh: number) => {
    if (voiceEnabledRef.current) {
      voiceNavigator.playBrakeSound(speedKmh, vehicleTypeRef.current);
    }
  }, []);

  // Real manual-drive collision handler: crash audio + red flash + score penalty + angry Dhaka driver shout!
  const handleVehicleCollision = useCallback(
    (info: VehicleCollisionInfo) => {
      setManualGameStats((prev) => ({ ...prev, crashes: prev.crashes + 1 }));
      if (isGameModeRef.current) {
        setGameScore((s) => Math.max(0, s - 100));
      }
      if (voiceEnabledRef.current) {
        voiceNavigator.playCollisionSound(info.severity, vehicleTypeRef.current);
      }
      const hitLabel = VEHICLES[info.hitVehicleKind]?.nameBn ?? 'গাড়ি';
      setCollisionAlertTone('danger');
      setCollisionAlert(`${hitLabel}র সাথে ধাক্কা লেগেছে! সাবধানে চালান`);
      setCollisionFlash(true);

      if (collisionFlashTimerRef.current) {
        window.clearTimeout(collisionFlashTimerRef.current);
      }
      collisionFlashTimerRef.current = window.setTimeout(() => {
        setCollisionFlash(false);
      }, 360);

      if (collisionTimerRef.current) {
        window.clearTimeout(collisionTimerRef.current);
      }
      collisionTimerRef.current = window.setTimeout(() => {
        setCollisionAlert(null);
      }, 2600);

      const line =
        COLLISION_REACTION_LINES[
          collisionLineToggleRef.current % COLLISION_REACTION_LINES.length
        ];
      collisionLineToggleRef.current += 1;
      triggerStreetReaction(line.id, `${hitLabel} চালক`, line.textBn, 220);
    },
    [triggerStreetReaction]
  );

  // Real manual-drive close-shave near-miss handler: startled double horn + +150 overtake combo + angry Dhaka driver shout!
  const handleVehicleNearMiss = useCallback(
    (info: VehicleNearMissInfo) => {
      setManualGameStats((prev) => ({ ...prev, nearMisses: prev.nearMisses + 1 }));
      if (isGameModeRef.current) {
        setGameScore((s) => s + 150);
        setComboToast('ক্লোজ ওভারটেক! +১৫০');
        if (comboToastTimerRef.current) {
          window.clearTimeout(comboToastTimerRef.current);
        }
        comboToastTimerRef.current = window.setTimeout(() => {
          setComboToast(null);
        }, 1750);
      }
      if (voiceEnabledRef.current) {
        voiceNavigator.playNearMissHornSound(info.hitVehicleKind);
      }
      const hitLabel = VEHICLES[info.hitVehicleKind]?.nameBn ?? 'গাড়ি';
      setCollisionAlertTone('warn');
      setCollisionAlert(`আরেকটু হলেই ${hitLabel}তে লেগে যেত! পাশ কাটিয়ে চালান`);

      if (collisionTimerRef.current) {
        window.clearTimeout(collisionTimerRef.current);
      }
      collisionTimerRef.current = window.setTimeout(() => {
        setCollisionAlert(null);
      }, 2400);

      triggerStreetReaction(
        NEAR_MISS_REACTION_LINE.id,
        `${hitLabel} চালক`,
        NEAR_MISS_REACTION_LINE.textBn,
        240
      );
    },
    [triggerStreetReaction]
  );

  // Solid obstacle crash handler (divider, roundabout curb, road edge, or parked roadside vehicle!)
  const handleObstacleCollision = useCallback((info: ObstacleCollisionInfo) => {
    setManualGameStats((prev) => ({ ...prev, crashes: prev.crashes + 1 }));
    if (isGameModeRef.current) {
      setGameScore((s) => Math.max(0, s - 50));
    }
    if (voiceEnabledRef.current) {
      voiceNavigator.playObstacleCrashSound(info.severity, info.kind);
    }
    const labelByKind: Record<ObstacleCollisionInfo['kind'], string> = {
      divider: 'ডিভাইডারে ধাক্কা লেগেছে! রাস্তার ভেতরে চালান',
      roundabout: 'গোল চত্বরের কার্বে ধাক্কা লেগেছে!',
      curb: 'রাস্তার কিনারায় ধাক্কা লেগেছে! রাস্তার ভেতরে থাকুন',
      parked: 'পার্ক করা গাড়িতে ধাক্কা লেগেছে! সাবধানে চালান',
    };
    setCollisionAlertTone('danger');
    setCollisionAlert(labelByKind[info.kind]);
    setCollisionFlash(true);

    if (collisionFlashTimerRef.current) {
      window.clearTimeout(collisionFlashTimerRef.current);
    }
    collisionFlashTimerRef.current = window.setTimeout(() => {
      setCollisionFlash(false);
    }, 320);

    if (collisionTimerRef.current) {
      window.clearTimeout(collisionTimerRef.current);
    }
    collisionTimerRef.current = window.setTimeout(() => {
      setCollisionAlert(null);
    }, 2200);
  }, []);

  const handleGameFinish = useCallback(() => {
    clearManualInputs();
    setGameFinished(true);
    setGameScore((s) => s + 500);
    if (voiceEnabledRef.current) {
      voiceNavigator.playCheckoutBillSound();
    }
  }, [clearManualInputs]);

  const handleTelemetry = useCallback((next: RouteTelemetry) => {
    setTelemetry(next);
  }, []);

  // Automatic transition callbacks from 3D Canvas
  const handleTourPhaseChange = useCallback(
    (nextPhase: TourPhase) => {
      setTourPhase(nextPhase);
      if (nextPhase === 'driving') {
        setIsPlaying(true);
      } else if (nextPhase === 'interior') {
        // Arrived inside ToguMogu Family & Kids Shop: carry basket, ask Staff where diapers & books are, shop, then bill at Reception!
        setBasketItems({ diapers: false, books: false, toys: false });
        setBillPaid(false);
        void runShopChoreography('intro');
      }
    },
    [runShopChoreography]
  );

  // Start Hub Ride (Rickshaw / Leguna) OR launch 100% Driver-Controlled Baper Rasta Game Mode!
  const handleBoardAndDepart = useCallback(
    (
      chosenVehicle?: VehicleType,
      mode: DriveControlMode = 'auto',
      skipConversation = false,
      startGame = false
    ) => {
      voiceNavigator.unlockAudio();
      cancelShopSequence();
      cancelLegunaStopSequence();
      cancelStreetReaction();
      clearManualInputs();
      legunaOccupiedExtraSeatsRef.current = 0;
      setLegunaOccupiedExtraSeats(0);
      setManualGameStats({ crashes: 0, nearMisses: 0 });
      setGameScore(0);
      setMaxSpeedKmh(0);
      setGameFinished(false);
      setGameRouteTarget('hub');
      setComboToast(null);
      setIsGameMode(startGame);
      setControlMode(mode);
      setSpeedMultiplier(1);
      setMenuOpen(false);
      const targetVehicle = chosenVehicle ?? vehicleType;
      if (chosenVehicle) {
        setVehicleType(chosenVehicle);
      }
      setIsPlaying(true);

      if (mode === 'auto' && !skipConversation && targetVehicle === 'rickshaw') {
        setTourPhase('negotiating');
        setDialogueRunId((n) => n + 1);
        return;
      }

      if (targetVehicle === 'rickshaw') {
        voiceNavigator.playRickshawBell();
      }
      setTourPhase('boarding');
    },
    [
      vehicleType,
      clearManualInputs,
      cancelShopSequence,
      cancelLegunaStopSequence,
      cancelStreetReaction,
    ]
  );

  const handleJumpToRoute = useCallback(
    (t: number) => {
      cancelLegunaStopSequence();
      setGameFinished(false);
      setTourPhase('driving');
      setSeekRequest((prev) => ({ t, seq: (prev?.seq ?? 0) + 1 }));
    },
    [cancelLegunaStopSequence]
  );

  const handleJumpToBuildingShowcase = useCallback(() => {
    cancelShopSequence();
    cancelLegunaStopSequence();
    cancelStreetReaction();
    setIsGameMode(false);
    setGameFinished(false);
    setIsPlaying(true);
    setSeekRequest((prev) => ({ t: 0.986, seq: (prev?.seq ?? 0) + 1 }));
    setTourPhase('exterior');
  }, [cancelShopSequence, cancelLegunaStopSequence, cancelStreetReaction]);

  const handleEnterBuildingNow = useCallback(() => {
    voiceNavigator.unlockAudio();
    cancelShopSequence();
    cancelLegunaStopSequence();
    cancelStreetReaction();
    setIsGameMode(false);
    setGameFinished(false);
    setBillPaid(false);
    setBasketItems({ diapers: false, books: false, toys: false });
    setSeekRequest((prev) => ({ t: 0.986, seq: (prev?.seq ?? 0) + 1 }));
    setInteriorZone('lobby');
    setTourPhase('entering');
  }, [cancelShopSequence, cancelLegunaStopSequence, cancelStreetReaction]);

  const handleSelectInteriorZone = useCallback(
    (zone: InteriorZone) => {
      voiceNavigator.unlockAudio();
      cancelShopSequence();
      voiceNavigator.stop();
      setTourPhase('interior');
      setInteriorZone(zone);

      const zoneItemMap: Partial<Record<InteriorZone, keyof BasketItemsState>> = {
        playzone: 'diapers',
        lounge: 'books',
        shop: 'toys',
      };
      const itemKey = zoneItemMap[zone];
      if (itemKey) {
        const signal = { cancelled: false };
        shopSignalRef.current = signal;
        void pickItemAtZone(zone as 'playzone' | 'lounge' | 'shop', itemKey, 950, signal);
      }
    },
    [cancelShopSequence, pickItemAtZone]
  );

  const handleRideLift = useCallback(
    (targetFloor: 'G' | '2' | '3' | '5') => {
      voiceNavigator.unlockAudio();
      cancelShopSequence();
      voiceNavigator.stop();
      setTourPhase('interior');
      setIsRidingLift(true);
      setLiftRide((prev) => ({ targetFloor, seq: (prev?.seq ?? 0) + 1 }));
    },
    [cancelShopSequence]
  );

  const handleLiftRideComplete = useCallback((floor: 'G' | '2' | '3' | '5') => {
    setIsRidingLift(false);
    setInteriorZone(
      floor === '5'
        ? 'pathshala_lobby'
        : floor === '3'
        ? 'circle_cafe'
        : floor === '2'
        ? 'upper_floor'
        : 'lift_stairs'
    );
  }, []);

  const handleLiftChime = useCallback((dir: 'up' | 'down' | 'arrive') => {
    if (voiceEnabledRef.current) {
      voiceNavigator.playLiftChimeSound(dir);
    }
  }, []);

  const handleRestart = (initialMenuStep: MetroMenuStep = 'main') => {
    voiceNavigator.unlockAudio();
    voiceNavigator.stop();
    voiceNavigator.stopVehicleAudio();
    cancelShopSequence();
    cancelLegunaStopSequence();
    cancelStreetReaction();
    clearManualInputs();
    legunaOccupiedExtraSeatsRef.current = 0;
    setLegunaOccupiedExtraSeats(0);
    setManualGameStats({ crashes: 0, nearMisses: 0 });
    setGameScore(0);
    setMaxSpeedKmh(0);
    setGameFinished(false);
    setGameRouteTarget('hub');
    setComboToast(null);
    setIsGameMode(false);
    setBillPaid(false);
    setCollisionAlert(null);
    setControlMode('auto');
    setMetroMenuStep(initialMenuStep);
    setInteriorZone('lobby');
    setIsRidingLift(false);
    setBasketItems({ diapers: false, books: false, toys: false });
    setIsPlaying(true);
    setSeekRequest((prev) => ({ t: 0.004, seq: (prev?.seq ?? 0) + 1 }));
    setTourPhase('metro_exit');
  };

  const cycleGameRouteTarget = useCallback(() => {
    setGameFinished(false);
    setGameRouteTarget((prev) =>
      prev === 'hub' ? 'metro' : prev === 'metro' ? 'freeroam' : 'hub'
    );
  }, []);

  const handleReplayGame = () => {
    voiceNavigator.unlockAudio();
    voiceNavigator.stop();
    cancelStreetReaction();
    clearManualInputs();
    setManualGameStats({ crashes: 0, nearMisses: 0 });
    setGameScore(0);
    setMaxSpeedKmh(0);
    setGameFinished(false);
    setGameRouteTarget('hub');
    setComboToast(null);
    setCollisionAlert(null);
    setIsGameMode(true);
    setControlMode('manual');
    setSeekRequest((prev) => ({ t: 0.004, seq: (prev?.seq ?? 0) + 1 }));
    setTourPhase('driving');
  };

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      voiceNavigator.stop();
      voiceNavigator.stopVehicleAudio();
      setVoiceEnabled(false);
    } else {
      voiceNavigator.unlockAudio();
      setVoiceEnabled(true);
      voiceEnabledRef.current = true;
    }
  };

  const handleVehicleChange = (nextVehicle: VehicleType) => {
    voiceNavigator.unlockAudio();
    setVehicleType(nextVehicle);
    if (nextVehicle === 'rickshaw') {
      voiceNavigator.playRickshawBell();
    }
  };

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#12161c]">
      {/* Full-Viewport 3D Dhaka Google Maps Route + ToguMogu Building & Interior */}
      <DhakaRouteCanvas
        vehicleType={vehicleType}
        cameraMode={cameraMode}
        tourPhase={tourPhase}
        controlMode={controlMode}
        metroMenuStep={metroMenuStep}
        isGameMode={isGameMode}
        gameRouteTarget={gameRouteTarget}
        activeDialogueSpeaker={activeBubble?.speaker ?? null}
        interiorZone={interiorZone}
        basketItems={basketItems}
        isPickingItem={isPickingItem}
        isCheckingOut={isCheckingOut}
        legunaStopPause={legunaStopPause}
        legunaOccupiedExtraSeats={legunaOccupiedExtraSeats}
        legunaStopActivity={legunaStopActivity}
        legunaHandingCash={legunaHandingCash}
        liftRide={liftRide}
        isPlaying={isPlaying}
        speedMultiplier={speedMultiplier}
        showRouteRibbon={showRouteRibbon}
        manualInputRef={manualInputRef}
        seekRequest={seekRequest}
        onTelemetry={handleTelemetry}
        onTourPhaseChange={handleTourPhaseChange}
        onLegunaStopReached={handleLegunaStopReached}
        onVehicleCollision={handleVehicleCollision}
        onVehicleNearMiss={handleVehicleNearMiss}
        onObstacleCollision={handleObstacleCollision}
        onManualBrake={handleManualBrake}
        onGameFinish={handleGameFinish}
        onLiftRideComplete={handleLiftRideComplete}
        onLiftChime={handleLiftChime}
      />

      {/* GAME MODE FLOATING CLOSE-OVERTAKE COMBO TOAST */}
      {isGameMode && comboToast && !gameFinished && (
        <div className="pointer-events-none fixed top-24 left-3 sm:top-20 sm:left-1/2 sm:-translate-x-1/2 z-30">
          <div className="flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-2xl border border-amber-200">
            <Flame className="w-4 h-4 text-red-600 shrink-0" />
            <span>{comboToast}</span>
          </div>
        </div>
      )}

      {/* GAME MODE FINISH LINE SCORECARD AT TOGUMOGU PARENTING HUB */}
      {isGameMode && gameFinished && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#10151d]/96 border border-amber-400/40 shadow-2xl p-4 sm:p-5 text-slate-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center text-amber-300 shrink-0">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base font-extrabold text-white">
                  রেস সম্পন্ন! {GAME_ROUTE_TARGET_META[gameRouteTarget].destinationBn}
                </div>
                <div className="text-xs text-slate-400">
                  {activeVehicle.nameBn} নিজে চালিয়ে ও মোড় ঘুরিয়ে রুট সম্পন্ন করেছেন
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-xl bg-white/6 border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">মোট স্কোর</div>
                <div className="text-xl font-extrabold font-mono-num text-amber-300">
                  {formatBengaliNumber(gameScore)}
                </div>
              </div>
              <div className="rounded-xl bg-white/6 border border-white/10 p-3">
                <div className="text-[11px] text-slate-400">সর্বোচ্চ গতি</div>
                <div className="text-xl font-extrabold font-mono-num text-cyan-300">
                  {formatBengaliNumber(maxSpeedKmh)} <span className="text-xs font-normal">কিমি/ঘণ্টা</span>
                </div>
              </div>
              <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                <div className="text-[11px] text-slate-400">ক্লোজ ওভারটেক</div>
                <div className="text-base font-bold font-mono-num text-emerald-300">
                  {formatBengaliNumber(manualGameStats.nearMisses)}
                </div>
              </div>
              <div className="rounded-xl bg-white/6 border border-white/10 p-2.5">
                <div className="text-[11px] text-slate-400">ধাক্কা</div>
                <div className="text-base font-bold font-mono-num text-red-300">
                  {formatBengaliNumber(manualGameStats.crashes)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleReplayGame}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>আবার খেলুন</span>
              </button>
              <button
                type="button"
                onClick={() => handleRestart('game_vehicles')}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Car className="w-4 h-4" />
                <span>গাড়ি বদলান</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleEnterBuildingNow}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <DoorOpen className="w-4 h-4" />
              <span>টগুমগু শপে প্রবেশ করুন</span>
            </button>
          </div>
        </div>
      )}

      {/* BRIEF IMPACT BORDER FLASH ON REAL MANUAL-DRIVE TRAFFIC COLLISION */}
      <div
        className={`pointer-events-none fixed inset-0 z-20 transition-opacity duration-200 ${
          collisionFlash ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          boxShadow: 'inset 0 0 80px 14px rgba(239, 68, 68, 0.58)',
        }}
        aria-hidden="true"
      />

      {/* 3D-ANCHORED FLOATING BANGLA SPEECH BUBBLE (FARE, LEGUNA STOPS & ৳10 PAY, MANUAL STREET DRIVERS & SHOP Q&A) */}
      {activeBubble && (() => {
        const isPassenger = activeBubble.speaker === 'passenger';
        const isStaff = activeBubble.speaker === 'staff';
        const isHelper = activeBubble.speaker === 'helper';
        const isOtherDriver = activeBubble.speaker === 'other_driver';
        const anchor = isPassenger
          ? telemetry.passengerScreen ?? { x: 36, y: 38 }
          : isStaff
          ? telemetry.staffScreen ?? { x: 64, y: 34 }
          : isHelper
          ? telemetry.helperScreen ?? { x: 50, y: 24 }
          : isOtherDriver
          ? telemetry.otherDriverScreen ?? { x: 52, y: 26 }
          : telemetry.driverScreen ?? { x: 60, y: 36 };
        return (
          <div
            className="pointer-events-none fixed z-20 transition-all duration-300 ease-out"
            style={{
              left: `clamp(min(44vw, 172px), ${anchor.x}%, calc(100vw - min(44vw, 172px)))`,
              top: `clamp(138px, ${anchor.y}%, calc(100dvh - 175px))`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div className="relative mb-2 sm:mb-3 max-w-[min(340px,84vw)]">
              <div
                className={`rounded-2xl px-3 py-2 sm:px-4 sm:py-3 shadow-2xl border backdrop-blur-md ${
                  isPassenger
                    ? 'bg-white/95 text-slate-900 border-emerald-400/70'
                    : isStaff
                    ? 'bg-[#10151d]/95 text-white border-pink-400/65'
                    : isHelper
                    ? 'bg-amber-400/95 text-slate-950 border-amber-200'
                    : isOtherDriver
                    ? 'bg-red-600/95 text-white border-amber-300'
                    : 'bg-[#10151d]/95 text-white border-amber-400/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 sm:gap-3 mb-0.5 sm:mb-1">
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold tracking-wide ${
                      isPassenger
                        ? 'text-emerald-700'
                        : isStaff
                        ? 'text-pink-300'
                        : isHelper
                        ? 'text-slate-900/80'
                        : isOtherDriver
                        ? 'text-amber-200'
                        : 'text-amber-300'
                    }`}
                  >
                    {activeBubble.roleBn}
                  </span>
                  {activeBubble.stepNum && activeBubble.totalSteps && (
                    <span className="text-[10px] font-mono-num text-slate-400">
                      {formatBengaliNumber(activeBubble.stepNum)}/{formatBengaliNumber(activeBubble.totalSteps)}
                    </span>
                  )}
                </div>
                <div className="text-[13px] sm:text-base font-bold leading-snug">
                  “{activeBubble.textBn}”
                </div>
              </div>
              {/* Downward speech pointer tail aimed directly at speaker */}
              <div
                className={`w-3.5 h-3.5 rotate-45 mx-auto -mt-2 border-r border-b ${
                  isPassenger
                    ? 'bg-white/95 border-emerald-400/70'
                    : isStaff
                    ? 'bg-[#10151d]/95 border-pink-400/65'
                    : isHelper
                    ? 'bg-amber-400/95 border-amber-200'
                    : isOtherDriver
                    ? 'bg-red-600/95 border-amber-300'
                    : 'bg-[#10151d]/95 border-amber-400/60'
                }`}
              />
            </div>
          </div>
        );
      })()}

      {/* TOP-RIGHT: Exact Image-Matched Route Strip + Circular Radar Minimap */}
      <div className="pointer-events-none fixed top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] sm:top-3 sm:right-3 z-20 flex flex-col items-end gap-1.5 sm:gap-2.5 max-w-[calc(100vw-16px)]">
        <div className="pointer-events-auto rounded-lg bg-[#161a20]/92 border border-white/15 px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-lg text-right max-w-full">
          <div className="text-[11px] sm:text-sm font-semibold text-white leading-tight sm:whitespace-nowrap">
            <span className="sm:hidden">
              উত্তরা উত্তর → টগুমগু হাব · {formatBengaliNumber(TOTAL_ROUTE_KM)} কিমি
            </span>
            <span className="hidden sm:inline">
              রুট: উত্তরা উত্তর → টগুমগু প্যারেন্টিং হাব | দূরত্ব: {formatBengaliNumber(TOTAL_ROUTE_KM)} কিমি
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5 sm:gap-2 text-[10px] sm:text-[11px] text-slate-300 mt-0.5 font-mono-num">
            <span>
              {hasArrivedAtHub
                ? 'গন্তব্যে পৌঁছেছেন · হাউজ ৯'
                : `বাকি ${formatBengaliNumber(remainingKm.toFixed(2))} কিমি`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {hasArrivedAtHub ? 'সেক্টর ১২, উত্তরা' : `~${formatBengaliNumber(remainingMin)} মি.`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">{activeVehicle.fareEstimateBn}</span>
          </div>
        </div>

        <div className="pointer-events-auto">
          <RadarMinimap
            progressT={telemetry.progressT}
            headingRad={telemetry.headingRad}
            worldX={telemetry.worldX}
            worldZ={telemetry.worldZ}
            onOpenFullMap={() => setMapOpen(true)}
          />
        </div>
      </div>

      {/* CLICK-AWAY BACKDROP WHEN CONTROL MENU POPOVER IS OPEN */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* UNIFIED ADAPTIVE BOTTOM NAVIGATION DOCK + CLEAN POPOVER MENU */}
      {hudCollapsed ? (
        <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={() => setHudCollapsed(false)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10151d]/90 backdrop-blur-md border border-white/15 shadow-xl text-xs font-semibold text-slate-100 hover:bg-[#161d28] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronUp className="w-4 h-4 text-emerald-400" />
            <span>কন্ট্রোল দেখান</span>
          </button>
        </div>
      ) : (
        <div className="fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-16px)] sm:w-[min(700px,94vw)] flex flex-col items-center gap-2 sm:gap-2.5">
          {/* PROGRESSIVE DISCLOSURE POPOVER MENU (Vehicles, Camera, Speed, Voice, Map & Shortcuts) */}
          {menuOpen && (
            <div className="w-full sm:w-[min(480px,94vw)] max-h-[58dvh] overflow-y-auto self-end rounded-2xl bg-[#10151d]/95 backdrop-blur-xl border border-white/14 shadow-2xl p-3.5 sm:p-4 space-y-3.5 sm:space-y-4 text-slate-100">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">কন্ট্রোল ও সেটিংস</div>
                  <div className="text-[11px] text-slate-400">
                    বাহন, ক্যামেরা, গতি এবং ভয়েস নির্দেশনা কাস্টমাইজ করুন
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="মেনু বন্ধ করুন"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Section 1: Vehicle Picker (disabled during locked Hub Auto Tour) */}
              {(isGameMode || tourPhase === 'metro_exit') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>বাহন নির্বাচন</span>
                    <span className="text-slate-300 font-medium">{activeVehicle.fareEstimateBn}</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 bg-black/40 p-1 rounded-xl">
                    {(['rickshaw', 'leguna', 'cng', 'car', 'bus'] as VehicleType[]).map((vKey) => {
                      const v = VEHICLES[vKey];
                      const active = vehicleType === vKey;
                      return (
                        <button
                          key={vKey}
                          type="button"
                          onClick={() => handleVehicleChange(vKey)}
                          className={`px-2 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                            active
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-slate-300 hover:text-white hover:bg-white/8'
                          }`}
                        >
                          {v.nameBn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section 2: Camera View (no speed controls during Hub Auto Tour) */}
              {!isAtHub && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs text-slate-400">ক্যামেরা ভিউ</div>
                  <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl">
                    {(
                      [
                        { id: 'chase', label: 'চেজ' },
                        { id: 'rider', label: 'ভেতর' },
                        { id: 'aerial', label: 'ওপর' },
                      ] as { id: CameraMode; label: string }[]
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => setCameraMode(cam.id)}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          cameraMode === cam.id
                            ? 'bg-white/20 text-white'
                            : 'text-slate-300 hover:text-white hover:bg-white/8'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        <span>{cam.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 3: Audio, Route Ribbon & Quick Actions */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    voiceEnabled
                      ? 'bg-pink-600/25 border border-pink-400/40 text-pink-200'
                      : 'bg-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{voiceEnabled ? 'সাউন্ড ও ভয়েস চালু' : 'সাউন্ড মিউট'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRouteRibbon((r) => !r)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showRouteRibbon
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                      : 'bg-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>ডিরেকশন লাইন</span>
                </button>

                <button
                  type="button"
                  onClick={() => voiceNavigator.playRickshawBell()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>বেল</span>
                </button>
              </div>

              <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!isAtHub && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        handleJumpToBuildingShowcase();
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-600/25 hover:bg-teal-600/40 border border-teal-400/35 text-teal-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>সরাসরি টগুমগু হাব</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setMapOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/18 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>২ডি রুট ম্যাপ</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setHudCollapsed(true);
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  কন্ট্রোল লুকান
                </button>
              </div>
            </div>
          )}

          {/* SINGLE SLEEK ADAPTIVE BOTTOM DOCK */}
          <div className="w-full rounded-2xl bg-[#10151d]/92 backdrop-blur-xl border border-white/14 shadow-2xl px-3 py-2.5 sm:px-4 sm:py-3">
            {/* STATE 1: METRO STATION EXIT — Clean 2-Button Entry Gate -> Hub Vehicles (Rickshaw/Leguna) OR Game Vehicles (Leguna/Rickshaw/Car/Bus)! */}
            {tourPhase === 'metro_exit' && (
              <div className="flex flex-col gap-2 sm:gap-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {metroMenuStep !== 'main' && (
                      <button
                        type="button"
                        onClick={() => setMetroMenuStep('main')}
                        className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-slate-200 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>পিছনে</span>
                      </button>
                    )}
                    <span className="font-semibold text-emerald-300 leading-snug line-clamp-2 sm:truncate">
                      {metroMenuStep === 'main'
                        ? 'মেট্রো স্টেশন থেকে নেমেছেন — আপনি কী করতে চান?'
                        : metroMenuStep === 'hub_vehicles'
                        ? 'আপনার সামনে রিকশা ও লেগুনা এসেছে — বাহন বেছে নিন'
                        : 'বাপের রাস্তা স্টাইল গেম — যেকোনো গাড়ি নিয়ে নিজে ড্রাইভ করুন'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                      menuOpen
                        ? 'bg-white/20 text-white'
                        : 'bg-white/8 hover:bg-white/15 text-slate-200'
                    }`}
                    aria-label="কন্ট্রোল মেনু খুলুন"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>মেনু</span>
                  </button>
                </div>

                {/* STEP 1A: EXACT 2 MAIN BUTTONS ("টগুমগু প্যারেন্টিং হাবে যান" AND "গেম খেলুন") */}
                {metroMenuStep === 'main' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        voiceNavigator.unlockAudio();
                        setVehicleType('rickshaw');
                        setMetroMenuStep('hub_vehicles');
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-sm font-bold shadow-lg transition-colors cursor-pointer"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>টগুমগু প্যারেন্টিং হাবে যান</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        voiceNavigator.unlockAudio();
                        setVehicleType('leguna');
                        setMetroMenuStep('game_vehicles');
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold shadow-lg transition-colors cursor-pointer"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>গেম খেলুন</span>
                    </button>
                  </div>
                )}

                {/* STEP 1B: HUB RIDE CHOICE — RICKSHAW (৳40 Talk + Direct) OR LEGUNA (Stops + ৳10 Arrival Pay) */}
                {metroMenuStep === 'hub_vehicles' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleBoardAndDepart('rickshaw', 'auto', false, false)}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-white transition-colors cursor-pointer text-left"
                    >
                      <div>
                        <div className="text-sm font-bold">রিকশা</div>
                        <div className="text-[11px] text-emerald-200">ভাড়া কথা বলে · সরাসরি</div>
                      </div>
                      <span className="text-xs font-extrabold font-mono-num text-amber-300 shrink-0">
                        ৳৪০
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBoardAndDepart('leguna', 'auto', true, false)}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-white transition-colors cursor-pointer text-left"
                    >
                      <div>
                        <div className="text-sm font-bold">লেগুনা</div>
                        <div className="text-[11px] text-amber-200">মোড়ে মোড়ে যাত্রী উঠবে</div>
                      </div>
                      <span className="text-xs font-extrabold font-mono-num text-amber-300 shrink-0">
                        ৳১০
                      </span>
                    </button>
                  </div>
                )}

                {/* STEP 1C: GAME MODE VEHICLE PICKER — LEGUNA, RICKSHAW, CAR, BUS (100% Manual Baper Rasta Drive!) */}
                {metroMenuStep === 'game_vehicles' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {GAME_VEHICLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onMouseEnter={() => setVehicleType(opt.id)}
                        onClick={() => handleBoardAndDepart(opt.id, 'manual', true, true)}
                        className={`flex flex-col items-start px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer text-left ${
                          vehicleType === opt.id
                            ? 'bg-cyan-500/25 border-cyan-300 text-white shadow-md'
                            : 'bg-white/8 hover:bg-white/15 border-white/15 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-sm font-bold">
                          <Car className="w-3.5 h-3.5 text-amber-300" />
                          <span>{opt.label}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono-num mt-0.5">
                          {opt.topSpeedBn}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STATE 1B: NEGOTIATING FARE IN BANGLA ("ওই মামা... চলেন... কত?... ৪০ টাকা।") */}
            {tourPhase === 'negotiating' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white leading-snug line-clamp-2 sm:truncate">
                      {activeFareDialogue
                        ? `${activeFareDialogue.roleBn}: “${activeFareDialogue.textBn}”`
                        : 'ড্রাইভারের সাথে ভাড়া কথা হচ্ছে...'}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug line-clamp-1 sm:truncate">
                      {ttsError
                        ? `ভয়েস ত্রুটি: ${ttsError}`
                        : `কথোপকথন শেষে যাত্রী ${activeVehicle.nameBn}য় উঠে রওনা দেবেন`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 ml-auto shrink-0">
                  {speechBlockedHint && (
                    <button
                      type="button"
                      onClick={() => {
                        voiceNavigator.unlockAudio();
                        setSpeechBlockedHint(false);
                        setDialogueRunId((n) => n + 1);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>ভয়েস শুনুন</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRestart('main')}
                    title="শুরু থেকে দেখুন"
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                    aria-label="শুরু থেকে দেখুন"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STATE 2: BOARDING ANIMATION */}
            {tourPhase === 'boarding' && (
              <div className="flex items-center justify-between gap-3 py-0.5">
                <div className="flex items-center gap-2.5 text-xs font-medium text-emerald-200 min-w-0">
                  <Footprints className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="truncate">
                    {controlMode === 'manual'
                      ? `যাত্রী ${activeVehicle.nameBn}য় উঠছেন · নিজে ড্রাইভ মোড চালু হচ্ছে`
                      : `যাত্রী ${activeVehicle.nameBn}য় উঠছেন · অটো যাত্রা শুরু হচ্ছে`}
                  </span>
                </div>
                {isGameMode && (
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer shrink-0"
                    aria-label="কন্ট্রোল মেনু"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* STATE 3: PURE AUTO JOURNEY TO TOGUMOGU HUB (100% Hands-Free — Zero Speed, Left/Right, or Manual Controls!) */}
            {tourPhase === 'driving' && controlMode === 'auto' && (
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-[11px] text-slate-300 mb-1.5">
                    <span className="truncate font-semibold text-white">
                      {vehicleType === 'leguna' && activeStopNameBn
                        ? `স্টপেজ: ${activeStopNameBn} · যাত্রী ${formatBengaliNumber(
                            legunaOccupiedExtraSeats + 1
                          )}/${formatBengaliNumber(5)}`
                        : `${activeVehicle.nameBn} অটো যাত্রা · ${activeWaypoint.titleBn}`}
                    </span>
                    <span className="font-mono-num shrink-0 text-[10px] sm:text-[11px] text-slate-400">
                      {formatBengaliNumber(coveredKm.toFixed(1))} / {formatBengaliNumber(TOTAL_ROUTE_KM)} কিমি ·{' '}
                      {formatBengaliNumber(telemetry.speedKmh)} কিমি/ঘণ্টা
                    </span>
                  </div>
                  <div
                    className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden"
                    aria-label="অটো যাত্রার অগ্রগতি"
                  >
                    <div
                      className="h-full bg-pink-500 transition-[width] duration-200"
                      style={{
                        width: `${Math.min(100, Math.max(1, telemetry.progressT * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    title={voiceEnabled ? 'সাউন্ড মিউট করুন' : 'সাউন্ড চালু করুন'}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                    aria-label={voiceEnabled ? 'সাউন্ড মিউট করুন' : 'সাউন্ড চালু করুন'}
                  >
                    {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRestart('main')}
                    title="শুরু থেকে দেখুন"
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                    aria-label="শুরু থেকে দেখুন"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STATE 4: MANUAL DRIVING COCKPIT (Free-Roam Steering + Route Switcher + Pedals + Menu!) */}
            {tourPhase === 'driving' && controlMode === 'manual' && (
              <div className="space-y-2">
                {/* Compact Route Target & Live Turn Guidance Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/10 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 font-semibold shrink-0">
                      <Compass className="w-3 h-3" />
                      <span>লক্ষ্য: {GAME_ROUTE_TARGET_META[gameRouteTarget].labelBn}</span>
                    </span>
                    <span className="text-slate-200 font-semibold truncate">
                      {telemetry.targetTurnHintBn ?? '↑ সোজা চলুন'}
                      {gameRouteTarget !== 'freeroam' && typeof telemetry.targetDistKm === 'number'
                        ? ` · বাকি ${formatBengaliNumber(telemetry.targetDistKm.toFixed(2))} কিমি`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={cycleGameRouteTarget}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-amber-200 font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    title="রুট বদলান (টগুমগু হাব / মেট্রো স্টেশন / ফ্রি ড্রাইভ)"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>রুট বদলান</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
                  {/* Top Row on Mobile: Compact Speedometer + Quick Actions */}
                  <div className="flex items-center justify-between gap-2 sm:contents">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 sm:shrink-0 sm:order-1">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center font-mono-num font-bold text-xs sm:text-sm text-cyan-200 shrink-0">
                        {telemetry.gear}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white font-mono-num leading-tight">
                          {formatBengaliNumber(telemetry.speedKmh)}{' '}
                          <span className="text-[10px] sm:text-[11px] font-normal text-slate-400">কিমি/ঘণ্টা</span>
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                          {collisionAlert ? (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                collisionAlertTone === 'warn' ? 'text-amber-300' : 'text-red-400'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span className="truncate">{collisionAlert}</span>
                            </span>
                          ) : telemetry.isBraking ? (
                            'ব্রেক সক্রিয়'
                          ) : (
                            <>
                              <span className="sm:hidden">নিজে ড্রাইভ করুন</span>
                              <span className="hidden sm:inline">A/D মোড় ঘোরান · W/S গতি · Space ব্রেক</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Action (Game Mode: Switch Car / Restart — Hub Manual: Auto Return) + Menu */}
                    <div className="flex items-center gap-1.5 shrink-0 sm:order-3">
                      {isGameMode ? (
                        <>
                          <button
                            type="button"
                            onClick={handleReplayGame}
                            title="আবার শুরু করুন"
                            className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                            aria-label="আবার শুরু করুন"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRestart('game_vehicles')}
                            className="px-2 sm:px-2.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-[11px] sm:text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            গাড়ি বদলান
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            clearManualInputs();
                            setControlMode('auto');
                            setIsPlaying(true);
                          }}
                          className="px-2.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          অটো
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMenuOpen((o) => !o)}
                        className={`p-2 rounded-xl transition-colors cursor-pointer ${
                          menuOpen
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white/10 hover:bg-white/18 text-white'
                        }`}
                        aria-label="কন্ট্রোল মেনু খুলুন"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Ergonomic Steer & Pedal Cluster (Full-Width Thumb Grid on Mobile!) */}
                  <div className="grid grid-cols-5 sm:flex items-center gap-1.5 w-full sm:w-auto select-none sm:order-2">
                    <button
                      type="button"
                      onPointerDown={() => setManualPedal('left', true)}
                      onPointerUp={() => setManualPedal('left', false)}
                      onPointerLeave={() => setManualPedal('left', false)}
                      onPointerCancel={() => setManualPedal('left', false)}
                      className={`min-h-[44px] sm:min-h-0 flex items-center justify-center p-2.5 rounded-xl border transition-colors cursor-pointer touch-none ${
                        activePedal === 'left'
                          ? 'bg-white text-slate-950 border-white'
                          : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                      }`}
                      aria-label="বামে ঘোরান"
                    >
                      <ArrowLeft className="w-5 h-5 sm:w-4 sm:h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => setManualPedal('right', true)}
                      onPointerUp={() => setManualPedal('right', false)}
                      onPointerLeave={() => setManualPedal('right', false)}
                      onPointerCancel={() => setManualPedal('right', false)}
                      className={`min-h-[44px] sm:min-h-0 flex items-center justify-center p-2.5 rounded-xl border transition-colors cursor-pointer touch-none ${
                        activePedal === 'right'
                          ? 'bg-white text-slate-950 border-white'
                          : 'bg-white/8 hover:bg-white/15 text-white border-white/12'
                      }`}
                      aria-label="ডানে ঘোরান"
                    >
                      <ArrowRight className="w-5 h-5 sm:w-4 sm:h-4" />
                    </button>

                    <button
                      type="button"
                      onPointerDown={() => setManualPedal('decelerate', true)}
                      onPointerUp={() => setManualPedal('decelerate', false)}
                      onPointerLeave={() => setManualPedal('decelerate', false)}
                      onPointerCancel={() => setManualPedal('decelerate', false)}
                      className={`min-h-[44px] sm:min-h-0 flex items-center justify-center px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer touch-none whitespace-nowrap ${
                        activePedal === 'decelerate'
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-white/8 hover:bg-white/15 text-amber-200 border-white/12'
                      }`}
                    >
                      কমান
                    </button>

                    <button
                      type="button"
                      onPointerDown={() => setManualPedal('brake', true)}
                      onPointerUp={() => setManualPedal('brake', false)}
                      onPointerLeave={() => setManualPedal('brake', false)}
                      onPointerCancel={() => setManualPedal('brake', false)}
                      className={`min-h-[44px] sm:min-h-0 flex items-center justify-center gap-1 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer touch-none whitespace-nowrap ${
                        activePedal === 'brake' || telemetry.isBraking
                          ? 'bg-red-500 text-white border-red-300'
                          : 'bg-red-500/20 hover:bg-red-500/35 text-red-200 border-red-400/35'
                      }`}
                    >
                      <OctagonX className="w-3.5 h-3.5 shrink-0" />
                      <span>ব্রেক</span>
                    </button>

                    <button
                      type="button"
                      onPointerDown={() => setManualPedal('accelerate', true)}
                      onPointerUp={() => setManualPedal('accelerate', false)}
                      onPointerLeave={() => setManualPedal('accelerate', false)}
                      onPointerCancel={() => setManualPedal('accelerate', false)}
                      className={`min-h-[44px] sm:min-h-0 flex items-center justify-center gap-1 px-2 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer touch-none whitespace-nowrap ${
                        activePedal === 'accelerate'
                          ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50'
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">গতি</span>
                      <span className="hidden sm:inline">গতি বাড়ান</span>
                    </button>
                  </div>
                </div>

                {/* Slim Hairline Route Progress Bar + Live Baper Rasta Game Telemetry */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                  <input
                    type="range"
                    min={0.004}
                    max={0.992}
                    step={0.002}
                    value={telemetry.progressT}
                    onChange={(e) => handleJumpToRoute(parseFloat(e.target.value))}
                    aria-label="রুট অগ্রগতি স্লাইডার"
                    className="w-full route-scrubber"
                  />
                  <span className="text-[10px] sm:text-[11px] font-mono-num text-slate-300 shrink-0 flex flex-wrap items-center justify-between sm:justify-end gap-x-1.5 sm:whitespace-nowrap">
                    {isGameMode && (
                      <span className="text-amber-300 font-bold">
                        স্কোর: {formatBengaliNumber(gameScore)}
                      </span>
                    )}
                    <span>
                      ক্লোজ: {formatBengaliNumber(manualGameStats.nearMisses)} · ধাক্কা:{' '}
                      {formatBengaliNumber(manualGameStats.crashes)} ·{' '}
                      {formatBengaliNumber(coveredKm.toFixed(1))}/{formatBengaliNumber(TOTAL_ROUTE_KM)} কিমি
                    </span>
                  </span>
                </div>
              </div>
            )}

            {/* STATE 4B: LEGUNA ARRIVAL ৳10 FARE PAYMENT BEFORE ENTERING TOGUMOGU SHOP */}
            {tourPhase === 'leguna_fare' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 py-0.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white leading-snug line-clamp-2 sm:truncate">
                      {legunaHandingCash
                        ? 'যাত্রী হেল্পারকে ১০ টাকার নোট দিচ্ছেন...'
                        : legunaFareBubble
                        ? `${legunaFareBubble.roleBn}: “${legunaFareBubble.textBn}”`
                        : 'লেগুনা থেকে নেমে ১০ টাকা ভাড়া মিটিয়ে দিচ্ছেন...'}
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-1 sm:truncate">
                      লেগুনার সব যাত্রী নেমে একসাথে টগুমগু প্যারেন্টিং হাবে প্রবেশ করছেন
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 ml-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleEnterBuildingNow}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>সরাসরি শপে যান</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
                    aria-label="কন্ট্রোল মেনু"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STATE 5: AT TOGUMOGU PARENTING HUB (Active Basket Shopping + Bangla Staff Q&A + Zone Switcher!) */}
            {isAtHub && (
              <div className="flex flex-col gap-2.5">
                {/* Interactive Shopping Basket, Staff Q&A & Reception Billing Strip inside Family & Kids Shop */}
                {tourPhase === 'interior' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div className="flex items-center gap-2 text-xs text-slate-200 min-w-0">
                      {billPaid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <ShoppingBasket className="w-4 h-4 text-sky-400 shrink-0" />
                      )}
                      <span className="font-semibold text-white whitespace-nowrap">
                        {billPaid
                          ? 'বিল পরিশোধিত · ৳১,৪৫০'
                          : `ঝুড়িতে ${formatBengaliNumber(basketCount)}/${formatBengaliNumber(3)}টি পণ্য`}
                      </span>
                      <span className="text-slate-400 truncate hidden sm:inline">
                        {isCheckingOut
                          ? 'রিসেপশনে বিল করা হচ্ছে...'
                          : billPaid
                          ? 'ধন্যবাদ! টগুমগু থেকে কেনাকাটা সম্পন্ন'
                          : isPickingItem
                          ? 'শেলফ থেকে ঝুড়িতে পণ্য নিচ্ছেন...'
                          : basketCount === 3
                          ? 'সব পণ্য নেওয়া হয়েছে · রিসেপশনে বিল করুন'
                          : 'স্টাফকে জিজ্ঞেস করুন বা শেলফে যান'}
                      </span>
                    </div>

                    <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1.5 sm:ml-auto">
                      <button
                        type="button"
                        onClick={() => {
                          voiceNavigator.unlockAudio();
                          void runShopChoreography('diapers');
                        }}
                        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-sky-500/18 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircleQuestion className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                        <span className="sm:hidden">ডায়াপার কোথায়?</span>
                        <span className="hidden sm:inline">ডায়াপার কোন দিকে?</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          voiceNavigator.unlockAudio();
                          void runShopChoreography('books');
                        }}
                        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageCircleQuestion className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                        <span className="sm:hidden">বই কোথায়?</span>
                        <span className="hidden sm:inline">বই কোন দিকে?</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void runCheckoutBilling()}
                        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/45 border border-emerald-400/45 text-emerald-100 text-[10px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ReceiptText className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
                        <span className="sm:hidden">{billPaid ? 'বিল দেখুন' : 'বিল করুন'}</span>
                        <span className="hidden sm:inline">{billPaid ? 'আবার বিল দেখুন' : 'রিসেপশনে বিল করুন'}</span>
                      </button>

                      <div className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-purple-950/60 border border-purple-400/40">
                        <ArrowUpDown className="w-3 h-3 text-purple-300 shrink-0" />
                        <span className="text-[10px] sm:text-xs font-semibold text-purple-200 mr-0.5 whitespace-nowrap">
                          {isRidingLift ? 'চলছে...' : 'লিফট:'}
                        </span>
                        {(['G', '2', '3', '5'] as const).map((fl) => {
                          const currentFloor =
                            interiorZone === 'pathshala_lobby' ||
                            interiorZone === 'pathshala_yellow' ||
                            interiorZone === 'pathshala_glass1' ||
                            interiorZone === 'pathshala_glass2'
                              ? '5'
                              : interiorZone === 'circle_cafe' ||
                                interiorZone === 'circle_games' ||
                                interiorZone === 'circle_counter'
                              ? '3'
                              : interiorZone === 'upper_floor'
                              ? '2'
                              : 'G';
                          const isCurrent = currentFloor === fl;
                          return (
                            <button
                              key={fl}
                              type="button"
                              disabled={isRidingLift || isCurrent}
                              onClick={() => handleRideLift(fl)}
                              className={`min-w-[24px] px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-extrabold transition-colors ${
                                isCurrent
                                  ? 'bg-purple-400 text-slate-950 cursor-default'
                                  : isRidingLift
                                  ? 'bg-white/10 text-slate-400 cursor-wait'
                                  : 'bg-white/12 hover:bg-purple-500 text-white cursor-pointer'
                              }`}
                              title={
                                fl === 'G'
                                  ? 'নিচতলা (রিসেপশন ও শপ)'
                                  : fl === '2'
                                  ? '২য় তলা (Upper Floor)'
                                  : fl === '3'
                                  ? '৩য় তলা (The Circle Cafe)'
                                  : '৫ম তলা (ToguMogu Pathshala ভিডিও ট্যুর)'
                              }
                            >
                              {fl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Floor 3: The Circle Cafe & Community Space quick view strip */}
                {tourPhase === 'interior' &&
                  (interiorZone === 'circle_cafe' ||
                    interiorZone === 'circle_games' ||
                    interiorZone === 'circle_counter') && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 border-b border-white/10">
                      <span className="text-[11px] font-bold text-rose-300 whitespace-nowrap shrink-0 mr-1">
                        The Circle:
                      </span>
                      {(
                        [
                          { id: 'circle_cafe', label: 'ক্যাফে ও মিউরাল' },
                          { id: 'circle_games', label: 'ক্যারাম ও দাবা' },
                          { id: 'circle_counter', label: 'নেসক্যাফে ও কাউন্টার' },
                        ] as { id: InteriorZone; label: string }[]
                      ).map((view) => {
                        const active = interiorZone === view.id;
                        return (
                          <button
                            key={view.id}
                            type="button"
                            onClick={() => handleSelectInteriorZone(view.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              active
                                ? 'bg-rose-500 text-white'
                                : 'bg-white/8 text-slate-200 hover:bg-white/15'
                            }`}
                          >
                            {view.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                {/* Floor 5: ToguMogu Pathshala quick view strip + guided video tour replay */}
                {tourPhase === 'interior' &&
                  (interiorZone === 'pathshala_lobby' ||
                    interiorZone === 'pathshala_yellow' ||
                    interiorZone === 'pathshala_glass1' ||
                    interiorZone === 'pathshala_glass2') && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 border-b border-white/10">
                      <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap shrink-0 mr-1">
                        Pathshala:
                      </span>
                      {(
                        [
                          { id: 'pathshala_lobby', label: 'লবি ও অফিস' },
                          { id: 'pathshala_yellow', label: 'হলুদ ক্লাসরুম' },
                          { id: 'pathshala_glass1', label: 'গ্লাস ক্লাসরুম ১' },
                          { id: 'pathshala_glass2', label: 'গ্লাস ২ ও ওয়াশরুম' },
                        ] as { id: InteriorZone; label: string }[]
                      ).map((view) => {
                        const active = interiorZone === view.id;
                        return (
                          <button
                            key={view.id}
                            type="button"
                            onClick={() => handleSelectInteriorZone(view.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/8 text-slate-200 hover:bg-white/15'
                            }`}
                          >
                            {view.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleRideLift('5')}
                        disabled={isRidingLift}
                        className="ml-auto px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 bg-purple-600/80 hover:bg-purple-500 text-white cursor-pointer disabled:opacity-50"
                      >
                        {isRidingLift ? 'ট্যুর চলছে...' : '▶ ভিডিও ট্যুর'}
                      </button>
                    </div>
                  )}

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
                  {/* Clean Segmented Interior Zones */}
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl overflow-x-auto no-scrollbar max-w-full">
                    {(
                      [
                        { id: 'lobby', label: billPaid ? 'রিসেপশন ✓' : 'রিসেপশন' },
                        { id: 'lift_stairs', label: 'সিঁড়ি ও লিফট' },
                        { id: 'upper_floor', label: '২য় তলা' },
                        { id: 'circle_cafe', label: '৩য় তলা · The Circle' },
                        { id: 'pathshala_lobby', label: '৫ম তলা · পাঠশালা' },
                        { id: 'playzone', label: basketItems.diapers ? 'ডায়াপার ✓' : 'ডায়াপার' },
                        { id: 'lounge', label: basketItems.books ? 'বই ও স্ট্রলার ✓' : 'বই ও স্ট্রলার' },
                        { id: 'shop', label: basketItems.toys ? 'খেলনা ও ডল ✓' : 'খেলনা ও ডল' },
                      ] as { id: InteriorZone; label: string }[]
                    ).map((z) => {
                      const active =
                        tourPhase === 'interior' &&
                        (interiorZone === z.id ||
                          (z.id === 'circle_cafe' &&
                            (interiorZone === 'circle_games' ||
                              interiorZone === 'circle_counter')) ||
                          (z.id === 'pathshala_lobby' &&
                            (interiorZone === 'pathshala_yellow' ||
                              interiorZone === 'pathshala_glass1' ||
                              interiorZone === 'pathshala_glass2')));
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => handleSelectInteriorZone(z.id)}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? z.id === 'circle_cafe'
                                ? 'bg-rose-500 text-white'
                                : z.id === 'pathshala_lobby'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-teal-500 text-slate-950'
                              : 'text-slate-300 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {z.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    {tourPhase === 'exterior' ? (
                      <button
                        type="button"
                        onClick={handleEnterBuildingNow}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        <span>ভেতরে যান</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleJumpToBuildingShowcase}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>বিল্ডিং ভিউ</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRestart('main')}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>আবার দেখুন</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMenuOpen((o) => !o)}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        menuOpen
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white/10 hover:bg-white/18 text-white'
                      }`}
                      aria-label="কন্ট্রোল মেনু খুলুন"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Interactive Google Maps 2D Route Overlay */}
      <FullRouteMapModal
        isOpen={mapOpen}
        progressT={telemetry.progressT}
        activeWaypointIdx={activeWaypointIdx}
        vehicleType={vehicleType}
        onClose={() => setMapOpen(false)}
        onSelectWaypoint={(t) => handleJumpToRoute(t)}
        onPreviewBuilding={handleJumpToBuildingShowcase}
      />
    </div>
  );
}
