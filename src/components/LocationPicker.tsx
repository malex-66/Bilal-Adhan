"use client";

import { useEffect, useMemo, useState } from "react";
import { CITIES, searchCities, type City } from "@/lib/cities";
import { haversineKm, qiblaFor } from "@/lib/prayer";
import { useApp } from "@/lib/store";
import type { LocationInfo } from "@/lib/types";
import { Button, Chip, NumberField, cx } from "./ui";
import { detectRegion, getMethod } from "@/lib/methods";

function deviceTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function nearestCity(lat: number, lon: number): { city: City; km: number } {
  let best = CITIES[0];
  let bestKm = Infinity;
  for (const c of CITIES) {
    const km = haversineKm(lat, lon, c.lat, c.lon);
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return { city: best, km: bestKm };
}

export function fromCity(c: City, source: LocationInfo["source"] = "search"): LocationInfo {
  return {
    name: c.n,
    admin: c.a,
    country: c.c,
    countryCode: c.cc,
    latitude: c.lat,
    longitude: c.lon,
    elevation: c.el,
    timezone: c.tz,
    source,
  };
}

export function LocationPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setLocation, saved, saveCurrentLocation, removeSaved, pushToast } = useApp();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [lat, setLat] = useState(21.4225);
  const [lon, setLon] = useState(39.8262);
  const [el, setEl] = useState(277);

  useEffect(() => {
    if (!open) {
      setQ("");
      setManual(false);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const results = useMemo(() => searchCities(q, 40), [q]);
  const browse = useMemo(() => (q.trim() ? [] : CITIES.slice(0, 0)), [q]);
  void browse;

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      pushToast({ message: "This device has no location sensor", tone: "danger" });
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        const { latitude, longitude, altitude } = pos.coords;
        const near = nearestCity(latitude, longitude);
        setLocation(
          {
            name: near.km < 45 ? near.city.n : `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`,
            admin: near.km < 45 ? near.city.a : `≈ ${Math.round(near.km)} km from ${near.city.n}`,
            country: near.city.c,
            countryCode: near.city.cc,
            latitude,
            longitude,
            elevation: typeof altitude === "number" && Number.isFinite(altitude) ? altitude : near.city.el,
            timezone: deviceTz(),
            source: "gps",
          },
          `GPS fix · ±${Math.round(pos.coords.accuracy)} m · ${near.city.c}`,
        );
        onClose();
      },
      (err) => {
        setBusy(false);
        pushToast({
          message:
            err.code === err.PERMISSION_DENIED
              ? "Location permission denied — search for your city instead"
              : "Could not get a GPS fix — search for your city instead",
          tone: "warn",
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const applyManual = () => {
    const near = nearestCity(lat, lon);
    setLocation(
      {
        name: near.km < 45 ? near.city.n : `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
        admin: near.city.a,
        country: near.city.c,
        countryCode: near.city.cc,
        latitude: lat,
        longitude: lon,
        elevation: el,
        timezone: near.km < 400 ? near.city.tz : deviceTz(),
        source: "manual",
      },
      `Coordinates set · nearest zone ${near.city.tz}`,
    );
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-3 sm:p-6">
      <div
        className="fixed inset-0 bg-[rgb(var(--scrim)/0.62)] backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div className="panel enter relative mt-[6vh] w-full max-w-2xl rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Set your position
            </div>
            <h2 className="font-display text-xl">Location</h2>
            <p className="mt-1 text-[12px] text-muted">
              Everything is computed on-device — {CITIES.length} cities bundled for offline search.
            </p>
          </div>
          <Button onClick={onClose} size="sm">
            Close ✕
          </Button>
        </div>

        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          <Button variant="primary" onClick={useGps} disabled={busy} className="sm:col-span-1">
            {busy ? "Locating…" : "◎ Use GPS"}
          </Button>
          <Button variant="outline" onClick={() => setManual((m) => !m)}>
            {manual ? "Hide coordinates" : "⌖ Enter coordinates"}
          </Button>
          <Button variant="ghost" onClick={saveCurrentLocation}>
            ★ Save current place
          </Button>
        </div>

        {manual && (
          <div className="mb-4 grid gap-3 rounded-xl border border-line bg-[rgb(var(--line)/0.04)] p-3 sm:grid-cols-4">
            <NumberField label="Latitude" value={lat} onChange={setLat} min={-90} max={90} />
            <NumberField label="Longitude" value={lon} onChange={setLon} min={-180} max={180} />
            <NumberField label="Elevation" value={el} onChange={setEl} step={1} suffix="m" />
            <div className="flex items-end">
              <Button variant="primary" onClick={applyManual} className="w-full">
                Apply
              </Button>
            </div>
          </div>
        )}

        <div className="relative mb-3">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search city or country — Dubai, Bradford, Türkiye…"
            className="w-full rounded-xl border border-line bg-[rgb(var(--line)/0.05)] px-4 py-2.5 text-[14px] outline-none placeholder:text-muted focus:border-[var(--brass)]"
          />
          {q && (
            <button
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
              aria-label="clear"
            >
              ✕
            </button>
          )}
        </div>

        {saved.length > 0 && !q && (
          <div className="mb-4">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              Saved places
            </div>
            <div className="flex flex-wrap gap-2">
              {saved.map((s) => (
                <span
                  key={String(s.id)}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-line bg-[rgb(var(--line)/0.05)] py-1 pl-3 pr-1.5 text-[12.5px] transition-colors hover:border-[rgb(var(--glow)/0.5)]"
                >
                  <button onClick={() => { setLocation(s); onClose(); }} className="hover:text-brass">
                    {s.name}
                    <span className="ml-1 text-muted">{s.countryCode}</span>
                  </button>
                  <button
                    onClick={() => removeSaved(s.id)}
                    className="grid h-5 w-5 place-items-center rounded-full text-muted transition-colors hover:bg-[color-mix(in_oklab,var(--danger)_16%,transparent)] hover:text-danger"
                    aria-label={`remove ${s.name}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="max-h-[46vh] overflow-y-auto pr-1">
          {(q ? results : CITIES.slice(0, 24)).map((c, i) => {
            const info = fromCity(c);
            const verdict = detectRegion(c.cc, c.lat, c.lon);
            const qb = qiblaFor(info);
            return (
              <button
                key={`${c.n}-${c.lat}-${i}`}
                onClick={() => {
                  setLocation(info);
                  onClose();
                }}
                className="group mb-1 flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2 text-left transition-all hover:border-line hover:bg-[rgb(var(--line)/0.06)]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium">
                    {c.n}
                    <span className="ml-2 text-[12px] font-normal text-muted">{c.a}</span>
                  </span>
                  <span className="block truncate text-[11.5px] text-muted">
                    {c.c} · {c.tz} · {c.lat.toFixed(2)}°, {c.lon.toFixed(2)}° · {c.el} m
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <Chip tone="brass">{getMethod(verdict.method).label.split(" ")[0]}</Chip>
                  <span className="tnum hidden text-[11.5px] text-muted sm:block">
                    ↗ {qb.bearing.toFixed(1)}°
                  </span>
                </span>
              </button>
            );
          })}
          {q && results.length === 0 && (
            <div className="px-3 py-8 text-center text-[13px] text-muted">
              No bundled city matches “{q}”. Use{" "}
              <button className="text-brass underline" onClick={() => setManual(true)}>
                coordinates
              </button>{" "}
              or GPS instead.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LocationChip({ compact }: { compact?: boolean }) {
  const { settings } = useApp();
  const l = settings.location;
  return (
    <span className={cx("flex min-w-0 items-center gap-2", compact && "text-[12px]")}>
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[rgb(var(--glow)/0.35)] bg-[rgb(var(--glow)/0.1)] text-[13px]">
        {l.source === "gps" ? "◎" : "⌖"}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold leading-tight">{l.name}</span>
        <span className="block truncate text-[10.5px] leading-tight text-muted">
          {l.country} · {l.timezone}
        </span>
      </span>
    </span>
  );
}