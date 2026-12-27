import * as THREE from 'three';

export type VehicleType = 'rickshaw' | 'leguna' | 'cng' | 'car' | 'bus';
export type CameraMode = 'chase' | 'rider' | 'aerial';
export type VoiceLang = 'bn' | 'en';
export type ManeuverType =
  | 'depart'
  | 'straight'
  | 'slight-right'
  | 'left'
  | 'right'
  | 'roundabout'
  | 'u-turn'
  | 'arrive';
export type TourPhase =
  | 'metro_exit'
  | 'negotiating'
  | 'boarding'
  | 'driving'
  | 'leguna_fare'
  | 'exterior'
  | 'entering'
  | 'interior';
export type DialogueSpeaker = 'passenger' | 'driver' | 'staff' | 'helper' | 'other_driver';
export interface BasketItemsState {
  diapers: boolean;
  books: boolean;
  toys: boolean;
}
export interface LegunaStopSpec {
  id: 'stand' | 'gol_chottor' | 'khalpar';
  t: number;
  nameBn: string;
  alightingCount: number;
  boardingCount: number;
  helperLineId: 10 | 11 | 12;
  helperTextBn: string;
}
export const LEGUNA_STOPS: LegunaStopSpec[] = [
  {
    id: 'stand',
    t: 0.034,
    nameBn: 'লেগুনা স্ট্যান্ড',
    alightingCount: 0,
    boardingCount: 2,
    helperLineId: 10,
    helperTextBn: 'টগুমগু প্যারেন্টিং হাব গেলে একজন!',
  },
  {
    id: 'gol_chottor',
    t: 0.285,
    nameBn: 'গোল চত্বর মোড়',
    alightingCount: 0,
    boardingCount: 2,
    helperLineId: 11,
    helperTextBn: 'ওই মামা, সিট খালি! একজন গেলে আসেন, প্যারেন্টিং হাব!',
  },
  {
    id: 'khalpar',
    t: 0.625,
    nameBn: 'খালপাড় মোড়',
    alightingCount: 2,
    boardingCount: 2,
    helperLineId: 12,
    helperTextBn: 'ওই একজন, একজন! টগুমগু আসেন, সিট খালি!',
  },
];
export type InteriorZone =
  | 'lobby'
  | 'playzone'
  | 'shop'
  | 'lounge'
  | 'lift_stairs'
  | 'upper_floor'
  | 'circle_cafe'
  | 'circle_games'
  | 'circle_counter'
  | 'pathshala_lobby'
  | 'pathshala_yellow'
  | 'pathshala_glass1'
  | 'pathshala_glass2';
export type DriveControlMode = 'auto' | 'manual';

export interface VehicleConfig {
  id: VehicleType;
  nameBn: string;
  nameEn: string;
  cruiseSpeedKmh: number;
  simSpeedT: number;
  etaMinutes: number;
  fareEstimateBn: string;
  fareEstimateEn: string;
  laneOffset: number;
  chaseCameraOffset: [number, number, number];
  riderCameraOffset: [number, number, number];
  tipBn: string;
  tipEn: string;
}

export interface RouteWaypoint {
  id: string;
  t: number;
  distanceKm: number;
  lat: number;
  lng: number;
  titleBn: string;
  titleEn: string;
  roadNameBn: string;
  roadNameEn: string;
  maneuver: ManeuverType;
  instructionBn: string;
  instructionEn: string;
  voiceBn: string;
  voiceEn: string;
  signTopBn?: string;
  signMidBn?: string;
  signBottomBn?: string;
  landmarkNoteBn: string;
  landmarkNoteEn: string;
}

export const TOTAL_ROUTE_KM = 2.4;

export const START_COORDS = { lat: 23.8693, lng: 90.3675 };
export const DEST_COORDS = { lat: 23.8742, lng: 90.3849 };

/** World-space center of Diabari Gol Chottor (Ahmed Sofa Sarani Roundabout) sitting to the RIGHT as you enter from Ahmed Sofa Sarani */
export const GOL_CHOTTOR_CENTER = new THREE.Vector3(21, 0, -274);
export const GOL_CHOTTOR_ISLAND_RADIUS = 19.5;

/** World-space centerline Z of Sonargaon Janapath Road divided boulevard (from Khalpar Mor past U-Turn) */
export const SONARGAON_BOULEVARD_Z = -274;
/** World-space X center of the Sector 12 main U-Turn opening (Image 10: Adrian Trade / Combe Restaurant) */
export const MAIN_UTURN_X = 865;
/** World-space X of ToguMogu Parenting Hub (directly opposite Hong Kong Center, right next to Bengal Agencies!) */
export const TOGUMOGU_HUB_X = 788;

/** Landmark t-positions along the route spline (kept centralized for 3D world & 2D map sync) */
export const LANDMARK_T = {
  stationFront: 0.0,
  stationUnderpass: 0.054,
  stationExit: 0.109,
  portalOverpass: 0.163,
  golChottorStart: 0.197,
  golChottorMid: 0.222,
  golChottorEnd: 0.287,
  fireService: 0.356,
  diabariModelSchool: 0.402,
  brtaOffice: 0.454,
  rupayanCity: 0.54,
  khalparBridge: 0.568,
  khalparMor: 0.626,
  rd17bHuida: 0.678,
  dhakaWomenCollege: 0.721,
  nationalBankAkij: 0.753,
  nurHabibEagle: 0.789,
  bestBuySupershop: 0.823,
  bengalTilesHongKong: 0.861,
  sector12UTurn: 0.928,
  bengalAgencies: 0.964,
  togumoguHub: 0.992,
} as const;

export const VEHICLES: Record<VehicleType, VehicleConfig> = {
  rickshaw: {
    id: 'rickshaw',
    nameBn: 'রিকশা',
    nameEn: 'Rickshaw',
    cruiseSpeedKmh: 16,
    simSpeedT: 0.0095,
    etaMinutes: 13,
    fareEstimateBn: '৳৫০–৭০',
    fareEstimateEn: '৳50–70',
    laneOffset: -5.0,
    chaseCameraOffset: [0, 3.3, 6.2],
    riderCameraOffset: [0, 1.85, 0.35],
    tipBn: 'উত্তরা উত্তর স্টেশনের শেষ মাথায় রিকশা ও লেগুনা দুই-ই পাওয়া যায়—রিকশায় সরাসরি হংকং সেন্টার পেরিয়ে ইউটার্ন নিয়ে টগুমগু হাবে যাওয়া যায়।',
    tipEn: 'Direct rickshaws wait right at Uttara North Metro exit alongside the Leguna stand and stop right after Bengal Agencies at ToguMogu Hub.',
  },
  leguna: {
    id: 'leguna',
    nameBn: 'লেগুনা',
    nameEn: 'Leguna',
    cruiseSpeedKmh: 24,
    simSpeedT: 0.013,
    etaMinutes: 10,
    fareEstimateBn: '৳১০',
    fareEstimateEn: '৳10',
    laneOffset: -3.8,
    chaseCameraOffset: [0, 3.8, 7.4],
    riderCameraOffset: [0, 1.95, 0.25],
    tipBn: 'উত্তরা উত্তর মেট্রো স্টেশনের শেষ মাথায় লেগুনা স্ট্যান্ড থেকে মাত্র ১৫–২০ টাকায় খালপাড় হয়ে সরাসরি সেক্টর ১২ হংকং সেন্টার / টগুমগু হাবে যাওয়া যায়।',
    tipEn: 'Board a Dhaka Leguna right at the Uttara North Metro north-end stand (৳15–20) straight via Khalpar to Sector 12 / ToguMogu Hub.',
  },
  cng: {
    id: 'cng',
    nameBn: 'সিএনজি',
    nameEn: 'CNG Auto',
    cruiseSpeedKmh: 28,
    simSpeedT: 0.0145,
    etaMinutes: 8,
    fareEstimateBn: '৳১০০–১৪০',
    fareEstimateEn: '৳100–140',
    laneOffset: -3.2,
    chaseCameraOffset: [0, 3.5, 6.8],
    riderCameraOffset: [0, 1.65, 0.4],
    tipBn: 'বৃষ্টি বা বাচ্চাদের সাথে আরামে যেতে সিএনজি অটোরিকশা সবচেয়ে সুবিধাজনক—ইউটার্ন ঘুরে সরাসরি গেটে নামা যায়।',
    tipEn: 'Comfortable family option taking the Sector 12 U-turn right to ToguMogu Hub gate.',
  },
  car: {
    id: 'car',
    nameBn: 'প্রাইভেট কার',
    nameEn: 'Private Car',
    cruiseSpeedKmh: 34,
    simSpeedT: 0.0175,
    etaMinutes: 7,
    fareEstimateBn: '৳১৬০–২৩০ (উবার/পাঠাও)',
    fareEstimateEn: '৳160–230 (Uber/Pathao)',
    laneOffset: -2.6,
    chaseCameraOffset: [0, 3.6, 7.6],
    riderCameraOffset: [-0.35, 1.48, 0.3],
    tipBn: 'সোনারগাঁও জনপথ দিয়ে হংকং সেন্টার পেরিয়ে ইউটার্ন নিয়ে বেঙ্গল এজেন্সীজ এর পরের বিল্ডিংয়ে সরাসরি ড্রপ-অফ করা যায়।',
    tipEn: 'Pass Hong Kong Center, take the next U-turn, pass Bengal Agencies and pull straight up to ToguMogu Parenting Hub.',
  },
  bus: {
    id: 'bus',
    nameBn: 'বিআরটিসি বাস',
    nameEn: 'BRTC Bus',
    cruiseSpeedKmh: 22,
    simSpeedT: 0.0125,
    etaMinutes: 11,
    fareEstimateBn: '৳১৫–২০ + ২ মিনিট হাঁটা',
    fareEstimateEn: '৳15–20 + 2 min walk',
    laneOffset: -3.6,
    chaseCameraOffset: [0, 5.4, 11.2],
    riderCameraOffset: [0, 3.65, 2.5],
    tipBn: 'খালপাড় মোড় বা হংকং সেন্টার স্টপে নেমে রাস্তা পার হয়েই বেঙ্গল এজেন্সীজ সংলগ্ন টগুমগু প্যারেন্টিং হাব।',
    tipEn: 'Alight near Hong Kong Center / Bengal Tiles stop and cross directly to ToguMogu Hub opposite it.',
  },
};

