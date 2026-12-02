"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { approxDeclination, compassPoint, qiblaFor } from "@/lib/prayer";
import { playChime, vibrate } from "@/lib/audio";
import { Button, Card, Chip, Segmented, Slider, Toggle, cx } from "../ui";

import { solarPosition } from "@/lib/solar";

const rad = (d: number) => (d * Math.PI) / 180;

type SensorState = "unsupported" | "idle" | "requesting" | "active" | "denied";

export function QiblaCompass() {
  const { settings, now, pushToast, hydrated } = useApp();
  const loc = settings.location;
  const q = qiblaFor(loc);
  const autoDecl = approxDeclination(loc.latitude, loc.longitude);

  const [mode, setMode] = useState<"sensor" | "manual">("manual");
  const [sensor, setSensor] = useState<SensorState>("idle");
  const [manualHeading, setManualHeading] = useState(0);
  const [applyDecl, setApplyDecl] = useState(true);
  const [declOverride, setDeclOverride] = useState<number | null>(null);
  const [smoothing, setSmoothing] = useState(0.82);
  const [tolerance, setTolerance] = useState(5);
  const [showSun, setShowSun] = useState(true);
  const [trueNorth, setTrueNorth] = useState(true);
  const [feedback, setFeedback] = useState(true);
  const [detail, setDetail] = useState<"full" | "clean">("full");
  const [display, setDisplay] = useState({ heading: 0, aligned: false });

  const targetRef = useRef(0);
  const smoothRef = useRef(0);
  const roseRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef(0);
  const alignedRef = useRef(false);
  const declination = declOverride ?? autoDecl;

  const sun = solarPosition(now, loc.latitude, loc.longitude);

  /* -------- sensor plumbing -------- */
  const handleOrientation = useCallback(
    (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      let heading: number | null = null;
      if (typeof e.webkitCompassHeading === "number" && !Number.isNaN(e.webkitCompassHeading)) {
        // iOS already reports true north.
        heading = e.webkitCompassHeading + (applyDecl && !trueNorth ? declination : 0);
      } else if (e.absolute && typeof e.alpha === "number") {
        heading = 360 - e.alpha + (applyDecl ? declination : 0);
      } else if (typeof e.alpha === "number") {
        heading = 360 - e.alpha + (applyDecl ? declination : 0);
      }
      if (heading === null || Number.isNaN(heading)) return;
      targetRef.current = ((heading % 360) + 360) % 360;
      setSensor("active");
    },
    [applyDecl, declination, trueNorth],
  );

  const stopSensor = useCallback(() => {
    window.removeEventListener("deviceorientationabsolute", handleOrientation as EventListener);
    window.removeEventListener("deviceorientation", handleOrientation as EventListener);
  }, [handleOrientation]);

  const startSensor = useCallback(async () => {
    type Req = { requestPermission?: () => Promise<PermissionState | "granted" | "denied"> };
    const DOE = (window as unknown as { DeviceOrientationEvent?: Req }).DeviceOrientationEvent;
    if (!DOE) {
      setSensor("unsupported");
      pushToast({ message: "No orientation sensor — use manual mode.", tone: "warn" });
      return;
    }
    setSensor("requesting");
    try {
      if (typeof DOE.requestPermission === "function") {
        const res = await DOE.requestPermission();
        if (res !== "granted") {
          setSensor("denied");
          setMode("manual");
          pushToast({ message: "Compass permission denied — manual mode enabled.", tone: "warn" });
          return;
        }
      }
    } catch {
      setSensor("denied");
      setMode("manual");
      return;
    }
    window.addEventListener("deviceorientationabsolute", handleOrientation as EventListener, true);
    window.addEventListener("deviceorientation", handleOrientation as EventListener, true);
    window.setTimeout(() => {
      setSensor((s) => {
        if (s === "requesting") {
          pushToast({
            message: "No magnetometer data on this device — manual mode enabled.",
            tone: "warn",
          });
          setMode("manual");
          return "unsupported";
        }
        return s;
      });
    }, 2500);
  }, [handleOrientation, pushToast]);

  useEffect(() => {
    if (mode === "sensor") {
      void startSensor();
      return () => stopSensor();
    }
    stopSensor();
    setSensor("idle");
  }, [mode, startSensor, stopSensor]);

  useEffect(() => {
    if (mode === "manual") targetRef.current = manualHeading;
  }, [manualHeading, mode]);

  /* -------- single damped rAF loop -------- */
  useEffect(() => {
    let last = performance.now();
    let readout = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const target = targetRef.current;
      let diff = ((target - smoothRef.current + 540) % 360) - 180;
      const k = 1 - Math.pow(Math.max(0.0001, smoothing), dt * 60);
      smoothRef.current = ((smoothRef.current + diff * k) % 360 + 360) % 360;
      if (roseRef.current) {
        roseRef.current.setAttribute("transform", `rotate(${-smoothRef.current} 200 200)`);
      }
      readout += dt;
      if (readout > 0.1) {
        readout = 0;
        const rel = ((q.bearing - smoothRef.current + 540) % 360) - 180;
        const aligned = Math.abs(rel) <= tolerance;
        if (aligned && !alignedRef.current) {
          alignedRef.current = true;
          if (feedback) {
            playChime("lock");
            vibrate([40, 60, 40]);
          }
        } else if (!aligned && alignedRef.current) {
          alignedRef.current = false;
        }
        setDisplay({ heading: smoothRef.current, aligned });
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [q.bearing, smoothing, tolerance, feedback]);

  const relative = ((q.bearing - display.heading + 540) % 360) - 180;
  const sunRelative = ((sun.azimuth - display.heading + 540) % 360) - 180;
  const turn = relative >= 0 ? "right" : "left";

  const ticks = detail === "full" ? 72 : 24;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <Card className="relative overflow-hidden p-4 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background: display.aligned
              ? "radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--ok) 22%, transparent), transparent 62%)"
              : "radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--brass) 12%, transparent), transparent 62%)",
            transition: "background 600ms ease",
          }}
        />
        <div className="relative">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                Great-circle bearing to the Kaʿbah
              </div>
              <h1 className="font-display text-2xl">
                {q.bearing.toFixed(2)}°{" "}
                <span className="text-[15px] text-muted">{compassPoint(q.bearing)} of true north</span>
              </h1>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Chip tone={sensor === "active" ? "emerald" : "neutral"}>
                {mode === "manual"
                  ? "manual"
                  : sensor === "active"
                    ? "sensor live"
                    : sensor === "requesting"
                      ? "requesting…"
                      : sensor === "denied"
                        ? "denied"
                        : sensor === "unsupported"
                          ? "no sensor"
                          : "idle"}
              </Chip>
              <Chip tone={display.aligned ? "emerald" : "brass"}>
                {display.aligned ? "aligned" : `${Math.abs(relative).toFixed(0)}° ${turn}`}
              </Chip>
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[440px]">
            {/* fixed facing pointer */}
            <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2">
              <div
                className="h-0 w-0"
                style={{
                  borderLeft: "9px solid transparent",
                  borderRight: "9px solid transparent",
                  borderTop: `14px solid ${display.aligned ? "var(--ok)" : "var(--brass)"}`,
                  filter: "drop-shadow(0 2px 6px rgb(var(--scrim) / 0.5))",
                }}
              />
            </div>

            <svg viewBox="0 0 400 400" className="h-full w-full select-none">
              <defs>
                <radialGradient id="dialface" cx="50%" cy="42%" r="62%">
                  <stop offset="0%" stopColor="rgb(var(--surface) / 1)" />
                  <stop offset="100%" stopColor="rgb(var(--line) / 0.1)" />
                </radialGradient>
                <linearGradient id="needle" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--emerald)" />
                  <stop offset="100%" stopColor="var(--brass)" />
                </linearGradient>
                <filter id="nglow" x="-70%" y="-70%" width="240%" height="240%">
                  <feGaussianBlur stdDeviation="5" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle cx="200" cy="200" r="186" fill="url(#dialface)" stroke="rgb(var(--line) / 0.3)" />
              <circle
                cx="200"
                cy="200"
                r="170"
                fill="none"
                stroke={display.aligned ? "var(--ok)" : "rgb(var(--glow) / 0.4)"}
                strokeWidth={display.aligned ? 2.5 : 1.2}
                style={{ transition: "stroke 400ms ease" }}
              />

              <g ref={roseRef}>
                {Array.from({ length: ticks }).map((_, i) => {
                  const a = (i / ticks) * 360;
                  const major = a % 90 === 0;
                  const mid = a % 30 === 0;
                  const r1 = 170;
                  const r2 = major ? 148 : mid ? 156 : 162;
                  const p = rad(a - 90);
                  return (
                    <line
                      key={i}
                      x1={200 + Math.cos(p) * r1}
                      y1={200 + Math.sin(p) * r1}
                      x2={200 + Math.cos(p) * r2}
                      y2={200 + Math.sin(p) * r2}
                      stroke={major ? "var(--brass)" : "rgb(var(--line) / 0.55)"}
                      strokeWidth={major ? 2 : mid ? 1.3 : 0.8}
                      strokeLinecap="round"
                    />
                  );
                })}
                {detail === "full" &&
                  Array.from({ length: 12 }).map((_, i) => {
                    const a = i * 30;
                    const p = rad(a - 90);
                    return (
                      <text
                        key={i}
                        x={200 + Math.cos(p) * 134}
                        y={200 + Math.sin(p) * 134 + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--muted)"
                        className="tnum"
                      >
                        {a}
                      </text>
                    );
                  })}
                {[
                  ["N", 0],
                  ["E", 90],
                  ["S", 180],
                  ["W", 270],
                ].map(([lab, a]) => {
                  const p = rad((a as number) - 90);
                  return (
                    <text
                      key={lab as string}
                      x={200 + Math.cos(p) * 106}
                      y={200 + Math.sin(p) * 106 + 7}
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="700"
                      fill={lab === "N" ? "var(--rose)" : "var(--fg-soft)"}
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {lab as string}
                    </text>
                  );
                })}

                {/* sun + shadow */}
                {hydrated && showSun && sun.altitude > -2 && (
                  <g transform={`rotate(${sun.azimuth} 200 200)`}>
                    <line x1="200" y1="82" x2="200" y2="318" stroke="var(--p-dhuhr)" strokeWidth="1" strokeDasharray="3 6" opacity="0.55" />
                    <circle cx="200" cy="72" r="9" fill="var(--p-dhuhr)" filter="url(#nglow)" />
                    <text x="200" y="58" textAnchor="middle" fontSize="10.5" fill="var(--p-dhuhr)">
                      sun {sun.azimuth.toFixed(0)}°
                    </text>
                  </g>
                )}

                {/* qibla needle */}
                <g transform={`rotate(${q.bearing} 200 200)`}>
                  <line
                    x1="200"
                    y1="200"
                    x2="200"
                    y2="56"
                    stroke="url(#needle)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    filter={display.aligned ? "url(#nglow)" : undefined}
                  />
                  <polygon points="200,40 210,66 200,60 190,66" fill="var(--emerald)" />
                  <g transform="translate(200 30)">
                    <rect x="-13" y="-13" width="26" height="26" rx="2.5" fill="#0d1620" stroke="var(--brass)" strokeWidth="1.4" />
                    <rect x="-13" y="-5" width="26" height="6" fill="var(--brass)" opacity="0.9" />
                    <rect x="-13" y="-13" width="26" height="3" fill="var(--emerald)" opacity="0.7" />
                  </g>
                  <line x1="200" y1="200" x2="200" y2="300" stroke="rgb(var(--line) / 0.4)" strokeWidth="1.6" strokeDasharray="4 5" />
                </g>
              </g>

              <circle cx="200" cy="200" r="16" fill="rgb(var(--surface) / 1)" stroke="rgb(var(--line) / 0.4)" />
              <circle cx="200" cy="200" r="5" fill={display.aligned ? "var(--ok)" : "var(--brass)"} />
            </svg>

            <div
              className={cx(
                "pointer-events-none absolute inset-x-0 bottom-1 text-center text-[12.5px] transition-colors",
                display.aligned ? "text-ok" : "text-muted",
              )}
            >
              {display.aligned
                ? "Facing the Qibla — ayya alā ṣ-alāh"
                : `Turn ${Math.abs(relative).toFixed(0)}° ${turn}`}
            </div>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-4 sm:p-5">
          <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Compass controls
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1.5 text-[12.5px] font-medium text-fgsoft">Heading source</div>
              <Segmented
                full
                value={mode}
                onChange={(v) => setMode(v)}
                options={[
                  { value: "sensor", label: "Device sensor" },
                  { value: "manual", label: "Manual" },
                ]}
              />
            </div>

            {mode === "manual" && (
              <Slider
                label="Your heading (direction you face)"
                value={manualHeading}
                min={0}
                max={359}
                onChange={setManualHeading}
                format={(v) => `${v}° ${compassPoint(v)}`}
              />
            )}

            <Toggle
              checked={applyDecl}
              onChange={setApplyDecl}
              label="Correct magnetic declination"
              hint="Converts magnetic north to true north. iOS supplies true north already."
            />

            <Slider
              label="Declination override"
              value={declOverride ?? autoDecl}
              min={-30}
              max={30}
              step={0.1}
              onChange={(v) => setDeclOverride(v)}
              format={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}°`}
              accent="var(--cyan)"
              centerZero
            />

            <Slider
              label="Needle damping"
              value={smoothing}
              min={0}
              max={0.97}
              step={0.01}
              onChange={setSmoothing}
              format={(v) => (v < 0.1 ? "instant" : `${Math.round(v * 100)}%`)}
              accent="var(--violet)"
            />

            <Slider
              label="Alignment tolerance"
              value={tolerance}
              min={1}
              max={15}
              onChange={setTolerance}
              unit="°"
              accent="var(--emerald)"
            />

            <Toggle checked={showSun} onChange={setShowSun} label="Show sun & shadow line" hint="Fall back to the sun when the magnetometer drifts." />
            <Toggle checked={trueNorth} onChange={setTrueNorth} label="Rose reads true north" hint="Off: rose follows raw magnetic north." />
            <Toggle checked={feedback} onChange={setFeedback} label="Chime + haptic on alignment" hint="Respects the global sound switch." />

            <div>
              <div className="mb-1.5 text-[12.5px] font-medium text-fgsoft">Rose detail</div>
              <Segmented
                full
                size="sm"
                value={detail}
                onChange={(v) => setDetail(v)}
                options={[
                  { value: "full", label: "Full · 5° ticks" },
                  { value: "clean", label: "Clean · 15° ticks" },
                ]}
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                onClick={() => {
                  setDeclOverride(null);
                  setSmoothing(0.82);
                  setTolerance(5);
                  setManualHeading(0);
                  setApplyDecl(true);
                  setTrueNorth(true);
                  setDetail("full");
                  pushToast({ message: "Compass recalibrated to defaults", tone: "ok" });
                }}
              >
                ↺ Recalibrate
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const text = `Qibla ${q.bearing.toFixed(2)}° (${compassPoint(q.bearing)}) from ${loc.name} — ${Math.round(q.distanceKm)} km to Makkah`;
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(text);
                    pushToast({ message: "Bearing copied to clipboard", tone: "ok" });
                  } else {
                    pushToast({ message: text, tone: "info" });
                  }
                }}
              >
                ⧉ Copy bearing
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            Sun-shadow method
          </div>
          {!hydrated ? (
            <p className="text-[12.5px] text-muted">Reading the sky over your coordinates…</p>
          ) : sun.altitude <= 0 ? (
            <p className="text-[12.5px] leading-relaxed text-muted">
              The sun is {Math.abs(sun.altitude).toFixed(1)}° below the horizon right now, so no
              shadow is cast. The shadow line returns at sunrise.
            </p>
          ) : (
            <>
              <p className="text-[12.5px] leading-relaxed text-muted">
                The sun currently stands at{" "}
                <span className="tnum font-semibold text-fgsoft">{sun.azimuth.toFixed(1)}°</span>{" "}
                ({compassPoint(sun.azimuth)}), {sun.altitude.toFixed(1)}° above the horizon. A vertical
                stick casts its shadow toward{" "}
                <span className="tnum font-semibold text-fgsoft">
                  {((sun.azimuth + 180) % 360).toFixed(1)}°
                </span>
                .
              </p>
              <div className="mt-2 rounded-xl border border-[rgb(var(--glow)/0.35)] bg-[rgb(var(--glow)/0.08)] p-3 text-[12.5px]">
                Stand with the shadow behind you, then turn{" "}
                <span className="font-semibold text-brass">
                  {Math.abs(sunRelative).toFixed(0)}° {sunRelative >= 0 ? "right" : "left"}
                </span>{" "}
                to face the Kaʿbah.
              </div>
            </>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl border border-line px-3 py-2">
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted">Distance</div>
              <div className="tnum font-mono text-[15px] font-semibold">
                {Math.round(q.distanceKm).toLocaleString()} km
              </div>
            </div>
            <div className="rounded-xl border border-line px-3 py-2">
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted">Declination</div>
              <div className="tnum font-mono text-[15px] font-semibold">
                {declination > 0 ? "+" : ""}
                {declination.toFixed(1)}°
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Declination is a first-order dipole estimate for your coordinates. Dial the override to
            your local survey value for sub-degree accuracy.
          </p>
        </Card>
      </div>
    </div>
  );
}