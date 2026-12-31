import { drawOverheadStatusPills } from "./statusCardHud";
import { drawChainLightningArcs } from "./chainLightning";
import { drawLoadoutSkillsVfx } from "./loadoutSkills";
import { drawBakedTilemap2D, isModularTilemap } from "./tilemapEngine";
import { pushMapPropsToDrawList } from "./mapProps";
import { isPointInAllyVision, refreshAlliedVisionCircles, renderFogOfWarOverlay, renderSpyWardsWorld } from "./fogAndWards";
import type { AllyPartner, GameState, LangCode, MinionUnit, TowerUnit, WorldDef } from "./engineTypes";
import type { CameraBounds } from "../types/game";
import { clamp } from "./hudHelpers";
import { renderNeutralBoss } from "./neutralBoss";
import { evaluateChoreographyPose, renderChoreographyOverlay, renderChoreographyUnderlay, renderTieredS1Overlay, renderTieredUltOverlay } from "./heroChoreography";
import { evaluateCompanionMotion, getCompanionActionTimings, heroKeyToCompanionRole, renderCompanionActionFlourish } from "./companionChoreography";
import { computeSpinGhostPose, stepDampedWalkTurn, syncWalkTurnFacing } from "./turnSmoothing";
import { computeStereoPan, evaluateZJumpArc, renderAirborneFloorTelegraph, renderLandingImpactFlash, syncLeapAudioTriggers } from "./leapPhysics";
import { drawAiTelemetryCanvasBadge } from "./aiTelemetry";
import { getPreBattleSecondsLeft, isPreBattleActive } from "./preBattle";
import { isMouseTargetAlive } from "./mouseControls";
import {
  emitGpuGlow,
  getBridge,
  syncPixiBackdropTiles,
  syncPixiOverlayTile,
  tryDrawGpuHpBar,
  tryDrawGpuSprite,
} from "./pixiRenderAdapter";

export interface OverlayRendererDeps {
  getCtx: () => CanvasRenderingContext2D | null;
  getCanvas: () => HTMLCanvasElement | null;
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getLang: () => LangCode;
  getSelectedMapId: () => string;
  getCalmMode: () => boolean;
  getShowAiTelemetry?: () => boolean;
  getBaseZoom: () => number;
  getAmbientMotes: () => { x: number; y: number; spd: number; phase: number; size: number }[];
  getAim: () => { active: boolean; skill: string | null; dx: number; dy: number; canceled: boolean };
  t: (key: string) => string;
  ASSETS: Record<string, string>;
  IMGS: Record<string, HTMLImageElement>;
  PARALLEL_KINGS: Record<string, any>;
  TERRAIN: Record<string, any> | null;
  COMBAT: Record<string, any> | null;
  SQUAD: Record<string, any> | null;
  isKaiAtBaseShop: () => boolean;
  isKaiHiddenFromRival: () => boolean;
  hasAllyMinionNear: (x: number, y: number, dist?: number) => boolean;
  renderUnitStatuses: (unit: any, x: number, y: number, size: number) => void;
  renderMinimap: (camBounds?: { x: number; y: number; w: number; h: number }) => void;
}


