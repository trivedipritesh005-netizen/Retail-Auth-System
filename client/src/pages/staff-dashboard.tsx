import { useState } from "react";
import { Layout } from "@/components/layout";
import { CameraFeed } from "@/components/camera-feed";
import { AlertsPanel } from "@/components/alerts-panel";
import { Users, AlertTriangle, Video, MapPin, Clock, Lock } from "lucide-react";

// ── Mock Zone Data ──
const ASSIGNED_ZONES = [
  { zone: "Zone B", label: "Electronics Dept", staff: "You (Staff)", color: "bg-blue-500" },
  { zone: "Zone C", label: "Checkout Area", staff: "You (Staff)", color: "bg-emerald-500" },
];

const CAMERAS = [
  { id: "A", title: "Main Entrance", zone: "Zone A", count: 45, status: "normal" as const },
  { id: "B", title: "Electronics Dept", zone: "Zone B", count: 32, status: "warning" as const },
  { id: "C", title: "Checkout Area", zone: "Zone C", count: 12, status: "normal" as const },
  { id: "D", title: "Back Aisle", zone: "Zone D", count: 5, status: "normal" as const },
];

type StaffTimeFilter = "Live" | "Last 10 min";

export default function StaffDashboard() {
  const [timeFilter, setTimeFilter] = useState<StaffTimeFilter>("Live");
  const [showReplayBlock, setShowReplayBlock] = useState(false);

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
          <StatCard icon={<Users className="w-6 h-6 text-blue-600" />} label="Current Occupancy" value="142" sub="/ 300 capacity" color="blue" />
          <StatCard icon={<AlertTriangle className="w-6 h-6 text-orange-600" />} label="Active Alerts" value="3" sub="2 unresolved" color="orange" />
          <StatCard icon={<MapPin className="w-6 h-6 text-purple-600" />} label="Your Zones" value="2" sub="Zones B & C" color="purple" />
          <StatCard icon={<Clock className="w-6 h-6 text-slate-600" />} label="Your Shift" value="6h 14m" sub="On duty" color="slate" />
        </div>

        {/* Assigned Zones */}
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" /> Your Assigned Zones
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {ASSIGNED_ZONES.map((z) => (
              <div key={z.zone} className="flex items-center gap-3 p-3 rounded-xl bg-secondary/30 border border-border/50">
                <div className={`w-3 h-8 ${z.color} rounded-full`} />
                <div>
                  <p className="text-sm font-bold">{z.label}</p>
                  <p className="text-xs text-muted-foreground">{z.zone} · {z.staff}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Grid: Cameras + Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Camera Section */}
          <div className="lg:col-span-2 space-y-4">
            {/* Camera header with Time Filter */}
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
                {/* Restricted replay hint */}
                <button
                  onClick={() => setShowReplayBlock(!showReplayBlock)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-border text-muted-foreground hover:bg-secondary/50 transition-colors"
                  data-testid="btn-staff-full-replay"
                >
                  <Lock className="w-3 h-3" /> Full Replay
                </button>
              </div>
            </div>

            {/* Access Restricted banner */}
            {showReplayBlock && (
              <div className="flex items-center gap-3 p-3 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-600">
                <Lock className="w-4 h-4 shrink-0 text-slate-500" />
                <p><span className="font-bold">Access Restricted – Admin Only.</span> Full replay and historical data analysis require Admin privileges. You can access the last 10 minutes via the time filter above.</p>
              </div>
            )}

            {/* Camera Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CAMERAS.map((cam) => (
                <CameraFeed
                  key={cam.id}
                  title={cam.title}
                  zone={cam.zone}
                  count={cam.count}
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
            <AlertsPanel role="staff" assignedZone="Zone B" />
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
    blue: "border-l-blue-500",
    orange: "border-l-orange-500",
    purple: "border-l-purple-500",
    slate: "border-l-slate-400",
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
