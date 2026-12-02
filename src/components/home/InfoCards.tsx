"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/store";
import { getMethod, HIGH_LAT_RULES } from "@/lib/methods";
import {
  builtinAdjustments,
  civilDateInTz,
  elevationCorrectionMinutes,
  formatTime,
  isDst,
  qiblaFor,
  resolveConfig,
  tzAbbrev,
  tzOffsetMinutes,
  compassPoint,
  type CivilDate,
  type DayTimes,
} from "@/lib/prayer";
import { PRAYER_KEYS, PRAYER_META, type PrayerKey } from "@/lib/types";
import { Button, Card, Chip, Stat, Toggle, cx } from "../ui";

export function MethodCard() {
  const { settings, update } = useApp();
  const cfg = resolveConfig(settings);
  const hl = HIGH_LAT_RULES.find((h) => h.key === settings.highLat)!;
  const elev = settings.useElevation ? elevationCorrectionMinutes(settings.location.elevation) : 0;
  const off = tzOffsetMinutes(settings.location.timezone);

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Calculation convention
          </div>
          <h2 className="font-display text-lg leading-snug">{cfg.methodLabel}</h2>
          <p className="mt-1 max-w-prose text-[12px] leading-relaxed text-muted">
            {getMethod(cfg.methodKey).blurb}
          </p>
        </div>
        <Link
          href="/settings"
          className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-muted transition-colors hover:border-[rgb(var(--glow)/0.5)] hover:text-brass"
        >
          Tune →
        </Link>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <Chip tone="brass">Fajr {cfg.fajrAngle}°</Chip>
        <Chip tone="brass">
          Isha {cfg.ishaInterval > 0 ? `+${cfg.ishaInterval} min` : `${cfg.ishaAngle}°`}
        </Chip>
        <Chip tone="violet">{cfg.madhab === "hanafi" ? "Asr · Hanafi (×2)" : "Asr · Standard (×1)"}</Chip>
        <Chip tone={cfg.highLatActive ? "cyan" : "neutral"}>
          {cfg.highLatActive ? `High-lat · ${hl.label}` : `Lat ${settings.location.latitude.toFixed(2)}°`}
        </Chip>
        {elev > 0 && <Chip tone="emerald">Elevation ±{elev} min</Chip>}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Timezone" value={settings.location.timezone} sub={`${tzAbbrev(settings.location.timezone)} · UTC${off >= 0 ? "+" : ""}${(off / 60).toFixed(off % 60 ? 2 : 0)}${isDst(settings.location.timezone) ? " · DST active" : ""}`} />
        <Stat label="Coordinates" value={`${settings.location.latitude.toFixed(4)}°`} sub={`${settings.location.longitude.toFixed(4)}° · ${Math.round(settings.location.elevation)} m`} />
        <Stat label="Imsāk rule" value={`Fajr −${settings.imsakMinutes}m`} sub={`rounding: ${settings.rounding}`} />
      </div>

      {(() => {
        const adj = builtinAdjustments(settings);
        const entries = Object.entries(adj).filter(([, v]) => v !== 0);
        if (!entries.length) return null;
        return (
          <div className="mt-3 rounded-xl border border-[rgb(var(--glow)/0.3)] bg-[rgb(var(--glow)/0.06)] px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brass">
              Temkīn built into this convention
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {entries.map(([k, v]) => (
                <Chip key={k} tone="brass">
                  {k} {v > 0 ? "+" : ""}
                  {v} min
                </Chip>
              ))}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              Precautionary margins published with the official timetable — already applied above,
              and the reason a cross-check may differ by a few minutes.
            </p>
          </div>
        );
      })()}

      <div className="mt-3 rounded-xl border border-line bg-[rgb(var(--line)/0.04)] p-3">
        <Toggle
          checked={settings.autoMethod}
          onChange={(v) => update({ autoMethod: v })}
          label="Auto-detect regional method"
          hint={cfg.regionReason}
        />
      </div>

      {cfg.highLatActive && (
        <div className="mt-3 rounded-xl border border-[color-mix(in_oklab,var(--info)_40%,transparent)] bg-[color-mix(in_oklab,var(--info)_9%,transparent)] p-3 text-[12px] leading-relaxed">
          <span className="font-semibold text-info">High-latitude mode. </span>
          At {Math.abs(settings.location.latitude).toFixed(1)}° the twilight can persist all summer night.{" "}
          {hl.label} is applied: {hl.blurb}
        </div>
      )}
    </Card>
  );
}

