import type { HighLatRule } from "./types";

export interface MethodDef {
  key: string;
  label: string;
  org: string;
  fajrAngle: number;
  ishaAngle: number;
  ishaInterval: number; // minutes after maghrib (0 = angle based)
  maghribAngle?: number;
  region: string;
  blurb: string;
  adhanKey: string; // key on adhan's CalculationMethod object
  aladhanId: number; // AlAdhan API method id, -1 = unsupported
}

/** Regional calculation conventions, ordered roughly west → east. */
export const METHOD_REGISTRY: MethodDef[] = [
  {
    key: "MoonsightingCommittee",
    label: "Moonsighting Committee Worldwide",
    org: "Khalid Shaukat · moonsighting.com",
    fajrAngle: 18,
    ishaAngle: 18,
    ishaInterval: 0,
    region: "UK, Ireland, North America",
    blurb:
      "Seasonal, latitude-aware twilight adjustments. The preferred convention for the UK and high-latitude Europe.",
    adhanKey: "MoonsightingCommittee",
    aladhanId: 15,
  },
  {
    key: "NorthAmerica",
    label: "ISNA — Islamic Society of North America",
    org: "ISNA, Plainfield IN",
    fajrAngle: 15,
    ishaAngle: 15,
    ishaInterval: 0,
    region: "United States, Canada",
    blurb: "15°/15° symmetrical twilight, the most widely printed timetable in North America.",
    adhanKey: "NorthAmerica",
    aladhanId: 2,
  },
  {
    key: "MuslimWorldLeague",
    label: "Muslim World League (MWL)",
    org: "Rābiṭat al-ʿĀlam al-Islāmī, Makkah",
    fajrAngle: 18,
    ishaAngle: 17,
    ishaInterval: 0,
    region: "Europe, Far East, parts of Africa",
    blurb: "18°/17° — the general-purpose default used across continental Europe.",
    adhanKey: "MuslimWorldLeague",
    aladhanId: 3,
  },
  {
    key: "Egyptian",
    label: "Egyptian General Authority of Survey",
    org: "al-Hayʾa al-Miṣriyya al-ʿĀmma lil-Misāḥa",
    fajrAngle: 19.5,
    ishaAngle: 17.5,
    ishaInterval: 0,
    region: "Egypt, Levant, Africa",
    blurb: "19.5°/17.5° — used across Egypt, the Levant, Iraq and much of Africa.",
    adhanKey: "Egyptian",
    aladhanId: 5,
  },
  {
    key: "Turkey",
    label: "Diyanet İşleri Başkanlığı",
    org: "Presidency of Religious Affairs, Ankara",
    fajrAngle: 18,
    ishaAngle: 17,
    ishaInterval: 0,
    region: "Türkiye",
    blurb: "Diyanet convention with its customary temkin (safety) margins applied by the offsets.",
    adhanKey: "Turkey",
    aladhanId: 13,
  },
  {
    key: "Karachi",
    label: "University of Islamic Sciences, Karachi",
    org: "Jāmiʿat al-ʿUlūm al-Islāmiyya, Karachi",
    fajrAngle: 18,
    ishaAngle: 18,
    ishaInterval: 0,
    region: "Pakistan, India, Bangladesh, Afghanistan",
    blurb: "18°/18° — standard across South Asia, normally paired with the Hanafi Asr.",
    adhanKey: "Karachi",
    aladhanId: 1,
  },
  {
    key: "UmmAlQura",
    label: "Umm al-Qura University, Makkah",
    org: "Jāmiʿat Umm al-Qurā",
    fajrAngle: 18.5,
    ishaAngle: 0,
    ishaInterval: 90,
    region: "Saudi Arabia",
    blurb: "18.5° Fajr with ʿIshāʾ fixed 90 minutes after Maghrib (120 in Ramadan).",
    adhanKey: "UmmAlQura",
    aladhanId: 4,
  },
  {
    key: "Dubai",
    label: "Dubai / Gulf Region",
    org: "Islamic Affairs & Charitable Activities Dept.",
    fajrAngle: 18.2,
    ishaAngle: 18.2,
    ishaInterval: 0,
    region: "UAE, Oman, Bahrain, Yemen",
    blurb: "18.2°/18.2° — the official United Arab Emirates convention.",
    adhanKey: "Dubai",
    aladhanId: 16,
  },
  {
    key: "GulfRegion",
    label: "Gulf Region (19.5° variant)",
    org: "Gulf awqāf variant",
    fajrAngle: 19.5,
    ishaAngle: 0,
    ishaInterval: 90,
    region: "Gulf — conservative variant",
    blurb: "19.5° Fajr with ʿIshāʾ 90 minutes after Maghrib, as printed by several Gulf awqāf.",
    adhanKey: "Other",
    aladhanId: 8,
  },
  {
    key: "Kuwait",
    label: "Kuwait",
    org: "Ministry of Awqaf, Kuwait",
    fajrAngle: 18,
    ishaAngle: 17.5,
    ishaInterval: 0,
    region: "Kuwait",
    blurb: "18°/17.5° per the Kuwaiti Ministry of Awqaf.",
    adhanKey: "Kuwait",
    aladhanId: 9,
  },
  {
    key: "Qatar",
    label: "Qatar",
    org: "Ministry of Awqaf, Qatar",
    fajrAngle: 18,
    ishaAngle: 0,
    ishaInterval: 90,
    region: "Qatar",
    blurb: "18° Fajr with ʿIshāʾ 90 minutes after Maghrib.",
    adhanKey: "Qatar",
    aladhanId: 10,
  },
  {
    key: "Singapore",
    label: "JAKIM / MUIS / Kemenag",
    org: "Majlis Ugama Islam Singapura",
    fajrAngle: 20,
    ishaAngle: 18,
    ishaInterval: 0,
    region: "Malaysia, Singapore, Indonesia, Brunei",
    blurb: "20°/18° — shared by MUIS, JAKIM and Kemenag across Southeast Asia.",
    adhanKey: "Singapore",
    aladhanId: 11,
  },
  {
    key: "Tehran",
    label: "Institute of Geophysics, Tehran",
    org: "University of Tehran",
    fajrAngle: 17.7,
    ishaAngle: 14,
    maghribAngle: 4.5,
    ishaInterval: 0,
    region: "Iran",
    blurb: "17.7°/14° with a 4.5° Maghrib twilight angle.",
    adhanKey: "Tehran",
    aladhanId: 7,
  },
  {
    key: "Custom",
    label: "Custom angles",
    org: "Your own twilight angles",
    fajrAngle: 18,
    ishaAngle: 18,
    ishaInterval: 0,
    region: "Manual",
    blurb: "Set Fajr and ʿIshāʾ twilight angles yourself, or fix ʿIshāʾ by minutes after Maghrib.",
    adhanKey: "Other",
    aladhanId: 99,
  },
];

