import { renderPlayerStatusCardTray } from "./statusCardHud";
import { getS1LoadoutMeta, getS2LoadoutMeta } from "./loadoutSkills";
import { isPointInAllyVision, renderFogAndWardsMinimap } from "./fogAndWards";
import { getOrBakeTilemapCanvas, isModularTilemap } from "./tilemapEngine";
import { escapeHtml, getHeroSkillLabels } from "./hudHelpers";
import type { GameState, LangCode, WorldDef } from "./engineTypes";
import { formatKeyCode, type KeybindMap } from "./keybinds";
import { getAiTelemetryBadge, summarizeAiStateTelemetry } from "./aiTelemetry";
import { getPreBattleSecondsLeft, isPreBattleActive, PRE_BATTLE_DURATION } from "./preBattle";

export interface HudSyncDeps {
  getState: () => GameState | null;
  getLang: () => LangCode;
  getWorld: () => WorldDef;
  getSelectedMapId: () => string;
  getSelectedSpellId?: () => string;
  getSelectedS1SkillId?: () => string;
  getSelectedS2SkillId?: () => string;
  BATTLE_SPELLS?: any[];
  getKeybinds: () => KeybindMap;
  getShowAiTelemetry?: () => boolean;
  t: (key: string) => string;
  IMGS: Record<string, HTMLImageElement>;
  ASSETS: Record<string, string>;
  PARALLEL_KINGS: Record<string, any>;
  TERRAIN: Record<string, any> | null;
  MANA_COST: Record<string, number>;
  BANNERS: Record<string, any> | null;
  hudCache: Record<string, string>;
  getMiniCanvas: () => HTMLCanvasElement | null;
  getMiniCtx: () => CanvasRenderingContext2D | null;
  setHudText: (id: string, val: string) => void;
  setHudWidth: (id: string, pctStr: string) => void;
  isKaiAtBaseShop: () => boolean;
  updateShopUI: () => void;
  renderEquippedStrip: () => void;
}

