"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { playChime } from "@/lib/audio";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function Card({
  children,
  className,
  as: As = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return <As className={cx("panel rounded-2xl", className)}>{children}</As>;
}

export function SectionTitle({
  eyebrow,
  title,
  hint,
  right,
}: {
  eyebrow?: string;
  title: string;
  hint?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
            {eyebrow}
          </div>
        )}
        <h2 className="font-display text-xl leading-tight sm:text-2xl">{title}</h2>
        {hint && <p className="mt-1 max-w-prose text-[12.5px] leading-relaxed text-muted">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
  full,
}: {
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  size?: "sm" | "md";
  full?: boolean;
}) {
  return (
    <div
      role="tablist"
      className={cx(
        "inline-flex rounded-xl border border-line bg-[rgb(var(--line)/0.06)] p-1",
        full && "w-full",
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            title={o.hint}
            onClick={() => {
              onChange(o.value);
              playChime("tick");
            }}
            className={cx(
              "relative rounded-lg font-medium transition-all duration-200",
              full && "flex-1",
              size === "sm" ? "px-2.5 py-1 text-[11.5px]" : "px-3.5 py-1.5 text-[13px]",
              active
                ? "bg-[linear-gradient(150deg,rgb(var(--glow)/0.24),rgb(var(--glow)/0.08))] text-fg shadow-[0_1px_0_rgb(255_255_255/0.08)_inset,0_6px_16px_-10px_rgb(var(--scrim)/0.8)] ring-1 ring-[rgb(var(--glow)/0.35)]"
                : "text-muted hover:text-fg hover:bg-[rgb(var(--line)/0.07)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  tone = "brass",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  tone?: "brass" | "emerald";
}) {
  const color = tone === "emerald" ? "var(--emerald)" : "var(--brass)";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        onChange(!checked);
        playChime("tick");
      }}
      className="group flex w-full items-center justify-between gap-4 rounded-xl px-1 py-1.5 text-left transition-colors hover:bg-[rgb(var(--line)/0.05)]"
    >
      <span className="min-w-0">
        <span className="block text-[13.5px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{hint}</span>}
      </span>
      <span
        className="relative h-[22px] w-[40px] shrink-0 rounded-full border transition-all duration-300"
        style={{
          borderColor: checked ? color : "rgb(var(--line) / 0.3)",
          background: checked
            ? `linear-gradient(120deg, color-mix(in oklab, ${color} 55%, transparent), color-mix(in oklab, ${color} 25%, transparent))`
            : "rgb(var(--line) / 0.1)",
          boxShadow: checked ? `0 0 14px -2px ${color}` : "none",
        }}
      >
        <span
          className="absolute top-[2px] h-[16px] w-[16px] rounded-full transition-all duration-300"
          style={{
            left: checked ? 20 : 3,
            background: checked ? color : "rgb(var(--line) / 0.55)",
          }}
        />
      </span>
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  format,
  accent = "var(--brass)",
  centerZero,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  accent?: string;
  centerZero?: boolean;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="block select-none">
      <span className="mb-1 flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-medium text-fgsoft">{label}</span>
        <span
          className="tnum rounded-md px-1.5 py-0.5 text-[12px] font-semibold"
          style={{ color: accent, background: `color-mix(in oklab, ${accent} 12%, transparent)` }}
        >
          {format ? format(value) : `${value > 0 && centerZero ? "+" : ""}${value}${unit}`}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={
          {
            "--fill": `${pct}%`,
            accentColor: accent,
          } as React.CSSProperties
        }
      />
    </label>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min = -60,
  max = 60,
  accent = "var(--brass)",
  suffix = "min",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  accent?: string;
  suffix?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-[rgb(var(--line)/0.045)] px-2.5 py-1.5">
      <span className="truncate text-[12.5px] font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`decrease ${label}`}
          onClick={() => onChange(clamp(value - 1))}
          className="grid h-6 w-6 place-items-center rounded-md border border-line text-muted transition-colors hover:border-[var(--brass)] hover:text-brass"
        >
          −
        </button>
        <span
          className="tnum w-[52px] text-center text-[12.5px] font-semibold"
          style={{ color: value === 0 ? "var(--muted)" : accent }}
        >
          {value > 0 ? "+" : ""}
          {value} {suffix}
        </span>
        <button
          type="button"
          aria-label={`increase ${label}`}
          onClick={() => onChange(clamp(value + 1))}
          className="grid h-6 w-6 place-items-center rounded-md border border-line text-muted transition-colors hover:border-[var(--brass)] hover:text-brass"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
}) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-[12.5px] font-medium text-fgsoft">{label}</span>}
      <div className="relative">
        <select
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            playChime("tick");
          }}
          className="w-full appearance-none rounded-xl border border-line bg-[rgb(var(--line)/0.05)] px-3 py-2 pr-9 text-[13px] text-fg outline-none transition-colors hover:border-[rgb(var(--glow)/0.5)] focus:border-[var(--brass)]"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} className="bg-[var(--overlay)] text-[var(--fg)]">
              {o.label}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          viewBox="0 0 12 12"
          fill="none"
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
      {hint && <span className="mt-1 block text-[11.5px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  step = 0.0001,
  suffix,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  suffix?: string;
  min?: number;
  max?: number;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-medium text-fgsoft">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-line bg-[rgb(var(--line)/0.05)] px-3 py-2 focus-within:border-[var(--brass)]">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={text}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            const n = Number(text);
            if (Number.isFinite(n)) onChange(n);
            else setText(String(value));
          }}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (Number.isFinite(n) && e.target.value !== "") onChange(n);
          }}
          className="tnum w-full bg-transparent text-[13px] outline-none"
        />
        {suffix && <span className="text-[11px] text-muted">{suffix}</span>}
      </div>
    </label>
  );
}