export const METHODS_BY_KEY: Record<string, MethodDef> = Object.fromEntries(
  METHOD_REGISTRY.map((m) => [m.key, m]),
);

export function getMethod(key: string): MethodDef {
  return METHODS_BY_KEY[key] ?? METHOD_REGISTRY[2];
}

/* ------------------------------------------------------------------ */
/* Regional auto-detection                                             */
/* ------------------------------------------------------------------ */

const GULF = ["AE", "OM", "BH", "YE"];
const SOUTH_ASIA = ["PK", "IN", "BD", "AF", "LK", "NP", "BT", "MV"];
const SE_ASIA = ["MY", "SG", "ID", "BN"];
const LEVANT_AFRICA = [
  "EG","LY","SD","SY","LB","JO","PS","IQ","MA","DZ","TN","NG","SN","ML","SO","ET",
  "ER","DJ","KE","TZ","UG","ZA","GH","CM","NE","TD","MR","ZM","ZW","MZ","AO","BF",
  "CI","GN","SL","LR","GM","TG","BJ","GA","CG","CD","RW","BI","MW","NA","BW","LS",
  "SZ","MG","MU","KM","SS","CF","GQ","CV","ST","SC","EH",
];
const EUROPE_WEST = [
  "FR","DE","NL","BE","LU","ES","PT","IT","CH","AT","PL","CZ","SK","HU","RO","BG",
  "GR","HR","SI","RS","BA","MK","ME","AL","XK","MT","CY","DK","NO","SE","FI","IS",
  "EE","LV","LT","UA","BY","MD","RU","GE","AM","AZ",
];
const HANAFI_COUNTRIES = [
  ...SOUTH_ASIA,"TR","UZ","KZ","TM","KG","TJ","AZ","AL","BA","XK","MK","BG","RU","CN",
];

