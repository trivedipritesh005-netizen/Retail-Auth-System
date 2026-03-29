import { useState, useCallback, useMemo } from "react";
import { Layout } from "@/components/layout";
import { CameraFeed } from "@/components/camera-feed";
import { AlertsPanel } from "@/components/alerts-panel";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
} from "recharts";
import {
  TrendingUp, Users, ShoppingBag, Clock, FileText, Download,
  Video, Settings, BarChart2, Map, Info, X,
  UserCheck, Zap, Maximize,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

// ── Mock Data ───────────────────────────────────────────
const analyticsData = [
  { time: "09:00", visitors: 45, conversion: 12, purchases: 5 },
  { time: "11:00", visitors: 120, conversion: 25, purchases: 30 },
  { time: "13:00", visitors: 280, conversion: 45, purchases: 63 },
  { time: "15:00", visitors: 210, conversion: 38, purchases: 50 },
  { time: "17:00", visitors: 340, conversion: 52, purchases: 88 },
  { time: "19:00", visitors: 180, conversion: 30, purchases: 42 },
  { time: "21:00", visitors: 60, conversion: 15, purchases: 12 },
];

const conversionData = [
  { day: "Mon", current: 18.2, previous: 15.1 },
  { day: "Tue", current: 20.4, previous: 16.3 },
  { day: "Wed", current: 17.8, previous: 18.0 },
  { day: "Thu", current: 22.1, previous: 17.5 },
  { day: "Fri", current: 24.3, previous: 19.2 },
  { day: "Sat", current: 28.7, previous: 22.4 },
  { day: "Sun", current: 19.5, previous: 16.8 },
];

const STAFF_MEMBERS = ["John D.", "Sarah M.", "Mike R.", "Lisa K.", "Tom B."];

const CAMERAS = [
  { id: "A", title: "Main Entrance", zone: "Zone A", count: 45, status: "normal" as const },
  { id: "B", title: "Electronics Dept", zone: "Zone B", count: 32, status: "warning" as const },
  { id: "C", title: "Checkout Area", zone: "Zone C", count: 12, status: "normal" as const },
  { id: "D", title: "Back Aisle", zone: "Zone D", count: 5, status: "normal" as const },
  { id: "E", title: "Clothing Section", zone: "Zone E", count: 18, status: "normal" as const },
  { id: "F", title: "Food & Grocery", zone: "Zone F", count: 27, status: "warning" as const },
];

const DEFAULT_ZONES = [
  { id: "z1", name: "Entrance", x: 5, y: 5, w: 30, h: 35, color: "#3b82f6", assignedStaff: "" },
  { id: "z2", name: "Checkout", x: 60, y: 55, w: 35, h: 40, color: "#10b981", assignedStaff: "" },
  { id: "z3", name: "Electronics", x: 40, y: 10, w: 55, h: 40, color: "#f59e0b", assignedStaff: "" },
];

const INSIGHTS: Record<string, { title: string; explanation: string; business: string; action: string }> = {
  visitors: {
    title: "Total Visitors Today",
    explanation: "Counts unique individuals entering the store tracked via CCTV people-counting.",
    business: "Higher visitor count means increased revenue potential. Mondays typically show lower traffic.",
    action: "Run flash promotions or in-store events to boost footfall on low-traffic days.",
  },
  conversion: {
    title: "Conversion Rate",
    explanation: "Percentage of visitors who make a purchase. Calculated as (Purchases ÷ Visitors) × 100.",
    business: "Industry average is 20–30%. A rate below 15% signals friction in the shopping experience.",
    action: "Improve product placement near high-traffic zones to lift conversion.",
  },
  dwell: {
    title: "Avg. Dwell Time",
    explanation: "Average time a visitor spends inside the store, measured from entry to exit.",
    business: "Longer dwell time correlates strongly with higher basket size.",
    action: "Use ambient music and strategic displays to naturally extend dwell time.",
  },
  sections: {
    title: "Active Sections",
    explanation: "Number of store sections with above-threshold customer presence.",
    business: "Inactive sections represent missed revenue opportunities.",
    action: "Redirect staff to activate quiet sections with demos or tasting stations.",
  },
};

type Tab = "analytics" | "cameras" | "zones" | "reports" | "settings";
type TimeFilter = "Live" | "Last 1 Hour" | "Today" | "Custom Range";
type Scenario = "normal" | "rush" | "queue";

// ── Main Component ───────────────────────────────────────
export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>("analytics");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("Live");
  const [insightOpen, setInsightOpen] = useState<string | null>(null);
  const [simulationMode, setSimulationMode] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [zones, setZones] = useState(DEFAULT_ZONES);
  const [staffAssignments, setStaffAssignments] = useState<Record<string, string>>({
    "Zone A": "John D.",
    "Zone B": "Sarah M.",
    "Zone C": "",
    "Zone D": "Mike R.",
    "Zone E": "",
    "Zone F": "Lisa K.",
  });
  const [syncTime, setSyncTime] = useState(50);
  // Live counts from each camera feed (cause-effect: simulation visuals → metrics)
  const [liveCounts, setLiveCounts] = useState<Record<string, number>>({});

  const effectiveScenario = simulationMode ? scenario : "normal";

  const handleCountUpdate = useCallback((zone: string, count: number) => {
    setLiveCounts(prev => ({ ...prev, [zone]: count }));
  }, []);

  // Derived metrics — linked to live simulation counts
  const totalOccupancy = useMemo(
    () => Object.values(liveCounts).reduce((a, b) => a + b, 0),
    [liveCounts],
  );
  const checkoutCount = liveCounts["Zone C"] ?? 0;
  const activeSections = Object.values(liveCounts).filter(c => c > 2).length;

  // Scenario-driven KPI modifiers
  const kpiValues = useMemo(() => {
    const s = effectiveScenario;
    const displayTotal = simulationMode
      ? (s === "rush" ? 1800 + totalOccupancy * 3 : s === "queue" ? 900 + totalOccupancy * 4 : 600 + totalOccupancy * 6)
      : 1245;
    const convRate = s === "rush" ? 18.4 : s === "queue" ? 23.7 : 18.2;
    const dwell = s === "rush" ? "18m 30s" : s === "queue" ? "34m 50s" : "24m 10s";
    const queueLen = s === "queue" ? Math.max(checkoutCount, 8) : s === "rush" ? Math.min(checkoutCount + 3, 8) : checkoutCount;
    return { displayTotal, convRate, dwell, queueLen, activeSections };
  }, [effectiveScenario, totalOccupancy, checkoutCount, activeSections, simulationMode]);

  const kpis = [
    {
      key: "visitors", title: "Total Visitors Today",
      value: kpiValues.displayTotal.toLocaleString(),
      trend: effectiveScenario === "rush" ? "+42.8%" : effectiveScenario === "queue" ? "+18.3%" : "+14.5%",
      icon: <Users className="text-blue-500 w-5 h-5" />,
    },
    {
      key: "conversion", title: "Conversion Rate",
      value: `${kpiValues.convRate}%`,
      trend: effectiveScenario === "queue" ? "+5.5%" : "+2.1%",
      icon: <TrendingUp className="text-emerald-500 w-5 h-5" />,
    },
    {
      key: "dwell", title: "Avg. Dwell Time",
      value: kpiValues.dwell,
      trend: effectiveScenario === "queue" ? "+43.2%" : effectiveScenario === "rush" ? "-24.0%" : "-1.5%",
      trendDown: effectiveScenario !== "queue",
      icon: <Clock className="text-orange-500 w-5 h-5" />,
    },
    {
      key: "sections", title: "Live Occupancy",
      value: simulationMode ? `${totalOccupancy} persons` : "142 persons",
      trend: effectiveScenario === "rush" ? "Critical" : effectiveScenario === "queue" ? "High" : "Normal",
      neutral: true,
      icon: <ShoppingBag className="text-purple-500 w-5 h-5" />,
    },
  ];

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: "analytics", label: "Analytics", icon: BarChart2 },
    { id: "cameras", label: "Live Cameras", icon: Video },
    { id: "zones", label: "Zone Editor", icon: Map },
    { id: "reports", label: "Reports", icon: FileText },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <Layout>
      <div className="space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              Admin Dashboard
              {simulationMode && (
                <span className="text-sm bg-amber-100 text-amber-700 border border-amber-300 px-2 py-0.5 rounded-full font-semibold animate-pulse">
                  SIM MODE
                </span>
              )}
            </h1>
            <p className="text-muted-foreground mt-1">Complete store overview and control center.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setSimulationMode(!simulationMode); if (simulationMode) setScenario("normal"); }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
                simulationMode
                  ? "bg-amber-500 text-white border-amber-600 shadow-amber-200 shadow-md"
                  : "bg-white border-border text-foreground hover:bg-secondary/50"
              }`}
              data-testid="btn-simulation-toggle"
            >
              <Zap className="w-4 h-4" />
              {simulationMode ? "Simulation ON" : "Simulation OFF"}
            </button>
            <button
              className="flex items-center gap-2 bg-white border border-border px-4 py-2 rounded-lg text-sm font-semibold hover:bg-secondary/50 transition-colors shadow-sm"
              data-testid="btn-export"
            >
              <Download className="w-4 h-4" /> Export
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-1 bg-secondary/50 p-1 rounded-xl border border-border/50 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? "bg-white text-foreground shadow-sm border border-border/50"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                data-testid={`tab-${tab.id}`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ── TAB: ANALYTICS ── */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            {/* Simulation mode info bar */}
            {simulationMode && (
              <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold ${
                effectiveScenario === "rush"
                  ? "bg-red-50 border-red-200 text-red-800"
                  : effectiveScenario === "queue"
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}>
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  Simulation Active —{" "}
                  <span className="font-black">
                    {effectiveScenario === "rush" ? "Rush Hour" : effectiveScenario === "queue" ? "Queue Build-Up" : "Normal Traffic"}
                  </span>
                  . Metrics below are live-linked to camera simulation counts.
                </span>
                {simulationMode && totalOccupancy > 0 && (
                  <span className="ml-auto shrink-0 font-bold">
                    {totalOccupancy} people tracked across {Object.keys(liveCounts).length} cameras
                  </span>
                )}
              </div>
            )}

            {/* KPI Cards with Explain Insights */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {kpis.map((kpi) => (
                <div key={kpi.key} className="glass-card rounded-2xl p-5 relative" data-testid={`kpi-${kpi.key}`}>
                  <div className="flex justify-between items-start mb-3">
                    <div className="p-2.5 bg-secondary/80 rounded-xl">{kpi.icon}</div>
                    <div className="flex items-center gap-1">
                      {!kpi.neutral && (
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${kpi.trendDown ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                          {kpi.trend}
                        </span>
                      )}
                      {kpi.neutral && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{kpi.trend}</span>
                      )}
                      {/* Explain Insight button */}
                      <button
                        onClick={() => setInsightOpen(insightOpen === kpi.key ? null : kpi.key)}
                        className="p-1 text-muted-foreground hover:text-primary rounded-full transition-colors"
                        title="Explain this metric"
                        data-testid={`btn-insight-${kpi.key}`}
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">{kpi.title}</p>
                  <h3 className="text-2xl font-black text-foreground">{kpi.value}</h3>

                  {/* Insight Popover */}
                  <AnimatePresence>
                    {insightOpen === kpi.key && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.95 }}
                        className="absolute top-full left-0 right-0 z-50 mt-2 bg-white border border-border rounded-2xl shadow-xl p-4 text-left"
                        data-testid={`insight-popover-${kpi.key}`}
                      >
                        <button onClick={() => setInsightOpen(null)} className="absolute top-2 right-2 text-muted-foreground hover:text-foreground">
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <p className="text-xs font-bold text-primary mb-1">{INSIGHTS[kpi.key].title}</p>
                        <p className="text-xs text-muted-foreground mb-2">{INSIGHTS[kpi.key].explanation}</p>
                        <p className="text-xs text-foreground mb-2"><span className="font-semibold">Business impact:</span> {INSIGHTS[kpi.key].business}</p>
                        <div className="bg-primary/5 border border-primary/20 rounded-lg p-2">
                          <p className="text-[10px] font-bold text-primary uppercase tracking-wide mb-0.5">Suggested Action</p>
                          <p className="text-xs text-primary/80">{INSIGHTS[kpi.key].action}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Traffic Chart */}
              <div className="lg:col-span-2 glass-card rounded-2xl p-6">
                <h3 className="text-base font-bold mb-4">Visitor Traffic vs Conversion</h3>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analyticsData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                      <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)" }} />
                      <Area type="monotone" dataKey="visitors" stroke="hsl(var(--primary))" strokeWidth={2.5} fillOpacity={1} fill="url(#colorVisitors)" />
                      <Area type="monotone" dataKey="conversion" stroke="#10b981" strokeWidth={2} fill="none" dot={{ r: 3 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Floor Heatmap */}
              <div className="glass-card rounded-2xl p-5 flex flex-col">
                <h3 className="text-base font-bold mb-3">Floor Heatmap</h3>
                <div className="flex-1 rounded-xl bg-slate-900 relative overflow-hidden min-h-[220px]">
                  <div className="absolute inset-0 opacity-40 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900 via-slate-900 to-slate-900" />
                  <div className={`absolute top-[20%] left-[30%] w-20 h-20 rounded-full blur-2xl opacity-60 ${effectiveScenario === "rush" ? "bg-red-400 animate-pulse" : "bg-red-500"}`} />
                  <div className={`absolute bottom-[30%] right-[20%] w-28 h-28 rounded-full blur-2xl opacity-50 ${effectiveScenario === "queue" ? "bg-red-500 animate-pulse" : "bg-orange-500"}`} />
                  <div className="absolute top-[40%] right-[40%] w-14 h-14 bg-yellow-400 rounded-full blur-xl opacity-40" />
                  {effectiveScenario === "rush" && (
                    <div className="absolute top-[60%] left-[50%] w-20 h-20 bg-red-400 rounded-full blur-2xl opacity-50 animate-pulse" />
                  )}
                  <div className="absolute inset-4 border border-slate-700/50 rounded-lg" />
                  <div className="absolute top-1/2 left-4 right-4 h-px bg-slate-700/50" />
                  <div className="absolute left-1/3 top-4 bottom-4 w-px bg-slate-700/50" />
                  <div className="absolute bottom-3 left-3 right-3 flex justify-between text-[8px] text-white/50 font-mono">
                    <span>Zone A</span><span>Zone B</span><span>Zone C</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Low</span>
                  <div className="h-1.5 flex-1 mx-3 rounded-full bg-gradient-to-r from-blue-500 via-yellow-400 to-red-500" />
                  <span>High</span>
                </div>
              </div>
            </div>

            {/* Conversion Rate Analytics (Admin Only) */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold">Conversion Rate Analytics</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Purchases ÷ Visitors × 100. This week vs last week.</p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="w-3 h-0.5 bg-primary inline-block rounded" /> Current
                  <span className="w-3 h-0.5 bg-slate-300 inline-block rounded ml-2" /> Previous
                </div>
              </div>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={conversionData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(v: any) => `${v}%`} contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)" }} />
                    <Bar dataKey="current" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={30} />
                    <Bar dataKey="previous" fill="#e2e8f0" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4">
                {[
                  { label: "Today's Rate", value: "22.1%", badge: "+3.9%", up: true },
                  { label: "Weekly Avg", value: "21.6%", badge: "+2.4%", up: true },
                  { label: "Estimated Revenue", value: "$14,320", badge: "+8.1%", up: true },
                ].map((m) => (
                  <div key={m.label} className="text-center p-3 bg-secondary/30 rounded-xl">
                    <p className="text-xs text-muted-foreground">{m.label}</p>
                    <p className="text-xl font-black text-foreground">{m.value}</p>
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{m.badge}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: LIVE CAMERAS ── */}
        {activeTab === "cameras" && (
          <div className="space-y-5">
            {/* Time Filter */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-lg font-bold">Live Camera Feeds</h2>
              <div className="flex items-center gap-2 flex-wrap">
                {(["Live", "Last 1 Hour", "Today", "Custom Range"] as TimeFilter[]).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeFilter(tf)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all border ${
                      timeFilter === tf
                        ? "bg-primary text-white border-primary"
                        : "bg-white border-border text-muted-foreground hover:bg-secondary/50"
                    }`}
                    data-testid={`btn-time-${tf.replace(/\s/g, "-")}`}
                  >
                    {tf === "Live" && <span className="w-1.5 h-1.5 rounded-full bg-current inline-block mr-1 animate-pulse" />}
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Simulation scenario picker */}
            {simulationMode && (
              <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-sm font-semibold text-amber-700">Simulation Scenario:</span>
                {(["normal", "rush", "queue"] as Scenario[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setScenario(s)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold capitalize border transition-all ${
                      scenario === s
                        ? "bg-amber-500 text-white border-amber-600"
                        : "bg-white border-amber-300 text-amber-700 hover:bg-amber-100"
                    }`}
                    data-testid={`btn-scenario-${s}`}
                  >
                    {s === "normal" ? "Normal Traffic" : s === "rush" ? "Rush Hour" : "Queue Build-Up"}
                  </button>
                ))}
              </div>
            )}

            {/* Multi-camera grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CAMERAS.map((cam) => (
                <CameraFeed
                  key={cam.id}
                  title={cam.title}
                  zone={cam.zone}
                  count={cam.count}
                  status={cam.status}
                  showMovementPathToggle
                  defaultMovementPath
                  showTimeFilter
                  timeFilter={timeFilter}
                  showZones={zones.map((z) => ({ ...z }))}
                  simulationMode={simulationMode}
                  scenario={effectiveScenario}
                  isAdmin
                  onCountUpdate={(c) => handleCountUpdate(cam.zone, c)}
                />
              ))}
            </div>

            {/* Synchronized Timeline Slider */}
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Maximize className="w-4 h-4" /> Synchronized Timeline
                  <span className="text-xs text-muted-foreground font-normal">— all feeds locked to same point</span>
                </h3>
                <span className="text-xs font-mono text-muted-foreground">
                  {timeFilter === "Live" ? "LIVE" : `T+${syncTime}m`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={syncTime}
                onChange={(e) => setSyncTime(Number(e.target.value))}
                className="w-full accent-primary"
                disabled={timeFilter === "Live"}
                data-testid="timeline-slider"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>Start</span>
                <span>50%</span>
                <span>Now</span>
              </div>
            </div>

            {/* Alerts summary for cameras tab */}
            <div className="glass-card rounded-2xl overflow-hidden" style={{ height: 380 }}>
              <AlertsPanel role="admin" scenario={effectiveScenario} compact />
            </div>
          </div>
        )}

        {/* ── TAB: ZONE EDITOR ── */}
        {activeTab === "zones" && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold">Zone Configuration Tool</h2>
              <p className="text-sm text-muted-foreground mt-1">Define, name, and manage store zones used for analytics, heatmaps, and alerts.</p>
            </div>

            <div className="grid lg:grid-cols-3 gap-5">
              {/* Zone canvas preview */}
              <div className="lg:col-span-2 glass-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm">Floor Plan – Zone Overlay</h3>
                  <span className="text-xs text-muted-foreground">Click a zone to select</span>
                </div>
                <div className="rounded-xl bg-slate-900 relative overflow-hidden" style={{ height: 360 }}>
                  {/* Store layout lines */}
                  <div className="absolute inset-4 border border-slate-700/30 rounded-lg" />
                  <div className="absolute top-1/2 left-4 right-4 h-px bg-slate-700/30" />
                  <div className="absolute left-1/3 top-4 bottom-4 w-px bg-slate-700/30" />
                  <div className="absolute left-2/3 top-4 bottom-4 w-px bg-slate-700/30" />
                  <span className="absolute bottom-2 right-2 text-[9px] font-mono text-white/30">STORE FLOOR PLAN</span>

                  {zones.map((z) => (
                    <div
                      key={z.id}
                      className="absolute rounded border-2 cursor-pointer hover:opacity-90 transition-opacity group"
                      style={{
                        left: `${z.x}%`, top: `${z.y}%`,
                        width: `${z.w}%`, height: `${z.h}%`,
                        borderColor: z.color,
                        background: `${z.color}22`,
                      }}
                    >
                      <span
                        className="absolute -top-5 left-0 text-[9px] font-bold px-1.5 py-0.5 rounded text-white"
                        style={{ background: z.color }}
                      >
                        {z.name}
                      </span>
                      {z.assignedStaff && (
                        <span className="absolute bottom-1 right-1 text-[8px] text-white/70 font-semibold">
                          👤 {z.assignedStaff}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Zone list */}
              <div className="glass-card rounded-2xl p-5 flex flex-col gap-3">
                <h3 className="font-semibold text-sm">Defined Zones</h3>
                <div className="space-y-2 flex-1 overflow-y-auto">
                  {zones.map((z) => (
                    <div key={z.id} className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-secondary/20">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ background: z.color }} />
                        <div>
                          <p className="text-xs font-bold">{z.name}</p>
                          <p className="text-[9px] text-muted-foreground">{z.x}%, {z.y}% · {z.w}×{z.h}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setZones((prev) => prev.filter((z2) => z2.id !== z.id))}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1"
                        data-testid={`btn-delete-zone-${z.id}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];
                    const id = `z${Date.now()}`;
                    setZones((prev) => [...prev, {
                      id, name: `Zone ${prev.length + 1}`,
                      x: 10 + Math.random() * 30, y: 10 + Math.random() * 30,
                      w: 20 + Math.random() * 20, h: 20 + Math.random() * 20,
                      color: colors[prev.length % colors.length],
                      assignedStaff: "",
                    }]);
                  }}
                  className="w-full py-2 text-sm font-semibold bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors"
                  data-testid="btn-add-zone"
                >
                  + Add Zone
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: REPORTS ── */}
        {activeTab === "reports" && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold">Automated Reports</h2>
            <div className="glass-card rounded-2xl p-6 space-y-4">
              {[
                { name: "Weekly Operations Summary", date: "Today, 08:00 AM", size: "2.4 MB" },
                { name: "End of Month Conversion Analysis", date: "Oct 31, 18:00 PM", size: "5.1 MB" },
                { name: "Dwell Time Optimization Recommendations", date: "Oct 28, 14:30 PM", size: "1.2 MB" },
                { name: "Staff Efficiency & Zone Assignment Report", date: "Oct 27, 09:00 AM", size: "0.9 MB" },
                { name: "Customer Movement Heatmap Export", date: "Oct 26, 17:45 PM", size: "3.8 MB" },
              ].map((report, i) => (
                <div key={i} className="flex items-center justify-between p-4 rounded-xl border border-border/50 hover:bg-secondary/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm">{report.name}</h4>
                      <p className="text-xs text-muted-foreground">{report.date} · {report.size}</p>
                    </div>
                  </div>
                  <button className="p-2 text-muted-foreground hover:text-primary transition-colors" data-testid={`btn-download-report-${i}`}>
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB: SETTINGS ── */}
        {activeTab === "settings" && (
          <div className="space-y-6">
            {/* Simulation Mode Control */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="font-bold text-base mb-1 flex items-center gap-2"><Zap className="w-4 h-4 text-amber-500" /> Simulation Mode</h3>
              <p className="text-sm text-muted-foreground mb-4">Simulate store scenarios for training and demonstrations. Staff dashboard will behave as if the system is live.</p>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSimulationMode(!simulationMode)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${simulationMode ? "bg-amber-500" : "bg-slate-300"}`}
                    data-testid="btn-sim-toggle-settings"
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${simulationMode ? "left-7" : "left-1"}`} />
                  </button>
                  <span className="text-sm font-semibold">{simulationMode ? "Simulation Active" : "Simulation Off"}</span>
                </div>
                {simulationMode && (
                  <div className="flex gap-2 flex-wrap">
                    {(["normal", "rush", "queue"] as Scenario[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setScenario(s)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold capitalize border transition-all ${
                          scenario === s ? "bg-amber-500 text-white border-amber-600" : "bg-white border-border text-muted-foreground hover:bg-secondary/50"
                        }`}
                        data-testid={`btn-settings-scenario-${s}`}
                      >
                        {s === "normal" ? "Normal Traffic" : s === "rush" ? "Rush Hour" : "Queue Build-Up"}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Staff Assignment */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="font-bold text-base mb-1 flex items-center gap-2"><UserCheck className="w-4 h-4 text-primary" /> Staff Zone Assignments</h3>
              <p className="text-sm text-muted-foreground mb-4">Assign staff members to specific zones. Alerts will reference the responsible staff member.</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(staffAssignments).map(([zone, staff]) => (
                  <div key={zone} className="p-3 rounded-xl border border-border/60 bg-secondary/20">
                    <p className="text-xs font-bold text-muted-foreground mb-2">{zone}</p>
                    <select
                      value={staff}
                      onChange={(e) => setStaffAssignments((prev) => ({ ...prev, [zone]: e.target.value }))}
                      className="w-full text-sm font-semibold bg-white border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                      data-testid={`select-staff-${zone}`}
                    >
                      <option value="">— Unassigned —</option>
                      {STAFF_MEMBERS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
