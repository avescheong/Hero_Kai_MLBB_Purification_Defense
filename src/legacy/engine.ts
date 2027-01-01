import { computeChainLightningHops } from "../modules/chainLightning";
import { S1_LOADOUT_SKILLS, S2_LOADOUT_SKILLS, getS1LoadoutMeta, getS2LoadoutMeta, getOverallHeroLevel, getMinionLevelHpMult } from "../modules/loadoutSkills";
import { resetStatusCardTrayCache } from "../modules/statusCardHud";
import { getTilemapTelemetry, evictTilemapCache } from "../modules/tilemapEngine";
import { loadMapExclusiveAssets, getLazyLoaderStats, getMapAssetLoadProgress } from "../modules/mapLoader";
import { PRE_BATTLE_DURATION, getPreBattleSecondsLeft, isPreBattleActive } from "../modules/preBattle";
import { getActiveMapProps } from "../modules/mapProps";
import { clamp, escapeHtml, iconBgPos } from "../modules/hudHelpers";
import { buildMatchTelemetryReport, downloadMatchTelemetryJson, loadAiTelemetryEnabled, saveAiTelemetryEnabled } from "../modules/aiTelemetry";
import { createStatusSystem } from "../modules/statusSystem";
import { createAtelierShop } from "../modules/atelierShop";
import { createHudSync } from "../modules/hudSync";
import { createRivalAi } from "../modules/rivalAi";
import { computeComebackXpMult, computeRespawnSeconds, computeTowerDeficitAura, getAverageRivalLevel } from "../modules/combatBalance";
import { createCombatActions } from "../modules/combatActions";
import { createOverlayRenderer } from "../modules/overlayRenderer";
import { createNeutralBossState } from "../modules/neutralBoss";
import { resetFogCache } from "../modules/fogAndWards";
import { createSimTick, triggerHitStop } from "../modules/simTick";
import { createInputControls } from "../modules/inputControls";
import { resetMouseControlState, WC3_CURSORS } from "../modules/mouseControls";
import { cycleControlMode as nextControlMode, getControlModeBadgeLabel, getControlModeShortLabel, isTouchJoystickEnabled, isWc3MouseEnabled, loadControlMode, normalizeControlMode, saveControlMode, type ControlMode } from "../modules/controlMode";
import { buildControlsHint, formatKeyCode, loadKeybinds, type KeybindMap } from "../modules/keybinds";
import type { AllyPartner, DifficultyDef, GameState, MinionUnit, RivalHero, WorldDef } from "../modules/engineTypes";
import {
  preloadTier1Critical,
  preloadTier2Match,
  startTier3BackgroundPreload,
  cancelTier3BackgroundPreload,
  getAssetPipelineStats,
  type MatchLoadSelection,
} from "../modules/assetPipeline";

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.ENGINE = (function () {
  const { ASSETS, MAPS, MANA_COST, RIVAL_MANA_COST, RIVAL_COUNTER_RELICS, MATCH_MODES, PARALLEL_KINGS, DIFFICULTIES, STATUS_SKILLS, BATTLE_SPELLS, RELICS, MYTHIC_RELICS, CONSUMABLES, SKILL_UPGRADES, KINGDOM_BOOSTS, APHORISMS, SKILL_GUIDE, UI } = window.KaiMLBB.DATA!;
  const AUDIO = window.KaiMLBB.AUDIO!;
  const TERRAIN = window.KaiMLBB.TERRAIN!;
  const BANNERS = window.KaiMLBB.BANNERS!;
  const COMBAT = window.KaiMLBB.COMBAT!;
  const SQUAD = window.KaiMLBB.SQUAD!;

  let selectedMapId = "royal_causeway_modular";
  let WORLD: WorldDef = (MAPS && (MAPS.royal_causeway_modular || MAPS.royal_causeway)) || window.KaiMLBB.DATA!.WORLD;
  let canvas!: HTMLCanvasElement;
  let userSetZoom = false;
  function getEffectiveDpr() {
    const raw = (typeof window !== "undefined" && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0) ? window.devicePixelRatio : 1;
    const isMobileViewport = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 620;
    return Math.min(raw, isMobileViewport ? 1.75 : 2);
  }
  function getDefaultViewportZoom() {
    const vw = (canvas && canvas.clientWidth) || (typeof window !== "undefined" ? window.innerWidth : 1280);
    const vh = (canvas && canvas.clientHeight) || (typeof window !== "undefined" ? window.innerHeight : 720);
    if (typeof location !== "undefined" && location.search.includes("overview=1")) {
      return Math.min(vw / WORLD.W, vh / WORLD.H);
    }
    const worldDef = WORLD.defaultZoom || 1.0;
    const base = (typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) <= 460) ? Math.min(worldDef, 0.82) : worldDef;
    const coverFloor = Math.max(vw / Math.max(1, WORLD.W), vh / Math.max(1, WORLD.H));
    return Math.max(base, coverFloor);
  }
  let baseZoom = getDefaultViewportZoom();

  const IMGS: Record<string, HTMLImageElement> = {};
  const MAX_PARTICLES = 150;
  const KEYS = new Set<string>();

  let ctx!: CanvasRenderingContext2D;
  let miniCanvas!: HTMLCanvasElement;
  let miniCtx!: CanvasRenderingContext2D;
  const _hudCache: Record<string, string> = Object.create(null);
  function setHudText(id: string, val: string) {
    if (_hudCache[id] === val) return;
    _hudCache[id] = val;
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }
  function setHudWidth(id: string, pctStr: string) {
    const key = id + ":w";
    if (_hudCache[key] === pctStr) return;
    _hudCache[key] = pctStr;
    const el = document.getElementById(id);
    if (el) el.style.width = pctStr;
  }
  let lang = "en"; try { const sl = localStorage.getItem("kai_mlbb_lang"); if (sl === "en" || sl === "zh") lang = sl; } catch (_) {}
  let keybinds: KeybindMap = loadKeybinds();
  let aiHpPct = 100;
  try {
    const rawHp = localStorage.getItem("kai_mlbb_ai_hp_pct");
    if (rawHp !== null) {
      const parsed = Math.round(Number(rawHp));
      if (Number.isFinite(parsed)) aiHpPct = clamp(parsed, 70, 300);
    }
  } catch (_) {}
  const getAiHpPct = () => aiHpPct;
  const getAiHpMult = () => aiHpPct / 100;
  type AiProfile = "balanced" | "auto_hunt" | "siege" | "objective_first";
  const VALID_AI_PROFILES: AiProfile[] = ["balanced", "auto_hunt", "siege", "objective_first"];
  let aiProfile: AiProfile = "balanced";
  try {
    const savedProf = localStorage.getItem("kai_mlbb_ai_profile");
    if (savedProf && (VALID_AI_PROFILES as string[]).includes(savedProf)) aiProfile = savedProf as AiProfile;
  } catch (_) {}
  const getAiProfile = (): AiProfile => aiProfile;
  const getMapAiAdv = () => (WORLD && (WORLD as any).aiAdvantage && (WORLD as any).aiAdvantage.enabled)
    ? (WORLD as any).aiAdvantage
    : { enabled: false, hpMult: 1, atkMult: 1, spdMult: 1, xpMult: 1, waveCadenceMult: 1, enemyWardCdMult: 1, maxEnemyWards: 2, playerVisionMult: 1 };
  let calmMode = false;
  let showAiTelemetry = loadAiTelemetryEnabled();
  function exportMatchTelemetry(triggerDownload = true) {
    const report = buildMatchTelemetryReport(S as any, {
      victory: Boolean(S?.lastVictory),
      mapId: selectedMapId,
      modeKey: String((S as any)?.modeKey || selectedMatchMode || "2v4_squad"),
      version: "8.54.0",
    });
    if (triggerDownload) downloadMatchTelemetryJson(report);
    return report;
  }
  const getShowAiTelemetry = (): boolean => showAiTelemetry;
  const setShowAiTelemetry = (v: boolean) => {
    showAiTelemetry = Boolean(v);
    saveAiTelemetryEnabled(showAiTelemetry);
    const btn = document.getElementById("btn-ai-telemetry");
    if (btn) {
      btn.setAttribute("aria-pressed", String(showAiTelemetry));
      btn.textContent = showAiTelemetry ? t("aiTelemetryOn") : t("aiTelemetryOff");
    }
    if (S) syncHud();
  };
  let aphorismMuted = false;
  try { aphorismMuted = localStorage.getItem("kai_aphorism_muted") === "1"; } catch { /* ignore */ }
  let joyFloating = false;
  let controlMode: ControlMode = loadControlMode();
  const getControlMode = (): ControlMode => controlMode;
  function syncControlModeUi() {
    const htmlEl = document.documentElement;
    if (htmlEl) htmlEl.dataset.controlMode = controlMode;
    const shellEl = document.getElementById("game-shell");
    if (shellEl) shellEl.dataset.controlMode = controlMode;
    const modeLabelMap: Record<ControlMode, string> = {
      hybrid: t("controlModeHybrid"),
      wc3_mouse: t("controlModeWc3"),
      touch: t("controlModeTouch"),
    };
    const hintMap: Record<ControlMode, string> = {
      hybrid: t("controlModeHintHybrid"),
      wc3_mouse: t("controlModeHintWc3"),
      touch: t("controlModeHintTouch"),
    };
    const titleEl = document.getElementById("pause-control-mode-label");
    if (titleEl) titleEl.textContent = t("controlModeLabel");
    const hintEl = document.getElementById("pause-control-mode-hint");
    if (hintEl) hintEl.textContent = hintMap[controlMode];
    document.querySelectorAll<HTMLButtonElement>("[data-control-mode].control-mode-btn").forEach((btn) => {
      const btnMode = normalizeControlMode(btn.dataset.controlMode);
      btn.textContent = modeLabelMap[btnMode];
      btn.setAttribute("aria-pressed", String(btnMode === controlMode));
    });
    const badge = document.getElementById("btn-control-mode-badge");
    if (badge) {
      badge.dataset.controlMode = controlMode;
      badge.textContent = getControlModeBadgeLabel(controlMode, lang === "zh" ? "zh" : "en");
      const shortLbl = getControlModeShortLabel(controlMode, lang === "zh" ? "zh" : "en");
      const aria = `${t("controlModeLabel")}: ${shortLbl}`;
      badge.setAttribute("aria-label", aria);
      badge.setAttribute("title", aria);
    }
    const joyBtn = document.getElementById("btn-joy-mode") as HTMLButtonElement | null;
    if (joyBtn) {
      const joyOn = isTouchJoystickEnabled(controlMode);
      joyBtn.disabled = !joyOn;
      joyBtn.setAttribute("aria-disabled", String(!joyOn));
      joyBtn.classList.toggle("is-mode-disabled", !joyOn);
    }
    if (canvas) {
      if (!isWc3MouseEnabled(controlMode)) {
        canvas.style.cursor = "";
      } else if (!canvas.style.cursor) {
        canvas.style.cursor = WC3_CURSORS.default;
      }
    }
  }
  function setControlMode(nextMode: string, announce = false) {
    const prev = controlMode;
    controlMode = normalizeControlMode(nextMode);
    saveControlMode(controlMode);
    if (!isTouchJoystickEnabled(controlMode)) {
      releaseJoystick();
    }
    if (!isWc3MouseEnabled(controlMode)) {
      resetMouseControlState(S);
      (["s1", "s2"] as const).forEach((s) => {
        const b = document.getElementById(`btn-${s}`);
        if (b) { b.classList.remove("is-armed"); b.setAttribute("aria-pressed", "false"); }
      });
    }
    syncControlModeUi();
    if (announce && prev !== controlMode) {
      showAnnouncer(`${t("controlModeSwitched")} ${getControlModeShortLabel(controlMode, lang === "zh" ? "zh" : "en")}`);
    }
  }
  let orientationMode = "auto"; // auto | portrait | landscape
  let selectedStatusSkillId = "frost_slow";
  try {
    const savedSt = localStorage.getItem("kai_mlbb_status_skill");
    if (savedSt && STATUS_SKILLS?.some((s: any) => s.id === savedSt)) selectedStatusSkillId = savedSt;
  } catch (_) {}
  let selectedS1SkillId = "default";
  let selectedS2SkillId = "default";
  try {
    const savedS1 = localStorage.getItem("kai_mlbb_s1_loadout");
    if (savedS1 && S1_LOADOUT_SKILLS.some((s) => s.id === savedS1)) selectedS1SkillId = savedS1;
    const savedS2 = localStorage.getItem("kai_mlbb_s2_loadout");
    if (savedS2 && S2_LOADOUT_SKILLS.some((s) => s.id === savedS2)) selectedS2SkillId = savedS2;
  } catch (_) {}
  let selectedSpellId = "flicker";
  let selectedDiffId = "balanced";
  let selectedMatchMode = "2v4_squad";
  let selectedHeroKey = "kai";
  let selectedPartnerKey = "sage";
  const PARALLEL_ROTATION = ["frost", "clockwork", "solar"];
  let activeShopTab = "relics"; // relics | skills | boosts
  let targetLock = "auto";
  let renderSkillsGuideRef: (() => void) | null = null;
  let renderKeybindsRef: (() => void) | null = null;
  let openKeybindsRef: ((returnTo: "pause" | "start" | "shop") => void) | null = null;
  let rafId: number | null = null;
  let lastTs = 0;
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  let announcerTimer: ReturnType<typeof setTimeout> | null = null;
  let orientResizeTimer: ReturnType<typeof setTimeout> | null = null;

  const joy: { active: boolean; pointerId: number | null; originX: number; originY: number; vx: number; vy: number; coyote: number } = { active: false, pointerId: null, originX: 72, originY: 72, vx: 0, vy: 0, coyote: 0 };
  const aim: { active: boolean; pointerId: number | null; skill: string | null; dx: number; dy: number; canceled: boolean } = { active: false, pointerId: null, skill: null, dx: 1, dy: 0, canceled: false };
  const ambientMotes = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % WORLD.W,
    y: (i * 61) % WORLD.H,
    spd: 14 + (i % 5) * 6,
    phase: i * 0.7,
    size: 2.5 + (i % 3) * 1.4
  }));

  const LEGACY_MAP_ALIAS: Record<string, string> = {
    royal_causeway: "royal_causeway_modular",
    royal_causeway_elegance: "royal_causeway_modular",
    sanctuary_valley: "sanctuary_valley_modular",
    sanctuary_valley_elegance: "sanctuary_valley_modular",
    luminous_mire_elegance: "luminous_mire_modular",
    sakura_lotus_shrine: "sakura_shrine_modular",
    sakura_shrine_elegance: "sakura_shrine_modular",
  };
  let lastHeroFactionKey = "kai";
  let lastVoidFactionKey = "bug_king";

  function isVoidFactionHero(heroKey: string): boolean {
    return heroKey === "bug_king" || (typeof heroKey === "string" && heroKey.endsWith("_king"));
  }

  function buildWorldForFaction(mapId: string, heroKey: string): any {
    const baseMap = MAPS[mapId] || MAPS.royal_causeway_modular;
    const isVoid = isVoidFactionHero(heroKey);
    if (!isVoid) {
      return {
        ...baseMap,
        HEART: structuredClone(baseMap.HEART),
        RIFT: structuredClone(baseMap.RIFT),
        ALLIED_TOWERS: structuredClone(baseMap.ALLIED_TOWERS || []),
        ENEMY_TOWERS: structuredClone(baseMap.ENEMY_TOWERS || []),
        SHOP_ZONE: structuredClone(baseMap.SHOP_ZONE),
        ADV_DIR: 1,
        PLAYER_FACTION: "hero",
      };
    }
    const swappedHeart = structuredClone(baseMap.RIFT);
    const swappedRift = structuredClone(baseMap.HEART);
    const alliedTowers = structuredClone(baseMap.ENEMY_TOWERS || []);
    const enemyTowers = structuredClone(baseMap.ALLIED_TOWERS || []);
    // Preserve map difficulty parity on asymmetric AI-advantage maps (e.g. Sakura Shrine):
    // Player base keeps standard Heart HP while AI Sanctuary keeps fortified Rift HP & tower scaling.
    if (baseMap.aiAdvantage && baseMap.aiAdvantage.enabled) {
      swappedHeart.maxHp = baseMap.HEART.maxHp;
      swappedRift.maxHp = baseMap.RIFT.maxHp;
      alliedTowers.forEach((tw: any) => {
        tw.maxHp = Math.round(tw.maxHp * 0.88);
        tw.atk = Math.round(tw.atk * 0.94);
      });
      enemyTowers.forEach((tw: any) => {
        tw.maxHp = Math.round(tw.maxHp * 1.15);
        tw.atk = Math.round(tw.atk * 1.08);
      });
    }
    const shopZone = {
      ...(baseMap.SHOP_ZONE || { r: 165 }),
      x: clamp(swappedHeart.x - 140, 200, baseMap.W - 200),
      y: clamp(swappedHeart.y - 110, 180, baseMap.H - 180),
    };
    return {
      ...baseMap,
      HEART: swappedHeart,
      RIFT: swappedRift,
      ALLIED_TOWERS: alliedTowers,
      ENEMY_TOWERS: enemyTowers,
      SHOP_ZONE: shopZone,
      ADV_DIR: -1,
      PLAYER_FACTION: "void",
    };
  }

  function selectMap(rawMapId: string) {
    const mapId = LEGACY_MAP_ALIAS[rawMapId] || rawMapId;
    if (!MAPS || !MAPS[mapId]) return;
    resetFogCache();
    resetStatusCardTrayCache();
    evictTilemapCache(mapId);
    selectedMapId = mapId;
    WORLD = buildWorldForFaction(mapId, selectedHeroKey);
    if (AUDIO && typeof AUDIO.setBiome === "function") AUDIO.setBiome(mapId);
    if (!userSetZoom) baseZoom = getDefaultViewportZoom();
    if (typeof invalidateMinimapCache === "function") invalidateMinimapCache();
    if (TERRAIN && typeof TERRAIN.setActiveMap === "function") TERRAIN.setActiveMap(mapId);
    if (TERRAIN && typeof TERRAIN.setActiveFaction === "function") TERRAIN.setActiveFaction(WORLD.PLAYER_FACTION || "hero", WORLD.ADV_DIR ?? 1);
    loadMapExclusiveAssets(mapId, IMGS, ASSETS as Record<string, string>);
    ambientMotes.forEach((m, i) => {
      m.x = (i * 131) % WORLD.W;
      m.y = (i * 89) % WORLD.H;
    });
    updateZoomButtons();
    const mb = document.getElementById("minimap-badge");
    if (mb && WORLD.minimapLabel) mb.textContent = WORLD.minimapLabel[lang] || WORLD.minimapLabel.en;
    syncStartButtonLabel();
  }

  const ZOOM_LEVELS = [1.0, 0.85, 0.65, 0.5];
  function getZoomLabel(z: number): string {
    if (z <= 0.55) return "0.5×";
    if (z <= 0.72) return "0.65×";
    if (z < 0.95) return "0.85×";
    return "1.0×";
  }
  function getZoomShortLabel(z: number): string {
    if (z <= 0.55) return "0.5×";
    if (z <= 0.72) return "0.65×";
    if (z < 0.95) return "0.85×";
    return "1×";
  }
  function updateZoomButtons() {
    const isZoomedOut = baseZoom < 0.95;
    const bq = document.getElementById("btn-zoom-quick");
    if (bq) { bq.textContent = getZoomShortLabel(baseZoom); bq.setAttribute("aria-pressed", String(isZoomedOut)); }
    const bp = document.getElementById("btn-zoom-pause");
    if (bp) {
      const prefix = lang === "zh" ? "鏡頭：" : "Camera: ";
      bp.textContent = `${prefix}${getZoomLabel(baseZoom)}`;
      bp.setAttribute("aria-pressed", String(isZoomedOut));
    }
  }

  function getCoverFloor(): number {
    const vw = Math.max(1, (canvas && canvas.clientWidth) || window.innerWidth || 1280);
    const vh = Math.max(1, (canvas && canvas.clientHeight) || window.innerHeight || 720);
    return Math.min(1.0, Math.max(vw / Math.max(1, WORLD.W), vh / Math.max(1, WORLD.H)));
  }

  function setCameraZoom(z: number) {
    if (!Number.isFinite(z)) return;
    userSetZoom = true;
    const minZ = Math.max(0.5, getCoverFloor());
    baseZoom = clamp(Number(z.toFixed(2)), minZ, 1.0);
    updateZoomButtons();
    if (S && S.kai) addPopup(S.kai.x, S.kai.y - 68, getZoomLabel(baseZoom), "#7dd3fc");
  }

  function toggleCameraZoom() {
    userSetZoom = true;
    const minZ = Math.max(0.5, getCoverFloor());
    const allowed = ZOOM_LEVELS.filter((lv) => lv >= minZ - 0.02);
    const levels = allowed.length > 0 ? allowed : [Math.min(1.0, Number(minZ.toFixed(2)))];
    let nextIdx = 0;
    for (let i = 0; i < levels.length; i++) {
      if (baseZoom > levels[i] + 0.04) {
        nextIdx = i;
        break;
      }
      if (Math.abs(baseZoom - levels[i]) <= 0.04) {
        nextIdx = (i + 1) % levels.length;
        break;
      }
    }
    baseZoom = Math.max(minZ, levels[nextIdx]);
    updateZoomButtons();
    if (S && S.kai) addPopup(S.kai.x, S.kai.y - 68, getZoomLabel(baseZoom), "#7dd3fc");
  }

  let S: GameState = null!;

  function t(key: string): string {
    return (UI[lang] && UI[lang][key]) || UI.en[key] || key;
  }

  let _tier1ReadyResolve: (() => void) | null = null;
  const readyPromise = new Promise<void>((resolve) => {
    _tier1ReadyResolve = resolve;
  });

  function updateMatchLoaderUi(show: boolean, pct = 0, label = "") {
    const el = document.getElementById("match-loader");
    if (!el) return;
    if (!show) {
      el.classList.remove("open");
      el.setAttribute("hidden", "");
      return;
    }
    el.removeAttribute("hidden");
    el.classList.add("open");
    const fill = document.getElementById("match-loader-fill");
    const text = document.getElementById("match-loader-status");
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
    if (text && label) text.textContent = label;
  }

  function loadImages() {
    // Stage 1 (v8.57.0): Preload & decode ONLY T1 Critical Boot Pack (21 WebP, ~1.48 MB)
    const assetsMap = ASSETS as Record<string, string>;
    void preloadTier1Critical(IMGS, assetsMap, (prog) => {
      const fill = document.getElementById("boot-loader-fill");
      const text = document.getElementById("boot-loader-status");
      const pct = 58 + Math.round(prog.ratio * 42);
      if (fill) fill.style.width = `${Math.min(100, pct)}%`;
      if (text) text.textContent = `Caching critical assets (${prog.loaded}/${prog.total})…`;
    }).finally(() => {
      if (_tier1ReadyResolve) {
        _tier1ReadyResolve();
        _tier1ReadyResolve = null;
      }
    });
  }


  function getDiff() {
    return DIFFICULTIES.find((d: DifficultyDef) => d.id === selectedDiffId) || DIFFICULTIES[1];
  }


  function getBannerCtx() {
    return {
      S, ASSETS, PARALLEL_KINGS, lang, calmMode, AUDIO, t,
      addShockwave, spawnParticles, spawnButterfly,
      onUltStart: () => {
        if (!calmMode && S) {
          triggerHitStop(S, 0.055, calmMode);
          S.camera.zoomTarget = 1.06;
          S.camera.zoomTimer = 0.55;
        }
      },
      onClash: (mode: any) => {
        const isCoop = mode === "coop";
        if (!calmMode && S) {
          triggerHitStop(S, 0.055, calmMode);
          S.camera.zoomTarget = 1.08;
          S.camera.zoomTimer = 0.72;
          S.camera.shake = Math.max(S.camera.shake || 0, isCoop ? 7 : 9);
        }
        if (isCoop) {
          S.kai.shield = (S.kai.shield || 0) + 100;
          (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).forEach((ap: any) => {
            if (ap && ap.respawnTimer <= 0) ap.shield = (ap.shield || 0) + 100;
          });
          addComicCallout(S.kai.x, S.kai.y - 84, t("comicTwinBloom"), "#5eead4", "#065f46", 1.3);
          triggerComicEdge("#34d399", 0.45);
          addPopup(S.kai.x, S.kai.y - 60, "+100 SHIELD", "#5eead4");
        } else {
          const aliveBosses = (S.enemyHeroes || [S.rival]).filter((rv: any) => rv && rv.respawnTimer <= 0);
          aliveBosses.sort((a: any, b: any) => Math.hypot(a.x - S.kai.x, a.y - S.kai.y) - Math.hypot(b.x - S.kai.x, b.y - S.kai.y));
          const targetBoss = (S._lastClashBoss && S._lastClashBoss.respawnTimer <= 0) ? S._lastClashBoss : (aliveBosses[0] || null);
          S.clashState = { active: true, timer: 1.75, maxTimer: 1.75, hits: 0, target: targetBoss };
          addComicCallout(S.kai.x, S.kai.y - 84, t("comicClash"), "#fde047", "#dc2626", 1.3);
          triggerComicEdge("#f97316", 0.50);
          addPopup(S.kai.x, S.kai.y - 60, t("ultClash"), "#fde047");
        }
      }
    };
  }
  function showBossIntroBanner(variantKey: string) {
    if (BANNERS) BANNERS.showBossIntroBanner(variantKey, getBannerCtx());
  }
  function showUltComicBanner(profileKey: string) {
    if (BANNERS) BANNERS.showUltComicBanner(profileKey, getBannerCtx());
  }
  function triggerMultiKillFx(count: number, fxX: number, fxY: number, bonusXp?: number) {
    if (BANNERS) BANNERS.triggerMultiKillFx(count, fxX, fxY, getBannerCtx(), bonusXp);
  }

  function createParallelRival(variantKey: string, diff: any, level = 1, slotId = 99998, hpScale = 1.0, laneSign = 1): any {
    const pk = PARALLEL_KINGS[variantKey] || PARALLEL_KINGS.frost;
    const lvlScale = Math.max(0, level - 1);
    const mapAdv = getMapAiAdv();
    const baseMaxHp = Math.round((1320 * pk.hpMult + lvlScale * 125) * diff.multHp * hpScale * mapAdv.hpMult);
    const maxHp = Math.max(100, Math.round(baseMaxHp * getAiHpMult()));
    const atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * mapAdv.atkMult);
    const offsetY = pk.laneOffsetY * laneSign;
    const advDir = WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1);
    return {
      id: slotId,
      hpScale,
      laneSign,
      isParallel: true,
      variantKey: pk.key,
      imgKey: pk.imgKey,
      nativeFacing: pk.nativeFacing || 1,
      color: pk.color,
      aura: pk.aura,
      engageSlot: "kai",
      laneOffsetY: offsetY,
      x: WORLD.RIFT.x - (slotId === 99997 ? 355 : 320) * advDir,
      y: clamp(WORLD.LANE_Y + offsetY, 260, WORLD.H - 220),
      vx: 0, vy: 0,
      facing: -advDir,
      r: 27,
      level, xp: 0, nextXp: 130 + lvlScale * 48,
      relicsOwned: 0, relics: [], shards: 60,
      hp: maxHp, maxHp, baseMaxHp, deaths: 0, killStreak: 0, deathStreak: 0,
      mp: 240, maxMp: 240, mpRegen: 8.0,
      atk, speed: Math.round(pk.speed * mapAdv.spdMult), cdMult: 1.0,
      attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0,
      statuses: {}, freezeImmuneTimer: 0, reactionCd: 0, meleeResist: 0, skillResist: 0, lifesteal: 0,
      atkCd: 0, s1Cd: 3.5, s2Cd: 7.5, ultCd: 16.0,
      dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0, lotusMarkTimer: 0,
      recallTimer: 0, respawnTimer: 0,
      retreating: false, slowTimer: 0, stunTimer: 0, flashTimer: 0,
      aiState: "PUSH", aiStateTimer: 0, aiTargetKind: "lane",
      inBush: false, stealthRevealT: 0,
      animT: 0, smoothTilt: 0
    };
  }

  function createSanctuaryParallelRival(heroKey: string, diff: any, level: number, slotId: number, hpScale = 1.0, laneSign = 1): any {
    const map: Record<string, any> = {
      sage: { key: "sage", imgKey: "lotusSage", portraitKey: "portraitSage", color: "#2dd4bf", aura: "rgba(45, 212, 191, 0.82)", name: { en: "Sage Lin", zh: "蓮竹行者·林" }, speed: 204, hpMult: 1.02, atkMult: 0.96, laneOffsetY: 96, variantKey: "frost" },
      ironwood: { key: "ironwood", imgKey: "ironwoodTank", portraitKey: "portraitIronwood", color: "#f59e0b", aura: "rgba(245, 158, 11, 0.85)", name: { en: "Ironwood", zh: "鐵木先鋒" }, speed: 196, hpMult: 1.24, atkMult: 0.94, laneOffsetY: -96, variantKey: "clockwork" },
      sunpetal: { key: "sunpetal", imgKey: "sunpetalArcher", portraitKey: "portraitSunpetal", color: "#fb7185", aura: "rgba(251, 113, 133, 0.84)", name: { en: "Sunpetal", zh: "日瓣射手" }, speed: 214, hpMult: 0.92, atkMult: 1.12, laneOffsetY: 64, variantKey: "solar" },
    };
    const spec = map[heroKey] || map.sage;
    const base = createParallelRival(spec.variantKey, diff, level, slotId, hpScale, laneSign);
    const mapAdv = getMapAiAdv();
    const baseMaxHp = Math.round(1320 * spec.hpMult * diff.multHp * hpScale * mapAdv.hpMult);
    const maxHp = Math.max(100, Math.round(baseMaxHp * getAiHpMult()));
    return {
      ...base,
      isSanctuaryHero: true,
      heroKey: spec.key,
      variantKey: spec.key,
      imgKey: spec.imgKey,
      portraitKey: spec.portraitKey,
      nativeFacing: 1,
      color: spec.color,
      aura: spec.aura,
      name: spec.name,
      hp: maxHp,
      maxHp,
      baseMaxHp,
      speed: Math.round(spec.speed * mapAdv.spdMult),
      atk: Math.round(44 * spec.atkMult * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * mapAdv.atkMult),
    };
  }

  function buildEnemyParallelList(diff: any, isVoidTeam = false): any[] {
    if (isVoidTeam) {
      const heroPool = ["sage", "ironwood", "sunpetal", "sage", "ironwood", "sunpetal"];
      const modeSpecs: Record<string, [number, number][]> = {
        "1v2_frost": [[1.0, 1]],
        "1v2_clockwork": [[1.0, 1]],
        "1v2_solar": [[1.0, 1]],
        "1v2_trio": [[1.0, 1]],
        "1v3_gauntlet": [[0.82, 1], [0.82, -1]],
        "2v4_squad": [[0.76, 1], [0.76, -1], [0.76, 0.65]],
        "2v5_legend": [[0.70, 1], [0.70, -1], [0.70, 0.65], [0.70, -0.65]],
        "3v5_vanguard": [[0.78, 1], [0.78, -1], [0.78, 0.65], [0.78, -0.65]],
        "4v5_sanctuary": [[0.88, 1], [0.88, -1], [0.88, 0.65], [0.88, -0.65]],
        "2v7_swarm": [[0.66, 1], [0.66, -1], [0.66, 0.65], [0.66, -0.65], [0.66, 0.9], [0.66, -0.9]],
        "4v7_omega": [[0.80, 1], [0.80, -1], [0.80, 0.65], [0.80, -0.65], [0.80, 0.9], [0.80, -0.9]],
      };
      const rows = modeSpecs[selectedMatchMode] || [];
      return rows.map(([sc, sign], idx) =>
        createSanctuaryParallelRival(heroPool[idx % heroPool.length], diff, 1, 99998 - idx, sc, sign)
      );
    }
    if (selectedMatchMode === "1v2_frost") return [createParallelRival("frost", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_clockwork") return [createParallelRival("clockwork", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_solar") return [createParallelRival("solar", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_trio") return [createParallelRival("frost", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v3_gauntlet") return [
      createParallelRival("frost", diff, 1, 99998, 0.82, 1),
      createParallelRival("solar", diff, 1, 99997, 0.82, -1)
    ];
    if (selectedMatchMode === "2v4_squad") return [
      createParallelRival("frost", diff, 1, 99998, 0.76, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.76, -1),
      createParallelRival("solar", diff, 1, 99996, 0.76, 0.65)
    ];
    if (selectedMatchMode === "2v5_legend") return [
      createParallelRival("frost", diff, 1, 99998, 0.70, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.70, -1),
      createParallelRival("solar", diff, 1, 99996, 0.70, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.70, -0.65)
    ];
    if (selectedMatchMode === "3v5_vanguard") return [
      createParallelRival("frost", diff, 1, 99998, 0.78, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.78, -1),
      createParallelRival("solar", diff, 1, 99996, 0.78, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.78, -0.65)
    ];
    if (selectedMatchMode === "4v5_sanctuary") return [
      createParallelRival("frost", diff, 1, 99998, 0.88, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.88, -1),
      createParallelRival("solar", diff, 1, 99996, 0.88, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.88, -0.65)
    ];
    if (selectedMatchMode === "2v7_swarm") return [
      createParallelRival("frost", diff, 1, 99998, 0.66, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.66, -1),
      createParallelRival("solar", diff, 1, 99996, 0.66, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.66, -0.65),
      createParallelRival("venom", diff, 1, 99994, 0.66, 0.9),
      createParallelRival("storm", diff, 1, 99993, 0.66, -0.9)
    ];
    if (selectedMatchMode === "4v7_omega") return [
      createParallelRival("frost", diff, 1, 99998, 0.80, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.80, -1),
      createParallelRival("solar", diff, 1, 99996, 0.80, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.80, -0.65),
      createParallelRival("venom", diff, 1, 99994, 0.80, 0.9),
      createParallelRival("storm", diff, 1, 99993, 0.80, -0.9)
    ];
    return [];
  }

  function createInitialState(): any {
    const diff = getDiff();
    const isVoidTeam = isVoidFactionHero(selectedHeroKey);
    WORLD = buildWorldForFaction(selectedMapId, selectedHeroKey);
    const advDir = WORLD.ADV_DIR ?? 1;
    const allyTowers = structuredClone(WORLD.ALLIED_TOWERS).map((tw: any) => ({
      ...tw, team: "ally", hp: tw.maxHp, baseAtk: tw.atk ?? null, baseCd: tw.cd ?? null, cd: 0, range: tw.range ?? 305, shield: 0, lockTarget: null, ramp: 0
    }));
    const enemyTowers = structuredClone(WORLD.ENEMY_TOWERS).map((tw: any) => ({
      ...tw, team: "enemy", hp: tw.maxHp, baseAtk: tw.atk ?? null, baseCd: tw.cd ?? null, cd: 0, range: tw.range ?? 305, shield: 0, lockTarget: null, ramp: 0
    }));
    const rivalScale = selectedMatchMode === "4v5_sanctuary" ? 0.88
      : (selectedMatchMode === "4v7_omega" ? 0.80
      : (selectedMatchMode === "3v5_vanguard" ? 0.78
      : (selectedMatchMode === "2v4_squad" ? 0.76
      : (selectedMatchMode === "2v5_legend" ? 0.70
      : (selectedMatchMode === "2v7_swarm" ? 0.66 : 1.0)))));
    const parallels = buildEnemyParallelList(diff, isVoidTeam);
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    if (lanes.length > 1) {
      parallels.forEach((rv, idx) => {
        rv.laneIndex = (idx + 1) % lanes.length;
        rv.y = clamp(lanes[rv.laneIndex] + (rv.laneOffsetY * 0.3), 240, WORLD.H - 220);
      });
    }
    const heroDefs: any[] = (window.KaiMLBB.DATA && window.KaiMLBB.DATA.PLAYABLE_HEROES) || [];
    const chosenHero = heroDefs.find((h: any) => h.key === selectedHeroKey) || heroDefs[0] || {
      key: "kai", imgKey: "kai", portraitKey: "portraitKai", color: "#34d399",
      name: { en: "Hero Kai", zh: "小凱英雄" }, hp: 1240, mp: 260, atk: 54, speed: 214, atkRange: 105, mpRegen: 8
    };
    const allyPartners = (SQUAD && typeof SQUAD.createAllySquad === "function")
      ? SQUAD.createAllySquad(selectedMatchMode, WORLD, diff, selectedPartnerKey, chosenHero.key)
      : [];
    const allyPartner = allyPartners[0] || null;
    const mapAdv = getMapAiAdv();
    const rivalBaseMaxHp = Math.round(1380 * diff.multHp * rivalScale * mapAdv.hpMult);
    const rivalMaxHp = Math.max(100, Math.round(rivalBaseMaxHp * getAiHpMult()));
    if (TERRAIN && typeof TERRAIN.setActiveMap === "function") TERRAIN.setActiveMap(selectedMapId);
    if (TERRAIN && typeof TERRAIN.setActiveFaction === "function") TERRAIN.setActiveFaction(WORLD.PLAYER_FACTION || "hero", WORLD.ADV_DIR ?? 1);
    const state: any = {
      playerFaction: isVoidTeam ? "void" : "hero",
      running: false,
      paused: false,
      ended: false,
      _appliedAiHpPct: aiHpPct,
      aiProfile,
      preBattleTimer: PRE_BATTLE_DURATION,
      time: 0,
      hitStop: 0,
      waveTimer: 16.5,
      colossusTimer: 22,
      kaiKills: 0, multiKillCount: 0, multiKillTimer: 0, multiKillFlash: 0, multiKillFlashCol: "#fde047",
      aiMultiKillCount: 0, aiMultiKillTimer: 0,
      rivalKills: 0,
      purifiedTotal: 0,
      minionsCleared: 0,
      lastHits: 0,
      towerDamageDealt: 0,
      neutralsCleared: 0,
      secretsClaimed: 0,
      bossPurifications: { void: 0, frost: 0, clockwork: 0, solar: 0, phantom: 0, venom: 0, storm: 0 },
      aiStateTime: { HUNT: 0, PUSH: 0, OBJECTIVE: 0, DEFEND: 0, RETREAT: 0 },
      partnerAssists: 0,
      partnerUpgradeTier: 0,
      duoSynergy: 60,
      duoCd: 0,
      lastVictory: false,
      sunlitFrontX: WORLD.W * 0.48,
      unlockedAphorisms: [],
      nextId: 1,
      waveCount: 0,
      heart: { ...structuredClone(WORLD.HEART), team: "ally", hp: WORLD.HEART.maxHp, cd: 0, range: 390, ramp: 0, lockTarget: null, beamTimer: 0, beamX: 0, beamY: 0 },
      rift: { ...structuredClone(WORLD.RIFT), team: "enemy", hp: WORLD.RIFT.maxHp, cd: 0, range: 390, ramp: 0, lockTarget: null, beamTimer: 0, beamX: 0, beamY: 0 },
      towers: [...allyTowers, ...enemyTowers],
      kai: {
        heroKey: chosenHero.key,
        variantKey: chosenHero.variantKey || chosenHero.key,
        imgKey: chosenHero.imgKey,
        portraitKey: chosenHero.portraitKey,
        heroColor: chosenHero.color,
        heroName: chosenHero.name,
        atkRange: chosenHero.atkRange || 105,
        x: WORLD.HEART.x + 215 * advDir,
        y: WORLD.LANE_Y,
        vx: 0, vy: 0,
        facing: advDir,
        r: chosenHero.key === "ironwood" ? 25 : 22,
        level: 1, xp: 0, nextXp: 130,
        hp: chosenHero.hp || 1240, maxHp: chosenHero.hp || 1240,
        mp: chosenHero.mp || 260, maxMp: chosenHero.mp || 260, mpRegen: chosenHero.mpRegen || 8,
        shield: 0,
        atk: chosenHero.atk || 54,
        atkCd: 0, atkCdMult: 1,
        cdMult: 1,
        speed: chosenHero.speed || 214,
        shards: 60,
        relics: [],
        itemCds: {},
        inventory: [null, null, null, null, null, null],
        poisonMelee: false,
        speedBuffT: 0, vitBuffT: 0, manaBuffT: 0, hasteTimer: 0, wardTimer: 0,
        attackAnimT: 0, castAnimT: 0, hitAnimT: 0, spinAnimT: 0, swingAng: 0,
        statuses: {}, freezeImmuneTimer: 0, reactionCd: 0,
        skillRanks: { s1: 1, s2: 1, ult: 1 },
        passiveStacks: 0,
        resonance: 20,      // 0..100% Kindness Resonance
        overdriveTimer: 0,  // 10s Radiant Blooming Overdrive!
        cds: { s1: 0, s2: 0, ult: 0, spell: 0, regen: 0, recall: 0, statusHex: 0 },
        ultTimer: 0,
        ultTickCd: 0,
        s2PendingBloom: null,
        parryWindow: 0,
        _parriedThisDash: false,
        bufferedAction: null,
        bufferTimer: 0,
        dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0,
        recallTimer: 0,
        revitalizeTimer: 0, revX: 0, revY: 0,
        blessingTimer: 0,
        respawnTimer: 0,
        deaths: 0, killStreak: 0, deathStreak: 0,
        inBush: false, stealthRevealT: 0,
        animT: 0
      },
      rival: {
        id: 99999,
        x: WORLD.RIFT.x - 280 * advDir,
        y: WORLD.LANE_Y,
        vx: 0, vy: 0,
        facing: -advDir,
        r: isVoidTeam ? 24 : 28,
        level: 1, xp: 0, nextXp: 130, relicsOwned: 0,
        relics: [],
        shards: 60,
        hp: rivalMaxHp,
        maxHp: rivalMaxHp,
        baseMaxHp: rivalBaseMaxHp,
        mp: 240, maxMp: 240, mpRegen: 7.5,
        atk: Math.round(46 * diff.multAtk * (rivalScale < 1 ? 0.90 : 1.0) * mapAdv.atkMult),
        speed: Math.round(196 * mapAdv.spdMult),
        cdMult: 1.0,
        isSanctuaryHero: isVoidTeam,
        heroKey: isVoidTeam ? "kai" : "bug_king",
        imgKey: isVoidTeam ? "kai" : "bugKing",
        portraitKey: isVoidTeam ? "portraitKai" : "portraitVoid",
        color: isVoidTeam ? "#34d399" : "#ec4899",
        name: isVoidTeam ? { en: "Hero Kai", zh: "小凱英雄" } : undefined,
        variantKey: isVoidTeam ? "kai" : "void",
        engageSlot: "kai",
        attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0,
        statuses: {}, freezeImmuneTimer: 0, reactionCd: 0,
        meleeResist: 0,
        skillResist: 0,
        lifesteal: 0,
        atkCd: 0, s1Cd: 2.5, s2Cd: 6.0, ultCd: 14.0,
        dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0,
        recallTimer: 0,
        respawnTimer: 0,
        deaths: 0,
        killStreak: 0,
        deathStreak: 0,
        retreating: false,
        slowTimer: 0,
        stunTimer: 0,
        lotusMarkTimer: 0,
        flashTimer: 0,
        aiState: "PUSH", aiStateTimer: 0, aiTargetKind: "lane",
        inBush: false, stealthRevealT: 0,
        animT: 0
      },
      rival2: parallels[0] || null,
      rival3: parallels[1] || null,
      parallelRivals: parallels,
      allyPartner,
      allyPartners,
      allyHeroes: [],
      enemyHeroes: [],
      parallelRotIdx: 0,
      allies: [],
      enemies: [],
      neutrals: (WORLD.NEUTRAL_CAMPS || []).flatMap((c: any, campIdx: number) => {
        const biomeRow = selectedMapId === "sanctuary_valley_modular" ? 1
          : selectedMapId === "luminous_mire_modular" ? 2
          : selectedMapId === "sakura_shrine_modular" ? 3 : 0;
        const biomeNames = [
          { en: "Sun-Scarab", zh: "聖陽石甲蟲" },
          { en: "Crystal Elk", zh: "翠晶靈鹿" },
          { en: "Wisp Frog", zh: "幽光沼蛙" },
          { en: "Origami Tanuki", zh: "櫻紙狸貓" }
        ][biomeRow];
        if (c.buff === "jackpot") {
          return [{
            ...c, homeX: c.x, homeY: c.y, r: 26, hp: c.maxHp, aggro: null,
            packLevel: 4, packRole: "Treasure", isAlpha: true, packScale: 1.0, habitatId: `hab_${campIdx}`,
            useBiomeHabitatSheet: false, biomeRow,
            respawnTimer: 0, atkCd: 0, slowTimer: 0, flashTimer: 0, animT: Math.random() * 4, statuses: {}
          }];
        }
        // Multi-Level Habitat Packs: Starter habitats [Lv.1, Lv.3, Lv.5] vs Deep habitats [Lv.4, Lv.7, Lv.9]
        const isDeep = campIdx % 2 === 1;
        const members = isDeep
          ? [
              { lv: 4, role: "Guard", scale: 0.84, hpMult: 0.72, atkMult: 0.78, xpMult: 0.72, goldMult: 0.72, dx: -38, dy: 22, alpha: false },
              { lv: 7, role: "Elite", scale: 1.02, hpMult: 1.05, atkMult: 1.04, xpMult: 1.05, goldMult: 1.05, dx: 38, dy: 20, alpha: false },
              { lv: 9, role: "Alpha", scale: 1.24, hpMult: 1.48, atkMult: 1.28, xpMult: 1.45, goldMult: 1.45, dx: 0, dy: -16, alpha: true },
            ]
          : [
              { lv: 1, role: "Scout", scale: 0.76, hpMult: 0.56, atkMult: 0.65, xpMult: 0.60, goldMult: 0.60, dx: -36, dy: 22, alpha: false },
              { lv: 3, role: "Veteran", scale: 0.94, hpMult: 0.86, atkMult: 0.88, xpMult: 0.88, goldMult: 0.88, dx: 36, dy: 20, alpha: false },
              { lv: 5, role: "Alpha", scale: 1.16, hpMult: 1.24, atkMult: 1.12, xpMult: 1.25, goldMult: 1.25, dx: 0, dy: -14, alpha: true },
            ];
        const useBiomeSheet = campIdx % 2 === 0;
        return members.map((m, mi) => {
          const mx = c.x + m.dx;
          const my = c.y + m.dy;
          const mMaxHp = Math.round((c.maxHp || 480) * m.hpMult);
          const mAtk = Math.round((c.atk || 26) * m.atkMult);
          const mXp = Math.round((c.xp || 65) * m.xpMult);
          const baseShards = c.shards ?? c.gold ?? 45;
          const mShards = Math.round(baseShards * m.goldMult);
          return {
            ...c,
            id: `${c.id || "camp" + campIdx}_m${mi}`,
            name: useBiomeSheet ? biomeNames : c.name,
            x: mx, y: my, homeX: mx, homeY: my,
            r: Math.round(24 * m.scale),
            maxHp: mMaxHp, hp: mMaxHp, atk: mAtk, xp: mXp, shards: mShards, gold: mShards,
            packLevel: m.lv, packRole: m.role, isAlpha: m.alpha, packScale: m.scale,
            habitatId: `hab_${campIdx}`,
            useBiomeHabitatSheet: useBiomeSheet, biomeRow,
            aggro: null, respawnTimer: 0, atkCd: 0, slowTimer: 0, flashTimer: 0,
            animT: Math.random() * 4, statuses: {}
          };
        });
      }),
      secrets: (WORLD.SECRET_SHRINES || []).map((sc: any) => ({
        ...sc, r: 34, hp: sc.maxHp, discovered: false, claimed: false,
        flashTimer: 0, animT: 0
      })),
      neutralBoss: createNeutralBossState(WORLD.RELIC_BOSS_PIT || { x: WORLD.W * 0.5, y: WORLD.H * 0.78 }, getAiHpMult(), selectedMapId),
      pickups: [],
      projectiles: [],
      telegraphs: [],
      slashes: [],
      afterimages: [],
      statusBursts: [],
      vfxBursts: [],
      voidBursts: [],
      elemBursts: [],
      shockwaves: [],
      particles: [],
      butterflies: [],
      wards: [],
      t2AllyAnnounced: false,
      t2EnemyAnnounced: false,
      popups: [],
      comicCallouts: [],
      comicEdgeFx: null,
      clashState: null,
      pendingCounterUlt: null,
      pendingPartnerUlt: null,
      firstClashDone: false,
      _lastClashBoss: null,
      terrain: TERRAIN ? TERRAIN.createTerrainState() : null,
      camera: { x: 0, y: 0, shake: 0, zoom: 1, zoomTarget: 1, zoomTimer: 0 }
    };
    state.allyHeroes = [state.kai, ...state.allyPartners];
    state.enemyHeroes = [state.rival, ...state.parallelRivals];
    return state;
  }

  function releaseJoystick() {
    joy.active = false;
    joy.pointerId = null;
    joy.vx = 0; joy.vy = 0; joy.coyote = 0;
    const knob = document.getElementById("joy-knob")!;
    const base = document.getElementById("joy-base")!;
    if (knob) { knob.style.left = "47px"; knob.style.top = "47px"; }
    if (base) { base.style.left = "12px"; base.style.top = "12px"; }
  }

  function clearInputs() {
    KEYS.clear();
    releaseJoystick();
    aim.active = false; aim.pointerId = null; aim.skill = null;
    const cz = document.getElementById("cancel-cast-zone");
    if (cz) cz.classList.remove("visible", "armed");
    resetMouseControlState(S);
    if (typeof inputControls !== "undefined" && inputControls && typeof inputControls.syncArmedSkillUi === "function") {
      inputControls.syncArmedSkillUi();
    } else {
      (["s1", "s2", "spell"] as const).forEach(s => {
        const b = document.getElementById(`btn-${s}`);
        if (b) { b.classList.remove("is-armed"); b.setAttribute("aria-pressed", "false"); }
      });
      if (canvas) canvas.style.cursor = WC3_CURSORS.default;
    }
  }

  function showAnnouncer(text: string) {
    const el = document.getElementById("announcer-ribbon");
    if (!el) return;
    el.textContent = text;
    el.classList.add("visible");
    if (announcerTimer) if (announcerTimer !== null) { clearTimeout(announcerTimer); announcerTimer = null; }
    announcerTimer = setTimeout(() => el.classList.remove("visible"), 2600);
  }

  function syncAphorismMuteUi() {
    const txtLbl = lang === "zh"
      ? (aphorismMuted ? "🔕 靜思語提示：已靜音" : "🔔 靜思語提示：開啟")
      : (aphorismMuted ? "🔕 Jing Si Toasts: Muted" : "🔔 Jing Si Toasts: On");
    ["btn-aphorism-mute", "btn-aphorism-mute-start"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = txtLbl;
        el.setAttribute("aria-pressed", String(aphorismMuted));
      }
    });
    if (aphorismMuted) {
      const toast = document.getElementById("aphorism-toast");
      if (toast) toast.classList.remove("visible");
    }
  }

  function toggleAphorismMute() {
    aphorismMuted = !aphorismMuted;
    try { localStorage.setItem("kai_aphorism_muted", aphorismMuted ? "1" : "0"); } catch { /* ignore */ }
    syncAphorismMuteUi();
    return aphorismMuted;
  }

  function showAphorismToast(aphKey: string) {
    const aph = APHORISMS.find((a: any) => a.key === aphKey);
    if (!aph) return;
    if (S && !S.unlockedAphorisms.includes(aphKey)) S.unlockedAphorisms.push(aphKey);
    if (aphorismMuted) return;
    const toast = document.getElementById("aphorism-toast");
    if (!toast) return;
    const compactMobile = Math.min(window.innerWidth, window.innerHeight) <= 500;
    const tagEl = toast.querySelector(".toast-tag");
    const quoteEl = toast.querySelector(".toast-quote");
    if (tagEl) tagEl.textContent = aph.tag[lang];
    if (quoteEl) {
      quoteEl.textContent = compactMobile
        ? (lang === "zh" ? aph.zh : aph.en)
        : (lang === "zh" ? `${aph.zh} — ${aph.en}` : `${aph.en} (${aph.zh})`);
    }
    toast.classList.add("visible");
    if (toastTimer) if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null; }
    toastTimer = setTimeout(() => toast.classList.remove("visible"), compactMobile ? 2600 : 5000);
  }

  function addPopup(x: number, y: number, text: string, color = "#fde047") {
    if (S.popups.length > 26) S.popups.shift();
    if (S.popups.length >= 60) S.popups.shift();
    S.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function addShockwave(x: number, y: number, maxR: number, color: string) {
    if (S.shockwaves.length > 18) S.shockwaves.shift();
    if (S.shockwaves.length >= 48) S.shockwaves.shift();
    S.shockwaves.push({ x, y, r: 16, maxR, color, life: 0.42, maxLife: 0.42 });
  }

  function spawnParticles(x: number, y: number, color: string, count: number) {
    const cap = calmMode ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < cap; i++) {
      if (S.particles.length >= MAX_PARTICLES) {
        if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedParticlesTotal++;
        break;
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      S.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 2.5 + Math.random() * 3.5, color,
        life: 0.42 + Math.random() * 0.36, maxLife: 0.78
      });
    }
  }

  function spawnButterfly(x: number, y: number) {
    if (S.butterflies.length > 40) S.butterflies.shift();
    S.butterflies.push({
      x, y, vx: (Math.random() - 0.5) * 48, vy: -36 - Math.random() * 44,
      phase: Math.random() * Math.PI * 2, life: 2.3
    });
  }

  function addComicCallout(x: number, y: number, text: string, fill = "#fde047", stroke = "#090d16", scale = 1.0) {
    if (!S || !S.comicCallouts) return;
    if (S.comicCallouts.length >= 10) S.comicCallouts.shift();
    S.comicCallouts.push({
      x, y, text, fill, stroke, scale,
      tilt: (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.08),
      life: 0.92, maxLife: 0.92
    });
  }

  function triggerComicEdge(color = "#fde047", dur = 0.42) {
    if (!S || calmMode) return;
    S.comicEdgeFx = { timer: dur, maxTimer: dur, color };
  }

  function isUnitAllySide(unit: any): boolean {
    return unit === S.kai || (S.allyPartners && S.allyPartners.includes(unit)) || S.allies.includes(unit);
  }

  function applyDamageToAllyPartner(partner: AllyPartner | null, dmg: number) {
    if (!partner || partner.respawnTimer > 0) return;
    if (partner.statuses && partner.statuses.shred) dmg = Math.round(dmg * 1.18);
    if (partner.statuses && partner.statuses.freeze) {
      dmg = Math.round(dmg * 1.35);
      delete partner.statuses.freeze;
      partner.freezeImmuneTimer = 4.5;
      S.elemBursts.push({ x: partner.x, y: partner.y, row: 0, colOverride: 3, rot: 0, size: 120, life: 0.4, maxLife: 0.4 });
      AUDIO.sfx("shatter");
    }
    if (!Number.isFinite(dmg) || dmg <= 0) return;
    if (S && Array.isArray(S.towers)) {
      const allyAlive = S.towers.filter((tw: any) => tw && tw.team === "ally" && tw.hp > 0).length;
      const enemyAlive = S.towers.filter((tw: any) => tw && tw.team === "enemy" && tw.hp > 0).length;
      const aura = computeTowerDeficitAura(allyAlive, enemyAlive);
      if (aura.allyDamageReduction > 0) dmg = Math.max(1, Math.round(dmg * (1 - aura.allyDamageReduction)));
    }
    let rem = Math.max(1, Math.round(dmg));
    if (partner.shield > 0) {
      const abs = Math.min(partner.shield, rem);
      partner.shield -= abs;
      rem -= abs;
    }
    partner.hp = Math.max(0, partner.hp - rem);
    partner.hitAnimT = 0.14;
    partner.combatTimer = 3.5;
    if (partner.hp <= 0) {
      partner.deaths = (partner.deaths || 0) + 1;
      partner.respawnTimer = computeRespawnSeconds({
        deaths: partner.deaths,
        victimLevel: partner.level || 1,
        avgOpponentLevel: getAverageRivalLevel(S),
        role: "partner",
      });
      partner.statuses = {};
      partner.shield = 0;
      const eHeroes = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival];
      const nearKillers = eHeroes.filter((rvx: any) => rvx && rvx.respawnTimer <= 0 && Math.hypot(rvx.x - partner.x, rvx.y - partner.y) <= 560);
      if (nearKillers.length > 0) {
        nearKillers.sort((a: any, b: any) => Math.hypot(a.x - partner.x, a.y - partner.y) - Math.hypot(b.x - partner.x, b.y - partner.y));
        const killerRef = nearKillers[0];
        S.aiMultiKillCount = (S.aiMultiKillTimer || 0) > 0 ? ((S.aiMultiKillCount || 0) + 1) : 1;
        S.aiMultiKillTimer = 14.0;
        const aiMk = S.aiMultiKillCount;
        const aiXp = Math.round(110 * (1 + 0.5 * (aiMk - 1)));
        awardNearbyRivalsXp(partner.x, partner.y, aiXp, killerRef, Math.round(aiXp * 0.55));
        addPopup(killerRef.x, killerRef.y - 46, `+${aiXp} XP${aiMk >= 2 ? ` (${aiMk}×)` : ""}`, "#f472b6");
      }
      addPopup(partner.x, partner.y - 38, `${t("respawning")} (${Math.ceil(partner.respawnTimer)}s)`, "#fda4af");
    }
  }

  function triggerSteamReaction(unit: any) {
    if (!unit || !S) return;
    if (unit.statuses) delete unit.statuses.burn;
    S.elemBursts.push({ x: unit.x, y: unit.y - 10, row: 3, colOverride: 1, rot: 0, size: 155, life: 0.55, maxLife: 0.55 });
    spawnParticles(unit.x, unit.y - 10, "#e0f2fe", 14);
    addComicCallout(unit.x, unit.y - 62, t("comicSteam"), "#e0f2fe", "#0369a1", 1.08);
    AUDIO.sfx("steam_hiss");
    // Blind opposing units within 130px (-35% outgoing dmg for 2.2s)
    const srcIsAlly = isUnitAllySide(unit);
    const allUnits = [S.kai, ...(S.allyPartners || []), ...(S.enemyHeroes || [S.rival]), ...S.enemies].filter(u => u && u.hp > 0 && (u.respawnTimer || 0) <= 0);
    allUnits.forEach(other => {
      if (isUnitAllySide(other) === srcIsAlly) return;
      if (Math.hypot(other.x - unit.x, other.y - unit.y) <= 130) {
        if (!other.statuses) other.statuses = {};
        other.statuses.blind = { type: "blind", t: 2.2, maxT: 2.2, stacks: 1, fromKai: srcIsAlly };
      }
    });
  }

  function triggerResonantBind(targetUnit: any) {
    if (!targetUnit || targetUnit.hp <= 0 || (targetUnit.lotusMarkTimer || 0) <= 0) return false;
    const k = S.kai;
    targetUnit.lotusMarkTimer = 0;
    const burst = Math.round(k.atk * 0.85);
    const tType = targetUnit.isColossus ? "enemy" : "rival";
    damageTarget({ type: tType, ref: targetUnit, dist: 0 }, burst, true, "skill");
    k.mp = Math.min(k.maxMp, k.mp + 25);
    k.cds.s2 = Math.max(0, k.cds.s2 - 1.5);
    if (S.allyPartner && S.allyPartner.respawnTimer <= 0) {
      S.allyPartner.mp = Math.min(S.allyPartner.maxMp, S.allyPartner.mp + 25);
    }
    S.vfxBursts.push({ x: targetUnit.x, y: targetUnit.y, row: 2, rot: 0, size: 175, life: 0.36, maxLife: 0.36 });
    addShockwave(targetUnit.x, targetUnit.y, 125, "#5eead4");
    addComicCallout(targetUnit.x, targetUnit.y - 72, t("comicBind"), "#5eead4", "#0f766e", 1.15);
    AUDIO.sfx("lotus_pop");
    return true;
  }

  function registerClashHit(isHeavy = false) {
    if (!S || !S.clashState || !S.clashState.active) return;
    S.clashState.hits += isHeavy ? 2 : 1;
    if (S.clashState.hits < 2) return;
    const boss = S.clashState.target;
    S.clashState = null;
    const bx = (boss && boss.respawnTimer <= 0) ? boss.x : S.kai.x + S.kai.facing * 90;
    const by = (boss && boss.respawnTimer <= 0) ? boss.y : S.kai.y;
    const breakDmg = Math.round(S.kai.atk * 1.4);
    getEnemyTargetsInRange(bx, by, 210).forEach(tObj => {
      damageTarget(tObj, breakDmg, true, "ult");
      if (tObj.type === "rival" || tObj.type === "enemy") {
        tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.1);
      }
    });
    S.kai.shield = (S.kai.shield || 0) + 120;
    addResonance(25);
    if (!calmMode) {
      triggerHitStop(S, 0.05, calmMode);
      S.camera.shake = Math.max(S.camera.shake || 0, 10);
    }
    addShockwave(bx, by, 220, "#fde047");
    addShockwave(bx, by, 150, "#34d399");
    S.vfxBursts.push({ x: bx, y: by, row: 2, rot: 0, size: 280, life: 0.45, maxLife: 0.45 });
    spawnParticles(bx, by, "#fde047", 26);
    addComicCallout(bx, by - 78, t("comicClashBreak"), "#fef08a", "#ea580c", 1.45);
    triggerComicEdge("#34d399", 0.42);
    AUDIO.sfx("clash_break");
  }

  function executeBossCounterUlt(rv: RivalHero) {
    if (!rv || rv.respawnTimer > 0 || rv.hp <= 0 || (rv.statuses && rv.statuses.freeze) || (rv.stunTimer || 0) > 0) return;
    const diff = getDiff();
    const k = S.kai;
    rv.mp = Math.max(0, rv.mp - 70);
    rv.ultCd = 20.0 * diff.cdMult * (rv.cdMult || 1.0);
    rv.ultAnimT = 0.56;
    S._lastClashBoss = rv;
    const vKey = rv.variantKey || "void";
    showUltComicBanner(vKey);
    const aimAng = Math.atan2(k.y - rv.y, k.x - rv.x);
    if (vKey === "frost") {
      S.telegraphs.push({ x: rv.x, y: rv.y, r: 215, t: 0.55, maxT: 0.55, dmg: Math.round(rv.atk * 1.95), color: "#38bdf8", kind: "frost", fromRival: true, fromRivalRef: rv, slowOnHit: 2.8, statusType: "chill", statusStacks: 2, hitsAllies: true });
    } else if (vKey === "clockwork") {
      S.telegraphs.push({ x: rv.x, y: rv.y, r: 140, aimAng, t: 0.45, maxT: 0.45, dmg: Math.round(rv.atk * 1.25), color: "#10b981", kind: "clockwork", fromRival: true, fromRivalRef: rv, spawnVolley: true, statusType: "chrono" });
    } else if (vKey === "solar") {
      S.telegraphs.push({ x: clamp(k.x, 140, WORLD.W - 140), y: clamp(k.y, 180, WORLD.H - 160), r: 115, t: 0.72, maxT: 0.72, dmg: Math.round(rv.atk * 1.65), color: "#f97316", kind: "solar", fromRival: true, fromRivalRef: rv, statusType: "burn", hitsAllies: true });
    } else if (vKey === "phantom") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 160, t: 0.85, maxT: 0.85, dmg: Math.round(rv.atk * 1.7), color: "#d946ef", kind: "void", fromRival: true, fromRivalRef: rv, slowOnHit: 2.2, statusType: "poison", statusSilence: 1.0, hitsAllies: true });
    } else if (vKey === "venom") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 195, t: 0.78, maxT: 0.78, dmg: Math.round(rv.atk * 1.78), color: "#84cc16", kind: "venom", fromRival: true, fromRivalRef: rv, statusType: "poison", statusStacks: 2, statusShred: 4.5, hitsAllies: true });
    } else if (vKey === "storm") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 130, t: 0.62, maxT: 0.62, dmg: Math.round(rv.atk * 1.82), color: "#eab308", kind: "storm", fromRival: true, fromRivalRef: rv, statusType: "chrono", statusSilence: 0.85, hitsAllies: true });
      AUDIO.sfx("storm_ult");
      return;
    } else {
      S.telegraphs.push({ x: k.x, y: k.y, r: 118, t: 1.48, maxT: 1.48, dmg: Math.round((130 + rv.level * 12) * diff.multAtk), color: "#ec4899", kind: "void", fromRival: true, fromRivalRef: rv, statusSilence: 1.0, statusShred: 4.0 });
    }
    AUDIO.sfx("void_ult");
  }

  function isKaiAtBaseShop() {
    if (!S || !S.kai) return false;
    const k = S.kai;
    const dShop = Math.hypot(k.x - WORLD.SHOP_ZONE.x, k.y - WORLD.SHOP_ZONE.y);
    const dHeart = Math.hypot(k.x - WORLD.HEART.x, k.y - WORLD.HEART.y);
    return dShop <= WORLD.SHOP_ZONE.r + 30 || dHeart <= 285;
  }

  function gainKaiXp(amount: number) {
    const k = S.kai;
    if (k.level >= 15) return;
    const comebackMult = computeComebackXpMult(k.level || 1, getAverageRivalLevel(S));
    k.xp += Math.round(amount * comebackMult);
    let _kLvlGuard = 0; while (k.xp >= k.nextXp && k.level < 15 && ++_kLvlGuard <= 16) {
      k.xp -= k.nextXp;
      k.level++;
      k.nextXp = Math.round(k.nextXp * 1.24);
      k.maxHp += 125;
      k.hp = Math.min(k.maxHp, k.hp + 165);
      k.maxMp += 24;
      k.mp = Math.min(k.maxMp, k.mp + 45);
      k.mpRegen += 0.6;
      k.atk += 9;
      k.speed += 2.5;
      addPopup(k.x, k.y - 58, `Lv.${k.level} ↑`, "#fde047");
      addShockwave(k.x, k.y, 110, "#fde047");
      spawnParticles(k.x, k.y, "#fde047", 16);
      AUDIO.sfx("buy");
    }
  }

  function rivalBuyCounterRelic(targetRv?: any) {
    const rv = targetRv || S?.rival;
    const k = S?.kai;
    if (!rv || !k) return;
    if (!Array.isArray(rv.relics)) rv.relics = [];
    if (rv.relics.length >= 6) return;
    const available = RIVAL_COUNTER_RELICS.filter((r: any) => !rv.relics.includes(r.id) && rv.shards >= r.cost);
    if (!available.length) return;
    // Adaptive counter-pick scoring based on Kai's equipped relics & skill ranks
    const kaiSkillHeavy = (k.skillRanks.s1 + k.skillRanks.s2 + k.skillRanks.ult >= 5) || k.relics.includes("lotus_dew") || k.relics.includes("bodhi_emblem");
    const kaiMeleeHeavy = k.relics.includes("bamboo_staff") || k.relics.includes("marigold_crown");
    const kaiTanky = k.relics.includes("sunlit_cloak") || k.relics.includes("orchid_charm") || k.maxHp >= 1500;
    const kaiFast = k.relics.includes("marigold_crown");
    available.sort((a: any, b: any) => {
      const score = (r: any) => {
        let sc = 0;
        if (r.counterTag === "skill" && kaiSkillHeavy) sc += 40;
        if (r.counterTag === "melee" && (kaiMeleeHeavy || !kaiSkillHeavy)) sc += 32;
        if (r.counterTag === "tank" && kaiTanky) sc += 36;
        if (r.counterTag === "speed" && kaiFast) sc += 30;
        if (r.counterTag === "mana" && rv.mp < rv.maxMp * 0.45) sc += 38;
        if (r.counterTag === "late" && rv.level >= 7) sc += 45;
        return sc - r.cost * 0.05;
      };
      return score(b) - score(a);
    });
    const pick = available[0];
    rv.shards -= pick.cost;
    rv.relics.push(pick.id);
    rv.relicsOwned = rv.relics.length;
    const preMax = rv.maxHp;
    pick.apply(rv);
    const hpDelta = rv.maxHp - preMax;
    if (hpDelta > 0) {
      rv.baseMaxHp = (rv.baseMaxHp || preMax) + hpDelta;
      rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * getAiHpMult()));
      rv.hp = Math.min(rv.maxHp, rv.hp - hpDelta + Math.round(hpDelta * getAiHpMult()));
    }
    const rName = pick.name[lang] || pick.name.en;
    addPopup(rv.x, rv.y - 72, `${t("rivalForged")} ${rName}!`, "#d8b4fe");
    addShockwave(rv.x, rv.y, 110, "#c084fc");
    showAnnouncer(`${t("rivalForged")} ${rName}!`);
  }

  function gainRivalXp(amount: number, targetRival?: any) {
    const rv = targetRival || S.rival;
    if (!rv || rv.level >= 15) return;
    const diff = getDiff();
    const kaiLv = (S && S.kai && Number.isFinite(S.kai.level)) ? S.kai.level : 1;
    const rivalComebackMult = computeComebackXpMult(rv.level || 1, kaiLv);
    rv.xp += amount * (diff.xpMult || 1.0) * getMapAiAdv().xpMult * rivalComebackMult;
    let _rLvlGuard = 0; while (rv.xp >= rv.nextXp && rv.level < 15 && ++_rLvlGuard <= 16) {
      rv.xp -= rv.nextXp;
      rv.level++;
      rv.nextXp = Math.round(rv.nextXp * 1.24);
      const baseGain = Math.round(125 * diff.multHp);
      rv.baseMaxHp = (rv.baseMaxHp || rv.maxHp) + baseGain;
      rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * getAiHpMult()));
      rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(150 * diff.multHp * getAiHpMult()));
      rv.maxMp += 28;
      rv.mp = Math.min(rv.maxMp, rv.mp + 45);
      rv.mpRegen += 0.85;
      rv.atk += Math.round(8 * diff.multAtk);
      rv.speed += 2.2;
      rv.shards += 55;
      if (rv.respawnTimer <= 0) {
        const rvName = (rv.isParallel && PARALLEL_KINGS[rv.variantKey])
          ? (PARALLEL_KINGS[rv.variantKey].short[lang] || PARALLEL_KINGS[rv.variantKey].short.en)
          : "Bug King";
        const rvCol = (rv.isParallel && rv.color) ? rv.color : "#f472b6";
        addPopup(rv.x, rv.y - 62, `${rvName} Lv.${rv.level} ↑`, rvCol);
        addShockwave(rv.x, rv.y, 105, rvCol);
      }
      if (Math.hypot(rv.x - WORLD.RIFT.x, rv.y - WORLD.RIFT.y) < 340) {
        rivalBuyCounterRelic(rv);
      }
    }
  }

  function awardNearbyRivalsXp(killX: number, killY: number, baseXp: number, killerRef?: any, assistXp?: number): any[] {
    if (!S) return [];
    const eHeroes = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival];
    const awarded: any[] = [];
    for (let i = 0; i < eHeroes.length; i++) {
      const rvx = eHeroes[i];
      if (!rvx || rvx.respawnTimer > 0) continue;
      if (Math.hypot(rvx.x - killX, rvx.y - killY) <= 560) {
        const xpAmt = (killerRef && rvx === killerRef) ? baseXp : (assistXp !== undefined ? assistXp : baseXp);
        gainRivalXp(xpAmt, rvx);
        awarded.push(rvx);
      }
    }
    return awarded;
  }

  function addResonance(amount: number) {
    const k = S.kai;
    if (k.overdriveTimer > 0) return;
    k.resonance = Math.min(100, k.resonance + amount);
  }

  function triggerOverdrive() {
    if (isPreBattleActive(S)) return;
    const k = S.kai;
    if (!S || !S.running || k.respawnTimer > 0 || k.overdriveTimer > 0 || k.resonance < 100) return;
    k.resonance = 0;
    k.overdriveTimer = 10.0;
    k.shield = Math.max(k.shield, 260);
    AUDIO.sfx("victory");
    addShockwave(k.x, k.y, 260, "#fde047");
    spawnParticles(k.x, k.y, "#fde047", 30);
    for (let i = 0; i < 6; i++) spawnButterfly(k.x, k.y);
    showAnnouncer(t("annOverdrive"));
    showAphorismToast("streak");
  }

  /* === STATUS EFFECTS ENGINE (extracted to src/modules/statusSystem.ts) === */
  const statusSys = createStatusSystem({
    getState: () => S,
    getCtx: () => ctx,
    getImgs: () => IMGS,
    TERRAIN,
    AUDIO,
    t,
    addPopup,
    addShockwave,
    addComicCallout,
    triggerSteamReaction,
    getEnemyTargetsInRange: (x: number, y: number, r: number) => getEnemyTargetsInRange(x, y, r),
    damageTarget: (tObj: any, amt: number, fromKai?: boolean, src?: string) => damageTarget(tObj, amt, fromKai, src),
    applyDamageToKai: (dmg: number, fromRival?: boolean, att?: any) => applyDamageToKai(dmg, fromRival, att),
    applyDamageToAllyPartner,
    drawSpriteCell: (img: HTMLImageElement | undefined, col: number, row: number, dx: number, dy: number, dw: number, dh: number, flipX?: boolean, alpha?: number, insetPx?: number) => drawSpriteCell(img, col, row, dx, dy, dw, dh, flipX, alpha, insetPx),
  });
  const { applyStatus, cleanseStatuses, updateUnitStatuses, renderUnitStatuses } = statusSys;

  function spawnMinionWave(empoweredAllies = false): number {
    if (!empoweredAllies) S.waveCount = (S.waveCount || 0) + 1;
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    const perLaneAllyCap = empoweredAllies ? 18 : 10;
    const allyCap = perLaneAllyCap * lanes.length;
    let spawnedAllies = 0;
    const enemyCap = 11 * lanes.length;
    const enemyTowerDown = Boolean(S.towers && S.towers.some((tw: any) => tw.team === "enemy" && tw.hp <= 0));
    const allyTowerDown = Boolean(S.towers && S.towers.some((tw: any) => tw.team === "ally" && tw.hp <= 0));
    const overallHeroLv = getOverallHeroLevel(S);
    const minionLvHpMult = getMinionLevelHpMult(overallHeroLv);
    if (enemyTowerDown && !S.t2AllyAnnounced) {
      S.t2AllyAnnounced = true;
      showAnnouncer(lang === "zh" ? "敵方首塔已破！進階近戰＋遠程聖殿守衛出擊！" : "1ST TOWER DOWN! TIER-2 MELEE & RANGED GUARDIANS DEPLOYED!");
    }
    if (allyTowerDown && !S.t2EnemyAnnounced) {
      S.t2EnemyAnnounced = true;
      showAnnouncer(lang === "zh" ? "我方首塔失守！虛空進階近戰＋遠程攻城隊來襲！" : "ALLY TOWER FALLEN! VOID TIER-2 MELEE & RANGED SIEGE INCOMING!");
    }
    lanes.forEach((laneY: any, laneIdx: any) => {
      const laneAllies = S.allies.filter((a: any) => a.laneIdx === laneIdx).length;
      if (laneAllies < perLaneAllyCap && S.allies.length < allyCap) {
        const aHp = Math.round((empoweredAllies ? (500 + S.kai.level * 32) : (328 + S.kai.level * 26)) * minionLvHpMult);
        const allyApexWave = (S.kai.level >= 8 || S.waveCount >= 14 || (S.kai.relics && S.kai.relics.length >= 4));
        if (enemyTowerDown || allyApexWave) {
          // v8.21.0 Tier-3 Apex Allied Wave (HP-aligned within ±5% of enemy waves)
          const t2AllySpecs = allyApexWave ? [
            { kind: "ally_t3_melee",  isRanged: false, atkRange: 66,  hpMult: 2.22, spd: 88, atkMult: 1.60, r: 21 },
            { kind: "ally_t3_melee",  isRanged: false, atkRange: 66,  hpMult: 2.22, spd: 88, atkMult: 1.60, r: 21 },
            { kind: "ally_t3_ranged", isRanged: true,  atkRange: 255, hpMult: 1.54, spd: 92, atkMult: 1.54, r: 18 },
            { kind: "ally_t3_ranged", isRanged: true,  atkRange: 255, hpMult: 1.54, spd: 92, atkMult: 1.54, r: 18 },
          ] : [
            { kind: "ally_t2_melee",  isRanged: false, atkRange: 60,  hpMult: 1.72, spd: 84, atkMult: 1.35, r: 19 },
            { kind: "ally_t2_melee",  isRanged: false, atkRange: 60,  hpMult: 1.72, spd: 84, atkMult: 1.35, r: 19 },
            { kind: "ally_t2_ranged", isRanged: true,  atkRange: 235, hpMult: 1.18, spd: 88, atkMult: 1.30, r: 16 },
            { kind: "ally_t2_ranged", isRanged: true,  atkRange: 235, hpMult: 1.18, spd: 88, atkMult: 1.30, r: 16 },
          ];
          t2AllySpecs.forEach((sp, i) => {
            const hpVal = Math.round(aHp * sp.hpMult);
            spawnedAllies++; S.allies.push({
              id: S.nextId++,
              laneY,
              laneIdx,
              x: WORLD.HEART.x + (120 - i * 34) * (WORLD.ADV_DIR ?? 1),
              y: laneY + (i - 1.5) * 28,
              r: sp.r,
              hp: hpVal,
              maxHp: hpVal,
              spd: empoweredAllies ? sp.spd + 10 : sp.spd,
              atk: Math.round((21 + S.kai.level * 1.35) * sp.atkMult),
              golden: empoweredAllies || allyApexWave,
              tier: allyApexWave ? 3 : 2,
              isRanged: sp.isRanged,
              atkRange: sp.atkRange,
              summonKind: sp.kind,
              atkCd: 0, animT: i + laneIdx
            });
          });
        } else {
          const allyCount = 3;
          for (let i = 0; i < allyCount; i++) {
            const isSpirit = (i === 1 && (S.waveCount % 2 === 1 || empoweredAllies));
            spawnedAllies++; S.allies.push({
              id: S.nextId++,
              laneY,
              laneIdx,
              x: WORLD.HEART.x + (115 - i * 36) * (WORLD.ADV_DIR ?? 1),
              y: laneY + (i - 1) * 32,
              r: empoweredAllies ? 18 : 15,
              hp: isSpirit ? Math.round(aHp * 1.15) : aHp,
              maxHp: isSpirit ? Math.round(aHp * 1.15) : aHp,
              spd: empoweredAllies ? 96 : (isSpirit ? 88 : 80),
              atk: empoweredAllies ? 32 : (isSpirit ? (22 + Math.floor(S.kai.level * 1.3)) : (19 + Math.floor(S.kai.level * 1.2))),
              golden: empoweredAllies,
              summonKind: isSpirit ? "lotus_spirit" : "bot",
              atkCd: 0, animT: i + laneIdx
            });
          }
        }
      }
      const laneEnemies = S.enemies.filter((e: MinionUnit) => !e.isColossus && e.laneIdx === laneIdx).length;
      if (!empoweredAllies && laneEnemies < 11 && S.enemies.filter((e: MinionUnit) => !e.isColossus).length < enemyCap) {
        const isEliteWave = (S.waveCount % 2 === 1);
        const enemyApexWave = (S.rival.level >= 8 || S.waveCount >= 14 || (S.rival.relics && S.rival.relics.length >= 4));
        const specs = enemyApexWave ? [
          // v8.17.0 Tier-3 Apex Late-Game Enemy Elite Melee + Ranged Artillery
          { kind: "enemy_t3_melee",  isRanged: false, atkRange: 68,  hp: 760 + S.rival.level * 58, atk: 36 + Math.floor(S.rival.level * 2.2), baseShards: 26, lastHitBonus: 30, r: 22 },
          { kind: "enemy_t3_melee",  isRanged: false, atkRange: 68,  hp: 760 + S.rival.level * 58, atk: 36 + Math.floor(S.rival.level * 2.2), baseShards: 26, lastHitBonus: 30, r: 22 },
          { kind: "enemy_t3_ranged", isRanged: true,  atkRange: 255, hp: 510 + S.rival.level * 40, atk: 33 + Math.floor(S.rival.level * 2.0), baseShards: 24, lastHitBonus: 28, r: 19 },
          { kind: "enemy_t3_ranged", isRanged: true,  atkRange: 255, hp: 510 + S.rival.level * 40, atk: 33 + Math.floor(S.rival.level * 2.0), baseShards: 24, lastHitBonus: 28, r: 19 },
        ] : (allyTowerDown ? [
          // v7.0 Tier-2 Post-Tower-Destruction Enemy Mixed Melee (Void Carapace Juggernaut) + Long-Range (Void Spore-Bolt Artillery)
          { kind: "enemy_t2_melee",  isRanged: false, atkRange: 64,  hp: 590 + S.rival.level * 48, atk: 29 + Math.floor(S.rival.level * 1.8), baseShards: 20, lastHitBonus: 24, r: 20 },
          { kind: "enemy_t2_melee",  isRanged: false, atkRange: 64,  hp: 590 + S.rival.level * 48, atk: 29 + Math.floor(S.rival.level * 1.8), baseShards: 20, lastHitBonus: 24, r: 20 },
          { kind: "enemy_t2_ranged", isRanged: true,  atkRange: 235, hp: 390 + S.rival.level * 32, atk: 26 + Math.floor(S.rival.level * 1.6), baseShards: 18, lastHitBonus: 22, r: 17 },
          { kind: "enemy_t2_ranged", isRanged: true,  atkRange: 235, hp: 390 + S.rival.level * 32, atk: 26 + Math.floor(S.rival.level * 1.6), baseShards: 18, lastHitBonus: 22, r: 17 },
        ] : (isEliteWave ? [
          { kind: "void_lancer", isRanged: false, atkRange: 62, hp: 440 + S.rival.level * 38, atk: 23 + Math.floor(S.rival.level * 1.6), baseShards: 16, lastHitBonus: 20, r: 17 },
          { kind: "shadow_wisp", isRanged: false, atkRange: 62, hp: 315 + S.rival.level * 28, atk: 21 + Math.floor(S.rival.level * 1.4), baseShards: 14, lastHitBonus: 18, r: 17 },
          { kind: "wasp",        isRanged: false, atkRange: 62, hp: 295 + S.rival.level * 26, atk: 18 + Math.floor(S.rival.level * 1.2), baseShards: 10, lastHitBonus: 14, r: 17 }
        ] : [
          { kind: "beetle",      isRanged: false, atkRange: 62, hp: 380 + S.rival.level * 34, atk: 20 + Math.floor(S.rival.level * 1.4), baseShards: 12, lastHitBonus: 16, r: 17 },
          { kind: "shadow_wisp", isRanged: false, atkRange: 62, hp: 305 + S.rival.level * 26, atk: 20 + Math.floor(S.rival.level * 1.3), baseShards: 13, lastHitBonus: 17, r: 17 },
          { kind: "mite",        isRanged: false, atkRange: 62, hp: 265 + S.rival.level * 24, atk: 17 + Math.floor(S.rival.level * 1.1), baseShards: 9, lastHitBonus: 12, r: 17 }
        ]));
        specs.forEach((sp, i) => {
          const enemyMaxHp = Math.max(50, Math.round(sp.hp * minionLvHpMult * getAiHpMult()));
          S.enemies.push({
            id: S.nextId++,
            laneY,
            laneIdx,
            kind: sp.kind,
            tier: enemyApexWave ? 3 : (allyTowerDown ? 2 : 1),
            isRanged: sp.isRanged,
            atkRange: sp.atkRange,
            x: WORLD.RIFT.x - (115 - i * 34) * (WORLD.ADV_DIR ?? 1),
            y: laneY + (i - 1.5) * 30,
            r: sp.r, hp: enemyMaxHp, maxHp: enemyMaxHp, baseMaxHp: sp.hp,
            spd: sp.isRanged ? 82 : 78, atk: sp.atk, shards: sp.baseShards, lastHitBonus: sp.lastHitBonus, row: sp.kind === "wasp" ? 1 : (sp.kind === "mite" ? 2 : 0),
            isColossus: false, atkCd: 0, slowTimer: 0, flashTimer: 0, animT: i + laneIdx, statuses: {}
          });
        });
      }
    });
    return spawnedAllies;
  }

  function spawnColossus() {
    if (S.enemies.some((e: MinionUnit) => e.isColossus)) return;
    const colLvMult = 1 + (getMinionLevelHpMult(getOverallHeroLevel(S)) - 1) * 0.55;
    const colMaxHp = Math.max(100, Math.round(1450 * colLvMult * getAiHpMult()));
    S.enemies.push({
      id: S.nextId++,
      kind: "colossus",
      x: WORLD.COLOSSUS_PIT.x,
      y: WORLD.COLOSSUS_PIT.y,
      r: 38, hp: colMaxHp, maxHp: colMaxHp, baseMaxHp: 1450,
      spd: 72, atk: 34, shards: 125, row: 2,
      isColossus: true, atkCd: 0, skillCd: 4.5, slowTimer: 0, flashTimer: 0, animT: 0, statuses: {}
    });
    addPopup(WORLD.COLOSSUS_PIT.x, WORLD.COLOSSUS_PIT.y - 44, t("colossusReady"), "#fbbf24");
    AUDIO.sfx("warn");
  }

  /* === COMBAT TARGETING, DAMAGE & SKILL CASTING (extracted to src/modules/combatActions.ts) === */
  const combatActions = createCombatActions({
    getState: () => S,
    getWorld: () => WORLD,
    getLang: () => lang as "en" | "zh",
    getSelectedSpellId: () => selectedSpellId,
    getSelectedStatusSkillId: () => selectedStatusSkillId,
    getSelectedS1SkillId: () => selectedS1SkillId,
    getSelectedS2SkillId: () => selectedS2SkillId,
    getDiff,
    t,
    AUDIO,
    PARALLEL_KINGS,
    BATTLE_SPELLS,
    STATUS_SKILLS,
    MANA_COST,
    TERRAIN,
    COMBAT,
    getTargetLock: () => targetLock,
    getSelectedMatchMode: () => selectedMatchMode,
    getCalmMode: () => calmMode,
    PARALLEL_ROTATION,
    addComicCallout,
    triggerComicEdge,
    triggerMultiKillFx,
    spawnButterfly,
    addPopup,
    addShockwave,
    spawnParticles,
    showAnnouncer,
    showAphorismToast,
    showUltComicBanner,
    addResonance,
    gainKaiXp,
    gainRivalXp,
    awardNearbyRivalsXp,
    applyStatus,
    cleanseStatuses,
    registerClashHit,
    updateShopUI: () => updateShopUI(),
    finishMatch: (v: boolean) => finishMatch(v),
    isKaiAtBaseShop,
  });
  const {
    getEnemyTargetsInRange,
    isPointInBush,
    tryDetonateLotusMark,
    isKaiHiddenFromRival,
    hasAllyMinionNear,
    hasEnemyMinionNear,
    damageTarget,
    applyDamageToKai,
    castBasicAttack,
    castSkill,
  } = combatActions;
  /* === RIVAL & PARALLEL KING AI STEERING (extracted to src/modules/rivalAi.ts) === */
  const rivalAi = createRivalAi({
    getState: () => S,
    getWorld: () => WORLD,
    getLang: () => lang as "en" | "zh",
    getDiff,
    getAiHpMult,
    t,
    AUDIO,
    PARALLEL_KINGS,
    TERRAIN,
    RIVAL_MANA_COST,
    isKaiHiddenFromRival,
    hasAllyMinionNear,
    hasEnemyMinionNear,
    getAiProfile,
    finishMatch,
    isPointInBush,
    applyDamageToKai,
    applyDamageToAllyPartner,
    applyStatus,
    cleanseStatuses,
    damageTarget,
    gainRivalXp,
    awardNearbyRivalsXp,
    rivalBuyCounterRelic,
    addPopup,
    addShockwave,
    spawnParticles,
    showAnnouncer,
    showBossIntroBanner,
    showUltComicBanner,
  });
  const { updateParallelRival, updateRivalHero } = rivalAi;
  /* === WC3 6-SLOT INVENTORY + BOTANICAL UPGRADE SHOP (extracted to src/modules/atelierShop.ts) === */
  const atelierShop = createAtelierShop({
    castSkill,
    getState: () => S,
    getWorld: () => WORLD,
    getLang: () => lang as "en" | "zh",
    getActiveShopTab: () => activeShopTab,
    getKeybinds: () => keybinds,
    setKeybinds: (kb) => { keybinds = kb; },
    syncKeybindUi: () => syncKeybindUi(),
    openKeybindsFromShop: () => { if (openKeybindsRef) openKeybindsRef("shop"); },
    t,
    ASSETS,
    RELICS,
    MYTHIC_RELICS,
    CONSUMABLES,
    SKILL_UPGRADES,
    KINGDOM_BOOSTS,
    AUDIO,
    isKaiAtBaseShop,
    clearInputs,
    resetLastTs: () => { lastTs = performance.now(); },
    addPopup,
    addShockwave,
    spawnParticles,
    showAnnouncer,
    addResonance,
    cleanseStatuses,
    getEnemyTargetsInRange,
    damageTarget,
    spawnMinionWave,
  });
  const {
    useInventorySlot,
    openShopDialog,
    closeShopDialog,
    renderShopDialog,
    updateShopUI,
    renderEquippedStrip,
    isListeningInvKey,
    cancelInvKeyListen,
    isHudInvEditMode,
    toggleHudInvEditMode,
    exitHudInvEditMode,
    bindInventoryControls,
  } = atelierShop;
  /* === MAIN SIMULATION TICK (extracted to src/modules/simTick.ts) === */
  const simTick = createSimTick({
    getState: () => S,
    getWorld: () => WORLD,
    getLang: () => lang as "en" | "zh",
    getCanvas: () => canvas,
    getBaseZoom: () => baseZoom,
    getCalmMode: () => calmMode,
    getSelectedMatchMode: () => selectedMatchMode,
    getDiff,
    getKeybinds: () => keybinds,
    getAmbientMotes: () => ambientMotes,
    KEYS,
    getJoy: () => joy,
    t,
    AUDIO,
    TERRAIN,
    COMBAT,
    SQUAD,
    BANNERS,
    PARALLEL_KINGS,
    getBannerCtx,
    isKaiAtBaseShop,
    isPointInBush,
    isKaiHiddenFromRival,
    hasAllyMinionNear,
    getEnemyTargetsInRange,
    damageTarget,
    applyDamageToKai,
    applyDamageToAllyPartner,
    applyStatus,
    cleanseStatuses,
    updateUnitStatuses,
    castBasicAttack,
    castSkill,
    updateParallelRival,
    updateRivalHero,
    executeBossCounterUlt,
    spawnMinionWave,
    spawnColossus,
    gainKaiXp,
    gainRivalXp,
    awardNearbyRivalsXp,
    addResonance,
    addPopup,
    addShockwave,
    spawnParticles,
    addComicCallout,
    triggerComicEdge,
    showAnnouncer,
    showAphorismToast,
    showUltComicBanner,
    updateShopUI: () => updateShopUI(),
    renderEquippedStrip: () => renderEquippedStrip(),
    syncHud: () => syncHud(),
    tryDetonateLotusMark,
    spawnButterfly,
    triggerResonantBind,
    triggerSteamReaction,
    registerClashHit,
    finishMatch: (v: boolean) => finishMatch(v),
    onPreBattleFinish: () => {
      spawnMinionWave(false);
      if (S && S.parallelRivals && S.parallelRivals.length) {
        AUDIO.sfx(`${S.parallelRivals[0].variantKey}_arrive`);
        S.parallelRivals.forEach((rv: RivalHero) => showBossIntroBanner(rv.variantKey));
      }
    },
  });
  const { update } = simTick;
  /* === HUD SYNC, MINIMAP & MVP SCORECARD (extracted to src/modules/hudSync.ts) === */
  const hudSync = createHudSync({
    getState: () => S,
    getLang: () => lang as "en" | "zh",
    getWorld: () => WORLD,
    getSelectedMapId: () => selectedMapId,
    getSelectedSpellId: () => selectedSpellId,
    getSelectedS1SkillId: () => selectedS1SkillId,
    getSelectedS2SkillId: () => selectedS2SkillId,
    BATTLE_SPELLS,
    getKeybinds: () => keybinds,
    getShowAiTelemetry,
    t,
    IMGS,
    ASSETS,
    PARALLEL_KINGS,
    TERRAIN,
    MANA_COST,
    BANNERS,
    hudCache: _hudCache,
    getMiniCanvas: () => miniCanvas,
    getMiniCtx: () => miniCtx,
    setHudText,
    setHudWidth,
    isKaiAtBaseShop,
    updateShopUI,
    renderEquippedStrip,
  });
  const { renderMvpScorecard, renderMinimap, syncHud, invalidateMinimapCache } = hudSync;

  function renderEndDialogText(victory: boolean) {
    if (!S) return;
    const isVoidEnd = S.playerFaction === "void";
    const tEl = document.getElementById("end-title");
    const sEl = document.getElementById("end-sub");
    const stEl = document.getElementById("end-stats");
    if (tEl) {
      tEl.textContent = isVoidEnd
        ? (victory ? (lang === "zh" ? "虛空大捷！聖心陷落" : "VOID VICTORY! SANCTUARY FALLEN") : (lang === "zh" ? "虛空裂隙被淨化 — 戰敗" : "VOID RIFT PURIFIED — DEFEAT"))
        : (victory ? t("victoryTitle") : t("defeatTitle"));
    }
    if (sEl) {
      sEl.textContent = isVoidEnd
        ? (victory ? (lang === "zh" ? "你率領蟲王軍團摧毀了聖殿之心，統治戰場！" : "Your Bug King swarm shattered the Sanctuary Heart and conquered the lane!") : (lang === "zh" ? "小凱與夥伴守住了聖殿並摧毀了虛空裂隙。" : "Hero Kai and the Sanctuary guardians purified the Void Rift."))
        : (victory ? t("victorySub") : t("defeatSub"));
    }
    if (stEl) {
      stEl.textContent = `${t("scoreLabel")}: ${S.kaiKills} - ${S.rivalKills} · Lv.${S.kai.level} · ${isVoidEnd ? (lang === "zh" ? "吞噬" : "Consumed") : t("purified")}: ${S.purifiedTotal}`;
    }
  }

  function finishMatch(victory: boolean) {
    S.ended = true; S.running = false; S.lastVictory = victory; clearInputs();
    AUDIO.sfx(victory ? "victory" : "warn");
    const dlg = (document.getElementById("end-dialog") as HTMLDialogElement | null);
    if (dlg) {
      renderEndDialogText(victory);
      renderMvpScorecard(victory);
      if (!dlg.open) dlg.showModal();
    }
  }

  /* === PURE CANVAS 2D OVERLAY RENDERER (extracted to src/modules/overlayRenderer.ts) === */
  const overlayRenderer = createOverlayRenderer({
    getCtx: () => ctx,
    getCanvas: () => canvas,
    getState: () => S,
    getWorld: () => WORLD,
    getLang: () => lang as "en" | "zh",
    getSelectedMapId: () => selectedMapId,
    getCalmMode: () => calmMode,
    getShowAiTelemetry,
    getBaseZoom: () => baseZoom,
    getAmbientMotes: () => ambientMotes,
    getAim: () => aim,
    t,
    ASSETS,
    IMGS,
    PARALLEL_KINGS,
    TERRAIN,
    COMBAT,
    SQUAD,
    isKaiAtBaseShop,
    isKaiHiddenFromRival,
    hasAllyMinionNear,
    renderUnitStatuses,
    renderMinimap,
  });
  const { drawSpriteCell, render } = overlayRenderer;
  function syncAiHpUi() {
    const valStr = aiHpPct === 100 ? `100% · ${t("aiHpDefaultTag")}` : `${aiHpPct}%`;
    (["start-ai-hp-slider", "pause-ai-hp-slider"]).forEach((id) => {
      const sl = document.getElementById(id) as HTMLInputElement | null;
      if (sl) sl.value = String(aiHpPct);
    });
    const sVal = document.getElementById("start-ai-hp-val");
    if (sVal) sVal.textContent = valStr;
    const pVal = document.getElementById("pause-ai-hp-val");
    if (pVal) pVal.textContent = valStr;
    document.querySelectorAll<HTMLButtonElement>("[data-ai-hp]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.aiHp) === aiHpPct));
    });
    updatePauseMatchCard();
  }

  function setAiHpPct(pct: number) {
    if (!Number.isFinite(pct)) return;
    const next = clamp(Math.round(pct), 70, 300);
    aiHpPct = next;
    try { localStorage.setItem("kai_mlbb_ai_hp_pct", String(aiHpPct)); } catch (_) {}
    if (S) {
      const prevMult = (S._appliedAiHpPct || 100) / 100;
      const mult = aiHpPct / 100;
      (S.enemyHeroes || [S.rival]).forEach((rv: any) => {
        if (!rv) return;
        if (!rv.baseMaxHp) rv.baseMaxHp = Math.round(rv.maxHp / prevMult);
        const frac = rv.maxHp > 0 ? rv.hp / rv.maxHp : 1;
        rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * mult));
        rv.hp = rv.respawnTimer > 0 ? 0 : Math.max(1, Math.min(rv.maxHp, Math.round(rv.maxHp * frac)));
      });
      (S.enemies || []).forEach((e: any) => {
        if (!e) return;
        if (!e.baseMaxHp) e.baseMaxHp = Math.round(e.maxHp / prevMult);
        const frac = e.maxHp > 0 ? e.hp / e.maxHp : 1;
        e.maxHp = Math.max(50, Math.round(e.baseMaxHp * mult));
        e.hp = Math.max(1, Math.min(e.maxHp, Math.round(e.maxHp * frac)));
      });
      if (S.neutralBoss) {
        const nb = S.neutralBoss;
        const rawBase = Math.round((nb.baseMaxHp || 6900) / Math.max(0.1, nb.aiHpMult || prevMult));
        nb.aiHpMult = mult;
        nb.baseMaxHp = Math.max(1200, Math.round(rawBase * mult));
        const scale = 1 + (nb.cycle || 0) * 0.12;
        const frac = nb.maxHp > 0 ? nb.hp / nb.maxHp : 1;
        nb.maxHp = Math.round(nb.baseMaxHp * scale);
        if (nb.hp > 0) nb.hp = Math.max(1, Math.min(nb.maxHp, Math.round(nb.maxHp * frac)));
        (nb.lackies || []).forEach((lk: any) => {
          if (!lk || lk.hp <= 0) return;
          const lFrac = lk.maxHp > 0 ? lk.hp / lk.maxHp : 1;
          lk.maxHp = Math.max(120, Math.round(680 * scale * mult));
          lk.hp = Math.max(1, Math.min(lk.maxHp, Math.round(lk.maxHp * lFrac)));
        });
      }
      S._appliedAiHpPct = aiHpPct;
    }
    syncAiHpUi();
    syncHud();
  }

  function syncAiProfileUi() {
    document.querySelectorAll<HTMLButtonElement>("[data-ai-profile]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.aiProfile === aiProfile));
    });
    updatePauseMatchCard();
  }

  function setAiProfile(nextProfile: string) {
    if (!(VALID_AI_PROFILES as string[]).includes(nextProfile)) return;
    aiProfile = nextProfile as AiProfile;
    try { localStorage.setItem("kai_mlbb_ai_profile", aiProfile); } catch (_) {}
    if (S) {
      S.aiProfile = aiProfile;
      (S.enemyHeroes || [S.rival]).forEach((rv: any) => {
        if (rv) rv.aiStateTimer = 0;
      });
    }
    syncAiProfileUi();
    syncHud();
  }

  function syncKeybindUi() {
    const l = lang as "en" | "zh";
    ([
      ["keybadge-recall", keybinds.recall],
      ["keybadge-regen", keybinds.regen],
      ["keybadge-spell", keybinds.spell],
      ["keybadge-s1", keybinds.s1],
      ["keybadge-s2", keybinds.s2],
      ["keybadge-ult", keybinds.ult],
      ["keybadge-attack", keybinds.attack],
    ] as [string, string][]).forEach(([id, code]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = formatKeyCode(code, l);
    });
    const ctrlEl = document.getElementById("start-controls");
    if (ctrlEl) ctrlEl.textContent = buildControlsHint(keybinds, l);
    const ovBtn = document.getElementById("btn-overdrive");
    if (ovBtn) {
      const ovBase = l === "zh" ? "善念共振超載" : "Radiant Blooming Overdrive";
      ovBtn.setAttribute("title", `${ovBase} (${formatKeyCode(keybinds.overdrive, l)})`);
    }
    const zBtn = document.getElementById("btn-zoom-quick");
    if (zBtn) {
      const zBase = l === "zh" ? "切換鏡頭縮放" : "Toggle Camera Zoom";
      zBtn.setAttribute("title", `${zBase} (${formatKeyCode(keybinds.zoom, l)})`);
    }
    const recallBtn = document.getElementById("btn-shop-recall");
    if (recallBtn) {
      recallBtn.textContent = `${l === "zh" ? "詠唱蓮華回城" : "Channel Lotus Recall"} (${formatKeyCode(keybinds.recall, l)})`;
    }
    renderEquippedStrip();
    syncHud();
    const skillsDlg = document.getElementById("skills-dialog") as HTMLDialogElement | null;
    if (skillsDlg && skillsDlg.open && typeof renderSkillsGuideRef === "function") renderSkillsGuideRef();
  }

  function applyLanguage() {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
    document.title = t("title");
    const ariaMap: Record<string, [string, string]> = {
      "btn-shop": ["Open Kindness Atelier", "開啟善念工坊"],
      "btn-skills-guide": ["Hero Skills Guide", "英雄技能指南"],
      "btn-lang-quick": ["Switch Language", "切換語言"],
      "btn-bgm-quick": ["Toggle Music", "切換音樂"],
      "btn-zoom-quick": ["Toggle Camera Zoom", "切換鏡頭縮放"],
      "btn-orient-quick": ["Switch Orientation", "切換螢幕方向"],
      "btn-recall": ["Recall to Sanctuary", "回城淨心"],
      "btn-regen": ["Kindness Regen", "善念回復"],
      "btn-spell": ["Battle Spell", "戰鬥法術"],
      "btn-overdrive": ["Kindness Overdrive", "善念共振超載"],
      "btn-s1": ["Skill 1", "一技能"],
      "btn-s2": ["Skill 2", "二技能"],
      "btn-ult": ["Ultimate Skill", "終極大招"],
      "btn-attack": ["Basic Attack", "普通淨化攻擊"],
    };
    for (const [elId, [enLbl, zhLbl]] of Object.entries(ariaMap)) {
      const el = document.getElementById(elId);
      if (el) {
        const lbl = lang === "zh" ? zhLbl : enLbl;
        el.setAttribute("aria-label", lbl);
        el.setAttribute("title", lbl);
      }
    }
    document.getElementById("start-pill")!.textContent = t("pill");
    document.getElementById("start-title")!.textContent = t("title");
    document.getElementById("start-sub")!.textContent = t("sub");
    document.getElementById("start-pick-label")!.textContent = t("pickSpell");
    document.getElementById("start-controls")!.textContent = t("controls");
    syncStartButtonLabel();
    document.getElementById("minimap-badge")!.textContent = (WORLD.minimapLabel && WORLD.minimapLabel[lang]) || t("minimapLabel");
    document.getElementById("shop-btn-label")!.textContent = t("shopBtn");
    document.getElementById("shop-title")!.textContent = t("shopTitle");
    document.getElementById("tab-relics")!.textContent = t("shopTabRelics");
    const tabCons = document.getElementById("tab-consumables"); if (tabCons) tabCons.textContent = t("tabConsumables");
    const tabCraft = document.getElementById("tab-craft"); if (tabCraft) tabCraft.textContent = t("tabCraft");
    document.getElementById("tab-skills")!.textContent = t("shopTabSkills");
    document.getElementById("tab-boosts")!.textContent = t("shopTabBoosts");
    document.getElementById("btn-close-shop")!.textContent = t("closeBtn");
    document.getElementById("cancel-cast-zone")!.textContent = t("cancelCast");
    document.getElementById("btn-joy-mode")!.textContent = joyFloating ? t("joyFloat") : t("joyFixed");
    document.getElementById("btn-calm")!.textContent = calmMode ? t("calmOn") : t("calmOff");
    const aiTelBtn = document.getElementById("btn-ai-telemetry");
    if (aiTelBtn) {
      aiTelBtn.textContent = showAiTelemetry ? t("aiTelemetryOn") : t("aiTelemetryOff");
      aiTelBtn.setAttribute("aria-pressed", String(showAiTelemetry));
    }
    syncAphorismMuteUi();
    document.getElementById("btn-sfx")!.textContent = AUDIO.isMuted() ? t("soundOff") : t("soundOn");
    const bgmBtn = document.getElementById("btn-bgm");
    if (bgmBtn) { bgmBtn.textContent = AUDIO.isBgmEnabled() ? t("musicOn") : t("musicOff"); bgmBtn.setAttribute("aria-pressed", String(AUDIO.isBgmEnabled())); }
    const bgmQuick = document.getElementById("btn-bgm-quick");
    if (bgmQuick) bgmQuick.setAttribute("aria-pressed", String(AUDIO.isBgmEnabled()));
    const trkIdx = typeof AUDIO.getBgmTrack === "function" ? AUDIO.getBgmTrack() : 1;
    const trkLabel = trkIdx === 1 ? t("trackBattle") : t("trackCalm");
    const trkQuick = document.getElementById("btn-track-quick");
    if (trkQuick) { trkQuick.textContent = trkIdx === 1 ? "♫2" : "♫1"; trkQuick.setAttribute("aria-label", trkLabel); trkQuick.setAttribute("aria-pressed", String(trkIdx === 1)); }
    const trkPause = document.getElementById("btn-track-pause");
    if (trkPause) { trkPause.textContent = trkLabel; trkPause.setAttribute("aria-label", trkLabel); trkPause.setAttribute("aria-pressed", String(trkIdx === 1)); }
    const calmBtn = document.getElementById("btn-calm");
    if (calmBtn) calmBtn.setAttribute("aria-pressed", String(calmMode));
    document.getElementById("btn-pause")!.textContent = t("pause");
    document.getElementById("btn-lore")!.textContent = t("lore");
    try { localStorage.setItem("kai_mlbb_lang", lang); } catch (_) {}
    document.getElementById("btn-lang")!.textContent = lang === "en" ? "語言：繁體中文" : "Language: EN";
    const quickLang = document.getElementById("btn-lang-quick");
    if (quickLang) quickLang.textContent = lang === "en" ? "繁" : "EN";
    const skillsBtn = document.getElementById("btn-skills-guide");
    if (skillsBtn) skillsBtn.textContent = t("skillsBtn");
    const skillsTitle = document.getElementById("skills-title");
    if (skillsTitle) skillsTitle.textContent = t("skillsTitle");
    const skillsSub = document.getElementById("skills-sub");
    if (skillsSub) skillsSub.textContent = t("skillsSub");
    const skillsClose = document.getElementById("btn-close-skills");
    if (skillsClose) skillsClose.textContent = t("skillsClose");
    document.querySelectorAll("[data-tag-key]").forEach(el => {
      const k = el.getAttribute("data-tag-key");
      if (k && t(k)) el.textContent = t(k);
    });
    const oAuto = document.getElementById("orient-auto");
    const oPort = document.getElementById("orient-portrait");
    const oLand = document.getElementById("orient-landscape");
    if (oAuto) oAuto.textContent = t("orientAutoShort");
    if (oPort) oPort.textContent = t("orientPortraitShort");
    if (oLand) oLand.textContent = t("orientLandscapeShort");
    const toastTag = document.querySelector("#aphorism-toast .toast-tag");
    if (toastTag) toastTag.textContent = t("toastTag");
    const skillsDlg = (document.getElementById("skills-dialog") as HTMLDialogElement | null);
    if (skillsDlg && skillsDlg.open && typeof renderSkillsGuideRef === "function") renderSkillsGuideRef();
    const endDlg = (document.getElementById("end-dialog") as HTMLDialogElement | null);
    if (endDlg && endDlg.open && S) {
      renderEndDialogText(S.lastVictory);
      renderMvpScorecard(S.lastVictory);
    }
    document.getElementById("pause-title")!.textContent = t("pauseTitle");
    document.getElementById("pause-sub")!.textContent = t("pauseSub");
    document.getElementById("btn-resume")!.textContent = t("resumeBtn");
    document.getElementById("btn-restart")!.textContent = t("restartSameBtn");
    const setTxt = (id: any, val: any) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt("sec-map-label", t("secMap"));
    setTxt("sec-mode-label", t("secMode"));
    setTxt("sec-diffview-label", t("secDiffView"));
    setTxt("sec-status-skill-label", t("secStatusSkill"));
    setTxt("start-pick-label", t("secSpellNew"));
    setTxt("sec-audiocam-label", t("secAudioCam"));
    setTxt("sec-controls-label", t("secControlsDisp"));
    setTxt("btn-change-setup", t("changeSetupBtn"));
    setTxt("btn-end-change-setup", t("changeSetupBtn"));
    setTxt("btn-resume-from-start", t("resumeMatchBtn"));
    setTxt("pause-battle-tag", t("currentBattleTag"));
    setTxt("start-ai-hp-label", t("aiHpLabel"));
    setTxt("sec-aihp-label", t("aiHpLabel"));
    setTxt("pause-ai-hp-note", t("aiHpNote"));
    setTxt("start-ai-profile-label", t("aiProfileLabel"));
    setTxt("pause-ai-profile-label", t("aiProfileLabel"));
    const profMap: Record<string, string> = {
      balanced: t("aiProfileBalanced"),
      auto_hunt: t("aiProfileAutoHunt"),
      siege: t("aiProfileSiege"),
      objective_first: t("aiProfileObjective"),
    };
    document.querySelectorAll<HTMLButtonElement>("[data-ai-profile]").forEach((btn) => {
      const kProf = btn.dataset.aiProfile || "";
      if (profMap[kProf]) btn.textContent = profMap[kProf];
    });
    syncAiProfileUi();
    syncControlModeUi();
    setTxt("btn-keybinds-pause", t("keybindsBtn"));
    setTxt("btn-keybinds-start", t("keybindsBtn"));
    setTxt("keybinds-title", t("keybindsTitle"));
    setTxt("keybinds-sub", t("keybindsSub"));
    setTxt("btn-reset-keybinds", t("keybindsResetBtn"));
    setTxt("btn-close-keybinds", t("keybindsDoneBtn"));
    document.getElementById("lore-title")!.textContent = t("loreTitle");
    document.getElementById("lore-sub")!.textContent = t("loreSub");
    document.getElementById("btn-close-lore")!.textContent = t("closeBtn");
    document.getElementById("btn-play-again")!.textContent = t("playAgain");
    const expTelBtn = document.getElementById("btn-export-telemetry");
    if (expTelBtn) expTelBtn.textContent = t("exportMatchJson");
    syncAiHpUi();
    syncKeybindUi();
    const kbDlgOpen = document.getElementById("keybinds-dialog") as HTMLDialogElement | null;
    if (kbDlgOpen && kbDlgOpen.open && typeof renderKeybindsRef === "function") renderKeybindsRef();
    updatePauseMatchCard();
    renderDiffPicker();
    renderHeroPartnerPickers();
    renderMapPicker();
    renderModePicker();
    renderS1LoadoutPicker();
    renderS2LoadoutPicker();
    renderStatusSkillPicker();
    renderSpellPicker();
    updateLoadoutSkillIcons();
    updateStatusSkillIcon();
    updateZoomButtons();
    syncFullscreenUi();
    updateShopUI();
    const shopDlgOpen = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
    if (shopDlgOpen && shopDlgOpen.open) renderShopDialog();
    syncHud();
    (window as any).__KAI_QA = { getState: () => S, getWorld: () => WORLD, panTo: (x: number, y: number) => { if (S && S.kai) { S.kai.x = x; S.kai.y = y; if (S.camera) { S.camera.x = x - window.innerWidth * 0.5; S.camera.y = y - window.innerHeight * 0.5; } } } };
  }

  function renderHeroPartnerPickers() {
    const switcher = document.getElementById("faction-switcher");
    const matchupStrip = document.getElementById("faction-matchup-strip");
    const heroRow = document.getElementById("hero-picker-row");
    const partnerRow = document.getElementById("partner-picker-row");
    const startDlg = document.getElementById("start-dialog");
    const roster: any[] = (window.KaiMLBB.DATA && window.KaiMLBB.DATA.PLAYABLE_HEROES) || [];
    if (!roster.length) return;
    const isZh = lang === "zh";
    const secLbl = document.getElementById("sec-hero-partner-label");
    if (secLbl) secLbl.textContent = isZh ? "1. 選擇陣營、出戰英雄與夥伴" : "1. Choose Faction, Hero & Partner";

    const isVoidPick = isVoidFactionHero(selectedHeroKey);
    if (isVoidPick) lastVoidFactionKey = selectedHeroKey;
    else lastHeroFactionKey = selectedHeroKey;
    if (startDlg) startDlg.setAttribute("data-faction", isVoidPick ? "void" : "hero");

    const heroRoster = roster.filter((h: any) => !isVoidFactionHero(h.key));
    const voidRoster = roster.filter((h: any) => isVoidFactionHero(h.key));
    const activeHeroList = isVoidPick ? voidRoster : heroRoster;

    const voidPartnerKeyOf = (heroKey: string) => (heroKey === "bug_king" ? "bug_king" : heroKey.replace(/_king$/, ""));
    const allVoidPartners = [
      { key: "bug_king", heroKey: "bug_king", portraitKey: "portraitVoid", color: "#a855f7", name: { en: "Bug King", zh: "虛空蟲王" }, role: { en: "Void Sovereign", zh: "裂隙霸主" } },
      { key: "frost", heroKey: "frost_king", portraitKey: "portraitFrost", color: "#38bdf8", name: { en: "Frost King", zh: "冰晶王" }, role: { en: "Cryo Mantis", zh: "極冰控場" } },
      { key: "clockwork", heroKey: "clockwork_king", portraitKey: "portraitClockwork", color: "#f59e0b", name: { en: "Brass Emperor", zh: "青銅帝" }, role: { en: "Chrono Tank", zh: "齒輪重裝" } },
      { key: "solar", heroKey: "solar_king", portraitKey: "portraitSolar", color: "#f97316", name: { en: "Solar Sovereign", zh: "熾日皇" }, role: { en: "Ember Striker", zh: "烈焰強攻" } },
      { key: "phantom", heroKey: "phantom_king", portraitKey: "portraitPhantom", color: "#d946ef", name: { en: "Phantom Lord", zh: "幻影王" }, role: { en: "Rift Assassin", zh: "紫晶刺客" } },
      { key: "venom", heroKey: "venom_king", portraitKey: "portraitVenom", color: "#84cc16", name: { en: "Venom Lord", zh: "毒荊王" }, role: { en: "Blight Bruiser", zh: "毒藤鬥士" } },
      { key: "storm", heroKey: "storm_king", portraitKey: "portraitStorm", color: "#eab308", name: { en: "Storm King", zh: "雷翼皇" }, role: { en: "Tempest Flyer", zh: "雷翼突襲" } },
    ];
    const activeExcludedPartnerKey = isVoidPick ? voidPartnerKeyOf(selectedHeroKey) : selectedHeroKey;
    const partnerPool = isVoidPick
      ? allVoidPartners.filter((p) => p.key !== activeExcludedPartnerKey)
      : heroRoster.filter((h: any) => h.key !== selectedHeroKey);

    if (!partnerPool.some((p: any) => p.key === selectedPartnerKey)) {
      const fallback = partnerPool[0];
      if (fallback) selectedPartnerKey = fallback.key;
    }

    if (switcher) {
      switcher.innerHTML = "";
      const factions = [
        {
          id: "hero",
          active: !isVoidPick,
          portrait: ASSETS.portraitKai || "",
          title: isZh ? "聖殿英雄陣營" : "Sanctuary Heroes",
          meta: isZh ? `左方聖心基地 · ${heroRoster.length} 位英雄` : `Left Base · ${heroRoster.length} Heroes`,
          badge: !isVoidPick ? (isZh ? "已選擇" : "ACTIVE") : (isZh ? "切換陣營" : "SELECT"),
          onClick: () => {
            if (!isVoidPick) return;
            selectedHeroKey = heroRoster.some((h: any) => h.key === lastHeroFactionKey) ? lastHeroFactionKey : "kai";
            selectedPartnerKey = selectedHeroKey === "sage" ? "ironwood" : "sage";
            renderHeroPartnerPickers();
            syncStartButtonLabel();
          }
        },
        {
          id: "void",
          active: isVoidPick,
          portrait: ASSETS.portraitVoid || "",
          title: isZh ? "虛空蟲王陣營" : "Void Bug Kings",
          meta: isZh ? `右方裂隙基地 · ${voidRoster.length} 位蟲王` : `Right Base · ${voidRoster.length} Bug Kings`,
          badge: isVoidPick ? (isZh ? "已選擇" : "ACTIVE") : (isZh ? "切換陣營" : "SELECT"),
          onClick: () => {
            if (isVoidPick) return;
            selectedHeroKey = voidRoster.some((h: any) => h.key === lastVoidFactionKey) ? lastVoidFactionKey : "bug_king";
            const excl = voidPartnerKeyOf(selectedHeroKey);
            selectedPartnerKey = excl === "frost" ? "bug_king" : "frost";
            renderHeroPartnerPickers();
            syncStartButtonLabel();
          }
        }
      ];
      factions.forEach((f) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `faction-card faction-card--${f.id}`;
        btn.setAttribute("data-faction-btn", f.id);
        btn.setAttribute("aria-pressed", String(f.active));
        btn.innerHTML =
          `<span class="faction-emblem" style="background-image:url('${f.portrait}')" aria-hidden="true"></span>` +
          `<span class="faction-copy">` +
            `<span class="faction-title">${escapeHtml(f.title)}</span>` +
            `<span class="faction-meta">${escapeHtml(f.meta)}</span>` +
          `</span>` +
          `<span class="faction-badge">${escapeHtml(f.badge)}</span>`;
        btn.addEventListener("click", f.onClick);
        switcher.appendChild(btn);
      });
    }

    if (matchupStrip) {
      const selHeroObj = activeHeroList.find((h: any) => h.key === selectedHeroKey) || activeHeroList[0];
      const selPartnerObj = partnerPool.find((p: any) => p.key === selectedPartnerKey) || partnerPool[0];
      const hName = selHeroObj ? (selHeroObj.name[lang] || selHeroObj.name.en) : "";
      const pName = selPartnerObj ? (selPartnerObj.name[lang] || selPartnerObj.name.en) : "";
      const hImg = selHeroObj ? (ASSETS[selHeroObj.portraitKey] || ASSETS.portraitKai) : "";
      const pImg = selPartnerObj ? (ASSETS[selPartnerObj.portraitKey] || ASSETS.portraitKai) : "";
      const sideText = isVoidPick
        ? (isZh ? "右方虛空裂隙出發 → 進攻左方聖心" : "Spawns Right Void Base → Sieges Left Heart")
        : (isZh ? "左方聖心基地出發 → 淨化右方裂隙" : "Spawns Left Sanctuary Base → Purifies Right Rift");
      matchupStrip.innerHTML =
        `<span class="matchup-duo">` +
          `<span class="matchup-mini-thumb" style="background-image:url('${hImg}');border-color:${selHeroObj?.color || '#34d399'}" aria-hidden="true"></span>` +
          `<strong>${escapeHtml(hName)}</strong>` +
          `<span class="matchup-plus">+</span>` +
          `<span class="matchup-mini-thumb" style="background-image:url('${pImg}');border-color:${selPartnerObj?.color || '#2dd4bf'}" aria-hidden="true"></span>` +
          `<span>${escapeHtml(pName)}</span>` +
        `</span>` +
        `<span class="matchup-side-note">${escapeHtml(sideText)}</span>`;
    }

    const hSub = document.getElementById("hero-pick-sub");
    if (hSub) {
      hSub.textContent = isVoidPick
        ? (isZh ? `出戰蟲王（${voidRoster.length} 位可選）` : `Your Void Commander (${voidRoster.length} Playable)`)
        : (isZh ? `出戰聖殿英雄（${heroRoster.length} 位可選）` : `Your Sanctuary Hero (${heroRoster.length} Playable)`);
    }
    const pSub = document.getElementById("partner-pick-sub");
    if (pSub) {
      pSub.textContent = isVoidPick
        ? (isZh ? `首席蟲王夥伴（${partnerPool.length} 位可選）` : `Primary Void Partner (${partnerPool.length} Available)`)
        : (isZh ? `首席聖殿夥伴（${partnerPool.length} 位可選）` : `Primary Sanctuary Partner (${partnerPool.length} Available)`);
    }

    if (heroRow) {
      heroRow.innerHTML = "";
      activeHeroList.forEach((h: any) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "roster-card";
        btn.setAttribute("data-hero-key", h.key);
        btn.setAttribute("aria-pressed", String(h.key === selectedHeroKey));
        const pImg = ASSETS[h.portraitKey] || ASSETS.portraitKai;
        const tagHtml = h.tag ? `<span class="roster-tag" style="--tag-accent:${h.color}">${escapeHtml(h.tag[lang] || h.tag.en)}</span>` : "";
        btn.innerHTML =
          `<span class="roster-thumb" style="background-image:url('${pImg}');border-color:${h.color}" aria-hidden="true"></span>` +
          `<span class="roster-meta">` +
            `<span class="roster-name">${escapeHtml(h.name[lang] || h.name.en)}</span>` +
            `<span class="roster-role">${escapeHtml(h.role[lang] || h.role.en)}</span>` +
            tagHtml +
          `</span>`;
        btn.addEventListener("click", () => {
          const prevKey = selectedHeroKey;
          if (!isVoidPick && selectedPartnerKey === h.key) {
            selectedPartnerKey = prevKey;
          } else if (isVoidPick && selectedPartnerKey === voidPartnerKeyOf(h.key)) {
            selectedPartnerKey = voidPartnerKeyOf(prevKey);
          }
          selectedHeroKey = h.key;
          renderHeroPartnerPickers();
          syncStartButtonLabel();
        });
        heroRow.appendChild(btn);
      });
    }
    if (partnerRow) {
      partnerRow.innerHTML = "";
      partnerPool.forEach((h: any) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "roster-card roster-card--partner";
        btn.setAttribute("data-partner-key", h.key);
        btn.setAttribute("aria-pressed", String(h.key === selectedPartnerKey));
        const pImg = ASSETS[h.portraitKey] || ASSETS.portraitKai;
        btn.innerHTML =
          `<span class="roster-thumb roster-thumb--partner" style="background-image:url('${pImg}');border-color:${h.color}" aria-hidden="true"></span>` +
          `<span class="roster-meta">` +
            `<span class="roster-name">${escapeHtml(h.name[lang] || h.name.en)}</span>` +
            `<span class="roster-role">${escapeHtml(h.role[lang] || h.role.en)}</span>` +
          `</span>`;
        btn.addEventListener("click", () => {
          selectedPartnerKey = h.key;
          if (selectedMatchMode.startsWith("1v")) {
            selectedMatchMode = "2v4_squad";
            renderModePicker();
          }
          renderHeroPartnerPickers();
        });
        partnerRow.appendChild(btn);
      });
    }
    syncStartButtonLabel();
  }

  function renderDiffPicker() {
    const row = document.getElementById("diff-row");
    if (!row) return;
    row.innerHTML = "";
    DIFFICULTIES.forEach((d: any) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = d.label[lang];
      btn.setAttribute("aria-pressed", String(d.id === selectedDiffId));
      btn.addEventListener("click", () => { selectedDiffId = d.id; renderDiffPicker(); });
      row.appendChild(btn);
    });
  }


  function syncStartButtonLabel() {
    const startBtn = document.getElementById("btn-start-game");
    if (!startBtn) return;
    const isVoidPick = isVoidFactionHero(selectedHeroKey);
    const mapDef = (MAPS && MAPS[selectedMapId]) || WORLD;
    const rawLabel = String((mapDef && mapDef.label && (mapDef.label[lang] || mapDef.label.en)) || "");
    const shortName = rawLabel.split("·")[0].trim() || rawLabel || (lang === "zh" ? "皇家大道" : "Royal Causeway");
    if (isVoidPick) {
      startBtn.textContent = lang === "zh" ? `統領虛空裂隙 · ${shortName}` : `Command Void Rift · ${shortName}`;
      return;
    }
    if (selectedMapId === "royal_causeway_modular" || !WORLD || !WORLD.label) {
      startBtn.textContent = t("enterBtn");
      return;
    }
    startBtn.textContent = lang === "zh" ? `進入${shortName}` : `Enter ${shortName}`;
  }

  function renderMapPicker() {
    const row = document.getElementById("map-row");
    if (!row || !MAPS) return;
    row.innerHTML = "";
    const themeMap: Record<string, string> = {
      royal_causeway_modular: "royal",
      sanctuary_valley_modular: "sylvan",
      luminous_mire_modular: "mire",
      sakura_shrine_modular: "sakura",
    };
    (Object.values(MAPS) as any[]).forEach(mp => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn map-card-btn";
      btn.dataset.mapTheme = themeMap[mp.id] || "royal";
      const fullLabel = String(mp.label[lang] || mp.label.en || "");
      const parts = fullLabel.split("·").map(s => s.trim());
      const titleHtml = `<span class="map-card-title">${escapeHtml(parts[0] || fullLabel)}</span>` +
        (parts[1] ? `<span class="map-card-sub">${escapeHtml(parts[1])}</span>` : "");
      let tagsHtml = "";
      if (mp.modularBadge) {
        tagsHtml += `<span class="map-badge">${escapeHtml(mp.modularBadge[lang] || mp.modularBadge.en)}</span>`;
      }
      if (mp.aiAdvantage && mp.aiAdvantage.enabled && mp.aiAdvantage.badge) {
        tagsHtml += `<span class="map-badge map-badge--adv">${escapeHtml(mp.aiAdvantage.badge[lang] || mp.aiAdvantage.badge.en)}</span>`;
      }
      btn.innerHTML = `<span class="map-card-copy">${titleHtml}</span>${tagsHtml ? `<span class="map-card-tags">${tagsHtml}</span>` : ""}`;
      btn.setAttribute("aria-pressed", String(mp.id === selectedMapId));
      btn.addEventListener("click", () => { selectMap(mp.id); renderMapPicker(); });
      row.appendChild(btn);
    });
  }

  function renderModePicker() {
    const row = document.getElementById("mode-row");
    if (!row) return;
    row.innerHTML = "";
    MATCH_MODES.forEach((m: any) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = m.label[lang];
      btn.setAttribute("aria-pressed", String(m.id === selectedMatchMode));
      btn.addEventListener("click", () => {
        selectedMatchMode = m.id;
        if (m.id === "3v5_vanguard" || m.id === "4v5_sanctuary" || m.id === "2v7_swarm" || m.id === "4v7_omega") {
          selectMap("sanctuary_valley_modular");
          renderMapPicker();
        }
        renderModePicker();
      });
      row.appendChild(btn);
    });
  }

  function renderStatusSkillPicker() {
    const grid = document.getElementById("status-skill-grid");
    if (!grid || !STATUS_SKILLS) return;
    grid.innerHTML = "";
    STATUS_SKILLS.forEach((sk: any) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedStatusSkillId));
      card.innerHTML = `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(sk.col, sk.row)}"></span><span><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span>${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        selectedStatusSkillId = sk.id;
        try { localStorage.setItem("kai_mlbb_status_skill", sk.id); } catch (_) {}
        renderStatusSkillPicker();
        updateStatusSkillIcon();
      });
      grid.appendChild(card);
    });
  }

  function updateStatusSkillIcon() {
    if (!STATUS_SKILLS || !STATUS_SKILLS.length) return;
    const sk = STATUS_SKILLS.find((s: any) => s.id === selectedStatusSkillId) || STATUS_SKILLS[0];
    const el = document.getElementById("icon-recall");
    if (el) {
      el.style.backgroundImage = `url('${ASSETS.skills}')`;
      el.style.backgroundPosition = iconBgPos(sk.col, sk.row);
    }
    const btn = document.getElementById("btn-recall");
    if (btn) {
      const tag = btn.querySelector(".btn-tag");
      if (tag) tag.textContent = sk.tag[lang] || sk.tag.en;
      const lbl = `${sk.name[lang] || sk.name.en} (0 MP · ${sk.cd}s CD)`;
      btn.setAttribute("aria-label", lbl);
      btn.setAttribute("title", lbl);
    }
  }

  function syncFullscreenUi() {
    const shell = document.getElementById("game-shell");
    const docAny = document as Document & { webkitFullscreenElement?: Element | null };
    const isNativeFs = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
    const isImmersive = Boolean(shell && shell.classList.contains("immersive-hud"));
    const active = isNativeFs || isImmersive;
    const fq = document.getElementById("btn-fullscreen-quick");
    if (fq) {
      fq.setAttribute("aria-pressed", String(active));
      fq.innerHTML = active
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
      fq.setAttribute("title", active ? t("fullscreenOn") : t("fullscreenOff"));
      fq.setAttribute("aria-label", active ? t("fullscreenOn") : t("fullscreenOff"));
    }
    const fp = document.getElementById("btn-fullscreen-pause");
    if (fp) {
      fp.setAttribute("aria-pressed", String(active));
      fp.textContent = active ? t("fullscreenOn") : t("fullscreenOff");
    }
  }

  function toggleFullscreen() {
    const shell = document.getElementById("game-shell");
    if (!shell) return;
    const docAny = document as Document & {
      fullscreenEnabled?: boolean;
      webkitFullscreenEnabled?: boolean;
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootAny = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const isNativeFs = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
    if (isNativeFs) {
      const exitFn = document.exitFullscreen?.bind(document) || docAny.webkitExitFullscreen?.bind(document);
      if (exitFn) Promise.resolve(exitFn()).catch(() => {});
      shell.classList.remove("immersive-hud");
      syncFullscreenUi();
      setTimeout(resize, 60);
      return;
    }
    if (shell.classList.contains("immersive-hud")) {
      shell.classList.remove("immersive-hud");
      syncFullscreenUi();
      setTimeout(resize, 60);
      return;
    }
    const reqFn = rootAny.requestFullscreen?.bind(rootAny) || rootAny.webkitRequestFullscreen?.bind(rootAny);
    const fsAllowed = Boolean((document.fullscreenEnabled || docAny.webkitFullscreenEnabled) && reqFn);
    const enterImmersiveFallback = () => {
      shell.classList.add("immersive-hud");
      try { window.scrollTo(0, 1); } catch (_) {}
      syncFullscreenUi();
      showAnnouncer(t("fullscreenIosTip"));
      setTimeout(resize, 80);
    };
    if (fsAllowed && reqFn) {
      Promise.resolve(reqFn()).then(() => {
        setTimeout(() => {
          const fsNow = Boolean(document.fullscreenElement || docAny.webkitFullscreenElement);
          if (!fsNow) {
            enterImmersiveFallback();
          } else {
            shell.classList.remove("immersive-hud");
            syncFullscreenUi();
            setTimeout(resize, 60);
          }
        }, 80);
      }).catch(enterImmersiveFallback);
    } else {
      enterImmersiveFallback();
    }
  }

  function atlas3x2BgPos(col: number, row: number): string {
    const xPct = col === 0 ? "0%" : (col === 1 ? "50%" : "100%");
    const yPct = row === 0 ? "0%" : "100%";
    return `${xPct} ${yPct}`;
  }

  function renderS1LoadoutPicker() {
    const grid = document.getElementById("s1-loadout-grid");
    if (!grid) return;
    grid.innerHTML = "";
    S1_LOADOUT_SKILLS.forEach((sk) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedS1SkillId));
      const iconHtml = typeof sk.atlasCol === "number" && typeof sk.atlasRow === "number"
        ? `<span class="s-icon loadout-icon-3x2" style="background-image:url('${ASSETS.skillLabIconsAtlas}');background-position:${atlas3x2BgPos(sk.atlasCol, sk.atlasRow)}"></span>`
        : `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(0, 0)}"></span>`;
      card.innerHTML = `${iconHtml}<span><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span>${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        selectedS1SkillId = sk.id;
        try { localStorage.setItem("kai_mlbb_s1_loadout", sk.id); } catch (_) {}
        renderS1LoadoutPicker();
        updateLoadoutSkillIcons();
      });
      grid.appendChild(card);
    });
  }

  function renderS2LoadoutPicker() {
    const grid = document.getElementById("s2-loadout-grid");
    if (!grid) return;
    grid.innerHTML = "";
    S2_LOADOUT_SKILLS.forEach((sk) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedS2SkillId));
      const iconHtml = typeof sk.atlasCol === "number" && typeof sk.atlasRow === "number"
        ? `<span class="s-icon loadout-icon-3x2" style="background-image:url('${ASSETS.skillLabIconsAtlas}');background-position:${atlas3x2BgPos(sk.atlasCol, sk.atlasRow)}"></span>`
        : `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(1, 0)}"></span>`;
      card.innerHTML = `${iconHtml}<span><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span>${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        selectedS2SkillId = sk.id;
        try { localStorage.setItem("kai_mlbb_s2_loadout", sk.id); } catch (_) {}
        renderS2LoadoutPicker();
        updateLoadoutSkillIcons();
      });
      grid.appendChild(card);
    });
  }

  function updateLoadoutSkillIcons() {
    const s1 = getS1LoadoutMeta(selectedS1SkillId);
    const s1Icon = document.getElementById("icon-s1");
    const s1Btn = document.getElementById("btn-s1");
    if (s1Icon) {
      if (s1.id !== "default" && typeof s1.atlasCol === "number" && typeof s1.atlasRow === "number") {
        s1Icon.classList.add("loadout-icon-3x2");
        s1Icon.style.backgroundImage = `url('${ASSETS.skillLabIconsAtlas}')`;
        s1Icon.style.backgroundPosition = atlas3x2BgPos(s1.atlasCol, s1.atlasRow);
      } else {
        s1Icon.classList.remove("loadout-icon-3x2");
        s1Icon.style.backgroundImage = `url('${ASSETS.skills}')`;
        s1Icon.style.backgroundPosition = iconBgPos(0, 0);
      }
    }
    if (s1Btn) {
      const tag = s1Btn.querySelector(".btn-tag");
      if (tag && s1.id !== "default") tag.textContent = s1.tag[lang] || s1.tag.en;
      const mpEl = document.getElementById("mp-s1");
      if (mpEl) mpEl.textContent = String(s1.mpCost);
      s1Btn.setAttribute("aria-label", `${s1.name[lang] || s1.name.en} (${s1.mpCost} MP)`);
    }

    const s2 = getS2LoadoutMeta(selectedS2SkillId);
    const s2Icon = document.getElementById("icon-s2");
    const s2Btn = document.getElementById("btn-s2");
    if (s2Icon) {
      if (s2.id !== "default" && typeof s2.atlasCol === "number" && typeof s2.atlasRow === "number") {
        s2Icon.classList.add("loadout-icon-3x2");
        s2Icon.style.backgroundImage = `url('${ASSETS.skillLabIconsAtlas}')`;
        s2Icon.style.backgroundPosition = atlas3x2BgPos(s2.atlasCol, s2.atlasRow);
      } else {
        s2Icon.classList.remove("loadout-icon-3x2");
        s2Icon.style.backgroundImage = `url('${ASSETS.skills}')`;
        s2Icon.style.backgroundPosition = iconBgPos(1, 0);
      }
    }
    if (s2Btn) {
      const tag = s2Btn.querySelector(".btn-tag");
      if (tag && s2.id !== "default") tag.textContent = s2.tag[lang] || s2.tag.en;
      const mpEl = document.getElementById("mp-s2");
      if (mpEl) mpEl.textContent = String(s2.mpCost);
      s2Btn.setAttribute("aria-label", `${s2.name[lang] || s2.name.en} (${s2.mpCost} MP)`);
    }
  }

  function renderSpellPicker() {
    const grid = document.getElementById("spell-grid");
    if (!grid) return;
    grid.innerHTML = "";
    BATTLE_SPELLS.forEach((sp: any) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sp.id === selectedSpellId));
      card.innerHTML = `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(sp.col, sp.row)}"></span><span><strong>${escapeHtml(sp.name[lang])}</strong><span>${escapeHtml(sp.desc[lang])}</span></span>`;
      card.addEventListener("click", () => { selectedSpellId = sp.id; renderSpellPicker(); updateBattleSpellIcon(); });
      grid.appendChild(card);
    });
  }

  function updateBattleSpellIcon() {
    const sp = BATTLE_SPELLS.find((s: any) => s.id === selectedSpellId) || BATTLE_SPELLS[0];
    const el = document.getElementById("icon-spell");
    if (el) {
      el.style.backgroundImage = `url('${ASSETS.skills}')`;
      el.style.backgroundPosition = iconBgPos(sp.col, sp.row);
    }
    const mpEl = document.getElementById("mp-spell");
    if (mpEl) mpEl.textContent = String(typeof sp.mpCost === "number" ? sp.mpCost : 35);
    const btn = document.getElementById("btn-spell");
    if (btn) {
      const tag = btn.querySelector(".btn-tag");
      if (tag) tag.textContent = sp.id === "portal_recall" ? (lang === "zh" ? "傳送" : "Portal") : t("tagSpell");
      btn.setAttribute("aria-label", `${sp.name[lang] || sp.name.en} (${sp.mpCost || 35} MP)`);
    }
  }

  function updatePauseMatchCard() {
    if (!S) return;
    const sumEl = document.getElementById("pause-match-summary");
    const scEl = document.getElementById("pause-match-score");
    const mapLabel = (MAPS && MAPS[selectedMapId] && (MAPS[selectedMapId].label[lang] || MAPS[selectedMapId].label.en)) || selectedMapId;
    const modeEntry = MATCH_MODES.find((m: any) => m.id === selectedMatchMode);
    const modeLabel = modeEntry ? (modeEntry.label[lang] || modeEntry.label.en) : selectedMatchMode;
    const diffEntry = getDiff();
    const diffLabel = diffEntry ? (diffEntry.label[lang] || diffEntry.label.en) : selectedDiffId;
    const profLabelMap: Record<string, string> = {
      balanced: t("aiProfileBalanced"),
      auto_hunt: t("aiProfileAutoHunt"),
      siege: t("aiProfileSiege"),
      objective_first: t("aiProfileObjective"),
    };
    const profSuffix = aiProfile !== "balanced" ? ` · ${profLabelMap[aiProfile] || aiProfile}` : "";
    const hpSuffix = (aiHpPct !== 100 ? ` · ${t("aiHpLabel")} ${aiHpPct}%` : "") + profSuffix;
    if (sumEl) sumEl.textContent = `${mapLabel} · ${modeLabel} · ${diffLabel}${hpSuffix}`;
    const eCount = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes.length : 1;
    const bossText = lang === "zh" ? `${eCount} 位魔王` : `${eCount} Boss${eCount > 1 ? "es" : ""}`;
    if (scEl) scEl.textContent = `${t("scoreLabel")} ${S.kaiKills}-${S.rivalKills} · Lv.${S.kai.level} · ${bossText}`;
  }

  let _setupSnapshot: any = null;

  function openBattleSetupFromPause() {
    const startDlg = (document.getElementById("start-dialog") as HTMLDialogElement | null);
    const pauseDlg = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
    const endDlg = (document.getElementById("end-dialog") as HTMLDialogElement | null);
    if (S && S.running && !S.ended) {
      S.paused = true; clearInputs(); AUDIO.suspend();
      _setupSnapshot = { mapId: selectedMapId, modeId: selectedMatchMode, diffId: selectedDiffId, spellId: selectedSpellId, statusSkillId: selectedStatusSkillId, s1SkillId: selectedS1SkillId, s2SkillId: selectedS2SkillId, heroKey: selectedHeroKey, partnerKey: selectedPartnerKey, zoom: baseZoom, userSetZoom } as any;
    } else {
      _setupSnapshot = null;
    }
    const resBtn = document.getElementById("btn-resume-from-start");
    if (resBtn) resBtn.hidden = !(S && S.running && !S.ended);
    renderHeroPartnerPickers();
    renderMapPicker();
    renderModePicker();
    renderDiffPicker();
    renderS1LoadoutPicker();
    renderS2LoadoutPicker();
    renderStatusSkillPicker();
    renderSpellPicker();
    if (startDlg && !startDlg.open) {
      startDlg.showModal();
      startDlg.scrollTop = 0;
      requestAnimationFrame(() => { startDlg.scrollTop = 0; });
    }
    if (pauseDlg && pauseDlg.open) pauseDlg.close();
    if (endDlg && endDlg.open) endDlg.close();
  }

  function restoreSetupSnapshot() {
    if (!_setupSnapshot) return;
    const snap = _setupSnapshot;
    _setupSnapshot = null;
    if (snap.mapId !== selectedMapId) selectMap(snap.mapId);
    selectedMatchMode = snap.modeId;
    selectedDiffId = snap.diffId;
    selectedSpellId = snap.spellId;
    if (snap.statusSkillId) selectedStatusSkillId = snap.statusSkillId;
    if (snap.s1SkillId) selectedS1SkillId = snap.s1SkillId;
    if (snap.s2SkillId) selectedS2SkillId = snap.s2SkillId;
    const prevHeroKey = selectedHeroKey;
    if ((snap as any).heroKey) selectedHeroKey = (snap as any).heroKey;
    if ((snap as any).partnerKey) selectedPartnerKey = (snap as any).partnerKey;
    if (isVoidFactionHero(prevHeroKey) !== isVoidFactionHero(selectedHeroKey)) {
      WORLD = buildWorldForFaction(selectedMapId, selectedHeroKey);
      if (TERRAIN && typeof TERRAIN.setActiveFaction === "function") TERRAIN.setActiveFaction(WORLD.PLAYER_FACTION || "hero", WORLD.ADV_DIR ?? 1);
    }
    if (typeof (snap as any).userSetZoom === "boolean") userSetZoom = (snap as any).userSetZoom;
    baseZoom = snap.zoom;
    updateZoomButtons();
    updateLoadoutSkillIcons();
    updateStatusSkillIcon();
    updateBattleSpellIcon();
  }

  function openPauseDialog() {
    if (!S || !S.running || S.ended) return;
    cancelInvKeyListen();
    S.paused = true; clearInputs(); AUDIO.suspend();
    updatePauseMatchCard();
    const dlg = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
    if (dlg && !dlg.open) dlg.showModal();
  }

  function resumeFromPause() {
    if (!S || S.ended) return;
    const dlg = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
    if (dlg && dlg.open) dlg.close();
    S.paused = false; lastTs = performance.now(); AUDIO.resume();
  }

  function openLoreDialog() {
    if (S && S.running && !S.ended) { S.paused = true; clearInputs(); }
    AUDIO.setModalDucked(true);
    const list = document.getElementById("aphorism-list");
    if (list) {
      list.innerHTML = "";
      APHORISMS.forEach((a: any) => {
        const unlocked = S && S.unlockedAphorisms.includes(a.key);
        const card = document.createElement("div");
        card.className = "aphorism-card";
        card.innerHTML = `<span class="zh">${unlocked ? "★ " : "○ "}${a.zh}</span><span class="en">${a.en}</span>`;
        list.appendChild(card);
      });
    }
    const dlg = (document.getElementById("lore-dialog") as HTMLDialogElement | null);
    if (dlg && !dlg.open) dlg.showModal();
  }

  function startNewMatch() {
    _setupSnapshot = null;
    resetFogCache();
    Object.keys(_hudCache).forEach(k => delete _hudCache[k]);
    if (typeof invalidateMinimapCache === "function") invalidateMinimapCache();
    cancelInvKeyListen();
    if (duoStripTimer) { window.clearTimeout(duoStripTimer); duoStripTimer = null; }
    if (duoHideTimer) { window.clearTimeout(duoHideTimer); duoHideTimer = null; }
    clearInputs();
    AUDIO.arm();
    if (typeof AUDIO.setBiome === "function") AUDIO.setBiome(selectedMapId);
    if (typeof AUDIO.setCalmMode === "function") AUDIO.setCalmMode(calmMode);
    AUDIO.resume();
    AUDIO.setBgmIntensity(0);
    S = createInitialState();
    S.running = true;
    if (announcerTimer) { clearTimeout(announcerTimer); announcerTimer = null; }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    targetLock = "auto";
    document.getElementById("announcer-ribbon")?.classList.remove("visible");
    document.getElementById("aphorism-toast")?.classList.remove("visible");
    const tip = document.getElementById("skill-tooltip");
    if (tip) tip.hidden = true;
    if (BANNERS) BANNERS.resetBanners();
    // v8.41.0: First minion wave & parallel rival banners fire when the 10s pre-battle countdown finishes
    S.preBattleTimer = PRE_BATTLE_DURATION;
    ["start-dialog", "pause-dialog", "shop-dialog", "end-dialog", "lore-dialog", "skills-dialog", "keybinds-dialog"].forEach(id => {
      const d = document.getElementById(id) as HTMLDialogElement | null;
      if (d && d.open) d.close();
    });
    // Stage 2 (Match-Enter + 10s Pre-Battle) -> Stage 3 (5-6s Lane-Walk Silent Background Preload)
    cancelTier3BackgroundPreload();
    const matchSel: MatchLoadSelection = {
      mapId: selectedMapId,
      heroKey: selectedHeroKey,
      partnerKeys: (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).map((p: any) => String(p?.archetypeKey || p?.variantKey || "sage")),
      rivalKeys: (S.enemyHeroes || (S.rival ? [S.rival] : [])).map((r: any) => String(r?.variantKey || r?.archetypeKey || "bug_king")),
    };
    const assetsMap = ASSETS as Record<string, string>;
    let loaderShown = false;
    const showTimer = window.setTimeout(() => {
      loaderShown = true;
      updateMatchLoaderUi(true, 18, lang === "zh" ? "載入戰場關鍵資源…" : "Preparing arena & hero sprites…");
    }, 110);
    void preloadTier2Match(matchSel, IMGS, assetsMap, (prog) => {
      if (loaderShown && !prog.done) {
        const pct = Math.max(18, Math.round(prog.ratio * 100));
        updateMatchLoaderUi(
          true,
          pct,
          lang === "zh"
            ? `載入戰場資源 (${prog.loaded}/${prog.total})…`
            : `Caching arena & heroes (${prog.loaded}/${prog.total})…`
        );
      }
    }, 2200).then(() => {
      window.clearTimeout(showTimer);
      updateMatchLoaderUi(false);
      // Kick off Stage 3 background stream during 10s pre-battle + 5-6s lane walk
      startTier3BackgroundPreload(matchSel, IMGS, assetsMap);
    });
    lastTs = performance.now();
    updateLoadoutSkillIcons();
    updateStatusSkillIcon();
    updateBattleSpellIcon();
    updateShopUI();
    renderEquippedStrip();
    syncHud();
  }

  function isForcedLandscape() {
    const shell = document.getElementById("game-shell");
    return Boolean(shell && shell.classList.contains("force-landscape"));
  }

  function clientToLocal(el: HTMLElement, clientX: number, clientY: number) {
    const rect = el.getBoundingClientRect();
    if (!isForcedLandscape()) {
      return { x: clientX - rect.left, y: clientY - rect.top, w: rect.width, h: rect.height };
    }
    // Shell rotated +90deg clockwise: screen +Y -> local +X, screen -X -> local +Y
    return { x: clientY - rect.top, y: rect.right - clientX, w: rect.height, h: rect.width };
  }

  function applyOrientationMode(mode?: string) {
    if (mode) orientationMode = mode;
    const shell = document.getElementById("game-shell");
    if (!shell) return;
    const isPortraitViewport = window.innerHeight > window.innerWidth;
    const forceLand = (orientationMode === "landscape" && isPortraitViewport);
    shell.classList.toggle("force-landscape", forceLand);
    try {
      if (orientationMode === "landscape" && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("landscape").catch(() => {});
      } else if (orientationMode === "portrait" && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("portrait").catch(() => {});
      } else if (orientationMode === "auto" && screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
    } catch (_) {}
    document.querySelectorAll<HTMLElement>("#orient-row .seg-btn").forEach(b => {
      b.setAttribute("aria-pressed", String(b.dataset.orient === orientationMode));
    });
    const pBtn = document.getElementById("btn-orient-pause");
    if (pBtn) {
      pBtn.textContent = orientationMode === "landscape" ? t("orientLandscape") : (orientationMode === "portrait" ? t("orientPortrait") : t("orientAuto"));
    }
    scheduleRotationResize();
  }

  /* === INPUT, TOUCH JOYSTICK & DIALOG CONTROLS (extracted to src/modules/inputControls.ts) === */
  const inputControls = createInputControls({
    getState: () => S,
    getWorld: () => WORLD,
    getCanvas: () => canvas,
    getLang: () => lang as "en" | "zh",
    setLang: (l) => { lang = l; },
    getBaseZoom: () => baseZoom,
    getCalmMode: () => calmMode,
    setCalmMode: (v) => { calmMode = v; if (typeof AUDIO.setCalmMode === "function") AUDIO.setCalmMode(v); },
    getShowAiTelemetry,
    setShowAiTelemetry,
    getControlMode,
    setControlMode,
    exportMatchTelemetry,
    getOrientationMode: () => orientationMode,
    getTargetLock: () => targetLock,
    setTargetLock: (v) => { targetLock = v; },
    getActiveShopTab: () => activeShopTab,
    setActiveShopTab: (tab) => { activeShopTab = tab; },
    getJoyFloating: () => joyFloating,
    setJoyFloating: (v) => { joyFloating = v; },
    getKeybinds: () => keybinds,
    setKeybinds: (kb) => { keybinds = kb; },
    syncKeybindUi,
    getAiHpPct,
    setAiHpPct,
    setAiProfile,
    syncAiHpUi,
    getSelectedStatusSkillId: () => selectedStatusSkillId,
    getSelectedSpellId: () => selectedSpellId,
    getSelectedMapId: () => selectedMapId,
    STATUS_SKILLS,
    toggleFullscreen,
    isListeningInvKey,
    isHudInvEditMode,
    toggleHudInvEditMode,
    exitHudInvEditMode,
    bindInventoryControls,
    setOpenKeybindsRef: (fn) => { openKeybindsRef = fn; },
    setRenderSkillsGuideRef: (fn) => { renderSkillsGuideRef = fn; },
    setRenderKeybindsRef: (fn) => { renderKeybindsRef = fn; },
    resetLastTs: () => { lastTs = performance.now(); },
    SKILL_GUIDE,
    showAnnouncer,
    clientToLocal,
    getJoy: () => joy,
    getAim: () => aim,
    KEYS,
    ASSETS,
    AUDIO,
    t,
    releaseJoystick,
    clearInputs,
    castBasicAttack,
    castSkill,
    triggerOverdrive,
    triggerPartnerDuoCombo,
    useInventorySlot,
    openShopDialog,
    closeShopDialog,
    renderShopDialog,
    openPauseDialog,
    resumeFromPause,
    openBattleSetupFromPause,
    restoreSetupSnapshot,
    openLoreDialog,
    startNewMatch,
    applyLanguage,
    applyOrientationMode,
    toggleCameraZoom,
    setPartnerStance,
    isForcedLandscape,
    isKaiAtBaseShop,
    addPopup,
    syncHud,
  });
  const { bindControls } = inputControls;
  let orientResizeTimer2: ReturnType<typeof setTimeout> | null = null;
  function scheduleRotationResize() {
    resize();
    if (Math.min(window.innerWidth, window.innerHeight) <= 620) {
      try { window.scrollTo(0, 1); } catch (_) {}
    }
    if (orientResizeTimer !== null) clearTimeout(orientResizeTimer);
    if (orientResizeTimer2 !== null) clearTimeout(orientResizeTimer2);
    orientResizeTimer = setTimeout(() => { orientResizeTimer = null; resize(); }, 120);
    orientResizeTimer2 = setTimeout(() => { orientResizeTimer2 = null; resize(); }, 320);
  }

  function resize() {
    if (!canvas) return;
    const shell = document.getElementById("game-shell");
    if (shell) shell.classList.toggle("force-landscape", orientationMode === "landscape" && window.innerHeight > window.innerWidth);
    const vw = Math.max(1, Math.round(canvas.clientWidth || window.innerWidth));
    const vh = Math.max(1, Math.round(canvas.clientHeight || window.innerHeight));
    if (!userSetZoom) baseZoom = getDefaultViewportZoom();
    const dpr = getEffectiveDpr();
    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let _consecutiveLoopErrors = 0;
  function loop(ts: number) {
    try {
      const safeTs = Number.isFinite(ts) ? ts : performance.now();
      if (!Number.isFinite(lastTs) || lastTs <= 0) lastTs = safeTs;
      const rawDelta = (safeTs - lastTs) / 1000;
      const rawDt = Number.isFinite(rawDelta) ? Math.max(0, Math.min(0.25, rawDelta)) : 0;
      const dt = Math.min(0.05, rawDt);
      lastTs = safeTs;
      update(dt, rawDt);
      if (S && S.running && !S.paused && !S.ended && !isPreBattleActive(S)) {
        if (S.duoCd > 0) S.duoCd = Math.max(0, S.duoCd - dt);
        const hasPartner = Boolean((S.allyPartners && S.allyPartners.length) || S.allyPartner);
        if (hasPartner && S.duoCd <= 0 && (S.duoSynergy || 0) < 100) {
          const chargeRate = (S.kai && S.kai.combatTimer > 0) ? 5.2 : 2.6;
          S.duoSynergy = Math.min(100, (S.duoSynergy || 0) + chargeRate * dt);
        }
      }
      render();
      _consecutiveLoopErrors = 0;
    } catch (err) {
      _consecutiveLoopErrors++;
      if (_consecutiveLoopErrors <= 3) {
        console.error("[KaiMLBB] Loop frame error recovered:", err);
      }
      if (_consecutiveLoopErrors >= 5) {
        console.warn("[KaiMLBB] Sustained Canvas 2D loop errors detected:", _consecutiveLoopErrors);
      }
    } finally {
      rafId = requestAnimationFrame(loop);
    }
  }

  let _engineInitialized = false;
  function init() {
    if (_engineInitialized) return;
    _engineInitialized = true;
    canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
    ctx = canvas.getContext("2d")!;
    miniCanvas = document.getElementById("minimap-canvas") as HTMLCanvasElement;
    miniCtx = miniCanvas.getContext("2d")!;

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      calmMode = true;
      document.documentElement.setAttribute("data-calm-mode", "true");
    }

    loadImages();
    S = createInitialState();
    resize();
    window.addEventListener("resize", scheduleRotationResize);
    window.addEventListener("orientationchange", scheduleRotationResize);
    if (screen.orientation && typeof screen.orientation.addEventListener === "function") {
      screen.orientation.addEventListener("change", scheduleRotationResize);
    }
    if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
      window.visualViewport.addEventListener("resize", scheduleRotationResize);
    }
    document.addEventListener("fullscreenchange", () => { syncFullscreenUi(); scheduleRotationResize(); });
    document.addEventListener("webkitfullscreenchange", () => { syncFullscreenUi(); scheduleRotationResize(); });
    bindControls();
    [["btn-stance-guard", "guard"], ["btn-stance-push", "push"], ["btn-stance-hunt", "hunt"], ["btn-stance-sweep", "sweep"]].forEach(([id, st]) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => setPartnerStance(st));
    });
    const upgPartnerBtn = document.getElementById("btn-upgrade-partner");
    if (upgPartnerBtn) upgPartnerBtn.addEventListener("click", () => upgradeAllyPartners());
    const duoBtn = document.getElementById("btn-duo-combo");
    if (duoBtn) duoBtn.addEventListener("click", () => triggerPartnerDuoCombo());
    const clBtn = document.getElementById("btn-chain-lightning");
    if (clBtn) clBtn.addEventListener("click", () => castChainLightningSpell());
    window.addEventListener("keydown", (ev: KeyboardEvent) => {
      if (ev.code !== "Digit6" || ev.repeat) return;
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const dlg = document.getElementById("start-dialog") as HTMLDialogElement | null;
      if (dlg && dlg.open) return;
      castChainLightningSpell();
    });
    // v8.38.1 (H9): Duo Combo hotkey is now routed cleanly through keybinds.ts ("duoCombo") in inputControls.ts
    ["btn-aphorism-mute", "btn-aphorism-mute-start"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => toggleAphorismMute());
    });
    applyLanguage();
    updateLoadoutSkillIcons();
    updateStatusSkillIcon();
    updateBattleSpellIcon();
    renderEquippedStrip();

    const openStartDialog = () => {
      const startDlg = (document.getElementById("start-dialog") as HTMLDialogElement | null);
      if (startDlg && !startDlg.open && !(S && S.running)) {
        startDlg.showModal();
        startDlg.scrollTop = 0;
        requestAnimationFrame(() => { startDlg.scrollTop = 0; });
      }
    };
    const bootEl = document.getElementById("boot-loader");
    if (bootEl && !bootEl.hasAttribute("hidden") && !bootEl.classList.contains("boot-done")) {
      void readyPromise.then(openStartDialog);
    } else {
      openStartDialog();
    }

    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function toggleTerrainDebug() {
    if (!S || !S.terrain) return false;
    S.terrain.debug = !S.terrain.debug;
    return S.terrain.debug;
  }
  function getState() { return S; }
  function castUltDebug(key = "kai") {
    if (key === "kai") castSkill("ult", 1, 0);
    else showUltComicBanner(key);
  }
  function setPartnerStance(stance: string) {
    if (!S) return;
    const list = S.allyPartners || (S.allyPartner ? [S.allyPartner] : []);
    if (!list.length) return;
    if (stance === "guard" || stance === "push" || stance === "hunt" || stance === "sweep") {
      list.forEach((ap: any) => { if (ap) ap.stance = stance; });
      if (S.allyPartner) {
        const popLbl = stance === "sweep" ? (lang === "zh" ? "👁 掃蕩敵眼！" : "👁 WARD SWEEP!") : stance.toUpperCase();
        addPopup(S.allyPartner.x, S.allyPartner.y - 68, popLbl, stance === "sweep" ? "#fde047" : "#5eead4");
        if (stance === "sweep") addShockwave(S.allyPartner.x, S.allyPartner.y, 95, "#fde047");
      }
      syncHud();
    }
  }
  function triggerClashDebug() {
    showUltComicBanner("kai");
    setTimeout(() => showUltComicBanner("void"), 120);
  }

  window.addEventListener("load", init);
  let duoStripTimer: number | null = null;
  let duoHideTimer: number | null = null;
  function showDuoComicStrip(comboKey: string) {
    const strip = document.getElementById("duo-comic-strip");
    const imgEl = document.getElementById("duo-comic-img") as HTMLImageElement | null;
    const tagEl = document.getElementById("duo-comic-tag");
    const titleEl = document.getElementById("duo-comic-title");
    const subEl = document.getElementById("duo-comic-sub");
    if (!strip || !imgEl) return;
    const combos = (window.KaiMLBB.DATA && window.KaiMLBB.DATA.DUO_COMBOS) || {};
    const isVoidDuo = Boolean(S && S.playerFaction === "void") || comboKey === "bug_king" || comboKey.endsWith("_king") || Boolean(PARALLEL_KINGS && PARALLEL_KINGS[comboKey]);
    const normKey = (PARALLEL_KINGS && PARALLEL_KINGS[comboKey] && !comboKey.endsWith("_king")) ? `${comboKey}_king` : comboKey;
    const def = combos[normKey] || combos[comboKey] || (isVoidDuo ? combos.bug_king : combos.sage);
    if (!def) return;
    const srcUrl = ASSETS[def.imgKey] || (isVoidDuo ? ASSETS.comicUltBugKing : ASSETS.comicDuoSageLin);
    if (imgEl.src !== srcUrl) imgEl.src = srcUrl;
    strip.style.borderColor = def.accent || "#fde047";
    if (tagEl) {
      tagEl.textContent = lang === "zh" ? "⚡ 雙人合擊" : "⚡ DUO COMBO";
      tagEl.style.background = def.accent || "#fde047";
    }
    if (titleEl) titleEl.textContent = (def.title && (def.title[lang] || def.title.en)) || "DUO COMBO!";
    if (subEl) subEl.textContent = (def.sub && (def.sub[lang] || def.sub.en)) || "";
    strip.hidden = false;
    strip.classList.remove("show");
    void strip.offsetWidth;
    strip.classList.add("show");
    if (duoStripTimer) window.clearTimeout(duoStripTimer);
    if (duoHideTimer) { window.clearTimeout(duoHideTimer); duoHideTimer = null; }
    duoStripTimer = window.setTimeout(() => {
      duoStripTimer = null;
      strip.classList.remove("show");
      duoHideTimer = window.setTimeout(() => { duoHideTimer = null; strip.hidden = true; }, 220);
    }, 1050);
  }

  function castChainLightningSpell() {
    if (!S || !S.running || S.paused || S.ended || isPreBattleActive(S) || !S.kai || S.kai.hp <= 0 || S.kai.respawnTimer > 0) return;
    if ((S.kai.stunTimer || 0) > 0 || (S.kai.statuses && (S.kai.statuses.freeze || S.kai.statuses.silence))) return;
    const stAny: any = S;
    if ((stAny.chainLightningCd || 0) > 0) return;
    if (S.kai.mp < 45) {
      addPopup(S.kai.x, S.kai.y - 54, "LOW MP (45)", "#38bdf8");
      return;
    }
    const eHeroes = (S.enemyHeroes || [S.rival]).filter((rv: any) => rv && rv.hp > 0 && (rv.respawnTimer || 0) <= 0);
    const minions = (S.enemies || []).filter((e: any) => e && e.hp > 0);
    const neutrals = (S.neutrals || []).filter((n: any) => n && n.hp > 0);
    const allTargets: any[] = [...eHeroes, ...minions, ...neutrals];
    const heroSet = new Set(eHeroes);
    const neutralSet = new Set(neutrals);
    const baseDmg = Math.round(115 + (S.kai.atk || 65) * 1.15 + (S.kai.level || 1) * 14);
    const hops = computeChainLightningHops(S.kai.x, S.kai.y, allTargets, {
      baseDamage: baseDmg,
      maxJumps: 5,
      decayFactor: 0.82,
      hopRadius: 340,
      firstRange: 500,
      waterBonus: true,
      isWaterZone: (z) => Boolean(TERRAIN && typeof TERRAIN.isWaterZone === "function" && TERRAIN.isWaterZone(z)),
    });
    if (hops.length === 0) {
      addPopup(S.kai.x, S.kai.y - 54, "NO TARGET IN RANGE", "#fde047");
      return;
    }
    S.kai.mp = Math.max(0, S.kai.mp - 45);
    stAny.chainLightningCd = 10.0;
    if (!Array.isArray(stAny.chainLightningArcs)) stAny.chainLightningArcs = [];
    for (const h of hops) {
      const tType = heroSet.has(h.target) ? "rival" : neutralSet.has(h.target) ? "neutral" : "minion";
      damageTarget({ type: tType as any, ref: h.target, dist: 0 }, h.damage, true, "skill");
      applyStatus(h.target, "chill", 1.2, 0, true, 1);
      addPopup(h.target.x, h.target.y - 46, `⚡-${h.damage}${h.waterBoosted ? "💧" : ""}`, h.waterBoosted ? "#38bdf8" : "#fde047");
      stAny.chainLightningArcs.push({
        fromX: h.fromX,
        fromY: h.fromY,
        toX: h.target.x,
        toY: h.target.y,
        hopIndex: h.hopIndex,
        createdAt: S.time,
        duration: 0.42,
        waterBoosted: h.waterBoosted,
        seed: Math.floor(S.time * 100) + h.hopIndex * 37,
      });
    }
    addComicCallout(S.kai.x, S.kai.y - 84, `CHAIN LIGHTNING ×${hops.length}!`, "#fde047", "#0c4a6e", 0.95);
    if (AUDIO && typeof AUDIO.sfx === "function") AUDIO.sfx("combo3_thunder");
  }

    function triggerPartnerDuoCombo(forceDebug = false) {
    if (!S || (!forceDebug && (!S.running || S.paused || S.ended || isPreBattleActive(S)))) return false;
    const list = (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).filter((p: any) => p && p.respawnTimer <= 0);
    if (!list.length) return false;
    const k = S.kai;
    if (!forceDebug && k.respawnTimer > 0) return false;
    let partner = list[0];
    let bestD = Math.hypot(partner.x - k.x, partner.y - k.y);
    for (let i = 1; i < list.length; i++) {
      const d = Math.hypot(list[i].x - k.x, list[i].y - k.y);
      if (d < bestD) { bestD = d; partner = list[i]; }
    }
    if (!forceDebug) {
      if ((S.duoCd || 0) > 0 || (S.duoSynergy || 0) < 100) return false;
      if (bestD > 460) {
        addPopup(k.x, k.y - 54, lang === "zh" ? "靠近夥伴發動合擊！" : "Move closer to Partner!", "#fde047");
        return false;
      }
    }
    S.duoSynergy = 0;
    S.duoCd = 20;
    const isVoidTeamDuo = S.playerFaction === "void";
    const rawPartnerKey = partner.variantKey && partner.variantKey !== "void"
      ? `${partner.variantKey}_king`
      : (partner.archetypeKey || "");
    const comboKey = isVoidTeamDuo
      ? ((rawPartnerKey && rawPartnerKey !== "kai") ? rawPartnerKey : (k.heroKey || "bug_king"))
      : ((partner.archetypeKey && partner.archetypeKey !== "kai")
          ? partner.archetypeKey
          : ((k.heroKey && k.heroKey !== "kai") ? k.heroKey : "sage"));
    showDuoComicStrip(comboKey);
    if (AUDIO) {
      if (isVoidTeamDuo && typeof AUDIO.sfx === "function") AUDIO.sfx("void_ult");
      else if (typeof AUDIO.ult === "function") AUDIO.ult();
    }

    const midX = (k.x + partner.x) * 0.5;
    const midY = (k.y + partner.y) * 0.5;
    const heroSet = new Set(S.enemyHeroes || [S.rival]);
    const neutralSet = new Set(S.neutrals || []);
    const enemies = [...(S.enemyHeroes || [S.rival]), ...S.enemies, ...(S.neutrals || [])].filter((e: any) => e && e.hp > 0 && (e.respawnTimer || 0) <= 0);
    const dealDuoDamage = (e: any, dmg: number) => {
      const tType = heroSet.has(e) ? "rival" : (neutralSet.has(e) ? "neutral" : "enemy");
      damageTarget({ type: tType, ref: e, dist: 0 }, dmg, true, "skill");
    };

    if (isVoidTeamDuo) {
      const voidDuoMeta: Record<string, { col: string; status: "burn" | "chill" | "poison" | "bleed"; en: string; zh: string }> = {
        bug_king:       { col: "#c084fc", status: "poison", en: "⚡ ABYSSAL SWARM CONVERGENCE!", zh: "⚡ 深淵蟲潮合擊！" },
        frost_king:     { col: "#38bdf8", status: "chill",  en: "⚡ GLACIAL VOID SHATTER!",      zh: "⚡ 冰晶虛空碎裂！" },
        clockwork_king: { col: "#fbbf24", status: "bleed",  en: "⚡ CHRONO GEAR OVERLOAD!",      zh: "⚡ 齒輪時空超載！" },
        solar_king:     { col: "#fb923c", status: "burn",   en: "⚡ ECLIPSE FLARE CATACLYSM!",   zh: "⚡ 蝕日焚天裂變！" },
        phantom_king:   { col: "#e879f9", status: "poison", en: "⚡ PHANTOM RIFT AMBUSH!",       zh: "⚡ 幻影裂隙突襲！" },
        venom_king:     { col: "#a3e635", status: "poison", en: "⚡ VENOMOUS MIASMA ERUPTION!",  zh: "⚡ 劇毒瘴氣爆發！" },
        storm_king:     { col: "#facc15", status: "chill",  en: "⚡ TEMPEST LIGHTNING BARRAGE!", zh: "⚡ 疾雷風暴齊射！" },
      };
      const vm = voidDuoMeta[comboKey] || voidDuoMeta.bug_king;
      k.shield = Math.min(k.maxHp * 0.65, (k.shield || 0) + 280);
      partner.shield = Math.min(partner.maxHp * 0.65, (partner.shield || 0) + 280);
      k.hasteTimer = Math.max(k.hasteTimer || 0, 3.0);
      addShockwave(midX, midY, 310, vm.col);
      addShockwave(midX, midY, 195, "#a855f7");
      S.voidBursts.push({ x: midX, y: midY, row: 3, rot: 0, size: 320, life: 0.48, maxLife: 0.48 });
      spawnParticles(midX, midY, vm.col, 24);
      addPopup(midX, midY - 68, lang === "zh" ? vm.zh : vm.en, vm.col);
      enemies.forEach((e: any) => {
        if (Math.hypot(e.x - midX, e.y - midY) <= 330) {
          e.hitAnimT = 0.28;
          if (typeof e.slowTimer === "number") e.slowTimer = Math.max(e.slowTimer, 1.8);
          dealDuoDamage(e, 255);
          applyStatus(e, vm.status, 4.0, k.atk * 0.36, true);
          addPopup(e.x, e.y - 42, `-255 ${vm.status.toUpperCase()}!`, vm.col);
        }
      });
    } else if (comboKey === "ironwood") {
      k.shield = Math.min(k.maxHp * 0.65, (k.shield || 0) + 320);
      partner.shield = Math.min(partner.maxHp * 0.65, (partner.shield || 0) + 320);
      addShockwave(midX, midY, 290, "#f59e0b");
      addPopup(midX, midY - 68, lang === "zh" ? "⚡ 蒼竹神盾震擊!" : "⚡ AEGIS FORTRESS SLAM!", "#fbbf24");
      enemies.forEach((e: any) => {
        if (Math.hypot(e.x - midX, e.y - midY) <= 310) {
          if ((e.freezeImmuneTimer || 0) <= 0) e.stunTimer = Math.max(e.stunTimer || 0, 1.25);
          e.slowTimer = Math.max(e.slowTimer || 0, 1.6);
          e.hitAnimT = 0.3;
          dealDuoDamage(e, 260);
          addPopup(e.x, e.y - 42, "-260 STUN!", "#fbbf24");
        }
      });
    } else if (comboKey === "sunpetal") {
      k.hasteTimer = Math.max(k.hasteTimer || 0, 4.0);
      addShockwave(midX, midY, 240, "#fb7185");
      addPopup(midX, midY - 68, lang === "zh" ? "⚡ 金晨花雨連射!" : "⚡ GOLDEN DAWN VOLLEY!", "#fda4af");
      const sorted = enemies.slice().sort((a: any, b: any) => Math.hypot(a.x - midX, a.y - midY) - Math.hypot(b.x - midX, b.y - midY));
      const baseAng = sorted[0] ? Math.atan2(sorted[0].y - midY, sorted[0].x - midX) : (k.facing < 0 ? Math.PI : 0);
      for (let i = 0; i < 9; i++) {
        const ang = baseAng + (i - 4) * 0.14;
        if (S.projectiles.length < 250) {
          S.projectiles.push({
            team: "ally", x: midX, y: midY,
            vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
            r: 14, dmg: 115, life: 0.95, color: "#fb7185",
            hitIds: new Set(), fromKai: true
          });
        }
      }
    } else {
      const healK = Math.round(k.maxHp * 0.35);
      const healP = Math.round(partner.maxHp * 0.35);
      k.hp = Math.min(k.maxHp, k.hp + healK);
      partner.hp = Math.min(partner.maxHp, partner.hp + healP);
      k.statuses = {}; k.slowTimer = 0;
      partner.statuses = {}; partner.slowTimer = 0;
      addShockwave(midX, midY, 320, "#34d399");
      addPopup(k.x, k.y - 54, `+${healK} CLEANSE!`, "#34d399");
      addPopup(partner.x, partner.y - 54, `+${healP} CLEANSE!`, "#2dd4bf");
      enemies.forEach((e: any) => {
        if (Math.hypot(e.x - midX, e.y - midY) <= 330) {
          e.hitAnimT = 0.25;
          dealDuoDamage(e, 220);
          addPopup(e.x, e.y - 42, "-220 PURIFY!", "#6ee7b7");
        }
      });
    }
    syncHud();
    return true;
  }

  function upgradeAllyPartners() {
    if (!S || !S.running || S.ended) return false;
    const list = (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).filter(Boolean);
    if (!list.length) return false;
    const tier = S.partnerUpgradeTier || 0;
    if (tier >= 5) {
      addPopup(S.kai.x, S.kai.y - 54, lang === "zh" ? "夥伴裝備已滿級！" : "Partner Gear MAX!", "#fde047");
      return false;
    }
    const cost = 140 + tier * 40;
    if (S.kai.shards < cost) {
      addPopup(S.kai.x, S.kai.y - 54, lang === "zh" ? `需要 ${cost}✨` : `Need ${cost}✨`, "#f87171");
      return false;
    }
    S.kai.shards -= cost;
    S.partnerUpgradeTier = tier + 1;
    list.forEach((ap: any) => {
      ap.upgradeTier = S.partnerUpgradeTier;
      ap.maxHp += 220;
      ap.hp = Math.min(ap.maxHp, ap.hp + 220);
      ap.atk += 18;
      ap.speed = Math.min(340, (ap.speed || 210) + 10);
      ap.shield = (ap.shield || 0) + 160;
      addShockwave(ap.x, ap.y, 110, "#fde047");
      spawnParticles(ap.x, ap.y, "#6ee7b7", 14);
      addPopup(ap.x, ap.y - 68, lang === "zh" ? `夥伴聖物 T${S.partnerUpgradeTier} ↑` : `Partner Relic T${S.partnerUpgradeTier} ↑`, "#fde047");
    });
    AUDIO.sfx("buy");
    showAnnouncer(lang === "zh" ? `夥伴已購買聖物升級 (T${S.partnerUpgradeTier})！` : `ALLY COMPANIONS UPGRADED TO TIER ${S.partnerUpgradeTier}!`);
    updateShopUI();
    syncHud();
    return true;
  }

  return { init, readyPromise, getAssetPipelineStats, startNewMatch, openShopDialog, closeShopDialog, openPauseDialog, openBattleSetupFromPause, resumeFromPause, toggleTerrainDebug, getState, castUltDebug, triggerClashDebug, triggerPartnerDuoCombo, tryDetonateLotusMark, setPartnerStance, upgradeAllyPartners, toggleAphorismMute, isAphorismMuted: () => aphorismMuted, selectMap, toggleCameraZoom, setCameraZoom, getKeybinds: () => ({ ...keybinds }), getAiHpPct, setAiHpPct, getAiProfile, setAiProfile, getShowAiTelemetry, setShowAiTelemetry, getControlMode, setControlMode, cycleControlMode: () => setControlMode(nextControlMode(controlMode), true), exportMatchTelemetry, getLazyLoaderStats: () => getLazyLoaderStats(selectedMapId, IMGS), getMapAssetLoadProgress: () => getMapAssetLoadProgress(selectedMapId, IMGS, ASSETS as Record<string, string>), getPreBattleState: () => ({ active: isPreBattleActive(S), secondsLeft: getPreBattleSecondsLeft(S), timer: S ? (S.preBattleTimer || 0) : 0 }), skipPreBattleDebug: () => { if (S && isPreBattleActive(S)) { S.preBattleTimer = 0.01; update(0.05, 0.05); } }, getActiveMapProps: () => getActiveMapProps(selectedMapId), getMapAiAdvantage: () => getMapAiAdv(), getTilemapTelemetry: () => getTilemapTelemetry(selectedMapId) };
})();

export {};
