"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_SETTINGS,
  PRAYER_KEYS,
  PRAYER_META,
  type LocationInfo,
  type PrayerKey,
  type Settings,
} from "./types";
import { civilDateInTz, civilKey, nextPrayer, sequenceAround } from "./prayer";
import { playAdhan, playChime, setMuted, stopAdhan, unlockAudio, vibrate } from "./audio";

const LS_KEY = "miqat.settings.v2";
const LS_LOCATIONS = "miqat.locations.v2";
const PROFILE = "default";

export interface SavedLocation extends LocationInfo {
  id: number | string;
}

export interface Toast {
  id: number;
  message: string;
  tone: "info" | "ok" | "warn" | "danger";
  undo?: () => void;
}

interface AppCtx {
  settings: Settings;
  update: (patch: Partial<Settings>, opts?: { silent?: boolean }) => void;
  updateOffset: (key: PrayerKey, value: number) => void;
  setLocation: (loc: LocationInfo, label?: string) => void;
  reset: () => void;
  now: Date;
  hydrated: boolean;
  toasts: Toast[];
  pushToast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
  saved: SavedLocation[];
  saveCurrentLocation: () => void;
  removeSaved: (id: number | string) => void;
  online: boolean;
  sync: "idle" | "saving" | "saved" | "offline";
  notifPermission: NotificationPermission | "unsupported";
  requestNotifPermission: () => Promise<void>;
  adhanPlaying: boolean;
  stopAdhanNow: () => void;
  resolvedTheme: "light" | "dark";
  nextAlert: { key: PrayerKey; at: Date; kind: "pre" | "adhan" } | null;
}

const Ctx = createContext<AppCtx | null>(null);

