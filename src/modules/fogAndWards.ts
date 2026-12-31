let _fogCutoutStamp: HTMLCanvasElement | null = null;
function getFogCutoutStamp(): HTMLCanvasElement | null {
  if (_fogCutoutStamp) return _fogCutoutStamp;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const gctx = c.getContext("2d");
  if (!gctx) return null;
  const grad = gctx.createRadialGradient(64, 64, 64 * 0.58, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  _fogCutoutStamp = c;
  return c;
}

export interface SpyWardUnit {
  id: number;
  team: "ally" | "enemy";
  x: number;
  y: number;
  r: number;
  visionRadius: number;
  age: number;
  vulnerableAfter: number; // 90s stealth/invulnerability window
  maxLife: number; // 300s (5 minutes) total lifespan
  hp: number;
  maxHp: number;
  flashTimer: number;
}

export interface VisionCircle {
  x: number;
  y: number;
  r: number;
}

export const SPY_WARD_STEALTH_SEC = 90.0;
export const SPY_WARD_LIFESPAN_SEC = 300.0;
export const SPY_WARD_VISION_RADIUS = 440;
export const SPY_WARD_MAX_ACTIVE = 5;

let _fogCanvas: HTMLCanvasElement | null = null;
let _fogCtx: CanvasRenderingContext2D | null = null;
let _miniFogCanvas: HTMLCanvasElement | null = null;
let _miniFogCtx: CanvasRenderingContext2D | null = null;
let _cachedCircles: VisionCircle[] = [];
let _cachedCircleCount = 0;

export function resetFogCache(): void {
  _cachedCircleCount = 0;
  _cachedCircles.length = 0;
  _activeVisionMult = 1.0;
}

let _activeVisionMult = 1.0;
function ensureVisionSlot(idx: number, x: number, y: number, r: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r <= 0) return false;
  r = Math.round(r * _activeVisionMult);
  if (!Number.isFinite(r) || r <= 0) return false;
  if (idx < _cachedCircles.length) {
    _cachedCircles[idx].x = x;
    _cachedCircles[idx].y = y;
    _cachedCircles[idx].r = r;
  } else {
    _cachedCircles.push({ x, y, r });
  }
  return true;
}

export function refreshAlliedVisionCircles(S: any, WORLD: any): VisionCircle[] {
  const _advV = WORLD && WORLD.aiAdvantage;
  _activeVisionMult = (_advV && _advV.enabled && _advV.playerVisionMult) ? _advV.playerVisionMult : 1.0;
  let count = 0;
  if (!S || !WORLD) {
    _cachedCircleCount = 0;
    return _cachedCircles;
  }

  // Hero Kai
  if (S.kai && S.kai.respawnTimer <= 0) {
    const bonus = (S.kai.wardTimer || 0) > 0 ? 180 : 0;
    if (ensureVisionSlot(count, S.kai.x, S.kai.y, 470 + bonus)) count++;
  }

  // Allied Partners
  const partners = S.allyPartners || [];
  for (let i = 0; i < partners.length; i++) {
    const ap = partners[i];
    if (ap && ap.respawnTimer <= 0) {
      if (ensureVisionSlot(count, ap.x, ap.y, 410)) count++;
    }
  }

  // Heart Sanctuary Base
  if (WORLD.HEART) {
    if (ensureVisionSlot(count, WORLD.HEART.x, WORLD.HEART.y, 490)) count++;
  }

  // Allied Towers
  const towers = S.towers || [];
  for (let i = 0; i < towers.length; i++) {
    const tw = towers[i];
    if (tw && tw.team === "ally" && tw.hp > 0) {
      if (ensureVisionSlot(count, tw.x, tw.y, 400)) count++;
    }
  }

  // Allied Lane Minions
  const allies = S.allies || [];
  for (let i = 0; i < allies.length; i++) {
    const a = allies[i];
    if (a && a.hp > 0) {
      if (ensureVisionSlot(count, a.x, a.y, 260)) count++;
    }
  }

  // Deployed Allied Spy Wards
  const wards: SpyWardUnit[] = S.wards || [];
  for (let i = 0; i < wards.length; i++) {
    const w = wards[i];
    if (w && w.team === "ally" && w.hp > 0 && w.age < w.maxLife) {
      if (ensureVisionSlot(count, w.x, w.y, w.visionRadius || SPY_WARD_VISION_RADIUS)) count++;
    }
  }

  _cachedCircleCount = count;
  return _cachedCircles;
}

