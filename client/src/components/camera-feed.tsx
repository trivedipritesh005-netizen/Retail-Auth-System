import { useState, useEffect, useRef, useCallback } from "react";
import { Users, Eye, Cpu, Move } from "lucide-react";

// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
const W = 400;
const H = 225;
const BOX_W = 16;
const BOX_H = 28;
const TRAIL_LEN = 10;

const COLORS = [
  "#60a5fa","#34d399","#fbbf24","#f87171","#a78bfa",
  "#f472b6","#38bdf8","#4ade80","#fb923c","#e879f9",
  "#a3e635","#2dd4bf","#818cf8","#fb7185","#facc15",
];

type Scenario  = "normal" | "rush" | "queue";
type ZoneType  = "entrance" | "aisle" | "checkout" | "clothing" | "food";

// How many people to show per zone × scenario
const DENSITY: Record<ZoneType, Record<Scenario, number>> = {
  entrance: { normal: 4,  rush: 20, queue: 6  },
  aisle:    { normal: 5,  rush: 18, queue: 8  },
  checkout: { normal: 3,  rush: 12, queue: 15 },
  clothing: { normal: 3,  rush: 16, queue: 4  },
  food:     { normal: 5,  rush: 18, queue: 7  },
};

// Walking speed (px per frame at ~60 fps)
const SPEED: Record<Scenario, number> = {
  normal: 0.65,
  rush:   1.80,
  queue:  0.22,
};

// Queue column — checkout zone
const Q_X      = W * 0.50;   // horizontal centre of queue
const Q_TOP_Y  = H * 0.82;   // front of queue (lowest slot)
const Q_GAP    = H * 0.078;  // vertical gap between slots

// ═══════════════════════════════════════════════════════
//  TYPES
// ═══════════════════════════════════════════════════════
interface SimPerson {
  id:         number;
  x: number;  y: number;   // current centre
  tx: number; ty: number;  // current target
  speed:      number;
  color:      string;
  pause:      number;      // frames to stand still
  qSlot:      number | null;
  trail:      { x: number; y: number }[];
  opacity:    number;      // 0 → 1 fade-in
}

// ═══════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════
let _uid = 1;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function getZoneType(title: string): ZoneType {
  const t = title.toLowerCase();
  if (t.includes("entrance") || t.includes("entry"))   return "entrance";
  if (t.includes("checkout") || t.includes("register")) return "checkout";
  if (t.includes("cloth") || t.includes("apparel"))    return "clothing";
  if (t.includes("food")  || t.includes("grocery"))   return "food";
  return "aisle";
}

// Pick a random wandering target inside the canvas
function roamTarget(zt: ZoneType): { tx: number; ty: number } {
  const pad = 20;
  switch (zt) {
    case "entrance":
      return { tx: rnd(pad, W - pad), ty: rnd(H * 0.05, H * 0.70) };
    case "checkout":
      return { tx: rnd(pad, W - pad), ty: rnd(H * 0.25, H * 0.85) };
    default:
      return { tx: rnd(pad, W - pad), ty: rnd(pad, H - pad) };
  }
}

// Target for a specific queue slot (0 = front / register)
function queueTarget(slot: number): { tx: number; ty: number } {
  return { tx: Q_X + rnd(-5, 5), ty: Q_TOP_Y - slot * Q_GAP };
}

// Spawn a brand-new person
function spawn(zt: ZoneType, sc: Scenario, qSlot?: number): SimPerson {
  const id    = _uid++;
  const color = COLORS[(id - 1) % COLORS.length];
  const speed = SPEED[sc] * rnd(0.7, 1.3);

  // Start position: on-screen so they're instantly visible
  let x = rnd(BOX_W, W - BOX_W);
  let y = rnd(BOX_H, H - BOX_H);

  // Entrance: spawn from the bottom edge
  if (zt === "entrance" && qSlot === undefined) {
    x = rnd(W * 0.25, W * 0.75);
    y = H + BOX_H * 0.5;
  }

  // Queue person: start just above canvas, walk to slot
  if (qSlot !== undefined) {
    x = Q_X + rnd(-15, 15);
    y = -BOX_H;
  }

  const target = qSlot !== undefined ? queueTarget(qSlot) : roamTarget(zt);

  return {
    id, x, y, color, speed,
    tx: target.tx, ty: target.ty,
    pause: 0,
    qSlot: qSlot ?? null,
    trail: [],
    opacity: 0,
  };
}

