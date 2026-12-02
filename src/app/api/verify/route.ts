import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { verificationLog } from "@/db/schema";

export const dynamic = "force-dynamic";

interface AlAdhanTimings {
  [k: string]: string;
}

const HL_MAP: Record<string, number> = {
  middleofthenight: 1,
  seventhofthenight: 2,
  twilightangle: 3,
  auto: 3,
};

/**
 * Cross-verification proxy: asks api.aladhan.com for the same day/coordinates
 * and returns its timings so the client can diff them against the offline
 * adhan calculation. Never blocks the app — failures degrade to `offline`.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    latitude?: number;
    longitude?: number;
    date?: string; // DD-MM-YYYY
    method?: number;
    school?: number;
    highLat?: string;
    timezone?: string;
    fajrAngle?: number;
    ishaAngle?: number;
    ishaInterval?: number;
  } | null;

  if (!body || typeof body.latitude !== "number" || typeof body.longitude !== "number") {
    return NextResponse.json({ ok: false, error: "coordinates required" }, { status: 400 });
  }

  const params = new URLSearchParams({
    latitude: String(body.latitude),
    longitude: String(body.longitude),
    method: String(body.method ?? 3),
    school: String(body.school ?? 0),
    latitudeAdjustmentMethod: String(HL_MAP[body.highLat ?? "auto"] ?? 3),
    iso8601: "false",
  });
  if (body.timezone) params.set("timezonestring", body.timezone);
  if (body.method === 99) {
    const fajr = body.fajrAngle ?? 18;
    const isha =
      body.ishaInterval && body.ishaInterval > 0
        ? `${body.ishaInterval} min`
        : String(body.ishaAngle ?? 18);
    params.set("methodSettings", `${fajr},null,${isha}`);
  }

  const url = `https://api.aladhan.com/v1/timings/${body.date}?${params.toString()}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const json = (await res.json()) as {
      data?: { timings?: AlAdhanTimings; date?: { hijri?: { date?: string; month?: { en?: string } } } };
    };
    const timings = json.data?.timings;
    if (!timings) throw new Error("no timings");

    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(timings)) {
      clean[k] = String(v).replace(/\s*\(.*\)$/, "");
    }

    try {
      await ensureSchema();
      await db.insert(verificationLog).values({
        latitude: body.latitude,
        longitude: body.longitude,
        method: String(body.method ?? 3),
        date: body.date ?? "",
        maxDeltaMinutes: 0,
        payload: clean,
      });
    } catch {
      /* logging is best-effort */
    }

    return NextResponse.json({
      ok: true,
      timings: clean,
      hijri: json.data?.date?.hijri?.date ?? null,
      source: "api.aladhan.com",
      request: url,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, offline: true, error: err instanceof Error ? err.message : "unreachable" },
      { status: 200 },
    );
  }
}