import { useState, useEffect, useRef, useCallback } from "react";
import { Users, Eye, Cpu, Move } from "lucide-react";

// ── Simulation constants ────────────────────────────────────────────────
const W = 400;   // simulation canvas width  (px)
const H = 225;   // simulation canvas height (px)
const TRAIL_MAX = 14;
const COLORS = [
  "#60a5fa","#34d399","#fbbf24","#f87171","#a78bfa",
  "#f472b6","#38bdf8","#4ade80","#fb923c","#e879f9",
  "#a3e635","#2dd4bf","#818cf8","#fb7185","#facc15",
];

// ── Types ───────────────────────────────────────────────────────────────
type ZoneType = "entrance" | "aisle" | "checkout" | "clothing" | "food";
type Scenario = "normal" | "rush" | "queue";

interface PathPoint { x: number; y: number; wait: number; }

interface SimPerson {
  id: number;
  x: number; y: number;
  bw: number; bh: number;      // bounding box size (px)
  color: string;
  path: PathPoint[];
  pathIdx: number;
  pauseLeft: number;           // frames remaining in pause
  speed: number;               // px/frame
  state: "moving" | "paused" | "queued" | "despawning";
  trail: { x: number; y: number }[];
  opacity: number;             // 0..1  (fade in/out)
  jPhase: number;              // jitter phase
  jAmp: number;                // jitter amplitude
  detLoss: boolean;            // detection lost (imperfection)
  detTimer: number;
  qSlot: number | null;        // queue slot index
}

// ── Density per zone + scenario ─────────────────────────────────────────
const DENSITY: Record<ZoneType, Record<Scenario, number>> = {
  entrance: { normal: 4,  rush: 22, queue: 7  },
  aisle:    { normal: 5,  rush: 19, queue: 9  },
  checkout: { normal: 3,  rush: 13, queue: 15 },
  clothing: { normal: 3,  rush: 17, queue: 4  },
  food:     { normal: 5,  rush: 21, queue: 8  },
};

// ── Base speed per scenario ─────────────────────────────────────────────
const BASE_SPEED: Record<Scenario, number> = {
  normal: 0.55,   // px/frame at 60fps
  rush:   1.55,
  queue:  0.25,
};

// ── Queue slots (checkout register line) ───────────────────────────────
const QUEUE_SLOTS: { x: number; y: number }[] = Array.from({ length: 12 }, (_, i) => ({
  x: W / 2 + (i % 2 === 0 ? 0 : 2),  // slight alternation
  y: H * 0.85 - i * (H * 0.07),
}));

// ── Helpers ─────────────────────────────────────────────────────────────
let _nextId = 1;
const r = (min: number, max: number) => min + Math.random() * (max - min);

function getZoneType(title: string): ZoneType {
  const t = title.toLowerCase();
  if (t.includes("entrance") || t.includes("entry")) return "entrance";
  if (t.includes("checkout") || t.includes("register")) return "checkout";
  if (t.includes("cloth") || t.includes("apparel")) return "clothing";
  if (t.includes("food") || t.includes("grocery")) return "food";
  return "aisle";
}

