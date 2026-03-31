import {
  type User, type InsertUser,
  type Zone, type InsertZone,
  type Camera, type InsertCamera,
  type Alert, type InsertAlert,
  type AnalyticsSnapshot, type InsertSnapshot,
  type SimulationState,
  type StaffAssignment,
  type Report,
} from "@shared/schema";

// ── Interface ─────────────────────────────────────────────────────────────
export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser & { role: string }): Promise<User>;
  listUsers(): Promise<User[]>;

  // Zones
  listZones(): Promise<Zone[]>;
  getZone(id: number): Promise<Zone | undefined>;
  createZone(zone: InsertZone): Promise<Zone>;
  updateZone(id: number, patch: Partial<InsertZone>): Promise<Zone | undefined>;
  deleteZone(id: number): Promise<boolean>;

  // Cameras
  listCameras(): Promise<Camera[]>;
  getCamera(id: number): Promise<Camera | undefined>;
  updateCameraStatus(id: number, status: string): Promise<Camera | undefined>;

  // Alerts
  listAlerts(filter?: { severity?: string; resolved?: boolean; zoneName?: string }): Promise<Alert[]>;
  getAlert(id: number): Promise<Alert | undefined>;
  createAlert(alert: InsertAlert): Promise<Alert>;
  updateAlert(id: number, patch: Partial<InsertAlert & { escalated: boolean }>): Promise<Alert | undefined>;
  deleteAlert(id: number): Promise<boolean>;

  // Analytics
  listSnapshots(zoneId?: number): Promise<AnalyticsSnapshot[]>;
  createSnapshot(snap: InsertSnapshot): Promise<AnalyticsSnapshot>;
  getAnalyticsSummary(): Promise<{
    totalVisitorsToday: number;
    conversionRate: number;
    avgDwellMinutes: number;
    activeSections: number;
    totalPurchases: number;
  }>;

  // Simulation
  getSimulationState(): Promise<SimulationState>;
  updateSimulationState(patch: { isActive?: boolean; scenario?: string; updatedBy?: string }): Promise<SimulationState>;

  // Staff assignments
  listStaffAssignments(): Promise<StaffAssignment[]>;
  setStaffAssignment(zoneName: string, staffName: string): Promise<StaffAssignment>;

  // Reports
  listReports(): Promise<Report[]>;
}

// ── In-Memory Implementation ──────────────────────────────────────────────
export class MemStorage implements IStorage {
  private users            = new Map<number, User>();
  private zones            = new Map<number, Zone>();
  private cameras          = new Map<number, Camera>();
  private alertsMap        = new Map<number, Alert>();
  private snapshots        = new Map<number, AnalyticsSnapshot>();
  private simulation!:      SimulationState;
  private assignments      = new Map<string, StaffAssignment>();
  private reportsMap       = new Map<number, Report>();

  private uid  = 1;
  private zid  = 1;
  private cid  = 1;
  private aid  = 1;
  private sid  = 1;
  private ssid = 1;
  private rid  = 1;

  constructor() { this._seed(); }