const _projGlowCache = new Map<string, HTMLCanvasElement>();
function getProjGlowStamp(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const cached = _projGlowCache.get(color);
  if (cached) return cached;
  if (_projGlowCache.size >= 32) _projGlowCache.clear();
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
function getSoftBloomStamp(color: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  let c = _softBloomCache.get(color);
  if (c) return c;
  if (_softBloomCache.size >= 32) _softBloomCache.clear();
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
function getViewportVignette(vw: number, vh: number, mapId = ""): HTMLCanvasElement | null {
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
function getUnitSoftShadowStamp(): HTMLCanvasElement | null {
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

export function createOverlayRenderer(deps: OverlayRendererDeps) {
  const {
    t,
    ASSETS,
    IMGS,
    PARALLEL_KINGS,
    TERRAIN,
    COMBAT,
    SQUAD,
    isKaiAtBaseShop,
    hasAllyMinionNear,
    renderUnitStatuses,
    renderMinimap,
  } = deps;

  let pixiGpuFrameActive = false;
  let activeCamBounds: CameraBounds = { x: 0, y: 0, w: 1280, h: 720 };
  let miniAcc = 0;

  function inView(x: number, y: number, pad = 160): boolean {
    return (
      x >= activeCamBounds.x - pad &&
      x <= activeCamBounds.x + activeCamBounds.w + pad &&
      y >= activeCamBounds.y - pad &&
      y <= activeCamBounds.y + activeCamBounds.h + pad
    );
  }

  function drawShadow(x: number, y: number, rx: number, ry: number, alpha = 1) {
    if (!inView(x, y, Math.max(80, rx + 20))) return;
    const ctx = deps.getCtx(); if (!ctx) return;
    const clampedA = Math.max(0.15, Math.min(1, alpha));
    const stamp = getUnitSoftShadowStamp();
    if (stamp) {
      const drx = rx * 1.18;
      const dry = ry * 1.18;
      ctx.save();
      ctx.globalAlpha = clampedA;
      ctx.drawImage(stamp, x - drx, y + 14 - dry, drx * 2, dry * 2);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = `rgba(10, 14, 22, ${(0.34 * clampedA).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 14, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpriteCell(img: HTMLImageElement | undefined, col: number, row: number, dx: number, dy: number, dw: number, dh: number, flipX = false, alpha = 1, insetPx = 0, rot = 0) {
    const ctx = deps.getCtx(); if (!ctx) return false;
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const isLocalOrigin = dx === 0 && dy === 0;
    if (!isLocalOrigin) {
      if (!inView(dx, dy, Math.max(160, Math.max(dw, dh)))) return true;
      if (pixiGpuFrameActive && tryDrawGpuSprite(img, col, row, dx, dy, dw, dh, flipX, alpha, activeCamBounds, rot)) {
        return true;
      }
    }
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, dy);
    if (rot) ctx.rotate(rot);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, col * cw + insetPx, row * ch + insetPx, cw - insetPx * 2, ch - insetPx * 2, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return true;
  }

  function drawSmoothSpriteCell(img: HTMLImageElement | undefined, phase: number, row: number, dx: number, dy: number, dw: number, dh: number, flipX = false, alpha = 1, loopCount = 4, startCol = 0) {
    const ctx = deps.getCtx(); if (!ctx) return false;
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const norm = ((phase % loopCount) + loopCount) % loopCount;
    const idx = Math.floor(norm);
    const frac = norm - idx;
    const colA = startCol + idx;
    const colB = startCol + ((idx + 1) % loopCount);
    const isLocalOrigin = dx === 0 && dy === 0;
    if (!isLocalOrigin) {
      if (!inView(dx, dy, Math.max(160, Math.max(dw, dh)))) return true;
      if (pixiGpuFrameActive && tryDrawGpuSprite(img, colA, row, dx, dy, dw, dh, flipX, alpha, activeCamBounds)) {
        return true;
      }
    }
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.translate(dx, dy);
    if (flipX) ctx.scale(-1, 1);
    if (frac > 0.62 && colA !== colB) {
      const t = (frac - 0.62) / 0.38;
      const blend = t * t * (3 - 2 * t);
      ctx.globalAlpha = alpha * (1 - blend * 0.65);
      ctx.drawImage(img, colA * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
      ctx.globalAlpha = alpha * blend;
      ctx.drawImage(img, colB * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, colA * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
    }
    ctx.restore();
    return true;
  }

  function drawHpBar(x: number, y: number, w: number, h: number, ratio: number, color: string) {
    const ctx = deps.getCtx(); if (!ctx) return;
    if (pixiGpuFrameActive && tryDrawGpuHpBar(x, y, w, h, ratio, color, activeCamBounds)) {
      return;
    }
    ctx.fillStyle = "rgba(10, 18, 14, 0.84)";
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2 + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, ratio)), h - 2);
  }

  function drawCanvasHpBar(
    x: number,
    y: number,
    w: number,
    h: number,
    ratio: number,
    color: string,
    borderColor = "rgba(8, 15, 12, 0.94)",
    segments = 0
  ) {
    const ctx = deps.getCtx(); if (!ctx) return;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const left = x - w / 2;
    const fillW = Math.max(0, (w - 3) * clamped);
    ctx.save();
    ctx.fillStyle = "rgba(8, 15, 12, 0.90)";
    ctx.fillRect(left, y, w, h);
    if (fillW > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(left + 1.5, y + 1.5, fillW, Math.max(1, h - 3));
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(left + 1.5, y + 1.5, fillW, Math.min(2, Math.max(1, h - 3)));
    }
    if (segments > 1) {
      ctx.fillStyle = "rgba(8, 15, 12, 0.55)";
      for (let si = 1; si < segments; si++) {
        const sx = Math.round(left + (w * si) / segments);
        ctx.fillRect(sx, y + 1.5, 1, Math.max(1, h - 3));
      }
    }
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, y, w, h);
    ctx.restore();
  }

  function drawStunStars(x: number, y: number) {
    const ctx = deps.getCtx(); if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 48, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ang = deps.getState()!.time * 5.2 + i * (Math.PI * 2 / 3);
      const sx = x + Math.cos(ang) * 26;
      const sy = y - 48 + Math.sin(ang) * 9;
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    const ctx = deps.getCtx();
    const canvas = deps.getCanvas();
    if (!ctx || !canvas || !deps.getState()) return;
    refreshAlliedVisionCircles(deps.getState()!, deps.getWorld());
    const vw = Math.max(0, Math.round(canvas.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 0)));
    const vh = Math.max(0, Math.round(canvas.clientHeight || (typeof window !== "undefined" ? window.innerHeight : 0)));
    if (vw <= 0 || vh <= 0) return;
    const isMobVp = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 620;
    const targetDpr = Math.min((typeof window !== "undefined" && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0) ? window.devicePixelRatio : 1, isMobVp ? 1.75 : 2);
    const targetBufW = Math.max(1, Math.round(vw * targetDpr));
    const targetBufH = Math.max(1, Math.round(vh * targetDpr));
    if (canvas.width !== targetBufW || canvas.height !== targetBufH) {
      canvas.width = targetBufW;
      canvas.height = targetBufH;
      const pbSync = getBridge();
      if (pbSync && pbSync.isActive()) pbSync.resize(vw, vh, targetDpr);
    }
    ctx.setTransform(targetDpr, 0, 0, targetDpr, 0, 0);

    const sx = deps.getState()!.camera.shake > 0 ? (Math.random() - 0.5) * deps.getState()!.camera.shake : 0;
    const sy = deps.getState()!.camera.shake > 0 ? (Math.random() - 0.5) * deps.getState()!.camera.shake : 0;
    const coverFloor = Math.max(vw / Math.max(1, deps.getWorld().W), vh / Math.max(1, deps.getWorld().H));
    const curZ = Math.max(coverFloor, deps.getBaseZoom() * (deps.getCalmMode() ? 1.0 : (deps.getState()!.camera.zoom || 1.0)));
    const effW = vw / Math.max(0.15, curZ);
    const effH = vh / Math.max(0.15, curZ);
    const camX = clamp(deps.getState()!.camera.x + sx, 0, Math.max(0, deps.getWorld().W - effW));
    const camY = clamp(deps.getState()!.camera.y + sy, 0, Math.max(0, deps.getWorld().H - effH));
    activeCamBounds.x = camX; activeCamBounds.y = camY; activeCamBounds.w = effW; activeCamBounds.h = effH;
    const pixiBridge = getBridge();
    pixiGpuFrameActive = Boolean(pixiBridge && pixiBridge.isActive());
    let pixiBackdropReady = false;
    if (pixiGpuFrameActive && pixiBridge) {
      ctx.clearRect(0, 0, vw, vh);
      pixiBridge.beginFrame(activeCamBounds, curZ);
      pixiBackdropReady = syncPixiBackdropTiles(deps.getSelectedMapId(), deps.getWorld(), ASSETS, activeCamBounds, IMGS);
      if (deps.getState()!.heart && deps.getState()!.heart.hp > 0) emitGpuGlow(deps.getState()!.heart.x, deps.getState()!.heart.y, 130, "#34d399", 0.36, activeCamBounds);
      if (deps.getState()!.rift && deps.getState()!.rift.hp > 0) emitGpuGlow(deps.getState()!.rift.x, deps.getState()!.rift.y, 135, "#a855f7", 0.36, activeCamBounds);
      if (deps.getState()!.kai && deps.getState()!.kai.respawnTimer <= 0) {
        if (deps.getState()!.kai.ultActiveTimer > 0) emitGpuGlow(deps.getState()!.kai.x, deps.getState()!.kai.y, 185, "#fde047", 0.42, activeCamBounds);
        else if (deps.getState()!.kai.overdriveTimer > 0) emitGpuGlow(deps.getState()!.kai.x, deps.getState()!.kai.y, 92, "#6ee7b7", 0.34, activeCamBounds);
      }
      (deps.getState()!.enemyHeroes || []).forEach((rv) => {
        if (rv && rv.respawnTimer <= 0) emitGpuGlow(rv.x, rv.y, 68, rv.color || "#c084fc", 0.22, activeCamBounds);
      });
    }
    ctx.save();
    if (Math.abs(curZ - 1) > 0.002) {
      ctx.scale(curZ, curZ);
    }
    ctx.translate(-camX, -camY);

    // Z=0: Viewport-Culled & Source-Cropped 2x2 High-Res Tiled Valley OR Seamless 1-Lane Royal Causeway
    const viewL = Math.max(0, Math.floor(camX - 2));
    const viewT = Math.max(0, Math.floor(camY - 2));
    const viewR = Math.min(deps.getWorld().W, Math.ceil(camX + effW + 4));
    const viewB = Math.min(deps.getWorld().H, Math.ceil(camY + effH + 4));
    if (!pixiBackdropReady && (effW > deps.getWorld().W || effH > deps.getWorld().H)) {
      ctx.fillStyle = "#224a34";
      ctx.fillRect(camX - 2, camY - 2, effW + 6, effH + 6);
    }
    if (pixiBackdropReady) {
      // GPU PixiJS backdrop tiles rendered behind transparent Canvas 2D overlay
    } else if ((deps.getWorld().tiles?.length || 0) > 0) {
      const wTiles = deps.getWorld().tiles!;
      for (let ti = 0; ti < wTiles.length; ti++) {
        const tile = wTiles[ti];
        const ix = Math.max(tile.x, viewL);
        const iy = Math.max(tile.y, viewT);
        const ir = Math.min(tile.x + tile.w, viewR);
        const ib = Math.min(tile.y + tile.h, viewB);
        const iw = ir - ix;
        const ih = ib - iy;
        if (iw <= 0 || ih <= 0) continue;
        const tImg = IMGS[tile.key];
        if (tImg && tImg.complete && tImg.naturalWidth > 0) {
          const sxScale = tImg.naturalWidth / tile.w;
          const syScale = tImg.naturalHeight / tile.h;
          ctx.drawImage(
            tImg,
            (ix - tile.x) * sxScale, (iy - tile.y) * syScale, iw * sxScale, ih * syScale,
            ix, iy, iw, ih
          );
        } else {
          ctx.fillStyle = "#224a34";
          ctx.fillRect(ix, iy, iw, ih);
        }
      }
    } else if (isModularTilemap(deps.getSelectedMapId())) {
      drawBakedTilemap2D(ctx, deps.getSelectedMapId(), IMGS, viewL, viewT, viewR, viewB);
    } else if (IMGS.backdrop && IMGS.backdrop.complete && IMGS.backdrop.naturalWidth > 0) {
      const visX = viewL;
      const visY = viewT;
      const visW = Math.max(1, viewR - viewL);
      const visH = Math.max(1, viewB - viewT);
      const scaleX = IMGS.backdrop.naturalWidth / deps.getWorld().W;
      const scaleY = IMGS.backdrop.naturalHeight / deps.getWorld().H;
      ctx.drawImage(
        IMGS.backdrop,
        visX * scaleX, visY * scaleY, visW * scaleX, visH * scaleY,
        visX, visY, visW, visH
      );
    } else {
      ctx.fillStyle = "#224a34";
      ctx.fillRect(Math.max(0, camX), Math.max(0, camY), effW + 8, effH + 8);
    }

    // Z=1: Living Territorial Sunlit Bloom + Dynamic Water Shimmer
    ctx.save();
    const terrGrad = ctx.createLinearGradient(0, 0, deps.getState()!.sunlitFrontX + 220, 0);
    terrGrad.addColorStop(0, "rgba(254, 249, 195, 0.08)");
    terrGrad.addColorStop(0.85, "rgba(52, 211, 153, 0.09)");
    terrGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = terrGrad;
    ctx.fillRect(0, 0, deps.getState()!.sunlitFrontX + 220, deps.getWorld().H);
    ctx.restore();
    if (!deps.getCalmMode()) {
      const stShim = deps.getState()!;
      const tShim = stShim.time;
      const wHShim = deps.getWorld().H;
      const _curMapShimmer = deps.getSelectedMapId ? deps.getSelectedMapId() : "";
      const hasWaterCheck = Boolean(TERRAIN && typeof TERRAIN.getZone === "function" && typeof TERRAIN.isWaterZone === "function");
      const sfShim = stShim.sunlitFrontX;
      ctx.save();
      ctx.fillStyle = _curMapShimmer === "luminous_mire_modular" ? "rgba(186, 255, 244, 0.34)" : "rgba(224, 246, 255, 0.36)";
      const glintCount = 20;
      for (let i = 0; i < glintCount; i++) {
        const wy = ((tShim * (24 + (i % 3) * 8) + i * (wHShim / glintCount)) % wHShim);
        const frac = wy / wHShim;
        let wx = 1920;
        if (_curMapShimmer === "sanctuary_valley_modular") {
          // Follow Y-fork NW/NE upper branches + central lagoon + lower trunk
          if (wy < 1180) {
            const branchSign = (i % 2 === 0) ? -1 : 1;
            const spread = (1 - wy / 1180) * 820;
            wx = 2560 + branchSign * (220 + spread) + Math.sin(tShim * 1.2 + i) * 44;
          } else {
            const lagSpread = Math.exp(-Math.pow((wy - 1440) / 420, 2)) * 280;
            wx = 2560 + Math.sin(i * 2.1 + tShim * 0.9) * (95 + lagSpread) - (wy > 1800 ? (wy - 1800) * 0.36 : 0);
          }
        } else if (_curMapShimmer === "luminous_mire_modular") {
          const lagSpread = Math.exp(-Math.pow((wy - 1180) / 460, 2)) * 310;
          wx = 2100 + Math.sin(i * 1.9 + tShim * 0.85) * (90 + lagSpread);
        } else if (_curMapShimmer === "royal_causeway_modular") {
          // Follow S-curve river centerline from NW (1540) through (1920,1080) to SE (2020)
          wx = 1780 + frac * 240 + Math.sin(frac * Math.PI * 2.6 - 0.6) * 195 + Math.sin(tShim * 1.3 + i) * 42;
        } else {
          // Sakura Shrine gentle S-curve + central lagoon swell
          const lagSpread = Math.exp(-Math.pow((wy - 1140) / 380, 2)) * 185;
          wx = 1920 + Math.sin(frac * Math.PI * 2) * 52 + Math.sin(i * 2.3 + tShim * 1.0) * (72 + lagSpread);
        }
        if (!inView(wx, wy, 48)) continue;
        if (TERRAIN && hasWaterCheck) {
          if (!TERRAIN.isWaterZone(TERRAIN.getZone(wx, wy, sfShim)) ||
              !TERRAIN.isWaterZone(TERRAIN.getZone(wx - 24, wy, sfShim)) ||
              !TERRAIN.isWaterZone(TERRAIN.getZone(wx + 24, wy, sfShim))) continue;
        }
        const twk = 0.45 + 0.55 * Math.sin(tShim * 2.4 + i * 1.7);
        const rxG = 18 + (i % 4) * 6;
        ctx.globalAlpha = 0.42 * twk;
        ctx.beginPath();
        ctx.ellipse(wx, wy, rxG, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (deps.getState()!.kai.overdriveTimer > 0) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, 0, deps.getWorld().W, 0);
      grad.addColorStop(0, "rgba(253, 224, 71, 0.22)");
      grad.addColorStop(0.55, "rgba(52, 211, 153, 0.16)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0.08)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, deps.getWorld().W, deps.getWorld().H);
      ctx.restore();
    }

    if (TERRAIN) {
      TERRAIN.renderTerrainGround(ctx, deps.getState()!, deps.getCalmMode(), deps.getLang(), t, IMGS);
    }

    // Z=1.5: Unique Per-Map Whole-Piece West Citadel & Integrated Atelier (v8.0.0)
    // Drawn into PixiJS backdropLayer (zIndex=1, strictly behind spriteLayer/glowLayer) when Pixi is active,
    // or directly on Canvas 2D fallback so Sage Lin & all Pixi units always render cleanly in front!
    const curMapForCitadel = deps.getSelectedMapId ? deps.getSelectedMapId() : "";
    const citadelLayout =
      curMapForCitadel === "royal_causeway_modular"
        ? { assetKey: "rcWestImperialCitadelV2", x: 75, y: 545, w: 980, h: 924, waterX: 305, waterY: 1015, courtyardX: 430, courtyardY: 1085 }
        : curMapForCitadel === "sanctuary_valley_modular"
          ? { assetKey: "svWestCitadelBasilica", x: -20, y: 925, w: 1095, h: 1090, waterX: 465, waterY: 1440, courtyardX: 555, courtyardY: 1465 }
          : curMapForCitadel === "luminous_mire_modular"
            ? { assetKey: "lmWestCitadelLanternTree", x: -18, y: 650, w: 1050, h: 974, waterX: 588, waterY: 1245, courtyardX: 588, courtyardY: 1245 }
            : curMapForCitadel === "sakura_shrine_modular"
              ? { assetKey: "sakuraCitadelWhole", x: 55, y: 675, w: 840, h: 795, waterX: 280, waterY: 1040, courtyardX: 475, courtyardY: 1080 }
              : null;
    let pixiCitadelReady = false;
    const citadelImg = citadelLayout ? IMGS[citadelLayout.assetKey] : undefined;
    if (citadelLayout && pixiGpuFrameActive) {
      pixiCitadelReady = syncPixiOverlayTile(
        `citadel:${curMapForCitadel}`,
        citadelImg,
        citadelLayout.x,
        citadelLayout.y,
        citadelLayout.w,
        citadelLayout.h,
        activeCamBounds
      );
    }
    if (
      citadelLayout &&
      !pixiCitadelReady &&
      citadelImg &&
      citadelImg.complete &&
      citadelImg.naturalWidth > 0 &&
      inView(citadelLayout.x + citadelLayout.w * 0.5, citadelLayout.y + citadelLayout.h * 0.5, Math.max(citadelLayout.w, citadelLayout.h) * 0.65)
    ) {
      const aoW = getUnitSoftShadowStamp();
      if (aoW) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.drawImage(aoW, citadelLayout.x + citadelLayout.w * 0.06, citadelLayout.y + citadelLayout.h * 0.14, citadelLayout.w * 0.88, citadelLayout.h * 0.82);
        ctx.restore();
      }
      ctx.drawImage(citadelImg, citadelLayout.x, citadelLayout.y, citadelLayout.w, citadelLayout.h);
    }

    // Z=1.5b: Unified Whole-Piece East Citadel (Sanctuary Valley · Sylvan Elegance & Luminous Mire · Elegance)
    const eastCitadelLayout =
      curMapForCitadel === "royal_causeway_modular"
        ? { assetKey: "rcEastObsidianFortressV2", x: 2815, y: 570, w: 1005, h: 982 }
        : curMapForCitadel === "sanctuary_valley_modular"
          ? { assetKey: "svEastCitadelCathedral", x: 4035, y: 915, w: 1090, h: 1090 }
        : curMapForCitadel === "luminous_mire_modular"
          ? { assetKey: "lmEastCitadelObsidianBog", x: 3175, y: 690, w: 1020, h: 950 }
          : curMapForCitadel === "sakura_shrine_modular"
            ? { assetKey: "sakuraVoidCitadelWhole", x: 2925, y: 675, w: 845, h: 810 }
            : null;
    let pixiEastCitadelReady = false;
    const eastCitadelImg = eastCitadelLayout ? IMGS[eastCitadelLayout.assetKey] : undefined;
    if (eastCitadelLayout && pixiGpuFrameActive) {
      pixiEastCitadelReady = syncPixiOverlayTile(
        `eastCitadel:${curMapForCitadel}`,
        eastCitadelImg,
        eastCitadelLayout.x,
        eastCitadelLayout.y,
        eastCitadelLayout.w,
        eastCitadelLayout.h,
        activeCamBounds
      );
    }
    if (
      eastCitadelLayout &&
      !pixiEastCitadelReady &&
      eastCitadelImg &&
      eastCitadelImg.complete &&
      eastCitadelImg.naturalWidth > 0 &&
      inView(eastCitadelLayout.x + eastCitadelLayout.w * 0.5, eastCitadelLayout.y + eastCitadelLayout.h * 0.5, Math.max(eastCitadelLayout.w, eastCitadelLayout.h) * 0.65)
    ) {
      const aoE = getUnitSoftShadowStamp();
      if (aoE) {
        ctx.save();
        ctx.globalAlpha = 0.50;
        ctx.drawImage(aoE, eastCitadelLayout.x + eastCitadelLayout.w * 0.06, eastCitadelLayout.y + eastCitadelLayout.h * 0.14, eastCitadelLayout.w * 0.88, eastCitadelLayout.h * 0.82);
        ctx.restore();
      }
      ctx.drawImage(eastCitadelImg, eastCitadelLayout.x, eastCitadelLayout.y, eastCitadelLayout.w, eastCitadelLayout.h);
      const riftBloom = getSoftBloomStamp("rgba(168, 85, 247, 0.28)");
      if (riftBloom) {
        const rCx = eastCitadelLayout.x + eastCitadelLayout.w * 0.50;
        const rCy = eastCitadelLayout.y + eastCitadelLayout.h * 0.52;
        const rRad = eastCitadelLayout.w * 0.24;
        ctx.save();
        ctx.globalAlpha = 0.68 + 0.18 * Math.sin(deps.getState()!.time * 2.2);
        ctx.drawImage(riftBloom, rCx - rRad, rCy - rRad, rRad * 2, rRad * 2);
        ctx.restore();
      }
    }

    // Z=2: Telegraphs, Shockwaves, Aim Indicator, Revitalize Spring
    deps.getState()!.telegraphs.forEach((tg: any) => {
      if (COMBAT) { COMBAT.renderElementalTelegraph(ctx, tg, deps.getState()!.time); return; }
      const p = 1 - tg.t / tg.maxT;
      ctx.save();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(220, 38, 38, 0.16)"; ctx.fill();
      ctx.strokeStyle = tg.color; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * p, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(236, 72, 153, 0.3)"; ctx.fill();
      ctx.restore();
    });
    deps.getState()!.shockwaves.forEach((sw) => {
      if (!inView(sw.x, sw.y, sw.maxR + 24)) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, Math.max(0.5, Number.isFinite(sw.r) ? sw.r : 0.5), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    if (deps.getAim().active && !deps.getAim().canceled) {
      ctx.save();
      const ang = Math.atan2(deps.getAim().dy, deps.getAim().dx);
      if (deps.getAim().skill === "ult") {
        ctx.beginPath(); ctx.arc(deps.getState()!.kai.x, deps.getState()!.kai.y, 170, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(253, 224, 71, 0.12)"; ctx.fill();
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.stroke();
      } else if (deps.getAim().skill === "s2") {
        const lx = deps.getState()!.kai.x + deps.getAim().dx * 166, ly = deps.getState()!.kai.y + deps.getAim().dy * 166;
        ctx.strokeStyle = "#fb7185"; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(deps.getState()!.kai.x, deps.getState()!.kai.y); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.beginPath(); ctx.arc(lx, ly, 115, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(251, 113, 133, 0.14)"; ctx.fill();
        ctx.stroke();
      } else {
        const w = 19 + ((deps.getState()!.kai.skillRanks.s1 || 1) - 1) * 3.5;
        ctx.translate(deps.getState()!.kai.x, deps.getState()!.kai.y);
        ctx.rotate(ang);
        const aimGrad = ctx.createLinearGradient(0, 0, 540, 0);
        aimGrad.addColorStop(0, "rgba(253, 224, 71, 0.26)");
        aimGrad.addColorStop(0.75, "rgba(251, 146, 60, 0.16)");
        aimGrad.addColorStop(1, "rgba(251, 146, 60, 0.02)");
        ctx.beginPath();
        ctx.moveTo(0, -w); ctx.lineTo(522, -w); ctx.lineTo(544, 0); ctx.lineTo(522, w); ctx.lineTo(0, w); ctx.closePath();
        ctx.fillStyle = aimGrad; ctx.fill();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.78)"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke();
      }
      ctx.restore();
    }
    if (deps.getState()!.kai.revitalizeTimer > 0) {
      ctx.save();
      ctx.beginPath(); ctx.arc(deps.getState()!.kai.revX, deps.getState()!.kai.revY, 130, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(52, 211, 153, 0.22)"; ctx.fill();
      ctx.strokeStyle = "#6ee7b7"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }

    // Z=2.2: Curated Sanctuary Valley & Causeway Environmental Landmark Props (CUSTOM_33) + Sporepuff Toad Guardians (CUSTOM_34 row 1)
    if (curMapForCitadel !== "sanctuary_valley_modular" && curMapForCitadel !== "luminous_mire_modular" && curMapForCitadel !== "royal_causeway_modular" && curMapForCitadel !== "sakura_shrine_modular" && IMGS.valleyProps && IMGS.valleyProps.complete && IMGS.valleyProps.naturalWidth > 0) {
      const isBig = deps.getWorld().W >= 4000;
      const propList = isBig ? [
        // Sanctuary Base terrace accents (row 0/1/2/3: [col, row, x, y, size])
        [0, 1, 560, 1080, 92], [2, 2, 740, 1180, 76], [2, 2, 740, 1690, 76],
        [0, 2, 920, 1060, 94], [1, 3, 860, 1790, 82], [3, 3, 1160, 1060, 68],
        // Top & Bottom Lotus Bridge lanterns
        [0, 0, 2140, 620, 70], [1, 0, 2860, 620, 70], [0, 0, 2140, 2240, 70], [1, 0, 2860, 2240, 70],
        // River & jungle flora
        [2, 0, 1780, 1180, 68], [1, 2, 1840, 1710, 78], [2, 2, 2320, 1280, 72],
        [2, 2, 2720, 1600, 72], [1, 1, 1680, 560, 86], [2, 3, 2560, 1090, 84],
        // Void Rift obsidian landmarks
        [3, 0, 3920, 960, 76], [3, 0, 3920, 1920, 76], [3, 1, 4240, 1160, 92], [3, 2, 4180, 1720, 88]
      ] : [
        [0, 0, 680, 510, 62], [2, 2, 860, 960, 62], [1, 0, 1520, 500, 62],
        [1, 2, 1160, 980, 72], [3, 0, 2380, 510, 64], [3, 2, 2560, 970, 74]
      ];
      const viewX0 = camX - 160, viewX1 = camX + effW + 160;
      propList.forEach(([pc, pr, px, py, psz]) => {
        if (citadelLayout && px < 1220) return;
        if (px < viewX0 || px > viewX1 || py < camY - 160 || py > camY + effH + 160) return;
        drawShadow(px, py + psz * 0.24, psz * 0.34, psz * 0.14);
        drawSpriteCell(IMGS.valleyProps, pc, pr, px, py, psz, psz);
      });
    }
    if (deps.getWorld().W >= 4000 && IMGS.extraSummons && IMGS.extraSummons.complete && IMGS.extraSummons.naturalWidth > 0) {
      const viewX0 = camX - 160, viewX1 = camX + effW + 160;
      const viewY0 = camY - 160, viewY1 = camY + effH + 160;
      const tf = Math.floor(deps.getState()!.time * 3.5) % 4;
      [[2240, 1340], [2820, 1540]].forEach(([tx, ty], ti) => {
        if (tx < viewX0 || tx > viewX1 || ty < viewY0 || ty > viewY1) return;
        drawShadow(tx, ty + 18, 22, 9);
        drawSpriteCell(IMGS.extraSummons, (tf + ti) % 4, 1, tx, ty, 64, 64, ti === 1);
      });
    }

    // Z=2.4: Active Royal Causeway Stealth Bushes (6 deps.getWorld().BUSHES with Vision Break + Ward Lantern Reveal VFX!)
    (deps.getWorld().BUSHES || []).forEach((b, bi) => {
      if (deps.getState()!.kai.wardTimer > 0) {
        const pulse = 0.65 + 0.35 * Math.sin(deps.getState()!.time * 5 + bi);
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 * pulse})`;
        ctx.fillStyle = `rgba(254, 240, 138, ${0.14 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6 + 4 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const kaiInside = deps.getState()!.kai.respawnTimer <= 0 && Math.hypot(deps.getState()!.kai.x - b.x, deps.getState()!.kai.y - b.y) <= b.r;
      const sway = Math.sin(deps.getState()!.time * 2.2 + bi * 1.3) * 2.5;
      ctx.save();
      const skipVectorBush = deps.getSelectedMapId && (deps.getSelectedMapId() === "luminous_mire_modular" || deps.getSelectedMapId() === "royal_causeway_modular" || deps.getSelectedMapId() === "sakura_shrine_modular");
      if (!skipVectorBush) {
        ctx.globalAlpha = kaiInside ? 0.56 : 0.88;
        ctx.fillStyle = "rgba(6, 32, 20, 0.42)";
        ctx.beginPath(); ctx.ellipse(b.x, b.y + 18, b.r * 0.92, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        const tufts = [[-26, 4, 34], [26, 6, 32], [0, -14, 38], [-14, -8, 28], [16, -6, 28], [0, 8, 34]];
        tufts.forEach(([ox, oy, tr], ti) => {
          ctx.fillStyle = ti % 2 === 0 ? "#166534" : "#15803d";
          ctx.beginPath(); ctx.arc(b.x + ox + sway * 0.5, b.y + oy, tr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(110, 231, 183, 0.28)";
          ctx.beginPath(); ctx.arc(b.x + ox - 5 + sway * 0.5, b.y + oy - 6, tr * 0.55, 0, Math.PI * 2); ctx.fill();
        });
      }
      if (kaiInside) {
        ctx.strokeStyle = "rgba(110, 231, 183, 0.85)"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });

    // Z=2.5: Base Botanical Atelier Soft Ground Halo (replaces harsh roof-cutting dashed circle)
    const atBaseNow = isKaiAtBaseShop();
    ctx.save();
    const sz = deps.getWorld().SHOP_ZONE;
    const pulse = deps.getCalmMode() ? 1 : (1 + Math.sin(deps.getState()!.time * 2.6) * 0.025);
    const useCitadelHalo = Boolean(citadelLayout) && deps.getState()!.playerFaction !== "void";
    const shopRingR = useCitadelHalo ? Math.min(76, sz.r * 0.45) : sz.r - 28;
    const shopRingX = useCitadelHalo ? citadelLayout!.courtyardX : sz.x;
    const shopRingY = useCitadelHalo ? citadelLayout!.waterY + 18 : sz.y + 42;
    const haloStamp = getSoftBloomStamp(atBaseNow ? "rgba(253, 224, 71, 0.24)" : "rgba(52, 211, 153, 0.14)");
    if (haloStamp) {
      const hr = shopRingR * pulse * 1.15;
      ctx.drawImage(haloStamp, shopRingX - hr, shopRingY - hr, hr * 2, hr * 2);
    }
    ctx.beginPath(); ctx.arc(shopRingX, shopRingY, shopRingR * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = atBaseNow ? "rgba(251, 191, 36, 0.55)" : "rgba(110, 231, 183, 0.26)";
    ctx.lineWidth = atBaseNow ? 2.2 : 1.4;
    ctx.stroke();
    ctx.restore();

    // Z=2.6: v8.41.0 Sanctuary & Rift Pre-Battle Gate Barriers (10s Prep Phase)
    if (isPreBattleActive(deps.getState())) {
      const stPb = deps.getState()!;
      const pbSecs = getPreBattleSecondsLeft(stPb);
      const rot = deps.getCalmMode() ? 0 : (performance.now() * 0.00055);
      ctx.save();
      const pbAdv = deps.getWorld().ADV_DIR ?? (stPb.heart.x < stPb.rift.x ? 1 : -1);
      const hx = stPb.heart.x + 120 * pbAdv;
      const hy = stPb.heart.y;
      ctx.beginPath();
      ctx.arc(hx, hy, 250, 0, Math.PI * 2);
      ctx.strokeStyle = pbSecs <= 3 ? "rgba(253, 224, 71, 0.85)" : "rgba(52, 211, 153, 0.68)";
      ctx.lineWidth = 3.2;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -rot * 48;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(stPb.rift.x - 120 * pbAdv, stPb.rift.y, 250, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.52)";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = rot * 44;
      ctx.stroke();
      ctx.restore();
    }

    // Z=3 & Z=4: Contact Shadows + Y-Sorted Architectural Props & Entities
    const drawList = [];
    drawList.push({ y: sz.y + 52, fn: () => {
      if (!citadelLayout && curMapForCitadel !== "royal_causeway_modular" && curMapForCitadel !== "sakura_shrine_modular") {
        drawShadow(sz.x, sz.y + 52, 96, 36);
        const curMapId = deps.getSelectedMapId ? deps.getSelectedMapId() : "";
        const usePergola = curMapId !== "sakura_shrine_modular" && IMGS.legoAtelierPergolaMain && IMGS.legoAtelierPergolaMain.complete && IMGS.legoAtelierPergolaMain.naturalWidth > 0;
        if (usePergola) {
          ctx.drawImage(IMGS.legoAtelierPergolaMain, sz.x - 168, sz.y - 178, 336, 344);
        } else if (IMGS.shopPavilion && IMGS.shopPavilion.complete && IMGS.shopPavilion.naturalWidth > 0) {
          ctx.drawImage(IMGS.shopPavilion, sz.x - 105, sz.y - 142, 210, 245);
        }
      }
      if (!atBaseNow) {
        ctx.save();
        ctx.font = "800 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        const tag = t("shopWorldTag");
        const tw = ctx.measureText(tag).width + 20;
        const tagY = Math.max(deps.getState()!.camera.y + 84, citadelLayout ? sz.y - 118 : sz.y - 144);
        ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
        ctx.beginPath(); ctx.roundRect(sz.x - tw / 2, tagY - 16, tw, 24, 12); ctx.fill();
        ctx.fillStyle = "#fef9c3";
        ctx.fillText(tag, sz.x, tagY);
        ctx.restore();
      }
    }});
    drawList.push({ y: deps.getState()!.heart.y, fn: () => {
      const hObj = deps.getState()!.heart;
      const heartLocked = deps.getState()!.towers.some((t: TowerUnit) => t.team === "ally" && t.hp > 0);
      const hRange = hObj.range || 390;
      ctx.save();
      ctx.beginPath(); ctx.arc(hObj.x, hObj.y, hRange, 0, Math.PI * 2);
      ctx.strokeStyle = hObj.lockTarget ? "rgba(253, 224, 71, 0.42)" : "rgba(52, 211, 153, 0.16)";
      ctx.lineWidth = hObj.lockTarget ? 2.5 : 1.5; ctx.stroke();
      if (hObj.lockTarget) {
        ctx.beginPath(); ctx.moveTo(hObj.x, hObj.y - 68); ctx.lineTo(hObj.lockTarget.x, hObj.lockTarget.y);
        ctx.strokeStyle = "rgba(253, 224, 71, 0.72)"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke();
      }
      if ((hObj.beamTimer || 0) > 0) {
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(hObj.x, hObj.y - 68); ctx.lineTo(hObj.beamX, hObj.beamY);
        ctx.strokeStyle = "rgba(254, 240, 138, 0.92)"; ctx.lineWidth = 6; ctx.stroke();
      }
      ctx.restore();
      drawShadow(hObj.x, hObj.y + 22, 66, 26);
      const _hVoid = deps.getState()!.playerFaction === "void"; drawSpriteCell(IMGS.structures, 0, _hVoid ? 2 : 1, hObj.x, hObj.y - (_hVoid ? 14 : 18), _hVoid ? 168 : 162, _hVoid ? 168 : 162);
      if (heartLocked) {
        ctx.save();
        ctx.beginPath(); ctx.arc(hObj.x, hObj.y - 14, 86, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.65)"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke();
        ctx.restore();
      }
    }});
    drawList.push({ y: deps.getState()!.rift.y, fn: () => {
      const rObj = deps.getState()!.rift;
      const riftLocked = deps.getState()!.towers.some((t: TowerUnit) => t.team === "enemy" && t.hp > 0);
      const rRange = rObj.range || 390;
      const kInRift = deps.getState()!.kai && deps.getState()!.kai.respawnTimer <= 0 && Math.hypot(deps.getState()!.kai.x - rObj.x, deps.getState()!.kai.y - rObj.y) <= rRange;
      ctx.save();
      ctx.beginPath(); ctx.arc(rObj.x, rObj.y, rRange, 0, Math.PI * 2);
      ctx.strokeStyle = (riftLocked && kInRift) ? "rgba(244, 63, 94, 0.72)" : (rObj.lockTarget ? "rgba(244, 63, 94, 0.45)" : "rgba(168, 85, 247, 0.2)");
      ctx.lineWidth = (riftLocked && kInRift) ? 3.5 : 2; ctx.stroke();
      if (rObj.lockTarget) {
        ctx.beginPath(); ctx.moveTo(rObj.x, rObj.y - 68); ctx.lineTo(rObj.lockTarget.x, rObj.lockTarget.y);
        ctx.strokeStyle = riftLocked ? "rgba(244, 63, 94, 0.88)" : "rgba(192, 132, 252, 0.75)";
        ctx.lineWidth = 2.8; ctx.setLineDash([6, 4]); ctx.stroke();
      }
      if ((rObj.beamTimer || 0) > 0) {
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(rObj.x, rObj.y - 68); ctx.lineTo(rObj.beamX, rObj.beamY);
        ctx.strokeStyle = riftLocked ? "rgba(251, 113, 133, 0.95)" : "rgba(216, 180, 254, 0.9)";
        ctx.lineWidth = riftLocked ? 7.5 : 5.5; ctx.stroke();
      }
      ctx.restore();
      drawShadow(rObj.x, rObj.y + 22, 68, 26);
      const _rVoid = deps.getState()!.playerFaction === "void"; drawSpriteCell(IMGS.structures, 0, _rVoid ? 1 : 2, rObj.x, rObj.y - (_rVoid ? 18 : 14), _rVoid ? 162 : 168, _rVoid ? 162 : 168);
      if (riftLocked) {
        ctx.save();
        ctx.beginPath(); ctx.arc(rObj.x, rObj.y - 14, 86, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)"; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]); ctx.stroke();
        ctx.restore();
      }
    }});
    deps.getState()!.towers.forEach((tw: TowerUnit) => {
      if (tw.hp <= 0) return;
      drawList.push({ y: tw.y + 8, fn: () => {
        const shielded = tw.team === "enemy" && !hasAllyMinionNear(tw.x, tw.y, 315);
        ctx.save();
        ctx.beginPath(); ctx.arc(tw.x, tw.y, tw.range, 0, Math.PI * 2);
        ctx.strokeStyle = tw.team === "ally" ? "rgba(52, 211, 153, 0.14)" : (tw.lockTarget === deps.getState()!.kai ? "rgba(244, 63, 94, 0.55)" : "rgba(236, 72, 153, 0.18)");
        ctx.lineWidth = tw.lockTarget === deps.getState()!.kai ? 3 : 2; ctx.stroke();
        if (tw.lockTarget && (tw.lockTarget === deps.getState()!.kai || tw.lockTarget === deps.getState()!.allyPartner || (deps.getState()!.enemyHeroes || []).includes(tw.lockTarget))) {
          ctx.beginPath(); ctx.moveTo(tw.x, tw.y - 72); ctx.lineTo(tw.lockTarget.x, tw.lockTarget.y);
          ctx.strokeStyle = tw.team === "ally" ? "rgba(253, 224, 71, 0.72)" : "rgba(244, 63, 94, 0.8)";
          ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke();
        }
        ctx.restore();
        const twGlow = getSoftBloomStamp(tw.team === "ally" ? "rgba(52, 211, 153, 0.24)" : "rgba(244, 63, 94, 0.24)");
        if (twGlow) ctx.drawImage(twGlow, tw.x - 62, tw.y - 44, 124, 124);
        drawShadow(tw.x, tw.y + 18, 48, 20);
        const _isVoidTw = deps.getState()!.playerFaction === "void" ? (tw.team === "ally") : (tw.team === "enemy");
        const tImg = _isVoidTw ? IMGS.enemyTower : IMGS.allyTower;
        if (tImg && tImg.complete && tImg.naturalWidth > 0) {
          ctx.drawImage(tImg, tw.x - 58, tw.y - 152, 116, 182);
        } else {
          drawSpriteCell(IMGS.structures, _isVoidTw ? 2 : 0, 0, tw.x, tw.y - 24, 110, 110);
        }
        if (shielded) {
          ctx.save();
          ctx.beginPath(); ctx.arc(tw.x, tw.y - 54, 58, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.restore();
        }
        const stTw = deps.getState()!;
        const anyOuterDown = stTw.towers.some((ot: TowerUnit) => ot.team === tw.team && !ot.requires && ot.hp <= 0);
        const twLv = (tw as any).tier === 3 || (Boolean(tw.requires) && anyOuterDown) ? 3 : (tw.requires ? 2 : 1);
        if (((tw as any).fireFlashT || 0) > 0) {
          const fa = Math.min(1, ((tw as any).fireFlashT || 0) / 0.18);
          const flashCol = tw.team === "ally" ? "rgba(125, 211, 252, 0.55)" : "rgba(251, 113, 133, 0.55)";
          const flashBloom = getSoftBloomStamp(flashCol);
          ctx.save();
          if (flashBloom) {
            const br = 36 + (1 - fa) * 20;
            ctx.globalAlpha = fa * 0.85;
            ctx.drawImage(flashBloom, tw.x - br, tw.y - 72 - br, br * 2, br * 2);
          }
          ctx.globalAlpha = fa * 0.92;
          ctx.fillStyle = twLv === 3 ? (tw.team === "ally" ? "#e0f2fe" : "#ffe4e6") : (twLv === 2 ? "#7dd3fc" : "#fed7aa");
          ctx.beginPath(); ctx.arc(tw.x, tw.y - 72, 11 + (1 - fa) * 8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        if (((tw as any).beamTimer || 0) > 0 && typeof (tw as any).beamX === "number") {
          const ba = Math.min(1, ((tw as any).beamTimer || 0) / 0.28);
          const bx = (tw as any).beamX, by = (tw as any).beamY;
          const impBloom = getSoftBloomStamp(tw.team === "ally" ? "rgba(56, 189, 248, 0.58)" : "rgba(244, 63, 94, 0.58)");
          ctx.save();
          ctx.lineCap = "round";
          ctx.strokeStyle = tw.team === "ally" ? `rgba(56, 189, 248, ${0.78 * ba})` : `rgba(244, 63, 94, ${0.84 * ba})`;
          ctx.lineWidth = 14 * ba;
          ctx.beginPath(); ctx.moveTo(tw.x, tw.y - 72); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * ba})`;
          ctx.lineWidth = 4.5 * ba;
          ctx.beginPath(); ctx.moveTo(tw.x, tw.y - 72); ctx.lineTo(bx, by); ctx.stroke();
          if (impBloom) {
            const ir = 28 * ba;
            ctx.globalAlpha = ba * 0.9;
            ctx.drawImage(impBloom, bx - ir, by - ir, ir * 2, ir * 2);
          }
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(bx, by, 8 * ba, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }});
    });
    const drawMinionStrip4 = (img: HTMLImageElement, frameIdx: number, dx: number, dy: number, dw: number, dh: number) => {
      if (img.naturalWidth >= img.naturalHeight * 3.5) {
        const cw = img.naturalWidth / 4;
        const ch = img.naturalHeight;
        const col = ((Math.floor(frameIdx) % 4) + 4) % 4;
        ctx.drawImage(img, col * cw, 0, cw, ch, dx, dy, dw, dh);
      } else {
        ctx.drawImage(img, dx, dy, dw, dh);
      }
    };
    const drawMinionSlashArc = (x: number, y: number, dir: number, p: number, r: number, color: string, coreColor: string) => {
      if (p <= 0 || p >= 1) return;
      const alpha = Math.sin(p * Math.PI);
      const sweepStart = dir > 0 ? (-1.15 + p * 0.65) : (Math.PI + 1.15 - p * 0.65);
      const sweepEnd = dir > 0 ? (0.45 + p * 0.55) : (Math.PI - 0.45 - p * 0.55);
      ctx.save();
      ctx.translate(x + dir * (10 + p * 12), y - 6);
      ctx.globalAlpha = Math.min(1, alpha * 0.95);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, (1 - p) * 10 + 2);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.85 + p * 0.35), Math.min(sweepStart, sweepEnd), Math.max(sweepStart, sweepEnd));
      ctx.stroke();
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = Math.max(1.5, (1 - p) * 4.5);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.85 + p * 0.35), Math.min(sweepStart, sweepEnd), Math.max(sweepStart, sweepEnd));
      ctx.stroke();
      ctx.restore();
    };
    const drawMinionMuzzleBurst = (x: number, y: number, dir: number, p: number, r: number, color: string) => {
      if (p <= 0 || p >= 1) return;
      const alpha = 1 - p;
      const mx = x + dir * 22;
      const my = y - 10;
      ctx.save();
      ctx.translate(mx, my);
      ctx.globalAlpha = Math.max(0, alpha * 0.92);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - p));
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.35 + p * 1.15), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.5, 6 * (1 - p)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    deps.getState()!.allies.forEach((a: MinionUnit) => {
      drawList.push({ y: a.y, fn: () => {
        const tA = a.animT || 0;
        const aAny = a as any;
        const stepDist = Math.hypot(a.x - (aAny._prevX ?? a.x), a.y - (aAny._prevY ?? a.y));
        aAny._prevX = a.x; aAny._prevY = a.y;
        const aDt = Math.min(0.05, Math.max(0, tA - (aAny._prevAnimT ?? tA)));
        aAny._prevAnimT = tA;
        aAny._moveBlend = (aAny._moveBlend || 0) * 0.78 + (stepDist > 0.22 ? 1 : 0) * 0.22;
        const mB = aAny._moveBlend;
        aAny._walkP = ((aAny._walkP || 0) + aDt * (mB > 0.15 ? 10.5 : 3.6)) % 4096;
        const wp = aAny._walkP;
        const hopLift = Math.abs(Math.sin(wp)) * mB;
        const waddle = Math.sin(wp) * mB;
        drawShadow(a.x, a.y + 4, 16.5 - hopLift * 2.4, 8 - hopLift * 1.1);
        ctx.save();
        ctx.strokeStyle = a.golden ? "rgba(253, 224, 71, 0.85)" : "rgba(52, 211, 153, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(a.x, a.y + 6, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        const aIsRanged = Boolean(aAny.isRanged);
        const aAtkP = aIsRanged
          ? (a.atkCd > 0.83 ? Math.max(0, Math.min(1, (1.15 - a.atkCd) / 0.32)) : 0)
          : (a.atkCd > 0.68 ? Math.max(0, Math.min(1, (1.00 - a.atkCd) / 0.32)) : 0);
        const aSwing = aAtkP > 0 ? Math.sin(aAtkP * Math.PI) : 0;
        const _aDir = deps.getWorld().ADV_DIR ?? 1;
        if (a.summonKind === "ally_t3_melee" && IMGS.allyT3Melee && IMGS.allyT3Melee.complete && IMGS.allyT3Melee.naturalWidth > 0) {
          ctx.save();
          const sx = 1 - hopLift * 0.055 + (1 - mB) * Math.sin(tA * 3.8) * 0.025 + aSwing * 0.12;
          const sy = 1 + hopLift * 0.065 - (1 - mB) * Math.sin(tA * 3.8) * 0.025 - aSwing * 0.08;
          const lunge = aSwing * 14 * _aDir;
          const bob = -hopLift * 5.4 + (1 - mB) * Math.sin(tA * 3.8) * 1.4;
          const tilt = (waddle * 0.045 + mB * 0.035 + aSwing * 0.22) * _aDir;
          ctx.translate(a.x + lunge, a.y - 4 + bob);
          ctx.rotate(tilt);
          ctx.scale(sx, sy);
          ctx.beginPath(); ctx.arc(0, 14, 24, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(250, 204, 21, 0.85)"; ctx.lineWidth = 2.6; ctx.stroke();
          const fWalk = mB > 0.15 ? Math.floor(wp * (2 / Math.PI)) % 4 : (aSwing > 0.15 ? 2 : 0);
          drawMinionStrip4(deps.getState()!.playerFaction === "void" && IMGS.enemyT3Melee?.complete ? IMGS.enemyT3Melee : IMGS.allyT3Melee, fWalk, -37, -37, 74, 74);
          ctx.restore();
          drawMinionSlashArc(a.x, a.y, _aDir, aAtkP, 30, "rgba(250, 204, 21, 0.92)", "#fef9c3");
        } else if (a.summonKind === "ally_t3_ranged" && IMGS.allyT3Ranged && IMGS.allyT3Ranged.complete && IMGS.allyT3Ranged.naturalWidth > 0) {
          ctx.save();
          const recoil = -aSwing * 8 * _aDir;
          const hover = Math.sin(tA * (4.6 + mB * 2.2)) * (3.2 + mB * 2.4) - mB * 2.5;
          const tilt = (mB * 0.085 + Math.sin(tA * 4.6) * 0.045 - aSwing * 0.14) * _aDir;
          ctx.translate(a.x + recoil, a.y - 4 + hover);
          ctx.rotate(tilt);
          ctx.scale(1 + aSwing * 0.08 - mB * 0.02, 1 - aSwing * 0.05 + mB * 0.02);
          ctx.beginPath(); ctx.arc(0, 16, 20, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(52, 211, 153, 0.85)"; ctx.lineWidth = 2.4; ctx.stroke();
          const fWing = Math.floor(tA * (mB > 0.15 ? 8.5 : 5.5)) % 4;
          drawMinionStrip4(deps.getState()!.playerFaction === "void" && IMGS.enemyT3Ranged?.complete ? IMGS.enemyT3Ranged : IMGS.allyT3Ranged, fWing, -34, -34, 68, 68);
          ctx.restore();
          drawMinionMuzzleBurst(a.x, a.y + hover, _aDir, aAtkP, 18, "#fde047");
        } else if (a.summonKind === "ally_t2_melee" && IMGS.allyT2Melee && IMGS.allyT2Melee.complete && IMGS.allyT2Melee.naturalWidth > 0) {
          const lunge = aSwing * 12 * _aDir;
          const bob = -hopLift * 5.2 + (1 - mB) * Math.sin(tA * 3.8) * 1.3;
          const tilt = (waddle * 0.045 + mB * 0.035 + aSwing * 0.20) * _aDir;
          const sx = 1 - hopLift * 0.055 + aSwing * 0.10;
          const sy = 1 + hopLift * 0.065 - aSwing * 0.07;
          ctx.save();
          ctx.translate(a.x + lunge, a.y - 6 + bob);
          ctx.rotate(tilt);
          ctx.scale(sx, sy);
          const fWalk = mB > 0.15 ? Math.floor(wp * (2 / Math.PI)) % 4 : (aSwing > 0.15 ? 2 : 0);
          drawMinionStrip4(deps.getState()!.playerFaction === "void" && IMGS.enemyT2Melee?.complete ? IMGS.enemyT2Melee : IMGS.allyT2Melee, fWalk, -32, -32, 64, 64);
          ctx.restore();
          drawMinionSlashArc(a.x, a.y, _aDir, aAtkP, 26, "rgba(52, 211, 153, 0.9)", "#d1fae5");
        } else if (a.summonKind === "ally_t2_ranged" && IMGS.allyT2Ranged && IMGS.allyT2Ranged.complete && IMGS.allyT2Ranged.naturalWidth > 0) {
          const recoil = -aSwing * 7 * _aDir;
          const bob = Math.sin(tA * (5.0 + mB * 2.4)) * (2.6 + mB * 2.0) - 2.5;
          const tilt = (mB * 0.08 + Math.sin(tA * 5.0) * 0.045 - aSwing * 0.12) * _aDir;
          ctx.save();
          ctx.translate(a.x + recoil, a.y - 6 + bob);
          ctx.rotate(tilt);
          ctx.scale(1 + aSwing * 0.07, 1 - aSwing * 0.05);
          const fWing = Math.floor(tA * (mB > 0.15 ? 8.5 : 5.5)) % 4;
          drawMinionStrip4(deps.getState()!.playerFaction === "void" && IMGS.enemyT2Ranged?.complete ? IMGS.enemyT2Ranged : IMGS.allyT2Ranged, fWing, -30, -30, 60, 60);
          ctx.restore();
          drawMinionMuzzleBurst(a.x, a.y + bob, _aDir, aAtkP, 15, "#6ee7b7");
        } else if (a.summonKind === "lotus_spirit" && IMGS.extraSummons && IMGS.extraSummons.complete && IMGS.extraSummons.naturalWidth > 0) {
          const sf = Math.floor(deps.getState()!.time * 6 + tA) % 4;
          const lunge = aSwing * 9 * _aDir;
          const hover = Math.sin(deps.getState()!.time * 5.2 + tA) * 4.2 - mB * 2.5;
          ctx.save();
          ctx.translate(a.x + lunge, a.y - 6 + hover);
          ctx.rotate((mB * 0.08 + waddle * 0.04 + aSwing * 0.16) * _aDir);
          drawSpriteCell(IMGS.extraSummons, sf, 0, 0, 0, 56, 56);
          ctx.restore();
          drawMinionSlashArc(a.x, a.y, _aDir, aAtkP, 20, "rgba(110, 231, 183, 0.85)", "#ffffff");
        } else {
          const lunge = aSwing * 9 * _aDir;
          const bob = -hopLift * 4.8 + Math.sin(tA * 4.6) * 2.2;
          const tilt = (waddle * 0.10 + mB * 0.06 + aSwing * 0.18) * _aDir;
          const sx = 1 - hopLift * 0.05 + Math.sin(tA * 4.6) * 0.035;
          const sy = 1 + hopLift * 0.06 - Math.sin(tA * 4.6) * 0.035;
          ctx.save();
          ctx.translate(a.x + lunge, a.y - 2 + bob);
          ctx.rotate(tilt);
          ctx.scale(sx, sy);
          const _aVoid = deps.getState()!.playerFaction === "void"; drawSpriteCell(IMGS.swarm, _aVoid ? (Math.floor(tA * 6) % 4) : 3, _aVoid ? 0 : 3, 0, 0, a.golden ? 52 : 44, a.golden ? 52 : 44);
          ctx.restore();
          drawMinionSlashArc(a.x, a.y, _aDir, aAtkP, 19, a.golden ? "rgba(250, 204, 21, 0.85)" : "rgba(52, 211, 153, 0.8)", "#ffffff");
        }
        drawHpBar(a.x, a.y - 28, 34, 5, a.hp / a.maxHp, a.golden ? "#fde047" : "#34d399");
      }});
    });
    deps.getState()!.enemies.forEach((e: MinionUnit) => {
      if (!isPointInAllyVision(e.x, e.y, deps.getState()!)) return;
      drawList.push({ y: e.y, fn: () => {
        const tE = e.animT || 0;
        const eAny = e as any;
        const stepDist = Math.hypot(e.x - (eAny._prevX ?? e.x), e.y - (eAny._prevY ?? e.y));
        eAny._prevX = e.x; eAny._prevY = e.y;
        const eDt = Math.min(0.05, Math.max(0, tE - (eAny._prevAnimT ?? tE)));
        eAny._prevAnimT = tE;
        eAny._moveBlend = (eAny._moveBlend || 0) * 0.78 + (stepDist > 0.22 ? 1 : 0) * 0.22;
        const mB = eAny._moveBlend;
        eAny._walkP = ((eAny._walkP || 0) + eDt * (mB > 0.15 ? 10.2 : 3.6)) % 4096;
        const wp = eAny._walkP;
        const hopLift = Math.abs(Math.sin(wp)) * mB;
        const waddle = Math.sin(wp) * mB;
        const frame = Math.floor(tE * (mB > 0.15 ? 7.8 : 4.2)) % 4;
        if (e.isColossus) {
          const curColMap = deps.getSelectedMapId();
          const colSpec = curColMap === "sanctuary_valley_modular"
            ? { img: IMGS.colossusCrystalHydra, ring: "rgba(74, 222, 128, 0.72)", bar: "#4ade80" }
            : curColMap === "luminous_mire_modular"
            ? { img: IMGS.colossusAnglerLeviathan, ring: "rgba(34, 211, 238, 0.72)", bar: "#22d3ee" }
            : curColMap === "sakura_shrine_modular"
            ? { img: IMGS.colossusKitsuneSpirit, ring: "rgba(251, 113, 133, 0.75)", bar: "#fb7185" }
            : { img: IMGS.colossusJadeSentinel, ring: "rgba(253, 224, 71, 0.75)", bar: "#facc15" };
          const colImg = (colSpec.img && colSpec.img.complete && colSpec.img.naturalWidth > 0) ? colSpec.img : IMGS.bugKing;
          const isBespoke = colImg !== IMGS.bugKing;
          const colRow = !isBespoke ? 2
            : ((e as any).skillCd !== undefined && (e as any).skillCd < 0.55) ? 3
            : (e.atkCd > 0.65) ? 2
            : (mB > 0.15 ? 1 : 0);
          const colFaceLeft = eAny._prevX !== undefined && (e.x - eAny._prevX) < -0.15;
          drawShadow(e.x, e.y + 18, 48 - hopLift * 3.5, 20 - hopLift * 1.5);
          ctx.save();
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 12, e.r + 16, (e.r + 16) * 0.48, 0, 0, Math.PI * 2);
          ctx.strokeStyle = colSpec.ring; ctx.lineWidth = 3.2; ctx.stroke();
          ctx.restore();
          ctx.save();
          ctx.translate(e.x, e.y - 12 - hopLift * 4.5);
          ctx.rotate(waddle * 0.045);
          ctx.scale(1 - hopLift * 0.03, 1 + hopLift * 0.035);
          drawSpriteCell(colImg, frame, colRow, 0, 0, isBespoke ? 136 : 102, isBespoke ? 136 : 102, colFaceLeft, e.flashTimer > 0 ? 0.65 : 1);
          ctx.restore();
          drawHpBar(e.x, e.y - 78, 92, 8, e.hp / e.maxHp, colSpec.bar);
        } else {
          drawShadow(e.x, e.y + 6, 17.5 - hopLift * 2.5, 8 - hopLift * 1.1);
          ctx.save();
          ctx.strokeStyle = "rgba(244, 63, 94, 0.55)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y + 8, 18, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          const eIsRanged = Boolean(eAny.isRanged);
          const eAtkP = eIsRanged
            ? (e.atkCd > 0.88 ? Math.max(0, Math.min(1, (1.20 - e.atkCd) / 0.32)) : 0)
            : (e.atkCd > 0.73 ? Math.max(0, Math.min(1, (1.05 - e.atkCd) / 0.32)) : 0);
          const eSwing = eAtkP > 0 ? Math.sin(eAtkP * Math.PI) : 0;
          const _eDir = -(deps.getWorld().ADV_DIR ?? 1);
          const _eVoidMode = deps.getState()!.playerFaction === "void";
          if (e.kind === "enemy_t3_melee" && IMGS.enemyT3Melee && IMGS.enemyT3Melee.complete && IMGS.enemyT3Melee.naturalWidth > 0) {
            ctx.save();
            if (e.flashTimer > 0) ctx.globalAlpha = 0.6;
            const sx = 1 - hopLift * 0.055 + (1 - mB) * Math.sin(tE * 3.8) * 0.025 + eSwing * 0.12;
            const sy = 1 + hopLift * 0.065 - (1 - mB) * Math.sin(tE * 3.8) * 0.025 - eSwing * 0.08;
            const lunge = eSwing * 14 * _eDir;
            const bob = -hopLift * 5.4 + (1 - mB) * Math.sin(tE * 3.8) * 1.4;
            const tilt = (waddle * 0.045 + mB * 0.035 + eSwing * 0.22) * _eDir;
            ctx.translate(e.x + lunge, e.y - 4 + bob);
            ctx.rotate(tilt);
            ctx.scale(sx, sy);
            ctx.beginPath(); ctx.arc(0, 14, 24, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(250, 204, 21, 0.78)"; ctx.lineWidth = 2.6; ctx.stroke();
            const fWalk = mB > 0.15 ? Math.floor(wp * (2 / Math.PI)) % 4 : (eSwing > 0.15 ? 2 : 0);
            drawMinionStrip4(_eVoidMode && IMGS.allyT3Melee?.complete ? IMGS.allyT3Melee : IMGS.enemyT3Melee, fWalk, -38, -38, 76, 76);
            ctx.restore();
            drawMinionSlashArc(e.x, e.y, _eDir, eAtkP, 30, "rgba(244, 63, 94, 0.92)", "#fde047");
          } else if (e.kind === "enemy_t3_ranged" && IMGS.enemyT3Ranged && IMGS.enemyT3Ranged.complete && IMGS.enemyT3Ranged.naturalWidth > 0) {
            ctx.save();
            if (e.flashTimer > 0) ctx.globalAlpha = 0.6;
            const recoil = -eSwing * 8 * _eDir;
            const hover = Math.sin(tE * (4.4 + mB * 2.2)) * (3.4 + mB * 2.4) - mB * 2.5;
            const tilt = (mB * 0.085 + Math.sin(tE * 4.4) * 0.045 - eSwing * 0.14) * _eDir;
            ctx.translate(e.x + recoil, e.y - 4 + hover);
            ctx.rotate(tilt);
            ctx.scale(1 + eSwing * 0.08 - mB * 0.02, 1 - eSwing * 0.05 + mB * 0.02);
            ctx.beginPath(); ctx.arc(0, 16, 20, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(217, 70, 239, 0.75)"; ctx.lineWidth = 2.4; ctx.stroke();
            const fWing = Math.floor(tE * (mB > 0.15 ? 8.5 : 5.5)) % 4;
            drawMinionStrip4(_eVoidMode && IMGS.allyT3Ranged?.complete ? IMGS.allyT3Ranged : IMGS.enemyT3Ranged, fWing, -35, -35, 70, 70);
            ctx.restore();
            drawMinionMuzzleBurst(e.x, e.y + hover, _eDir, eAtkP, 18, "#e879f9");
          } else if (e.kind === "enemy_t2_melee" && IMGS.enemyT2Melee && IMGS.enemyT2Melee.complete && IMGS.enemyT2Melee.naturalWidth > 0) {
            ctx.save();
            if (e.flashTimer > 0) ctx.globalAlpha = 0.6;
            const lunge = eSwing * 12 * _eDir;
            const bob = -hopLift * 5.2 + (1 - mB) * Math.sin(tE * 3.8) * 1.3;
            const tilt = (waddle * 0.045 + mB * 0.035 + eSwing * 0.20) * _eDir;
            const sx = 1 - hopLift * 0.055 + eSwing * 0.10;
            const sy = 1 + hopLift * 0.065 - eSwing * 0.07;
            ctx.translate(e.x + lunge, e.y - 5 + bob);
            ctx.rotate(tilt);
            ctx.scale(sx, sy);
            const fWalk = mB > 0.15 ? Math.floor(wp * (2 / Math.PI)) % 4 : (eSwing > 0.15 ? 2 : 0);
            drawMinionStrip4(_eVoidMode && IMGS.allyT2Melee?.complete ? IMGS.allyT2Melee : IMGS.enemyT2Melee, fWalk, -33, -33, 66, 66);
            ctx.restore();
            drawMinionSlashArc(e.x, e.y, _eDir, eAtkP, 26, "rgba(244, 63, 94, 0.9)", "#fbcfe8");
          } else if (e.kind === "enemy_t2_ranged" && IMGS.enemyT2Ranged && IMGS.enemyT2Ranged.complete && IMGS.enemyT2Ranged.naturalWidth > 0) {
            ctx.save();
            if (e.flashTimer > 0) ctx.globalAlpha = 0.6;
            const recoil = -eSwing * 7 * _eDir;
            const hoverY = Math.sin(tE * (4.8 + mB * 2.2)) * (2.8 + mB * 2.0) - 3;
            const tilt = (mB * 0.08 + Math.sin(tE * 4.8) * 0.045 - eSwing * 0.12) * _eDir;
            ctx.translate(e.x + recoil, e.y - 5 + hoverY);
            ctx.rotate(tilt);
            ctx.scale(1 + eSwing * 0.07, 1 - eSwing * 0.05);
            const fWing = Math.floor(tE * (mB > 0.15 ? 8.5 : 5.5)) % 4;
            drawMinionStrip4(_eVoidMode && IMGS.allyT2Ranged?.complete ? IMGS.allyT2Ranged : IMGS.enemyT2Ranged, fWing, -31, -31, 62, 62);
            ctx.restore();
            drawMinionMuzzleBurst(e.x, e.y + hoverY, _eDir, eAtkP, 15, "#c084fc");
          } else if ((e.kind === "void_lancer" || e.kind === "shadow_wisp") && IMGS.extraSummons && IMGS.extraSummons.complete && IMGS.extraSummons.naturalWidth > 0) {
            const sRow = _eVoidMode ? 0 : (e.kind === "void_lancer" ? 2 : 3);
            const hoverY = e.kind === "shadow_wisp" ? (Math.sin(deps.getState()!.time * 5.0 + tE) * 4.5 - 4) : (-hopLift * 4.8);
            const tilt = (e.kind === "shadow_wisp" ? (mB * 0.09 + eSwing * 0.16) : (waddle * 0.11 + mB * 0.05 + eSwing * 0.18)) * _eDir;
            const lunge = eSwing * 9 * _eDir;
            ctx.save();
            ctx.translate(e.x + lunge, e.y + hoverY);
            ctx.rotate(tilt);
            ctx.scale(1 - hopLift * 0.045, 1 + hopLift * 0.055);
            const fExtra = (e.kind === "void_lancer") ? (mB > 0.15 ? Math.floor(wp * (2 / Math.PI)) % 4 : 0) : frame;
            drawSpriteCell(IMGS.extraSummons, fExtra, sRow, 0, 0, 58, 58, _eDir < 0, e.flashTimer > 0 ? 0.6 : 1);
            ctx.restore();
            drawMinionSlashArc(e.x, e.y + hoverY, _eDir, eAtkP, 22, "rgba(244, 63, 94, 0.82)", "#fecdd3");
          } else {
            const isMoth = e.row === 1;
            const lunge = eSwing * 9 * _eDir;
            const bob = isMoth ? (Math.sin(tE * 7.8) * 4.2 - 4.5) : (-hopLift * 4.6 + (1 - mB) * Math.sin(tE * 4.0) * 1.1);
            const tilt = (isMoth ? (mB * 0.10 + Math.sin(tE * 6.0) * 0.05 + eSwing * 0.18) : (waddle * 0.105 + mB * 0.04 + eSwing * 0.18)) * _eDir;
            const sx = isMoth ? 1 : (1 - hopLift * 0.055 + eSwing * 0.08);
            const sy = isMoth ? 1 : (1 + hopLift * 0.065 - eSwing * 0.06);
            ctx.save();
            ctx.translate(e.x + lunge, e.y + bob);
            ctx.rotate(tilt);
            ctx.scale(sx, sy);
            drawSpriteCell(IMGS.swarm, _eVoidMode ? 3 : frame, _eVoidMode ? 3 : e.row, 0, 0, 52, 52, false, e.flashTimer > 0 ? 0.6 : 1);
            ctx.restore();
            drawMinionSlashArc(e.x, e.y, _eDir, eAtkP, 19, "rgba(244, 63, 94, 0.82)", "#fecdd3");
          }
          renderUnitStatuses(e, e.x, e.y, 54);
          drawHpBar(e.x, e.y - 32, 38, 5, e.hp / e.maxHp, "#f87171");
          // Golden Last-Hit Execution Threshold tick
          const lhRatio = Math.min(0.48, deps.getState()!.kai.atk / Math.max(1, e.maxHp));
          ctx.fillStyle = e.hp <= deps.getState()!.kai.atk ? "#fde047" : "rgba(253, 224, 71, 0.85)";
          ctx.fillRect(e.x - 19 + 38 * lhRatio - 1, e.y - 33, 2, 7);
        }
      }});
    });
  function resolveBugKingAttack16(
    baseKey: string,
    tier: number,
    unit: any
  ): { img: HTMLImageElement; row: number; col: number } | null {
    const isUlt = (unit.ultAnimT || 0) > 0;
    const isCast = (unit.castAnimT || 0) > 0;
    const isAtk = (unit.attackAnimT || 0) > 0;
    if (!isUlt && !isCast && !isAtk) {
      unit._atk16Active = false;
      return null;
    }
    const tierSuffix = tier === 3 ? "T3" : (tier === 2 ? "T2" : "");
    const key = `${baseKey}Attack16${tierSuffix}`;
    const img = (IMGS[key] && IMGS[key].complete && IMGS[key].naturalWidth > 0)
      ? IMGS[key]
      : ((IMGS[`${baseKey}Attack16`] && IMGS[`${baseKey}Attack16`].complete && IMGS[`${baseKey}Attack16`].naturalWidth > 0) ? IMGS[`${baseKey}Attack16`] : null);
    if (!img) return null;
    if (isUlt) {
      const p = Math.max(0, Math.min(1, 1 - (unit.ultAnimT || 0) / 0.58));
      const col = p < 0.18 ? 0 : (p < 0.72 ? 1 : (p < 0.88 ? 2 : 3));
      return { img, row: 3, col };
    }
    if (isCast) {
      const p = Math.max(0, Math.min(0.999, 1 - (unit.castAnimT || 0) / 0.36));
      return { img, row: 2, col: Math.floor(p * 4) };
    }
    if (!unit._atk16Active) {
      unit._atk16Active = true;
      unit._atk16Combo = ((unit._atk16Combo || 0) + 1) % 2;
    }
    const p = Math.max(0, Math.min(0.999, 1 - (unit.attackAnimT || 0) / 0.26));
    return { img, row: unit._atk16Combo === 1 ? 1 : 0, col: Math.floor(p * 4) };
  }

  function drawBugKingSignatureVfx(
    variantKey: string,
    x: number,
    y: number,
    facing: number,
    tier: number,
    attackAnimT: number,
    castAnimT: number,
    ultAnimT: number,
    time: number
  ) {
    const isUlt = ultAnimT > 0;
    const isCast = castAnimT > 0;
    const isAtk = attackAnimT > 0;
    if (!ctx || (!isUlt && !isCast && !isAtk)) return;

    const rawUltP = isUlt ? Math.max(0, Math.min(1, 1 - ultAnimT / 0.58)) : 0;
    const bkUltJump = isUlt ? evaluateZJumpArc(rawUltP, 104, { touchdownAt: 0.72, gravityExp: 0.74, squashStrength: 0.22 }) : null;
    // v8.36.0: Strictly gate Bug King Dive-Ult floor explosion on touchdown (rawUltP >= 0.72)!
    if (isUlt && bkUltJump && bkUltJump.touchdownBurstAlpha <= 0) return;
    const p = isUlt && bkUltJump
      ? bkUltJump.landProgress
      : isCast
        ? Math.max(0, Math.min(1, 1 - castAnimT / 0.36))
        : Math.max(0, Math.min(1, 1 - attackAnimT / 0.26));
    const fade = isUlt && bkUltJump ? bkUltJump.touchdownBurstAlpha : Math.sin(p * Math.PI);
    if (isUlt && bkUltJump && bkUltJump.landProgress > 0) {
      const pCol = variantKey === "frost" ? "#38bdf8"
        : variantKey === "clockwork" ? "#fbbf24"
        : variantKey === "venom" ? "#4ade80"
        : variantKey === "storm" ? "#a78bfa"
        : variantKey === "solar" ? "#fb923c"
        : "#ec4899";
      renderLandingImpactFlash(ctx, x, y + 10, 128 * (tier === 3 ? 1.18 : 1.0), bkUltJump.landProgress, pCol, "#ffffff");
      const smImg = IMGS.kaiTier3ImpactVfx;
      if (smImg && smImg.complete && smImg.naturalWidth > 0) {
        const smSz = (128 + bkUltJump.landProgress * 130) * (tier === 3 ? 1.18 : 1.0);
        ctx.save();
        ctx.translate(x, y + 12);
        ctx.scale(1, 0.56);
        ctx.globalAlpha = (1 - bkUltJump.landProgress) * 0.88;
        ctx.drawImage(smImg, smImg.naturalWidth / 2, 0, smImg.naturalWidth / 2, smImg.naturalHeight / 2, -smSz / 2, -smSz / 2, smSz, smSz);
        ctx.restore();
      }
    }
    const tierScale = tier === 3 ? 1.36 : (tier === 2 ? 1.18 : 1.0);
    const baseSz = (isUlt ? 196 : (isCast ? 150 : 112)) * tierScale;
    const sz = baseSz * (0.72 + p * 0.42);
    const ox = isUlt ? 0 : facing * (isCast ? 24 : 32);
    const oy = isUlt ? -6 : -10;

    // Map all 7 Bug Kings to their painted 2x2 VFX quadrant
    // Q0: Void/Phantom Abyssal Rift | Q1: Frost Glacial Nova | Q2: Clockwork Brass Gear-Shockwave | Q3: Venom/Storm Toxic-Tempest
    // Solar Sovereign uses painted Volcanic Solar Fireburst (kaiTier3ImpactVfx Q0 + guardianHeavyFloorVfx Q0 on Ult)
    let img = IMGS.bugKingSignatureVfx;
    let quad = 0;
    if (variantKey === "frost") quad = 1;
    else if (variantKey === "clockwork") quad = 2;
    else if (variantKey === "venom" || variantKey === "storm") quad = 3;
    else if (variantKey === "solar") {
      img = IMGS.kaiTier3ImpactVfx;
      quad = 0;
    } else {
      quad = 0; // "original" (6-Limb Void Bug King) & "phantom" (Abyssal Phantom Lord)
    }

    if (img && img.complete && img.naturalWidth > 0) {
      const col = quad % 2;
      const row = Math.floor(quad / 2);
      const qw = img.naturalWidth / 2;
      const qh = img.naturalHeight / 2;
      const rot = (variantKey === "clockwork" ? p * 1.4 : (isUlt ? p * 0.65 : (facing < 0 ? Math.PI * 0.08 : -Math.PI * 0.08)));

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = Math.min(0.96, fade * (isUlt ? 0.96 : (isCast ? 0.86 : 0.72)));
      ctx.translate(x + ox, y + oy);
      if (facing < 0) ctx.scale(-1, 1);
      ctx.rotate(rot);
      ctx.drawImage(img, col * qw, row * qh, qw, qh, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();

      // Secondary counter-rotating crown burst on Ult or Tier 3
      if (isUlt || tier >= 3) {
        const subImg = (variantKey === "solar" && isUlt && IMGS.guardianHeavyFloorVfx && IMGS.guardianHeavyFloorVfx.complete)
          ? IMGS.guardianHeavyFloorVfx
          : img;
        const subCol = (subImg === IMGS.guardianHeavyFloorVfx) ? 0 : col;
        const subRow = (subImg === IMGS.guardianHeavyFloorVfx) ? 0 : row;
        const sqw = subImg.naturalWidth / 2;
        const sqh = subImg.naturalHeight / 2;
        const sz2 = sz * (isUlt ? 1.18 : 0.84);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(0.75, fade * (isUlt ? 0.68 : 0.42));
        ctx.translate(x + ox * 0.6, y + oy);
        ctx.rotate(-rot * 1.35 + time * 0.8);
        ctx.drawImage(subImg, subCol * sqw, subRow * sqh, sqw, sqh, -sz2 / 2, -sz2 / 2, sz2, sz2);
        ctx.restore();
      }
    }
  }

    if (deps.getState()!.rival.respawnTimer <= 0 && isPointInAllyVision(deps.getState()!.rival.x, deps.getState()!.rival.y, deps.getState()!)) {
      drawList.push({ y: deps.getState()!.rival.y, fn: () => {
        if (deps.getState()!.rival.stunTimer > 0) drawStunStars(deps.getState()!.rival.x, deps.getState()!.rival.y);
        const rv = deps.getState()!.rival;
        const stepDist = Math.hypot(rv.x - (rv.prevX || rv.x), rv.y - (rv.prevY || rv.y));
        rv.prevX = rv.x; rv.prevY = rv.y;
        rv.smoothMove = (rv.smoothMove || 0) * 0.82 + (stepDist > 0.25 ? 1 : 0) * 0.18;
        const rvMoving = rv.smoothMove > 0.25;
        const rvTier = (rv.relics.length >= 4 || rv.level >= 8) ? 3 : ((rv.relics.length >= 2 || rv.level >= 4) ? 2 : 1);
        const rvIsSanctuary = Boolean((rv as any).isSanctuaryHero);
        const rvBaseImgKey = rvIsSanctuary ? ((rv as any).imgKey || "kai") : "bugKing";
        const rvSheetKey = rvTier === 3 ? `${rvBaseImgKey}T3` : (rvTier === 2 ? `${rvBaseImgKey}T2` : rvBaseImgKey);
        const rvFallbackImg = IMGS[rvBaseImgKey] || (rvIsSanctuary ? IMGS.kai : IMGS.bugKing);
        const rvSheetImg = (IMGS[rvSheetKey] && IMGS[rvSheetKey].complete && IMGS[rvSheetKey].naturalWidth > 0) ? IMGS[rvSheetKey] : rvFallbackImg;
        const rvUpgraded = rvIsSanctuary || (rvSheetImg !== IMGS.bugKing);
        const rvAny = rv as any;
        const rvDt = Math.min(0.05, Math.max(0, (rv.animT || 0) - (rvAny._prevAnimT ?? (rv.animT || 0))));
        rvAny._prevAnimT = rv.animT || 0;
        if (rvMoving) rvAny.walkPhase = ((rvAny.walkPhase || 0) + rvDt * 9.0) % 4096;
        else rvAny.walkPhase = 0;
        let rvRow = 0;
        let rvPhase = rvMoving ? (rvAny.walkPhase || 0) : ((rv.animT || 0) * 5.2);
        let rvStaticCol = null;
        if (rvUpgraded) {
          /* Unified 4x4 contract: Row 0=Idle, Row 1=Walk, Row 2=Attack, Row 3=Windup/Ult/Victory/Channel */
          if (rv.recallTimer > 0) { rvRow = 3; rvStaticCol = 3; }
          else if (rv.ultAnimT > 0) { rvRow = 3; rvStaticCol = 1; }
          else if (rv.castAnimT > 0) { rvRow = 3; rvStaticCol = 0; }
          else if (rv.attackAnimT > 0) { rvRow = 2; rvStaticCol = Math.min(3, Math.floor((1 - rv.attackAnimT / 0.26) * 4)); }
          else if (rvMoving) { rvRow = 1; rvPhase = rvAny.walkPhase || 0; }
          else { rvRow = 0; rvPhase = (rv.animT || 0) * 5.2; }
        } else {
          /* CUSTOM_04_Chibi_Bug_King_6Limb_4x4.webp: Row 0=Idle/Walk, Row 1=Claw Slash, Row 2=Cast/Ult/Recall */
          if (rv.recallTimer > 0) { rvRow = 2; rvStaticCol = 3; }
          else if (rv.ultAnimT > 0) { rvRow = 2; rvStaticCol = rv.ultAnimT > 0.28 ? 1 : 2; }
          else if (rv.castAnimT > 0) { rvRow = 2; rvStaticCol = 0; }
          else if (rv.attackAnimT > 0) { rvRow = 1; rvStaticCol = Math.min(3, Math.floor((1 - rv.attackAnimT / 0.26) * 4)); }
        }
        const rvUltP = rv.ultAnimT > 0 ? Math.max(0, Math.min(1, 1 - rv.ultAnimT / 0.58)) : 0;
        const rvJump = rv.ultAnimT > 0 ? evaluateZJumpArc(rvUltP, 104, { touchdownAt: 0.72, gravityExp: 0.74, squashStrength: 0.22 }) : null;
        if (rvJump && rvJump.airborne) {
          renderAirborneFloorTelegraph(ctx, rv.x, rv.y + 12, 114, rvUltP / 0.72, "#ec4899", "#f472b6", deps.getState()!.time || 0);
        }
        syncLeapAudioTriggers(rv as any, rvJump, { heavy: true, pan: computeStereoPan(rv.x, deps.getState()!.kai.x), calmMode: deps.getCalmMode() });
        if (rvJump && rvJump.landProgress > 0 && !(rv as any)._leapShakeFired) {
          (rv as any)._leapShakeFired = true;
          if (deps.getState()!.camera && !deps.getCalmMode()) deps.getState()!.camera.shake = Math.max(deps.getState()!.camera.shake || 0, 9.0);
        } else if (!rvJump || rvJump.landProgress === 0) {
          (rv as any)._leapShakeFired = false;
        }
        const rvShRx = (rvTier === 3 ? 38 : (rvTier === 2 ? 36 : 34)) * (rvJump ? rvJump.shadowScale : 1);
        const rvShRy = (rvTier === 3 ? 16 : 14) * (rvJump ? rvJump.shadowScale : 1);
        drawShadow(rv.x, rv.y + 14, rvShRx, rvShRy, rvJump ? rvJump.shadowAlpha : 1);
        ctx.save();
        ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, rvTier === 3 ? 40 : (rvTier === 2 ? 37 : 34), 0, Math.PI * 2);
        ctx.strokeStyle = rvTier === 3 ? "rgba(250, 204, 21, 0.92)" : (rvTier === 2 ? "rgba(244, 63, 94, 0.88)" : "rgba(236, 72, 153, 0.8)");
        ctx.lineWidth = rvTier === 3 ? 4.2 : (rvTier === 2 ? 3.5 : 3); ctx.stroke();
        if (rvTier === 3) {
          ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 45, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(236, 72, 153, 0.45)"; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.restore();
        if (rv.recallTimer > 0) {
          const rPct = 1 - rv.recallTimer / 3.2;
          ctx.save();
          ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 52, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(192, 132, 252, 0.35)"; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rPct);
          ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 5; ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        const rHover = Math.sin(rv.animT * 4.2) * 3.8 - (rvJump ? rvJump.z : 0) - (rv.recallTimer > 0 ? 10 : 0);
        const rLunge = rv.attackAnimT > 0 ? Math.sin((rv.attackAnimT / 0.26) * Math.PI) * 18 * rv.facing : 0;
        const targetRTilt = rv.attackAnimT > 0 ? rv.facing * 0.20 : (rv.castAnimT > 0 ? -rv.facing * 0.13 : (rvMoving ? rv.facing * 0.06 : Math.sin(rv.animT * 2.8) * 0.03));
        rv.smoothTilt = (rv.smoothTilt || 0) * 0.8 + targetRTilt * 0.2;
        const rvTurn = stepDampedWalkTurn(rvAny, rv.facing, rvDt);
        const rSx = (rvJump ? rvJump.scaleX : 1) * (1 + (rv.castAnimT > 0 ? 0.09 : Math.sin(rv.animT * 4.2) * 0.024)) * rvTurn.scaleX;
        const rSy = (rvJump ? rvJump.scaleY : 1) * (1 - (rv.castAnimT > 0 ? 0.05 : Math.sin(rv.animT * 4.2) * 0.024)) * rvTurn.scaleY;
        ctx.translate(rv.x + rLunge, rv.y - 8 + rHover);
        ctx.rotate(rv.smoothTilt);
        ctx.scale(rSx, rSy);
        const rvAlpha = rv.flashTimer > 0 ? 0.65 : 1;
        const rvSz = rvTier === 3 ? 108 : (rvTier === 2 ? 103 : 98);
        const rvAtk16 = rv.recallTimer > 0 ? null : resolveBugKingAttack16(rvBaseImgKey, rvTier, rvAny);
        const rvFlip = rvIsSanctuary ? rvTurn.flipX : !rvTurn.flipX;
        if (rvAtk16) {
          drawSpriteCell(rvAtk16.img, rvAtk16.col, rvAtk16.row, 0, 0, rvSz * 1.12, rvSz * 1.12, rvTurn.flipX, rvAlpha);
        } else if (rvStaticCol !== null) drawSpriteCell(rvSheetImg, (rvIsSanctuary && rvRow === 3 && rvStaticCol === 2) ? 1 : rvStaticCol, rvRow, 0, 0, rvSz, rvSz, rvFlip, rvAlpha);
        else if (rvRow === 1) drawSpriteCell(rvSheetImg, ((Math.floor(rvPhase) % 4) + 4) % 4, 1, 0, 0, rvSz, rvSz, rvFlip, rvAlpha);
        else drawSmoothSpriteCell(rvSheetImg, rvPhase, rvRow, 0, 0, rvSz, rvSz, rvFlip, rvAlpha, 4, 0);
        ctx.restore();
        if (!rvIsSanctuary) {
          drawBugKingSignatureVfx("original", rv.x, rv.y, rv.facing || -1, rvTier, rv.attackAnimT || 0, rv.castAnimT || 0, rv.ultAnimT || 0, deps.getState()!.time || 0);
        }
        renderUnitStatuses(rv, rv.x, rv.y - 6, 84);
        if (COMBAT && rv.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv.x, rv.y, deps.getState()!.time, rv.lotusMarkTimer);
        drawHpBar(rv.x, rv.y - 65, 82, 7, rv.hp / rv.maxHp, "#ec4899");
        drawOverheadStatusPills(ctx, rv, rv.x, rv.y - 78, IMGS.statusCardsAtlas);
        drawHpBar(rv.x, rv.y - 57, 82, 4, rv.mp / Math.max(1, rv.maxMp), "#38bdf8");
        drawHpBar(rv.x, rv.y - 52, 82, 2.5, rv.xp / Math.max(1, rv.nextXp), "#c084fc");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fbcfe8";
        const rRelicTag = rv.relics.length ? ` · ◆${rv.relics.length}` : "";
        const showAiTel = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
        const labelY = Math.max(deps.getState()!.camera.y + (showAiTel ? 132 : 114), rv.y - 71);
        const aiTag = deps.getLang() === "zh" ? "敵方" : "AI";
        const rvLabelTxt = rv.recallTimer > 0 ? t("rivalRecalling") : `Lv.${rv.level} ${aiTag}${rRelicTag}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = "rgba(8, 14, 24, 0.92)";
        ctx.strokeText(rvLabelTxt, rv.x, labelY);
        ctx.fillText(rvLabelTxt, rv.x, labelY);
        if (showAiTel) {
          drawAiTelemetryCanvasBadge(ctx, rv.x, labelY - 12, rv.aiState, deps.getLang());
        }
      }});
    }

    (deps.getState()!.parallelRivals || [deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rv2) => {
      if (!rv2 || rv2.respawnTimer > 0 || !inView(rv2.x, rv2.y, 180)) return;
      drawList.push({ y: rv2.y, fn: () => {
        if (rv2.stunTimer > 0) drawStunStars(rv2.x, rv2.y);
        const rv2Relics = rv2.relics ? rv2.relics.length : 0;
        const rv2Tier = (rv2Relics >= 4 || rv2.level >= 8) ? 3 : ((rv2Relics >= 2 || rv2.level >= 4) ? 2 : 1);
        const rv2TierKey = rv2Tier === 3 ? `${rv2.imgKey}T3` : (rv2Tier === 2 ? `${rv2.imgKey}T2` : rv2.imgKey);
        const rv2Img = (IMGS[rv2TierKey] && IMGS[rv2TierKey].complete && IMGS[rv2TierKey].naturalWidth > 0) ? IMGS[rv2TierKey] : IMGS[rv2.imgKey];
        const rv2Upgraded = rv2Img !== IMGS[rv2.imgKey];
        const rv2Speed = Math.hypot(rv2.vx || 0, rv2.vy || 0);
        const rv2Moving = rv2Speed > 12;
        const rv2Any = rv2 as any;
        const rv2Dt = Math.min(0.05, Math.max(0, (rv2.animT || 0) - (rv2Any._prevAnimT ?? (rv2.animT || 0))));
        rv2Any._prevAnimT = rv2.animT || 0;
        const rv2MoveRatio = Math.min(1, rv2Speed / 220);
        if (rv2Moving) rv2Any.walkPhase = ((rv2Any.walkPhase || 0) + rv2Dt * (7.2 + rv2MoveRatio * 3.0)) % 4096;
        else rv2Any.walkPhase = 0;
        let rv2Row = 0, rv2Phase = rv2Moving ? (rv2Any.walkPhase || 0) : ((rv2.animT * 5.2) % 4), rv2StaticCol = null;
        if (rv2Upgraded) {
          /* Unified 4x4 contract synced to Hero Kai & Companions FPS */
          const rv2IsKai = rv2.variantKey === "kai" || rv2.imgKey === "kai";
          if (rv2.ultAnimT > 0) { rv2Row = 3; rv2StaticCol = 1; }
          else if (rv2.castAnimT > 0) { rv2Row = 3; rv2StaticCol = 0; }
          else if (rv2.attackAnimT > 0) { rv2Row = 2; rv2StaticCol = Math.min(3, Math.floor((1 - rv2.attackAnimT / 0.26) * 4)); }
          else if (rv2.hitAnimT > 0) { rv2Row = 3; rv2StaticCol = rv2IsKai ? 0 : 2; }
          else if (rv2Moving) { rv2Row = 1; rv2Phase = rv2Any.walkPhase || 0; }
          else { rv2Row = 0; rv2Phase = (rv2.animT * 5.2) % 4; }
        } else {
          const rv2IsKai = rv2.variantKey === "kai" || rv2.imgKey === "kai";
          if (rv2.ultAnimT > 0) { rv2Row = 3; rv2StaticCol = 0; }
          else if (rv2.castAnimT > 0) { rv2Row = 2; rv2Phase = Math.min(3.99, (1 - rv2.castAnimT / 0.36) * 4); }
          else if (rv2.attackAnimT > 0) { rv2Row = 1; rv2Phase = Math.min(3.99, (1 - rv2.attackAnimT / 0.26) * 4); }
          else if (rv2.hitAnimT > 0) { rv2Row = 3; rv2StaticCol = rv2IsKai ? 0 : 2; }
          else if (!rv2Moving) { rv2Row = 0; rv2StaticCol = 0; }
        }
        const rv2UltP = rv2.ultAnimT > 0 ? Math.max(0, Math.min(1, 1 - rv2.ultAnimT / 0.58)) : 0;
        const rv2Jump = rv2.ultAnimT > 0 ? evaluateZJumpArc(rv2UltP, 104, { touchdownAt: 0.72, gravityExp: 0.74, squashStrength: 0.22 }) : null;
        if (rv2Jump && rv2Jump.airborne) {
          renderAirborneFloorTelegraph(ctx, rv2.x, rv2.y + 12, 114, rv2UltP / 0.72, rv2.color || "#38bdf8", "#ffffff", deps.getState()!.time || 0);
        }
        syncLeapAudioTriggers(rv2 as any, rv2Jump, { heavy: true, pan: computeStereoPan(rv2.x, deps.getState()!.kai.x), calmMode: deps.getCalmMode() });
        if (rv2Jump && rv2Jump.landProgress > 0 && !(rv2 as any)._leapShakeFired) {
          (rv2 as any)._leapShakeFired = true;
          if (deps.getState()!.camera && !deps.getCalmMode()) deps.getState()!.camera.shake = Math.max(deps.getState()!.camera.shake || 0, 9.0);
        } else if (!rv2Jump || rv2Jump.landProgress === 0) {
          (rv2 as any)._leapShakeFired = false;
        }
        const rv2ShRx = (rv2Tier === 3 ? 38 : (rv2Tier === 2 ? 36 : 34)) * (rv2Jump ? rv2Jump.shadowScale : 1);
        const rv2ShRy = (rv2Tier === 3 ? 16 : 15) * (rv2Jump ? rv2Jump.shadowScale : 1);
        drawShadow(rv2.x, rv2.y + 18, rv2ShRx, rv2ShRy, rv2Jump ? rv2Jump.shadowAlpha : 1);
        ctx.save();
        ctx.strokeStyle = rv2Tier === 3 ? "rgba(250, 204, 21, 0.9)" : rv2.aura;
        ctx.lineWidth = rv2Tier === 3 ? 4.2 : (rv2Tier === 2 ? 3.7 : 3.2);
        ctx.beginPath(); ctx.arc(rv2.x, rv2.y + 10, rv2Tier === 3 ? 46 : (rv2Tier === 2 ? 44 : 42), 0, Math.PI * 2); ctx.stroke();
        if (rv2Tier === 3) {
          ctx.strokeStyle = rv2.aura;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(rv2.x, rv2.y + 10, 51, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        const hover = Math.sin(rv2.animT * 4.5 + 1.2) * 3.5 - (rv2Jump ? rv2Jump.z : 0);
        const lunge = rv2.attackAnimT > 0 ? Math.sin((rv2.attackAnimT / 0.26) * Math.PI) * 16 * rv2.facing : 0;
        const tTilt = rv2.attackAnimT > 0 ? rv2.facing * 0.18 : (rv2Moving ? rv2.facing * 0.06 : 0);
        rv2.smoothTilt = (rv2.smoothTilt || 0) * 0.8 + tTilt * 0.2;
        const rv2Turn = stepDampedWalkTurn(rv2Any, rv2.facing, rv2Dt);
        ctx.translate(rv2.x + lunge, rv2.y - 8 + hover);
        ctx.rotate(rv2.smoothTilt);
        ctx.scale((rv2Jump ? rv2Jump.scaleX : 1) * rv2Turn.scaleX, (rv2Jump ? rv2Jump.scaleY : 1) * rv2Turn.scaleY);
        const a2 = rv2.flashTimer > 0 ? 0.65 : 1;
        const flipRv2 = (!rv2Upgraded && rv2.nativeFacing === -1) ? !rv2Turn.flipX : rv2Turn.flipX;
        const rv2Sz = rv2Tier === 3 ? 106 : (rv2Tier === 2 ? 101 : 96);
        const rv2Atk16 = resolveBugKingAttack16(rv2.imgKey, rv2Tier, rv2Any);
        if (rv2Atk16) {
          drawSpriteCell(rv2Atk16.img, rv2Atk16.col, rv2Atk16.row, 0, 0, rv2Sz * 1.12, rv2Sz * 1.12, rv2Turn.flipX, a2);
        } else if (rv2Img && rv2Img.complete) {
          if (rv2StaticCol !== null) drawSpriteCell(rv2Img, rv2StaticCol, rv2Row, 0, 0, rv2Sz, rv2Sz, flipRv2, a2);
          else if (rv2Row === 1) drawSpriteCell(rv2Img, ((Math.floor(rv2Phase) % 4) + 4) % 4, 1, 0, 0, rv2Sz, rv2Sz, flipRv2, a2);
          else drawSmoothSpriteCell(rv2Img, rv2Phase, rv2Row, 0, 0, rv2Sz, rv2Sz, flipRv2, a2, 4, 0);
        }
        ctx.restore();
        if (!(rv2 as any).isSanctuaryHero) { drawBugKingSignatureVfx(rv2.variantKey || "frost", rv2.x, rv2.y, rv2.facing || -1, rv2Tier, rv2.attackAnimT || 0, rv2.castAnimT || 0, rv2.ultAnimT || 0, deps.getState()!.time || 0); }
        renderUnitStatuses(rv2, rv2.x, rv2.y - 6, 82);
        if (COMBAT && rv2.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv2.x, rv2.y, deps.getState()!.time, rv2.lotusMarkTimer);
        drawHpBar(rv2.x, rv2.y - 64, 80, 7, rv2.hp / Math.max(1, rv2.maxHp), rv2.color);
        drawOverheadStatusPills(ctx, rv2, rv2.x, rv2.y - 77, IMGS.statusCardsAtlas);
        drawHpBar(rv2.x, rv2.y - 56, 80, 3.5, rv2.mp / Math.max(1, rv2.maxMp), "#38bdf8");
        drawHpBar(rv2.x, rv2.y - 51, 80, 2.5, rv2.xp / Math.max(1, rv2.nextXp), "#c084fc");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = rv2.color;
        const pk = PARALLEL_KINGS[rv2.variantKey];
        const showAiTel2 = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
        const labelY2 = Math.max(deps.getState()!.camera.y + (showAiTel2 ? 132 : 114), rv2.y - 70);
        const rv2Lang = deps.getLang();
        const rv2ShortName = (pk && pk.short && (pk.short[rv2Lang] || pk.short.en)) || (rv2.name && (rv2.name[rv2Lang] || rv2.name.en)) || rv2.variantKey || "Rival";
        const rv2LabelTxt = `Lv.${rv2.level} ${rv2ShortName}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = "rgba(8, 14, 24, 0.92)";
        ctx.strokeText(rv2LabelTxt, rv2.x, labelY2);
        ctx.fillText(rv2LabelTxt, rv2.x, labelY2);
        if (showAiTel2) {
          drawAiTelemetryCanvasBadge(ctx, rv2.x, labelY2 - 12, rv2.aiState, deps.getLang());
        }
      }});
    });
    if (SQUAD && deps.getState()!.allyPartners && deps.getState()!.allyPartners.length) {
      deps.getState()!.allyPartners.forEach((ap: AllyPartner) => {
        if (ap && ap.respawnTimer <= 0) {
          drawList.push({ y: ap.y, fn: () => {
            SQUAD.renderAllyPartner(ctx, ap, deps.getState()!, IMGS, drawSpriteCell, drawSmoothSpriteCell, drawShadow, drawHpBar, renderUnitStatuses, deps.getLang(), t);
          }});
        }
      });
    }
    if (deps.getState()!.kai.respawnTimer <= 0) {
      drawList.push({ y: deps.getState()!.kai.y, fn: () => {
    const k = deps.getState()!.kai;
        const speedMag = Math.hypot(k.vx, k.vy);
        const moveRatio = Math.min(1, speedMag / Math.max(1, k.speed));
        const moving = speedMag > 14;
        let row = moving ? 1 : 0;
        const walkPhase = typeof k.walkPhase === "number" ? k.walkPhase : (k.animT * 9.6);
        let phase = moving ? walkPhase : (k.animT * 5.2);
        const strideLift = moving ? -Math.cos((walkPhase - 0.5) * Math.PI) : 0;
        let staticCol = null;
        if (k.recallTimer > 0) { row = 3; staticCol = 3; }
        else if (k.castAnimT > 0) { row = 3; staticCol = k.castAnimT > 0.16 ? 0 : 1; }
        else if (k.attackAnimT > 0) { row = 2; staticCol = Math.min(3, Math.floor((1 - k.attackAnimT / 0.28) * 4)); }
        else if (k.ultTimer > 0 && !moving) { row = 3; staticCol = 1; }
        const tNow = deps.getState()!.time;
        const playerCompRole = heroKeyToCompanionRole((k as any).heroKey);
        const playerCompTimings = playerCompRole ? getCompanionActionTimings(playerCompRole, (k as any)._atkRow || 0) : null;
        const playerCompUltDur = playerCompTimings ? (((k as any).ultAnimDur > 0) ? (k as any).ultAnimDur : playerCompTimings.ultDur) : 0;
        const playerCompUltT = playerCompRole ? ((k as any).ultAnimT || 0) : 0;
        const playerCompUltProg = (playerCompRole && playerCompUltT > 0 && playerCompUltDur > 0)
          ? Math.max(0, Math.min(1, 1 - playerCompUltT / playerCompUltDur))
          : 0;
        const playerCompJump = (playerCompRole && playerCompUltT > 0 && playerCompTimings)
          ? evaluateZJumpArc(playerCompUltProg, playerCompTimings.peakZ, {
              touchdownAt: (k as any).ultTouchdownAt || playerCompTimings.touchdownAt,
              gravityExp: playerCompRole === "support" ? 0.68 : 0.76,
              squashStrength: playerCompRole === "tank" ? 0.22 : 0.16,
            })
          : null;
        const playerCompPose = (playerCompRole && playerCompTimings && k.recallTimer <= 0)
          ? evaluateCompanionMotion({
              role: playerCompRole,
              facing: k.facing || 1,
              moving,
              moveRatio,
              strideLift,
              animT: k.animT || 0,
              smoothRot: k.smoothRot || 0,
              attackAnimT: k.attackAnimT || 0,
              attackDur: (k as any).attackAnimDur || playerCompTimings.atkDur,
              atkRow: (k as any)._atkRow || 0,
              castAnimT: k.castAnimT || 0,
              castDur: (k as any).castAnimDur || playerCompTimings.castDur,
              ultAnimT: playerCompUltT,
              ultProg: playerCompUltProg,
              hitAnimT: k.hitAnimT || 0,
              allyJump: playerCompJump,
            })
          : null;
        const choreoPose = playerCompRole ? null : evaluateChoreographyPose(k, tNow);
        const kaiZHeight = playerCompPose ? (playerCompJump?.z ?? playerCompPose.zHeight ?? 0) : (choreoPose?.zHeight || 0);
        const kaiLandP = playerCompJump ? playerCompJump.landProgress : (choreoPose?.touchdownLandP || 0);
        const kaiIsUltChoreo = playerCompRole ? (playerCompUltT > 0) : ((k as any).choreo?.kind === "magic" && (k as any).choreo?.skillSlot === "ult");
        const kaiIsCombo3Choreo = !playerCompRole && (k as any).choreo?.kind === "combo3";
        const kaiJumpView = playerCompJump
          ? playerCompJump
          : ((kaiZHeight > 1.5 || kaiLandP > 0)
              ? { z: kaiZHeight, airborne: kaiZHeight > 1.5, apexRatio: 0, shadowScale: 1, shadowAlpha: 1, landProgress: kaiLandP, touchdownBurstAlpha: 0, scaleX: 1, scaleY: 1 }
              : null);
        syncLeapAudioTriggers(k as any, kaiJumpView, {
          heavy: playerCompRole ? (playerCompRole === "tank" && playerCompUltT > 0) : kaiIsUltChoreo,
          pan: 0,
          calmMode: deps.getCalmMode(),
          landSfxName: kaiIsCombo3Choreo ? "combo3_thunder" : undefined,
        });
        if (kaiLandP > 0 && !(k as any)._leapShakeFired) {
          (k as any)._leapShakeFired = true;
          if (deps.getState()!.camera && !deps.getCalmMode()) {
            deps.getState()!.camera.shake = Math.max(deps.getState()!.camera.shake || 0, kaiIsUltChoreo ? (playerCompRole === "tank" ? 7.5 : 9.5) : 5.5);
          }
        } else if (kaiLandP === 0) {
          (k as any)._leapShakeFired = false;
        }
        const kShScale = playerCompJump ? playerCompJump.shadowScale : (playerCompPose?.shadowScale ?? choreoPose?.shadowScale ?? 1);
        const kShAlpha = playerCompJump ? playerCompJump.shadowAlpha : (playerCompPose?.shadowAlpha ?? choreoPose?.shadowAlpha ?? 1);
        const shadowRx = (moving ? (25.5 - strideLift * 2.2 * moveRatio) : 26) * kShScale;
        const shadowRy = (moving ? (10.5 - strideLift * 0.9 * moveRatio) : 11) * kShScale;
        drawShadow(k.x, k.y + 12, shadowRx, shadowRy, kShAlpha);
        if (k.riverTideTimer > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(k.x, k.y + 14, 34, 15, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (k.breezeTimer > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(52, 211, 153, 0.78)";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.ellipse(k.x, k.y + 12, 38, 17, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (k.overdriveTimer > 0) {
          ctx.save();
          const g = ctx.createRadialGradient(k.x, k.y + 4, 38, k.x, k.y + 4, 86);
          g.addColorStop(0, "rgba(253, 224, 71, 0)");
          g.addColorStop(0.55, "rgba(253, 224, 71, 0.28)");
          g.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(k.x, k.y + 4, 86, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          if (COMBAT) COMBAT.renderOverdriveHalo(ctx, k, deps.getState()!.time);
        }
        // v8.29.0: Render Ultimate ground mandala, rings & backlit halo UNDER the hero so the character is never blocked!
        if (k.ultTimer > 0) {
          const hKey = (k as any).heroKey || "kai";
          const tU = deps.getState()!.time;
          const compVfxImg = IMGS.companionVfx;
          const hasCompVfx = Boolean(compVfxImg && compVfxImg.complete && compVfxImg.naturalWidth > 0);
          const drawCompUltQuad = (quad: number, sz: number, rot: number, alpha: number) => {
            if (!hasCompVfx) return;
            const qw = compVfxImg.naturalWidth / 2;
            const qh = compVfxImg.naturalHeight / 2;
            const qCol = quad % 2;
            const qRow = Math.floor(quad / 2);
            ctx.save();
            ctx.translate(k.x, k.y + 8);
            ctx.rotate(rot);
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = alpha;
            ctx.drawImage(compVfxImg, qCol * qw, qRow * qh, qw, qh, -sz / 2, -sz / 2, sz, sz);
            ctx.restore();
          };
          if (hKey === "sage") {
            // Sage Lin: Painted Lotus Bloom (CUSTOM_22 Q0/Q3) + Emerald-Jade Botanical Mandala
            drawCompUltQuad(0, 320, tU * 0.65, 0.56);
            drawCompUltQuad(3, 240, -tU * 0.9, 0.36);
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.fillStyle = "rgba(45, 212, 191, 0.14)";
            ctx.beginPath(); ctx.arc(0, 0, 172, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "rgba(94, 234, 212, 0.85)";
            ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(0, 0, 172, 0, Math.PI * 2); ctx.stroke();
            ctx.rotate(tU * 1.15);
            for (let i = 0; i < 8; i++) {
              const a = (i * Math.PI) / 4;
              ctx.save();
              ctx.rotate(a);
              ctx.translate(154, 0);
              ctx.fillStyle = i % 2 === 0 ? "rgba(52, 211, 153, 0.88)" : "rgba(167, 243, 208, 0.88)";
              ctx.beginPath(); ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
              ctx.restore();
            }
            ctx.restore();
          } else if (hKey === "ironwood") {
            // Ironwood: Painted Aegis Fortress Burst (CUSTOM_22 Q1/Q3) + Hexagonal Golden-Bamboo Dome
            drawCompUltQuad(1, 330, tU * 0.45, 0.54);
            drawCompUltQuad(3, 250, -tU * 0.75, 0.34);
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
            ctx.beginPath(); ctx.arc(0, 0, 176, 0, Math.PI * 2); ctx.fill();
            ctx.rotate(tU * 0.72);
            ctx.strokeStyle = "rgba(251, 191, 36, 0.90)";
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) {
              const a = (i * Math.PI) / 3;
              const px = Math.cos(a) * 172, py = Math.sin(a) * 172;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI) / 3;
              ctx.save();
              ctx.rotate(a);
              ctx.fillStyle = "#fde68a";
              ctx.strokeStyle = "#065f46";
              ctx.lineWidth = 2;
              ctx.fillRect(156, -12, 16, 24);
              ctx.strokeRect(156, -12, 16, 24);
              ctx.restore();
            }
            ctx.restore();
          } else if (hKey === "bug_king" || hKey.endsWith("_king")) {
            // Playable Void Bug King & All 6 Parallel Bug Kings: Signature VFX + Themed Spinning Hex Ring
            const bkUltMap: Record<string, { sig: string; fill: string; stroke: string }> = {
              bug_king:       { sig: "original",  fill: "rgba(168, 85, 247, 0.16)", stroke: "rgba(192, 132, 252, 0.90)" },
              frost_king:     { sig: "frost",     fill: "rgba(56, 189, 248, 0.16)", stroke: "rgba(125, 211, 252, 0.92)" },
              clockwork_king: { sig: "clockwork", fill: "rgba(245, 158, 11, 0.16)", stroke: "rgba(251, 191, 36, 0.90)" },
              solar_king:     { sig: "solar",     fill: "rgba(249, 115, 22, 0.16)", stroke: "rgba(253, 186, 116, 0.92)" },
              phantom_king:   { sig: "phantom",   fill: "rgba(217, 70, 239, 0.16)", stroke: "rgba(240, 171, 252, 0.92)" },
              venom_king:     { sig: "venom",     fill: "rgba(132, 204, 22, 0.16)", stroke: "rgba(190, 242, 100, 0.92)" },
              storm_king:     { sig: "storm",     fill: "rgba(234, 179, 8, 0.16)",  stroke: "rgba(254, 240, 138, 0.92)" },
            };
            const uSpec = bkUltMap[hKey] || bkUltMap.bug_king;
            const bkUltTier = (((k.items && k.items.length) || 0) >= 4 || (k.level || 1) >= 8) ? 3 : ((((k.items && k.items.length) || 0) >= 2 || (k.level || 1) >= 4) ? 2 : 1);
            drawBugKingSignatureVfx(uSpec.sig, k.x, k.y, k.facing || 1, bkUltTier, 0, 0, 0.5, tU);
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.fillStyle = uSpec.fill;
            ctx.beginPath(); ctx.arc(0, 0, 174, 0, Math.PI * 2); ctx.fill();
            ctx.rotate(-tU * 1.15);
            ctx.strokeStyle = uSpec.stroke;
            ctx.lineWidth = 3.8;
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) {
              const a = (i * Math.PI) / 3;
              const px = Math.cos(a) * 168, py = Math.sin(a) * 168;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          } else if (hKey === "sunpetal") {
            // Sunpetal: Painted Solar Volley Aura (CUSTOM_22 Q2/Q3) + Spinning Dawnstar Solar Halo
            drawCompUltQuad(2, 320, -tU * 0.85, 0.56);
            drawCompUltQuad(3, 240, tU * 1.05, 0.36);
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.fillStyle = "rgba(251, 113, 133, 0.14)";
            ctx.beginPath(); ctx.arc(0, 0, 174, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "rgba(253, 164, 175, 0.90)";
            ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2); ctx.stroke();
            ctx.rotate(-tU * 1.45);
            for (let i = 0; i < 8; i++) {
              ctx.save();
              ctx.rotate((i * Math.PI) / 4);
              ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb7185";
              ctx.beginPath();
              ctx.moveTo(182, 0); ctx.lineTo(154, -9); ctx.lineTo(160, 0); ctx.lineTo(154, 9);
              ctx.closePath(); ctx.fill();
              ctx.restore();
            }
            ctx.restore();
          } else if (COMBAT) {
            COMBAT.renderUltSanctuaryAct2(ctx, k, tU, IMGS, drawSpriteCell);
            renderTieredUltOverlay(ctx, k, tU);
          } else {
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.rotate(tU * 0.9);
            ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
            ctx.lineWidth = 3.5; ctx.stroke();
            ctx.restore();
          }
          // Subtle outer backlit rim halo outside hero silhouette so face & armor stay crystal clear
          ctx.save();
          const hg = ctx.createRadialGradient(k.x, k.y - 6, 36, k.x, k.y - 6, 74);
          hg.addColorStop(0, "rgba(254, 249, 195, 0)");
          hg.addColorStop(0.55, "rgba(253, 224, 71, 0.22)");
          hg.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(k.x, k.y - 6, 74, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        renderChoreographyUnderlay(ctx, k, tNow, IMGS);
        const kItems = (k.items && k.items.length) || 0;
        const kLvl = k.level || 1;
        const kTier = (kItems >= 4 || kLvl >= 8) ? "T3" : ((kItems >= 2 || kLvl >= 4) ? "T2" : "");
        const hBaseKey = k.imgKey || "kai";
        const hEvoKey = kTier ? `${hBaseKey}${kTier}` : hBaseKey;
        const baseHeroImg = (IMGS[hEvoKey] && IMGS[hEvoKey].complete && IMGS[hEvoKey].naturalWidth > 0 ? IMGS[hEvoKey] : null)
          || IMGS[hBaseKey] || IMGS.kai;
        const atk16Base = (
          hBaseKey === "kai" || hBaseKey === "lotusSage" || hBaseKey === "ironwoodTank" || hBaseKey === "sunpetalArcher" ||
          hBaseKey === "bugKing" || hBaseKey === "frostKing" || hBaseKey === "clockworkKing" || hBaseKey === "solarKing" ||
          hBaseKey === "bugKingCaped" || hBaseKey === "venomKing" || hBaseKey === "stormKing"
        ) ? `${hBaseKey}Attack16` : "";
        const atk16Key = atk16Base ? (kTier ? `${atk16Base}${kTier}` : atk16Base) : "";
        const playerCompCombat = Boolean(playerCompRole && (playerCompUltT > 0 || k.castAnimT > 0 || k.attackAnimT > 0));
        const useHeroAtk16 = Boolean(((choreoPose && choreoPose.active && choreoPose.useAttack16) || playerCompCombat) && atk16Key && IMGS[atk16Key] && IMGS[atk16Key].complete && IMGS[atk16Key].naturalWidth > 0);
        const heroImg = useHeroAtk16 ? IMGS[atk16Key] : baseHeroImg;
        const heroDrawSz = useHeroAtk16 ? 96 : 88;
        const kHidden = k.inBush && k.stealthRevealT <= 0;
        const baseAlpha = kHidden ? 0.55 : (k.hitAnimT > 0 ? 0.72 : 1);
        // v8.38.1 (H12): Keep Hero sprite on Canvas 2D during Ult/Overdrive so Canvas ground mandalas & halos stay strictly UNDER the hero
        const _prevPixiHero = pixiGpuFrameActive;
        if (k.ultTimer > 0 || k.overdriveTimer > 0) pixiGpuFrameActive = false;

        const kAny = k as any;
        const kTurnDt = Math.min(0.05, Math.max(0, (k.animT || 0) - (kAny._prevTurnAnimT ?? (k.animT || 0))));
        kAny._prevTurnAnimT = k.animT || 0;
        if (playerCompPose && playerCompTimings) {
          let cRow = row;
          let cCol = staticCol !== null ? staticCol : (((Math.floor(phase) % 4) + 4) % 4);
          if (useHeroAtk16) {
            let aProg = 0;
            if (playerCompUltT > 0) { cRow = 3; aProg = playerCompUltProg; }
            else if (k.castAnimT > 0) { cRow = 3; aProg = 1 - Math.min(1, k.castAnimT / ((k as any).castAnimDur || playerCompTimings.castDur)); }
            else { cRow = ((k as any)._atkRow || 0) % 3; aProg = 1 - Math.min(1, k.attackAnimT / ((k as any).attackAnimDur || playerCompTimings.atkDur)); }
            cCol = Math.min(3, Math.max(0, Math.floor(aProg * 4)));
          }
          const hasCompSpin = typeof playerCompPose.spinTheta === "number";
          const cTurn = hasCompSpin
            ? { scaleX: 1, scaleY: 1, flipX: (Math.cos(playerCompPose.spinTheta!) * (playerCompPose.spinDir ?? (k.facing || 1))) < 0 }
            : stepDampedWalkTurn(kAny, k.facing || 1, kTurnDt);
          if (hasCompSpin) syncWalkTurnFacing(kAny, cTurn.flipX ? -1 : 1);
          if (playerCompPose.ghostCount > 0 && !deps.getCalmMode()) {
            for (let gi = playerCompPose.ghostCount; gi >= 1; gi--) {
              const spinGhost = hasCompSpin
                ? computeSpinGhostPose(playerCompPose.spinTheta!, playerCompPose.spinDir ?? (k.facing || 1), gi, 0.42, playerCompPose.rot)
                : null;
              ctx.save();
              ctx.translate(
                k.x + playerCompPose.offsetX + (spinGhost ? spinGhost.offsetX : playerCompPose.ghostSpreadX * gi),
                k.y - 6 + playerCompPose.offsetY + playerCompPose.ghostSpreadY * gi
              );
              ctx.rotate(spinGhost ? spinGhost.rot : playerCompPose.rot * (1 - gi * 0.18));
              ctx.scale(spinGhost ? Math.abs(spinGhost.scaleX) : playerCompPose.scaleX * cTurn.scaleX, playerCompPose.scaleY * cTurn.scaleY);
              const gFlip = spinGhost ? (spinGhost.scaleX < 0) : cTurn.flipX;
              const gAlpha = (spinGhost ? spinGhost.alphaScale : Math.max(0.10, 0.34 - gi * 0.09)) * baseAlpha;
              drawSpriteCell(heroImg, cCol, cRow, 0, 0, heroDrawSz, heroDrawSz, gFlip, gAlpha);
              ctx.restore();
            }
          }
          ctx.save();
          ctx.translate(k.x + playerCompPose.offsetX, k.y - 6 + playerCompPose.offsetY);
          ctx.rotate(playerCompPose.rot);
          ctx.scale(playerCompPose.scaleX * cTurn.scaleX, playerCompPose.scaleY * cTurn.scaleY);
          if (useHeroAtk16 || staticCol !== null || row === 1) {
            drawSpriteCell(heroImg, cCol, cRow, 0, 0, heroDrawSz, heroDrawSz, cTurn.flipX, baseAlpha);
          } else {
            drawSmoothSpriteCell(heroImg, phase, row, 0, 0, 88, 88, cTurn.flipX, baseAlpha, 4, 0);
          }
          ctx.restore();
          const kTierNum = kTier === "T3" ? 4 : (kTier === "T2" ? 2 : 0);
          renderCompanionActionFlourish(ctx, k.x + playerCompPose.offsetX, k.y + playerCompPose.offsetY, k.facing || 1, playerCompPose, kTierNum, deps.getCalmMode());
          if (playerCompJump && playerCompJump.landProgress > 0 && !deps.getCalmMode()) {
            const pCol = playerCompRole === "tank" ? "#f59e0b" : (playerCompRole === "marksman" ? "#fb7185" : "#2dd4bf");
            const sCol = playerCompRole === "tank" ? "#fef08a" : (playerCompRole === "marksman" ? "#fde047" : "#a7f3d0");
            const vSc = kTier === "T3" ? 1.24 : (kTier === "T2" ? 1.10 : 0.96);
            renderLandingImpactFlash(ctx, k.x, k.y + 10, (playerCompRole === "tank" ? 118 : 108) * vSc, playerCompJump.landProgress, pCol, sCol);
          }
        } else if (choreoPose && choreoPose.active) {
          syncWalkTurnFacing(kAny, choreoPose.scaleX);
          // v8.48.0: Angular-phase lagged spin ghosts (Calm-Mode safe)
          if (choreoPose.ghostCount > 0 && !deps.getCalmMode()) {
            const hasSpin = typeof choreoPose.spinTheta === "number";
            for (let gi = choreoPose.ghostCount; gi >= 1; gi--) {
              const spinGhost = hasSpin
                ? computeSpinGhostPose(choreoPose.spinTheta!, choreoPose.spinDir ?? 1, gi, choreoPose.ghostSpread, choreoPose.rot)
                : null;
              const gFade = (spinGhost ? spinGhost.alphaScale : (0.24 / gi)) * baseAlpha * choreoPose.alpha;
              const gScaleX = spinGhost ? spinGhost.scaleX : choreoPose.scaleX * (1 - gi * 0.06);
              const gRot = spinGhost ? spinGhost.rot : choreoPose.rot * (1 - gi * 0.25);
              ctx.save();
              ctx.translate(
                k.x + choreoPose.offsetX * (1 - gi * 0.28) + (spinGhost ? spinGhost.offsetX : 0),
                k.y - 6 + choreoPose.offsetY * (1 - gi * 0.22)
              );
              ctx.rotate(gRot);
              ctx.scale(Math.abs(gScaleX), choreoPose.scaleY);
              const safeGhostCol = (!useHeroAtk16 && choreoPose.row === 3 && choreoPose.col === 2) ? 1 : choreoPose.col;
              drawSpriteCell(heroImg, safeGhostCol, choreoPose.row, 0, 0, heroDrawSz, heroDrawSz, gScaleX < 0, gFade);
              ctx.restore();
            }
          }
          ctx.save();
          ctx.translate(k.x + choreoPose.offsetX, k.y - 6 + choreoPose.offsetY);
          ctx.rotate(choreoPose.rot);
          ctx.scale(Math.abs(choreoPose.scaleX), choreoPose.scaleY);
          const safeChoreoCol = (!useHeroAtk16 && choreoPose.row === 3 && choreoPose.col === 2) ? 1 : choreoPose.col;
          const bkInvertWalk = (hBaseKey === "bugKing" || hBaseKey === "bugKingCaped") && !useHeroAtk16;
          drawSpriteCell(heroImg, safeChoreoCol, choreoPose.row, 0, 0, heroDrawSz, heroDrawSz, bkInvertWalk ? !(choreoPose.scaleX < 0) : (choreoPose.scaleX < 0), baseAlpha * choreoPose.alpha);
          ctx.restore();
          renderChoreographyOverlay(ctx, k, tNow, IMGS);
        } else {
          ctx.save();
          const kTurn = stepDampedWalkTurn(kAny, k.facing, kTurnDt);
          const stepArc = moving ? Math.abs(Math.sin(walkPhase * Math.PI * 0.5)) : 0;
          const kBob = moving ? (1.2 - stepArc * 2.4 * moveRatio) : Math.sin(k.animT * 3.4) * 1.2;
          const kLev = (k.ultTimer > 0) ? -4 + Math.sin(k.animT * 5) * 1.6 : 0;
          const targetKRot = moving ? (k.facing * 0.045 * moveRatio) : 0;
          k.smoothRot = (k.smoothRot || 0) * 0.78 + targetKRot * 0.22;
          const kSquashX = k.hitAnimT > 0 ? 1.12 : (1 + (moving ? (1 - stepArc * 2) * 0.018 * moveRatio : Math.sin(k.animT * 3.4) * 0.014));
          const kSquashY = k.hitAnimT > 0 ? 0.89 : (1 + (moving ? (stepArc * 2 - 1) * 0.020 * moveRatio : -Math.sin(k.animT * 3.4) * 0.014));
          ctx.translate(k.x, k.y - 2 + kBob + kLev);
          ctx.rotate(k.smoothRot);
          ctx.scale(kSquashX * kTurn.scaleX, kSquashY * kTurn.scaleY);
          const walkFlip = (hBaseKey === "bugKing" || hBaseKey === "bugKingCaped") ? !kTurn.flipX : kTurn.flipX;
          if (staticCol !== null) drawSpriteCell(heroImg, staticCol, row, 0, 0, 88, 88, walkFlip, baseAlpha);
          else if (row === 1) drawSpriteCell(heroImg, ((Math.floor(phase) % 4) + 4) % 4, 1, 0, 0, 88, 88, walkFlip, baseAlpha);
          else drawSmoothSpriteCell(heroImg, phase, row, 0, 0, 88, 88, walkFlip, baseAlpha, 4, 0);
          ctx.restore();
        }
        pixiGpuFrameActive = _prevPixiHero;
        renderUnitStatuses(k, k.x, k.y - 4, 74);
        if (k.ultTimer <= 0 && k.shield > 0) {
          ctx.save();
          ctx.beginPath(); ctx.arc(k.x, k.y, 46, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(52, 211, 153, 0.84)";
          ctx.lineWidth = 3.5; ctx.stroke();
          ctx.restore();
        }
        if (k.recallTimer > 0) {
          const pct = 1 - k.recallTimer / 3.2;
          ctx.save();
          ctx.beginPath(); ctx.arc(k.x, k.y + 8, 48, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(253, 224, 71, 0.35)"; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.arc(k.x, k.y + 8, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.strokeStyle = "#fde047"; ctx.lineWidth = 4.5; ctx.stroke();
          ctx.restore();
        }
        drawHpBar(k.x, k.y - 60, 68, 7, k.hp / k.maxHp, "#34d399");
        drawOverheadStatusPills(ctx, k, k.x, k.y - 73, IMGS.statusCardsAtlas);
        drawHpBar(k.x, k.y - 52, 68, 4, k.mp / Math.max(1, k.maxMp), "#38bdf8");
        drawHpBar(k.x, k.y - 47, 68, 2.5, k.xp / Math.max(1, k.nextXp), "#fde047");
        ctx.font = "800 10.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef08a";
        ctx.fillText(k.inBush && k.stealthRevealT <= 0 ? `🍃 Lv.${k.level}` : `Lv.${k.level}`, k.x, k.y - 62);
      }});
    }
    // Render Neutral Jungle Mobs (CUSTOM_17) with species-tailored locomotion, facing flip & attack lunge
    deps.getState()!.neutrals.forEach((n) => {
      if (n.respawnTimer > 0 || n.hp <= 0) return;
      drawList.push({ y: n.y, fn: () => {
        const nAny = n as any;
        const stepDx = n.x - (nAny._prevX ?? n.x);
        const stepDy = n.y - (nAny._prevY ?? n.y);
        const stepDist = Math.hypot(stepDx, stepDy);
        nAny._prevX = n.x; nAny._prevY = n.y;
        const nDt = Math.min(0.05, Math.max(0, (n.animT || 0) - (nAny._prevAnimT ?? (n.animT || 0))));
        nAny._prevAnimT = n.animT || 0;
        nAny._moveBlend = (nAny._moveBlend || 0) * 0.78 + (stepDist > 0.25 ? 1 : 0) * 0.22;
        const mB = nAny._moveBlend;
        // Auto-face movement direction or aggro target (CUSTOM_17 faces RIGHT natively)
        if (Math.abs(stepDx) > 0.25) nAny._facing = stepDx > 0 ? 1 : -1;
        else if (n.aggro && Math.abs(n.aggro.x - n.x) > 8) nAny._facing = n.aggro.x > n.x ? 1 : -1;
        const nFacing = nAny._facing || 1;
        // Separate calm camp idle cadence (2.6 fps) from brisk chase/leash locomotion (8.5 fps)
        nAny._walkP = ((nAny._walkP || 0) + nDt * (mB > 0.15 ? 8.8 : 2.6)) % 4096;
        const nf = Math.floor(nAny._walkP) % 4;
        const strideCycle = nAny._walkP * Math.PI * 0.5;
        const hopLift = Math.abs(Math.sin(strideCycle)) * mB;
        const waddle = Math.sin(strideCycle) * mB;
        // Attack lunge pulse right after neutral lands a strike
        const nAtkP = n.atkCd > 0.72 ? Math.max(0, Math.min(1, (1.05 - n.atkCd) / 0.33)) : 0;
        const nSwing = nAtkP > 0 ? Math.sin(nAtkP * Math.PI) : 0;
        // Species-tailored motion: Row 0=Crab scuttle, Row 1=Golem heavy stomp, Row 2=Stag gallop, Row 3=Treasure Beetle flutter
        const isFlutter = n.row === 3;
        const isStag = n.row === 2;
        const isGolem = n.row === 1;
        const bob = isFlutter
          ? (Math.sin(n.animT * 7.2) * 5.0 - 4.0)
          : (isStag ? (-hopLift * 7.2 + (1 - mB) * Math.sin(n.animT * 3.0) * 1.4)
            : (isGolem ? (-hopLift * 4.4 + (1 - mB) * Math.sin(n.animT * 2.6) * 1.2)
              : (-hopLift * 5.0 + (1 - mB) * Math.sin(n.animT * 3.6) * 1.4)));
        const tilt = isFlutter
          ? (nFacing * mB * 0.10 + Math.sin(n.animT * 5.0) * 0.05 + nFacing * nSwing * 0.16)
          : (isStag ? (waddle * 0.12 + nFacing * mB * 0.06 + nFacing * nSwing * 0.18)
            : (waddle * (isGolem ? 0.085 : 0.115) + nFacing * nSwing * 0.18));
        const sx = 1 - hopLift * (isStag ? 0.06 : 0.045) + (1 - mB) * Math.sin(n.animT * 3.0) * 0.025 + nSwing * 0.09;
        const sy = 1 + hopLift * (isStag ? 0.07 : 0.05) - (1 - mB) * Math.sin(n.animT * 3.0) * 0.025 - nSwing * 0.06;
        const lungeX = nFacing * nSwing * 12;
        const pScale = typeof nAny.packScale === "number" ? nAny.packScale : 1.0;
        const pLv = typeof nAny.packLevel === "number" ? nAny.packLevel : 1;
        const isAlpha = Boolean(nAny.isAlpha);
        const lvCol = pLv >= 9 ? "#fb7185" : pLv >= 7 ? "#c084fc" : pLv >= 5 ? "#f59e0b" : pLv >= 3 ? "#38bdf8" : "#34d399";
        const drawSz = Math.round(82 * pScale);
        drawShadow(n.x, n.y + 14, (28 - hopLift * 3.5) * pScale, (12 - hopLift * 1.5) * pScale);
        ctx.save();
        ctx.beginPath(); ctx.ellipse(n.x, n.y + 12, 30 * pScale, 13 * pScale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = isAlpha ? lvCol : "rgba(251, 191, 36, 0.36)";
        ctx.lineWidth = isAlpha ? 2.4 : 1.5;
        if (!isAlpha) ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
        const useBiomeMob = Boolean(nAny.useBiomeHabitatSheet) && IMGS.biomeHabitatMobs && IMGS.biomeHabitatMobs.complete && IMGS.biomeHabitatMobs.naturalWidth > 0;
        const nSheet = useBiomeMob ? IMGS.biomeHabitatMobs : IMGS.neutrals;
        const nRow = useBiomeMob ? (nAny.biomeRow || 0) : n.row;
        if (nSheet && nSheet.complete) {
          ctx.save();
          ctx.translate(n.x + lungeX, n.y - 6 + bob);
          ctx.rotate(tilt);
          ctx.scale(sx, sy);
          drawSpriteCell(nSheet, nf, nRow, 0, 0, drawSz, drawSz, nFacing < 0, n.flashTimer > 0 ? 0.65 : 1);
          ctx.restore();
        }
        renderUnitStatuses(n, n.x, n.y - 4, Math.round(64 * pScale));
        const barY = n.y - Math.round(44 * pScale) - 8;
        drawHpBar(n.x, barY, isAlpha ? 64 : 48, isAlpha ? 6 : 5, n.hp / n.maxHp, lvCol);
        ctx.font = isAlpha ? "800 10.5px system-ui, sans-serif" : "700 9.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = isAlpha ? "#fef08a" : "#e2e8f0";
        const baseName = n.name[deps.getLang()] || n.name.en;
        ctx.fillText(isAlpha ? `★ Lv.${pLv} ${baseName}` : `Lv.${pLv} ${baseName}`, n.x, barY - 5);
      }});
    });

    // Render Discoverable Secret Shrines & Treasure Chests (CUSTOM_18 Rows 0-2)
    deps.getState()!.secrets.forEach((sc: any) => {
      if (sc.claimed) return;
      drawList.push({ y: sc.y, fn: () => {
        const dmgRatio = 1 - Math.max(0, sc.hp) / sc.maxHp;
        const sFrame = sc.discovered ? Math.min(3, Math.floor(dmgRatio * 3.5) + (dmgRatio > 0.05 ? 1 : 0)) : 0;
        drawShadow(sc.x, sc.y + 16, 36, 15);
        ctx.save();
        const pulse = 0.55 + Math.sin(deps.getState()!.time * 3.5) * 0.25;
        ctx.beginPath(); ctx.arc(sc.x, sc.y + 6, 46, 0, Math.PI * 2);
        ctx.strokeStyle = sc.discovered ? `rgba(253, 224, 71, ${pulse})` : `rgba(148, 163, 184, ${pulse * 0.6})`;
        ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
        if (IMGS.secrets && IMGS.secrets.complete) {
          drawSpriteCell(IMGS.secrets, sFrame, sc.row, sc.x, sc.y - 8, 92, 92, false, sc.discovered ? (sc.flashTimer > 0 ? 0.65 : 1) : 0.72);
        }
        if (sc.discovered) {
          drawHpBar(sc.x, sc.y - 60, 68, 6, sc.hp / sc.maxHp, "#fde047");
          ctx.font = "800 10.5px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a";
          ctx.fillText(`★ ${sc.name[deps.getLang()] || sc.name.en}`, sc.x, sc.y - 66);
        } else {
          ctx.font = "900 14px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fde047";
          ctx.fillText("✦ ? ✦", sc.x, sc.y - 54);
        }
      }});
    });

    // Render Bouncing Collectible Treasure Pickups (CUSTOM_18 Row 3)
    deps.getState()!.pickups.forEach((pk: any) => {
      drawList.push({ y: pk.y, fn: () => {
        const bob = Math.sin(deps.getState()!.time * 6 + pk.x) * 4;
        drawShadow(pk.x, pk.y + 12, 14, 6);
        if (IMGS.secrets && IMGS.secrets.complete) {
          drawSpriteCell(IMGS.secrets, pk.col, 3, pk.x, pk.y - 6 + bob, 42, 42);
        }
      }});
    });

    // v8.38.1 (H11): Z-sort Spy Wards & Neutral Biome Guardian inside drawList by foot Y so north entities never draw over south heroes
    const stZ = deps.getState()!;
    if (stZ.wards && stZ.wards.length > 0) {
      const wardSortY = stZ.wards.reduce((minY: number, w: any) => Math.min(minY, w?.y ?? minY), stZ.wards[0]?.y ?? 0);
      drawList.push({
        y: wardSortY,
        fn: () => renderSpyWardsWorld(ctx, stZ, stZ.time, IMGS, drawHpBar, inView, deps.getCalmMode()),
      });
    }
    if ((stZ as any).neutralBoss) {
      const nbZ = (stZ as any).neutralBoss;
      const nbSortY = typeof nbZ.y === "number" ? nbZ.y : (nbZ.pitY || 0);
      drawList.push({
        y: nbSortY,
        fn: () => renderNeutralBoss(ctx, stZ, stZ.time, IMGS, drawSpriteCell, drawHpBar, inView, deps.getLang()),
      });
    }
    pushMapPropsToDrawList(drawList, ctx, deps.getSelectedMapId(), IMGS, deps.getState()!.time, inView, deps.getCalmMode());
    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach(item => item.fn());

    // Z=4.5: Always-on-top Canvas 2D Structure HP Bars & Tower Tier Labels (never occluded by towers/props/Pixi layer)
    const stStruct = deps.getState()!;
    const _isVoidBars = stStruct.playerFaction === "void";
    const hObjTop = stStruct.heart;
    if (hObjTop && hObjTop.hp > 0 && inView(hObjTop.x, hObjTop.y - 104, 140)) {
      const heartLockedTop = stStruct.towers.some((t2: TowerUnit) => t2.team === "ally" && t2.hp > 0);
      drawCanvasHpBar(
        hObjTop.x,
        hObjTop.y - 104,
        114,
        10,
        hObjTop.hp / Math.max(1, hObjTop.maxHp),
        _isVoidBars ? (heartLockedTop ? "#c084fc" : "#a855f7") : (heartLockedTop ? "#34d399" : "#10b981"),
        heartLockedTop ? (_isVoidBars ? "#d8b4fe" : "#6ee7b7") : "rgba(8, 15, 12, 0.94)",
        4
      );
    }
    const rObjTop = stStruct.rift;
    if (rObjTop && rObjTop.hp > 0 && inView(rObjTop.x, rObjTop.y - 118, 140)) {
      const riftLockedTop = stStruct.towers.some((t2: TowerUnit) => t2.team === "enemy" && t2.hp > 0);
      drawCanvasHpBar(
        rObjTop.x,
        rObjTop.y - 118,
        118,
        10,
        rObjTop.hp / Math.max(1, rObjTop.maxHp),
        riftLockedTop ? "#38bdf8" : (_isVoidBars ? "#10b981" : "#a855f7"),
        riftLockedTop ? "#38bdf8" : "rgba(8, 15, 12, 0.94)",
        4
      );
    }
    stStruct.towers.forEach((tw: TowerUnit) => {
      if (tw.hp <= 0 || !inView(tw.x, tw.y - 166, 150)) return;
      const shielded = tw.team === "enemy" && !hasAllyMinionNear(tw.x, tw.y, 315);
      const anyOuterDown = stStruct.towers.some((ot: TowerUnit) => ot.team === tw.team && !ot.requires && ot.hp <= 0);
      const twLv = (tw as any).tier === 3 || (Boolean(tw.requires) && anyOuterDown) ? 3 : (tw.requires ? 2 : 1);
      drawCanvasHpBar(
        tw.x,
        tw.y - 164,
        92,
        10,
        tw.hp / Math.max(1, tw.maxHp),
        tw.team === "ally" ? "#34d399" : "#f43f5e",
        shielded ? "#38bdf8" : "rgba(8, 15, 12, 0.94)",
        4
      );
      const lbl = twLv === 3 ? "Lv.3 🔦" : (twLv === 2 ? "Lv.2 ⚡" : "Lv.1 🔥");
      ctx.save();
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(8, 15, 12, 0.92)";
      ctx.strokeText(lbl, tw.x, tw.y - 170);
      ctx.fillStyle = twLv === 3 ? "#7dd3fc" : (twLv === 2 ? "#fde047" : "#fdba74");
      ctx.fillText(lbl, tw.x, tw.y - 170);
      ctx.restore();
    });

    // Z=4.8: Golden Petal & Void Dash Afterimages + Animated Cleanse Bursts
    deps.getState()!.afterimages.forEach((ai: any) => {
      const a = Math.max(0, (ai.life / ai.maxLife) * 0.45);
      const st = deps.getState()!;
      if (ai.kind === "kai") {
        const kSt = st.kai;
        const kItems = (kSt.items && kSt.items.length) || 0;
        const kT = (kItems >= 4 || kSt.level >= 8) ? 3 : ((kItems >= 2 || kSt.level >= 4) ? 2 : 1);
        const baseK = kSt.imgKey || "kai";
        const kKey = kT === 3 ? `${baseK}T3` : (kT === 2 ? `${baseK}T2` : baseK);
        const hi = (IMGS[kKey] && IMGS[kKey].complete && IMGS[kKey].naturalWidth > 0) ? IMGS[kKey] : (IMGS[baseK] || IMGS.kai);
        const kIsNativeLeft = (baseK === "bugKing" || baseK === "bugKingCaped") && hi === IMGS[baseK];
        drawSpriteCell(hi, 1, 1, ai.x, ai.y - 6, 76, 76, kIsNativeLeft ? (ai.facing > 0) : (ai.facing < 0), a);
      } else if (ai.kind === "parallel" && IMGS[ai.imgKey]) {
        const pr = (st.parallelRivals || []).find((r: any) => r && r.imgKey === ai.imgKey);
        const prRelics = pr && pr.relics ? pr.relics.length : 0;
        const prT = pr ? ((prRelics >= 4 || pr.level >= 8) ? 3 : ((prRelics >= 2 || pr.level >= 4) ? 2 : 1)) : 1;
        const prKey = prT === 3 ? `${ai.imgKey}T3` : (prT === 2 ? `${ai.imgKey}T2` : ai.imgKey);
        const pImg = (IMGS[prKey] && IMGS[prKey].complete && IMGS[prKey].naturalWidth > 0) ? IMGS[prKey] : IMGS[ai.imgKey];
        const pUp = pImg !== IMGS[ai.imgKey];
        const pFlip = (!pUp && pr && pr.nativeFacing === -1) ? (ai.facing > 0) : (ai.facing < 0);
        drawSpriteCell(pImg, 2, 2, ai.x, ai.y - 8, 92, 92, pFlip, a);
      } else {
        const rvSt = st.rival;
        const rvIsSanctuary = Boolean((rvSt as any).isSanctuaryHero);
        const rvBase = rvIsSanctuary ? (rvSt.imgKey || "kai") : "bugKing";
        const rvT = (rvSt.relics.length >= 4 || rvSt.level >= 8) ? 3 : ((rvSt.relics.length >= 2 || rvSt.level >= 4) ? 2 : 1);
        const rvKey = rvT === 3 ? `${rvBase}T3` : (rvT === 2 ? `${rvBase}T2` : rvBase);
        const rvImg = (IMGS[rvKey] && IMGS[rvKey].complete && IMGS[rvKey].naturalWidth > 0) ? IMGS[rvKey] : (IMGS[rvBase] || (rvIsSanctuary ? IMGS.kai : IMGS.bugKing));
        const rvFlip = rvIsSanctuary ? (ai.facing < 0) : (ai.facing > 0);
        drawSpriteCell(rvImg, 1, rvIsSanctuary ? 1 : (rvImg !== IMGS.bugKing ? 1 : 0), ai.x, ai.y - 8, 92, 92, rvFlip, a);
      }
    });
    deps.getState()!.statusBursts.forEach((sb: any) => {
      if (IMGS.statusVfx && IMGS.statusVfx.complete) {
        const frame = Math.min(3, Math.floor((1 - sb.life / sb.maxLife) * 4));
        drawSpriteCell(IMGS.statusVfx, frame, sb.row, sb.x, sb.y - 6, sb.size, sb.size, false, Math.min(1, sb.life / sb.maxLife * 1.4));
      }
    });

    // Z=5: Glowing 3-Hit Melee Crescent Purification Slashes
    deps.getState()!.slashes.forEach((sl: any) => {
      if (COMBAT) { COMBAT.renderMeleeSlash(ctx, sl, IMGS); return; }
      const tProg = 1 - sl.life / sl.maxLife;
      const alpha = Math.max(0, sl.life / sl.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.translate(sl.x, sl.y);
      ctx.beginPath();
      ctx.arc(0, 0, sl.reach * (0.76 + tProg * 0.24), sl.ang - sl.halfArc, sl.ang + sl.halfArc);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.empowered ? 16 * alpha : 10 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    });

    // Z=4.85: Chain Lightning Multi-Bounce Arcs (v8.55.0)
    const _clState: any = deps.getState();
    if (_clState) {
      drawLoadoutSkillsVfx(ctx, _clState, IMGS);
      if (Array.isArray(_clState.chainLightningArcs) && _clState.chainLightningArcs.length > 0) {
        drawChainLightningArcs(ctx, _clState.chainLightningArcs, _clState.time);
      }
    }

    // Z=4.9: Bespoke Elemental Boss & Terrain VFX (CUSTOM_26_Elemental_Boss_VFX_4x4.webp)
    if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      deps.getState()!.elemBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.elemVfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=4.9: Bespoke Animated Bug King Void VFX (CUSTOM_20_BugKing_Void_VFX_4x4.webp, zero shadowBlur!)
    if (IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      deps.getState()!.voidBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.voidVfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=4.9: Bespoke Animated Skill VFX Bursts (CUSTOM_06_Purification_VFX_Z7_4x4.webp, zero shadowBlur!)
    if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
      deps.getState()!.vfxBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.vfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=5..7: Bespoke S1 Golden Petal Comet + Optical Glow Projectiles
    deps.getState()!.projectiles.forEach((p: any) => {
      if (!inView(p.x, p.y, Math.max(90, (p.r || 12) * 3))) return;
      if ((p.heroStyle === "sage" || p.heroStyle === "sunpetal") && IMGS.companionProjectiles && IMGS.companionProjectiles.complete && IMGS.companionProjectiles.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const tP = deps.getState()!.time;
        const pTier = p.heroTier || (p.skillSlot === "s1" ? 2 : 1);
        const isHigh = pTier >= 3 || (p.skillSlot === "s1" && pTier >= 2);
        const qCol = isHigh ? 1 : 0;
        const qRow = p.heroStyle === "sage" ? 0 : 1;
        const baseSz = p.heroStyle === "sunpetal"
          ? (p.isBasic ? 54 : 68)
          : (p.isBasic ? 44 : 58);
        const drawSz = Math.round(baseSz * (pTier >= 3 ? 1.18 : (pTier >= 2 ? 1.08 : 1.0)));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = p.heroStyle === "sage" ? "#f472b6" : "#fb923c";
        ctx.beginPath();
        ctx.ellipse(-drawSz * 0.26, 0, drawSz * 0.42, drawSz * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.98;
        const pulse = 1 + Math.sin(tP * 22 + p.x * 0.05) * 0.04;
        ctx.scale(pulse, pulse);
        const _cpW = IMGS.companionProjectiles.naturalWidth / 2;
        const _cpH = IMGS.companionProjectiles.naturalHeight / 2;
        ctx.drawImage(IMGS.companionProjectiles, qCol * _cpW, qRow * _cpH, _cpW, _cpH, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
        ctx.restore();
        return;
      }
      // v8.35.0: Painted Signature Projectiles for all 7 Bug Kings (CUSTOM_23B & CUSTOM_23C)
      if (p.kingProjStyle) {
        const bkMap: Record<string, { atlas: "A" | "B"; col: number; row: number; wake: string; baseSz: number; spin?: boolean }> = {
          frost:         { atlas: "A", col: 0, row: 0, wake: "#38bdf8", baseSz: 56 },
          clockwork:     { atlas: "A", col: 1, row: 0, wake: "#10b981", baseSz: 54, spin: true },
          solar:         { atlas: "A", col: 0, row: 1, wake: "#f97316", baseSz: 58 },
          phantom:       { atlas: "A", col: 1, row: 1, wake: "#d946ef", baseSz: 52 },
          void:          { atlas: "A", col: 1, row: 1, wake: "#c084fc", baseSz: 50 },
          venom:         { atlas: "B", col: 0, row: 0, wake: "#84cc16", baseSz: 54 },
          storm:         { atlas: "B", col: 1, row: 0, wake: "#eab308", baseSz: 60 },
          void_s1:       { atlas: "B", col: 0, row: 1, wake: "#4ade80", baseSz: 56 },
          clockwork_ult: { atlas: "B", col: 1, row: 1, wake: "#34d399", baseSz: 68 },
        };
        const spec = bkMap[p.kingProjStyle];
        const bkAtlas = spec ? (spec.atlas === "A" ? IMGS.bugKingProjectilesA : IMGS.bugKingProjectilesB) : null;
        if (spec && bkAtlas && bkAtlas.complete && bkAtlas.naturalWidth > 0) {
          const ang = Math.atan2(p.vy, p.vx);
          const tP = deps.getState()!.time;
          const kTier = p.kingTier || 1;
          const drawSz = Math.round(spec.baseSz * (kTier >= 3 ? 1.22 : (kTier >= 2 ? 1.10 : 1.0)));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.30;
          ctx.fillStyle = spec.wake;
          ctx.beginPath();
          ctx.ellipse(-drawSz * 0.24, 0, drawSz * 0.44, drawSz * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.98;
          if (spec.spin) ctx.rotate(tP * 11.5);
          const pulse = 1 + Math.sin(tP * 24 + p.x * 0.05) * 0.045;
          ctx.scale(pulse, pulse);
          ctx.drawImage(bkAtlas, spec.col * 512, spec.row * 512, 512, 512, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
          ctx.restore();
          return;
        }
      }
      if (p.skillSlot === "s1") {
        const ang = Math.atan2(p.vy, p.vx);
        const tP = deps.getState()!.time;
        if (p.heroStyle === "sage") {
          // Sage Lin: Luminous Jade Lotus Orb with 4 Orbiting Petals + Turquoise Wake
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.fillStyle = "rgba(45, 212, 191, 0.28)";
          ctx.beginPath(); ctx.ellipse(-18, 0, p.r * 1.9, p.r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
          ctx.rotate(tP * 7.5);
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = "rgba(110, 231, 183, 0.88)";
            ctx.beginPath(); ctx.ellipse(p.r * 0.78, 0, p.r * 0.58, p.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = "#ecfdf5";
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          return;
        }
        if (p.heroStyle === "ironwood") {
          // Ironwood: Heavy Golden-Bamboo Shield Crescent Shockwave
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
          ctx.lineWidth = 14;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(-10, 0, p.r * 1.18, -1.05, 1.05); ctx.stroke();
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(-6, 0, p.r * 1.15, -1.0, 1.0); ctx.stroke();
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(-14, 0, p.r * 0.85, -0.85, 0.85); ctx.stroke();
          ctx.restore();
          return;
        }
        if (p.heroStyle === "sunpetal") {
          // Sunpetal: Razor-Sharp Dawnstar Solar-Rose Arrow + Golden Ribbon Trail
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = "rgba(251, 113, 133, 0.42)";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(-p.r * 3.1, 0); ctx.lineTo(p.r * 0.6, 0); ctx.stroke();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-p.r * 2.2, 0); ctx.lineTo(p.r * 0.9, 0); ctx.stroke();
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.moveTo(p.r * 1.5, 0); ctx.lineTo(p.r * 0.2, -p.r * 0.55); ctx.lineTo(p.r * 0.5, 0); ctx.lineTo(p.r * 0.2, p.r * 0.55);
          ctx.closePath(); ctx.fill();
          ctx.restore();
          return;
        }
        if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
          const frame = Math.floor(tP * 12) % 3;
          const tierBoost = p.heroTier === 3 ? 1.24 : (p.heroTier === 2 ? 1.12 : 1.0);
          const drawSz = Math.round(p.r * 3.6 * tierBoost);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          drawSpriteCell(IMGS.vfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.96);
          ctx.restore();
          renderTieredS1Overlay(ctx, p, tP);
          return;
        }
      }
      if (p.elemRow !== undefined && IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const drawSz = Math.round(p.r * 4.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.elemVfx, 1, p.elemRow, 0, 0, drawSz, drawSz, false, 0.96);
        ctx.restore();
        return;
      }
      if (p.fromRival && IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const frame = Math.floor(deps.getState()!.time * 12) % 3;
        const drawSz = Math.round(p.r * 4.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.voidVfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.95);
        ctx.restore();
        return;
      }
      if (p.towerShotType === "fireball") {
        const ang = Math.atan2(p.vy, p.vx);
        const flk = 0.88 + Math.sin(deps.getState()!.time * 28 + p.x) * 0.14;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        // Blazing ember tail
        const grad = ctx.createLinearGradient(8, 0, -34 * flk, 0);
        grad.addColorStop(0, p.team === "ally" ? "#fde047" : "#fda4af");
        grad.addColorStop(0.45, p.team === "ally" ? "#f97316" : "#f43f5e");
        grad.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-30 * flk, -11 * flk);
        ctx.lineTo(-22 * flk, 0);
        ctx.lineTo(-30 * flk, 11 * flk);
        ctx.closePath();
        ctx.fill();
        // Fiery core
        ctx.fillStyle = p.team === "ally" ? "#fb923c" : "#e11d48";
        ctx.beginPath(); ctx.arc(0, 0, 11 * flk, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fef9c3";
        ctx.beginPath(); ctx.arc(2, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      if (p.towerShotType === "electric") {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        const zig = Math.sin(deps.getState()!.time * 42 + p.y) > 0 ? 1 : -1;
        ctx.strokeStyle = p.team === "ally" ? "#38bdf8" : "#e879f9";
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-16, 7 * zig);
        ctx.lineTo(-6, -8 * zig);
        ctx.lineTo(4, 6 * zig);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath(); ctx.arc(10, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      ctx.save();
      const glowStamp = getProjGlowStamp(p.color || "#fde047");
      const gRad = p.r * 1.65;
      if (glowStamp) {
        ctx.drawImage(glowStamp, p.x - gRad, p.y - gRad, gRad * 2, gRad * 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, gRad, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = p.r * 0.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
      ctx.restore();
    });

    // Spy Wards & Neutral Boss rendered Z-sorted inside drawList above (v8.38.1 H11)

    if (!deps.getCalmMode()) {
      const motes = deps.getAmbientMotes();
      const wW = deps.getWorld().W;
      const tNow = deps.getState()!.time;
      ctx.save();
      ctx.globalAlpha = 0.45;
      const isSakuraMap = curMapForCitadel === "sakura_shrine_modular";
      const wHWorld = deps.getWorld().H;
      const voidEmberStamp = getSoftBloomStamp("rgba(192, 132, 252, 0.45)");
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const mx = (m.x + tNow * (isSakuraMap ? m.spd * 1.25 : m.spd)) % wW;
        const isEastVoid = mx >= wW * 0.58;
        const my = isEastVoid
          ? (((m.y - tNow * (16 + (i % 3) * 6)) % wHWorld) + wHWorld) % wHWorld
          : (m.y + Math.sin(tNow * 1.3 + m.phase) * (isSakuraMap ? 26 : 18));
        if (!inView(mx, my, 28)) continue;
        if (isSakuraMap && !isEastVoid) {
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(tNow * 1.1 + m.phase);
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = "#fbcfe8";
          ctx.beginPath();
          ctx.ellipse(0, 0, m.size * 1.7, m.size * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (isEastVoid) {
          const ep = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tNow * 2.5 + m.phase));
          if (voidEmberStamp) {
            const er = m.size * 4.2;
            ctx.globalAlpha = 0.42 * ep;
            ctx.drawImage(voidEmberStamp, mx - er, my - er, er * 2, er * 2);
          }
          ctx.globalAlpha = 0.72 * ep;
          ctx.fillStyle = "#e9d5ff";
          ctx.beginPath(); ctx.arc(mx, my, m.size * 0.95, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.globalAlpha = 0.48;
          ctx.fillStyle = "#fef08a";
          ctx.beginPath(); ctx.arc(mx, my, m.size, 0, Math.PI * 2); ctx.fill();
        }
      }


      // v8.27.0 Step 3: Map 4 (Sakura Shrine) Animated Warm Lantern Firefly Trails on the 3 Vermilion Bridges
      if (isSakuraMap) {
        const ffBloom = getSoftBloomStamp("rgba(255, 206, 108, 0.62)");
        const bridgeCenters = [
          [1920, 480, 240, 62],
          [1920, 1065, 390, 88],
          [1920, 1820, 240, 62],
        ];
        for (let bIdx = 0; bIdx < bridgeCenters.length; bIdx++) {
          const bx = bridgeCenters[bIdx][0];
          const by = bridgeCenters[bIdx][1];
          const spanX = bridgeCenters[bIdx][2];
          const spanY = bridgeCenters[bIdx][3];
          if (!inView(bx, by, spanX + 120)) continue;
          const count = bIdx === 1 ? 10 : 6;
          for (let f = 0; f < count; f++) {
            const seed = bIdx * 19.7 + f * 3.17;
            const driftT = tNow * (0.34 + (f % 3) * 0.08) + seed;
            const fx = bx + Math.sin(driftT * 0.85 + f * 1.1) * spanX;
            const fy = by + Math.cos(driftT * 1.25 + f * 0.7) * spanY - Math.sin(driftT * 2.1) * 14;
            const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(tNow * 3.1 + seed * 2.3));
            // 2 subtle warm trailing embers behind each firefly
            for (let tr = 1; tr <= 2; tr++) {
              const tBack = driftT - tr * 0.14;
              const tx = bx + Math.sin(tBack * 0.85 + f * 1.1) * spanX;
              const ty = by + Math.cos(tBack * 1.25 + f * 0.7) * spanY - Math.sin(tBack * 2.1) * 14;
              ctx.globalAlpha = pulse * (tr === 1 ? 0.34 : 0.18);
              ctx.fillStyle = "#fdba74";
              ctx.beginPath();
              ctx.arc(tx, ty, tr === 1 ? 2.1 : 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
            if (ffBloom) {
              const br = 13 + pulse * 6;
              ctx.globalAlpha = 0.46 * pulse;
              ctx.drawImage(ffBloom, fx - br, fy - br, br * 2, br * 2);
            }
            ctx.globalAlpha = 0.88 * pulse;
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(fx, fy, 2.4 + pulse * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // v7.9.0: Animated Waterfall Foam Sparkles & Warm Citadel/Atelier Fireflies (0-alloc, frustum-culled)
      if (citadelLayout) {
        const fX = citadelLayout.waterX;
        const fY = citadelLayout.waterY;
        const sz = deps.getWorld().SHOP_ZONE;
        const colX = citadelLayout.courtyardX;
        const colY = citadelLayout.courtyardY;

        // 1) Waterfall Fountain Basin Ripples & Cascading Foam Sparkles
        if (inView(fX, fY, 240)) {
          // Gentle expanding turquoise-white basin ripples
          for (let rIdx = 0; rIdx < 3; rIdx++) {
            const prog = (tNow * 0.42 + rIdx * 0.333) % 1;
            const rad = 18 + prog * 68;
            ctx.globalAlpha = (1 - prog) * 0.34;
            ctx.strokeStyle = "#e0f7ff";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(fX + 12, fY + 12, rad, rad * 0.62, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Cascading waterfall foam droplets + diamond surface glints
          for (let i = 0; i < 16; i++) {
            const cycle = (tNow * (0.72 + (i % 4) * 0.14) + i * 0.19) % 1;
            const laneOff = ((i % 5) - 2) * 14 + Math.sin(tNow * 2.2 + i) * 4;
            const fx = fX - 38 + cycle * 64 + laneOff * 0.55;
            const fy = fY - 68 + cycle * 116 + Math.sin(cycle * Math.PI) * 8;
            const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(tNow * 3.6 + i * 1.7));
            const alpha = Math.sin(cycle * Math.PI) * twinkle * 0.78;
            if (alpha < 0.05) continue;
            const rad = 1.6 + (i % 3) * 0.95;
            // Soft cyan mist halo
            ctx.globalAlpha = alpha * 0.38;
            ctx.fillStyle = "#7dd3fc";
            ctx.beginPath(); ctx.arc(fx, fy, rad * 2.6, 0, Math.PI * 2); ctx.fill();
            // Crisp white foam sparkle core
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "#f0fdff";
            ctx.beginPath(); ctx.arc(fx, fy, rad, 0, Math.PI * 2); ctx.fill();
          }
        }

        // 2) Warm Floating Fireflies around the Botanical Apothecary Pergola & Grand Colonnade Courtyard
        const clusters: Array<[number, number, number, number]> = [
          [sz.x, sz.y - 24, 175, 130],     // Botanical Apothecary Pergola & herb wheelbarrow
          [colX + 40, colY - 10, 195, 115], // Grand Curved Marble Colonnade
          [sz.x - 165, sz.y + 110, 140, 95] // Courtyard flagstone terrace walkway
        ];
        for (let c = 0; c < clusters.length; c++) {
          const [cx, cy, rx, ry] = clusters[c];
          if (!inView(cx, cy, rx + 40)) continue;
          const count = c === 0 ? 11 : 7;
          for (let i = 0; i < count; i++) {
            const seed = c * 17 + i * 2.37;
            const sx = cx + Math.sin(tNow * (0.42 + (i % 3) * 0.11) + seed) * rx * (0.45 + (i % 4) * 0.16);
            const sy = cy + Math.cos(tNow * (0.34 + (i % 4) * 0.09) + seed * 1.3) * ry * (0.42 + ((i + 1) % 3) * 0.22);
            const pulse = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(tNow * (2.1 + (i % 3) * 0.55) + seed * 2.1));
            const coreR = 1.7 + (i % 3) * 0.55;
            const isMire = curMapForCitadel === "luminous_mire_modular";
            const isCyanOrJade = (i % 4) === 0 || (isMire && (i % 2) === 0);
            // Warm outer glow halo (no shadowBlur, no gradient alloc)
            ctx.globalAlpha = pulse * 0.26;
            ctx.fillStyle = isMire ? (isCyanOrJade ? "#2dd4bf" : "#fbbf24") : (isCyanOrJade ? "#6ee7b7" : "#fbbf24");
            ctx.beginPath(); ctx.arc(sx, sy, coreR * 3.6, 0, Math.PI * 2); ctx.fill();
            // Bright firefly core
            ctx.globalAlpha = pulse * 0.88;
            ctx.fillStyle = isCyanOrJade ? "#ecfeff" : "#fef9c3";
            ctx.beginPath(); ctx.arc(sx, sy, coreR, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      if (curMapForCitadel === "luminous_mire_modular") {
        // v8.22.0: Luminous Mire Feathered Bioluminescent Will-o'-Wisps & Optical Swamp Mist (4200x2360 synced, 0-alloc)
        const wispAnchors: Array<[number, number, number, number]> = [
          [725, 380, 190, 130],
          [725, 1980, 190, 130],
          [1380, 950, 240, 165],
          [1380, 1410, 240, 165],
          [2100, 1180, 310, 230],
          [2820, 950, 240, 165],
          [2820, 1410, 240, 165],
          [3475, 380, 190, 130],
          [3475, 1980, 190, 130],
        ];
        const mistStamp = getSoftBloomStamp("rgba(94, 234, 212, 0.22)");
        const goldStamp = getSoftBloomStamp("rgba(252, 211, 77, 0.55)");
        const tealStamp = getSoftBloomStamp("rgba(45, 212, 191, 0.55)");
        for (let c = 0; c < wispAnchors.length; c++) {
          const [cx, cy, rx, ry] = wispAnchors[c];
          if (!inView(cx, cy, rx + 60)) continue;
          if (mistStamp) {
            ctx.globalAlpha = 0.24 + 0.10 * Math.sin(tNow * 0.55 + c * 1.4);
            const mx = cx + Math.sin(tNow * 0.25 + c) * 26;
            const my = cy + Math.cos(tNow * 0.2 + c) * 14;
            ctx.drawImage(mistStamp, mx - rx * 0.85, my - ry * 0.52, rx * 1.7, ry * 1.04);
          }
          for (let i = 0; i < 6; i++) {
            const seed = c * 19 + i * 2.71;
            const wx = cx + Math.sin(tNow * (0.36 + (i % 3) * 0.09) + seed) * rx * 0.78;
            const wy = cy + Math.cos(tNow * (0.29 + (i % 4) * 0.08) + seed * 1.2) * ry * 0.74;
            const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(tNow * (1.8 + (i % 3) * 0.5) + seed * 1.9));
            const coreR = 2.0 + (i % 3) * 0.65;
            const isGold = (i % 3) === 0;
            const bStamp = isGold ? goldStamp : tealStamp;
            if (bStamp) {
              const br = coreR * 6.5;
              ctx.globalAlpha = pulse * 0.62;
              ctx.drawImage(bStamp, wx - br, wy - br, br * 2, br * 2);
            }
            ctx.globalAlpha = pulse * 0.92;
            ctx.fillStyle = isGold ? "#fef9c3" : "#ccfbf1";
            ctx.beginPath(); ctx.arc(wx, wy, coreR, 0, Math.PI * 2); ctx.fill();
          }
        }
        // v8.26.0: Warm brass lantern glow blooms on all 10 Luminous Mire boardwalk lantern posts
        const mireLanterns: Array<[number, number]> = [
          [975, 650], [1725, 525], [2475, 525], [3225, 650],
          [975, 1630], [1725, 1745], [2475, 1745], [3225, 1630],
          [785, 840], [785, 1440],
        ];
        const lanternBloom = getSoftBloomStamp("rgba(253, 224, 71, 0.36)");
        if (lanternBloom) {
          for (let li = 0; li < mireLanterns.length; li++) {
            const [lx, ly] = mireLanterns[li];
            if (!inView(lx, ly, 120)) continue;
            const lp = 0.84 + 0.16 * Math.sin(tNow * 2.6 + li * 1.1);
            const lr = 78 * lp;
            ctx.globalAlpha = 0.72 * lp;
            ctx.drawImage(lanternBloom, lx - lr, ly - lr, lr * 2, lr * 2);
          }
        }
      }
      ctx.restore();
    }

    const parts = deps.getState()!.particles;
    if (parts.length > 0) {
      ctx.save();
      let lastCol = "";
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!inView(p.x, p.y, p.r + 12)) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        if (p.color !== lastCol) { ctx.fillStyle = p.color; lastCol = p.color; }
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, Number.isFinite(p.r) ? p.r : 0.5), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    const bflies = deps.getState()!.butterflies;
    for (let i = 0; i < bflies.length; i++) {
      const b = bflies[i];
      drawSpriteCell(IMGS.swarm, 3, 3, b.x, b.y, 32, 32, Math.sin(b.phase) < 0, Math.min(1, b.life));
    }
    const pops = deps.getState()!.popups;
    if (pops.length > 0) {
      ctx.save();
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i < pops.length; i++) {
        const pop = pops[i];
        if (!inView(pop.x, pop.y, 80)) continue;
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }
    if (COMBAT) {
      if (COMBAT.renderClashBeam) COMBAT.renderClashBeam(ctx, deps.getState()!, deps.getCalmMode());
      if (COMBAT.renderComicCallouts) COMBAT.renderComicCallouts(ctx, deps.getState()!.comicCallouts);
    }

    // v8.37.0 Warcraft III Mouse Controls World Indicators (Move Ping, Red Hover Ring, Target-Lock Reticle, Armed Skill Trajectory)
    const mcVis = deps.getState()!.mouseCtrl;
    if (mcVis) {
      const tNowM = deps.getState()!.time;
      // 1. Ground Move / Attack Ping Chevrons
      if (mcVis.ping && mcVis.ping.life > 0 && inView(mcVis.ping.x, mcVis.ping.y, 80)) {
        const pg = mcVis.ping;
        const prog = 1 - Math.max(0, pg.life) / Math.max(0.01, pg.maxLife);
        const alpha = Math.max(0, (1 - prog) * 0.92);
        const col = pg.kind === "attack" ? "#ef4444" : "#34d399";
        const rimCol = pg.kind === "attack" ? "#fca5a5" : "#fef08a";
        ctx.save();
        ctx.translate(pg.x, pg.y);
        ctx.globalAlpha = alpha;
        const ringR = pg.kind === "attack" ? (14 + prog * 28) : (26 * (1 - prog * 0.55));
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, ringR, ringR * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
        const chevDist = 28 * (1 - prog * 0.65);
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        for (let ci = 0; ci < 4; ci++) {
          const ang = ci * (Math.PI / 2) + Math.PI / 4;
          const cx0 = Math.cos(ang) * (chevDist + 9);
          const cy0 = Math.sin(ang) * (chevDist + 9) * 0.62;
          const cx1 = Math.cos(ang) * chevDist;
          const cy1 = Math.sin(ang) * chevDist * 0.62;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0);
          ctx.lineTo(cx1, cy1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Subtle Red Hover Ring under hovered enemy
      if (mcVis.hovered && isMouseTargetAlive(mcVis.hovered)) {
        const hv = mcVis.hovered.ref;
        if (inView(hv.x, hv.y, 90)) {
          const hr = Math.max(24, (hv.r || 18) + 8);
          ctx.save();
          ctx.translate(hv.x, hv.y + 10);
          ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, hr, hr * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Pulsing WC3 Red Target-Lock Reticle around active chase-locked enemy
      if (mcVis.order && mcVis.order.type === "chase" && isMouseTargetAlive(mcVis.order.target)) {
        const lk = mcVis.order.target.ref;
        if (inView(lk.x, lk.y, 110)) {
          const pulse = 1 + 0.08 * Math.sin(tNowM * 9.5);
          const lr = Math.max(28, (lk.r || 20) + 12) * pulse;
          ctx.save();
          ctx.translate(lk.x, lk.y + 10);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.ellipse(0, 0, lr, lr * 0.54, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2.4;
          for (let ti = 0; ti < 4; ti++) {
            const ang = tNowM * 2.2 + ti * (Math.PI / 2);
            const x0 = Math.cos(ang) * (lr - 4);
            const y0 = Math.sin(ang) * (lr - 4) * 0.54;
            const x1 = Math.cos(ang) * (lr + 8);
            const y1 = Math.sin(ang) * (lr + 8) * 0.54;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 4. Armed Skill True-Hitbox Preview (Keyboard press-aim-press while moving OR Mouse left-click aim)
      if (mcVis.armedSkill && (mcVis.hasCursor || mcVis.aimSource === "keyboard") && deps.getState()!.kai.respawnTimer <= 0) {
        const kk = deps.getState()!.kai;
        const isKbAim = mcVis.aimSource === "keyboard" || !mcVis.hasCursor;
        const rawDx = isKbAim ? (Number.isFinite(mcVis.kbAimX) ? mcVis.kbAimX! : (kk.facing >= 0 ? 1 : -1)) : (mcVis.worldX - kk.x);
        const rawDy = isKbAim ? (Number.isFinite(mcVis.kbAimY) ? mcVis.kbAimY! : 0) : (mcVis.worldY - kk.y);
        const d = Math.hypot(rawDx, rawDy) || 1;
        const ux = rawDx / d;
        const uy = rawDy / d;
        const ang = Math.atan2(uy, ux);
        const dx = isKbAim ? ux * 235 : rawDx;
        const dy = isKbAim ? uy * 235 : rawDy;
        ctx.save();
        if (mcVis.armedSkill === "flicker") {
          const blinkDist = isKbAim ? 235 : Math.min(235, Math.hypot(dx, dy));
          const lx = kk.x + ux * blinkDist;
          const ly = kk.y + uy * blinkDist;
          ctx.strokeStyle = "rgba(110, 231, 183, 0.92)";
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(kk.x, kk.y);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 42, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(110, 231, 183, 0.18)";
          ctx.fill();
          ctx.stroke();
        } else if (mcVis.armedSkill === "spy_ward") {
          const placeDist = Math.min(360, Math.hypot(dx, dy));
          const lx = kk.x + ux * placeDist;
          const ly = kk.y + uy * placeDist;
          ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(kk.x, kk.y, 360, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 165, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(52, 211, 153, 0.12)";
          ctx.fill();
          ctx.strokeStyle = "rgba(253, 224, 71, 0.9)";
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (mcVis.armedSkill === "s2") {
          const lx = kk.x + ux * 166;
          const ly = kk.y + uy * 166;
          ctx.strokeStyle = "rgba(251, 113, 133, 0.9)";
          ctx.lineWidth = 3.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(kk.x, kk.y);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 115, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(251, 113, 133, 0.16)";
          ctx.fill();
          ctx.stroke();
        } else {
          const w = 19 + ((kk.skillRanks?.s1 || 1) - 1) * 3.5;
          ctx.translate(kk.x, kk.y);
          ctx.rotate(ang);
          const aimGrad = ctx.createLinearGradient(0, 0, 540, 0);
          aimGrad.addColorStop(0, "rgba(253, 224, 71, 0.28)");
          aimGrad.addColorStop(0.75, "rgba(251, 146, 60, 0.16)");
          aimGrad.addColorStop(1, "rgba(251, 146, 60, 0.03)");
          ctx.beginPath();
          ctx.moveTo(0, -w);
          ctx.lineTo(522, -w);
          ctx.lineTo(544, 0);
          ctx.lineTo(522, w);
          ctx.lineTo(0, w);
          ctx.closePath();
          ctx.fillStyle = aimGrad;
          ctx.fill();
          ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.restore();
    if (!(typeof location !== "undefined" && location.search.includes("overview=1"))) {
      renderFogOfWarOverlay(ctx, vw, vh, camX, camY, curZ, deps.getState()!, deps.getWorld());
    }
    if (!deps.getCalmMode() && !(typeof location !== "undefined" && location.search.includes("overview=1"))) {
      const vig = getViewportVignette(vw, vh, curMapForCitadel);
      if (vig) ctx.drawImage(vig, 0, 0);
    }
    if (COMBAT && COMBAT.renderComicEdgeSpeedlines) {
      COMBAT.renderComicEdgeSpeedlines(ctx, vw, vh, deps.getState()!.comicEdgeFx, deps.getCalmMode());
    }
    if (TERRAIN && deps.getState()!.terrain?.debug && typeof TERRAIN.renderTerrainDebugLegend === "function") {
      TERRAIN.renderTerrainDebugLegend(ctx, vw, vh);
    }
    miniAcc += 1;
    if (miniAcc >= 5) { miniAcc = 0; renderMinimap(activeCamBounds); }
    if (pixiGpuFrameActive && pixiBridge) pixiBridge.endFrame();
    pixiGpuFrameActive = false;
  }


  return {
    drawSpriteCell,
    drawSmoothSpriteCell,
    render,
  };
}
