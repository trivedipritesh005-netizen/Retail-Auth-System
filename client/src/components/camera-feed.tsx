import { useState, useEffect, useRef } from "react";
import { Users, Maximize2, Eye, Cpu, Move } from "lucide-react";

interface Person {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  pathX: number[];
  pathY: number[];
  color: string;
}

interface Zone {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

interface CameraFeedProps {
  title: string;
  zone: string;
  count: number;
  status: "normal" | "warning";
  showMovementPathToggle?: boolean;
  defaultMovementPath?: boolean;
  showTimeFilter?: boolean;
  timeFilter?: string;
  showZones?: Zone[];
  simulationMode?: boolean;
  scenario?: "normal" | "rush" | "queue";
  isAdmin?: boolean;
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

function generatePeople(count: number, scenario: string): Person[] {
  const people: Person[] = [];
  const n = Math.min(count, 8);
  for (let i = 0; i < n; i++) {
    const x = 10 + Math.random() * 70;
    const y = 10 + Math.random() * 70;
    const pathLen = 5;
    const pathX = Array.from({ length: pathLen }, (_, k) => x + (k - pathLen / 2) * 4 + Math.random() * 3);
    const pathY = Array.from({ length: pathLen }, (_, k) => y + (k - pathLen / 2) * 2 + Math.random() * 3);
    people.push({
      id: i + 1,
      x,
      y,
      w: 8 + Math.random() * 4,
      h: 14 + Math.random() * 6,
      pathX,
      pathY,
      color: COLORS[i % COLORS.length],
    });
  }
  return people;
}

export function CameraFeed({
  title,
  zone,
  count,
  status,
  showMovementPathToggle = false,
  defaultMovementPath = false,
  showTimeFilter = false,
  timeFilter = "Live",
  showZones = [],
  simulationMode = false,
  scenario = "normal",
  isAdmin = false,
}: CameraFeedProps) {
  const [aiView, setAiView] = useState(false);
  const [movementPath, setMovementPath] = useState(defaultMovementPath);
  const [people] = useState<Person[]>(() => generatePeople(count, scenario));

  const effectiveCount =
    scenario === "rush" ? Math.floor(count * 1.8) : scenario === "queue" ? Math.floor(count * 1.4) : count;

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm group" data-testid={`camera-${zone}`}>
      {/* Camera View */}
      <div className="aspect-video bg-slate-900 relative overflow-hidden">
        {/* Background noise texture */}
        <div className="absolute inset-0 opacity-5 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiLz48cmVjdCB3aWR0aD0iMSIgaGVpZ2h0PSIxIiBmaWxsPSIjMDAwIi8+PC9zdmc+')]" />

        {/* AI View Overlays */}
        {aiView ? (
          <div className="absolute inset-0">
            {/* Zone labels */}
            {showZones.map((z) => (
              <div
                key={z.id}
                className="absolute border-2 rounded"
                style={{
                  left: `${z.x}%`,
                  top: `${z.y}%`,
                  width: `${z.w}%`,
                  height: `${z.h}%`,
                  borderColor: z.color,
                }}
              >
                <span
                  className="absolute -top-5 left-0 text-[9px] font-bold px-1 rounded"
                  style={{ background: z.color, color: "#fff" }}
                >
                  {z.name}
                </span>
              </div>
            ))}

            {/* Default zone label if no zones provided */}
            {showZones.length === 0 && (
              <div className="absolute border border-dashed border-cyan-400/60 rounded-sm" style={{ left: "5%", top: "5%", width: "90%", height: "85%" }}>
                <span className="absolute -top-4 left-1 text-[9px] font-bold text-cyan-400 bg-slate-900/70 px-1 rounded">{zone}</span>
              </div>
            )}

            {/* Movement paths */}
            {movementPath &&
              people.map((p) => (
                <svg key={`path-${p.id}`} className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 100 100">
                  <polyline
                    points={p.pathX.map((x, i) => `${x},${p.pathY[i]}`).join(" ")}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="0.5"
                    strokeOpacity="0.6"
                    strokeDasharray="1,0.5"
                  />
                </svg>
              ))}

            {/* Bounding boxes + IDs */}
            {people.slice(0, effectiveCount).map((p) => (
              <div
                key={p.id}
                className="absolute"
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` }}
              >
                <div
                  className="w-full h-full border rounded-sm"
                  style={{ borderColor: p.color, borderWidth: "1.5px" }}
                />
                <span
                  className="absolute -top-3 left-0 text-[8px] font-bold px-0.5 rounded"
                  style={{ background: p.color, color: "#fff" }}
                >
                  ID {p.id}
                </span>
              </div>
            ))}

            {/* Queue indicator if zone C */}
            {(zone.toLowerCase().includes("checkout") || scenario === "queue") && (
              <div className="absolute bottom-8 left-2 bg-yellow-500/90 text-black text-[9px] font-bold px-2 py-0.5 rounded-full">
                Queue: {scenario === "queue" ? "8 persons" : "3 persons"}
              </div>
            )}
          </div>
        ) : (
          /* Raw view - silhouettes */
          <div className="absolute inset-0 flex flex-wrap gap-3 p-6 items-end justify-start opacity-25">
            {Array.from({ length: Math.min(effectiveCount, 8) }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <div className="w-5 h-5 bg-white/60 rounded-full" />
                <div className="w-4 h-7 bg-white/60 rounded-sm" />
              </div>
            ))}
          </div>
        )}

        {/* Top bar */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_6px_rgba(239,68,68,1)]" />
          <span className="text-[9px] font-mono font-bold text-white/90">{simulationMode ? "SIM" : "LIVE"}</span>
        </div>
        <div className="absolute top-2 right-2 text-[9px] font-mono text-white/60 z-10">
          {timeFilter !== "Live" ? timeFilter : new Date().toLocaleTimeString()}
        </div>

        {/* AI/Raw Toggle */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1 z-10">
          <button
            onClick={() => setAiView(false)}
            className={`text-[9px] px-2 py-0.5 rounded-l-full font-bold transition-colors ${
              !aiView ? "bg-white text-slate-900" : "bg-black/50 text-white/60 hover:bg-black/70"
            }`}
            data-testid={`btn-raw-${zone}`}
          >
            <Eye className="w-2.5 h-2.5 inline mr-0.5" />Raw
          </button>
          <button
            onClick={() => setAiView(true)}
            className={`text-[9px] px-2 py-0.5 rounded-r-full font-bold transition-colors ${
              aiView ? "bg-primary text-white" : "bg-black/50 text-white/60 hover:bg-black/70"
            }`}
            data-testid={`btn-ai-${zone}`}
          >
            <Cpu className="w-2.5 h-2.5 inline mr-0.5" />AI
          </button>
        </div>

        {/* Movement path toggle */}
        {showMovementPathToggle && (
          <button
            onClick={() => setMovementPath(!movementPath)}
            className={`absolute bottom-2 right-2 text-[9px] px-2 py-0.5 rounded-full font-bold transition-colors z-10 flex items-center gap-0.5 ${
              movementPath ? "bg-emerald-500 text-white" : "bg-black/50 text-white/60 hover:bg-black/70"
            }`}
            data-testid={`btn-path-${zone}`}
          >
            <Move className="w-2.5 h-2.5" />Paths
          </button>
        )}
      </div>

      {/* Info bar */}
      <div className="bg-card p-2.5 flex items-center justify-between">
        <h4 className="font-semibold text-xs truncate">{title}</h4>
        <div
          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${
            status === "warning" ? "bg-orange-100 text-orange-700" : "bg-secondary text-secondary-foreground"
          }`}
        >
          <Users className="w-3 h-3" /> {effectiveCount}
        </div>
      </div>
    </div>
  );
}