// ═══════════════════════════════════════════════════════
//  SIMULATION STEP (one frame per person)
// ═══════════════════════════════════════════════════════
function stepPerson(p: SimPerson, zt: ZoneType, sc: Scenario, frame: number): SimPerson {
  // Fade in
  const opacity = Math.min(1, p.opacity + 0.06);

  // Paused (dwell time / queue waiting)
  if (p.pause > 0) {
    const jx = Math.sin(frame * 0.09 + p.id) * 0.35;
    return { ...p, opacity, pause: p.pause - 1, x: p.x + jx };
  }

  const dx = p.tx - p.x;
  const dy = p.ty - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 3.5) {
    // Arrived — decide next target
    if (p.qSlot !== null) {
      // Queued: freeze at slot
      return { ...p, opacity, pause: 9999 };
    }
    const next  = roamTarget(zt);
    const pause = sc === "rush"
      ? Math.floor(rnd(5,  30))
      : sc === "queue"
      ? Math.floor(rnd(60, 180))
      : Math.floor(rnd(20, 100));

    const trail = [...p.trail, { x: p.x, y: p.y }].slice(-TRAIL_LEN);
    return { ...p, opacity, tx: next.tx, ty: next.ty, pause, trail };
  }

  // Move toward target with jitter
  const nx = dx / dist;
  const ny = dy / dist;
  const jx = Math.sin(frame * 0.08 + p.id * 1.3) * (sc === "rush" ? 1.6 : 0.6);
  const jy = Math.cos(frame * 0.11 + p.id * 0.9) * (sc === "rush" ? 0.9 : 0.3);
  const trail = frame % 4 === 0
    ? [...p.trail, { x: p.x, y: p.y }].slice(-TRAIL_LEN)
    : p.trail;

  return {
    ...p, opacity,
    x: p.x + nx * p.speed + jx,
    y: p.y + ny * p.speed + jy,
    trail,
  };
}