  private _seed() {
    // ── Users ────────────────────────────────────────────────────────────
    this._addUser({ username: "admin", password: "password", role: "admin", name: "Alex Admin",  email: "admin@retailvision.io" });
    this._addUser({ username: "staff", password: "password", role: "staff", name: "Sarah Staff", email: "staff@retailvision.io" });
    this._addUser({ username: "john",  password: "password", role: "staff", name: "John D.",     email: "john@retailvision.io" });
    this._addUser({ username: "mike",  password: "password", role: "staff", name: "Mike R.",     email: "mike@retailvision.io" });
    this._addUser({ username: "lisa",  password: "password", role: "staff", name: "Lisa K.",     email: "lisa@retailvision.io" });

    // ── Zones ────────────────────────────────────────────────────────────
    const zoneSeeds = [
      { name: "Zone A – Entrance",    x: 5,  y: 5,  w: 28, h: 38, color: "#3b82f6", assignedStaff: "John D.",  capacity: 40 },
      { name: "Zone B – Electronics", x: 35, y: 5,  w: 30, h: 38, color: "#f59e0b", assignedStaff: "Sarah M.", capacity: 35 },
      { name: "Zone C – Checkout",    x: 65, y: 5,  w: 30, h: 38, color: "#10b981", assignedStaff: "Lisa K.",  capacity: 20 },
      { name: "Zone D – Back Aisle",  x: 5,  y: 55, w: 28, h: 38, color: "#8b5cf6", assignedStaff: "Mike R.",  capacity: 25 },
      { name: "Zone E – Clothing",    x: 35, y: 55, w: 30, h: 38, color: "#ec4899", assignedStaff: "",         capacity: 30 },
      { name: "Zone F – Food",        x: 65, y: 55, w: 30, h: 38, color: "#ef4444", assignedStaff: "John D.",  capacity: 45 },
    ];
    zoneSeeds.forEach(z => this._addZone(z));

    // ── Cameras ──────────────────────────────────────────────────────────
    const cameraSeeds = [
      { title: "Main Entrance",    zoneId: 1, zoneName: "Zone A", status: "normal",  baseCount: 12 },
      { title: "Electronics Dept", zoneId: 2, zoneName: "Zone B", status: "warning", baseCount: 28 },
      { title: "Checkout Area",    zoneId: 3, zoneName: "Zone C", status: "normal",  baseCount: 8  },
      { title: "Back Aisle",       zoneId: 4, zoneName: "Zone D", status: "normal",  baseCount: 4  },
      { title: "Clothing Section", zoneId: 5, zoneName: "Zone E", status: "normal",  baseCount: 14 },
      { title: "Food & Grocery",   zoneId: 6, zoneName: "Zone F", status: "warning", baseCount: 20 },
    ];
    cameraSeeds.forEach(c => this._addCamera(c));

    // ── Staff assignments ────────────────────────────────────────────────
    [
      ["Zone A", "John D."],
      ["Zone B", "Sarah M."],
      ["Zone C", "Lisa K."],
      ["Zone D", "Mike R."],
      ["Zone E", ""],
      ["Zone F", "John D."],
    ].forEach(([zone, staff]) => this._addAssignment(zone, staff));

    // ── Simulation ───────────────────────────────────────────────────────
    this.simulation = { id: 1, isActive: false, scenario: "normal", updatedAt: new Date(), updatedBy: "" };

    // ── Analytics snapshots ──────────────────────────────────────────────
    const hourlyData = [
      { time: "09:00", visitors: 45,  conv: 11.1, dwell: 18.2, purchases: 5  },
      { time: "10:00", visitors: 92,  conv: 14.5, dwell: 20.1, purchases: 13 },
      { time: "11:00", visitors: 140, conv: 18.3, dwell: 22.7, purchases: 26 },
      { time: "12:00", visitors: 210, conv: 22.4, dwell: 25.3, purchases: 47 },
      { time: "13:00", visitors: 280, conv: 24.1, dwell: 27.0, purchases: 68 },
      { time: "14:00", visitors: 240, conv: 21.7, dwell: 24.5, purchases: 52 },
      { time: "15:00", visitors: 195, conv: 19.5, dwell: 23.1, purchases: 38 },
      { time: "16:00", visitors: 260, conv: 23.8, dwell: 26.4, purchases: 62 },
      { time: "17:00", visitors: 340, conv: 26.5, dwell: 28.2, purchases: 90 },
      { time: "18:00", visitors: 310, conv: 25.2, dwell: 27.0, purchases: 78 },
      { time: "19:00", visitors: 180, conv: 20.0, dwell: 22.0, purchases: 36 },
      { time: "20:00", visitors: 75,  conv: 16.0, dwell: 19.5, purchases: 12 },
      { time: "21:00", visitors: 30,  conv: 13.3, dwell: 17.0, purchases: 4  },
    ];
    hourlyData.forEach(d => {
      const snap: AnalyticsSnapshot = {
        id: this.ssid++,
        timeLabel: d.time,
        zoneId: 0,
        visitorCount: d.visitors,
        conversionRate: d.conv,
        dwellMinutes: d.dwell,
        purchases: d.purchases,
        recordedAt: new Date(),
      };
      this.snapshots.set(snap.id, snap);
    });

    // ── Alerts ───────────────────────────────────────────────────────────
    const now = new Date();
    const ago = (m: number) => new Date(now.getTime() - m * 60000);
    const alertSeeds: Omit<Alert, "id">[] = [
      { title: "Crowd forming – Electronics",  description: "Zone B density exceeded threshold. Staff assistance recommended.", severity: "high",   zoneName: "Zone B", assignedStaff: "Sarah M.", acknowledged: false, resolved: false, escalated: false, createdAt: ago(2)  },
      { title: "Checkout queue building",       description: "Queue exceeds 5 persons at Zone C. Consider opening another register.", severity: "medium", zoneName: "Zone C", assignedStaff: "Lisa K.",  acknowledged: false, resolved: false, escalated: false, createdAt: ago(7)  },
      { title: "Spill detected – Aisle 4",      description: "Maintenance required immediately in Zone D.",                           severity: "high",   zoneName: "Zone D", assignedStaff: "Mike R.",  acknowledged: false, resolved: false, escalated: true,  createdAt: ago(18) },
      { title: "Low stock – Shelf 3B",          description: "Product inventory low in Zone A. Restocking recommended.",              severity: "low",    zoneName: "Zone A", assignedStaff: "John D.",  acknowledged: true,  resolved: false, escalated: false, createdAt: ago(25) },
      { title: "Entrance flow normalised",      description: "Main entrance traffic returned to normal levels.",                      severity: "low",    zoneName: "Zone A", assignedStaff: "",         acknowledged: true,  resolved: true,  escalated: false, createdAt: ago(40) },
      { title: "Food section stock low",        description: "Zone F shelf 12 running low on high-demand items.",                    severity: "medium", zoneName: "Zone F", assignedStaff: "John D.",  acknowledged: false, resolved: false, escalated: false, createdAt: ago(55) },
      { title: "Clothing zone unattended",      description: "Zone E has no assigned staff for the past 20 minutes.",                severity: "low",    zoneName: "Zone E", assignedStaff: "",         acknowledged: false, resolved: false, escalated: false, createdAt: ago(70) },
    ];
    alertSeeds.forEach(a => {
      const id = this.aid++;
      this.alertsMap.set(id, { id, ...a });
    });

    // ── Reports ──────────────────────────────────────────────────────────
    const reportSeeds = [
      { name: "Weekly Operations Summary",                description: "Full store operations overview for the past 7 days.",               type: "weekly",  fileSizeMb: 2.4, generatedAt: ago(0)    },
      { name: "End of Month Conversion Analysis",         description: "Conversion rate breakdown and purchase trends by zone.",            type: "monthly", fileSizeMb: 5.1, generatedAt: ago(2880) },
      { name: "Dwell Time Optimization Report",           description: "Customer dwell time analysis with recommended layout improvements.", type: "dwell",   fileSizeMb: 1.2, generatedAt: ago(5760) },
      { name: "Staff Efficiency & Zone Assignment Report",description: "Evaluates staff coverage and response times per zone.",             type: "staff",   fileSizeMb: 0.9, generatedAt: ago(8640) },
      { name: "Customer Movement Heatmap Export",         description: "Visual heatmap data export of traffic patterns across all zones.",  type: "heatmap", fileSizeMb: 3.8, generatedAt: ago(11520)},
    ];
    reportSeeds.forEach(r => {
      const id = this.rid++;
      this.reportsMap.set(id, { id, ...r });
    });
  }

