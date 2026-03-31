import { useState, useCallback, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
  UserCheck, Zap, Maximize, Loader2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { queryClient, apiRequest } from "@/lib/queryClient";

// ── API response types ───────────────────────────────────────────────────
interface Camera  { id: number; title: string; zoneId: number; zoneName: string; status: "normal" | "warning" | "offline"; baseCount: number; }
interface Zone    { id: number; name: string; x: number; y: number; w: number; h: number; color: string; assignedStaff: string | null; capacity: number; }
interface Report  { id: number; name: string; description: string; type: string; fileSizeMb: number; generatedAt: string; }
interface Snapshot{ id: number; timeLabel: string; visitorCount: number; conversionRate: number; dwellMinutes: number; purchases: number; }
interface SimState{ id: number; isActive: boolean; scenario: string; updatedAt: string; updatedBy: string | null; }
interface Assignment { id: number; zoneName: string; staffName: string; }
interface StaffUser  { id: number; username: string; name: string; email: string; role: string; }
interface Summary { totalVisitorsToday: number; conversionRate: number; avgDwellMinutes: number; activeSections: number; totalPurchases: number; }

// ── Static weekly comparison data (non-time-series, UI only) ─────────────
const conversionData = [
  { day: "Mon", current: 18.2, previous: 15.1 },
  { day: "Tue", current: 20.4, previous: 16.3 },
  { day: "Wed", current: 17.8, previous: 18.0 },
  { day: "Thu", current: 22.1, previous: 17.5 },
  { day: "Fri", current: 24.3, previous: 19.2 },
  { day: "Sat", current: 28.7, previous: 22.4 },
  { day: "Sun", current: 19.5, previous: 16.8 },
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

type Tab        = "analytics" | "cameras" | "zones" | "reports" | "settings";
type TimeFilter = "Live" | "Last 1 Hour" | "Today" | "Custom Range";
type Scenario   = "normal" | "rush" | "queue";

// ── Main Component ─────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [activeTab,    setActiveTab]    = useState<Tab>("analytics");
  const [timeFilter,   setTimeFilter]   = useState<TimeFilter>("Live");
  const [insightOpen,  setInsightOpen]  = useState<string | null>(null);
  const [syncTime,     setSyncTime]     = useState(50);
  const [liveCounts,   setLiveCounts]   = useState<Record<string, number>>({});
  // Local simulation state (synced from backend, mutated to backend)
  const [simulationMode, setSimulationModeLocal] = useState(false);
  const [scenario,        setScenarioLocal]       = useState<Scenario>("normal");

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data: cameras   = [] } = useQuery<Camera[]>   ({ queryKey: ["/api/cameras"] });
  const { data: zones     = [] } = useQuery<Zone[]>     ({ queryKey: ["/api/zones"] });
  const { data: reports   = [] } = useQuery<Report[]>   ({ queryKey: ["/api/reports"] });
  const { data: snapshots = [] } = useQuery<Snapshot[]> ({ queryKey: ["/api/analytics/snapshots"] });
  const { data: simState }       = useQuery<SimState>   ({ queryKey: ["/api/simulation"] });
  const { data: assignments = []} = useQuery<Assignment[]>({ queryKey: ["/api/staff/assignments"] });
  const { data: staffList   = []} = useQuery<StaffUser[]> ({ queryKey: ["/api/staff/list"] });
  const { data: summary }         = useQuery<Summary>    ({ queryKey: ["/api/analytics/summary"] });

  // Sync simulation state from backend on first load
  useEffect(() => {
    if (simState) {
      setSimulationModeLocal(simState.isActive);
      setScenarioLocal(simState.scenario as Scenario);
    }
  }, [simState]);

  // Derive staffAssignments map from API data
  const staffAssignments = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of assignments) map[a.zoneName] = a.staffName;
    return map;
  }, [assignments]);

  // Staff name list for dropdowns
  const staffNames = useMemo(
    () => staffList.length ? staffList.map(u => u.name).filter(Boolean) : ["John D.", "Sarah M.", "Mike R.", "Lisa K.", "Tom B."],
    [staffList],
  );

  // ── Mutations ─────────────────────────────────────────────────────────────
  const simMutation = useMutation({
    mutationFn: (patch: { isActive?: boolean; scenario?: string }) =>
      apiRequest("PUT", "/api/simulation", patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/simulation"] }),
  });

  const addZoneMutation = useMutation({
    mutationFn: (z: Omit<Zone, "id">) => apiRequest("POST", "/api/zones", z),
    onSuccess:  () => queryClient.invalidateQueries({ queryKey: ["/api/zones"] }),
  });

  const deleteZoneMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/zones/${id}`),
    onSuccess:  () => queryClient.invalidateQueries({ queryKey: ["/api/zones"] }),
  });

  const assignMutation = useMutation({
    mutationFn: ({ zoneName, staffName }: { zoneName: string; staffName: string }) =>
      apiRequest("PUT", `/api/staff/assignments/${encodeURIComponent(zoneName)}`, { staffName }),
    onSuccess:  () => queryClient.invalidateQueries({ queryKey: ["/api/staff/assignments"] }),
  });

  // ── Simulation helpers ────────────────────────────────────────────────────
  const setSimulationMode = (active: boolean) => {
    setSimulationModeLocal(active);
    simMutation.mutate({ isActive: active, scenario: active ? scenario : "normal" });
    if (!active) setScenarioLocal("normal");
  };

  const setScenario = (sc: Scenario) => {
    setScenarioLocal(sc);
    simMutation.mutate({ isActive: true, scenario: sc });
  };

  const effectiveScenario = simulationMode ? scenario : "normal";

  // ── Live count tracking ───────────────────────────────────────────────────
  const handleCountUpdate = useCallback((zone: string, count: number) => {
    setLiveCounts(prev => ({ ...prev, [zone]: count }));
  }, []);

  const totalOccupancy = useMemo(() => Object.values(liveCounts).reduce((a, b) => a + b, 0), [liveCounts]);
  const checkoutCount  = liveCounts["Zone C"] ?? 0;
  const activeSections = Object.values(liveCounts).filter(c => c > 2).length;

  // ── KPI values ────────────────────────────────────────────────────────────
  const kpiValues = useMemo(() => {
    const s = effectiveScenario;
    const baseTotal = summary?.totalVisitorsToday ?? 1245;
    const displayTotal = simulationMode
      ? (s === "rush" ? baseTotal + totalOccupancy * 3 : s === "queue" ? baseTotal + totalOccupancy * 4 : baseTotal + totalOccupancy * 6)
      : baseTotal;
    const convRate = s === "rush" ? 18.4 : s === "queue" ? 23.7 : (summary?.conversionRate ?? 18.2);
    const dwellSec = summary?.avgDwellMinutes ?? 24.1;
    const dwell    = s === "rush" ? "18m 30s" : s === "queue" ? "34m 50s" : `${Math.floor(dwellSec)}m ${Math.round((dwellSec % 1) * 60)}s`;
    const queueLen = s === "queue" ? Math.max(checkoutCount, 8) : s === "rush" ? Math.min(checkoutCount + 3, 8) : checkoutCount;
    return { displayTotal, convRate, dwell, queueLen, activeSections };
  }, [effectiveScenario, totalOccupancy, checkoutCount, activeSections, simulationMode, summary]);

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
      value: simulationMode ? `${totalOccupancy} persons` : `${summary?.totalPurchases ?? 531} purchases`,
      trend: effectiveScenario === "rush" ? "Critical" : effectiveScenario === "queue" ? "High" : "Normal",
      neutral: true,
      icon: <ShoppingBag className="text-purple-500 w-5 h-5" />,
    },
  ];

  // Analytics chart data derived from API
  const analyticsData = useMemo(() =>
    snapshots.map(s => ({
      time: s.timeLabel,
      visitors: s.visitorCount,
      conversion: Math.round(s.conversionRate),
      purchases: s.purchases,
    })),
    [snapshots],
  );

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: "analytics", label: "Analytics",     icon: BarChart2 },
    { id: "cameras",   label: "Live Cameras",  icon: Video     },
    { id: "zones",     label: "Zone Editor",   icon: Map       },
    { id: "reports",   label: "Reports",       icon: FileText  },
    { id: "settings",  label: "Settings",      icon: Settings  },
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
              onClick={() => setSimulationMode(!simulationMode)}
              disabled={simMutation.isPending}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
                simulationMode
                  ? "bg-amber-500 text-white border-amber-600 shadow-amber-200 shadow-md"
                  : "bg-white border-border text-foreground hover:bg-secondary/50"
              }`}
              data-testid="btn-simulation-toggle"
            >
              {simMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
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
                {totalOccupancy > 0 && (
                  <span className="ml-auto shrink-0 font-bold">
                    {totalOccupancy} people tracked across {Object.keys(liveCounts).length} cameras
                  </span>
                )}
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {kpis.map((kpi) => (
                <div key={kpi.key} className="glass-card rounded-2xl p-5 relative" data-testid={`kpi-${kpi.key}`}>
                  <div className="flex justify-between items-start mb-3">
                    <div className="p-2.5 bg-secondary/80 rounded-xl">{kpi.icon}</div>
                    <div className="flex items-center gap-1">
                      {!kpi.neutral && (
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${(kpi as any).trendDown ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                          {kpi.trend}
                        </span>
                      )}
                      {kpi.neutral && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{kpi.trend}</span>
                      )}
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
              <div className="lg:col-span-2 glass-card rounded-2xl p-6">
                <h3 className="text-base font-bold mb-4">Visitor Traffic vs Conversion</h3>
                <div className="h-[260px]">
                  {analyticsData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                      <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading chart data…
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analyticsData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}   />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                        <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                        <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)" }} />
                        <Area type="monotone" dataKey="visitors"   stroke="hsl(var(--primary))" strokeWidth={2.5} fillOpacity={1} fill="url(#colorVisitors)" />
                        <Area type="monotone" dataKey="conversion" stroke="#10b981" strokeWidth={2} fill="none" dot={{ r: 3 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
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

            {/* Conversion Rate Analytics */}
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
                    <Bar dataKey="current"  fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={30} />
                    <Bar dataKey="previous" fill="#e2e8f0"             radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-4">
                {[
                  { label: "Today's Rate",      value: `${summary?.conversionRate ?? 22.1}%`, badge: "+3.9%", up: true },
                  { label: "Weekly Avg",         value: "21.6%",  badge: "+2.4%", up: true },
                  { label: "Estimated Revenue",  value: `$${Math.round((summary?.totalPurchases ?? 531) * 27).toLocaleString()}`, badge: "+8.1%", up: true },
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

            {simulationMode && (
              <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-sm font-semibold text-amber-700">Simulation Scenario:</span>
                {(["normal", "rush", "queue"] as Scenario[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setScenario(s)}
                    disabled={simMutation.isPending}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {cameras.map((cam) => (
                <CameraFeed
                  key={cam.id}
                  title={cam.title}
                  zone={cam.zoneName}
                  count={cam.baseCount}
                  status={cam.status as "normal" | "warning" | "offline"}
                  showMovementPathToggle
                  defaultMovementPath
                  showTimeFilter
                  timeFilter={timeFilter}
                  showZones={zones.map(z => ({ ...z, id: String(z.id) }))}
                  simulationMode={simulationMode}
                  scenario={effectiveScenario}
                  isAdmin
                  onCountUpdate={(c) => handleCountUpdate(cam.zoneName, c)}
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
                type="range" min={0} max={100} value={syncTime}
                onChange={(e) => setSyncTime(Number(e.target.value))}
                className="w-full accent-primary"
                disabled={timeFilter === "Live"}
                data-testid="timeline-slider"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>Start</span><span>50%</span><span>Now</span>
              </div>
            </div>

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
                  <div className="absolute inset-4 border border-slate-700/30 rounded-lg" />
                  <div className="absolute top-1/2 left-4 right-4 h-px bg-slate-700/30" />
                  <div className="absolute left-1/3 top-4 bottom-4 w-px bg-slate-700/30" />
                  <div className="absolute left-2/3 top-4 bottom-4 w-px bg-slate-700/30" />
                  <span className="absolute bottom-2 right-2 text-[9px] font-mono text-white/30">STORE FLOOR PLAN</span>
                  {zones.map((z) => (
                    <div
                      key={z.id}
                      className="absolute rounded border-2 cursor-pointer hover:opacity-90 transition-opacity group"
                      style={{ left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%`, borderColor: z.color, background: `${z.color}22` }}
                    >
                      <span className="absolute -top-5 left-0 text-[9px] font-bold px-1.5 py-0.5 rounded text-white" style={{ background: z.color }}>
                        {z.name}
                      </span>
                      {z.assignedStaff && (
                        <span className="absolute bottom-1 right-1 text-[8px] text-white/70 font-semibold">👤 {z.assignedStaff}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Zone list */}
              <div className="glass-card rounded-2xl p-5 flex flex-col gap-3">
                <h3 className="font-semibold text-sm">Defined Zones <span className="text-muted-foreground font-normal">({zones.length})</span></h3>
                <div className="space-y-2 flex-1 overflow-y-auto max-h-64">
                  {zones.map((z) => (
                    <div key={z.id} className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-secondary/20">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ background: z.color }} />
                        <div>
                          <p className="text-xs font-bold">{z.name}</p>
                          <p className="text-[9px] text-muted-foreground">{z.x}%, {z.y}% · {z.w}×{z.h} · cap {z.capacity}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => deleteZoneMutation.mutate(z.id)}
                        disabled={deleteZoneMutation.isPending}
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
                    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
                    addZoneMutation.mutate({
                      name: `Zone ${String.fromCharCode(65 + zones.length)}`,
                      x: 10 + Math.random() * 30, y: 10 + Math.random() * 30,
                      w: 20 + Math.random() * 20, h: 20 + Math.random() * 20,
                      color: colors[zones.length % colors.length],
                      assignedStaff: "", capacity: 30,
                    });
                  }}
                  disabled={addZoneMutation.isPending}
                  className="w-full py-2 text-sm font-semibold bg-primary text-white rounded-xl hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                  data-testid="btn-add-zone"
                >
                  {addZoneMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "+ Add Zone"}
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
              {reports.length === 0 && (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading reports…
                </div>
              )}
              {reports.map((report, i) => {
                const date = new Date(report.generatedAt);
                const dateStr = date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
                return (
                  <div key={report.id} className="flex items-center justify-between p-4 rounded-xl border border-border/50 hover:bg-secondary/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm">{report.name}</h4>
                        <p className="text-xs text-muted-foreground">{dateStr} · {report.fileSizeMb} MB</p>
                        <p className="text-[10px] text-muted-foreground/70 mt-0.5">{report.description}</p>
                      </div>
                    </div>
                    <button className="p-2 text-muted-foreground hover:text-primary transition-colors" data-testid={`btn-download-report-${i}`}>
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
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
                    disabled={simMutation.isPending}
                    className={`relative w-12 h-6 rounded-full transition-colors ${simulationMode ? "bg-amber-500" : "bg-slate-300"}`}
                    data-testid="btn-sim-toggle-settings"
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${simulationMode ? "left-7" : "left-1"}`} />
                  </button>
                  <span className="text-sm font-semibold">{simulationMode ? "Simulation Active" : "Simulation Off"}</span>
                  {simMutation.isPending && <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />}
                </div>
                {simulationMode && (
                  <div className="flex gap-2 flex-wrap">
                    {(["normal", "rush", "queue"] as Scenario[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setScenario(s)}
                        disabled={simMutation.isPending}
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
                {zones.map((z) => (
                  <div key={z.id} className="p-3 rounded-xl border border-border/60 bg-secondary/20">
                    <div className="flex items-center gap-1.5 mb-2">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: z.color }} />
                      <p className="text-xs font-bold text-muted-foreground">{z.name}</p>
                    </div>
                    <select
                      value={staffAssignments[z.name] ?? ""}
                      onChange={(e) => assignMutation.mutate({ zoneName: z.name, staffName: e.target.value })}
                      className="w-full text-sm font-semibold bg-white border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                      data-testid={`select-staff-${z.name}`}
                    >
                      <option value="">— Unassigned —</option>
                      {staffNames.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* System Info */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="font-bold text-base mb-4">System Status</h3>
              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                {[
                  { label: "Active Cameras",    value: `${cameras.length} / ${cameras.length}`,       ok: true  },
                  { label: "Defined Zones",     value: `${zones.length} configured`,                  ok: true  },
                  { label: "Total Reports",     value: `${reports.length} available`,                 ok: true  },
                  { label: "Simulation State",  value: simState?.isActive ? `ON – ${simState.scenario}` : "OFF", ok: !simState?.isActive },
                  { label: "Snapshots Loaded",  value: `${snapshots.length} hourly records`,          ok: snapshots.length > 0 },
                  { label: "Backend",           value: "Connected",                                   ok: true  },
                ].map((s) => (
                  <div key={s.label} className="flex items-center gap-3 p-3 rounded-xl border border-border/50 bg-secondary/10">
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.ok ? "bg-emerald-500" : "bg-amber-500"}`} />
                    <div>
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                      <p className="font-bold text-xs">{s.value}</p>
                    </div>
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
