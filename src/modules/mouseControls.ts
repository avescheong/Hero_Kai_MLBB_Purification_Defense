import type { GameState, WorldDef } from "./engineTypes";
import { isPointInAllyVision, refreshAlliedVisionCircles } from "./fogAndWards";

export type PickedEnemyType =
  | "rival"
  | "neutral_boss"
  | "boss_lackey"
  | "enemy"
  | "neutral"
  | "secret"
  | "tower"
  | "rift";

export interface PickedEnemy {
  type: PickedEnemyType;
  ref: any;
  dist: number;
  hitR: number;
}

export type MouseOrder =
  | { type: "move"; x: number; y: number }
  | { type: "chase"; target: PickedEnemy };

export interface MousePingFx {
  x: number;
  y: number;
  kind: "move" | "attack";
  life: number;
  maxLife: number;
}

export type ArmedSkillSlot = "s1" | "s2" | "flicker" | "spy_ward";

export interface MouseControlState {
  order: MouseOrder | null;
  hovered: PickedEnemy | null;
  worldX: number;
  worldY: number;
  hasCursor: boolean;
  rightHeld: boolean;
  armedSkill: ArmedSkillSlot | null;
  armedInvSlot?: number | null;
  aimSource?: "mouse" | "keyboard";
  kbAimX?: number;
  kbAimY?: number;
  ping: MousePingFx | null;
  stallT?: number;
  lastKx?: number;
  lastKy?: number;
}

export interface WallQueryTerrain {
  isBlockedByWall?: (x1: number, y1: number, x2: number, y2: number) => boolean;
}

function encodeSvgCursor(svg: string, hotX: number, hotY: number, fallback: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}") ${hotX} ${hotY}, ${fallback}`;
}

// Inline SVG Data-URI Cursors (Zero CDN, Warcraft III: The Frozen Throne inspired)
export const WC3_CURSORS = {
  default: encodeSvgCursor(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
      <path d="M4 3 L21 12.5 L13.2 14.8 L10.2 22.8 Z" fill="#fef08a" stroke="#1c1917" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M6.4 6.2 L17 12.1 L12 13.5 L10 18.7 Z" fill="#34d399"/>
    </svg>`,
    4,
    3,
    "default"
  ),
  attack: encodeSvgCursor(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#1c1917" stroke-width="4.2"/>
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#ef4444" stroke-width="2.4"/>
      <line x1="16" y1="2" x2="16" y2="9.5" stroke="#1c1917" stroke-width="4" stroke-linecap="round"/>
      <line x1="16" y1="22.5" x2="16" y2="30" stroke="#1c1917" stroke-width="4" stroke-linecap="round"/>
      <line x1="2" y1="16" x2="9.5" y2="16" stroke="#1c1917" stroke-width="4" stroke-linecap="round"/>
      <line x1="22.5" y1="16" x2="30" y2="16" stroke="#1c1917" stroke-width="4" stroke-linecap="round"/>
      <line x1="16" y1="2" x2="16" y2="9.5" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
      <line x1="16" y1="22.5" x2="16" y2="30" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
      <line x1="2" y1="16" x2="9.5" y2="16" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
      <line x1="22.5" y1="16" x2="30" y2="16" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
      <circle cx="16" cy="16" r="2.6" fill="#ef4444" stroke="#ffffff" stroke-width="1"/>
    </svg>`,
    16,
    16,
    "crosshair"
  ),
  cast: encodeSvgCursor(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="11" fill="none" stroke="#0f172a" stroke-width="4"/>
      <circle cx="16" cy="16" r="11" fill="none" stroke="#fde047" stroke-width="2.2" stroke-dasharray="5 3"/>
      <circle cx="16" cy="16" r="3" fill="#38bdf8" stroke="#0f172a" stroke-width="1.4"/>
      <line x1="16" y1="2" x2="16" y2="8" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="16" y1="24" x2="16" y2="30" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="2" y1="16" x2="8" y2="16" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="24" y1="16" x2="30" y2="16" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
    16,
    16,
    "crosshair"
  ),
} as const;

export function ensureMouseControlState(state: GameState): MouseControlState {
  if (!state.mouseCtrl) {
    state.mouseCtrl = {
      order: null,
      hovered: null,
      worldX: 0,
      worldY: 0,
      hasCursor: false,
      rightHeld: false,
      armedSkill: null,
      armedInvSlot: null,
      aimSource: "mouse",
      kbAimX: 1,
      kbAimY: 0,
      ping: null,
      stallT: 0,
      lastKx: 0,
      lastKy: 0,
    };
  }
  return state.mouseCtrl as MouseControlState;
}