// ── Path generators ─────────────────────────────────────────────────────
function makePath(zoneType: ZoneType, scenario: Scenario): PathPoint[] {
  switch (zoneType) {
    case "entrance": {
      const x = r(W * 0.3, W * 0.7);
      const fast = scenario === "rush";
      return [
        { x, y: H + 12, wait: 0 },
        { x: x + r(-15, 15), y: H * 0.78, wait: fast ? 6 : 18 },
        { x: x + r(-35, 35), y: H * 0.46, wait: fast ? 4 : 12 },
        { x: x + r(-55, 55), y: H * 0.16, wait: 0 },
        { x: x + r(-80, 80), y: -15, wait: 0 },
      ];
    }
    case "aisle": {
      const sy = r(H * 0.12, H * 0.82);
      const goRight = Math.random() > 0.5;
      const fast = scenario === "rush";
      return [
        { x: goRight ? -12 : W + 12, y: sy, wait: 0 },
        { x: W * 0.22, y: sy + r(-25, 25), wait: fast ? 8 : 55 },
        { x: W * 0.5,  y: sy + r(-30, 30), wait: fast ? 5 : 80 },
        { x: W * 0.76, y: sy + r(-20, 20), wait: fast ? 8 : 45 },
        { x: goRight ? W + 12 : -12, y: sy + r(-30, 30), wait: 0 },
      ];
    }
    case "checkout": {
      // Non-queue scenario: just wander and leave
      const x = r(W * 0.2, W * 0.8);
      return [
        { x, y: -12, wait: 0 },
        { x: W / 2 + r(-25, 25), y: H * 0.55, wait: 120 },
        { x: W / 2 + r(-30, 30), y: H * 0.88, wait: 0 },
        { x: x, y: H + 12, wait: 0 },
      ];
    }
    case "clothing": {
      const cx = r(W * 0.25, W * 0.65);
      const cy = r(H * 0.25, H * 0.65);
      const rad = r(35, 65);
      const fast = scenario === "rush";
      return [
        { x: cx + rad,       y: cy,           wait: 0 },
        { x: cx + rad * 0.4, y: cy + rad * 0.9, wait: fast ? 18 : 80 },
        { x: cx - rad * 0.4, y: cy + rad * 0.9, wait: fast ? 14 : 65 },
        { x: cx - rad,       y: cy,           wait: fast ? 10 : 80 },
        { x: cx - rad * 0.4, y: cy - rad * 0.9, wait: fast ? 14 : 40 },
        { x: cx + rad * 0.4, y: cy - rad * 0.9, wait: fast ? 18 : 60 },
        { x: cx + rad,       y: cy,           wait: 0 }, // loop back
      ];
    }
    case "food": {
      const row = r(0.15, 0.75) * H;
      const fast = scenario === "rush";
      return [
        { x: -12,      y: row,           wait: 0 },
        { x: W * 0.2,  y: row,           wait: fast ? 12 : 50 },
        { x: W * 0.45, y: row + r(-12, 12), wait: fast ? 8 : 80 },
        { x: W * 0.65, y: row + r(-12, 12), wait: fast ? 12 : 45 },
        { x: W * 0.85, y: row,           wait: fast ? 5 : 30 },
        { x: W + 12,   y: row + r(-25, 25), wait: 0 },
      ];
    }
  }
}

function makeQueuePath(slot: number): PathPoint[] {
  const target = QUEUE_SLOTS[Math.min(slot, QUEUE_SLOTS.length - 1)];
  return [
    { x: r(W * 0.2, W * 0.8), y: -12, wait: 0 },
    { x: target.x, y: target.y, wait: 9999 },
  ];
}

function spawnPerson(zoneType: ZoneType, scenario: Scenario, qSlot: number | null = null): SimPerson {
  const path = qSlot !== null ? makeQueuePath(qSlot) : makePath(zoneType, scenario);
  const id = _nextId++;
  const baseSpd = BASE_SPEED[scenario] * r(0.75, 1.28);
  return {
    id,
    x: path[0].x, y: path[0].y,
    bw: r(13, 19), bh: r(23, 33),
    color: COLORS[(id - 1) % COLORS.length],
    path, pathIdx: 0,
    pauseLeft: 0,
    speed: baseSpd,
    state: "moving",
    trail: [{ x: path[0].x, y: path[0].y }],
    opacity: 0,
    jPhase: Math.random() * Math.PI * 2,
    jAmp: scenario === "rush" ? 1.8 : 0.9,
    detLoss: false, detTimer: 0,
    qSlot,
  };
}

// ── Single-frame simulation step ────────────────────────────────────────
function stepPerson(p: SimPerson, frame: number): SimPerson | null {
  // Fade out / remove
  if (p.state === "despawning") {
    const op = p.opacity - 0.06;
    return op <= 0 ? null : { ...p, opacity: op };
  }

  // Fade in
  let op = Math.min(1, p.opacity + 0.055);

  // Detection loss imperfection
  let { detLoss, detTimer } = p;
  detTimer = Math.max(0, detTimer - 1);
  detLoss = detTimer > 0;

  // Paused / dwell time
  if (p.pauseLeft > 0) {
    const jx = Math.sin(frame * 0.09 + p.jPhase) * 0.4;
    const jy = Math.cos(frame * 0.13 + p.jPhase) * 0.2;
    return { ...p, opacity: op, pauseLeft: p.pauseLeft - 1, x: p.x + jx, y: p.y + jy, detLoss, detTimer };
  }

  const target = p.path[p.pathIdx];
  if (!target) return { ...p, state: "despawning", opacity: op };

  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 3.5) {
    // Arrived at waypoint
    const nextIdx = p.pathIdx + 1;
    if (nextIdx >= p.path.length) {
      return { ...p, state: "despawning", opacity: Math.min(op, 0.9) };
    }
    const trail = [...p.trail, { x: p.x, y: p.y }].slice(-TRAIL_MAX);
    // occasional detection loss on arrival
    const newDetLoss = Math.random() < 0.04;
    return {
      ...p, opacity: op,
      pathIdx: nextIdx,
      pauseLeft: target.wait + Math.floor(r(0, 15)),
      trail,
      detLoss: newDetLoss, detTimer: newDetLoss ? Math.floor(r(6, 18)) : 0,
    };
  }

  // Move toward target
  const nx = dx / dist;
  const ny = dy / dist;
  const jx = Math.sin(frame * 0.07 + p.jPhase) * p.jAmp;
  const jy = Math.cos(frame * 0.11 + p.jPhase + 1.3) * p.jAmp * 0.55;
  const trail = frame % 4 === 0
    ? [...p.trail, { x: p.x, y: p.y }].slice(-TRAIL_MAX)
    : p.trail;

  return {
    ...p, opacity: op,
    x: p.x + nx * p.speed + jx,
    y: p.y + ny * p.speed + jy,
    trail, detLoss, detTimer,
  };
}