export function isPointInAllyVision(x: number, y: number, S: any, WORLD?: any): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (!S) return true;
  if (S.kai && S.kai.respawnTimer <= 0 && (S.kai.wardTimer || 0) > 0) return true;
  if (_cachedCircleCount === 0 && WORLD) refreshAlliedVisionCircles(S, WORLD);
  for (let i = 0; i < _cachedCircleCount; i++) {
    const c = _cachedCircles[i];
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= c.r * c.r) return true;
  }
  return false;
}

export function deploySpyWard(
  S: any,
  team: "ally" | "enemy",
  x: number,
  y: number,
  WORLD: any
): SpyWardUnit {
  if (!Array.isArray(S.wards)) S.wards = [];
  const teamWards = S.wards.filter((w: SpyWardUnit) => w.team === team);
  if (teamWards.length >= SPY_WARD_MAX_ACTIVE) {
    const oldest = teamWards[0];
    const idx = S.wards.indexOf(oldest);
    if (idx !== -1) S.wards.splice(idx, 1);
  }
  const worldW = Number.isFinite(WORLD?.W) && WORLD.W > 140 ? WORLD.W : 3200;
  const worldH = Number.isFinite(WORLD?.H) && WORLD.H > 140 ? WORLD.H : 1400;
  const safeX = Number.isFinite(x) ? x : worldW * 0.5;
  const safeY = Number.isFinite(y) ? y : worldH * 0.5;
  const wx = Math.max(70, Math.min(worldW - 70, safeX));
  const wy = Math.max(70, Math.min(worldH - 70, safeY));
  const ward: SpyWardUnit = {
    id: (S.nextId = (S.nextId || 1) + 1),
    team,
    x: wx,
    y: wy,
    r: 18,
    visionRadius: SPY_WARD_VISION_RADIUS,
    age: 0,
    vulnerableAfter: SPY_WARD_STEALTH_SEC,
    maxLife: SPY_WARD_LIFESPAN_SEC,
    hp: 180,
    maxHp: 180,
    flashTimer: 0,
  };
  S.wards.push(ward);
  return ward;
}