export function clearMouseOrder(state: GameState | null): void {
  if (!state || !state.mouseCtrl) return;
  const mc = state.mouseCtrl as MouseControlState;
  mc.order = null;
  mc.stallT = 0;
}

/**
 * Fully clears active WC3 mouse targeting, orders, drag-hold, and hover state
 * (used on modal open, pause, blur, match end/restart, and hero death).
 */
export function resetMouseControlState(state: GameState | null): void {
  if (!state || !state.mouseCtrl) return;
  const mc = state.mouseCtrl as MouseControlState;
  mc.order = null;
  mc.hovered = null;
  mc.rightHeld = false;
  mc.armedSkill = null;
  mc.armedInvSlot = null;
  mc.aimSource = "mouse";
  mc.stallT = 0;
}

export function screenLocalToWorld(
  localX: number,
  localY: number,
  viewW: number,
  viewH: number,
  state: GameState,
  world: WorldDef,
  baseZoom: number,
  calmMode: boolean
): { x: number; y: number } {
  const safeBaseZ = Number.isFinite(baseZoom) && baseZoom > 0 ? baseZoom : 1;
  const rawCamZ = state.camera?.zoom;
  const safeCamZ = Number.isFinite(rawCamZ) && (rawCamZ as number) > 0 ? (rawCamZ as number) : 1.0;
  const curZ = Math.max(0.15, safeBaseZ * (calmMode ? 1.0 : safeCamZ));
  const safeW = Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const safeH = Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const worldW = Number.isFinite(world?.W) ? world.W : 3840;
  const worldH = Number.isFinite(world?.H) ? world.H : 2160;
  const effW = safeW / curZ;
  const effH = safeH / curZ;
  const maxCamX = Math.max(0, worldW - effW);
  const maxCamY = Math.max(0, worldH - effH);
  const rawCamX = Number.isFinite(state.camera?.x) ? (state.camera!.x as number) : 0;
  const rawCamY = Number.isFinite(state.camera?.y) ? (state.camera!.y as number) : 0;
  const camX = Math.max(0, Math.min(maxCamX, rawCamX));
  const camY = Math.max(0, Math.min(maxCamY, rawCamY));
  if (!Number.isFinite(localX) || !Number.isFinite(localY)) {
    return { x: camX, y: camY };
  }
  return {
    x: Math.max(0, Math.min(worldW, localX / curZ + camX)),
    y: Math.max(0, Math.min(worldH, localY / curZ + camY)),
  };
}

export function isStructureLocked(
  type: PickedEnemyType,
  ref: any,
  state?: GameState | null
): boolean {
  if (!state || !ref) return false;
  const towers = state.towers || [];
  if (type === "tower" && ref.requires) {
    return towers.some((tw: any) => tw && tw.id === ref.requires && tw.hp > 0);
  }
  if (type === "rift") {
    return towers.some((tw: any) => tw && tw.team === "enemy" && tw.hp > 0);
  }
  return false;
}

export function isUnitVisibleForMousePick(
  unit: any,
  state: GameState,
  world?: WorldDef
): boolean {
  if (!unit || typeof unit.x !== "number" || typeof unit.y !== "number") return false;
  const k = state.kai;
  const hasWardVision = Boolean(k && k.respawnTimer <= 0 && (k.wardTimer || 0) > 0);
  if (hasWardVision) return true;
  if (unit.inBush && (unit.stealthRevealT || 0) <= 0) return false;
  return isPointInAllyVision(unit.x, unit.y, state, world);
}