const HL_TO_API: Record<string, string> = {
  auto: "auto",
  middleofthenight: "middleofthenight",
  seventhofthenight: "seventhofthenight",
  twilightangle: "twilightangle",
};

interface Diff {
  key: PrayerKey;
  local: string;
  remote: string;
  delta: number | null;
}

export function VerifyCard({ times, civil }: { times: DayTimes; civil: CivilDate }) {
  const { settings, online, pushToast } = useApp();
  const [state, setState] = useState<"idle" | "loading" | "done" | "offline">("idle");
  const [diffs, setDiffs] = useState<Diff[]>([]);
  const [stamp, setStamp] = useState<string>("");

  const run = async () => {
    setState("loading");
    const cfg = resolveConfig(settings);
    const def = getMethod(cfg.methodKey);
    const date = `${String(civil.d).padStart(2, "0")}-${String(civil.m).padStart(2, "0")}-${civil.y}`;
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          latitude: settings.location.latitude,
          longitude: settings.location.longitude,
          date,
          method: def.aladhanId,
          school: cfg.madhab === "hanafi" ? 1 : 0,
          highLat: HL_TO_API[settings.highLat],
          timezone: settings.location.timezone,
          fajrAngle: cfg.fajrAngle,
          ishaAngle: cfg.ishaAngle,
          ishaInterval: cfg.ishaInterval,
        }),
      });
      const json = (await res.json()) as { ok: boolean; timings?: Record<string, string> };
      if (!json.ok || !json.timings) {
        setState("offline");
        pushToast({
          message: "AlAdhan unreachable — offline calculation still exact, nothing to compare.",
          tone: "warn",
        });
        return;
      }
      const t = json.timings;
      const localMinutes = (d: Date) => {
        const s = formatTime(d, settings.location.timezone, "24h");
        const [h, m] = s.split(":").map(Number);
        return h * 60 + m;
      };
      const remoteMinutes = (s: string) => {
        const [h, m] = s.split(":").map(Number);
        return Number.isFinite(h) ? h * 60 + m : null;
      };
      const map: Record<PrayerKey, string> = {
        imsak: t.Imsak,
        fajr: t.Fajr,
        sunrise: t.Sunrise,
        dhuhr: t.Dhuhr,
        asr: t.Asr,
        maghrib: t.Maghrib,
        isha: t.Isha,
        midnight: t.Midnight,
      };
      const out: Diff[] = PRAYER_KEYS.map((k) => {
        const local = formatTime(times[k], settings.location.timezone, "24h");
        const remote = map[k] ?? "—";
        const lm = localMinutes(times[k]);
        const rm = remoteMinutes(remote);
        let delta: number | null = null;
        if (rm !== null) {
          delta = rm - lm;
          if (delta > 720) delta -= 1440;
          if (delta < -720) delta += 1440;
        }
        return { key: k, local, remote, delta };
      });
      setDiffs(out);
      setStamp(new Date().toISOString().slice(11, 19) + " UTC");
      setState("done");
      const worst = Math.max(
        ...out.filter((d) => d.key !== "midnight").map((d) => Math.abs(d.delta ?? 0)),
      );
      pushToast({
        message:
          worst <= 1
            ? "Cross-check clean — every prayer within a minute of AlAdhan."
            : `Cross-check complete — largest difference ${worst} min (temkīn margins included).`,
        tone: worst <= 5 ? "ok" : "warn",
      });
    } catch {
      setState("offline");
      pushToast({ message: "Network unavailable — staying on the offline engine.", tone: "warn" });
    }
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Independent cross-check
          </div>
          <h2 className="font-display text-lg">Verify against AlAdhan</h2>
          <p className="mt-1 max-w-prose text-[12px] leading-relaxed text-muted">
            Your times are computed locally. This asks api.aladhan.com for the same coordinates and
            date, then diffs the result minute by minute.
          </p>
        </div>
        <Button variant="outline" onClick={run} disabled={state === "loading"}>
          {state === "loading" ? "Checking…" : state === "done" ? "Re-check" : "Run check"}
        </Button>
      </div>

      {state === "idle" && (
        <div className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
          {online
            ? "Optional — the offline engine is authoritative."
            : "You are offline; the app is running fully on-device."}
        </div>
      )}

      {state === "offline" && (
        <div className="rounded-xl border border-[color-mix(in_oklab,var(--warn)_40%,transparent)] bg-[color-mix(in_oklab,var(--warn)_9%,transparent)] px-3 py-3 text-[12px]">
          Could not reach api.aladhan.com. No problem — every time on this page comes from the
          on-device astronomical engine and needs no network.
        </div>
      )}

      {state === "done" && (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-[rgb(var(--line)/0.07)] text-left text-[10px] uppercase tracking-[0.14em] text-muted">
                <th className="px-3 py-1.5 font-semibold">Prayer</th>
                <th className="px-3 py-1.5 font-semibold">Local</th>
                <th className="px-3 py-1.5 font-semibold">AlAdhan</th>
                <th className="px-3 py-1.5 text-right font-semibold">Δ</th>
              </tr>
            </thead>
            <tbody>
              {diffs.map((d) => (
                <tr key={d.key} className="border-t border-line">
                  <td className="px-3 py-1.5" style={{ color: `var(${PRAYER_META[d.key].cssVar})` }}>
                    {PRAYER_META[d.key].label}
                  </td>
                  <td className="tnum px-3 py-1.5 font-mono">{d.local}</td>
                  <td className="tnum px-3 py-1.5 font-mono text-muted">{d.remote}</td>
                  <td
                    className={cx(
                      "tnum px-3 py-1.5 text-right font-semibold",
                      d.key === "midnight"
                        ? "text-muted"
                        : d.delta === null
                          ? "text-muted"
                          : Math.abs(d.delta) <= 1
                            ? "text-ok"
                            : Math.abs(d.delta) <= 5
                              ? "text-warn"
                              : "text-danger",
                    )}
                    title={
                      d.key === "midnight"
                        ? "Mīqāt uses Maghrib → Fajr (end of the preferred ʿIshāʾ time); AlAdhan uses sunset → sunrise."
                        : undefined
                    }
                  >
                    {d.delta === null ? "—" : `${d.delta > 0 ? "+" : ""}${d.delta}m`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1 border-t border-line bg-[rgb(var(--line)/0.05)] px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            <div>Checked {stamp} · source api.aladhan.com.</div>
            <div>
              A 2–5 minute gap on Sunrise, ʿAṣr or Maghrib is expected where the convention carries
              published temkīn margins — Mīqāt applies them, AlAdhan’s generic profile does not.
            </div>
            <div>
              Islamic Midnight is greyed out: Mīqāt uses Maghrib → Fajr (end of the preferred
              ʿIshāʾ time), AlAdhan uses sunset → sunrise.
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

export function QiblaMini() {
  const { settings } = useApp();
  const q = qiblaFor(settings.location);
  return (
    <Card className="flex items-center gap-4 p-4 sm:p-5">
      <svg viewBox="0 0 120 120" className="h-[104px] w-[104px] shrink-0">
        <defs>
          <linearGradient id="qmg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--brass-soft)" />
            <stop offset="100%" stopColor="var(--emerald)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill="none" stroke="rgb(var(--line) / 0.35)" strokeWidth="1" />
        <circle cx="60" cy="60" r="42" fill="none" stroke="rgb(var(--line) / 0.2)" strokeWidth="1" strokeDasharray="2 6" />
        {["N", "E", "S", "W"].map((d, i) => (
          <text
            key={d}
            x={60 + Math.sin((i * Math.PI) / 2) * 46}
            y={60 - Math.cos((i * Math.PI) / 2) * 46 + 3.5}
            textAnchor="middle"
            fontSize="10"
            fill="var(--muted)"
          >
            {d}
          </text>
        ))}
        <g transform={`rotate(${q.bearing} 60 60)`}>
          <path d="M60 16 L66 60 L60 54 L54 60 Z" fill="url(#qmg)" />
          <rect x="54" y="10" width="12" height="12" rx="1.5" fill="var(--brass)" />
          <rect x="54" y="10" width="12" height="4" rx="1" fill="var(--emerald)" opacity="0.85" />
        </g>
        <circle cx="60" cy="60" r="3.4" fill="var(--brass)" />
      </svg>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">Qibla</div>
        <div className="tnum font-mono text-[26px] font-semibold leading-none">
          {q.bearing.toFixed(1)}°
        </div>
        <div className="text-[12px] text-muted">
          {compassPoint(q.bearing)} of true north · {Math.round(q.distanceKm).toLocaleString()} km to
          the Kaʿbah
        </div>
        <Link
          href="/qibla"
          className="mt-2 inline-block rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-muted transition-colors hover:border-[rgb(var(--glow)/0.5)] hover:text-brass"
        >
          Open compass →
        </Link>
      </div>
    </Card>
  );
}

export function AlertSummary() {
  const { settings, update, notifPermission, requestNotifPermission, nextAlert } = useApp();
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Adhān alerts
          </div>
          <h2 className="font-display text-lg">
            {settings.notificationsEnabled ? "Armed" : "Paused"}
          </h2>
        </div>
        <Button
          variant={settings.notificationsEnabled ? "ghost" : "primary"}
          size="sm"
          onClick={() => {
            const next = !settings.notificationsEnabled;
            update({ notificationsEnabled: next });
            if (next && notifPermission === "default") void requestNotifPermission();
          }}
        >
          {settings.notificationsEnabled ? "Pause" : "Arm alerts"}
        </Button>
      </div>
      <p className="text-[12px] leading-relaxed text-muted">
        {nextAlert ? (
          <>
            Next: <span className="text-fgsoft">{PRAYER_META[nextAlert.key].label}</span>{" "}
            {nextAlert.kind === "pre" ? "reminder" : "adhān"} at{" "}
            <span className="tnum text-fgsoft">
              {formatTime(nextAlert.at, settings.location.timezone, settings.timeFormat)}
            </span>
            .
          </>
        ) : (
          "Enable a prayer alert in Tune to schedule reminders."
        )}{" "}
        Alerts fire while Mīqāt is open — install it to your home screen to keep it running.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRAYER_KEYS.filter((k) => settings.alerts[k].enabled).map((k) => (
          <Chip key={k} tone="emerald">
            {PRAYER_META[k].label} · {settings.alerts[k].mode}
          </Chip>
        ))}
        {PRAYER_KEYS.every((k) => !settings.alerts[k].enabled) && <Chip>No prayer alerts</Chip>}
      </div>
      {notifPermission === "denied" && (
        <div className="mt-2 text-[11.5px] text-warn">
          System notifications are blocked in your browser — in-app banners and sound still work.
        </div>
      )}
    </Card>
  );
}

export function useTodayCivil() {
  const { settings, now } = useApp();
  return civilDateInTz(settings.location.timezone, now);
}