export function updateSpyWards(
  dt: number,
  S: any,
  deps: {
    lang: string;
    spawnParticles: (x: number, y: number, col: string, count: number) => void;
    addPopup: (x: number, y: number, text: string, col: string) => void;
    showAnnouncer: (msg: string) => void;
    AUDIO: any;
    WORLD?: any;
}
): void {
  const wards: SpyWardUnit[] = S?.wards;
  if (!Array.isArray(wards) || wards.length === 0) return;

  const enemyHeroes = (S.enemyHeroes && S.enemyHeroes.length ? S.enemyHeroes : [S.rival, S.rival2, S.rival3]).filter(
    (h: any) => h && h.respawnTimer <= 0
  );
  const enemies = S.enemies || [];

  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (safeDt <= 0) return;
  for (let i = wards.length - 1; i >= 0; i--) {
    const w = wards[i];
    const wasStealthed = w.age < w.vulnerableAfter;
    w.age += safeDt;
    w.flashTimer = Math.max(0, w.flashTimer - safeDt);

    // 5-minute (300s) natural expiration
    if (w.age >= w.maxLife) {
      deps.spawnParticles(w.x, w.y, "#fde047", 10);
      wards.splice(i, 1);
      continue;
    }

    // Notify once when 90s stealth ends and ward becomes destroyable
    if (wasStealthed && w.age >= w.vulnerableAfter) {
      if (w.team === "ally") {
        deps.addPopup(
          w.x,
          w.y - 38,
          deps.lang === "zh" ? "偵察明燈現形（敵方可摧毀）" : "WARD REVEALED (DESTROYABLE)",
          "#fbbf24"
        );
      } else if (isPointInAllyVision(w.x, w.y, S, deps.WORLD)) {
        deps.addPopup(
          w.x,
          w.y - 38,
          deps.lang === "zh" ? "發現敵方虛空偵察眼！（可摧毀）" : "ENEMY VOID WARD REVEALED!",
          "#e879f9"
        );
      }
    }

    // After 90s deployment, nearby enemies can destroy allied wards; Hero Kai & allies can destroy enemy Void Eye Wards!
    if (w.team === "enemy" && w.age >= w.vulnerableAfter) {
      let allyDps = 0;
      const k = S.kai;
      if (k && k.respawnTimer <= 0) {
        const dx = k.x - w.x, dy = k.y - w.y;
        if (dx * dx + dy * dy <= 165 * 165) allyDps += 68;
      }
      const partners = S.allyPartners || [];
      for (let j = 0; j < partners.length; j++) {
        const ap = partners[j];
        if (!ap || ap.respawnTimer > 0) continue;
        const dx = ap.x - w.x, dy = ap.y - w.y;
        if (dx * dx + dy * dy <= 155 * 155) allyDps += 46;
      }
      const allies = S.allies || [];
      for (let j = 0; j < allies.length; j++) {
        const a = allies[j];
        if (!a || a.hp <= 0) continue;
        const dx = a.x - w.x, dy = a.y - w.y;
        if (dx * dx + dy * dy <= 115 * 115) allyDps += 26;
      }
      if (allyDps > 0) {
        w.hp -= allyDps * dt;
        w.flashTimer = 0.14;
        if (w.hp <= 0) {
          if (k) k.shards = (k.shards || 0) + 45;
          deps.spawnParticles(w.x, w.y, "#e879f9", 18);
          deps.addPopup(
            w.x,
            w.y - 38,
            deps.lang === "zh" ? "摧毀虛空偵察眼！+45✨" : "VOID WARD DESTROYED! +45✨",
            "#fde047"
          );
          if (deps.AUDIO && deps.AUDIO.sfx) deps.AUDIO.sfx("buy");
          wards.splice(i, 1);
          continue;
        }
      }
    } else if (w.team === "ally" && w.age >= w.vulnerableAfter) {
      let incomingDps = 0;
      for (let j = 0; j < enemyHeroes.length; j++) {
        const rv = enemyHeroes[j];
        const dx = rv.x - w.x;
        const dy = rv.y - w.y;
        if (dx * dx + dy * dy <= 165 * 165) {
          incomingDps += 54;
        }
      }
      for (let j = 0; j < enemies.length; j++) {
        const en = enemies[j];
        if (!en || en.hp <= 0) continue;
        const dx = en.x - w.x;
        const dy = en.y - w.y;
        if (dx * dx + dy * dy <= 115 * 115) {
          incomingDps += 26;
        }
      }
      if (incomingDps > 0) {
        w.hp -= incomingDps * dt;
        w.flashTimer = 0.14;
        if (w.hp <= 0) {
          deps.spawnParticles(w.x, w.y, "#f43f5e", 16);
          deps.addPopup(
            w.x,
            w.y - 36,
            deps.lang === "zh" ? "偵察明燈被摧毀！" : "SPY WARD DESTROYED!",
            "#fda4af"
          );
          deps.showAnnouncer(
            deps.lang === "zh" ? "敵方摧毀了一盞聖殿偵察明燈！" : "ENEMY DESTROYED A SANCTUARY SPY WARD!"
          );
          if (deps.AUDIO && deps.AUDIO.sfx) deps.AUDIO.sfx("warn");
          wards.splice(i, 1);
        }
      }
    }
  }
}