export function getLockedStructureAtWorldPoint(
  state: GameState,
  wx: number,
  wy: number
): { type: "tower" | "rift"; ref: any } | null {
  if (!state || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
  const towers = state.towers || [];
  for (let i = 0; i < towers.length; i++) {
    const tw = towers[i];
    if (tw && tw.team === "enemy" && tw.hp > 0 && isStructureLocked("tower", tw, state)) {
      const hitR = Math.max(46, (tw.r || 34) + 14);
      if (Math.hypot(tw.x - wx, tw.y - wy) <= hitR) {
        return { type: "tower", ref: tw };
      }
    }
  }
  if (state.rift && state.rift.hp > 0 && isStructureLocked("rift", state.rift, state)) {
    const hitR = Math.max(60, (state.rift.r || 48) + 16);
    if (Math.hypot(state.rift.x - wx, state.rift.y - wy) <= hitR) {
      return { type: "rift", ref: state.rift };
    }
  }
  return null;
}

export function getHeroBasicEngageRange(heroKey: string | undefined, targetR = 18, heroR = 20): number {
  const baseEngage = Math.min(116, Math.max(88, targetR + heroR + 34));
  if (heroKey === "sunpetal") return Math.max(baseEngage, 340);
  if (heroKey === "sage" || heroKey === "sage_lin") return Math.max(baseEngage, 240);
  if (heroKey === "clockwork_king") return Math.max(baseEngage, 195);
  if (heroKey === "phantom_king" || heroKey === "storm_king") return Math.max(baseEngage, 160);
  if (heroKey === "bug_king" || (heroKey && heroKey.endsWith("_king"))) return Math.max(baseEngage, 126);
  return baseEngage;
}

export function getAtelierClickZone(
  world: WorldDef,
  mapId?: string
): { x: number; y: number; r: number; ringX: number; ringY: number; ringR: number } {
  const sz = world.SHOP_ZONE;
  if ((world as any).PLAYER_FACTION === "void" || (world as any).ADV_DIR === -1) {
    return {
      x: sz.x,
      y: sz.y,
      r: sz.r,
      ringX: sz.x,
      ringY: sz.y + 42,
      ringR: Math.max(60, sz.r - 28),
    };
  }
  const citadel =
    mapId === "royal_causeway_modular"
      ? { courtyardX: 430, waterY: 1015 }
      : mapId === "sanctuary_valley_modular"
        ? { courtyardX: 555, waterY: 1440 }
        : mapId === "luminous_mire_modular"
          ? { courtyardX: 588, waterY: 1245 }
          : mapId === "sakura_shrine_modular"
            ? { courtyardX: 475, waterY: 1040 }
            : null;
  if (citadel) {
    return {
      x: sz.x,
      y: sz.y,
      r: sz.r,
      ringX: citadel.courtyardX,
      ringY: citadel.waterY + 18,
      ringR: Math.min(76, sz.r * 0.45),
    };
  }
  return {
    x: sz.x,
    y: sz.y,
    r: sz.r,
    ringX: sz.x,
    ringY: sz.y + 42,
    ringR: Math.max(60, sz.r - 28),
  };
}

export function isPointInAtelierClickZone(wx: number, wy: number, world: WorldDef, mapId?: string): boolean {
  if (!Number.isFinite(wx) || !Number.isFinite(wy)) return false;
  const z = getAtelierClickZone(world, mapId);
  return Math.hypot(wx - z.x, wy - z.y) <= z.r || Math.hypot(wx - z.ringX, wy - z.ringY) <= z.ringR + 18;
}

export function isMouseTargetAlive(
  target: PickedEnemy | null | undefined,
  state?: GameState | null
): boolean {
  if (!target || !target.ref) return false;
  const r = target.ref;
  if (state && (target.type === "tower" || target.type === "rift") && isStructureLocked(target.type, r, state)) {
    return false;
  }
  if (target.type === "rival") return (r.respawnTimer ?? 0) <= 0 && (r.hp ?? 0) > 0;
  if (target.type === "neutral") return (r.respawnTimer ?? 0) <= 0 && (r.hp ?? 0) > 0;
  if (target.type === "secret") return !r.claimed && (r.hp ?? 0) > 0;
  return (r.hp ?? 0) > 0;
}

export function pickEnemyAtWorldPoint(
  state: GameState,
  wx: number,
  wy: number,
  world?: WorldDef
): PickedEnemy | null {
  if (!state || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;

  // Refresh allied vision circles once before picking so Fog of War & bush stealth never leak
  refreshAlliedVisionCircles(state, world || ({ W: 3840, H: 2160 } as WorldDef));

  let best: PickedEnemy | null = null;
  let bestScore = Infinity;

  const consider = (
    type: PickedEnemyType,
    ref: any,
    hitR: number,
    priorityBias: number,
    requireVision = true
  ) => {
    if (!ref || typeof ref.x !== "number" || typeof ref.y !== "number") return;
    if (requireVision && !isUnitVisibleForMousePick(ref, state, world)) return;
    const d = Math.hypot(ref.x - wx, ref.y - wy);
    if (d <= hitR) {
      const score = d - priorityBias;
      if (score < bestScore) {
        bestScore = score;
        best = { type, ref, dist: d, hitR };
      }
    }
  };

  // 1. Bug Kings (Original + Parallel Kings) — highest pick priority
  const eHeroes = (state.enemyHeroes && state.enemyHeroes.length)
    ? state.enemyHeroes
    : [state.rival, state.rival2, state.rival3].filter(Boolean);
  for (let i = 0; i < eHeroes.length; i++) {
    const rv = eHeroes[i];
    if (rv && (rv.respawnTimer ?? 0) <= 0 && (rv.hp ?? 0) > 0) {
      consider("rival", rv, Math.max(40, (rv.r || 24) + 18), 18, true);
    }
  }

  // 2. Biome Guardian & Lackeys
  const nb = (state as any).neutralBoss;
  if (nb && nb.hp > 0) {
    consider("neutral_boss", nb, Math.max(54, (nb.r || 42) + 16), 14, true);
    const lackies = nb.lackies || [];
    for (let i = 0; i < lackies.length; i++) {
      const lk = lackies[i];
      if (lk && lk.hp > 0) consider("boss_lackey", lk, Math.max(30, (lk.r || 16) + 12), 8, true);
    }
  }

  // 3. Enemy Minions
  const enemies = state.enemies || [];
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e && e.hp > 0) {
      consider("enemy", e, Math.max(30, (e.r || 16) + 14), 6, true);
    }
  }

  // 4. Neutral / Habitat Mobs
  const neutrals = state.neutrals || [];
  for (let i = 0; i < neutrals.length; i++) {
    const n = neutrals[i];
    if (n && (n.respawnTimer ?? 0) <= 0 && n.hp > 0) {
      consider("neutral", n, Math.max(34, (n.r || 22) + 14), 5, true);
    }
  }

  // 5. Secret Shrines
  const secrets = state.secrets || [];
  for (let i = 0; i < secrets.length; i++) {
    const sc = secrets[i];
    if (sc && !sc.claimed && sc.hp > 0) {
      consider("secret", sc, 36, 4, true);
    }
  }

  // 6. Enemy Towers (exclude locked inner towers whose prerequisite outer tower still stands)
  const towers = state.towers || [];
  for (let i = 0; i < towers.length; i++) {
    const tw = towers[i];
    if (tw && tw.team === "enemy" && tw.hp > 0 && !isStructureLocked("tower", tw, state)) {
      consider("tower", tw, Math.max(46, (tw.r || 34) + 14), 4, false);
    }
  }

  // 7. Enemy Rift / Nexus (exclude while enemy towers remain standing to prevent diving into 460-dmg base fire)
  if (state.rift && state.rift.hp > 0 && !isStructureLocked("rift", state.rift, state)) {
    consider("rift", state.rift, Math.max(60, (state.rift.r || 48) + 16), 2, false);
  }

  return best;
}

