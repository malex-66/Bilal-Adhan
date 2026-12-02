"use client";

import { memo, useMemo } from "react";

/**
 * Layered, time-of-day-aware backdrop: an aurora field whose hues follow the
 * current prayer window, an eight-point khātam tessellation, drifting stars
 * after ʿIshāʾ and a fine grain plate.
 */
export const Backdrop = memo(function Backdrop({
  period,
  theme,
}: {
  period: string;
  theme: "light" | "dark";
}) {
  const palette = useMemo(() => {
    switch (period) {
      case "imsak":
      case "fajr":
        return { a: "var(--p-fajr)", b: "var(--p-imsak)", c: "var(--brass)", label: "dawn" };
      case "sunrise":
        return { a: "var(--p-sunrise)", b: "var(--p-dhuhr)", c: "var(--p-fajr)", label: "sunrise" };
      case "dhuhr":
        return { a: "var(--p-dhuhr)", b: "var(--cyan)", c: "var(--brass)", label: "midday" };
      case "asr":
        return { a: "var(--p-asr)", b: "var(--p-dhuhr)", c: "var(--amber)", label: "afternoon" };
      case "maghrib":
        return { a: "var(--p-maghrib)", b: "var(--p-asr)", c: "var(--violet)", label: "sunset" };
      case "isha":
      case "midnight":
      default:
        return { a: "var(--p-isha)", b: "var(--p-midnight)", c: "var(--p-imsak)", label: "night" };
    }
  }, [period]);

  const night = period === "isha" || period === "midnight" || period === "imsak";

  const stars = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        x: ((i * 37.13) % 100).toFixed(2),
        y: ((i * 61.7) % 72).toFixed(2),
        s: (0.6 + ((i * 17) % 10) / 9).toFixed(2),
        d: ((i * 7) % 40) / 10,
      })),
    [],
  );

  return (
    <div aria-hidden className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === "dark"
              ? `radial-gradient(120% 80% at 50% -10%, var(--bg-3), var(--bg) 62%)`
              : `radial-gradient(120% 80% at 50% -10%, var(--bg-3), var(--bg) 60%)`,
        }}
      />
      <div
        className="drifting absolute -left-[18%] -top-[24%] h-[70vh] w-[70vw] rounded-full blur-[90px]"
        style={{
          background: `radial-gradient(circle, color-mix(in oklab, ${palette.a} 42%, transparent), transparent 68%)`,
          opacity: theme === "dark" ? 0.5 : 0.32,
        }}
      />
      <div
        className="drifting absolute -right-[16%] top-[8%] h-[62vh] w-[62vw] rounded-full blur-[100px]"
        style={{
          background: `radial-gradient(circle, color-mix(in oklab, ${palette.b} 38%, transparent), transparent 70%)`,
          opacity: theme === "dark" ? 0.42 : 0.26,
          animationDelay: "-9s",
        }}
      />
      <div
        className="drifting absolute bottom-[-22%] left-[24%] h-[58vh] w-[64vw] rounded-full blur-[110px]"
        style={{
          background: `radial-gradient(circle, color-mix(in oklab, ${palette.c} 34%, transparent), transparent 70%)`,
          opacity: theme === "dark" ? 0.36 : 0.24,
          animationDelay: "-17s",
        }}
      />

      {night && theme === "dark" && (
        <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          {stars.map((s, i) => (
            <circle
              key={i}
              className="twinkle"
              cx={`${s.x}%`}
              cy={`${s.y}%`}
              r={Number(s.s)}
              fill="#dceaff"
              style={{ animationDelay: `${s.d}s` }}
            />
          ))}
        </svg>
      )}

      {/* Eight-point khātam tessellation */}
      <svg className="absolute inset-0 h-full w-full" style={{ opacity: "var(--pattern)" }}>
        <defs>
          <pattern id="khatam" width="96" height="96" patternUnits="userSpaceOnUse">
            <g
              fill="none"
              stroke={theme === "dark" ? "#cfe4ff" : "#123049"}
              strokeWidth="0.9"
              strokeLinejoin="round"
            >
              <path d="M48 6 60 24 78 18 72 36 90 48 72 60 78 78 60 72 48 90 36 72 18 78 24 60 6 48 24 36 18 18 36 24Z" />
              <rect x="30" y="30" width="36" height="36" transform="rotate(45 48 48)" />
              <rect x="34" y="34" width="28" height="28" />
              <circle cx="48" cy="48" r="6" />
              <path d="M0 0 12 12M96 0 84 12M0 96 12 84M96 96 84 84" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#khatam)" />
      </svg>

      {/* Horizon glow band */}
      <div
        className="absolute inset-x-0 bottom-0 h-[38vh]"
        style={{
          background: `linear-gradient(to top, color-mix(in oklab, ${palette.a} 16%, transparent), transparent)`,
        }}
      />

      {/* Grain */}
      <div
        className="absolute inset-0 mix-blend-overlay"
        style={{
          opacity: "var(--grain)",
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
});