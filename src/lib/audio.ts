/**
 * Tiny Web Audio engine — everything is synthesised, so alerts work offline
 * with no audio files to ship. Every sound is tied to something visible.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let activeAdhan: { stop: () => void } | null = null;

type Ctor = typeof AudioContext;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const AC: Ctor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

export function setMuted(v: boolean) {
  muted = v;
  if (v) stopAdhan();
}

export function isMuted() {
  return muted;
}

interface VoiceOpts {
  freq: number;
  start: number;
  dur: number;
  gain?: number;
  type?: OscillatorType;
  vibrato?: number;
  detune?: number;
}

function voice(c: AudioContext, out: GainNode, o: VoiceOpts) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.start);
  if (o.detune) osc.detune.setValueAtTime(o.detune, o.start);

  if (o.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 5.2;
    lg.gain.value = o.vibrato;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(o.start);
    lfo.stop(o.start + o.dur + 0.2);
  }

  const peak = o.gain ?? 0.22;
  g.gain.setValueAtTime(0.0001, o.start);
  g.gain.exponentialRampToValueAtTime(peak, o.start + Math.min(0.12, o.dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, o.start + o.dur);
  osc.connect(g).connect(out);
  osc.start(o.start);
  osc.stop(o.start + o.dur + 0.05);
  return osc;
}

/** Short bell used for prayer entry and UI confirmations. */
export function playChime(kind: "soft" | "bright" | "tick" | "lock" = "soft") {
  if (muted) return;
  const c = getCtx();
  if (!c || !master) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime + 0.01;

  if (kind === "tick") {
    voice(c, master, { freq: 1180, start: t, dur: 0.045, gain: 0.045, type: "triangle" });
    return;
  }
  if (kind === "lock") {
    [880, 1320, 1760].forEach((f, i) =>
      voice(c, master!, { freq: f, start: t + i * 0.055, dur: 0.5, gain: 0.13, type: "sine" }),
    );
    return;
  }
  const base = kind === "bright" ? 660 : 523.25;
  [1, 1.5, 2, 3].forEach((mul, i) =>
    voice(c, master!, {
      freq: base * mul,
      start: t + i * 0.09,
      dur: 1.5 - i * 0.18,
      gain: 0.16 / (i + 1),
      type: i === 0 ? "sine" : "triangle",
    }),
  );
}

/** Maqām-flavoured synthesised call — a stand-in for a recorded adhan. */
export function playAdhan(onEnd?: () => void): () => void {
  stopAdhan();
  if (muted) {
    onEnd?.();
    return () => {};
  }
  const c = getCtx();
  if (!c || !master) {
    onEnd?.();
    return () => {};
  }
  if (c.state === "suspended") void c.resume();

  const bus = c.createGain();
  bus.gain.value = 0.0001;
  const delay = c.createDelay(1.0);
  delay.delayTime.value = 0.26;
  const fb = c.createGain();
  fb.gain.value = 0.34;
  const wet = c.createGain();
  wet.gain.value = 0.4;
  bus.connect(master);
  bus.connect(delay);
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(master);

  const t0 = c.currentTime + 0.05;
  bus.gain.setValueAtTime(0.0001, t0);
  bus.gain.exponentialRampToValueAtTime(0.85, t0 + 0.4);

  // D hijaz-ish: D  Eb  F#  G  A  Bb  C  D
  const N = { D: 293.66, Eb: 311.13, Fs: 369.99, G: 392.0, A: 440.0, Bb: 466.16, C: 523.25, D2: 587.33, A2: 220.0 };
  type Phrase = [number, number][]; // [freq, beats]
  const beat = 0.46;
  const phrases: Phrase[] = [
    [[N.A, 1.4], [N.D2, 1.0], [N.C, 0.6], [N.Bb, 0.6], [N.A, 1.8]],
    [[N.A, 1.4], [N.D2, 1.0], [N.C, 0.6], [N.Bb, 0.6], [N.A, 1.8]],
    [[N.D2, 1.2], [N.Eb * 2, 0.8], [N.D2, 0.8], [N.C, 0.8], [N.Bb, 1.0], [N.A, 2.0]],
    [[N.G, 1.0], [N.Fs, 0.8], [N.G, 0.8], [N.A, 1.4], [N.D, 2.2]],
    [[N.A, 1.0], [N.Bb, 0.8], [N.A, 0.8], [N.G, 0.8], [N.Fs, 1.0], [N.D, 2.6]],
    [[N.D2, 1.6], [N.C, 1.0], [N.Bb, 1.0], [N.A, 1.2], [N.G, 1.0], [N.D, 3.2]],
  ];

  let t = t0 + 0.15;
  for (const phrase of phrases) {
    for (const [freq, beats] of phrase) {
      const dur = beats * beat;
      voice(c, bus, {
        freq,
        start: t,
        dur: dur * 1.05,
        gain: 0.2,
        type: "triangle",
        vibrato: freq * 0.011,
      });
      voice(c, bus, {
        freq: freq / 2,
        start: t,
        dur: dur * 1.05,
        gain: 0.07,
        type: "sine",
      });
      t += dur;
    }
    t += beat * 0.9;
  }

  const endTime = t;
  bus.gain.setValueAtTime(0.85, Math.max(t0 + 0.5, endTime - 1.2));
  bus.gain.exponentialRampToValueAtTime(0.0001, endTime + 1.4);

  const timer = window.setTimeout(
    () => {
      activeAdhan = null;
      onEnd?.();
    },
    (endTime - c.currentTime + 1.6) * 1000,
  );

  const stop = () => {
    window.clearTimeout(timer);
    try {
      bus.gain.cancelScheduledValues(c.currentTime);
      bus.gain.setValueAtTime(bus.gain.value, c.currentTime);
      bus.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.25);
      wet.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.25);
    } catch {
      /* noop */
    }
  };
  activeAdhan = { stop };
  return stop;
}

export function stopAdhan() {
  if (activeAdhan) {
    activeAdhan.stop();
    activeAdhan = null;
  }
}

export function vibrate(pattern: number | number[]) {
  if (muted) return;
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* noop */
    }
  }
}