/**
 * Exact Google Street View & Google Maps aligned 3D route geometry from Uttara North Metro Station
 * to ToguMogu Parenting Hub (House 9, Sonargaon Janapath Road, Sector 12, Uttara — opposite Hong Kong Center, next to Bengal Agencies):
 *   1-6. Uttara North Station Front -> Underpass -> North End -> Portal Overpass -> Gol Chottor (Right) & Red-Brick Exhibition Centre (Ahead-Left)
 *   7-10. Uttara Fire Service (Left) -> BRTA Office (Left) -> Rupayan City Uttara (Left) -> Khalpar Bridge & Grand Mosque (Right)
 *   11. Khalpar Mor (Habib Complex Right) -> Xtreme Gym / Standard Bank / Walton Barriers -> HUIDA The Dhaka Sanitary (Left)
 *   12. Dhaka Women College & SEC Institute (Left) / Golden Buds (Median)
 *   13. National Bank PLC & Samsung (Left) / Akij Ceramics (Right)
 *   14. Nur Habib Pilot High School & Eagle Agency (Left) / 1st U-Turn & Ceramic Gallery (Right)
 *   15. Best Buy Supershop Red Glass Tower (Right)
 *   16. Bengal Tiles & Sanitary + Fresh (Left) -> Hong Kong Center & Swish (Left) — ToguMogu Parenting Hub visible directly opposite on Right!
 *   17. Take Main U-Turn (Adrian Trade / Unique Ceramic on Left; Combe Restaurant & Bar / Fresh Agency on Right)
 *   18. Drive West on South carriageway: Monalisa Sanitary & Bengal Agencies immediately on Left -> NEXT BUILDING ON LEFT IS TOGUMOGU PARENTING HUB!
 */
export const ROUTE_CONTROL_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(0, 0, 0),            // Uttara North Metro Station Front
  new THREE.Vector3(0, 0, -68),          // Directly underneath Uttara North Station
  new THREE.Vector3(0, 0, -136),         // Station North End & Rickshaw Stand
  new THREE.Vector3(0, 0, -204),         // Ahmed Sofa Sarani Portal Overpass (Arab Ali Member Rd)
  new THREE.Vector3(0, 0, -246),         // Approaching Gol Chottor
  new THREE.Vector3(-1, 0, -274),        // West arc of Gol Chottor (Red-Brick Exhibition Centre ahead-Left!)
  new THREE.Vector3(8, 0, -296),         // NW arc of Gol Chottor
  new THREE.Vector3(34, 0, -298),        // NE arc of Gol Chottor
  new THREE.Vector3(60, 0, -276),        // Exiting Gol Chottor East onto Sonargaon Janapath Rd
  new THREE.Vector3(160, 0, -274),       // Uttara Fire Service Station (Left)
  new THREE.Vector3(242, 0, -274),       // BRTA Dhaka Metro-3 Circle Office (Left)
  new THREE.Vector3(332, 0, -274),       // Approaching Khalpar U-Turn (Mosque Right, Rupayan City Left)
  new THREE.Vector3(404, 0, -274),       // Khalpar U-Turn + Mosque (Right) + Rupayan City Uttara (Left, right over Khalpar!)
  new THREE.Vector3(484, 0, -274),       // Khalpar Mor (Noyanogor Rd + Habib Complex Right)
  new THREE.Vector3(555, 0, -276.4),     // Rd 17B -> HUIDA The Dhaka Sanitary (North carriageway Eastbound)
  new THREE.Vector3(626, 0, -276.4),     // Dhaka Women College -> National Bank PLC & Akij Ceramics
  new THREE.Vector3(706, 0, -276.4),     // Nur Habib High School, Eagle Agency, 1st U-Turn -> Best Buy Supershop
  new THREE.Vector3(786, 0, -276.4),     // Bengal Tiles -> Hong Kong Center (Left) & Opposite ToguMogu (Right!)
  new THREE.Vector3(846, 0, -276.4),     // Approaching Main U-Turn (Adrian Trade Left, Combe Restaurant Right)
  new THREE.Vector3(862, 0, -276.2),     // Entering Main U-Turn gap
  new THREE.Vector3(866, 0, -274.0),     // Apex of 180° Right U-Turn!
  new THREE.Vector3(860, 0, -271.6),     // Exiting U-Turn Westbound onto South carriageway
  new THREE.Vector3(822, 0, -271.6),     // Monalisa Sanitary & Bengal Agencies immediately on Left!
  new THREE.Vector3(786, 0, -271.6),     // Next building on Left: ToguMogu Parenting Hub (House 9)!
];

export function createRouteCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(ROUTE_CONTROL_POINTS, false, 'centripetal', 0.45);
}

