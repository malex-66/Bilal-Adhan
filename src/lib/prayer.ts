import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  Rounding,
  SunnahTimes,
  type CalculationParameters,
} from "adhan";
import { getMethod, detectRegion, HIGH_LAT_THRESHOLD } from "./methods";
import { PRAYER_KEYS, type PrayerKey, type Settings, type LocationInfo } from "./types";

export const KAABA = { lat: 21.4225, lon: 39.8262 };

export interface CivilDate {
  y: number;
  m: number; // 1-12
  d: number;
}

export type DayTimes = Record<PrayerKey, Date> & { sunset: Date; lastThird: Date };

export interface ResolvedConfig {
  methodKey: string;
  methodLabel: string;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number;
  madhab: "shafi" | "hanafi";
  highLat: string;
  highLatActive: boolean;
  regionReason: string;
  detectedMethod: string;
  detectedMadhab: "shafi" | "hanafi";
}

/** Fold auto-detection + manual overrides into the concrete parameters used. */
export function resolveConfig(settings: Settings): ResolvedConfig {
  const loc = settings.location;
  const verdict = detectRegion(loc.countryCode, loc.latitude, loc.longitude);
  const methodKey = settings.autoMethod ? verdict.method : settings.method;
  const def = getMethod(methodKey);

  const custom = methodKey === "Custom";
  const fajrAngle = custom ? settings.customFajrAngle : def.fajrAngle;
  const ishaAngle = custom ? settings.customIshaAngle : def.ishaAngle;
  const ishaInterval = custom ? settings.customIshaInterval : def.ishaInterval;

  const madhab = settings.autoMadhab ? verdict.madhab : settings.madhab;
  const highLatActive = Math.abs(loc.latitude) > HIGH_LAT_THRESHOLD;

  return {
    methodKey,
    methodLabel: def.label,
    fajrAngle,
    ishaAngle,
    ishaInterval,
    madhab,
    highLat: settings.highLat,
    highLatActive,
    regionReason: verdict.reason,
    detectedMethod: verdict.method,
    detectedMadhab: verdict.madhab,
  };
}

export function buildParams(settings: Settings): CalculationParameters {
  const cfg = resolveConfig(settings);
  const def = getMethod(cfg.methodKey);
  const factory =
    (CalculationMethod as unknown as Record<string, (() => CalculationParameters) | undefined>)[
      def.adhanKey
    ] ?? CalculationMethod.MuslimWorldLeague;
  const params = factory();

  params.method = null;
  params.fajrAngle = cfg.fajrAngle;
  params.ishaAngle = cfg.ishaInterval > 0 ? 0 : cfg.ishaAngle;
  params.ishaInterval = cfg.ishaInterval;
  if (def.maghribAngle) params.maghribAngle = def.maghribAngle;
  params.madhab = cfg.madhab === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;

  const coords = new Coordinates(settings.location.latitude, settings.location.longitude);
  params.highLatitudeRule =
    settings.highLat === "auto"
      ? HighLatitudeRule.recommended(coords)
      : settings.highLat === "middleofthenight"
        ? HighLatitudeRule.MiddleOfTheNight
        : settings.highLat === "seventhofthenight"
          ? HighLatitudeRule.SeventhOfTheNight
          : HighLatitudeRule.TwilightAngle;

  params.rounding =
    settings.rounding === "up"
      ? Rounding.Up
      : settings.rounding === "none"
        ? Rounding.None
        : Rounding.Nearest;

  // Above the polar circle the sun may never rise or set; resolve instead of
  // emitting an invalid date.
  params.polarCircleResolution =
    settings.polarCircle === "AqrabYaum"
      ? PolarCircleResolution.AqrabYaum
      : settings.polarCircle === "Unresolved"
        ? PolarCircleResolution.Unresolved
        : PolarCircleResolution.AqrabBalad;

  return params;
}

/* ------------------------------------------------------------------ */
/* Timezone helpers — exact IANA rules incl. DST                       */
/* ------------------------------------------------------------------ */

const partsCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string) {
  let f = partsCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsCache.set(tz, f);
  }
  return f;
}

