/**
 * v8.55.0 — Chain Lightning Spell Engine (WC3 Far Seer / MLBB Eudora inspired)
 * Jumps up to 5 targets (6 if conducted through water) with diminishing damage per hop:
 * 100% -> 82% -> 67% -> 55% -> 45% (18% decay per jump), never hitting the same target twice.
 */

export interface ChainTarget {
  id?: string | number;
  x: number;
  y: number;
  hp: number;
  terrainZone?: string;
  respawnTimer?: number;
}

export interface ChainHopResult<T extends ChainTarget = ChainTarget> {
  hopIndex: number;
  fromX: number;
  fromY: number;
  target: T;
  damage: number;
  multiplier: number;
  waterBoosted: boolean;
}

export interface ChainLightningOptions {
  baseDamage: number;
  maxJumps?: number;      // default 5
  decayFactor?: number;   // default 0.82 (100% -> 82% -> 67% -> 55% -> 45%)
  hopRadius?: number;     // default 340 px
  firstRange?: number;    // default 480 px from caster
  waterBonus?: boolean;   // default true (+1 jump & +15% dmg if any hit is in water)
  isWaterZone?: (zone?: string) => boolean;
}

export interface ChainLightningArc {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hopIndex: number;
  createdAt: number;
  duration: number;
  waterBoosted: boolean;
  seed: number;
}

export function defaultIsWaterZone(zone?: string): boolean {
  if (!zone) return false;
  const z = String(zone).toLowerCase();
  return z.includes("water") || z.includes("river") || z.includes("lagoon") || z.includes("marsh") || z.includes("pond");
}

/**
 * Computes ordered Chain Lightning jumps starting from caster position (originX, originY).
 * Guarantees every target is hit at most once and strictly respects diminishing damage.
 */
export function computeChainLightningHops<T extends ChainTarget>(
  originX: number,
  originY: number,
  candidates: T[],
  opts: ChainLightningOptions
): ChainHopResult<T>[] {
  const baseDamage = Number.isFinite(opts.baseDamage) && opts.baseDamage > 0 ? opts.baseDamage : 120;
  const baseMaxJumps = Math.max(1, Math.min(10, Math.round(opts.maxJumps ?? 5)));
  const decayFactor = Math.max(0.4, Math.min(1.0, opts.decayFactor ?? 0.82));
  const hopRadius = Math.max(80, opts.hopRadius ?? 340);
  const firstRange = Math.max(hopRadius, opts.firstRange ?? 480);
  const allowWater = opts.waterBonus !== false;
  const isWater = opts.isWaterZone || defaultIsWaterZone;

  const alive = candidates.filter((t) => t && t.hp > 0 && (t.respawnTimer || 0) <= 0);
  if (alive.length === 0) return [];

  const visited = new Set<T>();
  const hops: ChainHopResult<T>[] = [];
  let curX = originX;
  let curY = originY;
  let maxJumps = baseMaxJumps;
  let waterConducted = false;

  for (let hop = 0; hop < maxJumps; hop++) {
    const searchR = hop === 0 ? firstRange : hopRadius;
    let best: T | null = null;
    let bestDist = Infinity;

    for (const cand of alive) {
      if (visited.has(cand)) continue;
      const d = Math.hypot(cand.x - curX, cand.y - curY);
      if (d <= searchR && d < bestDist) {
        bestDist = d;
        best = cand;
      }
    }
    if (!best) break;

    visited.add(best);
    if (allowWater && !waterConducted && isWater(best.terrainZone)) {
      waterConducted = true;
      maxJumps = baseMaxJumps + 1; // +1 bonus water conduction jump!
    }

    const mult = Math.pow(decayFactor, hop) * (waterConducted ? 1.15 : 1.0);
    const dmg = Math.max(1, Math.round(baseDamage * mult));

    hops.push({
      hopIndex: hop,
      fromX: curX,
      fromY: curY,
      target: best,
      damage: dmg,
      multiplier: Number(mult.toFixed(3)),
      waterBoosted: waterConducted,
    });

    curX = best.x;
    curY = best.y;
  }

  return hops;
}

/**
 * Draws multi-layer jagged white-cyan-gold Chain Lightning arcs with staggered hop activation.
 */