export function createHudSync(deps: HudSyncDeps) {
  const _elCache = new Map<string, HTMLElement | null>();
  function getEl(id: string): HTMLElement | null {
    if (!_elCache.has(id)) _elCache.set(id, document.getElementById(id));
    return _elCache.get(id) ?? null;
  }
  function setHudClass(id: string, cls: string, on: boolean) {
    const hb = window.KaiMLBB?.ANTI_HANG?.hudBridge;
    if (hb) { hb.setClass(id, cls, on); return; }
    const el = getEl(id);
    if (el) el.classList.toggle(cls, on);
  }
  const {
    t,
    IMGS,
    ASSETS,
    PARALLEL_KINGS,
    TERRAIN,
    MANA_COST,
    BANNERS,
    hudCache: _hudCache,
    setHudText,
    setHudWidth,
    isKaiAtBaseShop,
  } = deps;

  let miniBgCache: (HTMLCanvasElement & { _mapId?: string }) | null = null;

  function renderMvpScorecard(victory: boolean) {
    const el = document.getElementById("mvp-scorecard");
    if (!el || !deps.getState()) return;
    const lhDenom = deps.getState()!.minionsCleared > 0 ? deps.getState()!.minionsCleared : deps.getState()!.purifiedTotal;
    const lhPct = lhDenom > 0 ? Math.min(100, Math.round((deps.getState()!.lastHits / lhDenom) * 100)) : 0;
    const objScore = (deps.getState()!.neutralsCleared || 0) * 12 + (deps.getState()!.secretsClaimed || 0) * 22;
    const score = (victory ? 45 : 15) + deps.getState()!.kaiKills * 14 - deps.getState()!.rivalKills * 8 + Math.round(lhPct * 0.35) + Math.min(35, Math.round((deps.getState()!.towerDamageDealt || 0) / 350)) + objScore;
    const grade = score >= 115 ? "S+" : (score >= 85 ? "S" : (score >= 55 ? "A" : "B"));
    const objText = deps.getLang() === "zh"
      ? `${deps.getState()!.neutralsCleared || 0} 野怪 · ${deps.getState()!.secretsClaimed || 0} 秘壇`
      : `${deps.getState()!.neutralsCleared || 0} Camps · ${deps.getState()!.secretsClaimed || 0} Shrines`;
    const mins = Math.floor((deps.getState()!.time || 0) / 60);
    const secs = String(Math.floor((deps.getState()!.time || 0) % 60)).padStart(2, "0");
    const clearTimeStr = `${mins}:${secs}`;
    const bp = deps.getState()!.bossPurifications || {};
    const breakdownHtml = (Object.entries(bp) as [string, number][]).filter(([, c]) => c > 0).map(([key, c]) => {
      const label = key === "void" ? (deps.getLang() === "zh" ? "虛空" : "Void") : ((PARALLEL_KINGS[key] && PARALLEL_KINGS[key].short[deps.getLang()]) || key);
      return `${escapeHtml(label)}×${c}`;
    }).join(" · ") || "—";
    el.innerHTML = `
      <div class="mvp-grade-banner">
        <span class="mvp-grade-label">${t("mvpGradeLabel")}</span>
        <span class="mvp-grade-pill">${grade}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpKda")}</span>
        <span class="mvp-stat-v">${deps.getState()!.kaiKills} / ${deps.getState()!.rivalKills} / ${deps.getState()!.purifiedTotal}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpLhPct")}</span>
        <span class="mvp-stat-v">${lhPct}% (${deps.getState()!.lastHits})</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpObj")}</span>
        <span class="mvp-stat-v">${objText}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpTowerDmg")}</span>
        <span class="mvp-stat-v">${(deps.getState()!.towerDamageDealt || 0).toLocaleString()}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpClearTime")}</span>
        <span class="mvp-stat-v">${clearTimeStr}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpBreakdown")}</span>
        <span class="mvp-stat-v">${breakdownHtml}</span>
      </div>
      ${deps.getState()!.allyPartner ? `<div class="mvp-stat-tile"><span class="mvp-stat-k">${t("mvpPartnerAssists")}</span><span class="mvp-stat-v">${deps.getState()!.partnerAssists || 0}</span></div>` : ""}
      ${(() => {
        const aiSum = summarizeAiStateTelemetry(deps.getState()!.aiStateTime);
        if (!aiSum.entries.length) return "";
        const pills = aiSum.entries
          .filter((e) => e.pct > 0)
          .map((e) => `<span class="mvp-ai-pill ${e.spec.cssClass}">${escapeHtml(deps.getLang() === "zh" ? e.spec.zh : e.spec.code)} ${e.pct}%</span>`)
          .join("");
        return `<div class="mvp-stat-tile mvp-stat-wide"><span class="mvp-stat-k">${t("mvpAiTelemetry")}</span><span class="mvp-stat-v mvp-ai-breakdown">${pills}</span></div>`;
      })()}
    `;
  }

  let _miniCssW = 0;
  let _miniCssH = 0;
  if (typeof window !== "undefined") {
    window.addEventListener("resize", () => { _miniCssW = 0; _miniCssH = 0; }, { passive: true });
  }
  function renderMinimap(camBounds?: { x: number; y: number; w: number; h: number }) {
    const miniCanvas = deps.getMiniCanvas();
    const miniCtx = deps.getMiniCtx();
    if (!miniCanvas || !miniCtx || !deps.getState()) return;
    const miniDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (_miniCssW <= 0 || _miniCssH <= 0) {
      _miniCssW = miniCanvas.clientWidth || 168;
      _miniCssH = miniCanvas.clientHeight || 76;
    }
    const cssW = _miniCssW;
    const cssH = _miniCssH;
    const targetW = Math.max(1, Math.round(cssW * miniDpr));
    const targetH = Math.max(1, Math.round(cssH * miniDpr));
    if (miniCanvas.width !== targetW || miniCanvas.height !== targetH) {
      miniCanvas.width = targetW;
      miniCanvas.height = targetH;
    }
    miniCtx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0);
    const mw = cssW, mh = cssH;
    const sx = mw / deps.getWorld().W, sy = mh / deps.getWorld().H;

    const worldTiles = deps.getWorld().tiles;
    if (worldTiles && worldTiles.length) {
      const allReady = worldTiles.every((tl) => IMGS[tl.key] && IMGS[tl.key].complete && IMGS[tl.key].naturalWidth > 0);
      if (allReady) {
        if (!miniBgCache || miniBgCache.width !== targetW || miniBgCache.height !== targetH || (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId !== deps.getSelectedMapId()) {
          miniBgCache = document.createElement("canvas");
          miniBgCache.width = targetW; miniBgCache.height = targetH;
          (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId = deps.getSelectedMapId();
          const mctx = miniBgCache.getContext("2d")!;
          mctx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0);
          worldTiles.forEach((tl) => mctx.drawImage(IMGS[tl.key], tl.x * sx, tl.y * sy, tl.w * sx, tl.h * sy));
          mctx.fillStyle = "rgba(8, 20, 14, 0.28)";
          mctx.fillRect(0, 0, mw, mh);
        }
        miniCtx.drawImage(miniBgCache, 0, 0, mw, mh);
      } else {
        miniCtx.fillStyle = "#10281c";
        miniCtx.fillRect(0, 0, mw, mh);
      }
    } else if (isModularTilemap(deps.getSelectedMapId())) {
      const baked = getOrBakeTilemapCanvas(deps.getSelectedMapId(), IMGS);
      if (baked && baked.canvas && baked.canvas.width > 0) {
        const cacheKey = `${deps.getSelectedMapId()}_v${baked.version}`;
        if (!miniBgCache || miniBgCache.width !== targetW || miniBgCache.height !== targetH || (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId !== cacheKey) {
          miniBgCache = document.createElement("canvas");
          miniBgCache.width = targetW; miniBgCache.height = targetH;
          (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId = cacheKey;
          const mctx = miniBgCache.getContext("2d")!;
          mctx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0);
          mctx.drawImage(baked.canvas, 0, 0, mw, mh);
          mctx.fillStyle = "rgba(10, 14, 24, 0.16)";
          mctx.fillRect(0, 0, mw, mh);
        }
        miniCtx.drawImage(miniBgCache, 0, 0, mw, mh);
      } else {
        miniCtx.fillStyle = "#121826";
        miniCtx.fillRect(0, 0, mw, mh);
      }
    } else if (IMGS.backdrop && IMGS.backdrop.complete && IMGS.backdrop.naturalWidth > 0) {
      if (!miniBgCache || miniBgCache.width !== targetW || miniBgCache.height !== targetH || (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId !== deps.getSelectedMapId()) {
        miniBgCache = document.createElement("canvas");
        miniBgCache.width = targetW; miniBgCache.height = targetH;
        (miniBgCache as HTMLCanvasElement & { _mapId?: string })._mapId = deps.getSelectedMapId();
        const mctx = miniBgCache.getContext("2d")!;
        mctx.setTransform(miniDpr, 0, 0, miniDpr, 0, 0);
        mctx.drawImage(IMGS.backdrop, 0, 0, mw, mh);
        mctx.fillStyle = "rgba(8, 20, 14, 0.32)";
        mctx.fillRect(0, 0, mw, mh);
      }
      miniCtx.drawImage(miniBgCache, 0, 0, mw, mh);
    } else {
      miniCtx.fillStyle = "#10281c";
      miniCtx.fillRect(0, 0, mw, mh);
    }

    deps.getState()!.towers.forEach((tw) => {
      if (tw.hp <= 0) return;
      miniCtx.fillStyle = tw.team === "ally" ? "#34d399" : "#f43f5e";
      miniCtx.fillRect(tw.x * sx - 2.5, tw.y * sy - 2.5, 5, 5);
    });
    deps.getState()!.allies.forEach((a: any) => {
      miniCtx.fillStyle = "#6ee7b7";
      miniCtx.beginPath(); miniCtx.arc(a.x * sx, a.y * sy, 2, 0, Math.PI * 2); miniCtx.fill();
    });
    renderFogAndWardsMinimap(miniCtx, mw, mh, sx, sy, deps.getState()!, deps.getWorld());
    deps.getState()!.enemies.forEach((e: any) => {
      if (!isPointInAllyVision(e.x, e.y, deps.getState()!, deps.getWorld())) return;
      miniCtx.fillStyle = e.isColossus ? "#fbbf24" : (e.tier === 2 ? "#c084fc" : "#f87171");
      miniCtx.beginPath(); miniCtx.arc(e.x * sx, e.y * sy, e.isColossus ? 4 : (e.tier === 2 ? 2.5 : 2), 0, Math.PI * 2); miniCtx.fill();
    });
    if (deps.getState()!.rival.respawnTimer <= 0 && isPointInAllyVision(deps.getState()!.rival.x, deps.getState()!.rival.y, deps.getState()!, deps.getWorld())) {
      miniCtx.fillStyle = "#ec4899";
      miniCtx.beginPath(); miniCtx.arc(deps.getState()!.rival.x * sx, deps.getState()!.rival.y * sy, 4.2, 0, Math.PI * 2); miniCtx.fill();
    }
    (deps.getState()!.parallelRivals || [deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rvx: any) => {
      if (rvx && rvx.respawnTimer <= 0 && isPointInAllyVision(rvx.x, rvx.y, deps.getState()!, deps.getWorld())) {
        miniCtx.fillStyle = rvx.color || "#38bdf8";
        miniCtx.beginPath(); miniCtx.arc(rvx.x * sx, rvx.y * sy, 4.2, 0, Math.PI * 2); miniCtx.fill();
      }
    });
    (deps.getState()!.allyPartners || []).forEach((ap: any) => {
      if (ap && ap.respawnTimer <= 0) {
        miniCtx.fillStyle = ap.color || "#2dd4bf";
        miniCtx.beginPath(); miniCtx.arc(ap.x * sx, ap.y * sy, 3.8, 0, Math.PI * 2); miniCtx.fill();
      }
    });
    deps.getState()!.neutrals.forEach((n: any) => {
      if (n.respawnTimer > 0) return;
      miniCtx.fillStyle = "#2dd4bf";
      miniCtx.beginPath(); miniCtx.arc(n.x * sx, n.y * sy, 2.8, 0, Math.PI * 2); miniCtx.fill();
    });
    // Dedicated Ancient Obsidian Warden Icon & 10s Relic Claim Progress Ring on Minimap
    const nbMini = (deps.getState() as any).neutralBoss;
    if (nbMini) {
      const tNow = deps.getState()!.time || 0;
      if (nbMini.altar && nbMini.altar.active) {
        const ax = nbMini.altar.x * sx;
        const ay = nbMini.altar.y * sy;
        const pct = Math.max(0, Math.min(1, (nbMini.altar.progress || 0) / Math.max(0.1, nbMini.altar.captureTime || 10)));
        const pulse = 0.7 + Math.sin(tNow * 6) * 0.3;
        miniCtx.save();
        // Outer contest pulse halo
        miniCtx.strokeStyle = nbMini.altar.contested
          ? `rgba(244, 63, 94, ${pulse})`
          : (nbMini.altar.capturerTeam === "enemy" ? `rgba(236, 72, 153, ${pulse})` : `rgba(253, 224, 71, ${pulse})`);
        miniCtx.lineWidth = 1.4;
        miniCtx.beginPath();
        miniCtx.arc(ax, ay, 8.2, 0, Math.PI * 2);
        miniCtx.stroke();
        // Dark badge backing
        miniCtx.fillStyle = "rgba(12, 24, 18, 0.88)";
        miniCtx.beginPath();
        miniCtx.arc(ax, ay, 6.4, 0, Math.PI * 2);
        miniCtx.fill();
        // 10s Radial Relic Claim Progress Ring
        if (pct > 0) {
          miniCtx.strokeStyle = nbMini.altar.contested ? "#f43f5e" : (nbMini.altar.capturerTeam === "enemy" ? "#ec4899" : "#fde047");
          miniCtx.lineWidth = 2.4;
          miniCtx.lineCap = "round";
          miniCtx.beginPath();
          miniCtx.arc(ax, ay, 6.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          miniCtx.stroke();
        }
        // Center Relic Diamond Icon
        miniCtx.fillStyle = nbMini.altar.contested ? "#fda4af" : "#fde047";
        miniCtx.beginPath();
        miniCtx.moveTo(ax, ay - 3.6);
        miniCtx.lineTo(ax + 3.2, ay);
        miniCtx.lineTo(ax, ay + 3.6);
        miniCtx.lineTo(ax - 3.2, ay);
        miniCtx.closePath();
        miniCtx.fill();
        miniCtx.restore();
      } else if (nbMini.hp > 0) {
        const bx = nbMini.x * sx;
        const by = nbMini.y * sy;
        miniCtx.save();
        miniCtx.fillStyle = "rgba(24, 14, 34, 0.92)";
        miniCtx.strokeStyle = "#fbbf24";
        miniCtx.lineWidth = 1.6;
        miniCtx.beginPath();
        miniCtx.arc(bx, by, 6.6, 0, Math.PI * 2);
        miniCtx.fill();
        miniCtx.stroke();
        if (IMGS.obsidianWarden && IMGS.obsidianWarden.complete && IMGS.obsidianWarden.naturalWidth > 0) {
          miniCtx.beginPath();
          miniCtx.arc(bx, by, 5.6, 0, Math.PI * 2);
          miniCtx.clip();
          miniCtx.drawImage(IMGS.obsidianWarden, bx - 6, by - 6, 12, 12);
        } else {
          miniCtx.fillStyle = "#f59e0b";
          miniCtx.beginPath();
          miniCtx.arc(bx, by, 3.2, 0, Math.PI * 2);
          miniCtx.fill();
        }
        miniCtx.restore();
      } else if (nbMini.respawnTimer > 0) {
        const rx = nbMini.pitX * sx;
        const ry = nbMini.pitY * sy;
        const rPct = Math.max(0, Math.min(1, 1 - nbMini.respawnTimer / 95));
        miniCtx.save();
        miniCtx.strokeStyle = "rgba(192, 132, 252, 0.72)";
        miniCtx.lineWidth = 1.6;
        miniCtx.beginPath();
        miniCtx.arc(rx, ry, 5.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rPct);
        miniCtx.stroke();
        miniCtx.restore();
      }
    }
    deps.getState()!.secrets.forEach((sc: any) => {
      if (sc.claimed) return;
      miniCtx.fillStyle = sc.discovered ? "#fde047" : "rgba(253, 224, 71, 0.45)";
      miniCtx.fillRect(sc.x * sx - 2.5, sc.y * sy - 2.5, 5, 5);
    });
    if (TERRAIN) {
      TERRAIN.renderTerrainMinimap(miniCtx, deps.getState()!, sx, sy);
    }
    miniCtx.fillStyle = "#fbbf24";
    miniCtx.fillRect(deps.getWorld().SHOP_ZONE.x * sx - 3, deps.getWorld().SHOP_ZONE.y * sy - 3, 6, 6);
    miniCtx.fillStyle = "#ffffff";
    miniCtx.beginPath(); miniCtx.arc(deps.getState()!.kai.x * sx, deps.getState()!.kai.y * sy, 4, 0, Math.PI * 2); miniCtx.fill();
    if (camBounds && camBounds.w > 0 && camBounds.h > 0) {
      miniCtx.save();
      miniCtx.strokeStyle = "rgba(254, 249, 195, 0.72)";
      miniCtx.lineWidth = 1.1;
      miniCtx.strokeRect(
        Math.max(0.5, camBounds.x * sx),
        Math.max(0.5, camBounds.y * sy),
        Math.min(mw - 1, camBounds.w * sx),
        Math.min(mh - 1, camBounds.h * sy)
      );
      miniCtx.restore();
    }
  }

  function syncHud() {
    if (!deps.getState()) return;
    const k = deps.getState()!.kai;
    renderPlayerStatusCardTray(document.getElementById("status-card-tray"), k, deps.getLang());
    const clBtn = document.getElementById("btn-chain-lightning") as HTMLButtonElement | null;
    const clCdEl = document.getElementById("cd-chain-lightning");
    if (clBtn && clCdEl) {
      const clCd = Math.max(0, (deps.getState() as any).chainLightningCd || 0);
      clCdEl.textContent = clCd > 0.05 ? `${clCd.toFixed(1)}s` : "";
      clCdEl.style.opacity = clCd > 0.05 ? "1" : "0";
      clBtn.disabled = clCd > 0.05 || k.mp < 45 || k.hp <= 0;
    }
    const isVoidHud = deps.getState()!.playerFaction === "void";
    const activeHeroShort = (k.heroName && (k.heroName[deps.getLang()] || k.heroName.en)) || (deps.getLang() === "zh" ? "小凱" : "Kai");
    const rivalTeamShort = isVoidHud
      ? (deps.getLang() === "zh" ? "小凱英雄" : "Hero Kai")
      : (deps.getLang() === "zh" ? "蟲王" : "Bug King");
    const scorePrefix = `${activeHeroShort} vs ${rivalTeamShort}`;
    setHudText("hud-wave", `${scorePrefix} ${deps.getState()!.kaiKills}-${deps.getState()!.rivalKills}`);
    setHudText("hud-purified", `${t("purified")} ${deps.getState()!.purifiedTotal}`);
    setHudText("hud-lasthits", `${t("lastHitsLabel")} ${deps.getState()!.lastHits}`);
    setHudText("hud-shards", `${k.shards}✨`);
    const enemyBaseLbl = isVoidHud ? (deps.getLang() === "zh" ? "聖殿之心" : "Heart") : t("rift");
    setHudText("hud-heart", `${enemyBaseLbl} ${Math.round((deps.getState()!.rift.hp / deps.getState()!.rift.maxHp) * 100)}%`);

    const kaiTitle = (k.heroName && (k.heroName[deps.getLang()] || k.heroName.en)) || (deps.getLang() === "zh" ? "小凱英雄" : "Hero Kai");
    setHudText("vital-level-label", `${kaiTitle} · Lv.${k.level}${k.blessingTimer > 0 ? " ★" : ""}`);
    const pPort = getEl("player-hud-portrait");
    if (pPort) {
      const pUrl = ASSETS[k.portraitKey || "portraitKai"] || ASSETS.portraitKai;
      const pCol = k.heroColor || "#34d399";
      const pKey = `${pUrl}|${pCol}`;
      if (_hudCache._playerPortrait !== pKey) {
        _hudCache._playerPortrait = pKey;
        pPort.style.backgroundImage = `url('${pUrl}')`;
        pPort.style.borderColor = pCol;
      }
    }
    setHudWidth("bar-hp", `${Math.max(0, Math.round((k.hp / k.maxHp) * 1000) / 10)}%`);
    setHudWidth("bar-mp", `${Math.max(0, Math.round((k.mp / Math.max(1, k.maxMp)) * 1000) / 10)}%`);
    setHudWidth("bar-xp", `${k.level >= 15 ? 100 : Math.min(100, Math.round((k.xp / Math.max(1, k.nextXp)) * 1000) / 10)}%`);
    setHudWidth("bar-resonance", `${Math.round((k.overdriveTimer > 0 ? (k.overdriveTimer / 10) * 100 : k.resonance) * 10) / 10}%`);
    setHudText("vital-hp-text", k.respawnTimer > 0 ? `${t("respawning")} ${Math.ceil(k.respawnTimer)}s` : `${Math.ceil(k.hp)} · ${Math.floor(k.mp)}MP`);

    // Show floating Enter Atelier FAB & sync #btn-shop .at-base live whenever hero enters/leaves base shop
    const st0 = deps.getState()!;
    const atBaseLive = Boolean(st0.running && !st0.paused && !st0.ended && isKaiAtBaseShop());
    setHudClass("btn-shop", "at-base", atBaseLive);
    const fab = getEl("btn-enter-atelier");
    if (fab) {
      fab.hidden = !atBaseLive;
      const fabLabel = st0.playerFaction === "void"
        ? (deps.getLang() === "zh" ? "⚡ 進入虛空鍛爐" : "⚡ Enter Void Forge")
        : t("enterAtelierBtn");
      setHudText("btn-enter-atelier", `${fabLabel} (${k.shards}✨)`);
    }

    // Dim skill buttons when Mana is insufficient & sync Tier Bezel + Rank Pips
    const kItemsCnt = (k.items && k.items.length) || (k.relics && k.relics.length) || 0;
    const kTierNum = (kItemsCnt >= 4 || (k.level || 1) >= 8) ? "3" : ((kItemsCnt >= 2 || (k.level || 1) >= 4) ? "2" : "1");
    const mpMult = k.overdriveTimer > 0 ? 0.5 : 1.0;
    [["s1", "btn-s1", 4], ["s2", "btn-s2", 4], ["ult", "btn-ult", 3]].forEach(([slot, id, maxRk]) => {
      const s = String(slot);
      let baseMp = MANA_COST[s];
      if (s === "s1" && deps.getSelectedS1SkillId) {
        const s1Id = deps.getSelectedS1SkillId();
        if (s1Id && s1Id !== "default") baseMp = getS1LoadoutMeta(s1Id).mpCost;
      } else if (s === "s2" && deps.getSelectedS2SkillId) {
        const s2Id = deps.getSelectedS2SkillId();
        if (s2Id && s2Id !== "default") baseMp = getS2LoadoutMeta(s2Id).mpCost;
      }
      const needMp = Math.round(baseMp * mpMult);
      setHudClass(String(id), "no-mana", k.mp < needMp);
      setHudText(`mp-${s}`, String(needMp));
      const btnEl = getEl(String(id));
      if (btnEl && btnEl.dataset.tier !== kTierNum) btnEl.dataset.tier = kTierNum;
      const pipsEl = getEl(`pips-${s}`);
      if (pipsEl) {
        const rk = Math.max(1, Math.min(Number(maxRk), (k.skillRanks && k.skillRanks[s]) || 1));
        const pipKey = `${rk}/${maxRk}/${kTierNum}`;
        if (pipsEl.dataset.pips !== pipKey) {
          pipsEl.dataset.pips = pipKey;
          let html = "";
          for (let pi = 1; pi <= Number(maxRk); pi++) {
            html += `<i class="rank-pip${pi <= rk ? " filled" : ""}"></i>`;
          }
          pipsEl.innerHTML = html;
        }
      }
    });
    const atkBtn = getEl("btn-attack");
    if (atkBtn && atkBtn.dataset.tier !== kTierNum) atkBtn.dataset.tier = kTierNum;
    const heroSkillSig = `${k.heroKey || "kai"}|${deps.getLang()}`;
    if (_hudCache._heroSkillSig !== heroSkillSig) {
      _hudCache._heroSkillSig = heroSkillSig;
      const skMeta = getHeroSkillLabels(k.heroKey, deps.getLang());
      (["attack", "s1", "s2", "ult"] as const).forEach((slot) => {
        const bEl = getEl(`btn-${slot}`);
        if (!bEl) return;
        const m = skMeta[slot];
        bEl.setAttribute("aria-label", m.name);
        const tagEl = bEl.querySelector(".btn-tag");
        if (tagEl && tagEl.textContent !== m.tag) tagEl.textContent = m.tag;
      });
    }

    const ready = k.resonance >= 100 && k.overdriveTimer <= 0;
    setHudClass("btn-overdrive", "ready", ready || k.overdriveTimer > 0);
    if (k.overdriveTimer > 0) setHudText("btn-overdrive", `${t("overdriveActive")} ${Math.ceil(k.overdriveTimer)}s`);
    else if (ready) {
      const ovKey = formatKeyCode(deps.getKeybinds().overdrive, deps.getLang());
      setHudText("btn-overdrive", `${deps.getLang() === "zh" ? "綻放覺醒" : "BLOOM!"} (${ovKey})`);
    }
    else setHudText("btn-overdrive", `${t("overdriveLabel")} ${Math.floor(k.resonance)}%`);

    [["s1", "cd-s1"], ["s2", "cd-s2"], ["ult", "cd-ult"], ["spell", "cd-spell"], ["regen", "cd-regen"], ["statusHex", "cd-recall"]].forEach(([key, id]) => {
      const v = key === "statusHex" ? Math.max((k.cds as any).statusHex || 0, k.cds.recall || 0) : k.cds[key];
      if (v > 0.05) { setHudText(id, String(Math.ceil(v))); setHudClass(id, "active", true); }
      else { setHudClass(id, "active", false); }
    });

    const eHeroesAll = (deps.getState()!.enemyHeroes && deps.getState()!.enemyHeroes.length) ? deps.getState()!.enemyHeroes : [deps.getState()!.rival];
    const isSquadStrip = eHeroesAll.length >= 4;
    const wrap = getEl("boss-bar-wrap");
    const colossus = !isSquadStrip ? deps.getState()!.enemies.find((e) => e.isColossus && Math.hypot(e.x - k.x, e.y - k.y) < 390) : null;
    if (isSquadStrip) {
      if (wrap) setHudClass("boss-bar-wrap", "active", false);
    } else if (colossus && wrap) {
      setHudClass("boss-bar-wrap", "active", true);
      setHudText("boss-bar-name", t("colossusName"));
      setHudText("boss-bar-hp", `${Math.ceil(colossus.hp)}/${Math.ceil(colossus.maxHp)}`);
      setHudWidth("boss-bar-fill", `${Math.max(0, (colossus.hp / colossus.maxHp) * 100)}%`);
    } else if (deps.getState()!.rival.respawnTimer <= 0 && wrap) {
      setHudClass("boss-bar-wrap", "active", true);
      const rBadge = deps.getState()!.rival.relics.length ? ` · ◆${deps.getState()!.rival.relics.length}` : "";
      const rRec = deps.getState()!.rival.recallTimer > 0 ? " ↺" : "";
      const showAiTel = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
      const _rv1Name = ((deps.getState()!.rival as any).name && ((deps.getState()!.rival as any).name[deps.getLang()] || (deps.getState()!.rival as any).name.en)) || t("bugKingName"); const b1Base = `${_rv1Name} (Lv.${deps.getState()!.rival.level}${rBadge}${rRec})`;
      const b1El = getEl("boss-bar-name");
      if (b1El) {
        const b1Spec = getAiTelemetryBadge(deps.getState()!.rival.aiState);
        const b1Lbl = deps.getLang() === "zh" ? b1Spec.zh : b1Spec.code;
        const b1Sig = showAiTel ? `${b1Base}|${b1Spec.cssClass}|${b1Lbl}` : b1Base;
        if (_hudCache._boss1NameSig !== b1Sig) {
          _hudCache._boss1NameSig = b1Sig;
          b1El.innerHTML = showAiTel
            ? `${escapeHtml(b1Base)} <span class="boss-bar-ai-pill ${b1Spec.cssClass}">${escapeHtml(b1Lbl)}</span>`
            : escapeHtml(b1Base);
        }
      }
      setHudText("boss-bar-hp", `${Math.ceil(deps.getState()!.rival.hp)}HP · ${Math.floor(deps.getState()!.rival.mp)}MP`);
      setHudWidth("boss-bar-fill", `${Math.max(0, (deps.getState()!.rival.hp / deps.getState()!.rival.maxHp) * 100)}%`);
      setHudWidth("boss-mp-fill", `${Math.max(0, (deps.getState()!.rival.mp / Math.max(1, deps.getState()!.rival.maxMp)) * 100)}%`);
      setHudWidth("boss-xp-fill", `${deps.getState()!.rival.level >= 15 ? 100 : Math.min(100, (deps.getState()!.rival.xp / Math.max(1, deps.getState()!.rival.nextXp)) * 100)}%`);
    } else if (wrap) {
      setHudClass("boss-bar-wrap", "active", false);
    }

    const wrap2 = getEl("boss2-bar-wrap");
    if (wrap2) {
      if (isSquadStrip) { setHudClass("boss2-bar-wrap", "active", false); } else
      if (deps.getState()!.rival2 && deps.getState()!.rival2.respawnTimer <= 0) {
        const pk = PARALLEL_KINGS[deps.getState()!.rival2.variantKey] || PARALLEL_KINGS.frost;
        wrap2.classList.add("active");
        wrap2.style.borderColor = deps.getState()!.rival2.color;
        const showAiTel2 = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
        const _rv2Name = ((deps.getState()!.rival2 as any).name && ((deps.getState()!.rival2 as any).name[deps.getLang()] || (deps.getState()!.rival2 as any).name.en)) || pk.name[deps.getLang()]; const b2Base = `${_rv2Name} (Lv.${deps.getState()!.rival2.level})`;
        const b2El = getEl("boss2-bar-name");
        if (b2El) {
          const b2Spec = getAiTelemetryBadge(deps.getState()!.rival2.aiState);
          const b2Lbl = deps.getLang() === "zh" ? b2Spec.zh : b2Spec.code;
          const b2Sig = showAiTel2 ? `${b2Base}|${b2Spec.cssClass}|${b2Lbl}` : b2Base;
          if (_hudCache._boss2NameSig !== b2Sig) {
            _hudCache._boss2NameSig = b2Sig;
            b2El.innerHTML = showAiTel2
              ? `${escapeHtml(b2Base)} <span class="boss-bar-ai-pill ${b2Spec.cssClass}">${escapeHtml(b2Lbl)}</span>`
              : escapeHtml(b2Base);
          }
        }
        setHudText("boss2-bar-hp", `${Math.ceil(deps.getState()!.rival2.hp)}HP`);
        const f2 = document.getElementById("boss2-bar-fill");
        if (f2) {
          f2.style.width = `${Math.max(0, (deps.getState()!.rival2.hp / Math.max(1, deps.getState()!.rival2.maxHp)) * 100)}%`;
          f2.style.background = deps.getState()!.rival2.color;
        }
      } else {
        wrap2.classList.remove("active");
      }
    }
    const wrap3 = getEl("boss3-bar-wrap");
    if (wrap3) {
      if (isSquadStrip) { setHudClass("boss3-bar-wrap", "active", false); } else
      if (deps.getState()!.rival3 && deps.getState()!.rival3.respawnTimer <= 0) {
        const pk3 = PARALLEL_KINGS[deps.getState()!.rival3.variantKey] || PARALLEL_KINGS.frost;
        wrap3.classList.add("active");
        wrap3.style.borderColor = deps.getState()!.rival3.color;
        const showAiTel3 = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
        const _rv3Name = ((deps.getState()!.rival3 as any).name && ((deps.getState()!.rival3 as any).name[deps.getLang()] || (deps.getState()!.rival3 as any).name.en)) || pk3.name[deps.getLang()]; const b3Base = `${_rv3Name} (Lv.${deps.getState()!.rival3.level})`;
        const b3El = getEl("boss3-bar-name");
        if (b3El) {
          const b3Spec = getAiTelemetryBadge(deps.getState()!.rival3.aiState);
          const b3Lbl = deps.getLang() === "zh" ? b3Spec.zh : b3Spec.code;
          const b3Sig = showAiTel3 ? `${b3Base}|${b3Spec.cssClass}|${b3Lbl}` : b3Base;
          if (_hudCache._boss3NameSig !== b3Sig) {
            _hudCache._boss3NameSig = b3Sig;
            b3El.innerHTML = showAiTel3
              ? `${escapeHtml(b3Base)} <span class="boss-bar-ai-pill ${b3Spec.cssClass}">${escapeHtml(b3Lbl)}</span>`
              : escapeHtml(b3Base);
          }
        }
        setHudText("boss3-bar-hp", `${Math.ceil(deps.getState()!.rival3.hp)}HP`);
        const f3 = document.getElementById("boss3-bar-fill");
        if (f3) {
          f3.style.width = `${Math.max(0, (deps.getState()!.rival3.hp / Math.max(1, deps.getState()!.rival3.maxHp)) * 100)}%`;
          f3.style.background = deps.getState()!.rival3.color;
        }
      } else {
        wrap3.classList.remove("active");
      }
    }
    const stripEl = getEl("enemy-squad-strip");
    if (stripEl) {
      stripEl.hidden = !isSquadStrip;
      stripEl.classList.toggle("is-7boss", eHeroesAll.length >= 6);
      if (isSquadStrip) {
        const squadSig = eHeroesAll.map((rv: any) => `${rv.variantKey || "void"}:${rv.color || ""}`).join("|");
        if (_hudCache._squadStripSig !== squadSig || stripEl.children.length !== eHeroesAll.length) {
          _hudCache._squadStripSig = squadSig;
          stripEl.innerHTML = eHeroesAll.map((rv: any) => {
            const vk = rv.variantKey || "void";
            const pKey = rv.portraitKey || (BANNERS && BANNERS.BOSS_PORTRAIT_MAP && BANNERS.BOSS_PORTRAIT_MAP[vk]) || "portraitVoid";
            const col = rv.color || "#ec4899";
            const imgUrl = ASSETS[pKey] || ASSETS.portraitVoid || "";
            return `<div class="squad-chip" style="border-color:${col}"><div class="squad-chip-portrait" style="background-image:url('${imgUrl}')"></div><span class="squad-ai-tag" hidden></span><div class="squad-chip-meta"><span class="sq-lvl">L1</span><span class="sq-pct">100%</span></div><div class="squad-chip-bar"><div class="squad-chip-fill" style="width:100%;background:${col}"></div></div><span class="squad-ko-tag" hidden></span></div>`;
          }).join("");
        }
        for (let idx = 0; idx < eHeroesAll.length; idx++) {
          const rv: any = eHeroesAll[idx];
          const chip = stripEl.children[idx] as HTMLElement | undefined;
          if (!chip) continue;
          const isKo = rv.respawnTimer > 0;
          chip.classList.toggle("is-ko", isKo);
          const rawPct = isKo ? 0 : Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp)) * 100)));
          const pct = rawPct === 0 || rawPct === 100 ? rawPct : Math.round(rawPct / 4) * 4;
          const lvlEl = chip.querySelector(".sq-lvl");
          const pctEl = chip.querySelector(".sq-pct");
          const fillEl = chip.querySelector(".squad-chip-fill") as HTMLElement | null;
          const koEl = chip.querySelector(".squad-ko-tag") as HTMLElement | null;
          const aiEl = chip.querySelector(".squad-ai-tag") as HTMLElement | null;
          const showAiTelChip = deps.getShowAiTelemetry ? deps.getShowAiTelemetry() : true;
          if (aiEl) {
            const showThis = showAiTelChip && !isKo;
            aiEl.hidden = !showThis;
            if (showThis) {
              const spec = getAiTelemetryBadge(rv.aiState);
              const lbl = deps.getLang() === "zh" ? spec.zh : spec.code;
              if (aiEl.textContent !== lbl) aiEl.textContent = lbl;
              const clsName = `squad-ai-tag ${spec.cssClass}`;
              if (aiEl.className !== clsName) aiEl.className = clsName;
            }
          }
          const lvlTxt = `L${rv.level}`;
          const pctTxt = `${pct}%`;
          if (lvlEl && lvlEl.textContent !== lvlTxt) lvlEl.textContent = lvlTxt;
          if (pctEl && pctEl.textContent !== pctTxt) pctEl.textContent = pctTxt;
          if (fillEl && fillEl.style.width !== pctTxt) fillEl.style.width = pctTxt;
          if (koEl) {
            koEl.hidden = !isKo;
            if (isKo) {
              const koTxt = `${Math.ceil(rv.respawnTimer)}s`;
              if (koEl.textContent !== koTxt) koEl.textContent = koTxt;
            }
          }
        }
      }
    }

    const pList = deps.getState()!.allyPartners || (deps.getState()!.allyPartner ? [deps.getState()!.allyPartner] : []);
    const pCard = getEl("partner-hud-card");
    const pListEl = getEl("partner-hud-list");
    if (pCard && pListEl) {
      pCard.hidden = pList.length === 0;
      if (pList.length > 0) {
        const html = pList.map((p: any) => {
          const pImg = ASSETS[p.portraitKey] || ASSETS.portraitSage;
          const pName = (p.name && (p.name[deps.getLang()] || p.name.en)) || t("partnerName");
          const rawHpPct = p.respawnTimer > 0 ? 0 : Math.max(0, Math.round((p.hp / Math.max(1, p.maxHp)) * 100));
          const rawMpPct = Math.max(0, Math.round((p.mp / Math.max(1, p.maxMp)) * 100));
          const hpPct = rawHpPct === 0 || rawHpPct === 100 ? rawHpPct : Math.round(rawHpPct / 4) * 4;
          const mpPct = rawMpPct === 0 || rawMpPct === 100 ? rawMpPct : Math.round(rawMpPct / 4) * 4;
          const ultReady = p.respawnTimer <= 0 && p.cds.ult <= 0 && p.mp >= 75;
          const pCol = p.color || "#2dd4bf";
          const ultTitle = deps.getLang() === "zh" ? "大招就緒" : "Ult Ready";
          return `<div class="partner-hud-head${p.respawnTimer > 0 ? " is-ko" : ""}"><span class="partner-hud-portrait" style="background-image:url('${pImg}');border-color:${pCol}" aria-hidden="true"></span><div class="partner-hud-info"><div class="partner-hud-title-row"><span style="color:${pCol}">${escapeHtml(pName)} · L${p.level}</span><span class="partner-ult-dot${ultReady ? " ready" : ""}" title="${ultTitle}"></span></div><div class="partner-bar-track"><div class="partner-hp-fill" style="width:${hpPct}%;background:${pCol}"></div></div><div class="partner-bar-track partner-mp-track"><div class="partner-mp-fill" style="width:${mpPct}%"></div></div></div></div>`;
        }).join("");
        if (_hudCache._pListHtml !== html) { _hudCache._pListHtml = html; pListEl.innerHTML = html; }
        const curStance = pList[0].stance || "guard";
        const kb = deps.getKeybinds();
        ([
          ["guard", "btn-stance-guard", "stanceGuardName", kb.stanceGuard],
          ["push", "btn-stance-push", "stancePushName", kb.stancePush],
          ["hunt", "btn-stance-hunt", "stanceHuntName", kb.stanceHunt],
        ] as [string, string, string, string][]).forEach(([st, id, nameKey, code]) => {
          const btn = getEl(id);
          if (btn) {
            btn.setAttribute("aria-pressed", String(curStance === st));
            setHudText(id, `${t(nameKey)} (${formatKeyCode(code, deps.getLang())})`);
          }
        });
        const sweepBtn = getEl("btn-stance-sweep");
        if (sweepBtn) {
          const exposedCnt = ((deps.getState() as any).wards || []).filter((w: any) => w && w.team === "enemy" && w.hp > 0 && (w.age || 0) >= (w.vulnerableAfter || 90)).length;
          sweepBtn.setAttribute("aria-pressed", String(curStance === "sweep"));
          const swLbl = deps.getLang() === "zh"
            ? (exposedCnt > 0 ? `👁 掃眼(${exposedCnt})` : "👁 掃眼")
            : (exposedCnt > 0 ? `👁 Sweep(${exposedCnt})` : "👁 Sweep");
          setHudText("btn-stance-sweep", swLbl);
        }
        const duoBtn = getEl("btn-duo-combo") as HTMLButtonElement | null;
        if (duoBtn) {
          const stAll = deps.getState() as any;
          const syn = Math.floor(stAll.duoSynergy || 0);
          const dCd = stAll.duoCd || 0;
          const p0 = pList.find((ap: any) => ap && ap.respawnTimer <= 0) || pList[0];
          const inRange = Boolean(p0 && p0.respawnTimer <= 0 && Math.hypot(p0.x - k.x, p0.y - k.y) <= 460);
          const duoReady = Boolean(k.respawnTimer <= 0 && inRange && syn >= 100 && dCd <= 0);
          setHudClass("btn-duo-combo", "ready", duoReady);
          duoBtn.disabled = !duoReady;
          const isZh = deps.getLang() === "zh";
          const duoLbl = dCd > 0
            ? (isZh ? `⚡ 合擊 ${Math.ceil(dCd)}s` : `⚡ Duo ${Math.ceil(dCd)}s`)
            : duoReady
              ? (isZh ? "⚡ 雙人合擊! (F)" : "⚡ DUO! (F)")
              : syn >= 100
                ? (isZh ? "⚡ 靠近夥伴" : "⚡ Move Closer")
                : (isZh ? `⚡ 合擊 ${syn}%` : `⚡ Duo ${syn}%`);
          setHudText("btn-duo-combo", duoLbl);
        }
        const upgBtn = getEl("btn-upgrade-partner") as HTMLButtonElement | null;
        if (upgBtn) {
          const pTier = (deps.getState() as any).partnerUpgradeTier || 0;
          const pCost = 140 + pTier * 40;
          const isMax = pTier >= 5;
          const lbl = deps.getLang() === "zh"
            ? (isMax ? "🛒 夥伴滿級 (T5)" : `🛒 夥伴升級 T${pTier + 1} (${pCost}✨)`)
            : (isMax ? "🛒 Partner MAX (T5)" : `🛒 Upgrade T${pTier + 1} (${pCost}✨)`);
          setHudText("btn-upgrade-partner", lbl);
          upgBtn.disabled = isMax || k.shards < pCost;
        }
      }
    }

    const shell = document.getElementById("game-shell");
    if (shell) {
      shell.classList.toggle("has-multi-allies", pList.length >= 2);
      const b2On = !isSquadStrip && Boolean(deps.getState()!.rival2 && deps.getState()!.rival2.respawnTimer <= 0);
      const b3On = !isSquadStrip && Boolean(deps.getState()!.rival3 && deps.getState()!.rival3.respawnTimer <= 0);
      shell.classList.toggle("hud-boss-2", b2On && !b3On);
      shell.classList.toggle("hud-boss-3", b3On);
    }

    const tBadge = document.getElementById("terrain-badge");
    if (tBadge && TERRAIN) {
      let label = "";
      let cls = "";
      if (k.breezeTimer > 0) {
        label = t("terrainBreeze"); cls = "zone-breeze";
      } else if (k.riverTideTimer > 0) {
        label = t("terrainTide"); cls = "zone-tide";
      } else if (k.inBush && k.stealthRevealT <= 0 && k.ambushReady > 0) {
        label = t("terrainAmbush"); cls = "zone-ambush";
      } else if (TERRAIN.isWaterZone(k.terrainZone)) {
        label = (k.terrainZone === "rapids_n" || k.terrainZone === "rapids_s") ? `${t("terrainWet")} · ${t("terrainRapids")}` : t("terrainWet");
        cls = "zone-water";
      } else if (k.terrainZone === "mud") {
        label = t("terrainMud"); cls = "zone-mud";
      } else if (k.terrainZone === "void") {
        label = t("terrainVoid"); cls = "zone-void";
      } else if ((k.terrainZone === "road" || k.terrainZone === "bridge") && (k.combatTimer || 0) <= 0) {
        label = t("terrainRoad"); cls = "zone-road";
      }
      if (label) {
        tBadge.hidden = false;
        if (_hudCache._tBadgeCls !== cls) { _hudCache._tBadgeCls = cls; tBadge.className = `terrain-badge ${cls}`; }
        setHudText("terrain-badge", label);
      } else {
        tBadge.hidden = true;
      }
    }
    // v6.0 Clash Break Prompt, Live Player Status Tray & Silence/Freeze Button Lock
    const clashPill = document.getElementById("clash-prompt-pill");
    if (clashPill) {
      const cOn = Boolean(deps.getState()!.clashState && deps.getState()!.clashState.active);
      clashPill.hidden = !cOn;
      if (cOn) setHudText("clash-prompt-pill", t("clashTapHint"));
    }
    const kLocked = Boolean(k.statuses && (k.statuses.freeze || k.statuses.silence));
    ["btn-s1", "btn-s2", "btn-ult", "btn-spell"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("status-locked", kLocked);
    });
    const spellBtnEl = document.getElementById("btn-spell");
    if (spellBtnEl) {
      const selSpId = deps.getSelectedSpellId?.() || "flicker";
      const spList = deps.BATTLE_SPELLS || (window.KaiMLBB?.DATA?.BATTLE_SPELLS) || [];
      const spObj = spList.find((x: any) => x.id === selSpId);
      const spellMp = spObj && typeof spObj.mpCost === "number" ? spObj.mpCost : 35;
      const effSpellMp = Math.round(spellMp * mpMult);
      setHudText("mp-spell", String(effSpellMp));
      spellBtnEl.classList.toggle("is-oom", k.mp < effSpellMp);
      spellBtnEl.classList.toggle("no-mana", k.mp < effSpellMp);
    }
    const stTray = document.getElementById("kai-status-tray");
    if (stTray) {
      const pills = [];
      const st = k.statuses || {};
      const map = [
        ["freeze", "🧊", "statusFreeze", "is-freeze"],
        ["silence", "🔇", "statusSilence", "is-silence"],
        ["chill", "❄", "statusChill", "is-freeze"],
        ["chrono", "⏳", "statusChrono", "is-chrono"],
        ["burn", "🔥", "statusBurn", "is-debuff"],
        ["poison", "☠", "statusPoison", "is-debuff"],
        ["bleed", "🩸", "statusBleed", "is-debuff"],
        ["shred", "🛡", "statusShred", "is-debuff"],
        ["blind", "💨", "statusBlind", "is-freeze"]
      ];
      map.forEach(([key, ico, lblKey, cls]) => {
        if (!st[key]) return;
        const entry = st[key];
        const stk = (entry.stacks || 0) > 1 ? `×${entry.stacks}` : "";
        pills.push(`<span class="status-pill ${cls}">${ico} ${t(lblKey)}${stk} ${Math.ceil(entry.t || 0)}s</span>`);
      });
      if (k.overdriveTimer > 0) pills.push(`<span class="status-pill is-buff">✨ ${Math.ceil(k.overdriveTimer)}s</span>`);
      if (k.breezeTimer > 0) pills.push(`<span class="status-pill is-buff">🍃 ${Math.ceil(k.breezeTimer)}s</span>`);
      if ((k.hasteTimer || 0) > 0) pills.push(`<span class="status-pill is-buff">⚡ ${Math.ceil(k.hasteTimer || 0)}s</span>`);
      if (k.blessingTimer > 0) pills.push(`<span class="status-pill is-buff">🪷 ${Math.ceil(k.blessingTimer)}s</span>`);
      const stHtml = pills.join("");
      stTray.hidden = !stHtml;
      if (_hudCache._statusHtml !== stHtml) { _hudCache._statusHtml = stHtml; stTray.innerHTML = stHtml; }
    }

    // v8.41.0: Sync 10-Second Pre-Battle Countdown Banner & Atelier Shop Pill
    const stPb = deps.getState();
    const pbBanner = getEl("prebattle-banner");
    const pbActive = Boolean(stPb && stPb.running && !stPb.ended && isPreBattleActive(stPb));
    if (pbBanner) {
      pbBanner.hidden = !pbActive;
      if (pbActive && stPb) {
        const secs = getPreBattleSecondsLeft(stPb);
        const pct = Math.max(0, Math.min(100, ((stPb.preBattleTimer || 0) / PRE_BATTLE_DURATION) * 100));
        setHudText("prebattle-title", t("preBattleTitle"));
        setHudText("prebattle-sub", t("preBattleSub"));
        setHudText("prebattle-count", String(secs));
        setHudText("btn-prebattle-shop", t("preBattleShopBtn"));
        setHudWidth("prebattle-bar-fill", `${pct.toFixed(1)}%`);
        pbBanner.classList.toggle("is-final", secs <= 3);
      }
    }
    const shopDlgEl = document.getElementById("shop-dialog") as HTMLDialogElement | null;
    const pbPill = getEl("shop-prebattle-pill");
    if (pbPill && shopDlgEl && shopDlgEl.open) {
      if (pbActive && stPb) {
        const secs = getPreBattleSecondsLeft(stPb);
        pbPill.hidden = false;
        pbPill.classList.remove("is-ready");
        pbPill.textContent = `⏳ ${t("preBattleShopBanner").replace("{s}", String(secs))}`;
      } else if (!pbPill.hidden && !pbPill.classList.contains("is-ready")) {
        pbPill.classList.add("is-ready");
        pbPill.textContent = `⚔️ ${t("preBattleShopReady")}`;
        shopDlgEl.querySelectorAll(".shop-card.is-opener-rec").forEach((el) => {
          el.classList.remove("is-opener-rec");
          el.removeAttribute("data-recommended-opener");
          el.querySelectorAll(".opener-rec-badge").forEach((b) => b.remove());
        });
      }
    }
  }


  function invalidateMinimapCache() { miniBgCache = null; _miniCssW = 0; _miniCssH = 0; }

  return {
    renderMvpScorecard,
    renderMinimap,
    syncHud,
    invalidateMinimapCache,
  };
}
