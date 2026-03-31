import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Info, Bell, BellOff, Clock, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";

type Severity = "low" | "medium" | "high";
type Scenario = "normal" | "rush" | "queue";

interface Alert {
  id: number;
  backendId?: number;   // set when alert originated from the backend API
  title: string;
  desc: string;
  severity: Severity;
  timestamp: Date;
  acknowledged: boolean;
  assignedStaff?: string;
  escalated?: boolean;
  zone?: string;
}

interface BackendAlert {
  id: number;
  title: string;
  description: string;
  severity: string;
  zoneName: string | null;
  assignedStaff: string | null;
  acknowledged: boolean;
  resolved: boolean;
  escalated: boolean;
  createdAt: string;
}

// ── Scenario-specific alert pools ─────────────────────────────────────
const ALERT_POOLS: Record<Scenario, Omit<Alert, "id" | "timestamp" | "acknowledged" | "escalated">[]> = {
  normal: [
    { title: "Low stock – Shelf 3B", desc: "Product inventory low in Zone A. Restocking recommended.", severity: "low", zone: "Zone A" },
    { title: "Entrance flow normal", desc: "All customer entry/exit points operating within normal thresholds.", severity: "low", zone: "Zone A" },
    { title: "Checkout wait < 2 min", desc: "Checkout queue is minimal. No action required.", severity: "low", zone: "Zone C", assignedStaff: "Sarah M." },
    { title: "Zone D occupancy low", desc: "Back aisle has low footfall. Consider redirect signage.", severity: "low", zone: "Zone D" },
  ],
  rush: [
    { title: "RUSH HOUR – High traffic", desc: "Store-wide occupancy at 87%. All staff on standby immediately.", severity: "high", zone: "All Zones" },
    { title: "Crowd forming – Electronics", desc: "Zone B density exceeded threshold. Staff assistance recommended.", severity: "high", zone: "Zone B", assignedStaff: "John D." },
    { title: "Entrance bottleneck", desc: "Entry congestion detected. Open secondary entrance doors.", severity: "high", zone: "Zone A" },
    { title: "Checkout queues building", desc: "Average wait time 8 min. Open all available registers.", severity: "medium", zone: "Zone C", assignedStaff: "Sarah M." },
    { title: "Food section overcrowded", desc: "Zone F density at 78% capacity. Monitor closely.", severity: "medium", zone: "Zone F" },
    { title: "Staff assistance needed – Zone B", desc: "Customer assistance requests detected in electronics zone.", severity: "medium", zone: "Zone B", assignedStaff: "Mike R." },
    { title: "Parking lot nearing capacity", desc: "Parking at 90%. Update external signage.", severity: "low" },
  ],
  queue: [
    { title: "Critical queue build-up", desc: "Checkout queue exceeds 15 persons. Open all registers immediately.", severity: "high", zone: "Zone C", assignedStaff: "Sarah M." },
    { title: "Queue spilling into aisle", desc: "Checkout line extends into Zone B aisle. Re-route customers.", severity: "high", zone: "Zone B" },
    { title: "Register 2 breakdown", desc: "POS system unresponsive at register 2. IT support notified.", severity: "high", zone: "Zone C" },
    { title: "Dwell time elevated", desc: "Average customer dwell time +40% above normal.", severity: "medium", zone: "Zone C", assignedStaff: "Sarah M." },
    { title: "Express lane threshold", desc: "Express checkout lane now has 7 customers. Consider limits.", severity: "medium", zone: "Zone C" },
    { title: "Crowd building at registers", desc: "Customers gathering near unmanned registers. Staff needed.", severity: "medium", zone: "Zone C", assignedStaff: "Lisa K." },
    { title: "Low stock – Zone F shelves", desc: "High-demand items running low due to elevated traffic.", severity: "low", zone: "Zone F" },
  ],
};

// Generate initial alerts for a scenario
let _nextAlertId = 100;
function buildAlerts(scenario: Scenario): Alert[] {
  const pool = ALERT_POOLS[scenario];
  const now = new Date();
  return pool.map((a, i) => ({
    ...a,
    id: _nextAlertId++,
    timestamp: new Date(now.getTime() - i * 90000 + Math.random() * 30000),
    acknowledged: i >= Math.floor(pool.length * 0.6),  // top ~40% unacknowledged
    escalated: false,
  }));
}

function timeAgo(date: Date): string {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 30) return "Just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

const SEV_CFG = {
  high: {
    bg: "bg-red-50 border-red-200",
    text: "text-red-900",
    badge: "bg-red-500 text-white",
    icon: "text-red-500",
    label: "HIGH",
    ring: "ring-red-500",
  },
  medium: {
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-900",
    badge: "bg-amber-400 text-amber-900",
    icon: "text-amber-500",
    label: "MED",
    ring: "ring-amber-400",
  },
  low: {
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-900",
    badge: "bg-emerald-400 text-white",
    icon: "text-emerald-500",
    label: "LOW",
    ring: "",
  },
};

