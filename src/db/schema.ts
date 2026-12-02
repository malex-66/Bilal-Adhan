import {
  pgTable,
  text,
  jsonb,
  timestamp,
  serial,
  doublePrecision,
  integer,
  boolean,
} from "drizzle-orm/pg-core";

/**
 * One row per synced profile. The client is offline-first: localStorage is the
 * source of truth and this table is a best-effort mirror so a profile survives
 * a device wipe / can be picked up by another browser.
 */
export const appSettings = pgTable("app_settings", {
  id: text("id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const savedLocations = pgTable("saved_locations", {
  id: serial("id").primaryKey(),
  profileId: text("profile_id").notNull().default("default"),
  name: text("name").notNull(),
  admin: text("admin").notNull().default(""),
  country: text("country").notNull().default(""),
  countryCode: text("country_code").notNull().default(""),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  elevation: doublePrecision("elevation").notNull().default(0),
  timezone: text("timezone").notNull().default("UTC"),
  pinned: boolean("pinned").notNull().default(false),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Cross-verification results cached from the AlAdhan API (online only). */
export const verificationLog = pgTable("verification_log", {
  id: serial("id").primaryKey(),
  profileId: text("profile_id").notNull().default("default"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  method: text("method").notNull(),
  date: text("date").notNull(),
  maxDeltaMinutes: integer("max_delta_minutes").notNull().default(0),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SavedLocationRow = typeof savedLocations.$inferSelect;
export type AppSettingsRow = typeof appSettings.$inferSelect;