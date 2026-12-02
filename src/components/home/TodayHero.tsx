"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp, useNextPrayer } from "@/lib/store";
import { PRAYER_KEYS, PRAYER_META, type PrayerKey } from "@/lib/types";
import {
  civilDateInTz,
  dayLengthLabel,
  formatClock,
  formatGregorian,
  formatTime,
  hijriDate,
  isDst,
  moonPhase,
  nightLengthLabel,
  tzAbbrev,
  type DayTimes,
} from "@/lib/prayer";
import { Button, Card, Chip, cx } from "../ui";

function CountdownRing({ progress, color, children }: { progress: number; color: string; children: React.ReactNode }) {
  const R = 92;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative grid h-[210px] w-[210px] shrink-0 place-items-center sm:h-[236px] sm:w-[236px]">
      <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90">
        <defs>
          <linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--brass)" stopOpacity="0.85" />
          </linearGradient>
          <filter id="ringglow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="110" cy="110" r={R} fill="none" stroke="rgb(var(--line) / 0.18)" strokeWidth="7" />
        <circle
          cx="110"
          cy="110"
          r={R}
          fill="none"
          stroke="url(#ringg)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress)}
          filter="url(#ringglow)"
          style={{ transition: "stroke-dashoffset 0.9s linear" }}
        />
        {Array.from({ length: 60 }).map((_, i) => {
          const a = (i / 60) * Math.PI * 2;
          const r1 = R - 13;
          const r2 = i % 5 === 0 ? R - 20 : R - 16;
          return (
            <line
              key={i}
              x1={110 + Math.cos(a) * r1}
              y1={110 + Math.sin(a) * r1}
              x2={110 + Math.cos(a) * r2}
              y2={110 + Math.sin(a) * r2}
              stroke={i / 60 <= progress ? color : "rgb(var(--line) / 0.35)"}
              strokeWidth={i % 5 === 0 ? 1.6 : 0.9}
              strokeLinecap="round"
              opacity={i / 60 <= progress ? 0.85 : 0.4}
            />
          );
        })}
      </svg>
      <div className="relative z-10 text-center">{children}</div>
    </div>
  );
}