  // ── Internal helpers ───────────────────────────────────────────────────
  private _addUser(u: Omit<User, "id">) {
    const id = this.uid++;
    this.users.set(id, { id, ...u });
  }
  private _addZone(z: Omit<Zone, "id">) {
    const id = this.zid++;
    this.zones.set(id, { id, ...z });
  }
  private _addCamera(c: Omit<Camera, "id">) {
    const id = this.cid++;
    this.cameras.set(id, { id, ...c });
  }
  private _addAssignment(zoneName: string, staffName: string) {
    const id = this.sid++;
    this.assignments.set(zoneName, { id, zoneName, staffName });
  }

  // ══════════════════════════════════════════════════════════════════════
  //  USERS
  // ══════════════════════════════════════════════════════════════════════
  async getUser(id: number) { return this.users.get(id); }
  async getUserByUsername(username: string) {
    return [...this.users.values()].find(u => u.username === username);
  }
  async createUser(u: InsertUser & { role: string }): Promise<User> {
    const id = this.uid++;
    const user: User = { id, name: "", email: "", ...u };
    this.users.set(id, user);
    return user;
  }
  async listUsers(): Promise<User[]> { return [...this.users.values()]; }

  // ══════════════════════════════════════════════════════════════════════
  //  ZONES
  // ══════════════════════════════════════════════════════════════════════
  async listZones() { return [...this.zones.values()]; }
  async getZone(id: number) { return this.zones.get(id); }
  async createZone(z: InsertZone): Promise<Zone> {
    const id = this.zid++;
    const zone: Zone = { id, assignedStaff: "", capacity: 30, ...z };
    this.zones.set(id, zone);
    return zone;
  }
  async updateZone(id: number, patch: Partial<InsertZone>): Promise<Zone | undefined> {
    const existing = this.zones.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    this.zones.set(id, updated);
    return updated;
  }
  async deleteZone(id: number): Promise<boolean> {
    return this.zones.delete(id);
  }

