import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "http";
import session from "express-session";
import { z } from "zod";
import { storage } from "./storage";
import {
  loginSchema,
  insertZoneSchema, updateZoneSchema,
  insertAlertSchema, updateAlertSchema,
  insertSnapshotSchema,
  updateSimSchema,
} from "@shared/schema";

// ── Session type augmentation ─────────────────────────────────────────────
declare module "express-session" {
  interface SessionData { userId: number; }
}

// ── Auth middleware ───────────────────────────────────────────────────────
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  const user = await storage.getUser(userId);
  if (!user)  return res.status(401).json({ message: "User not found" });
  (req as any).user = user;
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ message: "Not authenticated" });
  const user = await storage.getUser(userId);
  if (!user)  return res.status(401).json({ message: "User not found" });
  if (user.role !== "admin") return res.status(403).json({ message: "Admin access required" });
  (req as any).user = user;
  next();
}

// Safe Zod parse helper
function safeParse<T>(schema: z.ZodType<T>, data: unknown, res: Response): T | null {
  const result = schema.safeParse(data);
  if (!result.success) {
    res.status(400).json({ message: "Invalid request body", errors: result.error.flatten() });
    return null;
  }
  return result.data;
}

// ── Route registration ────────────────────────────────────────────────────
export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {

  app.use(session({
    secret: process.env.SESSION_SECRET || "retailvision-dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,          // set to true behind HTTPS proxy in prod
      maxAge: 8 * 60 * 60 * 1000,  // 8 hours
    },
  }));

  // ════════════════════════════════════════════════════════════════════
  //  AUTH
  // ════════════════════════════════════════════════════════════════════

  /** POST /api/admin/login */
  app.post("/api/admin/login", async (req, res) => {
    const input = safeParse(loginSchema, req.body, res);
    if (!input) return;
    const user = await storage.getUserByUsername(input.username);
    if (!user || user.password !== input.password || user.role !== "admin") {
      return res.status(401).json({ message: "Invalid credentials or insufficient role" });
    }
    req.session.userId = user.id;
    const { password: _, ...safeUser } = user;
    res.json({ message: "Login successful", user: safeUser });
  });

  /** POST /api/staff/login */
  app.post("/api/staff/login", async (req, res) => {
    const input = safeParse(loginSchema, req.body, res);
    if (!input) return;
    const user = await storage.getUserByUsername(input.username);
    if (!user || user.password !== input.password || user.role !== "staff") {
      return res.status(401).json({ message: "Invalid credentials or insufficient role" });
    }
    req.session.userId = user.id;
    const { password: _, ...safeUser } = user;
    res.json({ message: "Login successful", user: safeUser });
  });

  /** GET /api/user/me */
  app.get("/api/user/me", requireAuth, async (req, res) => {
    const { password: _, ...safeUser } = (req as any).user;
    res.json(safeUser);
  });

  /** POST /api/user/logout */
  app.post("/api/user/logout", (req, res) => {
    req.session.destroy(() => res.json({ message: "Logged out" }));
  });

  // ════════════════════════════════════════════════════════════════════
  //  ZONES
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/zones — auth required */
  app.get("/api/zones", requireAuth, async (_req, res) => {
    res.json(await storage.listZones());
  });

  /** GET /api/zones/:id — auth required */
  app.get("/api/zones/:id", requireAuth, async (req, res) => {
    const id = Number(req.params.id);
    const zone = await storage.getZone(id);
    if (!zone) return res.status(404).json({ message: "Zone not found" });
    res.json(zone);
  });

  /** POST /api/zones — admin only */
  app.post("/api/zones", requireAdmin, async (req, res) => {
    const input = safeParse(insertZoneSchema, req.body, res);
    if (!input) return;
    res.status(201).json(await storage.createZone(input));
  });

  /** PUT /api/zones/:id — admin only */
  app.put("/api/zones/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const input = safeParse(updateZoneSchema, req.body, res);
    if (!input) return;
    const updated = await storage.updateZone(id, input);
    if (!updated) return res.status(404).json({ message: "Zone not found" });
    res.json(updated);
  });

  /** DELETE /api/zones/:id — admin only */
  app.delete("/api/zones/:id", requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const ok = await storage.deleteZone(id);
    if (!ok) return res.status(404).json({ message: "Zone not found" });
    res.json({ message: "Zone deleted" });
  });

  // ════════════════════════════════════════════════════════════════════
  //  CAMERAS
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/cameras — auth required */
  app.get("/api/cameras", requireAuth, async (_req, res) => {
    res.json(await storage.listCameras());
  });

  /** GET /api/cameras/:id — auth required */
  app.get("/api/cameras/:id", requireAuth, async (req, res) => {
    const cam = await storage.getCamera(Number(req.params.id));
    if (!cam) return res.status(404).json({ message: "Camera not found" });
    res.json(cam);
  });

  /** PATCH /api/cameras/:id/status — admin only */
  app.patch("/api/cameras/:id/status", requireAdmin, async (req, res) => {
    const schema = z.object({ status: z.enum(["normal", "warning", "offline"]) });
    const input = safeParse(schema, req.body, res);
    if (!input) return;
    const cam = await storage.updateCameraStatus(Number(req.params.id), input.status);
    if (!cam) return res.status(404).json({ message: "Camera not found" });
    res.json(cam);
  });

  // ════════════════════════════════════════════════════════════════════
  //  ALERTS
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/alerts?severity=&resolved=&zone=
   *  Admin: all alerts. Staff: only high severity + their zone.
   */
  app.get("/api/alerts", requireAuth, async (req, res) => {
    const user = (req as any).user;
    const filter: { severity?: string; resolved?: boolean; zoneName?: string } = {};
    if (req.query.severity) filter.severity = String(req.query.severity);
    if (req.query.resolved !== undefined) filter.resolved = req.query.resolved === "true";
    if (req.query.zone) filter.zoneName = String(req.query.zone);
    let alerts = await storage.listAlerts(filter);
    // Staff only see unresolved alerts
    if (user.role === "staff") alerts = alerts.filter(a => !a.resolved);
    res.json(alerts);
  });

  /** GET /api/alerts/:id */
  app.get("/api/alerts/:id", requireAuth, async (req, res) => {
    const alert = await storage.getAlert(Number(req.params.id));
    if (!alert) return res.status(404).json({ message: "Alert not found" });
    res.json(alert);
  });

  /** POST /api/alerts — admin only */
  app.post("/api/alerts", requireAdmin, async (req, res) => {
    const input = safeParse(insertAlertSchema, req.body, res);
    if (!input) return;
    res.status(201).json(await storage.createAlert(input));
  });

  /** PATCH /api/alerts/:id/acknowledge — auth required */
  app.patch("/api/alerts/:id/acknowledge", requireAuth, async (req, res) => {
    const updated = await storage.updateAlert(Number(req.params.id), { acknowledged: true, escalated: false });
    if (!updated) return res.status(404).json({ message: "Alert not found" });
    res.json(updated);
  });

  /** PATCH /api/alerts/:id/resolve — auth required */
  app.patch("/api/alerts/:id/resolve", requireAuth, async (req, res) => {
    const updated = await storage.updateAlert(Number(req.params.id), { acknowledged: true, resolved: true, escalated: false });
    if (!updated) return res.status(404).json({ message: "Alert not found" });
    res.json(updated);
  });

  /** PATCH /api/alerts/:id — admin only (general update) */
  app.patch("/api/alerts/:id", requireAdmin, async (req, res) => {
    const input = safeParse(updateAlertSchema.partial(), req.body, res);
    if (!input) return;
    const updated = await storage.updateAlert(Number(req.params.id), input as any);
    if (!updated) return res.status(404).json({ message: "Alert not found" });
    res.json(updated);
  });

  /** DELETE /api/alerts/:id — admin only */
  app.delete("/api/alerts/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteAlert(Number(req.params.id));
    if (!ok) return res.status(404).json({ message: "Alert not found" });
    res.json({ message: "Alert deleted" });
  });

  // ════════════════════════════════════════════════════════════════════
  //  ANALYTICS
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/analytics/summary — admin only */
  app.get("/api/analytics/summary", requireAdmin, async (_req, res) => {
    res.json(await storage.getAnalyticsSummary());
  });

  /** GET /api/analytics/snapshots?zoneId= — admin only */
  app.get("/api/analytics/snapshots", requireAdmin, async (req, res) => {
    const zoneId = req.query.zoneId !== undefined ? Number(req.query.zoneId) : undefined;
    res.json(await storage.listSnapshots(zoneId));
  });

  /** POST /api/analytics/snapshots — admin only */
  app.post("/api/analytics/snapshots", requireAdmin, async (req, res) => {
    const input = safeParse(insertSnapshotSchema, req.body, res);
    if (!input) return;
    res.status(201).json(await storage.createSnapshot(input));
  });

  // ════════════════════════════════════════════════════════════════════
  //  SIMULATION
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/simulation — auth required */
  app.get("/api/simulation", requireAuth, async (_req, res) => {
    res.json(await storage.getSimulationState());
  });

  /** PUT /api/simulation — admin only */
  app.put("/api/simulation", requireAdmin, async (req, res) => {
    const input = safeParse(updateSimSchema, req.body, res);
    if (!input) return;
    const user = (req as any).user;
    const updated = await storage.updateSimulationState({ ...input, updatedBy: user.username });
    res.json(updated);
  });

  // ════════════════════════════════════════════════════════════════════
  //  STAFF ASSIGNMENTS
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/staff/assignments — admin only */
  app.get("/api/staff/assignments", requireAdmin, async (_req, res) => {
    res.json(await storage.listStaffAssignments());
  });

  /** PUT /api/staff/assignments/:zone — admin only */
  app.put("/api/staff/assignments/:zone", requireAdmin, async (req, res) => {
    const schema = z.object({ staffName: z.string() });
    const input = safeParse(schema, req.body, res);
    if (!input) return;
    const zoneName = decodeURIComponent(req.params.zone);
    res.json(await storage.setStaffAssignment(zoneName, input.staffName));
  });

  /** GET /api/staff/list — admin only */
  app.get("/api/staff/list", requireAdmin, async (_req, res) => {
    const users = await storage.listUsers();
    const staff = users.filter(u => u.role === "staff").map(({ password: _, ...u }) => u);
    res.json(staff);
  });

  // ════════════════════════════════════════════════════════════════════
  //  REPORTS
  // ════════════════════════════════════════════════════════════════════

  /** GET /api/reports — admin only */
  app.get("/api/reports", requireAdmin, async (_req, res) => {
    res.json(await storage.listReports());
  });

  return httpServer;
}
