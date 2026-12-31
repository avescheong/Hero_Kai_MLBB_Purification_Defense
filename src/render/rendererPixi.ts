import { Application, Assets, Container, Graphics, ImageSource, Rectangle, Sprite, Texture } from "pixi.js";
import type { CameraBounds } from "../types/game";

export interface PixiDrawSpriteItem {
  key: string;
  col: number;
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
  flipX?: boolean;
  rot?: number;
  alpha?: number;
  tint?: number;
  additive?: boolean;
}

export interface PixiGlowItem {
  x: number;
  y: number;
  radius: number;
  color: number;
  alpha: number;
}

const sheetFrameCache = new Map<string, Texture[]>();
const keyFrameCache = new Map<string, Texture[]>();
const singleTexCache = new Map<string, Texture>();
const inFlightSheets = new Map<string, Promise<Texture[]>>();

/**
 * Slices a 4x4 WebP sprite sheet once into cached GPU Texture frames
 * using gutter-safe inset cropping so PixiJS batches all sprites cleanly.
 */
export function sliceWebpSheet(
  url: string,
  cols = 4,
  rows = 4,
  insetPx = 2
): Promise<Texture[]> {
  const cacheKey = `${url}:${cols}x${rows}:${insetPx}`;
  const cached = sheetFrameCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inflight = inFlightSheets.get(cacheKey);
  if (inflight) return inflight;

  const p = Assets.load<Texture>(url).then((baseTex) => {
    const texW = baseTex.source.pixelWidth || baseTex.width;
    const texH = baseTex.source.pixelHeight || baseTex.height;
    const cellW = texW / cols;
    const cellH = texH / rows;
    const frames: Texture[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = Math.min(texW - 1, Math.max(0, Math.floor(c * cellW + insetPx)));
        const y = Math.min(texH - 1, Math.max(0, Math.floor(r * cellH + insetPx)));
        const w = Math.max(1, Math.min(texW - x, Math.floor(cellW - insetPx * 2)));
        const h = Math.max(1, Math.min(texH - y, Math.floor(cellH - insetPx * 2)));
        frames.push(new Texture({ source: baseTex.source, frame: new Rectangle(x, y, w, h) }));
      }
    }
    sheetFrameCache.set(cacheKey, frames);
    inFlightSheets.delete(cacheKey);
    return frames;
  }).catch((err) => {
    inFlightSheets.delete(cacheKey);
    throw err;
  });
  inFlightSheets.set(cacheKey, p);
  return p;
}

export function clearSheetCache(): void {
  for (const frames of sheetFrameCache.values()) {
    for (const tex of frames) tex.destroy(false);
  }
  sheetFrameCache.clear();
  keyFrameCache.clear();
  inFlightSheets.clear();
}

/**
 * Frustum culling helper: skips rendering/animation for entities outside camera + margin.
 */
export function isInCamera(x: number, y: number, cam: CameraBounds, margin = 160): boolean {
  return (
    x >= cam.x - margin &&
    x <= cam.x + cam.w + margin &&
    y >= cam.y - margin &&
    y <= cam.y + cam.h + margin
  );
}

/**
 * Pre-bakes a soft radial glow texture once (replaces expensive Canvas 2D shadowBlur).
 */
function createGlowTexture(size = 128): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(255,255,255,0.92)");
    g.addColorStop(0.35, "rgba(255,255,255,0.42)");
    g.addColorStop(0.75, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(canvas);
}

/**
 * Phase 3 Progressive GPU Renderer (PixiJS v8)
 * Supports:
 * - Tiled <=2048px backdrop layer with camera-viewport culling
 * - Pooled GPU Sprite batching (zero per-frame allocations)
 * - Additive soft glow halo layer (zero Canvas 2D shadowBlur)
 * - Batched world-space HP bars
 * - Automatic graceful fallback if WebGL context is unavailable
 */
export class PixiSceneBridge {
  private app: Application | null = null;
  private worldLayer: Container | null = null;
  private backdropLayer: Container | null = null;
  private spriteLayer: Container | null = null;
  private glowLayer: Container | null = null;
  private hpGraphics: Graphics | null = null;
  private glowTex: Texture | null = null;

