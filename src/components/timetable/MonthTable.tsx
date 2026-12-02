"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store";
import { PRAYER_KEYS, PRAYER_META } from "@/lib/types";
import {
  addCivilDays,
  civilDateInTz,
  daysInMonth,
  formatTime,
  hijriDate,
  resolveConfig,
  weekdayOf,
} from "@/lib/prayer";
import { buildMonth, dayIcs, download, monthToCsv, monthToPdf } from "@/lib/export";
import { computeDay } from "@/lib/prayer";
import { Button, Card, Chip, Segmented, Toggle, cx } from "../ui";

const MONTHS = [
  "January","February","March","April","May","June","July","August","September","October","November","December",
];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthTable() {
  const { settings, update, now, pushToast } = useApp();
  const today = civilDateInTz(settings.location.timezone, now);
  const [year, setYear] = useState(today.y);
  const [month, setMonth] = useState(today.m);
  const [scope, setScope] = useState<"month" | "rolling">("month");
  const [busy, setBusy] = useState<"" | "pdf">("");

  const cfg = resolveConfig(settings);

  const rows = useMemo(() => {
    if (scope === "month") return buildMonth(settings, year, month);
    const out = [];
    for (let i = 0; i < 30; i++) {
      const c = addCivilDays(today, i);
      const times = computeDay(settings, c);
      const h = hijriDate(new Date(Date.UTC(c.y, c.m - 1, c.d, 12)), settings.hijriOffset);
      out.push({
        civil: c,
        gregorian: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(
          new Date(Date.UTC(c.y, c.m - 1, c.d, 12)),
        ),
        hijri: `${h.day} ${h.monthName}`,
        weekday: DOW[weekdayOf(c)],
        times,
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, year, month, scope, today.y, today.m, today.d]);

  const stats = useMemo(() => {
    const fajrs = rows.map((r) => r.times.fajr.getTime());
    const maghribs = rows.map((r) => r.times.maghrib.getTime());
    const fmt = (ms: number) =>
      formatTime(new Date(ms), settings.location.timezone, settings.timeFormat);
    const dayLens = rows.map((r) => r.times.sunset.getTime() - r.times.sunrise.getTime());
    const longest = dayLens.indexOf(Math.max(...dayLens));
    const shortest = dayLens.indexOf(Math.min(...dayLens));
    const ramadanDays = rows.filter(
      (r) => hijriDate(new Date(Date.UTC(r.civil.y, r.civil.m - 1, r.civil.d, 12)), settings.hijriOffset).isRamadan,
    ).length;
    return {
      earliestFajr: fmt(Math.min(...fajrs)),
      latestFajr: fmt(Math.max(...fajrs)),
      earliestMaghrib: fmt(Math.min(...maghribs)),
      latestMaghrib: fmt(Math.max(...maghribs)),
      longest: `${rows[longest]?.gregorian ?? "—"} · ${Math.floor(dayLens[longest] / 3.6e6)}h ${Math.round((dayLens[longest] % 3.6e6) / 6e4)}m`,
      shortest: `${rows[shortest]?.gregorian ?? "—"} · ${Math.floor(dayLens[shortest] / 3.6e6)}h ${Math.round((dayLens[shortest] % 3.6e6) / 6e4)}m`,
      ramadanDays,
    };
  }, [rows, settings.location.timezone, settings.timeFormat, settings.hijriOffset]);

  const shift = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    if (m > 12) {
      m = 1;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  };

  const label =
    scope === "month"
      ? `${MONTHS[month - 1]} ${year}`
      : `30 days from ${today.d} ${MONTHS[today.m - 1]}`;

  return (
    <div className="space-y-4">
      <Card className="no-print p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Monthly timetable
            </div>
            <h1 className="font-display text-2xl leading-tight">{label}</h1>
            <p className="mt-1 text-[12px] text-muted">
              {settings.location.name}, {settings.location.country} · {cfg.methodLabel} ·{" "}
              {cfg.madhab === "hanafi" ? "Hanafi Asr" : "Standard Asr"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={scope}
              onChange={(v) => setScope(v)}
              size="sm"
              options={[
                { value: "month", label: "Calendar month" },
                { value: "rolling", label: "Next 30 days" },
              ]}
            />
            {scope === "month" && (
              <div className="flex items-center gap-1 rounded-xl border border-line bg-[rgb(var(--line)/0.05)] p-1">
                <button
                  onClick={() => shift(-1)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-[rgb(var(--line)/0.1)] hover:text-fg"
                  aria-label="previous month"
                >
                  ‹
                </button>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="bg-transparent text-[12.5px] outline-none"
                >
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1} className="bg-[var(--overlay)]">
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="tnum bg-transparent text-[12.5px] outline-none"
                >
                  {Array.from({ length: 11 }, (_, i) => today.y - 5 + i).map((y) => (
                    <option key={y} value={y} className="bg-[var(--overlay)]">
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => shift(1)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-[rgb(var(--line)/0.1)] hover:text-fg"
                  aria-label="next month"
                >
                  ›
                </button>
              </div>
            )}
            <Button
              size="sm"
              onClick={() => {
                setMonth(today.m);
                setYear(today.y);
                setScope("month");
              }}
            >
              Today
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              download(
                `miqat-${settings.location.name.toLowerCase().replace(/\s+/g, "-")}-${year}-${String(month).padStart(2, "0")}.csv`,
                monthToCsv(settings, year, month),
                "text/csv;charset=utf-8",
              );
              pushToast({ message: "CSV exported", tone: "ok" });
            }}
          >
             CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy === "pdf"}
            onClick={async () => {
              setBusy("pdf");
              try {
                await monthToPdf(settings, year, month);
                pushToast({ message: "PDF exported", tone: "ok" });
              } catch {
                pushToast({ message: "PDF export failed — try Print instead", tone: "danger" });
              } finally {
                setBusy("");
              }
            }}
          >
            {busy === "pdf" ? "Rendering…" : "⤓ PDF"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            ⎙ Print
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const times = computeDay(settings, today);
              download(`miqat-today.ics`, dayIcs(settings, today, times), "text/calendar");
              pushToast({ message: "Today’s prayers exported as .ics", tone: "ok" });
            }}
          >
            ⤓ .ics
          </Button>
          <div className="ml-auto w-[210px]">
            <Toggle
              checked={settings.ramadanMode}
              onChange={(v) => update({ ramadanMode: v })}
              label="Ramaḍān emphasis"
              tone="emerald"
            />
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Earliest Fajr" value={stats.earliestFajr} accent="var(--p-fajr)" />
        <StatCard label="Latest Fajr" value={stats.latestFajr} accent="var(--p-imsak)" />
        <StatCard label="Longest day" value={stats.longest} accent="var(--p-dhuhr)" />
        <StatCard
          label="Ramaḍān days"
          value={stats.ramadanDays ? `${stats.ramadanDays} in view` : "none in view"}
          accent="var(--p-maghrib)"
        />
      </div>

      <Card className="print-area overflow-hidden">
        <div className="hidden border-b border-line px-4 py-3 print:block">
          <div className="text-[15pt] font-bold">
            Mīqāt · {settings.location.name}, {settings.location.country} — {label}
          </div>
          <div className="text-[9pt]">
            {cfg.methodLabel} · Fajr {cfg.fajrAngle}° ·{" "}
            {cfg.ishaInterval > 0 ? `Isha +${cfg.ishaInterval} min` : `Isha ${cfg.ishaAngle}°`} ·{" "}
            {cfg.madhab === "hanafi" ? "Hanafi Asr" : "Standard Asr"} · {settings.location.timezone}
          </div>
        </div>
        <div className="max-h-[68vh] overflow-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[var(--overlay)] text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="border-b border-line px-2 py-2 text-left font-semibold">Date</th>
                <th className="border-b border-line px-2 py-2 text-left font-semibold">Day</th>
                <th className="border-b border-line px-2 py-2 text-left font-semibold">Hijrī</th>
                {PRAYER_KEYS.map((k) => (
                  <th
                    key={k}
                    className="border-b border-line px-2 py-2 text-center font-semibold"
                    style={{ color: `var(${PRAYER_META[k].cssVar})` }}
                  >
                    {PRAYER_META[k].label.replace("Islamic ", "")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isToday =
                  r.civil.y === today.y && r.civil.m === today.m && r.civil.d === today.d;
                const h = hijriDate(
                  new Date(Date.UTC(r.civil.y, r.civil.m - 1, r.civil.d, 12)),
                  settings.hijriOffset,
                );
                const friday = weekdayOf(r.civil) === 5;
                return (
                  <tr
                    key={`${r.civil.y}-${r.civil.m}-${r.civil.d}`}
                    className={cx(
                      "transition-colors hover:bg-[rgb(var(--line)/0.06)]",
                      isToday && "bg-[rgb(var(--glow)/0.13)]",
                      settings.ramadanMode && h.isRamadan && !isToday && "bg-[color-mix(in_oklab,var(--emerald)_8%,transparent)]",
                    )}
                  >
                    <td className="border-b border-line px-2 py-1.5 font-medium">
                      <span className="flex items-center gap-1.5">
                        {r.gregorian}
                        {isToday && <Chip tone="brass">today</Chip>}
                      </span>
                    </td>
                    <td
                      className={cx(
                        "border-b border-line px-2 py-1.5",
                        friday ? "font-semibold text-brass" : "text-muted",
                      )}
                    >
                      {r.weekday}
                    </td>
                    <td className="border-b border-line px-2 py-1.5 text-muted">{r.hijri}</td>
                    {PRAYER_KEYS.map((k) => (
                      <td
                        key={k}
                        className={cx(
                          "tnum border-b border-line px-2 py-1.5 text-center font-mono",
                          settings.ramadanMode && h.isRamadan && (k === "imsak" || k === "maghrib") && "font-bold",
                        )}
                        style={
                          settings.ramadanMode && h.isRamadan && (k === "imsak" || k === "maghrib")
                            ? { color: `var(${PRAYER_META[k].cssVar})` }
                            : undefined
                        }
                      >
                        {formatTime(r.times[k], settings.location.timezone, settings.timeFormat)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="no-print px-1 text-[11.5px] leading-relaxed text-muted">
        {daysInMonth(year, month)} days generated on-device · Imsāk = Fajr −{settings.imsakMinutes}{" "}
        min · Islamic midnight = midpoint of Maghrib → Fajr · per-prayer tune applied ·{" "}
        {settings.location.timezone} with automatic DST handling.
      </p>
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      className="panel rounded-2xl px-3.5 py-3"
      style={{ background: `linear-gradient(150deg, color-mix(in oklab, ${accent} 12%, transparent), rgb(var(--surface) / var(--surface-a)) 65%)` }}
    >
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</div>
      <div className="tnum mt-0.5 text-[16px] font-semibold" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}