import { db } from "@/db";
import { sql } from "drizzle-orm";

let ready: Promise<void> | null = null;

/**
 * The preview sandbox may start with an empty database, so the tables are
 * created lazily on first use. Mirrors src/db/schema.ts exactly.
 */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS app_settings (
          id text PRIMARY KEY,
          data jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS saved_locations (
          id serial PRIMARY KEY,
          profile_id text NOT NULL DEFAULT 'default',
          name text NOT NULL,
          admin text NOT NULL DEFAULT '',
          country text NOT NULL DEFAULT '',
          country_code text NOT NULL DEFAULT '',
          latitude double precision NOT NULL,
          longitude double precision NOT NULL,
          elevation double precision NOT NULL DEFAULT 0,
          timezone text NOT NULL DEFAULT 'UTC',
          pinned boolean NOT NULL DEFAULT false,
          last_used_at timestamptz NOT NULL DEFAULT now(),
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS verification_log (
          id serial PRIMARY KEY,
          profile_id text NOT NULL DEFAULT 'default',
          latitude double precision NOT NULL,
          longitude double precision NOT NULL,
          method text NOT NULL,
          date text NOT NULL,
          max_delta_minutes integer NOT NULL DEFAULT 0,
          payload jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `);
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}