export interface RegionVerdict {
  method: string;
  madhab: "shafi" | "hanafi";
  highLat: HighLatRule;
  reason: string;
}

export function detectRegion(
  countryCode: string,
  latitude: number,
  longitude: number,
): RegionVerdict {
  const cc = (countryCode || "").toUpperCase();
  let method = "MuslimWorldLeague";
  let reason = "Muslim World League applied as the global fallback convention.";

  if (cc === "SA") {
    method = "UmmAlQura";
    reason = "Saudi Arabia → Umm al-Qura University, Makkah (ʿIshāʾ +90 min).";
  } else if (cc === "KW") {
    method = "Kuwait";
    reason = "Kuwait → Ministry of Awqaf convention (18° / 17.5°).";
  } else if (cc === "QA") {
    method = "Qatar";
    reason = "Qatar → Ministry of Awqaf convention (18° / +90 min).";
  } else if (GULF.includes(cc)) {
    method = "Dubai";
    reason = "Gulf region → Dubai / Gulf convention (18.2° / 18.2°).";
  } else if (cc === "US" || cc === "CA") {
    method = "NorthAmerica";
    reason = "North America → ISNA (15° / 15°). Switch to Moonsighting Committee for local mosques.";
  } else if (cc === "GB" || cc === "IE") {
    method = "MoonsightingCommittee";
    reason = "UK & Ireland → Moonsighting Committee Worldwide (season-adjusted twilight).";
  } else if (cc === "TR") {
    method = "Turkey";
    reason = "Türkiye → Diyanet İşleri Başkanlığı.";
  } else if (SOUTH_ASIA.includes(cc)) {
    method = "Karachi";
    reason = "South Asia → University of Islamic Sciences, Karachi (18° / 18°).";
  } else if (SE_ASIA.includes(cc)) {
    method = "Singapore";
    reason = "Southeast Asia → JAKIM / MUIS / Kemenag (20° / 18°).";
  } else if (cc === "IR") {
    method = "Tehran";
    reason = "Iran → Institute of Geophysics, University of Tehran.";
  } else if (LEVANT_AFRICA.includes(cc)) {
    method = "Egyptian";
    reason = "Egypt, Levant & Africa → Egyptian General Authority of Survey (19.5° / 17.5°).";
  } else if (EUROPE_WEST.includes(cc)) {
    method = Math.abs(latitude) > 55 ? "MoonsightingCommittee" : "MuslimWorldLeague";
    reason =
      Math.abs(latitude) > 55
        ? "Northern Europe above 55° → Moonsighting Committee Worldwide with high-latitude adjustment."
        : "Europe → Muslim World League (18° / 17°).";
  } else if (cc === "AU" || cc === "NZ") {
    method = "MuslimWorldLeague";
    reason = "Oceania → Muslim World League (18° / 17°).";
  } else if (!cc && longitude > 34 && longitude < 60 && latitude > 12 && latitude < 32) {
    method = "UmmAlQura";
    reason = "Arabian Peninsula coordinates → Umm al-Qura University, Makkah.";
  }

  const madhab: "shafi" | "hanafi" = HANAFI_COUNTRIES.includes(cc) ? "hanafi" : "shafi";
  const highLat: HighLatRule = Math.abs(latitude) > 48 ? "auto" : "auto";

  return { method, madhab, highLat, reason };
}

export const HIGH_LAT_RULES: { key: HighLatRule; label: string; blurb: string }[] = [
  {
    key: "auto",
    label: "Recommended (auto)",
    blurb: "Middle of the Night above 48°, One-Seventh below — chosen from your latitude.",
  },
  {
    key: "middleofthenight",
    label: "Middle of the Night",
    blurb: "Fajr never earlier than solar midnight; ʿIshāʾ never later. The common European ruling.",
  },
  {
    key: "seventhofthenight",
    label: "One-Seventh of the Night",
    blurb: "Night divided into seven; Fajr in the last seventh, ʿIshāʾ after the first.",
  },
  {
    key: "twilightangle",
    label: "Twilight Angle Based",
    blurb: "Portion of the night scaled from your Fajr/ʿIshāʾ angles (angle ÷ 60).",
  },
];

export const HIGH_LAT_THRESHOLD = 48;