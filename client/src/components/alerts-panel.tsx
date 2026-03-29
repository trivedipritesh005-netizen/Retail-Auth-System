import { useState, useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, Info, Bell, BellOff, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type Severity = "low" | "medium" | "high";

interface Alert {
  id: number;
  title: string;
  desc: string;
  severity: Severity;
  timestamp: Date;
  acknowledged: boolean;
  assignedStaff?: string;
  escalated?: boolean;
}

function generateAlerts(role: string, scenario: string): Alert[] {
  const now = new Date();
  const base: Alert[] = [
    {
      id: 1,
      title: "Crowd forming at Electronics",
      desc: "Zone B density exceeded threshold. Staff assistance recommended.",
      severity: "high",
      timestamp: new Date(now.getTime() - 60000),
      acknowledged: false,
      assignedStaff: "John D.",
    },
    {
      id: 2,
      title: "Checkout queue building",
      desc: "Queue exceeds 5 persons at Zone C. Consider opening another register.",
      severity: "medium",
      timestamp: new Date(now.getTime() - 5 * 60000),
      acknowledged: false,
      assignedStaff: "Sarah M.",
    },
    {
      id: 3,
      title: "Spill detected – Aisle 4",
      desc: "Maintenance required immediately in Zone D.",
      severity: "high",
      timestamp: new Date(now.getTime() - 12 * 60000),
      acknowledged: false,
    },
    {
      id: 4,
      title: "Low stock – Shelf 3B",
      desc: "Product inventory low in Zone A. Restocking recommended.",
      severity: "low",
      timestamp: new Date(now.getTime() - 20 * 60000),
      acknowledged: true,
    },
    {
      id: 5,
      title: "Entrance flow normalised",
      desc: "Main entrance traffic returned to normal levels.",
      severity: "low",
      timestamp: new Date(now.getTime() - 30 * 60000),
      acknowledged: true,
    },
  ];

  if (scenario === "rush") {
    base.unshift({
      id: 0,
      title: "RUSH HOUR – High traffic detected",
      desc: "Store-wide occupancy at 87%. All staff on standby.",
      severity: "high",
      timestamp: new Date(),
      acknowledged: false,
    });
  }

  if (scenario === "queue") {
    base.unshift({
      id: 6,
      title: "Critical queue build-up",
      desc: "Checkout queue exceeds 15 persons. Open all available registers immediately.",
      severity: "high",
      timestamp: new Date(),
      acknowledged: false,
    });
  }

  return base;
}

function timeAgo(date: Date): string {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

const severityConfig = {
  high: {
    bg: "bg-red-50 border-red-200",
    text: "text-red-800",
    badge: "bg-red-500 text-white",
    icon: "text-red-500",
    label: "HIGH",
  },
  medium: {
    bg: "bg-yellow-50 border-yellow-200",
    text: "text-yellow-900",
    badge: "bg-yellow-400 text-yellow-900",
    icon: "text-yellow-500",
    label: "MED",
  },
  low: {
    bg: "bg-green-50 border-green-200",
    text: "text-green-900",
    badge: "bg-green-400 text-white",
    icon: "text-green-500",
    label: "LOW",
  },
};

interface AlertsPanelProps {
  role: "admin" | "staff";
  scenario?: "normal" | "rush" | "queue";
  assignedZone?: string;
  compact?: boolean;
}

export function AlertsPanel({ role, scenario = "normal", assignedZone, compact = false }: AlertsPanelProps) {
  const [alerts, setAlerts] = useState<Alert[]>(() => generateAlerts(role, scenario));
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [filter, setFilter] = useState<Severity | "all">("all");
  const audioRef = useRef<boolean>(false);

  // Update alerts when scenario changes
  useEffect(() => {
    setAlerts(generateAlerts(role, scenario));
  }, [scenario, role]);

  // Auto-escalate unacknowledged high alerts after 30s
  useEffect(() => {
    const timer = setInterval(() => {
      setAlerts((prev) =>
        prev.map((a) =>
          !a.acknowledged && a.severity === "high" && Date.now() - a.timestamp.getTime() > 30000
            ? { ...a, escalated: true }
            : a
        )
      );
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const acknowledge = (id: number) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true, escalated: false } : a))
    );
  };

  const filteredAlerts =
    assignedZone
      ? alerts.filter((a) => !assignedZone || a.assignedStaff || a.severity === "high")
      : filter === "all"
      ? alerts
      : alerts.filter((a) => a.severity === filter);

  const unacknowledgedHigh = alerts.filter((a) => !a.acknowledged && a.severity === "high").length;

  return (
    <div className="flex flex-col h-full">
      {/* Panel Header */}
      <div className={`${compact ? "p-3" : "p-4"} border-b border-border bg-secondary/30 flex justify-between items-center shrink-0`}>
        <h3 className="font-bold flex items-center gap-2 text-sm">
          <AlertTriangle className="w-4 h-4 text-orange-500" />
          Activity Alerts
          {unacknowledgedHigh > 0 && (
            <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded-full animate-pulse font-bold">
              {unacknowledgedHigh} HIGH
            </span>
          )}
        </h3>
        <div className="flex items-center gap-1">
          {role === "staff" && (
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-1 rounded-md transition-colors ${soundEnabled ? "text-primary" : "text-muted-foreground"}`}
              title={soundEnabled ? "Mute alerts" : "Enable sound alerts"}
              data-testid="btn-sound-toggle"
            >
              {soundEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Severity filter tabs */}
      {!compact && (
        <div className="flex gap-1 px-3 pt-2 pb-1 shrink-0 border-b border-border/50">
          {(["all", "high", "medium", "low"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold capitalize transition-colors ${
                filter === f ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:bg-secondary/80"
              }`}
              data-testid={`btn-filter-${f}`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* Alerts List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence>
          {filteredAlerts.map((alert) => {
            const cfg = severityConfig[alert.severity];
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className={`p-3 rounded-xl border ${cfg.bg} ${cfg.text} relative overflow-hidden ${
                  alert.escalated ? "ring-2 ring-red-500 ring-offset-1" : ""
                }`}
                data-testid={`alert-${alert.id}`}
              >
                {/* Escalated banner */}
                {alert.escalated && !alert.acknowledged && (
                  <div className="absolute top-0 left-0 right-0 bg-red-500 text-white text-[9px] font-bold text-center py-0.5 flex items-center justify-center gap-1">
                    <Clock className="w-2.5 h-2.5" /> AUTO-ESCALATED – Immediate action required
                  </div>
                )}

                <div className={`flex justify-between items-start ${alert.escalated && !alert.acknowledged ? "mt-4" : ""}`}>
                  <div className="flex items-start gap-2 flex-1">
                    {alert.severity === "low" ? (
                      <Info className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cfg.icon}`} />
                    ) : (
                      <AlertTriangle className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cfg.icon}`} />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-bold text-xs">{alert.title}</h4>
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${cfg.badge}`}>
                          {cfg.label}
                        </span>
                        {alert.acknowledged && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-600">
                            RESOLVED
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5 leading-relaxed">{alert.desc}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px] opacity-60">{timeAgo(alert.timestamp)}</span>
                        {alert.assignedStaff && (
                          <span className="text-[9px] font-semibold opacity-70">→ {alert.assignedStaff}</span>
                        )}
                      </div>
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
