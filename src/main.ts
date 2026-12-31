import "./css/theme.css";
import { FIXED_DT, MAX_FRAME_DT, MAX_SUBSTEPS, clampDt } from "./engine/loop";
import { DeferredCombatQueue, MAX_CHAIN_DEPTH, MAX_EVENTS_PER_TICK } from "./engine/eventQueue";
import { SpatialHashGrid } from "./engine/spatialGrid";
import { ENTITY_CAPS } from "./engine/pool";
import { HudBridge } from "./engine/hudBridge";
import type { CameraBounds } from "./types/game";

window.KaiMLBB = window.KaiMLBB || {};

const eventQueue = new DeferredCombatQueue();
const spatialGrid = new SpatialHashGrid();
const hudBridge = new HudBridge();

window.KaiMLBB.ANTI_HANG = {
  loop: { FIXED_DT, MAX_FRAME_DT, MAX_SUBSTEPS, clampDt },
  eventQueue: {
    MAX_EVENTS_PER_TICK,
    MAX_CHAIN_DEPTH,
    beginTick: () => eventQueue.beginTick(),
    canEnterDamage: () => eventQueue.canEnterDamage(),
    enterDamage: () => eventQueue.enterDamage(),
    leaveDamage: () => eventQueue.leaveDamage(),
    getDroppedEvents: () => eventQueue.getDroppedEvents(),
  },
  spatialGrid: {
    clear: () => spatialGrid.clear(),
    insert: (id, x, y, ref) => spatialGrid.insert(id, x, y, ref),
    queryRadiusSq: (x, y, radius, out) => spatialGrid.queryRadiusSq(x, y, radius, out),
    shouldRunAiTick: (entityId, tick) => spatialGrid.shouldRunAiTick(entityId, tick),
  },
  caps: { ...ENTITY_CAPS },
  hudBridge: {
    setText: (id, val) => hudBridge.setText(id, val),
    setWidth: (id, pct) => hudBridge.setWidth(id, pct),
    setClass: (id, cls, on) => hudBridge.setClass(id, cls, on),
  },
  perf: {
    tickCount: 0,
    droppedEventsTotal: 0,
    cappedParticlesTotal: 0,
    cappedProjectilesTotal: 0,
    pixiActive: false,
  },
};

function hasWebGLSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

let pixiModPromise: Promise<typeof import("./render/rendererPixi")> | null = null;
function loadPixiModule() {
  if (!pixiModPromise) {
    pixiModPromise = import("./render/rendererPixi").catch((err) => {
      pixiModPromise = null;
      throw err;
    });
  }
  return pixiModPromise;
}

window.KaiMLBB.PIXI_BRIDGE = {
  ready: true,
  bridge: null,
  sliceSheet: async (url: string, cols?: number, rows?: number, insetPx?: number) => {
    try {
      const mod = await loadPixiModule();
      return await mod.sliceWebpSheet(url, cols, rows, insetPx);
    } catch (err) {
      console.warn("PIXI_BRIDGE.sliceSheet fallback:", err);
      return [];
    }
  },
  isInCamera: (x: number, y: number, cam: CameraBounds, margin = 160) => (
    x >= cam.x - margin && x <= cam.x + cam.w + margin && y >= cam.y - margin && y <= cam.y + cam.h + margin
  ),
  init: async (w: number, h: number, dpr?: number) => {
    if (!hasWebGLSupport()) return false;
    try {
      const mod = await loadPixiModule();
      if (window.KaiMLBB.PIXI_BRIDGE) window.KaiMLBB.PIXI_BRIDGE.bridge = mod.sharedPixiBridge;
      const ok = await mod.sharedPixiBridge.init(w, h, dpr);
      if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.pixiActive = ok;
      return ok;
    } catch (err) {
      console.warn("PIXI_BRIDGE.init fallback to Canvas 2D:", err);
      if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.pixiActive = false;
      return false;
    }
  },
  destroy: () => {
    const b = window.KaiMLBB.PIXI_BRIDGE?.bridge as { destroy?: () => void } | null;
    if (b && typeof b.destroy === "function") b.destroy();
    void import("./modules/pixiRenderAdapter").then((m) => m.resetPixiAdapterState()).catch(() => {});
    if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.pixiActive = false;
  },
  getStats: () => {
    const b = window.KaiMLBB.PIXI_BRIDGE?.bridge as { getStats?: () => { active: boolean; sprites: number; glows: number; culled: number; tiles: number } } | null;
    return b && typeof b.getStats === "function" ? b.getStats() : { active: false, sprites: 0, glows: 0, culled: 0, tiles: 0 };
  },
};

// Load game modules sequentially so window.KaiMLBB namespace initializes in exact order
async function boot(): Promise<void> {
  await import("./legacy/data");
  await import("./legacy/audio");
  await import("./legacy/terrain");
  await import("./legacy/banners");
  await import("./legacy/combat");
  await import("./legacy/squad");
  await import("./legacy/engine");
  // Trigger DOMContentLoaded-bound init if DOM is already ready
  if (document.readyState === "complete") {
    const eng = window.KaiMLBB.ENGINE as { init?: () => void } | undefined;
    if (eng && typeof eng.init === "function") eng.init();
  }
}

void boot().catch((err) => { console.error("Hero Kai MLBB boot failed:", err); });
