export const PRAYER_KEYS = [
  "imsak",
  "fajr",
  "sunrise",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
  "midnight",
] as const;

export type PrayerKey = (typeof PRAYER_KEYS)[number];

export type AlertMode = "silent" | "vibrate" | "tone" | "adhan";

export interface PrayerAlert {
  enabled: boolean;
  mode: AlertMode;
  pre: number; // minutes before the prayer for the reminder alert (0 = off)
}

export interface LocationInfo {
  name: string;
  admin: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  elevation: number; // metres above sea level
  timezone: string; // IANA
  source: "gps" | "search" | "manual" | "ip" | "default";
}

export type HighLatRule =
  | "auto"
  | "middleofthenight"
  | "seventhofthenight"
  | "twilightangle";

export interface Settings {
  location: LocationInfo;
  autoMethod: boolean;
  method: string; // key of METHOD_REGISTRY
  customFajrAngle: number;
  customIshaAngle: number;
  customIshaInterval: number; // minutes after maghrib; 0 = use angle
  autoMadhab: boolean;
  madhab: "shafi" | "hanafi";
  highLat: HighLatRule;
  polarCircle: "AqrabBalad" | "AqrabYaum" | "Unresolved";
  rounding: "nearest" | "up" | "none";
  useElevation: boolean;
  imsakMinutes: number;
  hijriOffset: number;
  timeFormat: "24h" | "12h";
  theme: "auto" | "light" | "dark";
  sound: boolean;
  notificationsEnabled: boolean;
  alerts: Record<PrayerKey, PrayerAlert>;
  offsets: Record<PrayerKey, number>;
  ramadanMode: boolean;
  updatedAt: number;
}

export const DEFAULT_LOCATION: LocationInfo = {
  name: "Makkah al-Mukarramah",
  admin: "Makkah Province",
  country: "Saudi Arabia",
  countryCode: "SA",
  latitude: 21.4225,
  longitude: 39.8262,
  elevation: 277,
  timezone: "Asia/Riyadh",
  source: "default",
};

const zeroOffsets = (): Record<PrayerKey, number> => ({
  imsak: 0,
  fajr: 0,
  sunrise: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
  midnight: 0,
});

const defaultAlerts = (): Record<PrayerKey, PrayerAlert> => {
  const base: Record<PrayerKey, PrayerAlert> = {
    imsak: { enabled: false, mode: "tone", pre: 0 },
    fajr: { enabled: true, mode: "adhan", pre: 20 },
    sunrise: { enabled: false, mode: "silent", pre: 0 },
    dhuhr: { enabled: true, mode: "tone", pre: 10 },
    asr: { enabled: true, mode: "tone", pre: 10 },
    maghrib: { enabled: true, mode: "adhan", pre: 5 },
    isha: { enabled: true, mode: "tone", pre: 10 },
    midnight: { enabled: false, mode: "silent", pre: 0 },
  };
  return base;
};

export const DEFAULT_SETTINGS: Settings = {
  location: DEFAULT_LOCATION,
  autoMethod: true,
  method: "UmmAlQura",
  customFajrAngle: 18,
  customIshaAngle: 18,
  customIshaInterval: 0,
  autoMadhab: true,
  madhab: "shafi",
  highLat: "auto",
  polarCircle: "AqrabBalad",
  rounding: "nearest",
  useElevation: true,
  imsakMinutes: 10,
  hijriOffset: 0,
  timeFormat: "24h",
  theme: "auto",
  sound: true,
  notificationsEnabled: false,
  alerts: defaultAlerts(),
  offsets: zeroOffsets(),
  ramadanMode: false,
  updatedAt: 0,
};

export const PRAYER_META: Record<
  PrayerKey,
  { label: string; arabic: string; translit: string; cssVar: string; note: string }
> = {
  imsak: {
    label: "Imsak",
    arabic: "إمساك",
    translit: "Imsāk",
    cssVar: "--p-imsak",
    note: "Stop eating — precautionary minutes before Fajr",
  },
  fajr: {
    label: "Fajr",
    arabic: "الفجر",
    translit: "Fajr",
    cssVar: "--p-fajr",
    note: "Dawn prayer — begins at true dawn (al-fajr al-ṣādiq)",
  },
  sunrise: {
    label: "Sunrise",
    arabic: "الشروق",
    translit: "Shurūq",
    cssVar: "--p-sunrise",
    note: "Sun clears the horizon — Fajr window ends",
  },
  dhuhr: {
    label: "Dhuhr",
    arabic: "الظهر",
    translit: "Ẓuhr",
    cssVar: "--p-dhuhr",
    note: "Noon prayer — begins after the sun passes its zenith",
  },
  asr: {
    label: "Asr",
    arabic: "العصر",
    translit: "ʿAr",
    cssVar: "--p-asr",
    note: "Afternoon prayer — shadow-length based (madhab dependent)",
  },
  maghrib: {
    label: "Maghrib",
    arabic: "المغرب",
    translit: "Maghrib",
    cssVar: "--p-maghrib",
    note: "Sunset prayer — begins as the disc sets",
  },
  isha: {
    label: "Isha",
    arabic: "العشاء",
    translit: "ʿIshāʾ",
    cssVar: "--p-isha",
    note: "Night prayer — begins at disappearance of twilight",
  },
  midnight: {
    label: "Islamic Midnight",
    arabic: "منتصف الليل",
    translit: "Niṣf al-Layl",
    cssVar: "--p-midnight",
    note: "Midpoint between Maghrib and Fajr — end of ʿIshāʾ preferred time",
  },
};