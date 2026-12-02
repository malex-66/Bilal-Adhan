import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { savedLocations } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSchema();
    const rows = await db
      .select()
      .from(savedLocations)
      .orderBy(desc(savedLocations.lastUsedAt))
      .limit(40);
    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        admin: r.admin,
        country: r.country,
        countryCode: r.countryCode,
        latitude: r.latitude,
        longitude: r.longitude,
        elevation: r.elevation,
        timezone: r.timezone,
        source: "search" as const,
      })),
    });
  } catch {
    return NextResponse.json({ items: [], offline: true });
  }
}

export async function POST(req: Request) {
  try {
    const b = (await req.json()) as Record<string, unknown>;
    if (typeof b.latitude !== "number" || typeof b.longitude !== "number") {
      return NextResponse.json({ ok: false, error: "coordinates required" }, { status: 400 });
    }
    await ensureSchema();
    const inserted = await db
      .insert(savedLocations)
      .values({
        profileId: (b.profileId as string) ?? "default",
        name: String(b.name ?? "Unnamed"),
        admin: String(b.admin ?? ""),
        country: String(b.country ?? ""),
        countryCode: String(b.countryCode ?? ""),
        latitude: b.latitude as number,
        longitude: b.longitude as number,
        elevation: typeof b.elevation === "number" ? b.elevation : 0,
        timezone: String(b.timezone ?? "UTC"),
        lastUsedAt: new Date(),
      })
      .returning();
    const r = inserted[0];
    return NextResponse.json({
      ok: true,
      item: {
        id: r.id,
        name: r.name,
        admin: r.admin,
        country: r.country,
        countryCode: r.countryCode,
        latitude: r.latitude,
        longitude: r.longitude,
        elevation: r.elevation,
        timezone: r.timezone,
        source: "search" as const,
      },
    });
  } catch {
    return NextResponse.json({ ok: false, offline: true });
  }
}

export async function DELETE(req: Request) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isFinite(id)) return NextResponse.json({ ok: false }, { status: 400 });
    await ensureSchema();
    await db.delete(savedLocations).where(eq(savedLocations.id, id));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, offline: true });
  }
}