export function safeTz(tz: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

export function tzOffsetMinutes(tz: string, at: Date = new Date()): number {
  const z = safeTz(tz);
  const p = partsFormatter(z).formatToParts(at);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? "0");
  const asUTC = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return Math.round((asUTC - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/**
 * Precautionary margins (temkin) baked into a convention by the adhan library —
 * e.g. Dubai shifts sunrise −3 and dhuhr/asr/maghrib +3 minutes. They are part
 * of the official convention, not an error, so they are shown explicitly.
 */
export function builtinAdjustments(settings: Settings) {
  return buildParams(settings).methodAdjustments;
}

export function civilDateInTz(tz: string, at: Date = new Date()): CivilDate {
  const p = partsFormatter(safeTz(tz)).formatToParts(at);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? "0");
  return { y: get("year"), m: get("month"), d: get("day") };
}

export function addCivilDays(c: CivilDate, days: number): CivilDate {
  const dt = new Date(Date.UTC(c.y, c.m - 1, c.d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function civilToDate(c: CivilDate): Date {
  // Noon local-to-runtime so the Y/M/D read back identically for adhan.
  return new Date(c.y, c.m - 1, c.d, 12, 0, 0, 0);
}

export function civilKey(c: CivilDate): string {
  return `${c.y}-${String(c.m).padStart(2, "0")}-${String(c.d).padStart(2, "0")}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function weekdayOf(c: CivilDate): number {
  return new Date(Date.UTC(c.y, c.m - 1, c.d)).getUTCDay();
}

/* ------------------------------------------------------------------ */
/* The engine                                                          */
/* ------------------------------------------------------------------ */

const MIN = 60_000;

/**
 * Extra horizon dip from observer elevation:
 *   dip ≈ 1.756′ × √h(m)  →  Δt ≈ 0.1171 min × √h
 * Sunrise happens earlier, sunset later, by the same amount.
 */
export function elevationCorrectionMinutes(elevation: number): number {
  if (!elevation || elevation <= 0) return 0;
  return Math.round(0.1171 * Math.sqrt(elevation) * 10) / 10;
}

export function computeDay(settings: Settings, civil: CivilDate): DayTimes {
  const loc = settings.location;
  const coords = new Coordinates(loc.latitude, loc.longitude);
  const params = buildParams(settings);

  const base = new PrayerTimes(coords, civilToDate(civil), params);
  const next = new PrayerTimes(
    coords,
    civilToDate(addCivilDays(civil, 1)),
    params,
  );
  const sunnah = new SunnahTimes(base);

  const elev = settings.useElevation ? elevationCorrectionMinutes(loc.elevation) : 0;
  // When ʿIshāʾ is a fixed interval after Maghrib it must follow the shifted
  // sunset; angle-based twilight is unaffected by a 3-minute horizon dip.
  const ishaElev = resolveConfig(settings).ishaInterval > 0 ? elev : 0;
  const shift = (d: Date, mins: number) => new Date(d.getTime() + mins * MIN);

  const t = {} as DayTimes;
  t.fajr = shift(base.fajr, settings.offsets.fajr);
  t.sunrise = shift(base.sunrise, settings.offsets.sunrise - elev);
  t.dhuhr = shift(base.dhuhr, settings.offsets.dhuhr);
  t.asr = shift(base.asr, settings.offsets.asr);
  t.sunset = shift(base.sunset, elev);
  t.maghrib = shift(base.maghrib, settings.offsets.maghrib + elev);
  t.isha = shift(base.isha, settings.offsets.isha + ishaElev);
  t.imsak = shift(base.fajr, settings.offsets.imsak - Math.abs(settings.imsakMinutes));
  t.midnight = shift(sunnah.middleOfTheNight, settings.offsets.midnight);
  t.lastThird = sunnah.lastThirdOfTheNight;

  // Guard: adhan returns Invalid Date at polar extremes with no resolution.
  for (const k of PRAYER_KEYS) {
    if (!(t[k] instanceof Date) || Number.isNaN(t[k].getTime())) {
      t[k] = new Date(civilToDate(civil).getTime());
    }
  }
  void next;
  return t;
}

/** Ordered instants across three civil days, used for countdown + alerts. */
export interface PrayerInstant {
  key: PrayerKey;
  at: Date;
  civil: CivilDate;
}

export function sequenceAround(settings: Settings, civil: CivilDate): PrayerInstant[] {
  const out: PrayerInstant[] = [];
  for (const delta of [-1, 0, 1, 2]) {
    const c = addCivilDays(civil, delta);
    const t = computeDay(settings, c);
    for (const k of PRAYER_KEYS) out.push({ key: k, at: t[k], civil: c });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export interface NextPrayerInfo {
  next: PrayerInstant;
  previous: PrayerInstant;
  remainingMs: number;
  windowMs: number;
  progress: number; // 0..1 through the current interval
}

export function nextPrayer(settings: Settings, now: Date = new Date()): NextPrayerInfo {
  const civil = civilDateInTz(settings.location.timezone, now);
  const seq = sequenceAround(settings, civil);
  const t = now.getTime();
  let idx = seq.findIndex((p) => p.at.getTime() > t);
  if (idx < 0) idx = seq.length - 1;
  if (idx === 0) idx = 1;
  const next = seq[idx];
  const previous = seq[idx - 1];
  const windowMs = Math.max(1, next.at.getTime() - previous.at.getTime());
  const remainingMs = Math.max(0, next.at.getTime() - t);
  const progress = Math.min(1, Math.max(0, (t - previous.at.getTime()) / windowMs));
  return { next, previous, remainingMs, windowMs, progress };
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

export function formatTime(d: Date, tz: string, format: "24h" | "12h"): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: safeTz(tz),
    hour: "2-digit",
    minute: "2-digit",
    hour12: format === "12h",
  }).format(d);
}

export function formatClock(ms: number): { h: string; m: string; s: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    h: String(Math.floor(total / 3600)).padStart(2, "0"),
    m: String(Math.floor((total % 3600) / 60)).padStart(2, "0"),
    s: String(total % 60).padStart(2, "0"),
  };
}

export function tzAbbrev(tz: string, at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz(tz),
    timeZoneName: "shortOffset",
  }).formatToParts(at);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "UTC";
}

export function isDst(tz: string, at: Date = new Date()): boolean {
  const y = at.getUTCFullYear();
  const jan = tzOffsetMinutes(tz, new Date(Date.UTC(y, 0, 1)));
  const jul = tzOffsetMinutes(tz, new Date(Date.UTC(y, 6, 1)));
  const now = tzOffsetMinutes(tz, at);
  return now !== Math.min(jan, jul) && jan !== jul;
}

const HIJRI_MONTHS = [
  "Muḥarram","Ṣafar","Rabīʿ al-Awwal","Rabīʿ al-Thānī","Jumādā al-Ūlā","Jumādā al-Thāniya",
  "Rajab","Shaʿbān","Ramaḍān","Shawwāl","Dhū al-Qaʿda","Dhū al-Ḥijja",
];

export interface HijriDate {
  day: number;
  month: number; // 1-12
  year: number;
  monthName: string;
  isRamadan: boolean;
}

export function hijriDate(at: Date, offsetDays: number): HijriDate {
  const shifted = new Date(at.getTime() + offsetDays * 86_400_000);
  try {
    const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    const parts = fmt.formatToParts(
      new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), 12)),
    );
    const day = Number(parts.find((p) => p.type === "day")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const year = Number(parts.find((p) => p.type === "year")?.value.replace(/\D/g, ""));
    return {
      day,
      month,
      year,
      monthName: HIJRI_MONTHS[Math.min(11, Math.max(0, month - 1))],
      isRamadan: month === 9,
    };
  } catch {
    return { day: 1, month: 1, year: 1447, monthName: HIJRI_MONTHS[0], isRamadan: false };
  }
}

export function formatGregorian(civil: CivilDate, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: safeTz(tz),
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(civil.y, civil.m - 1, civil.d, 12)));
}

/* ------------------------------------------------------------------ */
/* Qibla + solar extras                                                */
/* ------------------------------------------------------------------ */

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function greatCircleBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const φ1 = rad(lat1);
  const φ2 = rad(lat2);
  const Δλ = rad(lon2 - lon1);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0088;
  const dφ = rad(lat2 - lat1);
  const dλ = rad(lon2 - lon1);
  const a =
    Math.sin(dφ / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dλ / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function qiblaFor(loc: LocationInfo) {
  const bearing = greatCircleBearing(loc.latitude, loc.longitude, KAABA.lat, KAABA.lon);
  const distanceKm = haversineKm(loc.latitude, loc.longitude, KAABA.lat, KAABA.lon);
  return { bearing, distanceKm };
}

/**
 * First-order magnetic declination from a centred tilted dipole aligned to the
 * geomagnetic north pole (epoch ≈ 2020). Good to a few degrees in most of the
 * inhabited world; the compass lets the user dial in the exact local value.
 */
export function approxDeclination(lat: number, lon: number): number {
  const poleLat = 80.65;
  const poleLon = -72.68;
  let d = greatCircleBearing(lat, lon, poleLat, poleLon);
  if (d > 180) d -= 360;
  return Math.round(d * 10) / 10;
}

export function compassPoint(bearing: number): string {
  const names = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  return names[Math.round(((bearing % 360) / 22.5)) % 16];
}

/** Synodic moon phase, 0 = new, 0.5 = full. */
export function moonPhase(at: Date): { phase: number; illumination: number; label: string } {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14) / 86_400_000;
  const days = at.getTime() / 86_400_000;
  let phase = ((days - knownNew) / synodic) % 1;
  if (phase < 0) phase += 1;
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const labels = [
    "New Moon","Waxing Crescent","First Quarter","Waxing Gibbous",
    "Full Moon","Waning Gibbous","Last Quarter","Waning Crescent",
  ];
  const label = labels[Math.floor(((phase + 1 / 16) % 1) * 8)];
  return { phase, illumination, label };
}

export function dayLengthLabel(t: DayTimes): string {
  const ms = t.sunset.getTime() - t.sunrise.getTime();
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function nightLengthLabel(today: DayTimes, tomorrowFajr: Date): string {
  const ms = tomorrowFajr.getTime() - today.maghrib.getTime();
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}