export function Button({
  children,
  onClick,
  variant = "ghost",
  size = "md",
  className,
  title,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "outline" | "danger";
  size?: "sm" | "md";
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  const styles: Record<string, string> = {
    primary:
      "text-[#12100a] bg-[linear-gradient(140deg,var(--brass-soft),var(--brass))] border-transparent shadow-[0_10px_26px_-14px_rgb(var(--glow)/0.9)] hover:brightness-110",
    ghost: "text-fgsoft hover:text-fg border-line hover:border-[rgb(var(--glow)/0.55)] hover:bg-[rgb(var(--line)/0.07)]",
    outline:
      "text-brass border-[rgb(var(--glow)/0.45)] bg-[rgb(var(--glow)/0.08)] hover:bg-[rgb(var(--glow)/0.16)]",
    danger: "text-danger border-[color-mix(in_oklab,var(--danger)_45%,transparent)] hover:bg-[color-mix(in_oklab,var(--danger)_12%,transparent)]",
  };
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        onClick?.();
        playChime("tick");
      }}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border font-medium transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
        size === "sm" ? "px-2.5 py-1.5 text-[12px]" : "px-3.5 py-2 text-[13px]",
        styles[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Chip({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "brass" | "emerald" | "cyan" | "danger" | "violet";
  className?: string;
}) {
  const map: Record<string, string> = {
    neutral: "text-muted border-line bg-[rgb(var(--line)/0.05)]",
    brass: "text-brass border-[rgb(var(--glow)/0.4)] bg-[rgb(var(--glow)/0.1)]",
    emerald: "text-ok border-[color-mix(in_oklab,var(--ok)_40%,transparent)] bg-[color-mix(in_oklab,var(--ok)_10%,transparent)]",
    cyan: "text-info border-[color-mix(in_oklab,var(--info)_40%,transparent)] bg-[color-mix(in_oklab,var(--info)_10%,transparent)]",
    danger: "text-danger border-[color-mix(in_oklab,var(--danger)_40%,transparent)] bg-[color-mix(in_oklab,var(--danger)_10%,transparent)]",
    violet: "text-violet border-[color-mix(in_oklab,var(--violet)_40%,transparent)] bg-[color-mix(in_oklab,var(--violet)_10%,transparent)]",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em]",
        map[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border border-line bg-[rgb(var(--line)/0.04)] px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</div>
      <div className="tnum mt-0.5 text-[15px] font-semibold">{value}</div>
      {sub && <div className="text-[11px] text-muted">{sub}</div>}
    </div>
  );
}