// ═══════════════════════════════════════════════════════
//  CANVAS DRAW
// ═══════════════════════════════════════════════════════
function drawCanvas(
  ctx:          CanvasRenderingContext2D,
  people:       SimPerson[],
  aiView:       boolean,
  showPaths:    boolean,
  sc:           Scenario,
  simMode:      boolean,
  timeFilter:   string,
  zt:           ZoneType,
  frame:        number,
) {
  // ── Background ───────────────────────────────────────
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0d1117");
  grad.addColorStop(1, "#161b22");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = "rgba(255,255,255,0.028)";
  ctx.lineWidth = 0.5;
  for (let gx = 0; gx < W; gx += 50) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 50) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  // ── Zone overlay (AI only) ────────────────────────────
  if (aiView) {
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(96,165,250,0.4)";
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 8, W - 20, H - 16);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(96,165,250,0.85)";
    ctx.font = "bold 9px monospace";
    ctx.fillText(zt.toUpperCase(), 14, 20);

    // Queue guide line in checkout
    if (zt === "checkout" && sc === "queue") {
      ctx.strokeStyle = "rgba(245,158,11,0.25)";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(Q_X, Q_TOP_Y + 5);
      ctx.lineTo(Q_X, Q_TOP_Y - 9 * Q_GAP);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }

  // ── People ────────────────────────────────────────────
  for (const p of people) {
    if (p.opacity < 0.03) continue;
    ctx.globalAlpha = p.opacity;

    const bx = p.x - BOX_W / 2;
    const by = p.y - BOX_H / 2;

    if (!aiView) {
      // Raw: grey silhouettes
      ctx.globalAlpha = p.opacity * 0.50;
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.arc(p.x, by + 5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(p.x - 5, by + 11, 10, BOX_H - 14);
    } else {
      // AI: trail
      if (showPaths && p.trail.length > 1) {
        ctx.globalAlpha = p.opacity * 0.45;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (const t of p.trail) ctx.lineTo(t.x, t.y);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = p.opacity;
      }

      // Box tint fill
      ctx.globalAlpha = p.opacity * 0.12;
      ctx.fillStyle = p.color;
      ctx.fillRect(bx, by, BOX_W, BOX_H);
      ctx.globalAlpha = p.opacity;

      // Corner brackets
      const cs = 4.5;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      // TL
      ctx.moveTo(bx + cs, by);   ctx.lineTo(bx, by);   ctx.lineTo(bx, by + cs);
      // TR
      ctx.moveTo(bx + BOX_W - cs, by); ctx.lineTo(bx + BOX_W, by); ctx.lineTo(bx + BOX_W, by + cs);
      // BL
      ctx.moveTo(bx, by + BOX_H - cs); ctx.lineTo(bx, by + BOX_H); ctx.lineTo(bx + cs, by + BOX_H);
      // BR
      ctx.moveTo(bx + BOX_W - cs, by + BOX_H); ctx.lineTo(bx + BOX_W, by + BOX_H); ctx.lineTo(bx + BOX_W, by + BOX_H - cs);
      ctx.stroke();

      // Centre dot
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // ID label
      ctx.font = "bold 7px monospace";
      ctx.fillStyle = p.color;
      ctx.fillText(`ID ${p.id}`, bx, by - 2);
    }
  }
  ctx.globalAlpha = 1;

  // ── HUD ──────────────────────────────────────────────
  // REC dot
  const blink = (frame % 60) < 30;
  ctx.fillStyle = blink ? "#ef4444" : "#7f1d1d";
  ctx.beginPath(); ctx.arc(10, 11, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "bold 8px monospace";
  ctx.fillText(simMode ? "SIM" : "LIVE", 18, 15);

  // Timestamp
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = "7px monospace";
  ctx.textAlign = "right";
  ctx.fillText(timeFilter !== "Live" ? timeFilter : new Date().toLocaleTimeString(), W - 6, 13);
  ctx.textAlign = "left";

  // Scenario badge (always shown during simulation)
  if (simMode) {
    const bgClr: Record<Scenario, string> = {
      normal: "rgba(16,185,129,0.88)",
      rush:   "rgba(239,68,68,0.88)",
      queue:  "rgba(245,158,11,0.88)",
    };
    const lbl: Record<Scenario, string> = {
      normal: "NORMAL",
      rush:   "RUSH HOUR",
      queue:  "QUEUE BUILD-UP",
    };
    ctx.font = "bold 8px monospace";
    const tw = ctx.measureText(lbl[sc]).width + 12;
    ctx.fillStyle = bgClr[sc];
    ctx.fillRect(W / 2 - tw / 2, H - 20, tw, 13);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText(lbl[sc], W / 2, H - 10);
    ctx.textAlign = "left";
  }

  // Queue count
  if (zt === "checkout" && sc === "queue" && aiView) {
    const qc = people.filter(p => p.qSlot !== null).length;
    if (qc > 0) {
      ctx.fillStyle = "rgba(245,158,11,0.88)";
      ctx.font = "bold 8px monospace";
      ctx.fillText(`QUEUE: ${qc} waiting`, 10, H - 8);
    }
  }

  // Person count badge (bottom-right)
  const vis = people.filter(p => p.opacity > 0.3).length;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  const badgeW = 50;
  ctx.fillRect(W - badgeW - 4, H - 19, badgeW, 14);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "bold 8px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`\u{1F464} ${vis}`, W - 7, H - 8);
  ctx.textAlign = "left";
}

// ═══════════════════════════════════════════════════════
//  COMPONENT PROPS
// ═══════════════════════════════════════════════════════
interface Zone { id: string; name: string; x: number; y: number; w: number; h: number; color: string; }

interface CameraFeedProps {
  title:                  string;
  zone:                   string;
  count:                  number;
  status:                 "normal" | "warning";
  showMovementPathToggle?: boolean;
  defaultMovementPath?:   boolean;
  showTimeFilter?:        boolean;
  timeFilter?:            string;
  showZones?:             Zone[];
  simulationMode?:        boolean;
  scenario?:              "normal" | "rush" | "queue";
  isAdmin?:               boolean;
  onCountUpdate?:         (count: number) => void;
}

// ═══════════════════════════════════════════════════════
//  COMPONENT
// ═══════════════════════════════════════════════════════
export function CameraFeed({
  title, zone, count, status,
  showMovementPathToggle = false,
  defaultMovementPath    = false,
  timeFilter             = "Live",
  simulationMode         = false,
  scenario               = "normal",
  onCountUpdate,
}: CameraFeedProps) {
  const [aiView,    setAiView]    = useState(false);
  const [showPaths, setShowPaths] = useState(defaultMovementPath);
  const [displayCount, setDisplayCount] = useState(count);

  // ── Stable refs for everything volatile ────────────────
  // Keeping ALL props/state in refs means tick() can have [] deps
  // and will NEVER be recreated → no stale-closure resets.
  const canvasRef       = useRef<HTMLCanvasElement>(null);
  const peopleRef       = useRef<SimPerson[]>([]);
  const frameRef        = useRef(0);
  const rafRef          = useRef(0);

  const aiViewRef       = useRef(aiView);
  const showPathsRef    = useRef(showPaths);
  const scenarioRef     = useRef<Scenario>(scenario as Scenario);
  const simModeRef      = useRef(simulationMode);
  const timeFilterRef   = useRef(timeFilter);
  const countRef        = useRef(count);
  const onCountUpRef    = useRef(onCountUpdate);
  const zoneTypeRef     = useRef<ZoneType>(getZoneType(title));

  // Track prev scenario / simMode to detect true resets
  const prevScRef       = useRef<Scenario>(scenario as Scenario);
  const prevSimRef      = useRef(simulationMode);

  // Keep refs in sync every render (no deps array — always fresh)
  useEffect(() => {
    aiViewRef.current     = aiView;
    showPathsRef.current  = showPaths;
    scenarioRef.current   = scenario as Scenario;
    simModeRef.current    = simulationMode;
    timeFilterRef.current = timeFilter;
    countRef.current      = count;
    onCountUpRef.current  = onCountUpdate;
    zoneTypeRef.current   = getZoneType(title);
  });

  // ── Stable tick — created once, reads everything from refs ──
  const tick = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sc      = scenarioRef.current;
    const simMode = simModeRef.current;
    const zt      = zoneTypeRef.current;
    const frame   = frameRef.current++;

    // Detect scenario / mode change → reset people
    if (sc !== prevScRef.current || simMode !== prevSimRef.current) {
      prevScRef.current  = sc;
      prevSimRef.current = simMode;
      peopleRef.current  = [];
      frameRef.current   = 0;
    }

    const targetCount = simMode
      ? DENSITY[zt][sc]
      : Math.min(countRef.current, 8);

    let people = peopleRef.current;

    // ── Spawn people ───────────────────────────────────────
    const active = people.filter(p => p.opacity >= 0).length;
    // Fast initial fill (every 3 frames), then slow trickle
    const spawnEvery = frame < 90 ? 2 : 22;
    if (active < targetCount && frame % spawnEvery === 0) {
      if (sc === "queue" && zt === "checkout") {
        const usedSlots = new Set(people.filter(p => p.qSlot !== null).map(p => p.qSlot!));
        for (let s = 0; s < 14; s++) {
          if (!usedSlots.has(s)) { people = [...people, spawn(zt, sc, s)]; break; }
        }
      } else {
        people = [...people, spawn(zt, sc)];
      }
    }

    // ── Despawn excess ─────────────────────────────────────
    if (active > targetCount + 2 && frame % 45 === 0) {
      const idx = people.findIndex(p => p.qSlot === null && p.opacity > 0.8);
      if (idx !== -1) {
        const p = people[idx];
        // send off-screen
        people = people.map((x, i) => i === idx
          ? { ...x, tx: x.x + (Math.random() - 0.5) * 80, ty: H + 40, speed: 1.5 }
          : x
        );
      }
    }

    // ── Queue advancement ──────────────────────────────────
    if (zt === "checkout" && sc === "queue" && frame % 340 < 2) {
      const queued = people.filter(p => p.qSlot !== null).sort((a, b) => (a.qSlot! - b.qSlot!));
      if (queued.length > 0) {
        const front = queued[0];
        // Exit front customer
        people = people.map(p => p.id === front.id
          ? { ...p, qSlot: null, tx: p.x + rnd(-20, 20), ty: H + 60, speed: 1.4, pause: 0 }
          : p
        );
        // Everyone else steps forward one slot
        people = people.map(p =>
          p.qSlot !== null && p.qSlot > 0
            ? (() => { const ns = p.qSlot! - 1; const t = queueTarget(ns); return { ...p, qSlot: ns, tx: t.tx, ty: t.ty, pause: 0 }; })()
            : p
        );
      }
    }

    // ── Remove truly off-screen ────────────────────────────
    people = people.filter(p => p.x > -80 && p.x < W + 80 && p.y > -80 && p.y < H + 80);

    // ── Step each person ───────────────────────────────────
    people = people.map(p => stepPerson(p, zt, sc, frame));
    peopleRef.current = people;

    // ── Draw ───────────────────────────────────────────────
    drawCanvas(ctx, people, aiViewRef.current, showPathsRef.current, sc, simMode, timeFilterRef.current, zt, frame);

    // ── Sync display count (every 20 frames) ───────────────
    if (frame % 20 === 0) {
      const live = people.filter(p => p.opacity > 0.35).length;
      setDisplayCount(live);
      onCountUpRef.current?.(live);
    }

    rafRef.current = requestAnimationFrame(tick);
  }, []); // ← empty deps: tick is created ONCE, reads everything via refs

  // ── Start animation on mount, clean up on unmount ──────
  useEffect(() => {
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [tick]);

  const effectiveStatus = displayCount > 14 ? "warning" : status;

  return (
    <div
      className="rounded-2xl overflow-hidden border border-border shadow-sm"
      data-testid={`camera-${zone}`}
    >
      {/* Canvas */}
      <div className="relative" style={{ aspectRatio: "16/9", background: "#0d1117" }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ width: "100%", height: "100%", display: "block" }}
        />

        {/* AI / Raw toggle */}
        <div className="absolute bottom-2 left-2 flex z-10">
          <button
            onClick={() => { setAiView(false); aiViewRef.current = false; }}
            className={`flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-l-full font-bold transition-all ${
              !aiView ? "bg-white text-slate-900 shadow" : "bg-black/55 text-white/55 hover:bg-black/70"
            }`}
            data-testid={`btn-raw-${zone}`}
          >
            <Eye className="w-2.5 h-2.5" />Raw
          </button>
          <button
            onClick={() => { setAiView(true); aiViewRef.current = true; }}
            className={`flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-r-full font-bold transition-all ${
              aiView ? "bg-blue-500 text-white shadow" : "bg-black/55 text-white/55 hover:bg-black/70"
            }`}
            data-testid={`btn-ai-${zone}`}
          >
            <Cpu className="w-2.5 h-2.5" />AI
          </button>
        </div>

        {/* Movement path toggle */}
        {showMovementPathToggle && (
          <button
            onClick={() => { const v = !showPaths; setShowPaths(v); showPathsRef.current = v; }}
            className={`absolute bottom-2 right-2 flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-full font-bold transition-all z-10 ${
              showPaths ? "bg-emerald-500 text-white" : "bg-black/55 text-white/55 hover:bg-black/70"
            }`}
            data-testid={`btn-path-${zone}`}
          >
            <Move className="w-2.5 h-2.5" />Paths
          </button>
        )}
      </div>

      {/* Info bar */}
      <div className="bg-card px-3 py-2 flex items-center justify-between border-t border-border/40">
        <h4 className="font-semibold text-xs truncate mr-2">{title}</h4>
        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold shrink-0 ${
          effectiveStatus === "warning" ? "bg-orange-100 text-orange-700" : "bg-secondary text-secondary-foreground"
        }`}>
          <Users className="w-3 h-3" /> {displayCount}
        </div>
      </div>
    </div>
  );
}