interface AlertsPanelProps {
  role: "admin" | "staff";
  scenario?: Scenario;
  assignedZone?: string;
  compact?: boolean;
}

function backendToLocal(ba: BackendAlert): Alert {
  return {
    id:            _nextAlertId++,
    backendId:     ba.id,
    title:         ba.title,
    desc:          ba.description,
    severity:      (ba.severity as Severity) || "low",
    timestamp:     new Date(ba.createdAt),
    acknowledged:  ba.acknowledged || ba.resolved,
    escalated:     ba.escalated,
    zone:          ba.zoneName ?? undefined,
    assignedStaff: ba.assignedStaff ?? undefined,
  };
}

export function AlertsPanel({ role, scenario = "normal", assignedZone, compact = false }: AlertsPanelProps) {
  const [alerts, setAlerts]       = useState<Alert[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [filter, setFilter]       = useState<Severity | "all">("all");
  const prevScenarioRef           = useRef(scenario);
  const backendSeedDoneRef        = useRef(false);

  // Load real alerts from backend
  const { data: backendAlerts } = useQuery<BackendAlert[]>({ queryKey: ["/api/alerts"] });

  // Persist acknowledge to backend
  const ackMutation = useMutation({
    mutationFn: (backendId: number) => apiRequest("PATCH", `/api/alerts/${backendId}/acknowledge`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/alerts"] }),
  });

  // Seed alerts once backend data arrives
  useEffect(() => {
    if (!backendAlerts || backendSeedDoneRef.current) return;
    backendSeedDoneRef.current = true;
    if (scenario === "normal") {
      // Merge backend data with the local pool for normal scenario
      const fromBackend = backendAlerts.filter(a => !a.resolved).map(backendToLocal);
      setAlerts(fromBackend.length > 0 ? fromBackend : buildAlerts("normal"));
    } else {
      setAlerts(buildAlerts(scenario));
    }
  }, [backendAlerts, scenario]);

  // Initial local build if backend is slow
  useEffect(() => {
    if (!backendSeedDoneRef.current) setAlerts(buildAlerts(scenario));
  }, []); // eslint-disable-line

  // Rebuild alerts whenever scenario changes
  useEffect(() => {
    if (prevScenarioRef.current !== scenario) {
      prevScenarioRef.current = scenario;
      backendSeedDoneRef.current = false;
      if (scenario === "normal" && backendAlerts) {
        const fromBackend = backendAlerts.filter(a => !a.resolved).map(backendToLocal);
        setAlerts(fromBackend.length > 0 ? fromBackend : buildAlerts("normal"));
      } else {
        setAlerts(buildAlerts(scenario));
      }
      setFilter("all");
    }
  }, [scenario, backendAlerts]);

  // Auto-inject new live alerts over time in rush/queue
  useEffect(() => {
    if (scenario === "normal") return;
    const pool = ALERT_POOLS[scenario];
    const timer = setInterval(() => {
      setAlerts(prev => {
        if (prev.filter(a => !a.acknowledged).length >= 8) return prev;
        const candidate = pool[Math.floor(Math.random() * pool.length)];
        const already = prev.find(a => a.title === candidate.title && !a.acknowledged);
        if (already) return prev;
        const newAlert: Alert = {
          ...candidate,
          id: _nextAlertId++,
          timestamp: new Date(),
          acknowledged: false,
          escalated: false,
        };
        return [newAlert, ...prev].slice(0, 16);
      });
    }, scenario === "rush" ? 15000 : 20000);
    return () => clearInterval(timer);
  }, [scenario]);

  // Auto-escalate unacknowledged HIGH alerts after 30s
  useEffect(() => {
    const timer = setInterval(() => {
      setAlerts(prev =>
        prev.map(a =>
          !a.acknowledged && a.severity === "high" && Date.now() - a.timestamp.getTime() > 30000
            ? { ...a, escalated: true }
            : a
        )
      );
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const acknowledge = (id: number) => {
    setAlerts(prev => prev.map(a => {
      if (a.id !== id) return a;
      if (a.backendId) ackMutation.mutate(a.backendId);
      return { ...a, acknowledged: true, escalated: false };
    }));
  };

  const filteredAlerts = (() => {
    let list = filter === "all" ? alerts : alerts.filter(a => a.severity === filter);
    if (assignedZone) {
      list = list.filter(a => !a.zone || a.zone === assignedZone || a.severity === "high");
    }
    return list;
  })();

  const unackedHigh = alerts.filter(a => !a.acknowledged && a.severity === "high").length;
  const unackedMed  = alerts.filter(a => !a.acknowledged && a.severity === "medium").length;

  const scenarioBadgeColors: Record<Scenario, string> = {
    normal: "bg-emerald-100 text-emerald-700 border-emerald-200",
    rush: "bg-red-100 text-red-700 border-red-200 animate-pulse",
    queue: "bg-amber-100 text-amber-700 border-amber-200 animate-pulse",
  };
  const scenarioLabels: Record<Scenario, string> = {
    normal: "Normal",
    rush: "Rush Hour",
    queue: "Queue Build-Up",
  };

  return (
    <div className="flex flex-col h-full">
      {/* ── Header ── */}
      <div className={`${compact ? "p-3" : "p-4"} border-b border-border bg-secondary/30 flex justify-between items-center shrink-0`}>
        <h3 className="font-bold flex items-center gap-2 text-sm">
          <AlertTriangle className="w-4 h-4 text-orange-500" />
          Activity Alerts
          {unackedHigh > 0 && (
            <span className="text-[9px] bg-red-500 text-white px-1.5 py-0.5 rounded-full animate-pulse font-bold">
              {unackedHigh} HIGH
            </span>
          )}
          {unackedMed > 0 && unackedHigh === 0 && (
            <span className="text-[9px] bg-amber-400 text-amber-900 px-1.5 py-0.5 rounded-full font-bold">
              {unackedMed} MED
            </span>
          )}
        </h3>
        <div className="flex items-center gap-1.5">
          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${scenarioBadgeColors[scenario]}`}>
            {scenarioLabels[scenario]}
          </span>
          {role === "staff" && (
            <button
              onClick={() => setSoundEnabled(v => !v)}
              className={`p-1 rounded-md transition-colors ${soundEnabled ? "text-primary" : "text-muted-foreground"}`}
              title={soundEnabled ? "Mute alerts" : "Enable sound"}
              data-testid="btn-sound-toggle"
            >
              {soundEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* ── Severity filter ── */}
      {!compact && (
        <div className="flex gap-1 px-3 pt-2 pb-1.5 shrink-0 border-b border-border/40 overflow-x-auto">
          {(["all", "high", "medium", "low"] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold capitalize transition-colors whitespace-nowrap ${
                filter === f ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:bg-secondary/80"
              }`}
              data-testid={`btn-filter-${f}`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* ── Alerts list ── */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence initial={false}>
          {filteredAlerts.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-xs">
              <CheckCircle2 className="w-6 h-6 mx-auto mb-2 text-emerald-500" />
              No alerts for this filter.
            </div>
          )}
          {filteredAlerts.map(alert => {
            const cfg = SEV_CFG[alert.severity];
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className={`p-3 rounded-xl border ${cfg.bg} ${cfg.text} relative overflow-hidden ${
                  alert.escalated && !alert.acknowledged ? `ring-2 ${cfg.ring} ring-offset-1` : ""
                }`}
                data-testid={`alert-${alert.id}`}
              >
                {/* Escalated banner */}
                {alert.escalated && !alert.acknowledged && (
                  <div className="absolute top-0 left-0 right-0 bg-red-500 text-white text-[8px] font-bold text-center py-0.5 flex items-center justify-center gap-1">
                    <Clock className="w-2.5 h-2.5" />
                    AUTO-ESCALATED – Immediate action required
                  </div>
                )}

                <div className={`flex items-start gap-2 ${alert.escalated && !alert.acknowledged ? "mt-4" : ""}`}>
                  {alert.severity === "low"
                    ? <Info className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cfg.icon}`} />
                    : <AlertTriangle className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cfg.icon}`} />
                  }
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                      <h4 className="font-bold text-xs leading-tight">{alert.title}</h4>
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${cfg.badge}`}>
                        {cfg.label}
                      </span>
                      {alert.acknowledged && (
                        <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 shrink-0">
                          RESOLVED
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] opacity-80 leading-relaxed">{alert.desc}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[9px] opacity-55">{timeAgo(alert.timestamp)}</span>
                      {alert.zone && (
                        <span className="text-[9px] font-semibold opacity-65">{alert.zone}</span>
                      )}
                      {alert.assignedStaff && (
                        <span className="text-[9px] font-semibold opacity-70">→ {alert.assignedStaff}</span>
                      )}
                    </div>
                  </div>
                </div>

                {!alert.acknowledged && (alert.severity === "high" || alert.severity === "medium") && (
                  <button
                    onClick={() => acknowledge(alert.id)}
                    className="mt-2 text-[10px] font-bold bg-white/60 hover:bg-white/90 px-3 py-1 rounded-lg transition-colors w-full border border-black/5 flex items-center justify-center gap-1"
                    data-testid={`btn-acknowledge-${alert.id}`}
                  >
                    <CheckCircle2 className="w-3 h-3" /> Acknowledge & Resolve
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
