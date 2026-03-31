import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { CameraFeed } from "@/components/camera-feed";
import { AlertsPanel } from "@/components/alerts-panel";
import { Users, AlertTriangle, Video, MapPin, Clock, Lock } from "lucide-react";

interface Camera     { id: number; title: string; zoneId: number; zoneName: string; status: "normal" | "warning" | "offline"; baseCount: number; }
interface Assignment { id: number; zoneName: string; staffName: string; }
interface BackendAlert{ id: number; acknowledged: boolean; resolved: boolean; severity: string; }

type StaffTimeFilter = "Live" | "Last 10 min";

export default function StaffDashboard() {
  const [timeFilter,      setTimeFilter]      = useState<StaffTimeFilter>("Live");
  const [showReplayBlock, setShowReplayBlock] = useState(false);

  // Pull live data from backend
  const { data: cameras     = [] } = useQuery<Camera[]>    ({ queryKey: ["/api/cameras"] });
  const { data: assignments = [] } = useQuery<Assignment[]>({ queryKey: ["/api/staff/assignments"] });
  const { data: alertsData  = [] } = useQuery<BackendAlert[]>({ queryKey: ["/api/alerts"] });

  // Derive assigned zones for the current staff user
  // Staff accounts are assigned by zone name — show all with assigned staff
  const assignedZones = useMemo(() =>
    assignments.filter(a => a.staffName),
    [assignments],
  );

  // Active (unresolved + unacknowledged) alerts for stat card
  const activeAlerts   = alertsData.filter(a => !a.resolved);
  const highAlerts     = alertsData.filter(a => !a.acknowledged && a.severity === "high").length;
  const totalOccupancy = cameras.reduce((s, c) => s + c.baseCount, 0);
  const primaryZone    = assignments[0]?.zoneName ?? "Zone B";

  return (
    <Layout>
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Floor Operations</h1>
            <p className="text-muted-foreground mt-1">Live monitoring and immediate action center.</p>
          </div>
          <div className="flex items-center gap-2 bg-emerald-100 text-emerald-700 px-4 py-2 rounded-full font-semibold text-sm border border-emerald-200 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            System Online
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            icon={<Users className="w-6 h-6 text-blue-600" />}
            label="Current Occupancy"
            value={totalOccupancy || 142}
            sub="/ 300 capacity"
            color="blue"
          />
          <StatCard
            icon={<AlertTriangle className="w-6 h-6 text-orange-600" />}
            label="Active Alerts"
            value={activeAlerts.length || 3}
            sub={`${highAlerts} high severity`}
            color="orange"
          />
          <StatCard
            icon={<MapPin className="w-6 h-6 text-purple-600" />}
            label="Your Zones"
            value={assignedZones.length || 2}
            sub={assignedZones.slice(0, 2).map(z => z.zoneName).join(" & ") || "Zones B & C"}
            color="purple"
          />
          <StatCard
            icon={<Clock className="w-6 h-6 text-slate-600" />}
            label="Your Shift"
            value="6h 14m"
            sub="On duty"
            color="slate"
          />
        </div>

        {/* Assigned Zones */}
        {assignedZones.length > 0 && (
          <div className="glass-card rounded-2xl p-5">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" /> Assigned Zones
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {assignedZones.map((a) => {
                const cam = cameras.find(c => c.zoneName.startsWith(a.zoneName.split(" ")[0] + " " + a.zoneName.split(" ")[1]));
                return (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl bg-secondary/30 border border-border/50">
                    <div className="w-3 h-8 bg-primary rounded-full" />
                    <div>
                      <p className="text-sm font-bold">{cam?.title ?? a.zoneName}</p>
                      <p className="text-xs text-muted-foreground">{a.zoneName} · {a.staffName}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Grid: Cameras + Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Camera Section */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Video className="w-4 h-4" /> Live Camera Feeds
              </h3>
              <div className="flex items-center gap-2">
                {(["Live", "Last 10 min"] as StaffTimeFilter[]).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeFilter(tf)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                      timeFilter === tf
                        ? "bg-primary text-white border-primary"
                        : "bg-white border-border text-muted-foreground hover:bg-secondary/50"
                    }`}
                    data-testid={`btn-staff-time-${tf.replace(/\s/g, "-")}`}
                  >
                    {tf === "Live" && <span className="w-1.5 h-1.5 rounded-full bg-current inline-block mr-1 animate-pulse" />}
                    {tf}
                  </button>
                ))}
                <button
                  onClick={() => setShowReplayBlock(!showReplayBlock)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-border text-muted-foreground hover:bg-secondary/50 transition-colors"
                  data-testid="btn-staff-full-replay"
                >
                  <Lock className="w-3 h-3" /> Full Replay
                </button>
              </div>
            </div>

            {showReplayBlock && (
              <div className="flex items-center gap-3 p-3 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-600">
                <Lock className="w-4 h-4 shrink-0 text-slate-500" />
                <p><span className="font-bold">Access Restricted – Admin Only.</span> Full replay and historical data analysis require Admin privileges. You can access the last 10 minutes via the time filter above.</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(cameras.length > 0 ? cameras.slice(0, 4) : [
                { id: 1, title: "Main Entrance",    zoneName: "Zone A", baseCount: 12, status: "normal"  as const },
                { id: 2, title: "Electronics Dept", zoneName: "Zone B", baseCount: 28, status: "warning" as const },
                { id: 3, title: "Checkout Area",    zoneName: "Zone C", baseCount: 8,  status: "normal"  as const },
                { id: 4, title: "Back Aisle",       zoneName: "Zone D", baseCount: 4,  status: "normal"  as const },
              ]).map((cam) => (
                <CameraFeed
                  key={cam.id}
                  title={cam.title}
                  zone={cam.zoneName}
                  count={cam.baseCount}
                  status={cam.status}
                  showMovementPathToggle
                  defaultMovementPath={false}
                  timeFilter={timeFilter}
                />
              ))}
            </div>
          </div>

          {/* Alerts Panel */}
          <div className="glass-card rounded-2xl overflow-hidden flex flex-col" style={{ minHeight: 520 }}>
            <AlertsPanel role="staff" assignedZone={primaryZone} />
          </div>
        </div>

        {/* Restricted Feature Notice */}
        <div className="glass-card rounded-2xl p-5 border border-border/50">
          <h3 className="font-bold text-sm text-muted-foreground mb-3 flex items-center gap-2">
            <Lock className="w-4 h-4" /> Admin-Only Features
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              "Store Analytics & Heatmaps",
              "Zone Configuration Tool",
              "Conversion Rate Analytics",
              "Staff Assignment Settings",
              "Full Replay & Historical Data",
              "Simulation Mode Control",
            ].map((feat) => (
              <div key={feat} className="flex items-center gap-2 p-2.5 rounded-lg bg-secondary/40 text-sm text-muted-foreground">
                <Lock className="w-3 h-3 shrink-0" />
                {feat}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}

function StatCard({ icon, label, value, sub, color }: any) {
  const border = {
    blue:   "border-l-blue-500",
    orange: "border-l-orange-500",
    purple: "border-l-purple-500",
    slate:  "border-l-slate-400",
  }[color] ?? "border-l-primary";

  return (
    <div className={`glass-card rounded-2xl p-4 border-l-4 ${border} flex items-center justify-between gap-3`}>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">{label}</p>
        <h3 className="text-2xl font-black text-foreground">{value}</h3>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
      <div className="w-12 h-12 bg-secondary/60 rounded-xl flex items-center justify-center shrink-0">
        {icon}
      </div>
    </div>
  );
}