export function drawChainLightningArcs(
  ctx: CanvasRenderingContext2D,
  arcs: ChainLightningArc[],
  nowT: number
): void {
  if (!arcs || arcs.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const arc of arcs) {
    const delay = arc.hopIndex * 0.065;
    const age = nowT - (arc.createdAt + delay);
    if (age < 0 || age > arc.duration) continue;

    const alpha = Math.max(0, 1 - age / arc.duration);
    const dx = arc.toX - arc.fromX;
    const dy = arc.toY - arc.fromY;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const segs = Math.max(5, Math.min(12, Math.round(dist / 32)));
    const jitter = Math.min(28, dist * 0.14);

    // Deterministic jagged polyline per arc + animated flicker
    const seed = Number.isFinite(arc.seed) ? arc.seed : 0;
    const pts: Array<{ x: number; y: number }> = [{ x: arc.fromX, y: arc.fromY }];
    const flicker = Math.floor(age * 24);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const hash = Math.sin((seed + i * 19.7 + flicker * 7.3) * 12.9898) * 43758.5453;
      const rand = (hash - Math.floor(hash)) * 2 - 1;
      const env = Math.sin(f * Math.PI);
      pts.push({
        x: arc.fromX + dx * f + nx * rand * jitter * env,
        y: arc.fromY + dy * f + ny * rand * jitter * env,
      });
    }
    pts.push({ x: arc.toX, y: arc.toY });

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    };

    // Outer glow stroke
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = arc.waterBoosted ? "#38bdf8" : "#60a5fa";
    ctx.lineWidth = Math.max(4, 10 - arc.hopIndex * 1.1);
    tracePath();
    ctx.stroke();

    // Mid electric gold/cyan stroke
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = arc.waterBoosted ? "#7dd3fc" : "#fde047";
    ctx.lineWidth = Math.max(2.2, 5.2 - arc.hopIndex * 0.55);
    tracePath();
    ctx.stroke();

    // Hot white core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.2, 2.4 - arc.hopIndex * 0.2);
    tracePath();
    ctx.stroke();

    // Impact spark flash at destination
    ctx.beginPath();
    ctx.arc(arc.toX, arc.toY, (16 - arc.hopIndex * 1.5) * alpha, 0, Math.PI * 2);
    ctx.fillStyle = arc.waterBoosted ? "rgba(56, 189, 248, 0.45)" : "rgba(253, 224, 71, 0.45)";
    ctx.fill();

    // Dense tiny jagged micro-sparks crackling around each bounce point
    const sparkCount = arc.waterBoosted ? 16 : 12;
    const snap = Math.floor(age * 32);
    for (let sp = 0; sp < sparkCount; sp++) {
      const spSeed = seed * 3.7 + sp * 23.1;
      const ang = ((Math.sin(spSeed) * 43758.5453) % 1) * Math.PI * 2;
      const speed = 26 + (Math.abs(Math.cos(spSeed * 2.3)) * 54);
      const distOut = 8 + age * speed;
      const bx = arc.toX + Math.cos(ang) * distOut;
      const by = arc.toY + Math.sin(ang) * distOut;
      const k1 = Math.sin(spSeed + snap * 5.1) * 4.5;
      const k2 = Math.cos(spSeed * 1.3 + snap * 7.3) * 4.5;
      const len = 6 + (sp % 3) * 2.5;
      const px = -Math.sin(ang), py = Math.cos(ang);
      ctx.globalAlpha = alpha * (0.72 + 0.28 * ((sp + snap) % 2));
      ctx.strokeStyle = sp % 3 === 0 ? "#ffffff" : (arc.waterBoosted ? "#7dd3fc" : "#fde047");
      ctx.lineWidth = sp % 3 === 0 ? 0.9 : 1.15;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang) * (len * 0.45) + px * k1, by + Math.sin(ang) * (len * 0.45) + py * k1);
      ctx.lineTo(bx + Math.cos(ang) * (len * 0.8) - px * k2 * 0.7, by + Math.sin(ang) * (len * 0.8) - py * k2 * 0.7);
      ctx.lineTo(bx + Math.cos(ang) * len + px * k1 * 0.4, by + Math.sin(ang) * len + py * k1 * 0.4);
      ctx.stroke();
    }
  }

  ctx.restore();
}
