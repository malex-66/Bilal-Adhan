"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store";
import { HIGH_LAT_RULES, METHOD_REGISTRY, detectRegion, getMethod } from "@/lib/methods";
import {
  addCivilDays,
  civilDateInTz,
  computeDay,
  elevationCorrectionMinutes,
  formatTime,
  resolveConfig,
} from "@/lib/prayer";
import { PRAYER_KEYS, PRAYER_META, type AlertMode, type PrayerKey } from "@/lib/types";
import { download } from "@/lib/export";
import { LocationPicker } from "@/components/LocationPicker";
import {
  Button,
  Card,
  Chip,
  NumberField,
  SectionTitle,
  Segmented,
  Select,
  Slider,
  Toggle,
  cx,
} from "@/components/ui";
import { playAdhan, playChime, vibrate } from "@/lib/audio";

function LivePreview() {
  const { settings, now } = useApp();
  const civil = civilDateInTz(settings.location.timezone, now);
  const times = useMemo(() => computeDay(settings, civil), [settings, civil]);
  const cfg = resolveConfig(settings);
  return (
    <Card className="sticky top-[76px] p-4">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
        Live preview
      </div>
      <p className="mb-3 text-[11.5px] leading-relaxed text-muted">
        Every control on this page recomputes instantly — nothing is saved behind a dialog.
      </p>
      <ul className="space-y-1">
        {PRAYER_KEYS.map((k) => (
          <li key={k} className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-[rgb(var(--line)/0.05)]">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: `var(${PRAYER_META[k].cssVar})` }} />
              <span className="text-[12.5px]">{PRAYER_META[k].label}</span>
            </span>
            <span className="tnum font-mono text-[13.5px] font-semibold">
              {formatTime(times[k], settings.location.timezone, settings.timeFormat)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip tone="brass">{getMethod(cfg.methodKey).label.split(" —")[0]}</Chip>
        <Chip tone="violet">{cfg.madhab === "hanafi" ? "Hanafi" : "Standard"}</Chip>
        {cfg.highLatActive && <Chip tone="cyan">high-lat</Chip>}
      </div>
    </Card>
  );
}

export function SettingsPanel() {
  const {
    settings,
    update,
    updateOffset,
    reset,
    notifPermission,
    requestNotifPermission,
    pushToast,
    saveCurrentLocation,
    saved,
    removeSaved,
    setLocation,
    adhanPlaying,
    stopAdhanNow,
  } = useApp();
  const [picker, setPicker] = useState(false);
  const cfg = resolveConfig(settings);
  const verdict = detectRegion(
    settings.location.countryCode,
    settings.location.latitude,
    settings.location.longitude,
  );
  const isCustom = cfg.methodKey === "Custom";
  const elev = elevationCorrectionMinutes(settings.location.elevation);

  const setAlert = (k: PrayerKey, patch: Partial<(typeof settings.alerts)[PrayerKey]>) =>
    update({ alerts: { ...settings.alerts, [k]: { ...settings.alerts[k], ...patch } } });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        {/* ---------------- location ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Position"
            title="Where on earth are you?"
            hint="Latitude, longitude, elevation and IANA timezone drive every calculation. DST transitions are applied automatically from the zone database."
            right={
              <Button variant="primary" onClick={() => setPicker(true)}>
                Change
              </Button>
            }
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <NumberField
              label="Latitude"
              value={settings.location.latitude}
              onChange={(v) => setLocation({ ...settings.location, latitude: v, source: "manual" }, "Latitude updated")}
              min={-90}
              max={90}
            />
            <NumberField
              label="Longitude"
              value={settings.location.longitude}
              onChange={(v) => setLocation({ ...settings.location, longitude: v, source: "manual" }, "Longitude updated")}
              min={-180}
              max={180}
            />
            <NumberField
              label="Elevation"
              value={settings.location.elevation}
              onChange={(v) => update({ location: { ...settings.location, elevation: v } })}
              step={1}
              suffix="m"
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-[rgb(var(--line)/0.04)] px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-[0.16em] text-muted">Place</div>
              <div className="text-[14px] font-semibold">
                {settings.location.name}
                <span className="ml-2 text-[12px] font-normal text-muted">
                  {settings.location.admin}
                </span>
              </div>
              <div className="text-[11.5px] text-muted">
                {settings.location.country} · {settings.location.timezone} · source:{" "}
                {settings.location.source}
              </div>
            </div>
            <div className="space-y-2">
              <Toggle
                checked={settings.useElevation}
                onChange={(v) => update({ useElevation: v })}
                label="Apply elevation to the horizon"
                hint={`Dip of ${elev} min at ${Math.round(settings.location.elevation)} m — sunrise earlier, Maghrib later.`}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={saveCurrentLocation}>
                  ★ Save place
                </Button>
                <Button size="sm" onClick={() => setPicker(true)}>
                  ⌖ Search / GPS
                </Button>
              </div>
            </div>
          </div>
          {saved.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {saved.map((s) => (
                <span
                  key={String(s.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line py-1 pl-3 pr-1.5 text-[12px]"
                >
                  <button className="hover:text-brass" onClick={() => setLocation(s)}>
                    {s.name}
                  </button>
                  <button
                    className="grid h-5 w-5 place-items-center rounded-full text-muted hover:text-danger"
                    onClick={() => removeSaved(s.id)}
                    aria-label={`remove ${s.name}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </Card>

        {/* ---------------- method ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Convention"
            title="Calculation method"
            hint="Detected from your country and coordinates. Override it any time — your mosque’s convention wins."
          />
          <Toggle
            checked={settings.autoMethod}
            onChange={(v) => update({ autoMethod: v, method: v ? settings.method : cfg.methodKey })}
            label="Automatic regional detection"
            hint={verdict.reason}
          />
          <div className="mt-3">
            <Select
              label="Method"
              value={cfg.methodKey}
              onChange={(v) => update({ method: v, autoMethod: false })}
              options={METHOD_REGISTRY.map((m) => ({
                value: m.key,
                label: `${m.label} — ${m.region}`,
              }))}
              hint={getMethod(cfg.methodKey).blurb}
            />
          </div>

          {isCustom ? (
            <div className="mt-4 grid gap-4 rounded-xl border border-[rgb(var(--glow)/0.35)] bg-[rgb(var(--glow)/0.06)] p-3 sm:grid-cols-2">
              <Slider
                label="Fajr twilight angle"
                value={settings.customFajrAngle}
                min={10}
                max={22}
                step={0.1}
                onChange={(v) => update({ customFajrAngle: v })}
                format={(v) => `${v.toFixed(1)}°`}
              />
              <Slider
                label="Isha twilight angle"
                value={settings.customIshaAngle}
                min={10}
                max={22}
                step={0.1}
                onChange={(v) => update({ customIshaAngle: v })}
                format={(v) => `${v.toFixed(1)}°`}
                accent="var(--violet)"
              />
              <Slider
                label="…or fix Isha after Maghrib"
                value={settings.customIshaInterval}
                min={0}
                max={150}
                step={5}
                onChange={(v) => update({ customIshaInterval: v })}
                format={(v) => (v === 0 ? "use angle" : `+${v} min`)}
                accent="var(--cyan)"
              />
              <div className="flex items-end text-[11.5px] leading-relaxed text-muted">
                Setting an interval overrides the ʿIshāʾ angle — the Gulf and Umm al-Qurā practice of
                a fixed 90 minutes after Maghrib.
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Chip tone="brass">Fajr {cfg.fajrAngle}°</Chip>
              <Chip tone="brass">
                Isha {cfg.ishaInterval > 0 ? `+${cfg.ishaInterval} min` : `${cfg.ishaAngle}°`}
              </Chip>
              <Chip>AlAdhan id {getMethod(cfg.methodKey).aladhanId}</Chip>
              <button
                className="rounded-full border border-line px-2 py-0.5 text-[10.5px] uppercase tracking-[0.1em] text-muted hover:text-brass"
                onClick={() => update({ method: "Custom", autoMethod: false, customFajrAngle: cfg.fajrAngle, customIshaAngle: cfg.ishaAngle || 18 })}
              >
                Fork to custom
              </button>
            </div>
          )}
        </Card>

        {/* ---------------- madhab + high lat ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Jurisprudence & latitude"
            title="Asr shadow factor and high-latitude rule"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Toggle
                checked={settings.autoMadhab}
                onChange={(v) => update({ autoMadhab: v, madhab: v ? settings.madhab : cfg.madhab })}
                label="Auto-select madhab by region"
                hint={`Detected: ${verdict.madhab === "hanafi" ? "Hanafi (shadow ×2)" : "Shafiʿi / Maliki / Hanbali (shadow ×1)"}`}
              />
              <div className="mt-2">
                <Segmented
                  full
                  value={settings.autoMadhab ? verdict.madhab : settings.madhab}
                  onChange={(v) => update({ madhab: v, autoMadhab: false })}
                  options={[
                    { value: "shafi", label: "Standard ×1" },
                    { value: "hanafi", label: "Hanafi ×2" },
                  ]}
                />
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                ʿAṣr begins when an object’s shadow equals its length plus the noon shadow
                (Standard), or twice its length (Hanafi).
              </p>
            </div>

            <div>
              <Select
                label="High-latitude adjustment"
                value={settings.highLat}
                onChange={(v) => update({ highLat: v as typeof settings.highLat })}
                options={HIGH_LAT_RULES.map((h) => ({ value: h.key, label: h.label }))}
                hint={HIGH_LAT_RULES.find((h) => h.key === settings.highLat)?.blurb}
              />
              <div className="mt-3">
                <Select
                  label="Inside the polar circle"
                  value={settings.polarCircle}
                  onChange={(v) => update({ polarCircle: v as typeof settings.polarCircle })}
                  options={[
                    { value: "AqrabBalad", label: "Nearest latitude (aqrab al-balad)" },
                    { value: "AqrabYaum", label: "Nearest day (aqrab al-yawm)" },
                    { value: "Unresolved", label: "Leave unresolved" },
                  ]}
                  hint="Above 66.5° the sun may not rise or set at all — this decides what the timetable falls back to."
                />
              </div>
              <div
                className={cx(
                  "mt-2 rounded-xl border px-3 py-2 text-[11.5px] leading-relaxed",
                  cfg.highLatActive
                    ? "border-[color-mix(in_oklab,var(--info)_45%,transparent)] bg-[color-mix(in_oklab,var(--info)_9%,transparent)]"
                    : "border-line text-muted",
                )}
              >
                {cfg.highLatActive ? (
                  <>
                    <span className="font-semibold text-info">Active. </span>
                    {Math.abs(settings.location.latitude).toFixed(2)}° is above the 48° threshold —
                    persistent summer twilight is being resolved.
                  </>
                ) : (
                  <>Standing by — {Math.abs(settings.location.latitude).toFixed(2)}° is below 48°, so twilight always resolves naturally.</>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* ---------------- precision ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle eyebrow="Precision" title="Rounding, Imsāk, calendar and display" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[12.5px] font-medium text-fgsoft">Rounding</div>
                <Segmented
                  full
                  size="sm"
                  value={settings.rounding}
                  onChange={(v) => update({ rounding: v })}
                  options={[
                    { value: "nearest", label: "Nearest" },
                    { value: "up", label: "Round up" },
                    { value: "none", label: "Exact" },
                  ]}
                />
              </div>
              <div>
                <div className="mb-1.5 text-[12.5px] font-medium text-fgsoft">Clock</div>
                <Segmented
                  full
                  size="sm"
                  value={settings.timeFormat}
                  onChange={(v) => update({ timeFormat: v })}
                  options={[
                    { value: "24h", label: "24-hour" },
                    { value: "12h", label: "12-hour" },
                  ]}
                />
              </div>
              <div>
                <div className="mb-1.5 text-[12.5px] font-medium text-fgsoft">Theme</div>
                <Segmented
                  full
                  size="sm"
                  value={settings.theme}
                  onChange={(v) => update({ theme: v })}
                  options={[
                    { value: "auto", label: "Auto" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ]}
                />
              </div>
            </div>
            <div className="space-y-3">
              <Slider
                label="Imsāk before Fajr"
                value={settings.imsakMinutes}
                min={0}
                max={30}
                onChange={(v) => update({ imsakMinutes: v })}
                unit=" min"
                accent="var(--p-imsak)"
              />
              <Slider
                label="Hijrī moon-sighting adjustment"
                value={settings.hijriOffset}
                min={-2}
                max={2}
                onChange={(v) => update({ hijriOffset: v })}
                format={(v) => `${v > 0 ? "+" : ""}${v} day${Math.abs(v) === 1 ? "" : "s"}`}
                accent="var(--emerald)"
                centerZero
              />
              <Toggle
                checked={settings.sound}
                onChange={(v) => update({ sound: v })}
                label="Sound enabled"
                hint="Master mute for the adhān, chimes and alignment tones."
              />
            </div>
          </div>
        </Card>

        {/* ---------------- per-prayer tune ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Tune"
            title="Per-prayer minute offsets"
            hint="Match your mosque’s printed timetable exactly. Offsets are added after the astronomical calculation and flow into every view and export."
            right={
              <Button
                size="sm"
                onClick={() => {
                  const zeroes = Object.fromEntries(PRAYER_KEYS.map((k) => [k, 0])) as Record<PrayerKey, number>;
                  const prev = settings.offsets;
                  update({ offsets: zeroes });
                  pushToast({
                    message: "All offsets cleared",
                    tone: "warn",
                    undo: () => update({ offsets: prev }),
                  });
                }}
              >
                ↺ Reset all
              </Button>
            }
          />
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {PRAYER_KEYS.map((k) => (
              <Slider
                key={k}
                label={PRAYER_META[k].label}
                value={settings.offsets[k]}
                min={-30}
                max={30}
                onChange={(v) => updateOffset(k, v)}
                accent={`var(${PRAYER_META[k].cssVar})`}
                format={(v) => `${v > 0 ? "+" : ""}${v} min`}
                centerZero
              />
            ))}
          </div>
        </Card>

        {/* ---------------- alerts ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Adhān"
            title="Notifications & alerts"
            hint="Silent banner, vibration, a short synthesised tone, or the full synthesised call — plus a reminder any number of minutes before."
            right={
              <Button
                size="sm"
                variant={settings.notificationsEnabled ? "ghost" : "primary"}
                onClick={() => {
                  const v = !settings.notificationsEnabled;
                  update({ notificationsEnabled: v });
                  if (v && notifPermission === "default") void requestNotifPermission();
                }}
              >
                {settings.notificationsEnabled ? "Pause all" : "Arm all"}
              </Button>
            }
          />

          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-[rgb(var(--line)/0.04)] px-3 py-2 text-[12px]">
            <span className="text-muted">System notifications:</span>
            <Chip
              tone={
                notifPermission === "granted" ? "emerald" : notifPermission === "denied" ? "danger" : "neutral"
              }
            >
              {notifPermission}
            </Chip>
            {notifPermission !== "granted" && notifPermission !== "unsupported" && (
              <Button size="sm" onClick={() => void requestNotifPermission()}>
                Grant permission
              </Button>
            )}
            <span className="ml-auto flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  if (adhanPlaying) stopAdhanNow();
                  else {
                    playAdhan();
                    pushToast({ message: "Previewing the synthesised call", tone: "info" });
                  }
                }}
              >
                {adhanPlaying ? "■ Stop" : "▶ Preview adhan"}
              </Button>
              <Button size="sm" onClick={() => playChime("bright")}>
                ♪ Tone
              </Button>
              <Button size="sm" onClick={() => vibrate([200, 100, 200])}>
                ⌁ Vibrate
              </Button>
            </span>
          </div>

          <div className="space-y-1.5">
            {PRAYER_KEYS.map((k) => {
              const a = settings.alerts[k];
              return (
                <div
                  key={k}
                  className={cx(
                    "grid items-center gap-2 rounded-xl border px-3 py-2 transition-colors sm:grid-cols-[130px_1fr_130px]",
                    a.enabled ? "border-line bg-[rgb(var(--line)/0.045)]" : "border-line/60",
                  )}
                >
                  <button
                    onClick={() => setAlert(k, { enabled: !a.enabled })}
                    className="flex items-center gap-2 text-left"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full transition-all"
                      style={{
                        background: a.enabled ? `var(${PRAYER_META[k].cssVar})` : "rgb(var(--line) / 0.35)",
                        boxShadow: a.enabled ? `0 0 10px var(${PRAYER_META[k].cssVar})` : "none",
                      }}
                    />
                    <span className={cx("text-[13px] font-medium", !a.enabled && "text-muted")}>
                      {PRAYER_META[k].label}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["silent", "vibrate", "tone", "adhan"] as AlertMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setAlert(k, { mode: m, enabled: true })}
                        className={cx(
                          "rounded-lg border px-2 py-0.5 text-[11px] capitalize transition-colors",
                          a.mode === m
                            ? "border-[rgb(var(--glow)/0.5)] bg-[rgb(var(--glow)/0.14)] text-brass"
                            : "border-line text-muted hover:text-fg",
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={a.pre}
                      onChange={(e) => setAlert(k, { pre: Number(e.target.value) })}
                      style={{ "--fill": `${(a.pre / 60) * 100}%` } as React.CSSProperties}
                    />
                    <span className="tnum w-[46px] shrink-0 text-right text-[11.5px] text-muted">
                      {a.pre === 0 ? "off" : `−${a.pre}m`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* ---------------- data ---------------- */}
        <Card className="p-4 sm:p-5">
          <SectionTitle
            eyebrow="Profile"
            title="Your data"
            hint="Settings live in this device’s storage and mirror to the server profile when you are online. Nothing is shared."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                download("miqat-settings.json", JSON.stringify(settings, null, 2), "application/json");
                pushToast({ message: "Settings exported", tone: "ok" });
              }}
            >
              ⤓ Export settings
            </Button>
            <Button variant="danger" onClick={reset}>
              ↺ Reset everything
            </Button>
          </div>
          <div className="mt-3 text-[11.5px] leading-relaxed text-muted">
            Engine: adhan (offline) · Region detection: {verdict.reason} · Tomorrow’s Fajr:{" "}
            <span className="tnum text-fgsoft">
              {formatTime(
                computeDay(settings, addCivilDays(civilDateInTz(settings.location.timezone, new Date()), 1)).fajr,
                settings.location.timezone,
                settings.timeFormat,
              )}
            </span>
          </div>
        </Card>
      </div>

      <div className="hidden lg:block">
        <LivePreview />
      </div>

      <LocationPicker open={picker} onClose={() => setPicker(false)} />
    </div>
  );
}