// ── Canvas drawing ──────────────────────────────────────────────────────
function drawFrame(
  ctx: CanvasRenderingContext2D,
  people: SimPerson[],
  aiView: boolean,
  showPaths: boolean,
  scenarioLabel: string,
  simulationMode: boolean,
  timeLabel: string,
  zoneType: ZoneType,
  scenario: Scenario,
  frame: number,
) {
  ctx.clearRect(0, 0, W, H);

  // ── Background ──────────────────────────────────────────────────────
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0c1117");
  bg.addColorStop(1, "#111827");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = "rgba(255,255,255,0.025)";
  ctx.lineWidth = 0.5;
  for (let x = 0; x < W; x += 45) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 45) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // ── Zone overlay (AI view) ──────────────────────────────────────────
  if (aiView) {
    ctx.strokeStyle = "rgba(96,165,250,0.35)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(12, 10, W - 24, H - 20);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(96,165,250,0.75)";
    ctx.font = "bold 9px monospace";
    ctx.fillText(zoneType.toUpperCase(), 16, 22);

    // Queue line indicator for checkout
    if (zoneType === "checkout" && scenario === "queue") {
      const queueCount = people.filter(p => p.qSlot !== null).length;
      ctx.fillStyle = "rgba(251,191,36,0.9)";
      ctx.font = "bold 9px monospace";
      ctx.fillText(`QUEUE: ${queueCount} persons`, 12, H - 8);
    }
  }

  // ── Draw each person ────────────────────────────────────────────────
  for (const p of people) {
    if (p.opacity <= 0) continue;
    ctx.globalAlpha = p.opacity;

    const cx = p.x;
    const cy = p.y;
    const hw = p.bw / 2;
    const hh = p.bh / 2;

    // ── Movement trails (AI view + showPaths) ────────────────────────
    if (aiView && showPaths && p.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = p.opacity * 0.4;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = p.opacity;
    }

    if (!aiView) {
      // ── Raw view: dark CCTV silhouette ───────────────────────────────
      const alpha = p.opacity * 0.28;
      ctx.globalAlpha = alpha;

      // Head
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(cx, cy - hh * 0.55, hw * 0.7, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillRect(cx - hw * 0.55, cy - hh * 0.45, hw * 1.1, hh * 0.9);

      ctx.globalAlpha = p.opacity;
    } else {
      // ── AI view: bounding box + ID ────────────────────────────────────
      if (!p.detLoss) {
        // Bounding box with corner brackets
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.2;
        const boxX = cx - hw;
        const boxY = cy - hh;
        const bw2 = p.bw;
        const bh2 = p.bh;
        const cs = 5; // corner size

        ctx.beginPath();
        // Top-left corner
        ctx.moveTo(boxX + cs, boxY); ctx.lineTo(boxX, boxY); ctx.lineTo(boxX, boxY + cs);
        // Top-right corner
        ctx.moveTo(boxX + bw2 - cs, boxY); ctx.lineTo(boxX + bw2, boxY); ctx.lineTo(boxX + bw2, boxY + cs);
        // Bottom-left corner
        ctx.moveTo(boxX, boxY + bh2 - cs); ctx.lineTo(boxX, boxY + bh2); ctx.lineTo(boxX + cs, boxY + bh2);
        // Bottom-right corner
        ctx.moveTo(boxX + bw2 - cs, boxY + bh2); ctx.lineTo(boxX + bw2, boxY + bh2); ctx.lineTo(boxX + bw2, boxY + bh2 - cs);
        ctx.stroke();

        // Subtle fill tint
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity * 0.07;
        ctx.fillRect(boxX, boxY, bw2, bh2);
        ctx.globalAlpha = p.opacity;

        // ID label above box
        ctx.fillStyle = p.color;
        ctx.font = "bold 7.5px monospace";
        ctx.fillText(`ID ${p.id}`, boxX, boxY - 2);

        // Center dot
        ctx.beginPath();
        ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else {
        // Detection loss: dashed grey box with "?" label
        ctx.strokeStyle = "rgba(100,100,100,0.4)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(cx - hw, cy - hh, p.bw, p.bh);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(150,150,150,0.6)";
        ctx.font = "bold 7.5px monospace";
        ctx.fillText("??", cx - 4, cy - hh - 2);
      }
    }
  }

  ctx.globalAlpha = 1;

  // ── HUD overlays ────────────────────────────────────────────────────
  // REC indicator (top-left)
  const recPulse = (frame % 60) < 30;
  ctx.fillStyle = recPulse ? "#ef4444" : "#7f1d1d";
  ctx.beginPath();
  ctx.arc(12, 12, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "bold 8px monospace";
  ctx.fillText(simulationMode ? "SIM" : "LIVE REC", 20, 16);

  // Timestamp (top-right)
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "7px monospace";
  const timeStr = timeLabel !== "Live" ? timeLabel : new Date().toLocaleTimeString();
  ctx.textAlign = "right";
  ctx.fillText(timeStr, W - 8, 14);
  ctx.textAlign = "left";

  // ── Scenario badge (AI view) ────────────────────────────────────────
  if (simulationMode && aiView) {
    const badgeColors: Record<Scenario, string> = {
      normal: "rgba(16,185,129,0.85)",
      rush: "rgba(239,68,68,0.85)",
      queue: "rgba(245,158,11,0.85)",
    };
    const labels: Record<Scenario, string> = {
      normal: "NORMAL TRAFFIC",
      rush: "RUSH HOUR",
      queue: "QUEUE BUILD-UP",
    };
    ctx.fillStyle = badgeColors[scenario];
    const bLabel = labels[scenario];
    ctx.font = "bold 8px monospace";
    const bw3 = ctx.measureText(bLabel).width + 10;
    ctx.fillRect(W / 2 - bw3 / 2, H - 22, bw3, 14);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText(bLabel, W / 2, H - 11);
    ctx.textAlign = "left";
  }
}

// ── Queue advance logic ─────────────────────────────────────────────────
function advanceQueue(people: SimPerson[], frame: number): SimPerson[] {
  const queued = people
    .filter(p => p.qSlot !== null && p.state !== "despawning")
    .sort((a, b) => (a.qSlot ?? 99) - (b.qSlot ?? 99));

  if (queued.length === 0) return people;

  const front = queued[0];
  // Front person exits every ~320 frames
  if (frame % 320 < 2 && front.pauseLeft <= 5) {
    front.path = [
      { x: front.x, y: front.y, wait: 0 },
      { x: front.x + r(-15, 15), y: H + 20, wait: 0 },
    ];
    front.pathIdx = 0;
    front.qSlot = null;
    front.state = "moving";

    // Everyone moves one slot forward
    queued.slice(1).forEach(p => {
      if (p.qSlot !== null && p.qSlot > 0) {
        const newSlot = p.qSlot - 1;
        const tgt = QUEUE_SLOTS[newSlot];
        p.qSlot = newSlot;
        p.path = [{ x: p.x, y: p.y, wait: 0 }, { x: tgt.x, y: tgt.y, wait: 9999 }];
        p.pathIdx = 0;
        p.pauseLeft = 0;
      }
    });
  }
  return people;
}

// ── Zone interface (for zone overlay) ──────────────────────────────────
interface Zone {
  id: string; name: string;
  x: number; y: number; w: number; h: number; color: string;
}

// ── Component props ─────────────────────────────────────────────────────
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
  onCountUpdate?: (count: number) => void;
}

// ── Main Component ──────────────────────────────────────────────────────
export function CameraFeed({
  title, zone, count, status,
  showMovementPathToggle = false,
  defaultMovementPath = false,
  timeFilter = "Live",
  showZones = [],
  simulationMode = false,
  scenario = "normal",
  isAdmin = false,
  onCountUpdate,
}: CameraFeedProps) {
  const [aiView, setAiView] = useState(false);
  const [showPaths, setShowPaths] = useState(defaultMovementPath);
  const [displayCount, setDisplayCount] = useState(count);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const peopleRef = useRef<SimPerson[]>([]);
  const frameRef = useRef(0);
  const rafRef = useRef<number>(0);
  const aiViewRef = useRef(aiView);
  const showPathsRef = useRef(showPaths);
  const scenarioRef = useRef<Scenario>(scenario as Scenario);
  const simModeRef = useRef(simulationMode);

  // Keep refs in sync with state/props
  useEffect(() => { aiViewRef.current = aiView; }, [aiView]);
  useEffect(() => { showPathsRef.current = showPaths; }, [showPaths]);
  useEffect(() => { scenarioRef.current = scenario as Scenario; }, [scenario]);
  useEffect(() => { simModeRef.current = simulationMode; }, [simulationMode]);

  const zoneType = getZoneType(title);

  // Main animation loop
  const tick = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sc = scenarioRef.current;
    const targetCount = simulationMode ? DENSITY[zoneType][sc] : Math.min(count, 12);
    const frame = frameRef.current++;
    let people = peopleRef.current;

    // ── Gradual spawn ───────────────────────────────────────────────
    const activeCount = people.filter(p => p.state !== "despawning").length;
    if (activeCount < targetCount && frame % 18 === 0) {
      // Spawn at most 1 person every 18 frames for smooth entry
      if (sc === "queue" && zoneType === "checkout") {
        const usedSlots = new Set(people.filter(p => p.qSlot !== null).map(p => p.qSlot));
        const freeSlot = Array.from({ length: 10 }, (_, i) => i).find(i => !usedSlots.has(i));
        if (freeSlot !== undefined) {
          people = [...people, spawnPerson(zoneType, sc, freeSlot)];
        }
      } else {
        people = [...people, spawnPerson(zoneType, sc)];
      }
    }

    // ── Gradual despawn when over target ────────────────────────────
    if (activeCount > targetCount + 2 && frame % 40 === 0) {
      const idx = people.findIndex(p => p.state === "moving" && p.qSlot === null);
      if (idx !== -1) {
        people = people.map((p, i) => i === idx ? { ...p, state: "despawning" as const } : p);
      }
    }

    // ── Advance queue logic ──────────────────────────────────────────
    if (zoneType === "checkout" && sc === "queue") {
      people = advanceQueue(people, frame);
    }

    // ── Step each person ─────────────────────────────────────────────
    const stepped: SimPerson[] = [];
    for (const p of people) {
      const next = stepPerson(p, frame);
      if (next) stepped.push(next);
    }
    peopleRef.current = stepped;

    // ── Draw ─────────────────────────────────────────────────────────
    drawFrame(
      ctx, stepped,
      aiViewRef.current,
      showPathsRef.current,
      sc,
      simModeRef.current,
      timeFilter,
      zoneType,
      sc,
      frame,
    );

    // ── Sync display count to React state (throttled) ────────────────
    if (frame % 30 === 0) {
      const live = stepped.filter(p => p.state !== "despawning" && p.opacity > 0.5).length;
      setDisplayCount(live);
      onCountUpdate?.(live);
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [zoneType, count, simulationMode, timeFilter, onCountUpdate]);

  // Start / restart animation loop on mount + scenario/sim mode change
  useEffect(() => {
    peopleRef.current = [];
    frameRef.current = 0;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [tick, scenario, simulationMode]);

  // Status derived from display count
  const effectiveStatus = displayCount > 14 ? "warning" : status;

  return (
    <div
      className="rounded-2xl overflow-hidden border border-border shadow-sm"
      data-testid={`camera-${zone}`}
    >
      {/* Canvas viewport */}
      <div className="relative" style={{ aspectRatio: "16/9", background: "#0c1117" }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ width: "100%", height: "100%", display: "block" }}
        />

        {/* ── AI / Raw toggle ────────────────────────────────────── */}
        <div className="absolute bottom-2 left-2 flex z-10">
          <button
            onClick={() => setAiView(false)}
            className={`flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-l-full font-bold transition-all ${
              !aiView ? "bg-white text-slate-900 shadow" : "bg-black/50 text-white/55 hover:bg-black/70"
            }`}
            data-testid={`btn-raw-${zone}`}
          >
            <Eye className="w-2.5 h-2.5" />Raw
          </button>
          <button
            onClick={() => setAiView(true)}
            className={`flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-r-full font-bold transition-all ${
              aiView ? "bg-blue-500 text-white shadow" : "bg-black/50 text-white/55 hover:bg-black/70"
            }`}
            data-testid={`btn-ai-${zone}`}
          >
            <Cpu className="w-2.5 h-2.5" />AI
          </button>
        </div>

        {/* ── Movement paths toggle ──────────────────────────────── */}
        {showMovementPathToggle && (
          <button
            onClick={() => setShowPaths(v => !v)}
            className={`absolute bottom-2 right-2 flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-full font-bold transition-all z-10 ${
              showPaths ? "bg-emerald-500 text-white" : "bg-black/50 text-white/55 hover:bg-black/70"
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
