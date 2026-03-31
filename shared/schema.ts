import { pgTable, text, serial, integer, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Users ────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id:       serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role:     text("role").notNull(), // 'admin' | 'staff'
  name:     text("name").notNull().default(""),
  email:    text("email").notNull().default(""),
});
export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ── Zones ────────────────────────────────────────────────────────────────
export const zones = pgTable("zones", {
  id:            serial("id").primaryKey(),
  name:          text("name").notNull(),
  x:             real("x").notNull(),
  y:             real("y").notNull(),
  w:             real("w").notNull(),
  h:             real("h").notNull(),
  color:         text("color").notNull(),
  assignedStaff: text("assigned_staff").default(""),
  capacity:      integer("capacity").notNull().default(30),
});
export const insertZoneSchema = createInsertSchema(zones).omit({ id: true });
export const updateZoneSchema = insertZoneSchema.partial();
export type InsertZone = z.infer<typeof insertZoneSchema>;
export type Zone = typeof zones.$inferSelect;

// ── Cameras ──────────────────────────────────────────────────────────────
export const cameras = pgTable("cameras", {
  id:        serial("id").primaryKey(),
  title:     text("title").notNull(),
  zoneId:    integer("zone_id").notNull(),
  zoneName:  text("zone_name").notNull(),
  status:    text("status").notNull().default("normal"), // 'normal' | 'warning' | 'offline'
  baseCount: integer("base_count").notNull().default(5),
});
export const insertCameraSchema = createInsertSchema(cameras).omit({ id: true });
export type InsertCamera = z.infer<typeof insertCameraSchema>;
export type Camera = typeof cameras.$inferSelect;

// ── Alerts ───────────────────────────────────────────────────────────────
export const alerts = pgTable("alerts", {
  id:            serial("id").primaryKey(),
  title:         text("title").notNull(),
  description:   text("description").notNull(),
  severity:      text("severity").notNull(), // 'low' | 'medium' | 'high'
  zoneName:      text("zone_name").default(""),
  assignedStaff: text("assigned_staff").default(""),
  acknowledged:  boolean("acknowledged").notNull().default(false),
  resolved:      boolean("resolved").notNull().default(false),
  escalated:     boolean("escalated").notNull().default(false),
  createdAt:     timestamp("created_at").notNull().defaultNow(),
});
export const insertAlertSchema = createInsertSchema(alerts).omit({ id: true, createdAt: true });
export const updateAlertSchema = insertAlertSchema.partial();
export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type Alert = typeof alerts.$inferSelect;

// ── Analytics Snapshots ──────────────────────────────────────────────────
export const analyticsSnapshots = pgTable("analytics_snapshots", {
  id:             serial("id").primaryKey(),
  timeLabel:      text("time_label").notNull(),  // e.g. "09:00"
  zoneId:         integer("zone_id").default(0), // 0 = store-wide
  visitorCount:   integer("visitor_count").notNull().default(0),
  conversionRate: real("conversion_rate").notNull().default(0),
  dwellMinutes:   real("dwell_minutes").notNull().default(0),
  purchases:      integer("purchases").notNull().default(0),
  recordedAt:     timestamp("recorded_at").notNull().defaultNow(),
});
export const insertSnapshotSchema = createInsertSchema(analyticsSnapshots).omit({ id: true, recordedAt: true });
export type InsertSnapshot = z.infer<typeof insertSnapshotSchema>;
export type AnalyticsSnapshot = typeof analyticsSnapshots.$inferSelect;

// ── Simulation State ─────────────────────────────────────────────────────
export const simulationState = pgTable("simulation_state", {
  id:        serial("id").primaryKey(),
  isActive:  boolean("is_active").notNull().default(false),
  scenario:  text("scenario").notNull().default("normal"), // 'normal'|'rush'|'queue'
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  updatedBy: text("updated_by").default(""),
});
export const updateSimSchema = z.object({
  isActive: z.boolean().optional(),
  scenario: z.enum(["normal", "rush", "queue"]).optional(),
});
export type SimulationState = typeof simulationState.$inferSelect;

// ── Staff Assignments ────────────────────────────────────────────────────
export const staffAssignments = pgTable("staff_assignments", {
  id:        serial("id").primaryKey(),
  zoneName:  text("zone_name").notNull(),
  staffName: text("staff_name").notNull().default(""),
});
export type StaffAssignment = typeof staffAssignments.$inferSelect;

// ── Reports ──────────────────────────────────────────────────────────────
export const reports = pgTable("reports", {
  id:          serial("id").primaryKey(),
  name:        text("name").notNull(),
  description: text("description").notNull().default(""),
  type:        text("type").notNull(), // 'weekly'|'monthly'|'heatmap'|'staff'|'dwell'
  fileSizeMb:  real("file_size_mb").notNull().default(1),
  generatedAt: timestamp("generated_at").notNull().defaultNow(),
});
export type Report = typeof reports.$inferSelect;

// ── Login schemas ─────────────────────────────────────────────────────────
export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof loginSchema>;
