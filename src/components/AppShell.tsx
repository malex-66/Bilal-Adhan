"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp, useNextPrayer } from "@/lib/store";
import { Backdrop } from "./Backdrop";
import { LocationChip, LocationPicker } from "./LocationPicker";
import { PWA } from "./PWA";
import { cx } from "./ui";
import { PRAYER_META } from "@/lib/types";
import { formatTime } from "@/lib/prayer";

const NAV = [
  { href: "/", label: "Today", arabic: "اليوم", icon: "◐" },
  { href: "/qibla", label: "Qibla", arabic: "القبلة", icon: "✦" },
  { href: "/timetable", label: "Month", arabic: "الشهر", icon: "▤" },
  { href: "/settings", label: "Tune", arabic: "الضبط", icon: "⚙" },
];

function Mark() {
  return (
    <svg viewBox="0 0 40 40" className="h-8 w-8 shrink-0" aria-hidden>
      <defs>
        <linearGradient id="mkg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brass-soft)" />
          <stop offset="55%" stopColor="var(--brass)" />
          <stop offset="100%" stopColor="var(--cyan)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#mkg)" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M20 2.5 25 9l8-1.5L31.5 15 38 20l-6.5 5 1.5 7.5L25 31l-5 6.5L15 31l-8 1.5L8.5 25 2 20l6.5-5L7 7.5 15 9Z" />
        <circle cx="20" cy="20" r="7.5" />
        <path d="M23.4 14.6a7.5 7.5 0 1 0 0 10.8 6 6 0 0 1 0-10.8Z" fill="url(#mkg)" stroke="none" />
      </g>
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    settings,
    update,
    resolvedTheme,
    toasts,
    dismissToast,
    online,
    sync,
    adhanPlaying,
    stopAdhanNow,
    nextAlert,
    hydrated,
  } = useApp();
  const info = useNextPrayer();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Until the client has mounted, keep the backdrop on a stable palette so the
  // server HTML and first client render agree.
  const period = hydrated ? info.previous.key : "isha";

  const cycleTheme = () => {
    const order = ["auto", "light", "dark"] as const;
    const i = order.indexOf(settings.theme);
    update({ theme: order[(i + 1) % order.length] });
  };

  return (
    <>
      <Backdrop period={period} theme={resolvedTheme} />

      <header
        className={cx(
          "no-print fixed inset-x-0 top-0 z-50 transition-all duration-300",
          scrolled
            ? "border-b border-line bg-[rgb(var(--surface)/0.86)] backdrop-blur-xl shadow-[0_14px_36px_-30px_rgb(var(--scrim)/0.9)]"
            : "border-b border-transparent",
        )}
      >
        <div className="mx-auto flex h-[60px] max-w-[1240px] items-center gap-3 px-3 sm:px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <Mark />
            <span className="hidden sm:block">
              <span className="block font-display text-[17px] leading-none tracking-wide">Bilal Adhan</span>
              <span className="block text-[9.5px] uppercase tracking-[0.26em] text-muted">
                prayer · qibla
              </span>
            </span>
          </Link>

          <nav className="ml-1 flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-[rgb(var(--line)/0.05)] p-1 sm:ml-4">
            {NAV.map((n) => {
              const active = pathname === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 sm:px-3",
                    active
                      ? "bg-[linear-gradient(150deg,rgb(var(--glow)/0.26),rgb(var(--glow)/0.08))] text-fg ring-1 ring-[rgb(var(--glow)/0.4)]"
                      : "text-muted hover:bg-[rgb(var(--line)/0.08)] hover:text-fg",
                  )}
                >
                  <span aria-hidden className="text-[11px] opacity-80">
                    {n.icon}
                  </span>
                  {n.label}
                  {active && (
                    <span className="absolute -bottom-[7px] left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-full bg-[var(--brass)]" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              onClick={() => setPickerOpen(true)}
              className="hidden max-w-[220px] items-center rounded-xl border border-line bg-[rgb(var(--line)/0.05)] px-2 py-1 transition-colors hover:border-[rgb(var(--glow)/0.5)] md:flex"
              title="Change location"
            >
              <LocationChip />
            </button>
            <button
              onClick={() => update({ sound: !settings.sound })}
              title={settings.sound ? "Sound on — click to mute everything" : "Muted"}
              aria-pressed={settings.sound}
              className={cx(
                "grid h-9 w-9 place-items-center rounded-xl border transition-all",
                settings.sound
                  ? "border-[rgb(var(--glow)/0.45)] bg-[rgb(var(--glow)/0.12)] text-brass"
                  : "border-line text-muted hover:text-fg",
              )}
            >
              {settings.sound ? (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M4 8v4h3l4 3V5L7 8H4Z" strokeLinejoin="round" />
                  <path d="M14 7.5a3.6 3.6 0 0 1 0 5M16.2 5.4a6.6 6.6 0 0 1 0 9.2" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M4 8v4h3l4 3V5L7 8H4Z" strokeLinejoin="round" />
                  <path d="m14 8 4 4m0-4-4 4" strokeLinecap="round" />
                </svg>
              )}
            </button>
            <button
              onClick={cycleTheme}
              title={`Theme: ${settings.theme}`}
              className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition-colors hover:border-[rgb(var(--glow)/0.5)] hover:text-fg"
            >
              {settings.theme === "auto" ? (
                <span className="text-[11px] font-bold">A</span>
              ) : resolvedTheme === "dark" ? (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M16 12.4A6.8 6.8 0 0 1 7.6 4 6.9 6.9 0 1 0 16 12.4Z" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <circle cx="10" cy="10" r="3.6" />
                  <path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {adhanPlaying && (
          <div className="border-t border-[rgb(var(--glow)/0.35)] bg-[linear-gradient(90deg,rgb(var(--glow)/0.2),transparent)]">
            <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-1.5 text-[12.5px]">
              <span className="pulse-ring inline-block h-2 w-2 rounded-full bg-[var(--brass)]" />
              <span className="font-medium text-brass">Adhan playing</span>
              <span className="hidden text-muted sm:inline">Ḥayya ʿalā ṣ-alāh</span>
              <button
                onClick={stopAdhanNow}
                className="ml-auto rounded-lg border border-[rgb(var(--glow)/0.45)] px-2 py-0.5 text-[11.5px] text-brass hover:bg-[rgb(var(--glow)/0.15)]"
              >
                Stop
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1240px] px-3 pb-24 pt-[76px] sm:px-5">{children}</main>

      <footer className="no-print mx-auto max-w-[1240px] px-4 pb-8 text-[11.5px] text-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-4">
          <span>
            Computed offline with the <span className="text-fgsoft">adhan</span> astronomical library
            {online ? " · cross-checked against api.aladhan.com" : " · offline"}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={cx(
                "inline-block h-1.5 w-1.5 rounded-full",
                !online ? "bg-[var(--warn)]" : sync === "saved" ? "bg-[var(--ok)]" : sync === "saving" ? "bg-[var(--info)]" : "bg-[var(--muted)]",
              )}
            />
            {!online ? "Offline — local only" : sync === "saving" ? "Syncing…" : sync === "saved" ? "Synced to profile" : "Local profile"}
          </span>
          {nextAlert && (
            <span className="ml-auto">
              Next alert · {PRAYER_META[nextAlert.key].label}{" "}
              {nextAlert.kind === "pre" ? "reminder" : "adhan"} at{" "}
              <span className="tnum text-fgsoft">
                {formatTime(nextAlert.at, settings.location.timezone, settings.timeFormat)}
              </span>
            </span>
          )}
        </div>
      </footer>

      <div className="no-print pointer-events-none fixed bottom-4 left-1/2 z-[80] flex w-[min(94vw,460px)] -translate-x-1/2 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "enter pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] backdrop-blur-xl",
              t.tone === "ok" && "border-[color-mix(in_oklab,var(--ok)_45%,transparent)] bg-[color-mix(in_oklab,var(--ok)_14%,rgb(var(--surface)/0.9))]",
              t.tone === "warn" && "border-[color-mix(in_oklab,var(--warn)_45%,transparent)] bg-[color-mix(in_oklab,var(--warn)_14%,rgb(var(--surface)/0.9))]",
              t.tone === "danger" && "border-[color-mix(in_oklab,var(--danger)_45%,transparent)] bg-[color-mix(in_oklab,var(--danger)_14%,rgb(var(--surface)/0.9))]",
              t.tone === "info" && "border-line bg-[rgb(var(--surface)/0.92)]",
            )}
          >
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.undo && (
              <button
                onClick={() => {
                  t.undo?.();
                  dismissToast(t.id);
                }}
                className="shrink-0 rounded-lg border border-line px-2 py-0.5 font-semibold text-brass hover:bg-[rgb(var(--glow)/0.14)]"
              >
                Undo
              </button>
            )}
            <button
              onClick={() => dismissToast(t.id)}
              className="shrink-0 text-muted hover:text-fg"
              aria-label="dismiss"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />
      <PWA />
    </>
  );
}