  private spritePool: Sprite[] = [];
  private glowPool: Sprite[] = [];
  private backdropSprites = new Map<string, Sprite>();
  private loadingTiles = new Set<string>();
  private initialized = false;
  private active = false;
  private lastSpriteCount = 0;
  private lastGlowCount = 0;
  private lastCulledCount = 0;
  private warnedKeys = new Set<string>();
  private gpuUploadQueue: Texture[] = [];
  private gpuUploadTimer: ReturnType<typeof setTimeout> | null = null;
  private onContextLost: ((ev: Event) => void) | null = null;
  private onContextRestored: (() => void) | null = null;

  private warnOnce(tag: string, err: unknown): void {
    if (this.warnedKeys.has(tag)) return;
    this.warnedKeys.add(tag);
    console.warn(`[PixiSceneBridge] ${tag}`, err);
  }

  async init(width: number, height: number, dpr?: number): Promise<boolean> {
    if (this.initialized) return this.active;
    this.initialized = true;
    try {
      const targetDpr = typeof dpr === "number" && dpr > 0 ? dpr : Math.min(window.devicePixelRatio || 1, 2);
      const app = new Application();
      await app.init({
        width: Math.max(1, width),
        height: Math.max(1, height),
        backgroundAlpha: 0,
        antialias: false,
        autoStart: false,
        resolution: targetDpr,
        autoDensity: true,
        preference: "webgl",
      });
      if (app.ticker) app.ticker.stop();
      this.app = app;
      this.worldLayer = new Container();
      this.backdropLayer = new Container();
      this.spriteLayer = new Container();
      this.glowLayer = new Container();
      this.hpGraphics = new Graphics();
      this.worldLayer.addChild(this.backdropLayer, this.spriteLayer, this.glowLayer, this.hpGraphics);
      app.stage.addChild(this.worldLayer);
      this.glowTex = createGlowTexture(128);
      // v7.5.1: Warm up Normal Sprite, Additive Glow/Sprite, and Graphics WebGL shader programs
      // at startup so PixiJS v8 never compiles shaders synchronously mid-team-fight (~600ms stall).
      try {
        const warmNormal = new Sprite(this.glowTex);
        warmNormal.alpha = 0.01;
        warmNormal.width = 2;
        warmNormal.height = 2;
        const warmAdd = new Sprite(this.glowTex);
        warmAdd.blendMode = "add";
        warmAdd.alpha = 0.01;
        warmAdd.width = 2;
        warmAdd.height = 2;
        const warmGlow = new Sprite(this.glowTex);
        warmGlow.blendMode = "add";
        warmGlow.alpha = 0.01;
        warmGlow.width = 2;
        warmGlow.height = 2;
        this.spriteLayer.addChild(warmNormal, warmAdd);
        this.glowLayer.addChild(warmGlow);
        this.hpGraphics.rect(0, 0, 2, 2).fill({ color: 0xffffff, alpha: 0.01 });
        // Also warm up PixiJS v8 standalone `graphics-vertex/fragment` shader (triggered when
        // 4v7 team-fight HP bars exceed Graphics batchMode vertex limit ~100 verts).
        const warmNonBatchGfx = new Graphics();
        warmNonBatchGfx.context.batchMode = "no-batch";
        warmNonBatchGfx.rect(0, 0, 2, 2).fill({ color: 0xffffff, alpha: 0.01 });
        this.worldLayer.addChild(warmNonBatchGfx);
        app.render();
        this.spriteLayer.removeChild(warmNormal, warmAdd);
        this.glowLayer.removeChild(warmGlow);
        this.worldLayer.removeChild(warmNonBatchGfx);
        warmNormal.destroy(false);
        warmAdd.destroy(false);
        warmGlow.destroy(false);
        warmNonBatchGfx.destroy(true);
        this.hpGraphics.clear();
      } catch (_warmErr) {
        // Non-fatal: fallback to lazy shader compile
      }
      const glCanvas = app.canvas as HTMLCanvasElement;
      this.onContextLost = (ev: Event) => {
        ev.preventDefault();
        this.active = false;
        if (window.KaiMLBB?.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.pixiActive = false;
        this.warnOnce("webglcontextlost", "Falling back to Canvas 2D");
      };
      this.onContextRestored = () => {
        this.active = true;
        if (window.KaiMLBB?.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.pixiActive = true;
      };
      glCanvas.addEventListener("webglcontextlost", this.onContextLost);
      glCanvas.addEventListener("webglcontextrestored", this.onContextRestored);
      this.active = true;
      return true;
    } catch (err) {
      this.warnOnce("init", err);
      this.active = false;
      return false;
    }
  }

  isActive(): boolean {
    return this.active && this.app !== null;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.app ? (this.app.canvas as HTMLCanvasElement) : null;
  }

  mountBehind(targetCanvas: HTMLCanvasElement | null): boolean {
    const pixiCanvas = this.getCanvas();
    if (!pixiCanvas || !targetCanvas || !targetCanvas.parentElement) return false;
    if (pixiCanvas.parentElement === targetCanvas.parentElement) return true;
    pixiCanvas.id = "pixi-gpu-canvas";
    pixiCanvas.style.position = "absolute";
    pixiCanvas.style.inset = "0";
    pixiCanvas.style.width = "100%";
    pixiCanvas.style.height = "100%";
    pixiCanvas.style.pointerEvents = "none";
    pixiCanvas.style.zIndex = "0";
    if (!targetCanvas.style.position) targetCanvas.style.position = "relative";
    targetCanvas.style.zIndex = "1";
    targetCanvas.parentElement.insertBefore(pixiCanvas, targetCanvas);
    return true;
  }

  resize(width: number, height: number, dpr?: number): void {
    if (!this.app) return;
    if (typeof dpr === "number" && dpr > 0 && Math.abs(this.app.renderer.resolution - dpr) > 0.01) {
      this.app.renderer.resolution = dpr;
    }
    this.app.renderer.resize(Math.max(1, width), Math.max(1, height));
    const pixiCanvas = this.getCanvas();
    if (pixiCanvas) {
      pixiCanvas.style.width = "100%";
      pixiCanvas.style.height = "100%";
    }
  }

  private drainGpuUploadQueue(): void {
    this.gpuUploadTimer = null;
    if (!this.active || !this.app || this.gpuUploadQueue.length === 0) return;
    const tex = this.gpuUploadQueue.shift();
    if (tex && tex.source) {
      try {
        const renderer = this.app.renderer as unknown as {
          texture?: { initSource?: (s: unknown) => void };
          prepare?: { upload?: (t: unknown) => Promise<void> | void };
        };
        if (renderer.texture && typeof renderer.texture.initSource === "function") {
          renderer.texture.initSource(tex.source);
        } else if (renderer.prepare && typeof renderer.prepare.upload === "function") {
          void renderer.prepare.upload(tex);
        }
      } catch (_err) {
        // Ignore if context lost mid-warmup
      }
    }
    if (this.gpuUploadQueue.length > 0 && this.active) {
      this.gpuUploadTimer = setTimeout(() => this.drainGpuUploadQueue(), 12);
    }
  }

  preloadSheet(key: string, url: string, cols = 4, rows = 4, insetPx = 2): void {
    if (!this.active || keyFrameCache.has(key)) return;
    sliceWebpSheet(url, cols, rows, insetPx)
      .then((frames) => {
        keyFrameCache.set(key, frames);
        if (frames.length > 0 && this.active) {
          this.gpuUploadQueue.push(frames[0]);
          if (this.gpuUploadTimer === null) {
            this.gpuUploadTimer = setTimeout(() => this.drainGpuUploadQueue(), 12);
          }
        }
      })
      .catch((err) => {
        this.warnOnce(`sheet:${key}`, err);
      });
  }

  getSheetFramesSync(key: string): Texture[] | null {
    return keyFrameCache.get(key) ?? null;
  }

  clearTiles(): void {
    if (!this.backdropLayer) return;
    for (const [k, spr] of this.backdropSprites.entries()) {
      this.backdropLayer.removeChild(spr);
      if (this.canvasTileKeys.has(k)) {
        spr.destroy({ texture: true });
      } else {
        spr.destroy(false);
      }
    }
    this.backdropSprites.clear();
    this.loadingTiles.clear();
    this.canvasTileVersions.clear();
    for (const tex of this.imgTexCache.values()) tex.destroy(true);
    this.imgTexCache.clear();
    this.canvasTileKeys.clear();
    this.canvasTileKeys.clear();
    for (const tex of this.imgTexCache.values()) tex.destroy(true);
    this.imgTexCache.clear();
    this.canvasTileKeys.clear();
    this.tileEpoch++;
  }

  private canvasTileVersions = new Map<string, number>();
  private canvasTileKeys = new Set<string>();
  private imgTexCache = new Map<HTMLImageElement, Texture>();
  private tileEpoch = 0;

  setCanvasTile(key: string, canvas: HTMLCanvasElement, version: number, x: number, y: number, w: number, h: number): void {
    if (!this.backdropLayer) return;
    this.backdropLayer.sortableChildren = true;
    const prevVer = this.canvasTileVersions.get(key);
    if (prevVer === version && this.backdropSprites.has(key)) return;
    const old = this.backdropSprites.get(key);
    if (old) {
      this.backdropLayer.removeChild(old);
      old.destroy({ texture: true });
      this.backdropSprites.delete(key);
    }
    const tex = Texture.from(canvas);
    const spr = new Sprite(tex);
    spr.position.set(x, y);
    spr.width = w;
    spr.height = h;
    spr.zIndex = 0;
    this.backdropSprites.set(key, spr);
    this.canvasTileVersions.set(key, version);
    this.canvasTileKeys.add(key);
    this.backdropLayer.addChild(spr);
  }

  setImageTile(key: string, img: HTMLImageElement, x: number, y: number, w: number, h: number, zIndex = 1): boolean {
    if (!this.backdropLayer || !img || !img.complete || img.naturalWidth <= 0) return false;
    this.backdropLayer.sortableChildren = true;
    const existing = this.backdropSprites.get(key);
    if (existing) {
      existing.position.set(x, y);
      existing.width = w;
      existing.height = h;
      existing.zIndex = zIndex;
      return true;
    }
    let tex = this.imgTexCache.get(img);
    if (!tex) {
      tex = new Texture({ source: new ImageSource({ resource: img }) });
      this.imgTexCache.set(img, tex);
    }
    const spr = new Sprite(tex);
    spr.position.set(x, y);
    spr.width = w;
    spr.height = h;
    spr.zIndex = zIndex;
    this.backdropSprites.set(key, spr);
    this.backdropLayer.addChild(spr);
    return true;
  }

  hasTile(key: string): boolean {
    return this.backdropSprites.has(key);
  }

  async ensureTile(key: string, url: string, x: number, y: number, w: number, h: number, zIndex = 0): Promise<void> {
    if (!this.backdropLayer || this.backdropSprites.has(key) || this.loadingTiles.has(key)) return;
    this.backdropLayer.sortableChildren = true;
    this.loadingTiles.add(key);
    const myEpoch = this.tileEpoch;
    try {
      let tex = singleTexCache.get(url);
      if (!tex) {
        tex = await Assets.load<Texture>(url);
        singleTexCache.set(url, tex);
      }
      if (!this.backdropLayer || myEpoch !== this.tileEpoch || this.backdropSprites.has(key)) return;
      const spr = new Sprite(tex);
      spr.position.set(x, y);
      spr.width = w;
      spr.height = h;
      spr.zIndex = zIndex;
      this.backdropSprites.set(key, spr);
      this.backdropLayer.addChild(spr);
    } catch (err) {
      this.warnOnce(`tile:${key}`, err);
    } finally {
      if (myEpoch === this.tileEpoch) this.loadingTiles.delete(key);
    }
  }

  cullBackdropTiles(cam: CameraBounds, margin = 128): number {
    let visible = 0;
    for (const spr of this.backdropSprites.values()) {
      const inView = !(
        spr.x + spr.width < cam.x - margin ||
        spr.x > cam.x + cam.w + margin ||
        spr.y + spr.height < cam.y - margin ||
        spr.y > cam.y + cam.h + margin
      );
      spr.visible = inView;
      if (inView) visible++;
    }
    return visible;
  }

  beginFrame(cam: CameraBounds, zoom = 1): void {
    if (!this.worldLayer) return;
    this.worldLayer.scale.set(zoom, zoom);
    this.worldLayer.position.set(-cam.x * zoom, -cam.y * zoom);
    this.lastSpriteCount = 0;
    this.lastGlowCount = 0;
    this.lastCulledCount = 0;
    if (this.hpGraphics) this.hpGraphics.clear();
  }

  drawSprite(item: PixiDrawSpriteItem, cam: CameraBounds, frameTex?: Texture): boolean {
    if (!this.spriteLayer || !frameTex || !Number.isFinite(item.x) || !Number.isFinite(item.y) || !(item.w > 0) || !(item.h > 0)) return false;
    if (!isInCamera(item.x, item.y, cam, Math.max(160, Math.max(item.w, item.h)))) {
      this.lastCulledCount++;
      return true;
    }
    let spr = this.spritePool[this.lastSpriteCount];
    if (!spr) {
      spr = new Sprite(frameTex);
      spr.anchor.set(0.5, 0.5);
      this.spritePool.push(spr);
      this.spriteLayer.addChild(spr);
    }
    spr.texture = frameTex;
    spr.position.set(item.x, item.y);
    spr.width = item.w;
    spr.height = item.h;
    spr.scale.x = (item.flipX ? -1 : 1) * Math.abs(spr.scale.x);
    spr.rotation = item.rot ?? 0;
    spr.alpha = item.alpha ?? 1;
    spr.tint = item.tint ?? 0xffffff;
    spr.blendMode = item.additive ? "add" : "normal";
    spr.visible = true;
    this.lastSpriteCount++;
    return true;
  }

  drawGlow(item: PixiGlowItem, cam: CameraBounds): boolean {
    if (!this.glowLayer || !this.glowTex) return false;
    if (!isInCamera(item.x, item.y, cam, item.radius + 64)) {
      this.lastCulledCount++;
      return false;
    }
    let spr = this.glowPool[this.lastGlowCount];
    if (!spr) {
      spr = new Sprite(this.glowTex);
      spr.anchor.set(0.5, 0.5);
      spr.blendMode = "add";
      this.glowPool.push(spr);
      this.glowLayer.addChild(spr);
    }
    spr.position.set(item.x, item.y);
    spr.width = item.radius * 2;
    spr.height = item.radius * 2;
    spr.tint = item.color;
    spr.alpha = item.alpha;
    spr.visible = true;
    this.lastGlowCount++;
    return true;
  }

  drawWorldHpBar(x: number, y: number, w: number, h: number, ratio: number, color: number, cam?: CameraBounds): void {
    if (!this.hpGraphics) return;
    if (cam && !isInCamera(x, y, cam, Math.max(80, w))) {
      this.lastCulledCount++;
      return;
    }
    const clamped = Math.max(0, Math.min(1, ratio));
    this.hpGraphics.rect(x - w / 2, y, w, h).fill({ color: 0x0b1510, alpha: 0.85 });
    if (clamped > 0) {
      this.hpGraphics.rect(x - w / 2 + 1, y + 1, (w - 2) * clamped, Math.max(1, h - 2)).fill({ color });
    }
  }

  endFrame(): void {
    for (let i = this.lastSpriteCount; i < this.spritePool.length; i++) {
      this.spritePool[i].visible = false;
    }
    for (let i = this.lastGlowCount; i < this.glowPool.length; i++) {
      this.glowPool[i].visible = false;
    }
    if (this.app && this.active) {
      try {
        this.app.render();
      } catch (err) {
        console.warn("[PixiBridge] WebGL render error; falling back to Canvas 2D:", err);
        this.active = false;
        if (window.KaiMLBB && window.KaiMLBB.ANTI_HANG) {
          window.KaiMLBB.ANTI_HANG.perf.pixiActive = false;
        }
      }
    }
  }

  destroy(): void {
    if (this.gpuUploadTimer !== null) {
      clearTimeout(this.gpuUploadTimer);
      this.gpuUploadTimer = null;
    }
    this.gpuUploadQueue = [];
    if (this.app) {
      const glCanvas = this.app.canvas as HTMLCanvasElement;
      if (this.onContextLost) glCanvas.removeEventListener("webglcontextlost", this.onContextLost);
      if (this.onContextRestored) glCanvas.removeEventListener("webglcontextrestored", this.onContextRestored);
      this.app.destroy(true, { children: true });
      this.app = null;
    }
    this.worldLayer = null;
    this.backdropLayer = null;
    this.spriteLayer = null;
    this.glowLayer = null;
    this.hpGraphics = null;
    this.spritePool = [];
    this.glowPool = [];
    this.backdropSprites.clear();
    this.loadingTiles.clear();
    this.canvasTileVersions.clear();
    if (this.glowTex) { this.glowTex.destroy(true); this.glowTex = null; }
    for (const tex of singleTexCache.values()) tex.destroy(true);
    singleTexCache.clear();
    clearSheetCache();
    this.active = false;
    this.initialized = false;
  }

  getStats(): { active: boolean; sprites: number; glows: number; culled: number; tiles: number } {
    return {
      active: this.active,
      sprites: this.lastSpriteCount,
      glows: this.lastGlowCount,
      culled: this.lastCulledCount,
      tiles: this.backdropSprites.size,
    };
  }
}

export const sharedPixiBridge = new PixiSceneBridge();