function mergeSettings(raw: unknown): Settings {
  const base: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Settings>;
  const merged: Settings = {
    ...base,
    ...r,
    location: { ...base.location, ...(r.location ?? {}) },
    alerts: { ...base.alerts },
    offsets: { ...base.offsets, ...(r.offsets ?? {}) },
  };
  for (const k of PRAYER_KEYS) {
    merged.alerts[k] = { ...base.alerts[k], ...(r.alerts?.[k] ?? {}) };
  }
  return merged;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saved, setSaved] = useState<SavedLocation[]>([]);
  const [online, setOnline] = useState(true);
  const [sync, setSync] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | "unsupported">(
    "default",
  );
  const [adhanPlaying, setAdhanPlaying] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("dark");
  const [nextAlert, setNextAlert] = useState<
    { key: PrayerKey; at: Date; kind: "pre" | "adhan" } | null
  >(null);

  const toastId = useRef(1);
  const fired = useRef<Set<string>>(new Set());
  const saveTimer = useRef<number | null>(null);

  /* ---------------- hydrate ---------------- */
  useEffect(() => {
    let local: Settings | null = null;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) local = mergeSettings(JSON.parse(raw));
      const rawLoc = localStorage.getItem(LS_LOCATIONS);
      if (rawLoc) setSaved(JSON.parse(rawLoc));
    } catch {
      /* ignore corrupt storage */
    }
    if (local) setSettings(local);
    setHydrated(true);

    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { data?: unknown } | null) => {
        if (!j?.data) return;
        const remote = mergeSettings(j.data);
        setSettings((cur) => (local && local.updatedAt >= remote.updatedAt ? cur : remote));
      })
      .catch(() => setOnline(false));

    fetch("/api/locations")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: SavedLocation[] } | null) => {
        if (j?.items?.length) {
          setSaved((cur) => {
            const map = new Map<string, SavedLocation>();
            for (const s of [...j.items!, ...cur]) {
              map.set(`${s.name}|${s.latitude.toFixed(3)}|${s.longitude.toFixed(3)}`, s);
            }
            return [...map.values()];
          });
        }
      })
      .catch(() => setOnline(false));

    if (typeof Notification !== "undefined") {
      setNotifPermission(Notification.permission);
    } else {
      setNotifPermission("unsupported");
    }
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
  }, []);

  /* ---------------- online/offline ---------------- */
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => {
      setOnline(false);
      setSync("offline");
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  /* ---------------- persist ---------------- */
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(settings));
    } catch {
      /* quota */
    }
    if (settings.updatedAt === 0) return;
    setSync("saving");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: PROFILE, data: settings }),
      })
        .then((r) => setSync(r.ok ? "saved" : "offline"))
        .catch(() => setSync("offline"));
    }, 700);
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(LS_LOCATIONS, JSON.stringify(saved));
    } catch {
      /* quota */
    }
  }, [saved, hydrated]);

  /* ---------------- theme ---------------- */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "auto" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      setResolvedTheme(dark ? "dark" : "light");
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", dark ? "#05090f" : "#f3ecdd");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings.theme]);

  /* ---------------- sound ---------------- */
  useEffect(() => {
    setMuted(!settings.sound);
  }, [settings.sound]);

  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  /* ---------------- clock ---------------- */
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last >= 1000) {
        last = t;
        setNow(new Date());
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------------- toasts ---------------- */
  const dismissToast = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const pushToast = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = toastId.current++;
      setToasts((cur) => [...cur.slice(-3), { ...t, id }]);
      window.setTimeout(() => dismissToast(id), t.undo ? 7000 : 4200);
    },
    [dismissToast],
  );

  /* ---------------- mutations ---------------- */
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((cur) => ({ ...cur, ...patch, updatedAt: Date.now() }));
  }, []);

  const updateOffset = useCallback((key: PrayerKey, value: number) => {
    setSettings((cur) => ({
      ...cur,
      offsets: { ...cur.offsets, [key]: value },
      updatedAt: Date.now(),
    }));
  }, []);

  const setLocation = useCallback(
    (loc: LocationInfo, label?: string) => {
      setSettings((cur) => ({ ...cur, location: loc, updatedAt: Date.now() }));
      fired.current.clear();
      pushToast({
        message: label ?? `Location set to ${loc.name}, ${loc.country}`,
        tone: "ok",
      });
      playChime("tick");
    },
    [pushToast],
  );

  const reset = useCallback(() => {
    setSettings((cur) => {
      const prev = cur;
      pushToast({
        message: "All settings restored to defaults",
        tone: "warn",
        undo: () => setSettings({ ...prev, updatedAt: Date.now() }),
      });
      return { ...DEFAULT_SETTINGS, updatedAt: Date.now() };
    });
  }, [pushToast]);

  const saveCurrentLocation = useCallback(() => {
    const loc = settings.location;
    const entry: SavedLocation = { ...loc, id: `local-${Date.now()}` };
    setSaved((cur) => {
      if (cur.some((s) => Math.abs(s.latitude - loc.latitude) < 1e-3 && Math.abs(s.longitude - loc.longitude) < 1e-3))
        return cur;
      return [entry, ...cur].slice(0, 24);
    });
    pushToast({ message: `${loc.name} saved to your places`, tone: "ok" });
    fetch("/api/locations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...loc, profileId: PROFILE }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { item?: SavedLocation } | null) => {
        if (j?.item) {
          setSaved((cur) => cur.map((s) => (s.id === entry.id ? { ...j.item! } : s)));
        }
      })
      .catch(() => setSync("offline"));
  }, [settings.location, pushToast]);

  const removeSaved = useCallback(
    (id: number | string) => {
      let removed: SavedLocation | undefined;
      setSaved((cur) => {
        removed = cur.find((s) => s.id === id);
        return cur.filter((s) => s.id !== id);
      });
      if (typeof id === "number") {
        fetch(`/api/locations?id=${id}`, { method: "DELETE" }).catch(() => setSync("offline"));
      }
      pushToast({
        message: `Removed ${removed?.name ?? "place"}`,
        tone: "warn",
        undo: () => removed && setSaved((cur) => [removed!, ...cur]),
      });
    },
    [pushToast],
  );

  const requestNotifPermission = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    try {
      const p = await Notification.requestPermission();
      setNotifPermission(p);
      pushToast({
        message:
          p === "granted"
            ? "System notifications enabled"
            : "Notifications blocked — in-app alerts still work",
        tone: p === "granted" ? "ok" : "warn",
      });
    } catch {
      pushToast({ message: "Notification permission unavailable", tone: "danger" });
    }
  }, [pushToast]);

  const stopAdhanNow = useCallback(() => {
    stopAdhan();
    setAdhanPlaying(false);
  }, []);

  /* ---------------- alert scheduler ---------------- */
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    if (!hydrated) return;
    const s = settings;
    const tz = s.location.timezone;
    const civil = civilDateInTz(tz, now);
    const seq = sequenceAround(s, civil);
    const t = now.getTime();

    const due: { key: PrayerKey; at: Date; kind: "pre" | "adhan" }[] = [];
    for (const p of seq) {
      const a = s.alerts[p.key];
      if (!a?.enabled) continue;
      if (a.pre > 0) due.push({ key: p.key, at: new Date(p.at.getTime() - a.pre * 60000), kind: "pre" });
      due.push({ key: p.key, at: p.at, kind: "adhan" });
    }
    due.sort((x, y) => x.at.getTime() - y.at.getTime());

    const upcoming = due.find((d) => d.at.getTime() > t) ?? null;
    setNextAlert((cur) => {
      if (
        cur &&
        upcoming &&
        cur.key === upcoming.key &&
        cur.kind === upcoming.kind &&
        Math.abs(cur.at.getTime() - upcoming.at.getTime()) < 1000
      )
        return cur;
      return upcoming;
    });

    if (!s.notificationsEnabled) return;

    for (const d of due) {
      const delta = d.at.getTime() - t;
      const id = `${civilKey(civil)}-${d.key}-${d.kind}-${d.at.getTime()}`;
      if (delta > 0 || delta < -20000 || fired.current.has(id)) continue;
      fired.current.add(id);
      const meta = PRAYER_META[d.key];
      const alert = s.alerts[d.key];
      const body =
        d.kind === "pre"
          ? `${alert.pre} minutes until ${meta.label} — ${formatIn(s, d.at)}`
          : `${meta.label} has entered — ${formatIn(s, d.at)}`;

      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(`${meta.translit} · ${meta.arabic}`, {
            body,
            tag: id,
            silent: alert.mode === "silent",
          });
        } catch {
          /* noop */
        }
      }
      pushToast({
        message: body,
        tone: d.kind === "adhan" ? "ok" : "info",
      });

      if (alert.mode === "vibrate") vibrate([220, 120, 220]);
      if (alert.mode === "tone") {
        playChime(d.kind === "adhan" ? "bright" : "soft");
        vibrate(80);
      }
      if (alert.mode === "adhan") {
        setAdhanPlaying(true);
        playAdhan(() => setAdhanPlaying(false));
        vibrate([320, 160, 320, 160, 480]);
      }
    }
    if (fired.current.size > 400) fired.current.clear();
  }, [now, settings, hydrated, pushToast]);

  useEffect(() => {
    if (!settings.sound) setAdhanPlaying(false);
  }, [settings.sound]);

  const value = useMemo<AppCtx>(
    () => ({
      settings,
      update,
      updateOffset,
      setLocation,
      reset,
      now,
      hydrated,
      toasts,
      pushToast,
      dismissToast,
      saved,
      saveCurrentLocation,
      removeSaved,
      online,
      sync,
      notifPermission,
      requestNotifPermission,
      adhanPlaying,
      stopAdhanNow,
      resolvedTheme,
      nextAlert,
    }),
    [
      settings,
      update,
      updateOffset,
      setLocation,
      reset,
      now,
      hydrated,
      toasts,
      pushToast,
      dismissToast,
      saved,
      saveCurrentLocation,
      removeSaved,
      online,
      sync,
      notifPermission,
      requestNotifPermission,
      adhanPlaying,
      stopAdhanNow,
      resolvedTheme,
      nextAlert,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function formatIn(s: Settings, at: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: s.location.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: s.timeFormat === "12h",
  }).format(at);
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp must be used inside AppProvider");
  return c;
}

/** Convenience: the live next-prayer info, recomputed each tick. */
export function useNextPrayer() {
  const { settings, now } = useApp();
  return useMemo(() => nextPrayer(settings, now), [settings, now]);
}