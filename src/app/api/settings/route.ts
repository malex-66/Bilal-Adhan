import { NextResponse } from "next/server";
import { db } from "@/db";
import { ensureSchema } from "@/db/ensure";
import { appSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "default";
  try {
    await ensureSchema();
    const rows = await db.select().from(appSettings).where(eq(appSettings.id, id)).limit(1);
    return NextResponse.json({ data: rows[0]?.data ?? null, updatedAt: rows[0]?.updatedAt ?? null });
  } catch {
    return NextResponse.json({ data: null, offline: true });
  }
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as { id?: string; data?: unknown };
    if (!body?.data) return NextResponse.json({ ok: false, error: "data required" }, { status: 400 });
    const id = body.id ?? "default";
    await ensureSchema();
    await db
      .insert(appSettings)
      .values({ id, data: body.data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.id,
        set: { data: body.data, updatedAt: new Date() },
      });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, offline: true }, { status: 200 });
  }
}