export function TodayHero({ times, tomorrow }: { times: DayTimes; tomorrow: DayTimes }) {
  const { settings, update, now } = useApp();
  const info = useNextPrayer();
  const tz = settings.location.timezone;
  const civil = civilDateInTz(tz, now);
  const hijri = hijriDate(now, settings.hijriOffset);
  const clock = formatClock(info.remainingMs);
  const meta = PRAYER_META[info.next.key];
  const prevMeta = PRAYER_META[info.previous.key];
  const color = `var(${meta.cssVar})`;
  const moon = moonPhase(now);

  return (
    <Card className="relative overflow-hidden p-5 sm:p-7">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-28 h-[320px] w-[320px] rounded-full blur-[70px]"
        style={{ background: `radial-gradient(circle, color-mix(in oklab, ${color} 34%, transparent), transparent 70%)` }}
      />
      <div className="relative flex flex-col items-center gap-6 lg:flex-row lg:items-center lg:gap-9">
        <CountdownRing progress={info.progress} color={color}>
          <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted">
            {info.remainingMs > 0 ? "time until" : "now"}
          </div>
          <div
            className="mt-1 text-[26px] font-semibold leading-none"
            style={{ color, fontFamily: "var(--font-display)" }}
          >
            {meta.label}
          </div>
          <div className="tnum mt-2 font-mono text-[34px] font-semibold leading-none tracking-tight sm:text-[38px]">
            {clock.h}
            <span className="mx-0.5 animate-pulse text-muted">:</span>
            {clock.m}
            <span className="mx-0.5 animate-pulse text-muted">:</span>
            {clock.s}
          </div>
          <div className="tnum mt-2 text-[12.5px] text-muted">
            at{" "}
            <span className="font-semibold text-fgsoft">
              {formatTime(info.next.at, tz, settings.timeFormat)}
            </span>
          </div>
        </CountdownRing>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="brass">{settings.location.name}</Chip>
            <Chip tone="cyan">{tzAbbrev(tz, now)}{isDst(tz, now) ? " · DST" : ""}</Chip>
            {hijri.isRamadan && <Chip tone="emerald">Ramaḍān</Chip>}
            {Math.abs(settings.location.latitude) > 48 && <Chip tone="violet">High latitude</Chip>}
          </div>

          <h1 className="mt-3 font-display text-[30px] leading-[1.1] sm:text-[40px]">
            <span style={{ color }}>{meta.translit}</span>{" "}
            <span className="text-muted">·</span>{" "}
            <span className="font-display" dir="rtl" lang="ar">
              {meta.arabic}
            </span>
          </h1>

          <p className="mt-1.5 max-w-prose text-[13px] leading-relaxed text-muted">{meta.note}</p>

          <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                Gregorian
              </div>
              <div className="text-[15px] font-medium">{formatGregorian(civil, tz)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                Hijrī (Umm al-Qurā)
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-medium">
                  {hijri.day} {hijri.monthName} {hijri.year} AH
                </span>
                <span className="flex items-center gap-1 rounded-lg border border-line px-1">
                  <button
                    aria-label="hijri minus one day"
                    onClick={() => update({ hijriOffset: Math.max(-2, settings.hijriOffset - 1) })}
                    disabled={settings.hijriOffset <= -2}
                    className="px-1 text-muted transition-colors hover:text-brass disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="tnum w-[26px] text-center text-[11.5px] text-brass">
                    {settings.hijriOffset > 0 ? "+" : ""}
                    {settings.hijriOffset}d
                  </span>
                  <button
                    aria-label="hijri plus one day"
                    onClick={() => update({ hijriOffset: Math.min(2, settings.hijriOffset + 1) })}
                    disabled={settings.hijriOffset >= 2}
                    className="px-1 text-muted transition-colors hover:text-brass disabled:opacity-30"
                  >
                    +
                  </button>
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label="Now in" value={prevMeta.label} accent={`var(${prevMeta.cssVar})`} sub={`since ${formatTime(info.previous.at, tz, settings.timeFormat)}`} />
            <MiniStat label="Daylight" value={dayLengthLabel(times)} accent="var(--p-dhuhr)" sub={`${formatTime(times.sunrise, tz, settings.timeFormat)} → ${formatTime(times.sunset, tz, settings.timeFormat)}`} />
            <MiniStat label="Night" value={nightLengthLabel(times, tomorrow.fajr)} accent="var(--p-isha)" sub={`last third ${formatTime(times.lastThird, tz, settings.timeFormat)}`} />
            <MiniStat label="Moon" value={`${Math.round(moon.illumination * 100)}%`} accent="var(--p-midnight)" sub={moon.label} />
          </div>
        </div>
      </div>
    </Card>
  );
}

function MiniStat({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div
      className="rounded-xl border border-line px-3 py-2 transition-colors hover:bg-[rgb(var(--line)/0.05)]"
      style={{ background: `linear-gradient(150deg, color-mix(in oklab, ${accent} 9%, transparent), transparent 70%)` }}
    >
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</div>
      <div className="text-[14.5px] font-semibold" style={{ color: accent }}>
        {value}
      </div>
      <div className="tnum truncate text-[10.5px] text-muted">{sub}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Day arc                                                             */
/* ------------------------------------------------------------------ */

export function DayArc({ times, tomorrow }: { times: DayTimes; tomorrow: DayTimes }) {
  const { settings, now } = useApp();
  const tz = settings.location.timezone;
  const [hover, setHover] = useState<PrayerKey | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(1000);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const cw = entries[0]?.contentRect.width;
      if (cw) setBoxW(cw);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = boxW < 660;
  const W = compact ? 560 : 1000;
  const fs = compact ? 17 : 13;

  const geo = useMemo(() => {
    const start = times.imsak.getTime() - 25 * 60000;
    const end = tomorrow.fajr.getTime() + 25 * 60000;
    const span = Math.max(1, end - start);
    const H = 270;
    const padX = compact ? 30 : 34;
    const baseY = 176;
    const x = (t: number) => padX + ((t - start) / span) * (W - padX * 2);
    const sunriseX = x(times.sunrise.getTime());
    const sunsetX = x(times.sunset.getTime());
    const daySpan = Math.max(1, sunsetX - sunriseX);
    const arcY = (t: number) => {
      const p = (x(t) - sunriseX) / daySpan;
      if (p < 0 || p > 1) return baseY;
      return baseY - Math.sin(Math.PI * p) * 116;
    };
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const px = sunriseX + (daySpan * i) / 120;
      const p = i / 120;
      pts.push(`${px.toFixed(1)},${(baseY - Math.sin(Math.PI * p) * 116).toFixed(1)}`);
    }
    const nowT = now.getTime();
    const nowX = Math.min(W - padX, Math.max(padX, x(nowT)));
    const nowY = nowT >= times.sunrise.getTime() && nowT <= times.sunset.getTime() ? arcY(nowT) : baseY - 6;
    const isDay = nowT >= times.sunrise.getTime() && nowT <= times.sunset.getTime();
    return { start, end, W, H, padX, baseY, x, arcY, sunriseX, sunsetX, path: pts.join(" "), nowX, nowY, isDay };
  }, [times, tomorrow, now, W, compact]);

  const marks = PRAYER_KEYS.map((k) => ({
    k,
    at: k === "midnight" ? times.midnight : times[k],
  })).filter((m) => m.at.getTime() >= geo.start && m.at.getTime() <= geo.end);

  const hovered = hover ? marks.find((m) => m.k === hover) : null;

  return (
    <Card className="relative overflow-hidden p-4 sm:p-5">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            The day in one arc
          </div>
          <h2 className="font-display text-lg">Imsāk → tomorrow’s Fajr</h2>
        </div>
        <div className="hidden items-center gap-3 text-[11px] text-muted sm:flex">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-4 rounded-full bg-[linear-gradient(90deg,var(--p-sunrise),var(--p-dhuhr),var(--p-asr))]" />
            daylight
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-4 rounded-full bg-[linear-gradient(90deg,var(--p-isha),var(--p-midnight))]" />
            night
          </span>
        </div>
      </div>

      <div ref={wrapRef}>
      <svg viewBox={`0 0 ${W} 270`} className="w-full" style={{ minHeight: 190 }}>
        <defs>
          <linearGradient id="dayband" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--p-fajr)" />
            <stop offset="14%" stopColor="var(--p-sunrise)" />
            <stop offset="42%" stopColor="var(--p-dhuhr)" />
            <stop offset="72%" stopColor="var(--p-asr)" />
            <stop offset="100%" stopColor="var(--p-maghrib)" />
          </linearGradient>
          <linearGradient id="nightband" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--p-imsak)" />
            <stop offset="55%" stopColor="var(--p-isha)" />
            <stop offset="100%" stopColor="var(--p-midnight)" />
          </linearGradient>
          <linearGradient id="arcfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--p-dhuhr)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--p-dhuhr)" stopOpacity="0" />
          </linearGradient>
          <filter id="softglow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* horizon */}
        <line x1={geo.padX} y1={geo.baseY} x2={geo.W - geo.padX} y2={geo.baseY} stroke="rgb(var(--line) / 0.3)" strokeWidth="1" />

        {/* night + day bands */}
        <rect x={geo.padX} y={geo.baseY - 5} width={Math.max(0, geo.sunriseX - geo.padX)} height="10" rx="5" fill="url(#nightband)" opacity="0.85" />
        <rect x={geo.sunriseX} y={geo.baseY - 5} width={Math.max(0, geo.sunsetX - geo.sunriseX)} height="10" rx="5" fill="url(#dayband)" />
        <rect x={geo.sunsetX} y={geo.baseY - 5} width={Math.max(0, geo.W - geo.padX - geo.sunsetX)} height="10" rx="5" fill="url(#nightband)" opacity="0.85" />

        {/* sun path */}
        <polyline points={geo.path} fill="none" stroke="var(--p-dhuhr)" strokeWidth="1.6" strokeDasharray="3 5" opacity="0.75" />
        <polygon
          points={`${geo.sunriseX},${geo.baseY} ${geo.path} ${geo.sunsetX},${geo.baseY}`}
          fill="url(#arcfill)"
        />

        {/* prayer markers */}
        {marks.map((m, i) => {
          const mx = geo.x(m.at.getTime());
          const color = `var(${PRAYER_META[m.k].cssVar})`;
          const up = i % 2 === 0;
          const labelY = up ? geo.baseY + 28 : geo.baseY + (compact ? 56 : 50);
          const active = hover === m.k;
          return (
            <g
              key={m.k}
              onMouseEnter={() => setHover(m.k)}
              onMouseLeave={() => setHover(null)}
              style={{ cursor: "pointer" }}
            >
              <rect x={mx - 30} y={geo.baseY - 40} width="60" height="100" fill="transparent" />
              <line x1={mx} y1={geo.baseY - 26} x2={mx} y2={geo.baseY + 16} stroke={color} strokeWidth={active ? 2 : 1} opacity={active ? 1 : 0.55} />
              <circle cx={mx} cy={geo.baseY - 26} r={active ? 6 : 4} fill={color} filter={active ? "url(#softglow)" : undefined} />
              <text x={mx} y={labelY} textAnchor="middle" fontSize={fs} fontWeight="600" fill={color} opacity={active ? 1 : 0.9}>
                {PRAYER_META[m.k].label.replace("Islamic ", "")}
              </text>
              <text x={mx} y={labelY + fs + 3} textAnchor="middle" fontSize={fs} className="tnum" style={{ fill: "var(--muted)" }}>
                {formatTime(m.at, tz, settings.timeFormat)}
              </text>
            </g>
          );
        })}

        {/* now */}
        <g style={{ transition: "transform 1s linear" }}>
          <line x1={geo.nowX} y1={30} x2={geo.nowX} y2={geo.baseY + 12} stroke="var(--brass)" strokeWidth="1.4" strokeDasharray="2 4" opacity="0.8" />
          <circle cx={geo.nowX} cy={geo.nowY} r="9" fill={geo.isDay ? "var(--p-dhuhr)" : "var(--p-midnight)"} filter="url(#softglow)" />
          <circle cx={geo.nowX} cy={geo.nowY} r="9" fill="none" stroke="var(--brass)" strokeWidth="1.2" />
          {!geo.isDay && (
            <circle cx={geo.nowX + 3.4} cy={geo.nowY - 2.4} r="7" fill="rgb(var(--surface) / 1)" />
          )}
          <text x={geo.nowX} y={22} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--brass)" className="tnum">
            {formatTime(now, tz, settings.timeFormat)}
          </text>
        </g>
      </svg>
      </div>

      <div className="mt-1 min-h-[18px] text-center text-[11.5px] text-muted">
        {hovered
          ? `${PRAYER_META[hovered.k].translit} · ${PRAYER_META[hovered.k].note}`
          : "Hover a marker for its definition — the gold line is now."}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Prayer list                                                         */
/* ------------------------------------------------------------------ */

export function PrayerList({
  times,
  civil,
}: {
  times: DayTimes;
  civil: { y: number; m: number; d: number };
}) {
  const { settings, updateOffset, update, now } = useApp();
  const info = useNextPrayer();
  const tz = settings.location.timezone;
  const [expanded, setExpanded] = useState<PrayerKey | null>(null);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Today’s timetable
          </div>
          <h2 className="font-display text-lg">
            {formatGregorian(civil, tz).replace(/,.*/, "")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => update({ timeFormat: settings.timeFormat === "24h" ? "12h" : "24h" })}>
            {settings.timeFormat === "24h" ? "24 h" : "12 h"}
          </Button>
        </div>
      </div>

      <ul>
        {PRAYER_KEYS.map((k) => {
          const at = times[k];
          const meta = PRAYER_META[k];
          const color = `var(${meta.cssVar})`;
          const isNext = info.next.key === k && info.next.at.getTime() === at.getTime();
          const isCurrent = info.previous.key === k && info.previous.at.getTime() === at.getTime();
          const passed = at.getTime() < now.getTime() && !isCurrent;
          const offset = settings.offsets[k];
          const open = expanded === k;
          const alert = settings.alerts[k];

          return (
            <li
              key={k}
              className={cx(
                "relative border-b border-line last:border-b-0 transition-colors",
                isCurrent && "bg-[rgb(var(--line)/0.055)]",
              )}
            >
              {isCurrent && (
                <span
                  className="absolute inset-y-0 left-0 w-[3px]"
                  style={{ background: color, boxShadow: `0 0 14px ${color}` }}
                />
              )}
              <div
                className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-[rgb(var(--line)/0.04)]"
                onClick={() => setExpanded(open ? null : k)}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-[12px] font-bold"
                  style={{
                    color,
                    borderColor: `color-mix(in oklab, ${color} 45%, transparent)`,
                    background: `color-mix(in oklab, ${color} 12%, transparent)`,
                  }}
                >
                  {meta.label.slice(0, 1)}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={cx("text-[15px] font-semibold", passed && "opacity-55")}>
                      {meta.label}
                    </span>
                    <span className="font-display text-[13px] text-muted" dir="rtl" lang="ar">
                      {meta.arabic}
                    </span>
                    {isNext && <Chip tone="brass">next</Chip>}
                    {isCurrent && <Chip tone="emerald">now</Chip>}
                  </span>
                  <span className="tnum block text-[11px] text-muted">
                    {offset !== 0 && (
                      <span className="text-brass">
                        tune {offset > 0 ? "+" : ""}
                        {offset}m ·{" "}
                      </span>
                    )}
                    {k === "imsak"
                      ? `Fajr −${settings.imsakMinutes} min`
                      : alert.enabled
                        ? `alert: ${alert.mode}${alert.pre ? ` · −${alert.pre}m reminder` : ""}`
                        : "alert off"}
                  </span>
                </span>

                <span className="text-right">
                  <span
                    className={cx("tnum block font-mono text-[21px] font-semibold leading-none", passed && "opacity-50")}
                    style={isCurrent || isNext ? { color } : undefined}
                  >
                    {formatTime(at, tz, settings.timeFormat)}
                  </span>
                </span>
              </div>

              {isCurrent && (
                <div className="h-[2px] w-full bg-[rgb(var(--line)/0.14)]">
                  <div
                    className="h-full transition-[width] duration-1000 ease-linear"
                    style={{ width: `${info.progress * 100}%`, background: color }}
                  />
                </div>
              )}

              {open && (
                <div className="enter grid gap-3 border-t border-line bg-[rgb(var(--line)/0.03)] px-4 py-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[12px] leading-relaxed text-muted">{meta.note}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Chip>{PRAYER_META[k].translit}</Chip>
                      {k === "fajr" && <Chip tone="cyan">twilight angle</Chip>}
                      {k === "asr" && (
                        <Chip tone="violet">
                          {settings.autoMadhab ? "auto madhab" : settings.madhab === "hanafi" ? "Hanafi ×2" : "Standard ×1"}
                        </Chip>
                      )}
                      {k === "isha" && <Chip tone="cyan">twilight / interval</Chip>}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={-30}
                        max={30}
                        step={1}
                        value={offset}
                        onChange={(e) => updateOffset(k, Number(e.target.value))}
                        style={{ "--fill": `${((offset + 30) / 60) * 100}%` } as React.CSSProperties}
                      />
                      <span className="tnum w-[58px] shrink-0 text-right text-[12px] font-semibold text-brass">
                        {offset > 0 ? "+" : ""}
                        {offset} min
                      </span>
                      {offset !== 0 && (
                        <button
                          className="shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[10.5px] text-muted hover:text-fg"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateOffset(k, 0);
                          }}
                        >
                          reset
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          update({ alerts: { ...settings.alerts, [k]: { ...alert, enabled: !alert.enabled } } });
                        }}
                        className={cx(
                          "rounded-lg border px-2 py-1 text-[11.5px] transition-colors",
                          alert.enabled
                            ? "border-[color-mix(in_oklab,var(--ok)_45%,transparent)] text-ok"
                            : "border-line text-muted hover:text-fg",
                        )}
                      >
                        {alert.enabled ? "◉ alert on" : "○ alert off"}
                      </button>
                      <span className="text-[11px] text-muted">
                        Fine-tune to match your mosque’s printed timetable.
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}