export const ROUTE_WAYPOINTS: RouteWaypoint[] = [
  {
    id: 'uttara-north-front',
    t: LANDMARK_T.stationFront,
    distanceKm: 0.0,
    lat: 23.8693,
    lng: 90.3675,
    titleBn: 'উত্তরা উত্তর মেট্রো স্টেশনের সামনে',
    titleEn: 'Uttara North Metro Station Front',
    roadNameBn: 'আহমদ ছফা সরণি (মেট্রো স্টেশন)',
    roadNameEn: 'Ahmed Sofa Sarani (Metro Station)',
    maneuver: 'depart',
    instructionBn: 'উত্তরা উত্তর মেট্রো স্টেশনের সামনে থেকে সোজা স্টেশনের নিচ দিয়ে চলুন',
    instructionEn: 'Head straight north underneath Uttara North Metro Station',
    voiceBn:
      'যাত্রা শুরু হচ্ছে উত্তরা উত্তর মেট্রো স্টেশনের সামনে, আহমদ ছফা সরণি থেকে। সামনেই উত্তরা উত্তর স্টেশনের লাল ইটের প্রবেশদ্বার ও ডানে মেট্রোরেল প্রদর্শনী কেন্দ্রের সাইনবোর্ড—এখন সোজা স্টেশনের নিচ দিয়ে এগিয়ে চলুন।',
    voiceEn:
      'Starting right in front of Uttara North Metro Station on Ahmed Sofa Sarani. Drive straight underneath the station concourse toward Gol Chottor.',
    landmarkNoteBn: 'উত্তরা উত্তর মেট্রো স্টেশনের মূল ফটক, সবুজ ছাউনির এস্কেলেটর ও P31 পিলারের পাশে তথ্য কেন্দ্রের সাইনবোর্ড।',
    landmarkNoteEn: 'Uttara North red-brick portal, green-roofed escalators, and Pier P31 Exhibition Centre sign.',
  },
  {
    id: 'uttara-north-underpass',
    t: LANDMARK_T.stationUnderpass,
    distanceKm: 0.13,
    lat: 23.8701,
    lng: 90.3676,
    titleBn: 'মেট্রো স্টেশনের নিচ (আন্ডারপাস)',
    titleEn: 'Under Uttara North Metro Station',
    roadNameBn: 'আহমদ ছফা সরণি (স্টেশনের নিচে)',
    roadNameEn: 'Ahmed Sofa Sarani (Under Station)',
    maneuver: 'straight',
    instructionBn: 'মেট্রো স্টেশনের নিচ দিয়ে স্টিল রেলিং ও পিলার ঘেঁষে সোজা এগোন',
    instructionEn: 'Continue straight through the shadowed Metro Station underpass',
    voiceBn:
      'আপনি এখন উত্তরা উত্তর মেট্রো স্টেশনের নিচ দিয়ে যাচ্ছেন। ডান পাশে সাদা-কালো ডিভাইডার, স্টিলের রেলিং ও বাংলাদেশের পতাকা আঁকা স্টেশন পিলার পেরিয়ে সোজা সামনে চলুন।',
    voiceEn:
      'Now driving directly underneath Uttara North Metro Station concourse along the stainless-steel median railing. Continue straight ahead.',
    landmarkNoteBn: 'স্টেশনের নিচের কংক্রিট বিম ছাদ, ডানে স্টিল রেলিং ও পতাকা আঁকা স্টেশন পিলার।',
    landmarkNoteEn: 'Coffered concrete station underpass with stainless-steel median rails and flag-mural columns.',
  },
  {
    id: 'uttara-north-exit',
    t: LANDMARK_T.stationExit,
    distanceKm: 0.26,
    lat: 23.8712,
    lng: 90.3677,
    titleBn: 'মেট্রো স্টেশনের শেষ মাথা — লেগুনা ও রিকশা স্ট্যান্ড',
    titleEn: 'Metro North End — Leguna & Rickshaw Stand',
    roadNameBn: 'আহমদ ছফা সরণি (লেগুনা ও রিকশা স্ট্যান্ড)',
    roadNameEn: 'Ahmed Sofa Sarani (Leguna & Rickshaw Stand)',
    maneuver: 'straight',
    instructionBn: 'স্টেশনের শেষ মাথায় বামে লেগুনা স্ট্যান্ড ও অসংখ্য রিকশা — যেকোনোটিতে চড়ে গোল চত্বরের দিকে চলুন',
    instructionEn: 'Leguna stand & rickshaw stand on the left at Metro North End — head straight toward Gol Chottor',
    voiceBn:
      'আপনি এখন উত্তরা উত্তর মেট্রো স্টেশনের শেষ মাথায় পৌঁছেছেন। বাম পাশে সারিবদ্ধ লেগুনা স্ট্যান্ড ও অসংখ্য রিকশা রয়েছে—কেউ চাইলে মাত্র ১৫ থেকে ২০ টাকায় লেগুনায় অথবা রিকশায় চড়ে সরাসরি সোজা গোল চত্বরের দিকে এগিয়ে যেতে পারবেন।',
    voiceEn:
      'Emerging at the north end of Uttara North Metro Station. On your left are the bustling Leguna stand and rows of colorful rickshaws—you can hop on either a Leguna or rickshaw and head straight toward Gol Chottor.',
    landmarkNoteBn: 'মেট্রো স্টেশনের শেষ প্রান্তেই বামে লেগুনা স্ট্যান্ড (৳১৫–২০) ও রিকশা স্ট্যান্ড, ডানে সাদা কংক্রিট দেয়াল।',
    landmarkNoteEn: 'Uttara North Metro Leguna Stand & Rickshaw Stand on the left with twin elevated viaducts overhead.',
  },
  {
    id: 'ahmed-sofa-overpass',
    t: LANDMARK_T.portalOverpass,
    distanceKm: 0.39,
    lat: 23.8726,
    lng: 90.368,
    titleBn: 'গোল চত্বরের পথে (আরব আলী মেম্বার রোড)',
    titleEn: 'Toward Gol Chottor (Arab Ali Member Rd)',
    roadNameBn: 'আহমদ ছফা সরণি ও আরব আলী মেম্বার রোড',
    roadNameEn: 'Ahmed Sofa Sarani & Arab Ali Member Rd',
    maneuver: 'straight',
    instructionBn: 'বড় মেট্রো ওভারপাসের নিচ দিয়ে আরব আলী মেম্বার রোড পেরিয়ে গোল চত্বরে ঢুকুন',
    instructionEn: 'Pass under the wide MRT portal overpass & Arab Ali Member Rd into Gol Chottor',
    voiceBn:
      'আপনি এখন প্রশস্ত মেট্রো ওভারপাস ও বামের আরব আলী মেম্বার রোড পেরিয়ে গোল চত্বরের দিকে এগোচ্ছেন। সামনেই মেট্রো লাইন দুই দিকে ভাগ হয়ে গেছে এবং গোল চত্বর শুরু হচ্ছে।',
    voiceEn:
      'Passing beneath the wide multi-girder MRT portal overpass and Arab Ali Member Road on your left. Gol Chottor roundabout is straight ahead.',
    signTopBn: 'সামনে দিয়াবাড়ি গোল চত্বর ⟳',
    signMidBn: 'মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র (বামে)',
    signBottomBn: 'ডানে ঘুরে: ফায়ার সার্ভিস · খালপাড় → ১.৯ কিমি',
    landmarkNoteBn: 'প্রশস্ত পোর্টাল-ফ্রেম মেট্রো ওভারপাস (পিলার P37) ও বামে আরব আলী মেম্বার রোড সংযোগ।',
    landmarkNoteEn: 'Wide multi-girder MRT portal overpass (Pier P37) at Arab Ali Member Road.',
  },
  {
    id: 'diabari-gol-chottor',
    t: LANDMARK_T.golChottorMid,
    distanceKm: 0.54,
    lat: 23.8748,
    lng: 90.3684,
    titleBn: 'গোল চত্বর ও মেট্রোরেল প্রদর্শনী কেন্দ্র',
    titleEn: 'Gol Chottor & Metro Rail Exhibition Centre',
    roadNameBn: 'আহমদ ছফা সরণি গোল চত্বর (সেক্টর ১৫)',
    roadNameEn: 'Ahmed Sofa Sarani Gol Chottor (Sector 15)',
    maneuver: 'roundabout',
    instructionBn: 'ডান পাশে গোল চত্বর ও সামনে বামের লাল ভবন (মেট্রোরেল প্রদর্শনী কেন্দ্র) রেখে ডানে ঘুরুন',
    instructionEn: 'Keep Gol Chottor on your right & red-brick Metro Rail Exhibition Centre ahead-left, then curve east',
    voiceBn:
      'আপনি এখন দিয়াবাড়ি গোল চত্বরে পৌঁছেছেন। ডান পাশে সাদা-কালো কার্ব ও মেট্রো ভায়াডাক্টের নিচের গোল চত্বর, আর সামনে বাম পাশে লাল ইটের বড় ভবনটি হলো মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র। গোল চত্বর ঘুরে ডানে সোনারগাঁও জনপথ রোডে এগিয়ে চলুন।',
    voiceEn:
      'Arriving at Diabari Gol Chottor! On your right is the grassy roundabout beneath sweeping MRT viaducts, and straight ahead-left is the tall red-brick Metro Rail Exhibition and Information Centre. Curve right onto Sonargaon Janapath Road.',
    landmarkNoteBn: 'ডান পাশে গোল চত্বর ও সামনে বামে ৮ তলা লাল ইটের মেট্রোরেল প্রদর্শনী ও তথ্য কেন্দ্র।',
    landmarkNoteEn: 'Gol Chottor on the right with curving MRT viaducts, and the 8-story red-brick Metro Rail Exhibition Centre ahead-left.',
  },
  {
    id: 'uttara-fire-service',
    t: LANDMARK_T.fireService,
    distanceKm: 0.88,
    lat: 23.8737,
    lng: 90.373,
    titleBn: 'উত্তরা ফায়ার সার্ভিস স্টেশন',
    titleEn: 'Uttara Fire Service & Civil Defence',
    roadNameBn: 'সোনারগাঁও জনপথ রোড, দিয়াবাড়ি',
    roadNameEn: 'Sonargaon Janapath Rd, Diabari',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে উত্তরা ফায়ার সার্ভিস ও সিভিল ডিফেন্স স্টেশন পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Uttara Fire Service Station on the left and continue east',
    voiceBn:
      'গোল চত্বর পার হয়ে এখন বাম পাশে উত্তরা ফায়ার সার্ভিস ও সিভিল ডিফেন্স স্টেশন দেখতে পাচ্ছেন। লাল ইটের ভবন ও ফায়ার সার্ভিসের গাড়ি পেরিয়েই বাম পাশে দিয়াবাড়ি মডেল হাই স্কুল এবং ডাবল রোডের ডান পাশে গাড়ির সার্ভিসিং শপগুলো দেখতে পাবেন।',
    voiceEn:
      'Just after Gol Chottor, passing Uttara Fire Service Station on your left with red fire engines parked inside. Next on your left is Diabari Model High School along the tree-lined double road.',
    signTopBn: 'উত্তরা ফায়ার সার্ভিস স্টেশন',
    signMidBn: 'সামনে বামে: দিয়াবাড়ি মডেল হাই স্কুল · বিআরটিএ',
    signBottomBn: 'খালপাড় ডাবল রোড ও টগুমগু হাব → ১.৫ কিমি',
    landmarkNoteBn: 'গোল চত্বর পেরোতেই বাম পাশে উত্তরা ফায়ার সার্ভিস ও সিভিল ডিফেন্স স্টেশন।',
    landmarkNoteEn: 'Red-brick & cream 3-story Fire Service station on the left side.',
  },
  {
    id: 'diabari-model-school',
    t: LANDMARK_T.diabariModelSchool,
    distanceKm: 0.96,
    lat: 23.8738,
    lng: 90.3738,
    titleBn: 'দিয়াবাড়ি মডেল হাই স্কুল ও গাড়ির সার্ভিসিং শপ',
    titleEn: 'Diabari Model High School & Car Servicing Row',
    roadNameBn: 'সোনারগাঁও জনপথ ডাবল রোড, দিয়াবাড়ি',
    roadNameEn: 'Sonargaon Janapath Double Road, Diabari',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে দিয়াবাড়ি মডেল হাই স্কুল ও ডাবল রোডের ডান পাশে গাড়ির সার্ভিসিং শপ পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Diabari Model High School on the left & car servicing/tyre stores on the right of the double road',
    voiceBn:
      'ফায়ার সার্ভিসের ঠিক পরের সাদা ও সবুজ ভবনটি হলো দিয়াবাড়ি মডেল হাই স্কুল। আর গাছঘেরা ডাবল রোডের ডান পাশে সারি সারি গাড়ির সার্ভিসিং, টায়ার ও অ্যালয় রিমের দোকান দেখতে পাচ্ছেন—সোজা বিআরটিএ অফিসের দিকে এগিয়ে চলুন।',
    voiceEn:
      'Right after Fire Service on your left is the 4-story white and green Diabari Model High School. Across the tree-lined median on the right side of the double road are rows of car servicing and tyre workshops.',
    landmarkNoteBn: 'ফায়ার সার্ভিসের পরেই বামে দিয়াবাড়ি মডেল হাই স্কুল; ডাবল রোডের ডানে সারি সারি গাড়ির সার্ভিসিং ও টায়ার শপ।',
    landmarkNoteEn: 'Diabari Model High School (Left) and roadside car servicing & tyre shops along the right side of the double road.',
  },
  {
    id: 'brta-office',
    t: LANDMARK_T.brtaOffice,
    distanceKm: 1.07,
    lat: 23.8738,
    lng: 90.3749,
    titleBn: 'বিআরটিএ অফিস (ঢাকা মেট্রো-৩)',
    titleEn: 'BRTA Office (Dhaka Metro-3 Circle)',
    roadNameBn: 'সোনারগাঁও জনপথ ডাবল রোড, দিয়াবাড়ি',
    roadNameEn: 'Sonargaon Janapath Double Road, Diabari',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে বিআরটিএ অফিস ও ডান পাশে গাড়ির সার্ভিসিং ও টায়ার ওয়ার্কশপ পেরিয়ে খালপাড়ে চলুন',
    instructionEn: 'Pass BRTA Dhaka Metro-3 Circle gate on the left & car servicing row on the right toward Khalpar',
    voiceBn:
      'দিয়াবাড়ি মডেল হাই স্কুল পেরিয়ে এখন বাম পাশে বিআরটিএ ঢাকা মেট্রো তিন সার্কেল অফিসের নীল সাইনবোর্ড গেট এবং ডান পাশে গাড়ির টায়ার ও সার্ভিসিং দোকানগুলো দেখতে পাচ্ছেন। সোজা এগোলেই রূপায়ণ সিটি ও খালপাড় বড় মসজিদ।',
    voiceEn:
      'Past Diabari Model High School, passing the blue gate of BRTA Dhaka Metro-3 Circle on your left with car servicing and tyre stores along the right side of the double road.',
    landmarkNoteBn: 'বামে নীল বিআরটিএ গেট ও ফিটনেস ইয়ার্ড; ডানে গাড়ির সার্ভিসিং ও টায়ার ওয়ার্কশপ সারি।',
    landmarkNoteEn: 'Blue BRTA overhead gate (Left) and car servicing & tyre repair bays (Right).',
  },
  {
    id: 'rupayan-city-uttara',
    t: LANDMARK_T.rupayanCity,
    distanceKm: 1.29,
    lat: 23.8738,
    lng: 90.3769,
    titleBn: 'রূপায়ণ সিটি উত্তরা ও খালপাড় ইউটার্ন',
    titleEn: 'Rupayan City Uttara & Khalpar U-Turn',
    roadNameBn: 'সোনারগাঁও জনপথ রোড, খালপাড় ইউটার্ন',
    roadNameEn: 'Sonargaon Janapath Rd, Khalpar U-Turn',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে রূপায়ণ সিটি উত্তরা ও ডানের বড় গাছ-ট্রাকের পাশের ইউটার্ন পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Rupayan City Uttara on left & Khalpar U-Turn by the banyan tree/yellow truck, heading straight to the Mosque',
    voiceBn:
      'বিআরটিএ পার হয়ে এখন খালপাড় ইউটার্নে পৌঁছেছেন। বাম পাশে রূপায়ণ সিটি উত্তরার বিশাল প্রবেশ গেট, ডান পাশে বড় গাছ ও হলুদ ট্রাকের কাছে খালপাড় ইউটার্ন, আর ডান পাশে একটু সামনেই খালপাড় বড় জামে মসজিদ দেখতে পাচ্ছেন। সোজা এগিয়ে চলুন।',
    voiceEn:
      'Arriving at the Khalpar U-Turn! On your left is the grand Rupayan City Uttara gate, on your right by the big leafy tree and yellow cargo truck is the U-turn opening, and just ahead on the right is the grand Khalpar Mosque.',
    signTopBn: 'খালপাড় · রূপায়ণ সিটি ও বড় মসজিদ',
    signMidBn: 'বামে: রূপায়ণ সিটি · ডানে সামনে: বড় মসজিদ',
    signBottomBn: 'খালপাড় মোড় ও টগুমগু হাব → ১.১ কিমি',
    landmarkNoteBn: 'বাম পাশে রূপায়ণ সিটি উত্তরা, বড় গাছ ও হলুদ ট্রাকের পাশে খালপাড় ইউটার্ন এবং ডানে একটু সামনে বড় মসজিদ।',
    landmarkNoteEn: 'Rupayan City Uttara (Left), Khalpar U-Turn by the banyan tree & yellow truck, and Mosque just ahead on the right.',
  },
  {
    id: 'khalpar-bridge',
    t: LANDMARK_T.khalparBridge,
    distanceKm: 1.38,
    lat: 23.8739,
    lng: 90.3777,
    titleBn: 'খালপাড় বড় মসজিদ ও ব্রিজ',
    titleEn: 'Khalpar Grand Mosque & Bridge',
    roadNameBn: 'খালপাড় ব্রিজ, সোনারগাঁও জনপথ',
    roadNameEn: 'Khalpar Bridge, Sonargaon Janapath',
    maneuver: 'straight',
    instructionBn: 'ডাবল রোডের ডান পাশে বড় জামে মসজিদ, সারিবদ্ধ বাস ও খালপাড় ব্রিজ পেরিয়ে খালপাড় মোড়ে চলুন',
    instructionEn: 'Pass Khalpar Grand Mosque & parked green buses beside the double road, then cross Khalpar Bridge',
    voiceBn:
      'রূপায়ণ সিটি ও খালপাড় ইউটার্ন পার হয়ে এখন প্রশস্ত ডাবল রোডের ডান পাশেই সবুজ গম্বুজওয়ালা খালপাড় বড় জামে মসজিদ, সামনে দাঁড়ানো সারিবদ্ধ বাস এবং খালপাড় ব্রিজ পেরোচ্ছেন। ব্রিজ থেকে নামলেই সামনে খালপাড় মোড়।',
    voiceEn:
      'Just past Rupayan City and the Khalpar U-Turn, passing the grand Khalpar Mosque with parked city buses right beside the wide double road and crossing Khalpar Bridge toward Khalpar Mor.',
    landmarkNoteBn: 'ডাবল রোডের ডান পাশেই খালপাড় বড় জামে মসজিদ, সামনে সারিবদ্ধ সবুজ বাস ও খালপাড় ব্রিজ।',
    landmarkNoteEn: 'Grand Khalpar Mosque & parked Dhaka buses directly alongside the right carriageway of the double road.',
  },
  {
    id: 'khalpar-mor',
    t: LANDMARK_T.khalparMor,
    distanceKm: 1.5,
    lat: 23.8742,
    lng: 90.379,
    titleBn: 'খালপাড় মোড় (হাবিব কমপ্লেক্স)',
    titleEn: 'Khalpar Mor (Habib Complex)',
    roadNameBn: 'খালপাড় মোড়, নয়নগর রোড',
    roadNameEn: 'Khalpar Mor, Noyanogor Rd',
    maneuver: 'straight',
    instructionBn: 'খালপাড় মোড় ও ডানের হাবিব কমপ্লেক্স পেরিয়ে সোনারগাঁও জনপথে সোজা চলুন',
    instructionEn: 'Cross Khalpar Mor past Habib Complex straight onto Sonargaon Janapath Rd',
    voiceBn:
      'আপনি এখন খালপাড় মোড়ে পৌঁছেছেন—ডান পাশের কোণায় গোল আকৃতির হাবিব কমপ্লেক্স এবং বামে নয়নগর রোডের দোকানপাট। মোড় পেরিয়ে সোজা সোনারগাঁও জনপথ রোডে এগিয়ে চলুন।',
    voiceEn:
      'Passing bustling Khalpar Mor with curved Habib Complex on the right corner. Continue straight east on Sonargaon Janapath Road.',
    landmarkNoteBn: 'খালপাড় মোড়ে ডানে হাবিব কমপ্লেক্স মার্কেট ও বামে নয়নগর রোড।',
    landmarkNoteEn: 'Khalpar Mor junction anchored by curved 6-story Habib Complex on the right.',
  },
  {
    id: 'rd17b-huida-sanitary',
    t: LANDMARK_T.rd17bHuida,
    distanceKm: 1.63,
    lat: 23.8742,
    lng: 90.3802,
    titleBn: 'রোড ১৭/বি ও হুইদা স্যানিটারী',
    titleEn: 'Rd 17B & HUIDA The Dhaka Sanitary',
    roadNameBn: '৫ সোনারগাঁও জনপথ রোড (রোড ১৭/বি ও ১৭/এ)',
    roadNameEn: '5 Sonargaon Janapath Rd (Rd 17B & 17A)',
    maneuver: 'straight',
    instructionBn: 'বামে এক্সট্রিম জিম, স্ট্যান্ডার্ড ব্যাংক ও নীল হুইদা স্যানিটারী পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Xtreme Gym, Standard Bank PLC & blue HUIDA Sanitary showroom on the left',
    voiceBn:
      'খালপাড় মোড় পার হয়ে বাম পাশে এক্সট্রিম ফিটনেস জিম, স্ট্যান্ডার্ড ব্যাংক ও তেহারী ঘর এবং একটু সামনেই নীল রঙের হুইদা — দ্য ঢাকা স্যানিটারী শোরুম দেখতে পাচ্ছেন। গাছঘেরা ডিভাইডার ধরে সোজা এগোন।',
    voiceEn:
      'Past Khalpar Mor, passing Xtreme Fitness Gym, Standard Bank PLC, and the blue HUIDA The Dhaka Sanitary showroom on your left. Follow the tree-lined median straight east.',
    landmarkNoteBn: 'বামে Xtreme Gym, Standard Bank, তেহারী ঘর, HUIDA Sanitary ও ডানে ওয়ালটন ব্যারিয়ার ও সবুজ ডিভাইডার।',
    landmarkNoteEn: 'Xtreme Fitness Gym, Standard Bank, and bright blue HUIDA Sanitary on the left.',
  },
  {
    id: 'dhaka-women-college',
    t: LANDMARK_T.dhakaWomenCollege,
    distanceKm: 1.73,
    lat: 23.8742,
    lng: 90.3812,
    titleBn: 'ঢাকা উইমেন কলেজ (রোড ১৭/এ)',
    titleEn: 'Dhaka Women College (Rd 17/A)',
    roadNameBn: 'সোনারগাঁও জনপথ রোড, রোড ১৭/এ',
    roadNameEn: 'Sonargaon Janapath Rd, Rd 17/A',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে ঢাকা উইমেন কলেজ ও এসইসি ইনস্টিটিউট পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Dhaka Women College & SEC Institute on the left',
    voiceBn:
      'এখন বাম পাশে ঢাকা উইমেন কলেজ, এসইসি ইনস্টিটিউট অব টেকনোলজি এবং রাহাতস ইংলিশ কেয়ার বিলবোর্ড দেখতে পাচ্ছেন। ডিভাইডারে গোল্ডেন বাডস স্কুলের বোর্ড পেরিয়ে সোজা চলুন।',
    voiceEn:
      'Passing Dhaka Women College and SEC Institute of Technology on your left, with Golden Buds International School board on the leafy center median.',
    landmarkNoteBn: 'বামে ঢাকা উইমেন কলেজ, SEC Institute, S.S. Enterprise ও মাঝখানের ডিভাইডারে Golden Buds সাইনবোর্ড।',
    landmarkNoteEn: 'Dhaka Women College green banner on the left and Golden Buds sign in the median.',
  },
  {
    id: 'national-bank-akij',
    t: LANDMARK_T.nationalBankAkij,
    distanceKm: 1.81,
    lat: 23.8742,
    lng: 90.382,
    titleBn: 'ন্যাশনাল ব্যাংক পিএলসি ও আকিজ সিরামিকস',
    titleEn: 'National Bank PLC & Akij Ceramics',
    roadNameBn: '৩৮ সোনারগাঁও জনপথ রোড',
    roadNameEn: '38 Sonargaon Janapath Rd',
    maneuver: 'straight',
    instructionBn: 'বাম পাশে ন্যাশনাল ব্যাংক পিএলসি ও ডান পাশে আকিজ সিরামিকস পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass National Bank PLC on the left and Akij Ceramics on the right',
    voiceBn:
      'এখন বাম পাশে ন্যাশনাল ব্যাংক পিএলসি ও স্যামসাং শোরুম, এবং ডান পাশে ডিভাইডারের ওপারে আকিজ সিরামিকস ডিসপ্লে সেন্টার ও আসলাম লাইটিং দেখতে পাচ্ছেন। সোজা এগিয়ে চলুন।',
    voiceEn:
      'Now passing National Bank PLC and Samsung showroom on your left, and Akij Ceramics Exclusive Display Center on your right across the median.',
    landmarkNoteBn: 'বামে ন্যাশনাল ব্যাংক পিএলসি ও Samsung/LG; ডানে Akij Ceramics ও Aslam Lighting।',
    landmarkNoteEn: 'National Bank PLC (Left) and Akij Ceramics Display Center (Right).',
  },
  {
    id: 'nur-habib-eagle',
    t: LANDMARK_T.nurHabibEagle,
    distanceKm: 1.89,
    lat: 23.8742,
    lng: 90.3829,
    titleBn: 'নূর হাবীব পাইলট হাই স্কুল ও ঈগল এজেন্সী',
    titleEn: 'Nur Habib Pilot High School & Eagle Agency',
    roadNameBn: '৩২ সোনারগাঁও জনপথ রোড',
    roadNameEn: '32 Sonargaon Janapath Rd',
    maneuver: 'straight',
    instructionBn: 'বামে নূর হাবীব পাইলট হাই স্কুল, ঈগল এজেন্সী ও ডানের প্রথম ইউটার্ন পেরিয়ে সোজা চলুন',
    instructionEn: 'Pass Nur Habib Pilot High School & Eagle Agency on left and first U-turn on right',
    voiceBn:
      'বাম পাশে নূর হাবীব পাইলট হাই স্কুল ও লাল সাইনবোর্ডের ঈগল এজেন্সী দেখতে পাচ্ছেন। ডান পাশে একটি ইউটার্ন ও সিরামিক গ্যালারি রয়েছে—আপনি এখনই ঘুরবেন না, সোজা বেস্ট বাই সুপারশপের দিকে এগিয়ে চলুন।',
    voiceEn:
      'Passing Nur Habib Pilot High School and Eagle Agency on your left, with a U-turn opening and Ceramic Gallery on your right. Continue straight ahead toward Best Buy Supershop.',
    landmarkNoteBn: 'বামে নূর হাবীব পাইলট হাই স্কুল ও ঈগল এজেন্সী; ডানে প্রথম ইউটার্ন ও Ceramic Gallery।',
    landmarkNoteEn: 'Nur Habib Pilot High School & Eagle Agency (Left); 1st U-turn & Ceramic Gallery (Right).',
  },
  {
    id: 'best-buy-supershop',
    t: LANDMARK_T.bestBuySupershop,
    distanceKm: 1.97,
    lat: 23.8742,
    lng: 90.3836,
    titleBn: 'বেস্ট বাই সুপারশপ (ডান পাশে)',
    titleEn: 'Best Buy Supershop (Right)',
    roadNameBn: '২৮ সোনারগাঁও জনপথ রোড',
    roadNameEn: '28 Sonargaon Janapath Rd',
    maneuver: 'straight',
    instructionBn: 'ডান পাশে লাল গ্লাস ভবনের বেস্ট বাই সুপারশপ পেরিয়ে বেঙ্গল টাইলসের দিকে চলুন',
    instructionEn: 'Pass the red-framed Best Buy Supershop building on your right',
    voiceBn:
      'ডান পাশে লাল রঙের বড় গ্লাস বিল্ডিংটি হলো বেস্ট বাই সুপারশপ। বেস্ট বাই পেরিয়ে একটু সামনে এগোলেই বামে বেঙ্গল টাইলস্ এন্ড স্যানিটারী ও হংকং সেন্টার দেখতে পাবেন।',
    voiceEn:
      'On your right across the median is the tall red-framed glass building of Best Buy Supershop. Continue straight ahead toward Bengal Tiles and Hong Kong Center.',
    landmarkNoteBn: 'ডান পাশে লাল ফ্রেমের বিশাল গ্লাস ভবন — Best Buy Supershop (RFL / Vision / Sports)।',
    landmarkNoteEn: 'Distinctive tall red-framed glass commercial building of Best Buy Supershop on the right.',
  },
  {
    id: 'bengal-tiles-hong-kong',
    t: LANDMARK_T.bengalTilesHongKong,
    distanceKm: 2.07,
    lat: 23.8742,
    lng: 90.3848,
    titleBn: 'বেঙ্গল টাইলস্ ও হংকং সেন্টার (বিপরীতে টগুমগু)',
    titleEn: 'Bengal Tiles & Hong Kong Center (Opposite Hub)',
    roadNameBn: '১৪ সোনারগাঁও জনপথ রোড, সেক্টর ১২',
    roadNameEn: '14 Sonargaon Janapath Rd, Sector 12',
    maneuver: 'straight',
    instructionBn: 'বামে বেঙ্গল টাইলস্ ও হংকং সেন্টার — ঠিক বিপরীত পাশে ডানে টগুমগু হাব! সামনের ইউটার্নে যান',
    instructionEn: 'Bengal Tiles & Hong Kong Center on left; ToguMogu Hub directly opposite on right — head to U-turn ahead',
    voiceBn:
      'বাম পাশে বেঙ্গল টাইলস্ এন্ড স্যানিটারী ও ফ্রেশ শোরুম পেরিয়ে এখন হংকং সেন্টার ও সুইস ভবনের সামনে আছেন। ডান পাশে রাস্তার ঠিক বিপরীত পাশেই টগুমগু প্যারেন্টিং হাব! এখন অল্প একটু সামনে গিয়ে ইউটার্ন নিতে হবে।',
    voiceEn:
      'Passing Bengal Tiles & Sanitary and now right beside Hong Kong Center on your left. Directly across the road on your right is ToguMogu Parenting Hub! Drive just a short distance ahead to take the U-turn.',
    signTopBn: 'হংকং সেন্টার · বেঙ্গল টাইলস্',
    signMidBn: 'ডানের বিপরীতে টগুমগু হাব · সামনে ইউটার্ন ↶',
    signBottomBn: 'ইউটার্ন নিয়ে বেঙ্গল এজেন্সীজ এর পাশেই হাউজ ৯',
    landmarkNoteBn: 'বামে বেঙ্গল টাইলস্, Fresh, হংকং সেন্টার ও Swish; ঠিক বিপরীতে ডানে টগুমগু প্যারেন্টিং হাব।',
    landmarkNoteEn: 'Bengal Tiles & Hong Kong Center on left; ToguMogu Hub directly across the median on the right.',
  },
  {
    id: 'sector12-uturn',
    t: LANDMARK_T.sector12UTurn,
    distanceKm: 2.23,
    lat: 23.8742,
    lng: 90.3863,
    titleBn: 'সেক্টর ১২ ইউটার্ন (আদ্রিয়ান ট্রেড / কম্বে রেস্টুরেন্ট)',
    titleEn: 'Sector 12 U-Turn (Adrian Trade / Combe)',
    roadNameBn: '৮ সোনারগাঁও জনপথ রোড (ইউটার্ন)',
    roadNameEn: '8 Sonargaon Janapath Rd (U-Turn)',
    maneuver: 'u-turn',
    instructionBn: 'আদ্রিয়ান ট্রেড (বামে) ও কম্বে রেস্টুরেন্ট (ডানে) এর মাঝের ইউটার্ন থেকে ডানে ঘুরে আসুন',
    instructionEn: 'Take the U-turn between Adrian Trade / Unique Ceramic (left) & Combe Restaurant / Fresh Agency (right)',
    voiceBn:
      'আপনি এখন মূল ইউটার্নে পৌঁছেছেন! বাম পাশে আদ্রিয়ান ট্রেড ইন্টারন্যাশনাল, ডিবিএল ও ইউনিক সিরামিক এজেন্সি, আর ডান পাশে কম্বে রেস্টুরেন্ট অ্যান্ড বার ও ফ্রেশ এজেন্সী। এখান থেকে ডানে ইউটার্ন নিয়ে উল্টো পাশের রাস্তায় ঢুকে পড়ুন।',
    voiceEn:
      'Reached the U-turn! On your left are Adrian Trade International, DBL & Unique Ceramic Agency, and on your right are Combe Restaurant & Bar and Fresh Agency. Make a right U-turn here onto the opposite carriageway.',
    landmarkNoteBn: 'ইউটার্নের বামে আদ্রিয়ান ট্রেড, DBL ও ইউনিক সিরামিক; ডানে Combe Restaurant & Bar, ফ্রেশ এজেন্সী ও ৯৯৯ সাইন।',
    landmarkNoteEn: 'U-turn flanked by Adrian Trade / Unique Ceramic (North) and Combe Restaurant & Bar / Fresh Agency (South).',
  },
  {
    id: 'bengal-agencies',
    t: LANDMARK_T.bengalAgencies,
    distanceKm: 2.33,
    lat: 23.8742,
    lng: 90.3855,
    titleBn: 'বেঙ্গল এজেন্সীজ (ইউটার্নের পর বাম পাশে)',
    titleEn: 'Bengal Agencies (Left after U-Turn)',
    roadNameBn: '৫ সোনারগাঁও জনপথ রোড (পশ্চিমমুখী লেন)',
    roadNameEn: '5 Sonargaon Janapath Rd (Westbound)',
    maneuver: 'straight',
    instructionBn: 'ইউটার্ন নিয়ে হাতের বামে মোনালিসা স্যানিটারী ও বেঙ্গল এজেন্সীজ — তার পরের বিল্ডিংই টগুমগু হাব!',
    instructionEn: 'Pass Monalisa Sanitary & Bengal Agencies on your left — the very next building is ToguMogu Hub!',
    voiceBn:
      'ইউটার্ন নেওয়ার সাথে সাথেই হাতের বাম পাশে মোনালিসা স্যানিটারী ও কালো গ্লাসের বেঙ্গল এজেন্সীজ দেখতে পাচ্ছেন। বেঙ্গল এজেন্সীজের ঠিক পরের বিল্ডিংটাই হলো টগুমগু প্যারেন্টিং হাব—সামনেই বামে থামুন!',
    voiceEn:
      'Right after the U-turn, Monalisa Sanitary and the black-glass Bengal Agencies tower are immediately on your left. The very next building on your left is ToguMogu Parenting Hub!',
    landmarkNoteBn: 'ইউটার্ন নিতেই বাম পাশে Monalisa Sanitary ও Bengal Agencies (Great Wall Ceramic) — তার পাশেই টগুমগু হাব।',
    landmarkNoteEn: 'Monalisa Sanitary & Bengal Agencies immediately on the left after U-turn, right next to ToguMogu Hub.',
  },
  {
    id: 'togumogu-arrival',
    t: LANDMARK_T.togumoguHub,
    distanceKm: 2.4,
    lat: 23.8742,
    lng: 90.3849,
    titleBn: 'টগুমগু প্যারেন্টিং হাব (বেঙ্গল এজেন্সীজের পাশে)',
    titleEn: 'ToguMogu Parenting Hub (Next to Bengal Agencies)',
    roadNameBn: 'হাউজ ৯, সোনারগাঁও জনপথ রোড, সেক্টর ১২',
    roadNameEn: 'House 9, Sonargaon Janapath Rd, Sector 12',
    maneuver: 'arrive',
    instructionBn: 'গন্তব্যে পৌঁছেছেন — হংকং সেন্টারের বিপরীতে ও বেঙ্গল এজেন্সীজের পাশেই টগুমগু হাব!',
    instructionEn: 'Arrived — ToguMogu Parenting Hub right next to Bengal Agencies, opposite Hong Kong Center',
    voiceBn:
      'অভিনন্দন! আপনি বেঙ্গল এজেন্সীজের ঠিক পরের বিল্ডিং এবং হংকং সেন্টারের বিপরীত পাশে — হাউজ ৯, সোনারগাঁও জনপথ রোড, টগুমগু প্যারেন্টিং হাবে পৌঁছে গেছেন। সামনেই সম্পূর্ণ টগুমগু বিল্ডিং দেখতে পাচ্ছেন, এখন আমরা ভেতরে প্রবেশ করছি।',
    voiceEn:
      'Congratulations! You have arrived at ToguMogu Parenting Hub, right next to Bengal Agencies and directly opposite Hong Kong Center on Sonargaon Janapath Road. Now viewing the full building and walking inside.',
    landmarkNoteBn: 'বেঙ্গল এজেন্সীজের পাশের ভবন · হংকং সেন্টারের ঠিক বিপরীতে · ফোন: +88 01958-636805।',
    landmarkNoteEn: 'Immediately next to Bengal Agencies, directly opposite Hong Kong Center, Sector 12, Uttara.',
  },
];

