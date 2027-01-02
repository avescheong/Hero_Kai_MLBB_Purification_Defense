import "./css/theme.css";
import { FIXED_DT, MAX_FRAME_DT, MAX_SUBSTEPS, clampDt } from "./engine/loop";
import { DeferredCombatQueue, MAX_CHAIN_DEPTH, MAX_EVENTS_PER_TICK } from "./engine/eventQueue";
import { SpatialHashGrid } from "./engine/spatialGrid";
import { ENTITY_CAPS } from "./engine/pool";
import { HudBridge } from "./engine/hudBridge";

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
    reset: () => hudBridge.reset(),
  },
  perf: {
    tickCount: 0,
    droppedEventsTotal: 0,
    cappedParticlesTotal: 0,
    cappedProjectilesTotal: 0,
    renderer: "canvas2d",
  },
};



function updateBootLoader(pct: number, label: string): void {
  const fill = document.getElementById("boot-loader-fill");
  const text = document.getElementById("boot-loader-status");
  if (fill) fill.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  if (text) text.textContent = label;
}

function dismissBootLoader(): void {
  const el = document.getElementById("boot-loader");
  if (!el || el.classList.contains("boot-done")) return;
  el.classList.add("boot-done");
  window.setTimeout(() => {
    el.setAttribute("hidden", "");
  }, 260);
}

// Load game modules with parallel stage fetching (3 hops instead of 7 sequential hops)
async function boot(): Promise<void> {
  updateBootLoader(15, "Loading Sanctuary core data…");
  await import("./legacy/data");

  updateBootLoader(35, "Loading audio, terrain & combat systems…");
  const [ap] = await Promise.all([
    import("./modules/assetPipeline"),
    import("./legacy/audio"),
    import("./legacy/terrain"),
    import("./legacy/banners"),
    import("./legacy/combat"),
    import("./legacy/squad"),
  ]);
  window.KaiMLBB.ASSET_PIPELINE = {
    cacheVersion: ap.ASSET_CACHE_VERSION,
    registerAssetServiceWorker: ap.registerAssetServiceWorker,
    preloadTier1Critical: ap.preloadTier1Critical,
    preloadTier2Match: ap.preloadTier2Match,
    startTier3BackgroundPreload: ap.startTier3BackgroundPreload,
    cancelTier3BackgroundPreload: ap.cancelTier3BackgroundPreload,
    ensureAssetLoaded: ap.ensureAssetLoaded,
    getStats: ap.getAssetPipelineStats,
  };
  updateBootLoader(58, "Initializing Pure Canvas 2D engine…");
  await import("./legacy/engine");

  const initEngine = () => {
    const eng = window.KaiMLBB.ENGINE as { init?: () => void } | undefined;
    if (eng && typeof eng.init === "function") eng.init();
  };

  // Fix readyState race: fire immediately for both "interactive" and "complete"
  if (document.readyState !== "loading") {
    initEngine();
  } else {
    document.addEventListener("DOMContentLoaded", initEngine, { once: true });
  }

  // Wait for Stage 1 Critical Boot assets (21 WebP, ~1.48 MB) to decode & cache
  const eng = window.KaiMLBB.ENGINE as { readyPromise?: Promise<void> } | undefined;
  if (eng && eng.readyPromise) {
    await eng.readyPromise;
  }
  updateBootLoader(100, "Sanctuary ready!");
  dismissBootLoader();
  // Register Service Worker after T1 critical boot completes so install never competes with T1 downloads
  void ap.registerAssetServiceWorker();
}

void boot().catch((err) => {
  console.error("Hero Kai MLBB boot failed:", err);
  dismissBootLoader();
});