  // ══════════════════════════════════════════════════════════════════════
  //  CAMERAS
  // ══════════════════════════════════════════════════════════════════════
  async listCameras() { return [...this.cameras.values()]; }
  async getCamera(id: number) { return this.cameras.get(id); }
  async updateCameraStatus(id: number, status: string): Promise<Camera | undefined> {
    const cam = this.cameras.get(id);
    if (!cam) return undefined;
    const updated = { ...cam, status };
    this.cameras.set(id, updated);
    return updated;
  }

  // ══════════════════════════════════════════════════════════════════════
  //  ALERTS
  // ══════════════════════════════════════════════════════════════════════
  async listAlerts(filter?: { severity?: string; resolved?: boolean; zoneName?: string }): Promise<Alert[]> {
    let list = [...this.alertsMap.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    if (filter?.severity) list = list.filter(a => a.severity === filter.severity);
    if (filter?.resolved !== undefined) list = list.filter(a => a.resolved === filter.resolved);
    if (filter?.zoneName) list = list.filter(a => a.zoneName === filter.zoneName);
    return list;
  }
  async getAlert(id: number) { return this.alertsMap.get(id); }
  async createAlert(a: InsertAlert): Promise<Alert> {
    const id = this.aid++;
    const alert: Alert = {
      id,
      acknowledged: false,
      resolved: false,
      escalated: false,
      zoneName: "",
      assignedStaff: "",
      createdAt: new Date(),
      ...a,
    };
    this.alertsMap.set(id, alert);
    return alert;
  }
  async updateAlert(id: number, patch: Partial<InsertAlert & { escalated: boolean }>): Promise<Alert | undefined> {
    const existing = this.alertsMap.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...patch };
    this.alertsMap.set(id, updated);
    return updated;
  }
  async deleteAlert(id: number): Promise<boolean> { return this.alertsMap.delete(id); }

  // ══════════════════════════════════════════════════════════════════════
  //  ANALYTICS
  // ══════════════════════════════════════════════════════════════════════
  async listSnapshots(zoneId?: number): Promise<AnalyticsSnapshot[]> {
    let list = [...this.snapshots.values()];
    if (zoneId !== undefined) list = list.filter(s => s.zoneId === zoneId);
    return list.sort((a, b) => a.timeLabel.localeCompare(b.timeLabel));
  }
  async createSnapshot(snap: InsertSnapshot): Promise<AnalyticsSnapshot> {
    const id = this.ssid++;
    const s: AnalyticsSnapshot = { id, recordedAt: new Date(), zoneId: 0, ...snap };
    this.snapshots.set(id, s);
    return s;
  }
  async getAnalyticsSummary() {
    const all = [...this.snapshots.values()];
    const totalVisitorsToday  = all.reduce((s, r) => s + r.visitorCount, 0);
    const totalPurchases      = all.reduce((s, r) => s + r.purchases, 0);
    const avgConv             = all.length ? all.reduce((s, r) => s + r.conversionRate, 0) / all.length : 0;
    const avgDwell            = all.length ? all.reduce((s, r) => s + r.dwellMinutes, 0)  / all.length : 0;
    const activeSections      = this.cameras.size;
    return {
      totalVisitorsToday,
      conversionRate: Math.round(avgConv * 10) / 10,
      avgDwellMinutes: Math.round(avgDwell * 10) / 10,
      activeSections,
      totalPurchases,
    };
  }

  // ══════════════════════════════════════════════════════════════════════
  //  SIMULATION
  // ══════════════════════════════════════════════════════════════════════
  async getSimulationState(): Promise<SimulationState> { return this.simulation; }
  async updateSimulationState(patch: { isActive?: boolean; scenario?: string; updatedBy?: string }): Promise<SimulationState> {
    this.simulation = { ...this.simulation, ...patch, updatedAt: new Date() };
    return this.simulation;
  }

  // ══════════════════════════════════════════════════════════════════════
  //  STAFF ASSIGNMENTS
  // ══════════════════════════════════════════════════════════════════════
  async listStaffAssignments(): Promise<StaffAssignment[]> { return [...this.assignments.values()]; }
  async setStaffAssignment(zoneName: string, staffName: string): Promise<StaffAssignment> {
    const existing = this.assignments.get(zoneName);
    const id = existing?.id ?? this.sid++;
    const sa: StaffAssignment = { id, zoneName, staffName };
    this.assignments.set(zoneName, sa);
    return sa;
  }

  // ══════════════════════════════════════════════════════════════════════
  //  REPORTS
  // ══════════════════════════════════════════════════════════════════════
  async listReports(): Promise<Report[]> {
    return [...this.reportsMap.values()].sort((a, b) => b.generatedAt.getTime() - a.generatedAt.getTime());
  }
}

export const storage = new MemStorage();
