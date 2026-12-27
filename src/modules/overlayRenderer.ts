import type { AllyPartner, GameState, LangCode, MinionUnit, TowerUnit, WorldDef } from "./engineTypes";
import type { CameraBounds } from "../types/game";
import { clamp } from "./hudHelpers";
import {
  emitGpuGlow,
  getBridge,
  syncPixiBackdropTiles,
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
  renderMinimap: () => void;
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

  function drawShadow(x: number, y: number, rx: number, ry: number) {
    const ctx = deps.getCtx(); if (!ctx) return;
    ctx.save();
    ctx.fillStyle = "rgba(8, 18, 12, 0.36)";
    ctx.beginPath();
    ctx.ellipse(x, y + 14, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpriteCell(img: HTMLImageElement | undefined, col: number, row: number, dx: number, dy: number, dw: number, dh: number, flipX = false, alpha = 1, insetPx = 0) {
    const ctx = deps.getCtx(); if (!ctx) return false;
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    if (pixiGpuFrameActive && tryDrawGpuSprite(img, col, row, dx, dy, dw, dh, flipX, alpha, activeCamBounds)) {
      return true;
    }
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, dy);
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
    if (pixiGpuFrameActive && tryDrawGpuSprite(img, colA, row, dx, dy, dw, dh, flipX, alpha, activeCamBounds)) {
      return true;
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
    const vw = canvas.clientWidth, vh = canvas.clientHeight;

    const sx = deps.getState()!.camera.shake > 0 ? (Math.random() - 0.5) * deps.getState()!.camera.shake : 0;
    const sy = deps.getState()!.camera.shake > 0 ? (Math.random() - 0.5) * deps.getState()!.camera.shake : 0;
    const curZ = deps.getBaseZoom() * (deps.getCalmMode() ? 1.0 : (deps.getState()!.camera.zoom || 1.0));
    const effW = vw / Math.max(0.5, curZ);
    const effH = vh / Math.max(0.5, curZ);
    const camX = clamp(deps.getState()!.camera.x + sx, 0, Math.max(0, deps.getWorld().W - effW));
    const camY = clamp(deps.getState()!.camera.y + sy, 0, Math.max(0, deps.getWorld().H - effH));
    activeCamBounds = { x: camX, y: camY, w: effW, h: effH };
    const pixiBridge = getBridge();
    pixiGpuFrameActive = Boolean(pixiBridge && pixiBridge.isActive());
    let pixiBackdropReady = false;
    if (pixiGpuFrameActive && pixiBridge) {
      ctx.clearRect(0, 0, vw, vh);
      pixiBridge.beginFrame(activeCamBounds, curZ);
      pixiBackdropReady = syncPixiBackdropTiles(deps.getSelectedMapId(), deps.getWorld(), ASSETS, activeCamBounds);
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
    if (effW > deps.getWorld().W || effH > deps.getWorld().H) {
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
      ctx.save();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.36)";
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 8; i++) {
        const wy = ((deps.getState()!.time * 32 + i * 210) % deps.getWorld().H);
        const wx = 1860 + Math.sin(deps.getState()!.time * 1.4 + i) * 44;
        ctx.beginPath(); ctx.moveTo(wx - 28, wy); ctx.lineTo(wx + 28, wy); ctx.stroke();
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
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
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
        ctx.fillStyle = "rgba(251, 146, 60, 0.16)";
        ctx.fillRect(0, -w, 540, w * 2);
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
        ctx.strokeRect(0, -w, 540, w * 2);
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
    if (IMGS.valleyProps && IMGS.valleyProps.complete && IMGS.valleyProps.naturalWidth > 0) {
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
      if (kaiInside) {
        ctx.strokeStyle = "rgba(110, 231, 183, 0.85)"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });

    // Z=2.5: Base Botanical Atelier Interaction Floor Ring
    const atBaseNow = isKaiAtBaseShop();
    ctx.save();
    const sz = deps.getWorld().SHOP_ZONE;
    const pulse = 1 + Math.sin(deps.getState()!.time * 3.2) * 0.03;
    ctx.beginPath(); ctx.arc(sz.x, sz.y + 42, (sz.r - 22) * pulse, 0, Math.PI * 2);
    ctx.fillStyle = atBaseNow ? "rgba(253, 224, 71, 0.14)" : "rgba(52, 211, 153, 0.08)";
    ctx.fill();
    ctx.strokeStyle = atBaseNow ? "rgba(251, 191, 36, 0.85)" : "rgba(110, 231, 183, 0.45)";
    ctx.lineWidth = atBaseNow ? 3.5 : 2;
    ctx.setLineDash([10, 8]); ctx.stroke();
    ctx.restore();

    // Z=3 & Z=4: Contact Shadows + Y-Sorted Architectural Props & Entities
    const drawList = [];
    drawList.push({ y: sz.y + 52, fn: () => {
      drawShadow(sz.x, sz.y + 52, 96, 36);
      if (IMGS.shopPavilion && IMGS.shopPavilion.complete && IMGS.shopPavilion.naturalWidth > 0) {
        ctx.drawImage(IMGS.shopPavilion, sz.x - 105, sz.y - 142, 210, 245);
      }
      if (!atBaseNow) {
        ctx.save();
        ctx.font = "800 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        const tag = t("shopWorldTag");
        const tw = ctx.measureText(tag).width + 20;
        const tagY = Math.max(deps.getState()!.camera.y + 84, sz.y - 144);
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
      drawSpriteCell(IMGS.structures, 0, 1, hObj.x, hObj.y - 18, 162, 162);
      if (heartLocked) {
        ctx.save();
        ctx.beginPath(); ctx.arc(hObj.x, hObj.y - 14, 86, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.65)"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke();
        ctx.restore();
      }
      drawHpBar(hObj.x, hObj.y - 102, 114, 10, hObj.hp / hObj.maxHp, heartLocked ? "#34d399" : "#10b981");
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
      drawSpriteCell(IMGS.structures, 0, 2, rObj.x, rObj.y - 14, 168, 168);
      if (riftLocked) {
        ctx.save();
        ctx.beginPath(); ctx.arc(rObj.x, rObj.y - 14, 86, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)"; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]); ctx.stroke();
        ctx.restore();
      }
      drawHpBar(rObj.x, rObj.y - 118, 118, 10, rObj.hp / rObj.maxHp, riftLocked ? "#38bdf8" : "#a855f7");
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
        drawShadow(tw.x, tw.y + 18, 48, 20);
        const tImg = tw.team === "ally" ? IMGS.allyTower : IMGS.enemyTower;
        if (tImg && tImg.complete && tImg.naturalWidth > 0) {
          ctx.drawImage(tImg, tw.x - 58, tw.y - 152, 116, 182);
        } else {
          drawSpriteCell(IMGS.structures, tw.team === "ally" ? 0 : 2, 0, tw.x, tw.y - 24, 110, 110);
        }
        if (shielded) {
          ctx.save();
          ctx.beginPath(); ctx.arc(tw.x, tw.y - 54, 58, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.restore();
        }
        drawHpBar(tw.x, tw.y - 160, 88, 9, tw.hp / tw.maxHp, tw.team === "ally" ? "#34d399" : "#f43f5e");
      }});
    });
    deps.getState()!.allies.forEach((a: MinionUnit) => {
      drawList.push({ y: a.y, fn: () => {
        drawShadow(a.x, a.y + 4, 16, 8);
        ctx.save();
        ctx.strokeStyle = a.golden ? "rgba(253, 224, 71, 0.85)" : "rgba(52, 211, 153, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(a.x, a.y + 6, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        if (a.summonKind === "lotus_spirit" && IMGS.extraSummons && IMGS.extraSummons.complete && IMGS.extraSummons.naturalWidth > 0) {
          const sf = Math.floor(deps.getState()!.time * 5 + (a.animT || 0)) % 4;
          drawSpriteCell(IMGS.extraSummons, sf, 0, a.x, a.y - 6 + Math.sin(deps.getState()!.time * 4 + (a.animT || 0)) * 3.5, 56, 56);
        } else {
          drawSpriteCell(IMGS.swarm, 3, 3, a.x, a.y, a.golden ? 52 : 44, a.golden ? 52 : 44);
        }
        drawHpBar(a.x, a.y - 28, 34, 5, a.hp / a.maxHp, a.golden ? "#fde047" : "#34d399");
      }});
    });
    deps.getState()!.enemies.forEach((e: MinionUnit) => {
      drawList.push({ y: e.y, fn: () => {
        const frame = Math.floor(e.animT * 6) % 4;
        if (e.isColossus) {
          drawShadow(e.x, e.y + 16, 42, 18);
          ctx.save();
          ctx.beginPath(); ctx.arc(e.x, e.y + 6, e.r + 10, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(168, 85, 247, 0.65)"; ctx.lineWidth = 3.5; ctx.stroke();
          ctx.restore();
          drawSpriteCell(IMGS.bugKing, frame, 2, e.x, e.y - 8, 102, 102, false, e.flashTimer > 0 ? 0.65 : 1);
          drawHpBar(e.x, e.y - 64, 82, 8, e.hp / e.maxHp, "#a855f7");
        } else {
          drawShadow(e.x, e.y + 6, 17, 8);
          ctx.save();
          ctx.strokeStyle = "rgba(244, 63, 94, 0.55)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y + 8, 18, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          if ((e.kind === "void_lancer" || e.kind === "shadow_wisp") && IMGS.extraSummons && IMGS.extraSummons.complete && IMGS.extraSummons.naturalWidth > 0) {
            const sRow = e.kind === "void_lancer" ? 2 : 3;
            const hoverY = e.kind === "shadow_wisp" ? (Math.sin(deps.getState()!.time * 4.5 + (e.animT || 0)) * 4 - 4) : 0;
            drawSpriteCell(IMGS.extraSummons, frame, sRow, e.x, e.y + hoverY, 58, 58, true, e.flashTimer > 0 ? 0.6 : 1);
          } else {
            drawSpriteCell(IMGS.swarm, frame, e.row, e.x, e.y, 52, 52, false, e.flashTimer > 0 ? 0.6 : 1);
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
    if (deps.getState()!.rival.respawnTimer <= 0) {
      drawList.push({ y: deps.getState()!.rival.y, fn: () => {
        if (deps.getState()!.rival.stunTimer > 0) drawStunStars(deps.getState()!.rival.x, deps.getState()!.rival.y);
        const rv = deps.getState()!.rival;
        const stepDist = Math.hypot(rv.x - (rv.prevX || rv.x), rv.y - (rv.prevY || rv.y));
        rv.prevX = rv.x; rv.prevY = rv.y;
        rv.smoothMove = (rv.smoothMove || 0) * 0.82 + (stepDist > 0.25 ? 1 : 0) * 0.18;
        const rvMoving = rv.smoothMove > 0.25;
        /* CUSTOM_04_Chibi_Bug_King_6Limb_4x4.webp: Row 0=Idle/Walk, Row 1=Claw Slash, Row 2=Cast/Ult/Recall */
        let rvRow = 0;
        let rvPhase = rv.animT * (rvMoving ? 8.5 : 5.2);
        let rvStaticCol = null;
        if (rv.recallTimer > 0) { rvRow = 2; rvStaticCol = 3; }
        else if (rv.ultAnimT > 0) { rvRow = 2; rvStaticCol = rv.ultAnimT > 0.28 ? 1 : 2; }
        else if (rv.castAnimT > 0) { rvRow = 2; rvStaticCol = 0; }
        else if (rv.attackAnimT > 0) { rvRow = 1; rvStaticCol = Math.min(3, Math.floor((1 - rv.attackAnimT / 0.26) * 4)); }
        drawShadow(rv.x, rv.y + 14, 34, 14);
        ctx.save();
        ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 34, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(236, 72, 153, 0.8)"; ctx.lineWidth = 3; ctx.stroke();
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
        const rHover = Math.sin(rv.animT * 4.2) * 3.8 - (rv.ultAnimT > 0 ? Math.sin((rv.ultAnimT / 0.55) * Math.PI) * 34 : 0) - (rv.recallTimer > 0 ? 10 : 0);
        const rLunge = rv.attackAnimT > 0 ? Math.sin((rv.attackAnimT / 0.26) * Math.PI) * 18 * rv.facing : 0;
        const targetRTilt = rv.attackAnimT > 0 ? rv.facing * 0.20 : (rv.castAnimT > 0 ? -rv.facing * 0.13 : (rvMoving ? rv.facing * 0.06 : Math.sin(rv.animT * 2.8) * 0.03));
        rv.smoothTilt = (rv.smoothTilt || 0) * 0.8 + targetRTilt * 0.2;
        const rSx = 1 + (rv.castAnimT > 0 ? 0.09 : Math.sin(rv.animT * 4.2) * 0.024);
        const rSy = 1 - (rv.castAnimT > 0 ? 0.05 : Math.sin(rv.animT * 4.2) * 0.024);
        ctx.translate(rv.x + rLunge, rv.y - 8 + rHover);
        ctx.rotate(rv.smoothTilt);
        ctx.scale(rSx, rSy);
        const rvAlpha = rv.flashTimer > 0 ? 0.65 : 1;
        if (rvStaticCol !== null) drawSpriteCell(IMGS.bugKing, rvStaticCol, rvRow, 0, 0, 98, 98, rv.facing > 0, rvAlpha);
        else drawSmoothSpriteCell(IMGS.bugKing, rvPhase, rvRow, 0, 0, 98, 98, rv.facing > 0, rvAlpha, 4, 0);
        ctx.restore();
        renderUnitStatuses(rv, rv.x, rv.y - 6, 84);
        if (COMBAT && rv.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv.x, rv.y, deps.getState()!.time, rv.lotusMarkTimer);
        drawHpBar(rv.x, rv.y - 65, 82, 7, rv.hp / rv.maxHp, "#ec4899");
        drawHpBar(rv.x, rv.y - 57, 82, 4, rv.mp / Math.max(1, rv.maxMp), "#38bdf8");
        drawHpBar(rv.x, rv.y - 52, 82, 2.5, rv.xp / Math.max(1, rv.nextXp), "#c084fc");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fbcfe8";
        const rRelicTag = rv.relics.length ? ` · ◆${rv.relics.length}` : "";
        const labelY = Math.max(deps.getState()!.camera.y + 114, rv.y - 71);
        const aiTag = deps.getLang() === "zh" ? "敵方" : "AI";
        ctx.fillText(rv.recallTimer > 0 ? t("rivalRecalling") : `Lv.${rv.level} ${aiTag}${rRelicTag}`, rv.x, labelY);
      }});
    }

    (deps.getState()!.parallelRivals || [deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rv2) => {
      if (!rv2 || rv2.respawnTimer > 0) return;
      drawList.push({ y: rv2.y, fn: () => {
        if (rv2.stunTimer > 0) drawStunStars(rv2.x, rv2.y);
        const rv2Img = IMGS[rv2.imgKey];
        const rv2Moving = Math.hypot(rv2.vx || 0, rv2.vy || 0) > 12;
        let rv2Row = 0, rv2Phase = (rv2.animT * 6.5) % 4, rv2StaticCol = null;
        if (rv2.ultAnimT > 0) { rv2Row = 3; rv2StaticCol = 0; }
        else if (rv2.castAnimT > 0) { rv2Row = 2; rv2Phase = Math.min(3.99, (1 - rv2.castAnimT / 0.36) * 4); }
        else if (rv2.attackAnimT > 0) { rv2Row = 1; rv2Phase = Math.min(3.99, (1 - rv2.attackAnimT / 0.26) * 4); }
        else if (rv2.hitAnimT > 0) { rv2Row = 3; rv2StaticCol = 2; }
        else if (!rv2Moving) { rv2Row = 0; rv2StaticCol = 0; }
        drawShadow(rv2.x, rv2.y + 18, 34, 15);
        ctx.save();
        ctx.strokeStyle = rv2.aura;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(rv2.x, rv2.y + 10, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        const hover = Math.sin(rv2.animT * 4.5 + 1.2) * 3.5 - (rv2.ultAnimT > 0 ? Math.sin((rv2.ultAnimT / 0.58) * Math.PI) * 30 : 0);
        const lunge = rv2.attackAnimT > 0 ? Math.sin((rv2.attackAnimT / 0.26) * Math.PI) * 16 * rv2.facing : 0;
        const tTilt = rv2.attackAnimT > 0 ? rv2.facing * 0.18 : (rv2Moving ? rv2.facing * 0.06 : 0);
        rv2.smoothTilt = (rv2.smoothTilt || 0) * 0.8 + tTilt * 0.2;
        ctx.translate(rv2.x + lunge, rv2.y - 8 + hover);
        ctx.rotate(rv2.smoothTilt);
        const a2 = rv2.flashTimer > 0 ? 0.65 : 1;
        const flipRv2 = rv2.nativeFacing === -1 ? (rv2.facing > 0) : (rv2.facing < 0);
        if (rv2Img && rv2Img.complete) {
          if (rv2StaticCol !== null) drawSpriteCell(rv2Img, rv2StaticCol, rv2Row, 0, 0, 96, 96, flipRv2, a2);
          else drawSmoothSpriteCell(rv2Img, rv2Phase, rv2Row, 0, 0, 96, 96, flipRv2, a2, 4, 0);
        }
        ctx.restore();
        renderUnitStatuses(rv2, rv2.x, rv2.y - 6, 82);
        if (COMBAT && rv2.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv2.x, rv2.y, deps.getState()!.time, rv2.lotusMarkTimer);
        drawHpBar(rv2.x, rv2.y - 64, 80, 7, rv2.hp / Math.max(1, rv2.maxHp), rv2.color);
        drawHpBar(rv2.x, rv2.y - 56, 80, 3.5, rv2.mp / Math.max(1, rv2.maxMp), "#38bdf8");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = rv2.color;
        const pk = PARALLEL_KINGS[rv2.variantKey];
        const labelY2 = Math.max(deps.getState()!.camera.y + 114, rv2.y - 70);
        ctx.fillText(`Lv.${rv2.level} ${pk.short[deps.getLang()]}`, rv2.x, labelY2);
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
        let phase = k.animT * (moving ? (7.5 + moveRatio * 2.5) : 5.2);
        let staticCol = null;
        if (k.recallTimer > 0) { row = 3; staticCol = 3; }
        else if (k.ultTimer > 0) { row = 3; staticCol = 2; }
        else if (k.castAnimT > 0) { row = 3; staticCol = k.castAnimT > 0.16 ? 0 : 1; }
        else if (k.attackAnimT > 0) { row = 2; staticCol = Math.min(3, Math.floor((1 - k.attackAnimT / 0.28) * 4)); }
        drawShadow(k.x, k.y + 12, 26, 11);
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
          const g = ctx.createRadialGradient(k.x, k.y, 8, k.x, k.y, 64);
          g.addColorStop(0, "rgba(253, 224, 71, 0.55)");
          g.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(k.x, k.y, 64, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          if (COMBAT) COMBAT.renderOverdriveHalo(ctx, k, deps.getState()!.time);
        }
        ctx.save();
        const kBob = moving ? Math.sin(k.animT * 14) * -2.6 * moveRatio : Math.sin(k.animT * 3.4) * 1.8;
        const kLev = (k.ultTimer > 0 || k.recallTimer > 0) ? -9 + Math.sin(k.animT * 5) * 2.5 : 0;
        const kLungeX = k.attackAnimT > 0 ? Math.cos(k.swingAng) * Math.sin((k.attackAnimT / 0.24) * Math.PI) * 14 : 0;
        const kLungeY = k.attackAnimT > 0 ? Math.sin(k.swingAng) * Math.sin((k.attackAnimT / 0.24) * Math.PI) * 14 : 0;
        const targetKRot = moving ? (k.facing * 0.08 * moveRatio) : 0;
        k.smoothRot = (k.smoothRot || 0) * 0.78 + targetKRot * 0.22;
        let kRot = k.smoothRot;
        if (k.spinAnimT > 0) kRot = (1 - k.spinAnimT / 0.30) * Math.PI * 2 * k.facing;
        else if (k.attackAnimT > 0) kRot = k.facing * (0.28 - (k.attackAnimT / 0.24) * 0.52);
        const kSquashX = k.hitAnimT > 0 ? 1.12 : (1 + (moving ? Math.sin(k.animT * 14) * 0.025 * moveRatio : Math.sin(k.animT * 3.4) * 0.02));
        const kSquashY = k.hitAnimT > 0 ? 0.89 : (1 - (moving ? Math.sin(k.animT * 14) * 0.025 * moveRatio : Math.sin(k.animT * 3.4) * 0.02));
        ctx.translate(k.x + kLungeX, k.y - 6 + kBob + kLev + kLungeY);
        ctx.rotate(kRot);
        ctx.scale(kSquashX, kSquashY);
        const kHidden = k.inBush && k.stealthRevealT <= 0;
        const kAlpha = kHidden ? 0.55 : (k.hitAnimT > 0 ? 0.72 : 1);
        if (staticCol !== null) drawSpriteCell(IMGS.kai, staticCol, row, 0, 0, 88, 88, k.facing < 0, kAlpha);
        else drawSmoothSpriteCell(IMGS.kai, phase, row, 0, 0, 88, 88, k.facing < 0, kAlpha, 4, 0);
        ctx.restore();
        renderUnitStatuses(k, k.x, k.y - 4, 74);
        if (k.ultTimer > 0) {
          if (COMBAT) COMBAT.renderUltSanctuaryAct2(ctx, k, deps.getState()!.time, IMGS, drawSpriteCell);
          else {
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.rotate(deps.getState()!.time * 0.9);
            ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
            ctx.lineWidth = 3.5; ctx.stroke();
            ctx.restore();
          }
        } else if (k.shield > 0) {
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
        drawHpBar(k.x, k.y - 52, 68, 4, k.mp / Math.max(1, k.maxMp), "#38bdf8");
        drawHpBar(k.x, k.y - 47, 68, 2.5, k.xp / Math.max(1, k.nextXp), "#fde047");
        ctx.font = "800 10.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef08a";
        ctx.fillText(k.inBush && k.stealthRevealT <= 0 ? `🍃 Lv.${k.level}` : `Lv.${k.level}`, k.x, k.y - 62);
      }});
    }
    // Render Neutral Jungle Mobs (CUSTOM_17)
    deps.getState()!.neutrals.forEach((n) => {
      if (n.respawnTimer > 0 || n.hp <= 0) return;
      drawList.push({ y: n.y, fn: () => {
        const nf = Math.floor(n.animT * 6) % 4;
        drawShadow(n.x, n.y + 14, 28, 12);
        ctx.save();
        ctx.beginPath(); ctx.arc(n.x, n.y + 10, 34, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(251, 191, 36, 0.45)"; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke();
        ctx.restore();
        if (IMGS.neutrals && IMGS.neutrals.complete) {
          drawSpriteCell(IMGS.neutrals, nf, n.row, n.x, n.y - 6, 82, 82, false, n.flashTimer > 0 ? 0.65 : 1);
        }
        renderUnitStatuses(n, n.x, n.y - 4, 64);
        drawHpBar(n.x, n.y - 52, 58, 6, n.hp / n.maxHp, "#fbbf24");
        ctx.font = "800 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a";
        ctx.fillText(n.name[deps.getLang()] || n.name.en, n.x, n.y - 57);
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

    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach(item => item.fn());

    // Z=4.8: Golden Petal & Void Dash Afterimages + Animated Cleanse Bursts
    deps.getState()!.afterimages.forEach((ai: any) => {
      const a = Math.max(0, (ai.life / ai.maxLife) * 0.45);
      if (ai.kind === "kai") drawSpriteCell(IMGS.kai, 1, 1, ai.x, ai.y - 6, 76, 76, ai.facing < 0, a);
      else if (ai.kind === "parallel" && IMGS[ai.imgKey]) drawSpriteCell(IMGS[ai.imgKey], 2, 2, ai.x, ai.y - 8, 92, 92, ai.facing < 0, a);
      else drawSpriteCell(IMGS.bugKing, 1, 0, ai.x, ai.y - 8, 92, 92, ai.facing > 0, a);
    });
    deps.getState()!.statusBursts.forEach((sb: any) => {
      if (IMGS.statusVfx && IMGS.statusVfx.complete) {
        const frame = Math.min(3, Math.floor((1 - sb.life / sb.maxLife) * 4));
        drawSpriteCell(IMGS.statusVfx, frame, sb.row, sb.x, sb.y - 6, sb.size, sb.size, false, Math.min(1, sb.life / sb.maxLife * 1.4));
      }
    });

    // Z=5: Glowing 3-Hit Melee Crescent Purification Slashes
    deps.getState()!.slashes.forEach((sl: any) => {
      if (COMBAT) { COMBAT.renderMeleeSlash(ctx, sl); return; }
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

    // Z=4.9: Bespoke Elemental Boss & Terrain VFX (CUSTOM_26_Elemental_Boss_VFX_4x4.webp)
    if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      deps.getState()!.elemBursts.forEach((vb: any) => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.elemVfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=4.9: Bespoke Animated Bug King Void VFX (CUSTOM_20_BugKing_Void_VFX_4x4.webp, zero shadowBlur!)
    if (IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      deps.getState()!.voidBursts.forEach((vb: any) => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.voidVfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=4.9: Bespoke Animated Skill VFX Bursts (CUSTOM_06_Purification_VFX_Z7_4x4.webp, zero shadowBlur!)
    if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
      deps.getState()!.vfxBursts.forEach((vb: any) => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.vfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=5..7: Bespoke S1 Golden Petal Comet + Optical Glow Projectiles
    deps.getState()!.projectiles.forEach((p: any) => {
      if (p.skillSlot === "s1" && IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const frame = Math.floor(deps.getState()!.time * 12) % 3; // Row 0 cols 0-2 streaking golden petal comet
        const drawSz = Math.round(p.r * 3.6);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.vfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.96);
        ctx.restore();
        return;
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

    if (!deps.getCalmMode()) {
      deps.getAmbientMotes().forEach(m => {
        const mx = (m.x + deps.getState()!.time * m.spd) % deps.getWorld().W;
        const my = m.y + Math.sin(deps.getState()!.time * 1.3 + m.phase) * 18;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = mx < deps.getWorld().W * 0.58 ? "#fef08a" : "#d8b4fe";
        ctx.beginPath(); ctx.arc(mx, my, m.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    deps.getState()!.particles.forEach((p: any) => {
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    deps.getState()!.butterflies.forEach((b: any) => {
      drawSpriteCell(IMGS.swarm, 3, 3, b.x, b.y, 32, 32, Math.sin(b.phase) < 0, Math.min(1, b.life));
    });
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    deps.getState()!.popups.forEach((pop) => {
      ctx.save(); ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y); ctx.restore();
    });
    if (COMBAT) {
      if (COMBAT.renderClashBeam) COMBAT.renderClashBeam(ctx, deps.getState()!, deps.getCalmMode());
      if (COMBAT.renderComicCallouts) COMBAT.renderComicCallouts(ctx, deps.getState()!.comicCallouts);
    }

    ctx.restore();
    if (COMBAT && COMBAT.renderComicEdgeSpeedlines) {
      COMBAT.renderComicEdgeSpeedlines(ctx, vw, vh, deps.getState()!.comicEdgeFx, deps.getCalmMode());
    }
    miniAcc += 1;
    if (miniAcc >= 5) { miniAcc = 0; renderMinimap(); }
    if (pixiGpuFrameActive && pixiBridge) pixiBridge.endFrame();
    pixiGpuFrameActive = false;
  }


  return {
    drawSpriteCell,
    drawSmoothSpriteCell,
    render,
  };
}
