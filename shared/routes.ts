import { z } from "zod";
import { loginSchema } from "./schema";

// ── Reusable response shapes ──────────────────────────────────────────────
const userPublic = z.object({
  id:       z.number(),
  username: z.string(),
  name:     z.string(),
  email:    z.string(),
  role:     z.string(),
});

const zoneShape = z.object({
  id:            z.number(),
  name:          z.string(),
  x:             z.number(),
  y:             z.number(),
  w:             z.number(),
  h:             z.number(),
  color:         z.string(),
  assignedStaff: z.string().nullable(),
  capacity:      z.number(),
});

const cameraShape = z.object({
  id:        z.number(),
  title:     z.string(),
  zoneId:    z.number(),
  zoneName:  z.string(),
  status:    z.string(),
  baseCount: z.number(),
});

const alertShape = z.object({
  id:            z.number(),
  title:         z.string(),
  description:   z.string(),
  severity:      z.string(),
  zoneName:      z.string().nullable(),
  assignedStaff: z.string().nullable(),
  acknowledged:  z.boolean(),
  resolved:      z.boolean(),
  escalated:     z.boolean(),
  createdAt:     z.string(),
});

const snapshotShape = z.object({
  id:             z.number(),
  timeLabel:      z.string(),
  zoneId:         z.number().nullable(),
  visitorCount:   z.number(),
  conversionRate: z.number(),
  dwellMinutes:   z.number(),
  purchases:      z.number(),
  recordedAt:     z.string(),
});

const summaryShape = z.object({
  totalVisitorsToday: z.number(),
  conversionRate:     z.number(),
  avgDwellMinutes:    z.number(),
  activeSections:     z.number(),
  totalPurchases:     z.number(),
});

const simShape = z.object({
  id:        z.number(),
  isActive:  z.boolean(),
  scenario:  z.string(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
});

const assignmentShape = z.object({
  id:        z.number(),
  zoneName:  z.string(),
  staffName: z.string(),
});

const reportShape = z.object({
  id:          z.number(),
  name:        z.string(),
  description: z.string(),
  type:        z.string(),
  fileSizeMb:  z.number(),
  generatedAt: z.string(),
});

const err401 = z.object({ message: z.string() });
const err403 = z.object({ message: z.string() });
const err404 = z.object({ message: z.string() });
const msgOk  = z.object({ message: z.string() });

// ── Typed API map ─────────────────────────────────────────────────────────
export const api = {
  // Auth
  admin: {
    login: {
      method: "POST" as const,
      path:   "/api/admin/login" as const,
      input:  loginSchema,
      responses: { 200: z.object({ message: z.string(), user: userPublic }), 401: err401 },
    },
  },
  staff: {
    login: {
      method: "POST" as const,
      path:   "/api/staff/login" as const,
      input:  loginSchema,
      responses: { 200: z.object({ message: z.string(), user: userPublic }), 401: err401 },
    },
    list: {
      method: "GET" as const,
      path:   "/api/staff/list" as const,
      responses: { 200: z.array(userPublic), 403: err403 },
    },
    assignments: {
      list: { method: "GET" as const, path: "/api/staff/assignments" as const, responses: { 200: z.array(assignmentShape), 403: err403 } },
      set:  { method: "PUT" as const, path: "/api/staff/assignments/:zone" as const, input: z.object({ staffName: z.string() }), responses: { 200: assignmentShape, 403: err403 } },
    },
  },
  user: {
    me:     { method: "GET"  as const, path: "/api/user/me"     as const, responses: { 200: userPublic,  401: err401 } },
    logout: { method: "POST" as const, path: "/api/user/logout" as const, responses: { 200: msgOk } },
  },

  // Zones
  zones: {
    list:   { method: "GET"    as const, path: "/api/zones"     as const, responses: { 200: z.array(zoneShape), 401: err401 } },
    get:    { method: "GET"    as const, path: "/api/zones/:id" as const, responses: { 200: zoneShape, 404: err404 } },
    create: { method: "POST"   as const, path: "/api/zones"     as const, responses: { 201: zoneShape, 403: err403 } },
    update: { method: "PUT"    as const, path: "/api/zones/:id" as const, responses: { 200: zoneShape, 404: err404 } },
    delete: { method: "DELETE" as const, path: "/api/zones/:id" as const, responses: { 200: msgOk,     404: err404 } },
  },

  // Cameras
  cameras: {
    list:         { method: "GET"   as const, path: "/api/cameras"             as const, responses: { 200: z.array(cameraShape), 401: err401 } },
    get:          { method: "GET"   as const, path: "/api/cameras/:id"         as const, responses: { 200: cameraShape, 404: err404 } },
    updateStatus: { method: "PATCH" as const, path: "/api/cameras/:id/status"  as const, responses: { 200: cameraShape, 403: err403 } },
  },

  // Alerts
  alerts: {
    list:        { method: "GET"    as const, path: "/api/alerts"              as const, responses: { 200: z.array(alertShape), 401: err401 } },
    get:         { method: "GET"    as const, path: "/api/alerts/:id"          as const, responses: { 200: alertShape, 404: err404 } },
    create:      { method: "POST"   as const, path: "/api/alerts"              as const, responses: { 201: alertShape, 403: err403 } },
    acknowledge: { method: "PATCH"  as const, path: "/api/alerts/:id/acknowledge" as const, responses: { 200: alertShape, 404: err404 } },
    resolve:     { method: "PATCH"  as const, path: "/api/alerts/:id/resolve"  as const, responses: { 200: alertShape, 404: err404 } },
    update:      { method: "PATCH"  as const, path: "/api/alerts/:id"          as const, responses: { 200: alertShape, 404: err404 } },
    delete:      { method: "DELETE" as const, path: "/api/alerts/:id"          as const, responses: { 200: msgOk,      403: err403 } },
  },

  // Analytics
  analytics: {
    summary:   { method: "GET"  as const, path: "/api/analytics/summary"   as const, responses: { 200: summaryShape, 403: err403 } },
    snapshots: { method: "GET"  as const, path: "/api/analytics/snapshots" as const, responses: { 200: z.array(snapshotShape), 403: err403 } },
    record:    { method: "POST" as const, path: "/api/analytics/snapshots" as const, responses: { 201: snapshotShape, 403: err403 } },
  },

  // Simulation
  simulation: {
    get:    { method: "GET" as const, path: "/api/simulation" as const, responses: { 200: simShape, 401: err401 } },
    update: { method: "PUT" as const, path: "/api/simulation" as const, responses: { 200: simShape, 403: err403 } },
  },

  // Reports
  reports: {
    list: { method: "GET" as const, path: "/api/reports" as const, responses: { 200: z.array(reportShape), 403: err403 } },
  },
} as const;

// URL builder with path param replacement
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url = url.replace(`:${k}`, String(v));
    }
  }
  return url;
}
