"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/store";
import { addCivilDays, civilDateInTz, computeDay, formatTime } from "@/lib/prayer";
import { DayArc, PrayerList, TodayHero } from "@/components/home/TodayHero";
import { AlertSummary, MethodCard, QiblaMini, VerifyCard } from "@/components/home/InfoCards";
import { Button, Card, Chip } from "@/components/ui";
import { LocationPicker } from "@/components/LocationPicker";
import { PRAYER_META } from "@/lib/types";

export default function HomePage() {
  const { settings, now, hydrated } = useApp();
  const [picker, setPicker] = useState(false);

  const civil = useMemo(
    () => civilDateInTz(settings.location.timezone, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.location.timezone, Math.floor(now.getTime() / 60000)],
  );

  const times = useMemo(() => computeDay(settings, civil), [settings, civil]);
  const tomorrow = useMemo(
    () => computeDay(settings, addCivilDays(civil, 1)),
    [settings, civil],
  );
  const yesterday = useMemo(
    () => computeDay(settings, addCivilDays(civil, -1)),
    [settings, civil],
  );

  if (!hydrated) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[rgb(var(--glow)/0.25)] border-t-[var(--brass)]" />
          <p className="mt-3 text-[12.5px] text-muted">Reading your saved profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {settings.location.source === "default" && (
        <Card className="enter flex flex-col items-start gap-3 border-[rgb(var(--glow)/0.4)] p-4 sm:flex-row sm:items-center">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[rgb(var(--glow)/0.14)] text-[15px]">
            ⌖
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">
              Showing Makkah al-Mukarramah — set your own position
            </div>
            <div className="text-[12px] text-muted">
              GPS, offline search across 200+ cities, or raw coordinates. Nothing leaves your device.
            </div>
          </div>
          <Button variant="primary" onClick={() => setPicker(true)}>
            Set location
          </Button>
        </Card>
      )}

      <div className="enter" style={{ animationDelay: "40ms" }}>
        <TodayHero times={times} tomorrow={tomorrow} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="enter space-y-4" style={{ animationDelay: "110ms" }}>
          <PrayerList times={times} civil={civil} />
          <DayArc times={times} tomorrow={tomorrow} />
        </div>

        <div className="enter space-y-4" style={{ animationDelay: "180ms" }}>
          <MethodCard />
          <QiblaMini />
          <AlertSummary />
          <VerifyCard times={times} civil={civil} />

          <Card className="p-4 sm:p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Yesterday · today · tomorrow
            </div>
            <h2 className="mb-3 font-display text-lg">The drift, minute by minute</h2>
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="bg-[rgb(var(--line)/0.07)] text-[10px] uppercase tracking-[0.14em] text-muted">
                    <th className="px-2.5 py-1.5 text-left font-semibold">Prayer</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Yest.</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Today</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Tmrw</th>
                  </tr>
                </thead>
                <tbody>
                  {(["fajr", "dhuhr", "asr", "maghrib", "isha"] as const).map((k) => (
                    <tr key={k} className="border-t border-line">
                      <td className="px-2.5 py-1.5" style={{ color: `var(${PRAYER_META[k].cssVar})` }}>
                        {PRAYER_META[k].label}
                      </td>
                      <td className="tnum px-2.5 py-1.5 text-right font-mono text-muted">
                        {formatTime(yesterday[k], settings.location.timezone, settings.timeFormat)}
                      </td>
                      <td className="tnum px-2.5 py-1.5 text-right font-mono font-semibold">
                        {formatTime(times[k], settings.location.timezone, settings.timeFormat)}
                      </td>
                      <td className="tnum px-2.5 py-1.5 text-right font-mono text-muted">
                        {formatTime(tomorrow[k], settings.location.timezone, settings.timeFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Chip tone="cyan">DST-safe · IANA {settings.location.timezone}</Chip>
              <Link
                href="/timetable"
                className="rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-muted transition-colors hover:border-[rgb(var(--glow)/0.5)] hover:text-brass"
              >
                Full month →
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <LocationPicker open={picker} onClose={() => setPicker(false)} />
    </div>
  );
}