export const INTERIOR_ZONES: Record<
  InteriorZone,
  {
    id: InteriorZone;
    nameBn: string;
    nameEn: string;
    descBn: string;
    voiceBn: string;
    voiceEn: string;
  }
> = {
  lobby: {
    id: 'lobby',
    nameBn: 'প্রবেশপথ ও শপ ফয়ার',
    nameEn: 'Entrance Porch & Foyer',
    descBn: 'মার্বেল সিঁড়ি, পাঠশালা ও ডে-কেয়ার স্ট্যান্ডি, রিসেপশন (Drop Your CV) ও Family & Kids Shop গ্লাস ডোর।',
    voiceBn:
      'টগুমগু প্যারেন্টিং হাবের মার্বেল সিঁড়ি বেয়ে মূল প্রবেশপথে স্বাগতম! বামে পাঠশালা স্ট্যান্ডি, ডানে রিসেপশন ও ড্রপ ইউর সিভি বক্স, আর স্বচ্ছ গ্লাস ডোরের ভেতরেই টগুমগু ফ্যামিলি অ্যান্ড কিডস শপ।',
    voiceEn:
      'Welcome up the marble steps into ToguMogu Parenting Hub! Ahead through the frameless glass storefront is the bright ToguMogu Family and Kids Shop.',
  },
  shop: {
    id: 'shop',
    nameBn: 'খেলনা, গাড়ি ও ডল গ্যালারি',
    nameEn: 'Toys, RC Cars & Anlily Dolls',
    descBn: 'নীল বর্ডার গন্ডোলা, হট-হুইলস ও রোবট, ডাইকাস্ট গাড়ি, Anlily/Barbie ডল র‍্যাক এবং "ছাতা ফ্রি!" প্রোমো বেলুন।',
    voiceBn:
      'আপনি এখন শপের মূল খেলনা ও ডল সেকশনে আছেন! সাদা-নীল র‍্যাকে ট্রান্সফরমার রোবট, হট হুইলস গ্যারেজ, রিমোট কার, Anlily ফ্যাশন ডল আর সিলিংয়ে ঝোলানো ছাতা ফ্রি প্রোমো বেলুন দেখতে পাচ্ছেন।',
    voiceEn:
      'You are now in the main Toys and Fashion Dolls gallery featuring Transformer robots, Hot Wheels sets, diecast racing cars, Anlily dolls, and overhead Umbrella Free promotional balloons.',
  },
  playzone: {
    id: 'playzone',
    nameBn: 'ডায়াপার ও বেবি কেয়ার',
    nameEn: 'Diapers & Baby Care Aisle',
    descBn: 'Kidz প্যান্টস ও ডায়াপার দেয়াল, Smart Care এন্ডক্যাপ ও দীর্ঘ নীল Twinkle ডায়াপার গন্ডোলা।',
    voiceBn:
      'এটি শপের বাম পাশের ডায়াপার ও বেবি কেয়ার আইল। বামের শেলফে কিডস ডায়াপার, সামনে স্মার্ট কেয়ার এবং মাঝের লম্বা নীল বর্ডার গন্ডোলায় টুইঙ্কেল বেবি ডায়াপার সাজানো রয়েছে।',
    voiceEn:
      'This is the Baby Diapers and Care aisle stocked with Kidz diapers along the left wall, Smart Care packs on the endcap, and Twinkle jumbo packs down the long center gondola.',
  },
  lounge: {
    id: 'lounge',
    nameBn: 'বই, বোর্ড গেম ও স্ট্রলার',
    nameEn: 'Storybooks, UNO & Stroller',
    descBn: 'হেলানো শেলফে শিশুদের গল্পের বই, ডানে UNO ও বোর্ড গেম এবং আইলের শেষে সাদা বেবি স্ট্রলার ও হাই-চেয়ার।',
    voiceBn:
      'এটি ডান পাশের শিশুদের গল্পের বই ও বোর্ড গেম আইল। বামে হেলানো শেলফে রঙিন ছড়া ও গল্পের বই, ডানে ইউনো ও বোর্ড গেম এবং সামনেই সাদা বেবি স্ট্রলার ও ফিডিং হাই-চেয়ার রাখা আছে।',
    voiceEn:
      'This is the Storybooks and Board Games aisle with slanted illustrated book displays on the left, UNO and family games on the right wall, and a white baby stroller and high chair at the end.',
  },
  lift_stairs: {
    id: 'lift_stairs',
    nameBn: 'সিঁড়ি ও লিফট লবি',
    nameEn: 'Stairs & Lift Lobby',
    descBn: 'বামের মার্বেল দেয়ালে লিফট (নিয়মাবলী ও প্রায়োরিটি অ্যাক্সেস সাইনসহ), ডানে ৭ ধাপের সাদা টাইলস সিঁড়ি ও Explore Upper Floor পোস্টার।',
    voiceBn:
      'রিসেপশনের ঠিক পাশেই রয়েছে সিঁড়ি ও লিফট লবি। বাম পাশে মার্বেল দেয়ালের লিফটে উঠে সরাসরি ২য় তলায় যাওয়া যাবে, আর ডান পাশে সাদা টাইলস করা সিঁড়ি ও এক্সপ্লোর আপার ফ্লোর পোস্টার রয়েছে।',
    voiceEn:
      'Right beside reception is the Stairs and Lift Lobby. On the left is the grey marble elevator with safety and priority signs, and on the right are the white tiled stairs with the Explore Upper Floor poster.',
  },
  upper_floor: {
    id: 'upper_floor',
    nameBn: '২য় তলা · আপার ফ্লোর',
    nameEn: 'Upper Floor Showroom',
    descBn: 'টগুমগু ২য় তলা: Books, Learning, Stationery, School, Clothes, Beauty এবং Mom Care সেকশন ও ফ্লোর ২ লিফট লবি।',
    voiceBn:
      'স্বাগতম টগুমগু ২য় তলায়! এখানে পাবেন বাচ্চাদের বই, লার্নিং কিট, স্টেশনারি, স্কুল ব্যাগ, জামাকাপড় এবং মায়েদের বিউটি ও মম কেয়ার সেকশন।',
    voiceEn:
      'Welcome to the ToguMogu Upper Floor! Explore Books, Learning, Stationery, School gear, Clothes, Beauty, and Mom Care sections.',
  },
  circle_cafe: {
    id: 'circle_cafe',
    nameBn: '৩য় তলা · The Circle',
    nameEn: 'The Circle Cafe & Community Space',
    descBn: 'অভিভাবকদের জন্য ক্যাফে, বড় মিউরালসহ কাঠের স্টেপ সিটিং, টিভি ফ্লুটেড ওয়াল, রঙ্গিন বান্টিং, ক্যারাম, দাবা এবং NESCAFÉ বার।',
    voiceBn:
      'স্বাগতম ৩য় তলার দ্য সার্কেল ক্যাফে অ্যান্ড কমিউনিটি স্পেসে! এখানে অভিভাবকদের আড্ডার পাশাপাশি আছে মিউরাল ও কাঠের স্টেপ সিটিং, বড় টিভি ওয়াল, নেসক্যাফে কফি বার, ক্যারাম ও দাবা খেলার সুন্দর ব্যবস্থা।',
    voiceEn:
      'Welcome to The Circle Cafe and Community Space on the 3rd floor! Enjoy the stepped amphitheater mural, cozy cafe dining tables, giant TV fluted wall, NESCAFÉ coffee bar, carrom board, and chess.',
  },
  circle_games: {
    id: 'circle_games',
    nameBn: 'ক্যারাম, দাবা ও লাউঞ্জ',
    nameEn: 'Carrom, Chess & Rug Lounge',
    descBn: 'রঙ্গিন বোনা মাদুরের স্টেজ, ৩টি পিচ আর্চ, খোলা বারান্দার কাচের জানালা, ক্যারাম বোর্ড ও দাবা খেলার টেবিল।',
    voiceBn:
      'এটি দ্য সার্কেলের অ্যাক্টিভিটি ও গেম জোন। এখানে ক্যারাম বোর্ড ও দাবা খেলা যায়, আর পাশে পিচ আর্চ ও রঙ্গিন মাদুরের আরামদায়ক স্টেজ রয়েছে।',
    voiceEn:
      'This is The Circle activity lounge featuring a folding carrom board, chess table, colorful woven rug platform, peach decorative arches, and floor-to-ceiling balcony windows.',
  },
  circle_counter: {
    id: 'circle_counter',
    nameBn: 'নেসক্যাফে ও তাসুস কাউন্টার',
    nameEn: 'NESCAFÉ Bar & Tasu\'s Counter',
    descBn: 'NESCAFÉ কফি বার, KitKat মেশিন, Tasu\'s বিলিং কাউন্টার, Polar ফ্রিজার ও Coca-Cola চিলার।',
    voiceBn:
      'এখানে রয়েছে নেসক্যাফে কফি বার, তাসুস বিলিং কাউন্টার, কোকাকোলা চিলার ও পোলার আইসক্রিম ফ্রিজার। পছন্দের কফি বা স্ন্যাকস অর্ডার করুন।',
    voiceEn:
      'Order fresh coffee and snacks at the glowing NESCAFÉ bar and curved white Tasu\'s billing counter, flanked by the Coca-Cola chiller and Polar ice-cream freezer.',
  },
  pathshala_lobby: {
    id: 'pathshala_lobby',
    nameBn: '৫ম তলা · পাঠশালা লবি ও অফিস',
    nameEn: 'ToguMogu Pathshala Lobby & Office Corridor',
    descBn: 'লিফট ৫ থেকে নেমে জুতার র‍্যাক ও ফুল-আঁকা ToguMogu PATHSHALA গ্লাস দরজা; ভেতরে ঢুকেই হাতের বামে অফিস গলি।',
    voiceBn:
      'স্বাগতম ৫ম তলার টগুমগু পাঠশালায়! লিফট থেকে নেমে ফুল আঁকা গ্লাস দরজা খুলে ঢুকলেই হাতের বাম পাশে অফিস গলি, সামনে হলুদ ক্লাসরুম এবং ডান পাশে গ্লাসে ঘেরা দুটি ক্লাসরুম ও একদম শেষে ওয়াশরুম।',
    voiceEn:
      'Welcome to ToguMogu Pathshala on Floor 5! Step off the lift through the floral glass entrance door; the office corridor is immediately on your left, the yellow classroom ahead-left, two glass classrooms on the right, and the washroom at the far right end.',
  },
  pathshala_yellow: {
    id: 'pathshala_yellow',
    nameBn: 'হলুদ ক্লাসরুম (বাম পাশে)',
    nameEn: 'Yellow & Charcoal Carpet Classroom',
    descBn: 'বাম পাশে ফোল্ডিং দরজার ভেতরে হলুদ দেয়াল, ডার্ক গ্রে কার্পেট, কাবি শেলফ, বাচ্চাদের টেবিল, বর্ণমালা চার্ট ও ব্যালকনি জানালা।',
    voiceBn:
      'এটি বাম পাশের বড় হলুদ ক্লাসরুম। এখানে রয়েছে ডার্ক গ্রে কার্পেট, বর্ণমালা পোস্টার, লম্বা হোয়াইট শেলফ, বাচ্চাদের চেয়ার-টেবিল ও খোলা ব্যালকনির আলো।',
    voiceEn:
      'This is the left-side yellow classroom with charcoal carpet, alphabet wall posters, low white cubby shelves, wooden kids tables, and bright balcony sliding glass.',
  },
  pathshala_glass1: {
    id: 'pathshala_glass1',
    nameBn: 'গ্লাস ক্লাসরুম ১ (ডান পাশে)',
    nameEn: 'Glass Classroom 1 — Art & Group Table',
    descBn: 'প্রবেশ করেই ডান পাশে গ্লাসে ঘেরা ক্লাসরুম: গ্লাসে বাচ্চাদের আঁকা ছবি, ফুলের মতো গ্রুপ টেবিল, লাল ফটো পিন-বোর্ড ও অভিভাবকদের চেয়ার।',
    voiceBn:
      'ভেতরে ঢুকেই ডান পাশে রয়েছে বাচ্চাদের আঁকা ছবিতে সাজানো প্রথম গ্লাস ক্লাসরুম। ভেতরে ফুল-আকৃতির গ্রুপ টেবিল, মিন্ট দেয়াল ও ফটো পিন-বোর্ড আছে।',
    voiceEn:
      'Right inside on your right is the first glass-walled classroom decorated with kids artwork, featuring a petal-shaped group table, mint wall, and photo pin-board.',
  },
  pathshala_glass2: {
    id: 'pathshala_glass2',
    nameBn: 'গ্লাস ক্লাসরুম ২ ও ওয়াশরুম',
    nameEn: 'Glass Classroom 2 & Far-Right Washroom',
    descBn: 'ডান পাশে আরেকটু সামনে দ্বিতীয় গ্লাসে ঘেরা ক্লাসরুম, এবং ডান পাশের একদম শেষ মাথায় ওয়াশরুম।',
    voiceBn:
      'ডান পাশে সামনে এগিয়ে দ্বিতীয় গ্লাস ক্লাসরুম, আর একদম ডান পাশের শেষ মাথায় রয়েছে ওয়াশরুম।',
    voiceEn:
      'Further forward on the right is the second glass-walled classroom, with the washroom located at the far right end.',
  },
};

export function formatBengaliNumber(value: string | number): string {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}

export function getActiveWaypointIndex(progressT: number): number {
  let idx = 0;
  for (let i = 0; i < ROUTE_WAYPOINTS.length; i++) {
    if (progressT >= ROUTE_WAYPOINTS[i].t - 0.015) {
      idx = i;
    }
  }
  return idx;
}