export interface MouseSteerResult {
  mx: number;
  my: number;
  shouldAttack: boolean;
  faceDir: number | null;
}

/**
 * Evaluates active WC3 mouse order (Move-to-Point or Auto-Chase + Basic Attack Lock).
 * Returns steering vector (mx, my) and whether Hero Kai should fire basic attack.
 * Includes wall-slide avoidance during chase and stall-timeout cleanup on unreachable walls.
 */
export function evaluateMouseOrder(
  state: GameState,
  manualInputActive: boolean,
  terrain?: WallQueryTerrain | null,
  dt = 0,
  world?: WorldDef
): MouseSteerResult {
  const mc = ensureMouseControlState(state);
  if (manualInputActive) {
    mc.order = null;
    mc.stallT = 0;
    return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
  }
  const order = mc.order;
  if (!order) return { mx: 0, my: 0, shouldAttack: false, faceDir: null };

  const k = state.kai;
  if (!k || k.respawnTimer > 0) {
    mc.order = null;
    mc.armedSkill = null;
    mc.armedInvSlot = null;
    mc.stallT = 0;
    return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
  }

  if (order.type === "move") {
    const dx = order.x - k.x;
    const dy = order.y - k.y;
    const d = Math.hypot(dx, dy);
    if (d <= 14) {
      mc.order = null;
      mc.stallT = 0;
      return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
    }
    const checkStall = () => {
      if (dt <= 0 || (k.stunTimer || 0) > 0 || (k.statuses && k.statuses.freeze)) return false;
      const moved = Math.hypot(k.x - (mc.lastKx ?? k.x), k.y - (mc.lastKy ?? k.y));
      const speed = moved / dt;
      mc.lastKx = k.x;
      mc.lastKy = k.y;
      if (speed < 24) {
        mc.stallT = (mc.stallT || 0) + dt;
        if (mc.stallT >= 0.45) {
          mc.order = null;
          mc.stallT = 0;
          return true;
        }
      } else {
        mc.stallT = 0;
      }
      return false;
    };
    if (checkStall()) {
      return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
    }
    return { mx: dx / d, my: dy / d, shouldAttack: false, faceDir: dx >= 0 ? 1 : -1 };
  }

  // Auto-Chase + Target-Lock with Basic Attack ON (3-hit combo)
  if (!isMouseTargetAlive(order.target, state)) {
    mc.order = null;
    mc.stallT = 0;
    return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
  }

  const tRef = order.target.ref;
  // Break chase order if target enters unrevealed bush stealth or leaves allied vision
  if (order.target.type !== "tower" && order.target.type !== "rift") {
    const hasWardVision = Boolean(k.respawnTimer <= 0 && (k.wardTimer || 0) > 0);
    const stealthHidden = Boolean(tRef.inBush && (tRef.stealthRevealT || 0) <= 0 && !hasWardVision);
    const lostVision = Boolean(world && !isUnitVisibleForMousePick(tRef, state, world));
    if (stealthHidden || lostVision) {
      mc.order = null;
      mc.stallT = 0;
      return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
    }
  }

  const dx = tRef.x - k.x;
  const dy = tRef.y - k.y;
  const d = Math.hypot(dx, dy) || 1;
  const engageRange = getHeroBasicEngageRange(k.heroKey, tRef.r || 18, k.r || 20);
  const wallBlocked = Boolean(
    terrain && typeof terrain.isBlockedByWall === "function" && terrain.isBlockedByWall(k.x, k.y, tRef.x, tRef.y)
  );

  const checkChaseStall = () => {
    if (dt <= 0 || (k.stunTimer || 0) > 0 || (k.statuses && k.statuses.freeze)) return false;
    const moved = Math.hypot(k.x - (mc.lastKx ?? k.x), k.y - (mc.lastKy ?? k.y));
    const speed = moved / dt;
    mc.lastKx = k.x;
    mc.lastKy = k.y;
    if (speed < 24) {
      mc.stallT = (mc.stallT || 0) + dt;
      if (mc.stallT >= 0.45) {
        mc.order = null;
        mc.stallT = 0;
        return true;
      }
    } else {
      mc.stallT = 0;
    }
    return false;
  };

  if (wallBlocked) {
    if (checkChaseStall()) {
      return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
    }
    // Tangent slide around obstacle instead of stopping to swing blindly into a wall
    const ux = dx / d;
    const uy = dy / d;
    const leftX = -uy;
    const leftY = ux;
    const probeDist = 64;
    const leftClear = !terrain!.isBlockedByWall!(k.x, k.y, k.x + leftX * probeDist, k.y + leftY * probeDist);
    const rightClear = !terrain!.isBlockedByWall!(k.x, k.y, k.x - leftX * probeDist, k.y - leftY * probeDist);
    const slideX = leftClear && !rightClear ? leftX : (!leftClear && rightClear ? -leftX : leftX);
    const slideY = leftClear && !rightClear ? leftY : (!leftClear && rightClear ? -leftY : leftY);
    const sx = ux * 0.35 + slideX * 0.94;
    const sy = uy * 0.35 + slideY * 0.94;
    const slen = Math.hypot(sx, sy) || 1;
    return { mx: sx / slen, my: sy / slen, shouldAttack: false, faceDir: sx >= 0 ? 1 : -1 };
  }

  if (d > engageRange) {
    if (checkChaseStall()) {
      return { mx: 0, my: 0, shouldAttack: false, faceDir: null };
    }
    return { mx: dx / d, my: dy / d, shouldAttack: false, faceDir: dx >= 0 ? 1 : -1 };
  }
  mc.stallT = 0;

  return {
    mx: 0,
    my: 0,
    shouldAttack: true,
    faceDir: dx >= 0 ? 1 : -1,
  };
}

export function resolveCanvasCursor(mc: MouseControlState): string {
  if (mc.armedSkill) return WC3_CURSORS.cast;
  if (mc.hovered && isMouseTargetAlive(mc.hovered)) return WC3_CURSORS.attack;
  return WC3_CURSORS.default;
}