export function renderSpyWardsWorld(
  ctx: CanvasRenderingContext2D,
  S: any,
  time: number,
  IMGS: Record<string, HTMLImageElement>,
  drawHpBar: (x: number, y: number, w: number, h: number, ratio: number, col: string) => void,
  inView: (x: number, y: number, pad?: number) => boolean,
  calmMode = false,
  WORLD?: any
): void {
  const wards: SpyWardUnit[] = S?.wards;
  if (!Array.isArray(wards) || wards.length === 0) return;

  const globalReveal = Boolean(S.kai && S.kai.respawnTimer <= 0 && (S.kai.wardTimer || 0) > 0);
  for (let i = 0; i < wards.length; i++) {
    const w = wards[i];
    if (!inView(w.x, w.y, 120)) continue;
    const isStealthed = w.age < w.vulnerableAfter;
    if (w.team === "enemy" && ((isStealthed && !globalReveal) || !isPointInAllyVision(w.x, w.y, S, WORLD))) continue;
    const remTotal = Math.max(0, w.maxLife - w.age);
    const remMin = Math.floor(remTotal / 60);
    const remSec = Math.floor(remTotal % 60);
    const timerStr = `${remMin}:${remSec < 10 ? "0" : ""}${remSec}`;
    const pulse = calmMode ? 0.92 : (0.85 + Math.sin(time * 3.2 + w.id) * 0.15);

    ctx.save();
    // Subtle ground sight ring
    ctx.strokeStyle = w.team === "enemy" ? "rgba(217, 70, 239, 0.62)" : (isStealthed ? "rgba(52, 211, 153, 0.34)" : "rgba(251, 191, 36, 0.42)");
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(w.x, w.y, 46 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ward sprite
    const img = IMGS.spyWard;
    const bob = calmMode ? 0 : Math.sin(time * 3 + w.id) * 2.5;
    if (w.flashTimer > 0) ctx.globalAlpha = 0.55;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, w.x - 28, w.y - 46 + bob, 56, 56);
    } else {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(w.x, w.y - 16 + bob, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status tag & timer
    ctx.globalAlpha = 0.92;
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = w.team === "enemy" ? "#f0abfc" : (isStealthed ? "#6ee7b7" : "#fde047");
    const icon = w.team === "enemy" ? "👁‍🗨" : (isStealthed ? "👁" : "⚠");
    ctx.fillText(`${icon} ${timerStr}`, w.x, w.y + 18);
    ctx.restore();

    // Show HP bar once vulnerable (>=90s)
    if (!isStealthed) {
      drawHpBar(w.x, w.y - 52, 42, 5, Math.max(0, w.hp / w.maxHp), "#fbbf24");
    }
  }
}

export function renderFogOfWarOverlay(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  camX: number,
  camY: number,
  zoom: number,
  S: any,
  WORLD: any
): void {
  if (!S || !WORLD) return;
  if (S.kai && S.kai.respawnTimer <= 0 && (S.kai.wardTimer || 0) > 0) return; // Temporary global Lantern reveal clears mist!

  const fw = 240;
  const fh = Math.max(96, Math.round((vh / Math.max(1, vw)) * fw));
  if (!_fogCanvas) {
    _fogCanvas = document.createElement("canvas");
    _fogCtx = _fogCanvas.getContext("2d");
  }
  if (!_fogCanvas || !_fogCtx) return;
  if (_fogCanvas.width !== fw || _fogCanvas.height !== fh) {
    _fogCanvas.width = fw;
    _fogCanvas.height = fh;
  }

  const fctx = _fogCtx;
  const sx = fw / Math.max(1, vw);
  const sy = fh / Math.max(1, vh);

  fctx.save();
  fctx.globalCompositeOperation = "source-over";
  fctx.clearRect(0, 0, fw, fh);
  // Soft Sanctuary emerald-twilight mist (atmospheric, never harsh black)
  fctx.fillStyle = "rgba(10, 13, 24, 0.52)";
  fctx.fillRect(0, 0, fw, fh);

  fctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < _cachedCircleCount; i++) {
    const c = _cachedCircles[i];
    const screenX = (c.x - camX) * zoom;
    const screenY = (c.y - camY) * zoom;
    const screenR = c.r * zoom;
    if (screenX + screenR < 0 || screenX - screenR > vw || screenY + screenR < 0 || screenY - screenR > vh) {
      continue;
    }
    const fx = screenX * sx;
    const fy = screenY * sy;
    const frx = Math.max(4, screenR * sx);
    const fry = Math.max(4, screenR * sy);
    const stamp = getFogCutoutStamp();
    if (stamp) {
      fctx.drawImage(stamp, fx - frx, fy - fry, frx * 2, fry * 2);
    }
  }
  fctx.restore();

  ctx.save();
  ctx.drawImage(_fogCanvas, 0, 0, vw, vh);
  ctx.restore();
}

