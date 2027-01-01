/**
 * Cached Offscreen Canvas 2D Stamps & Vignettes (v8.61.0)
 * Eliminates per-frame shadowBlur and gradient allocations in hot render loops.
 */
const _projGlowCache = new Map<string, HTMLCanvasElement>();
export function getProjGlowStamp(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const cached = _projGlowCache.get(color);
  if (cached) {
    _projGlowCache.delete(color);
    _projGlowCache.set(color, cached);
    return cached;
  }
  if (_projGlowCache.size >= 32) {
    const oldestKey = _projGlowCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldC = _projGlowCache.get(oldestKey);
      if (oldC) { oldC.width = 0; oldC.height = 0; }
      _projGlowCache.delete(oldestKey);
    }
  }
  const sz = 64;
  const c = document.createElement("canvas");
  c.width = sz;
  c.height = sz;
  const gctx = c.getContext("2d");
  if (!gctx) return null;
  const half = sz / 2;
  const grad = gctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, sz, sz);
  _projGlowCache.set(color, c);
  return c;
}


const _softBloomCache = new Map<string, HTMLCanvasElement>();
export function getSoftBloomStamp(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  let c = _softBloomCache.get(color);
  if (c) {
    _softBloomCache.delete(color);
    _softBloomCache.set(color, c);
    return c;
  }
  if (_softBloomCache.size >= 32) {
    const oldestKey = _softBloomCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldC = _softBloomCache.get(oldestKey);
      if (oldC) { oldC.width = 0; oldC.height = 0; }
      _softBloomCache.delete(oldestKey);
    }
  }
  c = document.createElement("canvas");
  c.width = 96; c.height = 96;
  const bctx = c.getContext("2d");
  if (bctx) {
    const g = bctx.createRadialGradient(48, 48, 2, 48, 48, 46);
    g.addColorStop(0, color);
    g.addColorStop(0.45, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, 96, 96);
  }
  _softBloomCache.set(color, c);
  return c;
}

let _vignetteCache: HTMLCanvasElement | null = null;
let _vignetteW = 0, _vignetteH = 0, _vignetteKey = "";
export function getViewportVignette(vw: number, vh: number, mapId = ""): HTMLCanvasElement | null {
  if (typeof document === "undefined" || vw <= 0 || vh <= 0) return null;
  if (_vignetteCache && _vignetteW === vw && _vignetteH === vh && _vignetteKey === mapId) return _vignetteCache;
  const c = document.createElement("canvas");
  c.width = vw; c.height = vh;
  const vctx = c.getContext("2d");
  if (vctx) {
    const cx = vw * 0.5, cy = vh * 0.5;
    const outerR = Math.hypot(cx, cy);
    const edgeColor =
      mapId === "sakura_shrine_modular" ? "rgba(22, 12, 28, 0.20)" :
      mapId === "royal_causeway_modular" ? "rgba(18, 16, 28, 0.20)" :
      mapId === "luminous_mire_modular" ? "rgba(6, 18, 22, 0.22)" :
      "rgba(10, 18, 16, 0.19)";
    const g = vctx.createRadialGradient(cx, cy, outerR * 0.56, cx, cy, outerR);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, edgeColor);
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, vw, vh);

    // Subtle NW diagonal cinema sunlight shaft glaze (anchored to West Sanctuary lighting)
    const sunShaft = vctx.createLinearGradient(0, 0, vw * 0.58, vh * 0.62);
    const shaftCol =
      mapId === "luminous_mire_modular" ? "rgba(186, 250, 232, 0.055)" :
      mapId === "sakura_shrine_modular" ? "rgba(255, 236, 214, 0.06)" :
      "rgba(255, 246, 198, 0.06)";
    sunShaft.addColorStop(0, shaftCol);
    sunShaft.addColorStop(0.55, "rgba(255, 246, 210, 0.02)");
    sunShaft.addColorStop(1, "rgba(255, 246, 210, 0)");
    vctx.fillStyle = sunShaft;
    vctx.fillRect(0, 0, vw, vh);
  }
  _vignetteCache = c; _vignetteW = vw; _vignetteH = vh; _vignetteKey = mapId;
  return c;
}

let _unitShadowStamp: HTMLCanvasElement | null = null;
export function getUnitSoftShadowStamp(): HTMLCanvasElement | null {
  if (_unitShadowStamp) return _unitShadowStamp;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const sctx = c.getContext("2d");
  if (sctx) {
    const g = sctx.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, "rgba(10, 14, 22, 0.42)");
    g.addColorStop(0.58, "rgba(10, 14, 22, 0.24)");
    g.addColorStop(1, "rgba(10, 14, 22, 0)");
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 64, 64);
  }
  _unitShadowStamp = c;
  return c;
}



let _frostMistStamp: HTMLCanvasElement | null = null;
/**
 * Pre-baked soft cyan-white frost mist puff stamp (v8.61.2).
 * Eliminates up to ~3,800 per-second radial gradient allocations during Crystal Fissure fights.
 */
export function getFrostMistStamp(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (_frostMistStamp) return _frostMistStamp;
  const sz = 96;
  const c = document.createElement("canvas");
  c.width = sz;
  c.height = sz;
  const mctx = c.getContext("2d");
  if (!mctx) return null;
  const half = sz / 2;
  const grad = mctx.createRadialGradient(half, half, 2, half, half, half - 2);
  grad.addColorStop(0, "rgba(224, 242, 254, 1)");
  grad.addColorStop(0.55, "rgba(125, 211, 252, 0.55)");
  grad.addColorStop(1, "rgba(56, 189, 248, 0)");
  mctx.fillStyle = grad;
  mctx.fillRect(0, 0, sz, sz);
  _frostMistStamp = c;
  return c;
}