export function renderFogAndWardsMinimap(
  miniCtx: CanvasRenderingContext2D,
  mw: number,
  mh: number,
  sx: number,
  sy: number,
  S: any,
  WORLD?: any
): void {
  if (!S) return;
  // Soft fog tint on unrevealed minimap zones
  if (!(S.kai && S.kai.respawnTimer <= 0 && (S.kai.wardTimer || 0) > 0)) {
    const tw = Math.max(1, Math.round(mw));
    const th = Math.max(1, Math.round(mh));
    if (!_miniFogCanvas) {
      _miniFogCanvas = document.createElement("canvas");
      _miniFogCtx = _miniFogCanvas.getContext("2d");
    }
    if (_miniFogCanvas && _miniFogCtx) {
      if (_miniFogCanvas.width !== tw || _miniFogCanvas.height !== th) {
        _miniFogCanvas.width = tw;
        _miniFogCanvas.height = th;
      }
      const mf = _miniFogCtx;
      mf.save();
      mf.globalCompositeOperation = "source-over";
      mf.clearRect(0, 0, tw, th);
      mf.fillStyle = "rgba(10, 13, 22, 0.46)";
      mf.fillRect(0, 0, tw, th);
      mf.globalCompositeOperation = "destination-out";
      const stamp = getFogCutoutStamp();
      for (let i = 0; i < _cachedCircleCount; i++) {
        const c = _cachedCircles[i];
        const rx = Math.max(6, c.r * sx * 1.18);
        const ry = Math.max(6, c.r * sy * 1.18);
        if (stamp) {
          mf.drawImage(stamp, c.x * sx - rx, c.y * sy - ry, rx * 2, ry * 2);
        } else {
          mf.beginPath();
          mf.ellipse(c.x * sx, c.y * sy, rx, ry, 0, 0, Math.PI * 2);
          mf.fill();
        }
      }
      mf.restore();
      miniCtx.drawImage(_miniFogCanvas, 0, 0, mw, mh);
    }
  }

  // Draw active Allied Spy Wards as bright emerald-gold beacon dots on minimap
  const wards: SpyWardUnit[] = S.wards || [];
  for (let i = 0; i < wards.length; i++) {
    const w = wards[i];
    const isEnemyRevealed = w.team === "enemy" && (w.age >= w.vulnerableAfter || (S.kai && S.kai.respawnTimer <= 0 && (S.kai.wardTimer || 0) > 0)) && isPointInAllyVision(w.x, w.y, S, WORLD);
    if (w.team !== "ally" && !isEnemyRevealed) continue;
    const isStealthed = w.age < w.vulnerableAfter;
    miniCtx.save();
    miniCtx.strokeStyle = w.team === "enemy" ? "rgba(217, 70, 239, 0.9)" : (isStealthed ? "rgba(52, 211, 153, 0.7)" : "rgba(251, 191, 36, 0.85)");
    miniCtx.lineWidth = 1.2;
    miniCtx.beginPath();
    miniCtx.arc(w.x * sx, w.y * sy, 4.5, 0, Math.PI * 2);
    miniCtx.stroke();
    miniCtx.fillStyle = w.team === "enemy" ? "#e879f9" : (isStealthed ? "#6ee7b7" : "#fde047");
    miniCtx.beginPath();
    miniCtx.arc(w.x * sx, w.y * sy, 2.3, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.restore();
  }
}
