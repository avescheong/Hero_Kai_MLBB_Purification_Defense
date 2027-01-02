import { applyShieldedDamage } from "./combatPrimitives";
import { ensureAssetLoaded } from "./assetPipeline";
import { ASSETS } from "../data/assets";
import { isPointInAllyVision } from "./fogAndWards";
import { computeRespawnSeconds } from "./combatBalance";
import { computeStereoPan, evaluateZJumpArc, renderAirborneFloorTelegraph, renderLandingImpactFlash, syncLeapAudioTriggers } from "./leapPhysics";
export interface BossLackey {
  id: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  atk: number;
  spd: number;
  atkCd: number;
  slowTimer: number;
  stunTimer: number;
  flashTimer: number;
  animT: number;
  statuses: Record<string, any>;
}

export interface RelicAltarState {
  active: boolean;
  x: number;
  y: number;
  r: number;
  captureTime: number;
  progress: number;
  capturerRef: any | null;
  capturerTeam: "ally" | "enemy" | null;
  contested: boolean;
  relicId: string;
  fullWarnCd: number;
}

export type BiomeFloorEffectType = "lava" | "roots" | "spores" | "thunder";

export interface BiomeFinisherConfig {
  effectType: BiomeFloorEffectType;
  label: { en: string; zh: string };
  hazardPopup: { en: string; zh: string };
  hazardRadius: number;
  dotAtkMult: number;
  slowSec: number;
  stunOnPulse: number;
}

export interface BossGroundCrack {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  seed: number;
  color: string;
  heavy: boolean;
  isFinisher?: boolean;
  hazardActive?: boolean;
  tickCd?: number;
  tickCount?: number;
  effectType?: BiomeFloorEffectType;
}

export interface BiomeGuardianProfile {
  variantKey: string;
  sheetKey: string;
  name: { en: string; zh: string };
  accentColor: string;
  crackGlow: string;
  ringColor: string;
  dustColor: string;
  floorQuad: number;
  hpMult: number;
  atkMult: number;
  spd: number;
  finisher: BiomeFinisherConfig;
}

export const BIOME_GUARDIAN_PROFILES: Record<string, BiomeGuardianProfile> = {
  royal_causeway_modular: {
    variantKey: "obsidian_warden",
    sheetKey: "obsidianWardenSheet",
    name: { en: "OBSIDIAN WARDEN", zh: "黑曜聖殿巨獸" },
    accentColor: "#f59e0b",
    crackGlow: "#fbbf24",
    ringColor: "rgba(251, 191, 36, 0.72)",
    dustColor: "#d97706",
    floorQuad: 0,
    hpMult: 1.0,
    atkMult: 1.0,
    spd: 92,
    finisher: {
      effectType: "lava",
      label: { en: "MAGMA FISSURE!", zh: "熔岩裂地爆！" },
      hazardPopup: { en: "LAVA BURN", zh: "熔岩灼燒" },
      hazardRadius: 128,
      dotAtkMult: 0.22,
      slowSec: 0,
      stunOnPulse: 0,
    },
  },
  sanctuary_valley_modular: {
    variantKey: "sylvan_treant",
    sheetKey: "sylvanTreantSheet",
    name: { en: "SYLVAN ELDER TREANT", zh: "翠林古木樹王" },
    accentColor: "#34d399",
    crackGlow: "#6ee7b7",
    ringColor: "rgba(52, 211, 153, 0.74)",
    dustColor: "#10b981",
    floorQuad: 1,
    hpMult: 1.04,
    atkMult: 1.0,
    spd: 88,
    finisher: {
      effectType: "roots",
      label: { en: "BRIAR ROOTS!", zh: "荊棘根鎖陣！" },
      hazardPopup: { en: "ROOTED!", zh: "樹根纏繞！" },
      hazardRadius: 132,
      dotAtkMult: 0.16,
      slowSec: 0.75,
      stunOnPulse: 0,
    },
  },
  luminous_mire_modular: {
    variantKey: "mire_behemoth",
    sheetKey: "mireBehemothSheet",
    name: { en: "MIRE SPORE BEHEMOTH", zh: "螢沼孢子巨獸" },
    accentColor: "#22d3ee",
    crackGlow: "#67e8f9",
    ringColor: "rgba(34, 211, 238, 0.74)",
    dustColor: "#06b6d4",
    floorQuad: 2,
    hpMult: 1.02,
    atkMult: 1.02,
    spd: 90,
    finisher: {
      effectType: "spores",
      label: { en: "SPORE GEYSER!", zh: "毒沼孢子泉！" },
      hazardPopup: { en: "SPORE VENOM", zh: "劇毒孢子" },
      hazardRadius: 132,
      dotAtkMult: 0.19,
      slowSec: 0.55,
      stunOnPulse: 0,
    },
  },
  sakura_shrine_modular: {
    variantKey: "sakura_komainu",
    sheetKey: "sakuraKomainuSheet",
    name: { en: "CRIMSON KOMAINU GUARDIAN", zh: "緋櫻狛犬神將" },
    accentColor: "#fb7185",
    crackGlow: "#fda4af",
    ringColor: "rgba(251, 113, 133, 0.76)",
    dustColor: "#f43f5e",
    floorQuad: 3,
    hpMult: 1.06,
    atkMult: 1.05,
    spd: 96,
    finisher: {
      effectType: "thunder",
      label: { en: "THUNDER SEAL!", zh: "緋雷鎮魂印！" },
      hazardPopup: { en: "THUNDER SHOCK!", zh: "緋雷震擊！" },
      hazardRadius: 130,
      dotAtkMult: 0.21,
      slowSec: 0,
      stunOnPulse: 2,
    },
  },
};

export function getBiomeGuardianProfile(mapId?: string): BiomeGuardianProfile {
  return (mapId && BIOME_GUARDIAN_PROFILES[mapId]) || BIOME_GUARDIAN_PROFILES.royal_causeway_modular;
}

export interface NeutralBossState {
  id: string;
  mapId?: string;
  variantKey?: string;
  sheetKey?: string;
  name?: { en: string; zh: string };
  accentColor?: string;
  crackGlow?: string;
  ringColor?: string;
  dustColor?: string;
  walkPhase?: number;
  lastStepIdx?: number;
  slamCount?: number;
  finisherActive?: boolean;
  slamWindupDur?: number;
  slamImpactDur?: number;
  slamWindupT?: number;
  slamImpactT?: number;
  slamTargetX?: number;
  slamTargetY?: number;
  roarAnimT?: number;
  cracks?: BossGroundCrack[];
  pitX: number;
  pitY: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  atk: number;
  spd: number;
  leashR: number;
  respawnTimer: number;
  atkCd: number;
  slowTimer: number;
  stunTimer: number;
  flashTimer: number;
  animT: number;
  cycle: number;
  aggroTarget: any | null;
  aggroTimer: number;
  statuses: Record<string, any>;
  aiHpMult?: number;
  lackies: BossLackey[];
  altar: RelicAltarState;
}

export const SPECIAL_BOSS_RELIC = {
  id: "heart_of_sanctuary",
  cost: 0,
  col: 3,
  row: 2,
  name: { en: "Heart of Sanctuary", zh: "聖殿之心聖物" },
  stat: {
    en: "+55 Power, +450 HP, +15% Spd, +15% Lifesteal (Limit 1/Hero)",
    zh: "+55 淨化力、+450 生命、+15% 移速、+15% 汲取（每英雄限1）",
  },
  apply: (hero: any) => {
    const prevSpd = hero.speed || 220;
    const nextSpd = Math.round(prevSpd * 1.15);
    const prevLs = hero.lifesteal || 0;
    const nextLs = Math.min(0.45, prevLs + 0.15);
    hero.atk = (hero.atk || 50) + 55;
    hero.maxHp = (hero.maxHp || 1200) + 450;
    hero.hp = Math.min(hero.maxHp, (hero.hp || 0) + 450);
    hero.speed = nextSpd;
    hero.lifesteal = nextLs;
    hero._specialRelicSpeedDelta = nextSpd - prevSpd;
    hero._specialRelicLifestealDelta = Number((nextLs - prevLs).toFixed(6));
    hero.hasSpecialRelic = true;
    hero.specialRelicId = "heart_of_sanctuary";
  },
  unapply: (hero: any) => {
    hero.atk = Math.max(20, (hero.atk || 50) - 55);
    hero.maxHp = Math.max(400, (hero.maxHp || 1200) - 450);
    hero.hp = Math.min(hero.hp, hero.maxHp);
    if (typeof hero._specialRelicSpeedDelta === "number") {
      hero.speed = Math.max(100, (hero.speed || 220) - hero._specialRelicSpeedDelta);
    } else {
      hero.speed = Math.round((hero.speed || 220) / 1.15);
    }
    const lsDelta = typeof hero._specialRelicLifestealDelta === "number" ? hero._specialRelicLifestealDelta : 0.15;
    hero.lifesteal = Math.max(0, Number(((hero.lifesteal || 0) - lsDelta).toFixed(6)));
    delete hero._specialRelicSpeedDelta;
    delete hero._specialRelicLifestealDelta;
    hero.hasSpecialRelic = false;
    hero.specialRelicId = null;
  },
};

const LACKEY_OFFSETS: [number, number][] = [
  [-86, -62],
  [86, -62],
  [-86, 62],
  [86, 62],
];

export function spawnBossLackies(pitX: number, pitY: number, cycle: number, aiHpMult = 1.0): BossLackey[] {
  const hpScale = (1 + cycle * 0.12) * aiHpMult;
  return LACKEY_OFFSETS.map(([ox, oy], idx) => {
    const maxHp = Math.round(680 * hpScale);
    return {
      id: `nb_lackey_${cycle}_${idx}`,
      homeX: pitX + ox,
      homeY: pitY + oy,
      x: pitX + ox,
      y: pitY + oy,
      r: 22,
      hp: maxHp,
      maxHp,
      atk: Math.round(24 * hpScale),
      spd: 122,
      atkCd: 0,
      slowTimer: 0,
      stunTimer: 0,
      flashTimer: 0,
      animT: idx * 0.9,
      statuses: {},
    };
  });
}

export function createNeutralBossState(pit: { x: number; y: number }, aiHpMult = 1.0, mapId = "royal_causeway_modular"): NeutralBossState {
  const prof = getBiomeGuardianProfile(mapId);
  const baseMaxHp = Math.max(1800, Math.round(6900 * aiHpMult * prof.hpMult));
  return {
    id: `${prof.variantKey}_boss`,
    mapId,
    variantKey: prof.variantKey,
    sheetKey: prof.sheetKey,
    name: prof.name,
    accentColor: prof.accentColor,
    crackGlow: prof.crackGlow,
    ringColor: prof.ringColor,
    dustColor: prof.dustColor,
    walkPhase: 0,
    lastStepIdx: -1,
    slamCount: 0,
    finisherActive: false,
    slamWindupDur: 0.38,
    slamImpactDur: 0.42,
    slamWindupT: 0,
    slamImpactT: 0,
    slamTargetX: pit.x,
    slamTargetY: pit.y,
    roarAnimT: 0.9,
    cracks: [],
    pitX: pit.x,
    pitY: pit.y,
    x: pit.x,
    y: pit.y,
    r: 46,
    hp: baseMaxHp,
    maxHp: baseMaxHp,
    baseMaxHp,
    aiHpMult,
    atk: Math.round(46 * prof.atkMult),
    spd: prof.spd,
    leashR: 245,
    respawnTimer: 0,
    atkCd: 0,
    slowTimer: 0,
    stunTimer: 0,
    flashTimer: 0,
    animT: 0,
    cycle: 0,
    aggroTarget: null,
    aggroTimer: 0,
    statuses: {},
    lackies: spawnBossLackies(pit.x, pit.y, 0, aiHpMult),
    altar: {
      active: false,
      x: pit.x,
      y: pit.y,
      r: 96,
      captureTime: 10.0,
      progress: 0,
      capturerRef: null,
      capturerTeam: null,
      contested: false,
      relicId: SPECIAL_BOSS_RELIC.id,
      fullWarnCd: 0,
    },
  };
}

export function getLivingLackeyCount(nb: NeutralBossState | null | undefined): number {
  if (!nb) return 0;
  let c = 0;
  for (let i = 0; i < nb.lackies.length; i++) {
    if (nb.lackies[i].hp > 0) c++;
  }
  return c;
}

export function getBossDamageMultiplier(nb: NeutralBossState | null | undefined): number {
  const alive = getLivingLackeyCount(nb);
  return Math.max(0.6, 1 - alive * 0.1);
}

export function onNeutralBossDefeated(
  nb: NeutralBossState,
  deps: {
    AUDIO: any;
    addShockwave: (x: number, y: number, r: number, col: string) => void;
    spawnParticles: (x: number, y: number, col: string, n: number) => void;
    showAnnouncer: (msg: string) => void;
    lang: string;
  }
): void {
  nb.hp = 0;
  nb.respawnTimer = 95;
  nb.aggroTarget = null;
  nb.cracks = [];
  nb.slamWindupT = 0;
  nb.slamImpactT = 0;
  nb.finisherActive = false;
  nb.roarAnimT = 0;
  // Activate the 10-second Special Relic Altar at the pit spot!
  nb.altar.active = true;
  nb.altar.x = nb.pitX;
  nb.altar.y = nb.pitY;
  nb.altar.progress = 0;
  nb.altar.capturerRef = null;
  nb.altar.capturerTeam = null;
  nb.altar.contested = false;
  (nb.altar as any).expireTimer = 75;
  deps.AUDIO.sfx("colossus");
  deps.addShockwave(nb.pitX, nb.pitY, 170, "#fbbf24");
  deps.spawnParticles(nb.pitX, nb.pitY, "#fde047", 30);
  const bossLabel = (nb.name && (nb.name[deps.lang as "en" | "zh"] || nb.name.en)) || (deps.lang === "zh" ? "聖殿巨獸" : "BIOME GUARDIAN");
  deps.showAnnouncer(
    deps.lang === "zh"
      ? `${bossLabel} 已被擊敗！站立聖壇 10 秒奪取「聖殿之心」！`
      : `${bossLabel.toUpperCase()} DEFEATED! STAND 10s ON ALTAR FOR SPECIAL RELIC!`
  );
}

export function updateNeutralBoss(
  dt: number,
  S: any,
  deps: {
    AUDIO: any;
    lang: string;
    addShockwave: (x: number, y: number, r: number, col: string) => void;
    spawnParticles: (x: number, y: number, col: string, n: number) => void;
    addPopup: (x: number, y: number, txt: string, col: string) => void;
    showAnnouncer: (msg: string) => void;
    applyDamageToKai: (dmg: number, fromRival?: boolean, ref?: any) => void;
    applyDamageToAllyPartner?: (partner: any, dmg: number) => void;
    renderEquippedStrip: () => void;
    updateShopUI: () => void;
    TERRAIN?: any;
    worldW?: number;
    worldH?: number;
  }
): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const nb: NeutralBossState | undefined = S.neutralBoss;
  if (!nb) return;

  const terrainApi = deps.TERRAIN || (typeof window !== "undefined" ? (window as any).KaiMLBB?.TERRAIN : null);
  const isWallBlocked = (ax: number, ay: number, bx: number, by: number): boolean =>
    Boolean(terrainApi && typeof terrainApi.isBlockedByWall === "function" && terrainApi.isBlockedByWall(ax, ay, bx, by));
  const resolveEntity = (u: any) => {
    if (terrainApi && typeof terrainApi.resolveObstacles === "function") {
      const w = deps.worldW || (S.world && S.world.W) || 3840;
      const h = deps.worldH || (S.world && S.world.H) || 2160;
      terrainApi.resolveObstacles(u, false, w, h);
    }
  };

  const k = S.kai;
  const allyHeroes: any[] = [];
  if (k && k.respawnTimer <= 0) allyHeroes.push(k);
  const partners = S.allyPartners || [];
  for (let i = 0; i < partners.length; i++) {
    if (partners[i] && partners[i].respawnTimer <= 0) allyHeroes.push(partners[i]);
  }
  const enemyHeroes: any[] = [];
  const eList = S.enemyHeroes && S.enemyHeroes.length ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
  for (let i = 0; i < eList.length; i++) {
    if (eList[i] && eList[i].respawnTimer <= 0) enemyHeroes.push(eList[i]);
  }
  const allHeroes = allyHeroes.concat(enemyHeroes);

  // 1. Active 10-second Special Relic Altar Capture Loop
  const alt = nb.altar;
  if (alt.active) {
    alt.fullWarnCd = Math.max(0, alt.fullWarnCd - dt);
    const rSq = alt.r * alt.r;
    const alliesIn: any[] = [];
    const enemiesIn: any[] = [];
    for (let i = 0; i < allyHeroes.length; i++) {
      const h = allyHeroes[i];
      const dx = h.x - alt.x, dy = h.y - alt.y;
      if (dx * dx + dy * dy <= rSq) alliesIn.push(h);
    }
    for (let i = 0; i < enemyHeroes.length; i++) {
      const h = enemyHeroes[i];
      const dx = h.x - alt.x, dy = h.y - alt.y;
      if (dx * dx + dy * dy <= rSq) enemiesIn.push(h);
    }

    if (alliesIn.length > 0 && enemiesIn.length > 0) {
      alt.contested = true;
    } else {
      alt.contested = false;
      const teamList = alliesIn.length > 0 ? alliesIn : enemiesIn;
      const team: "ally" | "enemy" | null = alliesIn.length > 0 ? "ally" : (enemiesIn.length > 0 ? "enemy" : null);
      // Pick first eligible hero without a Special Relic (limit 1 per hero!)
      let eligible: any = null;
      for (let i = 0; i < teamList.length; i++) {
        const h = teamList[i];
        if (h.hasSpecialRelic) continue;
        if (h === k) {
          const freeSlot = k.inventory.findIndex((x: any) => x === null);
          if (freeSlot === -1) {
            if (alt.fullWarnCd <= 0) {
              alt.fullWarnCd = 2.5;
              deps.addPopup(alt.x, alt.y - 54, deps.lang === "zh" ? "背包已滿 (6/6)！" : "Inventory Full (6/6)!", "#f87171");
            }
            continue;
          }
        }
        eligible = h;
        break;
      }

      if (eligible && team) {
        if (alt.capturerTeam && alt.capturerTeam !== team) {
          alt.progress = 0;
        }
        alt.capturerRef = eligible;
        alt.capturerTeam = team;
        alt.progress = Math.min(alt.captureTime, alt.progress + dt);

        if (alt.progress >= alt.captureTime) {
          // Award Special Relic!
          SPECIAL_BOSS_RELIC.apply(eligible);
          if (eligible === k) {
            const slotIdx = k.inventory.findIndex((x: any) => x === null);
            if (slotIdx !== -1) {
              k.inventory[slotIdx] = { kind: "boss_relic", id: SPECIAL_BOSS_RELIC.id, qty: 1, cd: 0 };
            }
            deps.renderEquippedStrip();
            deps.updateShopUI();
          }
          alt.active = false;
          alt.progress = 0;
          alt.capturerRef = null;
          alt.capturerTeam = null;
          deps.AUDIO.sfx("craft");
          deps.addShockwave(eligible.x, eligible.y, 165, "#fde047");
          deps.spawnParticles(eligible.x, eligible.y, "#fde047", 32);
          const isVoidPlayer = S.playerFaction === "void";
          const heroLabel = (k && k.name && (k.name[deps.lang] || k.name.en))
            || (isVoidPlayer ? (deps.lang === "zh" ? "虛空蟲王" : "Bug King") : (deps.lang === "zh" ? "凱" : "Hero Kai"));
          const enemyFallback = eligible.isSanctuaryHero
            ? (deps.lang === "zh" ? "敵方聖殿英雄" : "Enemy Sanctuary Hero")
            : (deps.lang === "zh" ? "敵方蟲王" : "Enemy Bug King");
          const who =
            eligible === k
              ? heroLabel
              : (eligible.name ? (eligible.name[deps.lang] || eligible.name.en) : (team === "enemy" ? enemyFallback : (deps.lang === "zh" ? "我方英雄" : "Ally Hero")));
          deps.showAnnouncer(
            deps.lang === "zh"
              ? `${who} 奪得「聖殿之心」聖物！`
              : `${who} CLAIMED HEART OF SANCTUARY!`
          );
        }
      } else {
        // Decay when empty or only already-holding heroes stand inside
        alt.progress = Math.max(0, alt.progress - dt * 1.5);
        if (alt.progress <= 0) {
          alt.capturerRef = null;
          alt.capturerTeam = null;
        }
      }
    }
  }

  // 2. Boss Respawn Countdown (altar expires after 75s if unclaimed or deadlocked so boss never stalls)
  if (nb.hp <= 0) {
    if (alt.active && (alt.contested || alt.progress <= 0)) {
      (alt as any).expireTimer = ((alt as any).expireTimer ?? 75) - dt;
      if ((alt as any).expireTimer <= 0) {
        alt.active = false;
        alt.progress = 0;
        alt.contested = false;
        alt.capturerRef = null;
        alt.capturerTeam = null;
      }
    }
    if (!alt.active && nb.respawnTimer > 0) {
      nb.respawnTimer -= dt;
      if (nb.respawnTimer <= 0) {
        nb.cycle += 1;
        const scale = 1 + nb.cycle * 0.12;
        nb.maxHp = Math.round(nb.baseMaxHp * scale);
        nb.hp = nb.maxHp;
        nb.x = nb.pitX;
        nb.y = nb.pitY;
        const rProf = getBiomeGuardianProfile(nb.mapId);
        nb.atk = Math.round(46 * rProf.atkMult * scale);
        nb.aggroTarget = null;
        nb.statuses = {};
        nb.slowTimer = 0;
        nb.stunTimer = 0;
        nb.flashTimer = 0;
        nb.atkCd = 0;
        nb.slamCount = 0;
        nb.finisherActive = false;
        nb.slamWindupDur = 0.38;
        nb.slamImpactDur = 0.42;
        nb.slamWindupT = 0;
        nb.slamImpactT = 0;
        nb.roarAnimT = 1.1;
        nb.cracks = [{ x: nb.pitX, y: nb.pitY + 26, r: 82, life: 2.6, maxLife: 2.6, seed: nb.cycle * 7.3 + 1.1, color: nb.crackGlow || rProf.crackGlow, heavy: true }];
        nb.lackies = spawnBossLackies(nb.pitX, nb.pitY, nb.cycle, nb.aiHpMult || 1.0);
        deps.addShockwave(nb.pitX, nb.pitY, 150, nb.accentColor || "#c084fc");
        deps.showAnnouncer(
          deps.lang === "zh"
            ? `${(nb.name && nb.name.zh) || rProf.name.zh} 與 4 名護衛重新降臨！`
            : `${(nb.name && nb.name.en) || rProf.name.en} & 4 GUARDS HAVE RESPAWNED!`
        );
      }
    }
    return;
  }

  // 3. Boss & 4 Lackies Combat / Leash AI
  nb.animT += dt;
  nb.atkCd = Math.max(0, nb.atkCd - dt);
  nb.slowTimer = Math.max(0, nb.slowTimer - dt);
  nb.stunTimer = Math.max(0, nb.stunTimer - dt);
  nb.flashTimer = Math.max(0, nb.flashTimer - dt);

  // Acquire nearest unblocked hero within 190px of pit if not aggroed
  if (nb.aggroTarget) {
    const t = nb.aggroTarget;
    const distPit = Math.hypot(t.x - nb.pitX, t.y - nb.pitY);
    const distBossPit = Math.hypot(nb.x - nb.pitX, nb.y - nb.pitY);
    if (
      t.respawnTimer > 0 ||
      t.hp <= 0 ||
      distPit > nb.leashR ||
      distBossPit > nb.leashR + 24 ||
      isWallBlocked(nb.pitX, nb.pitY, t.x, t.y) ||
      isWallBlocked(nb.x, nb.y, t.x, t.y)
    ) {
      nb.aggroTarget = null;
    }
  }
  if (!nb.aggroTarget) {
    let best: any = null, bestD = 190;
    for (let i = 0; i < allHeroes.length; i++) {
      const h = allHeroes[i];
      const d = Math.hypot(h.x - nb.pitX, h.y - nb.pitY);
      if (d < bestD && !isWallBlocked(nb.pitX, nb.pitY, h.x, h.y) && !isWallBlocked(nb.x, nb.y, h.x, h.y)) {
        bestD = d;
        best = h;
      }
    }
    nb.aggroTarget = best;
  }

  const dealBossHit = (target: any, dmg: number) => {
    if (!Number.isFinite(dmg) || dmg <= 0) return;
    if (target === k) {
      deps.applyDamageToKai(dmg, false, null);
    } else if (target && target.hp > 0 && (target.respawnTimer || 0) <= 0) {
      if (target.recallTimer > 0) target.recallTimer = 0;
      const isPartner = Boolean(target.isPartner || (S.allyPartners && S.allyPartners.includes(target)));
      if (isPartner && typeof deps.applyDamageToAllyPartner === "function") {
        deps.applyDamageToAllyPartner(target, dmg);
        if (target.hp <= 0 || (target.respawnTimer || 0) > 0) {
          if (nb.aggroTarget === target) nb.aggroTarget = null;
        }
        return;
      }
      applyShieldedDamage(target, dmg);
      target.flashTimer = 0.14;
      target.hitAnimT = 0.14;
      if (target.hp <= 0) {
        target.deaths = (target.deaths || 0) + 1;
        target.killStreak = 0;
        target.deathStreak = (target.deathStreak || 0) + 1;
        target.respawnTimer = computeRespawnSeconds({
          deaths: target.deaths,
          victimLevel: target.level || 1,
          avgOpponentLevel: k?.level || 1,
          role: "rival",
        });
        target.statuses = {};
        target.retreating = false;
        target.recallTimer = 0;
        target.dashTimer = 0;
        target.slowTimer = 0;
        target.stunTimer = 0;
        target.aiState = "PUSH";
        if (nb.aggroTarget === target) nb.aggroTarget = null;
        deps.spawnParticles(target.x, target.y, nb.accentColor || "#f59e0b", 22);
        deps.addShockwave(target.x, target.y, 110, nb.accentColor || "#f59e0b");
        deps.addPopup(target.x, target.y - 54, deps.lang === "zh" ? "巨獸處決！" : "GUARDIAN KO!", nb.accentColor || "#f59e0b");
      }
    }
  };

  // Decay persistent ground-crack fissures & tick active Stage-3 3.0s Elemental Floor Hazards (v8.41.0)
  const gProf = getBiomeGuardianProfile(nb.mapId);
  const finCfg = gProf.finisher;
  if (!nb.cracks) nb.cracks = [];
  for (let ci = nb.cracks.length - 1; ci >= 0; ci--) {
    const cr = nb.cracks[ci];
    cr.life -= dt;
    if (cr.life > 0 && cr.isFinisher && cr.hazardActive) {
      cr.tickCd = (cr.tickCd ?? 0.5) - dt;
      if (cr.tickCd <= 0) {
        cr.tickCd += 0.5;
        cr.tickCount = (cr.tickCount || 0) + 1;
        const tickDmg = Math.max(8, Math.round(nb.atk * finCfg.dotAtkMult));
        const popLabel = deps.lang === "zh" ? finCfg.hazardPopup.zh : finCfg.hazardPopup.en;
        for (let hi = 0; hi < allHeroes.length; hi++) {
          const h = allHeroes[hi];
          if (!h || h.hp <= 0 || (h.respawnTimer || 0) > 0) continue;
          const distEllip = Math.hypot(h.x - cr.x, (h.y - cr.y) / 0.68);
          if (distEllip <= cr.r && !isWallBlocked(cr.x, cr.y, h.x, h.y)) {
            dealBossHit(h, tickDmg);
            if (finCfg.slowSec > 0 && h.hp > 0) {
              h.slowTimer = Math.max(h.slowTimer || 0, finCfg.slowSec);
            }
            if (finCfg.stunOnPulse > 0 && cr.tickCount === finCfg.stunOnPulse && h.hp > 0 && (h.freezeImmuneTimer || 0) <= 0) {
              h.stunTimer = Math.max(h.stunTimer || 0, 0.35);
            }
            if (cr.tickCount === 1 || cr.tickCount % 2 === 0) {
              deps.addPopup(h.x, h.y - 44, popLabel, nb.accentColor || gProf.accentColor);
            }
            deps.spawnParticles(h.x, h.y, nb.crackGlow || gProf.crackGlow, finCfg.effectType === "lava" ? 6 : 4);
          }
        }
      }
    }
    if (cr.life <= 0) nb.cracks.splice(ci, 1);
  }
  const pushGroundCrack = (
    cx: number,
    cy: number,
    r: number,
    maxLife: number,
    heavy: boolean,
    isFinisher = false,
    effectType?: BiomeFloorEffectType
  ) => {
    if (!nb.cracks) nb.cracks = [];
    if (nb.cracks.length >= 10) nb.cracks.shift();
    nb.cracks.push({
      x: cx,
      y: cy,
      r,
      life: maxLife,
      maxLife,
      seed: (cx * 0.13 + cy * 0.29 + nb.animT * 7.1) % 997,
      color: nb.crackGlow || "#fbbf24",
      heavy,
      isFinisher,
      hazardActive: isFinisher,
      tickCd: isFinisher ? 0.5 : undefined,
      tickCount: isFinisher ? 0 : undefined,
      effectType,
    });
  };

  // Move & 3-Stage Heavy Elemental Floor Finisher (every 3rd slam) + Ground-Slam attack (v8.41.0)
  (nb as any).atkAnimT = Math.max(0, ((nb as any).atkAnimT || 0) - dt);
  nb.slamImpactT = Math.max(0, (nb.slamImpactT || 0) - dt);
  if (nb.slamImpactT <= 0 && (nb.slamWindupT || 0) <= 0) {
    nb.finisherActive = false;
  }
  nb.roarAnimT = Math.max(0, (nb.roarAnimT || 0) - dt);
  (nb as any).isMoving = false;
  if (nb.stunTimer > 0) {
    nb.slamWindupT = 0;
    nb.finisherActive = false;
  } else {
    // Stage 2: Resolve pending Ground Slam or Heavy Elemental Floor Finisher Eruption when windup finishes
    if ((nb.slamWindupT || 0) > 0) {
      nb.slamWindupT = Math.max(0, (nb.slamWindupT || 0) - dt);
      if (nb.slamWindupT <= 0) {
        nb.slamCount = (nb.slamCount || 0) + 1;
        const sx = nb.slamTargetX ?? nb.x;
        const sy = nb.slamTargetY ?? (nb.y + 28);
        const isFin = Boolean(nb.finisherActive);
        const impDur = isFin ? 0.52 : 0.42;
        nb.slamImpactDur = impDur;
        nb.slamImpactT = impDur;
        (nb as any).atkAnimT = impDur;
        if (isFin) {
          const hRad = finCfg.hazardRadius;
          pushGroundCrack(sx, sy, hRad, 3.0, true, true, finCfg.effectType);
          deps.addShockwave(sx, sy, hRad, nb.accentColor || "#f59e0b");
          deps.addShockwave(sx, sy, Math.round(hRad * 0.62), nb.crackGlow || "#fbbf24");
          deps.spawnParticles(sx, sy, nb.dustColor || "#d97706", 24);
          if (S.camera && !S.calmMode) S.camera.shake = Math.max(S.camera.shake || 0, 14);
          if (deps.AUDIO && typeof deps.AUDIO.sfx === "function") deps.AUDIO.sfx("leap_land_heavy");
          let hitPrimary = false;
          const finPrimaryDmg = Math.round(nb.atk * 1.35);
          const finSplashDmg = Math.round(nb.atk * 0.60);
          if (nb.aggroTarget && nb.aggroTarget.hp > 0 && Math.hypot(nb.aggroTarget.x - sx, nb.aggroTarget.y - sy) <= 142 && !isWallBlocked(nb.x, nb.y, nb.aggroTarget.x, nb.aggroTarget.y)) {
            dealBossHit(nb.aggroTarget, finPrimaryDmg);
            if (finCfg.slowSec > 0 && nb.aggroTarget.hp > 0) nb.aggroTarget.slowTimer = Math.max(nb.aggroTarget.slowTimer || 0, finCfg.slowSec);
            hitPrimary = true;
          }
          for (let hi = 0; hi < allHeroes.length; hi++) {
            const h = allHeroes[hi];
            if (hitPrimary && h === nb.aggroTarget) continue;
            if (Math.hypot(h.x - sx, h.y - sy) <= hRad && !isWallBlocked(nb.x, nb.y, h.x, h.y)) {
              dealBossHit(h, finSplashDmg);
              if (finCfg.slowSec > 0 && h.hp > 0) h.slowTimer = Math.max(h.slowTimer || 0, finCfg.slowSec);
            }
          }
        } else {
          pushGroundCrack(sx, sy, 96, 3.0, true, false, finCfg.effectType);
          deps.addShockwave(sx, sy, 92, nb.accentColor || "#f59e0b");
          deps.spawnParticles(sx, sy, nb.dustColor || "#d97706", 14);
          if (S.camera && !S.calmMode) S.camera.shake = Math.max(S.camera.shake || 0, 10);
          if (deps.AUDIO && typeof deps.AUDIO.sfx === "function") deps.AUDIO.sfx("hit");
          // Direct hit on primary target + 45% seismic splash on nearby unblocked heroes
          let hitPrimary = false;
          if (nb.aggroTarget && nb.aggroTarget.hp > 0 && Math.hypot(nb.aggroTarget.x - sx, nb.aggroTarget.y - sy) <= 135 && !isWallBlocked(nb.x, nb.y, nb.aggroTarget.x, nb.aggroTarget.y)) {
            dealBossHit(nb.aggroTarget, nb.atk);
            hitPrimary = true;
          }
          for (let hi = 0; hi < allHeroes.length; hi++) {
            const h = allHeroes[hi];
            if (hitPrimary && h === nb.aggroTarget) continue;
            if (Math.hypot(h.x - sx, h.y - sy) <= 108 && !isWallBlocked(nb.x, nb.y, h.x, h.y)) {
              dealBossHit(h, Math.round(nb.atk * 0.45));
            }
          }
        }
      }
    } else if (nb.aggroTarget) {
      const t = nb.aggroTarget;
      const dx = t.x - nb.x, dy = t.y - nb.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 4) (nb as any).facing = dx >= 0 ? 1 : -1;
      if ((nb.slamImpactT || 0) <= 0.14 && d > nb.r + (t.r || 24) + 22) {
        const sp = nb.spd * (nb.slowTimer > 0 ? 0.65 : 1);
        nb.x += (dx / d) * sp * dt;
        nb.y += (dy / d) * sp * dt;
        (nb as any).isMoving = true;
      } else if (nb.atkCd <= 0 && (nb.slamImpactT || 0) <= 0) {
        const isNextFinisher = ((nb.slamCount || 0) % 3) === 2;
        nb.finisherActive = isNextFinisher;
        if (isNextFinisher) {
          nb.atkCd = 2.15;
          nb.slamWindupDur = 0.78;
          nb.slamWindupT = 0.78;
          nb.slamTargetX = nb.x + (dx / d) * Math.min(62, d * 0.78);
          nb.slamTargetY = nb.y + 24 + (dy / d) * Math.min(46, d * 0.68);
          deps.spawnParticles(nb.x, nb.y - 10, nb.crackGlow || gProf.crackGlow, 10);
        } else {
          nb.atkCd = 1.65;
          nb.slamWindupDur = 0.38;
          nb.slamWindupT = 0.38;
          nb.slamTargetX = nb.x + (dx / d) * Math.min(46, d * 0.65);
          nb.slamTargetY = nb.y + 24 + (dy / d) * Math.min(34, d * 0.55);
        }
      }
    } else {
      const dx = nb.pitX - nb.x, dy = nb.pitY - nb.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        if (Math.abs(dx) > 4) (nb as any).facing = dx >= 0 ? 1 : -1;
        nb.x += (dx / d) * 140 * dt;
        nb.y += (dy / d) * 140 * dt;
        (nb as any).isMoving = true;
        if (nb.hp < nb.maxHp) {
          nb.hp = Math.min(nb.maxHp, nb.hp + nb.maxHp * 0.08 * dt);
        }
      } else if (nb.hp < nb.maxHp) {
        nb.hp = Math.min(nb.maxHp, nb.hp + nb.maxHp * 0.04 * dt);
      }
    }
    if ((nb as any).isMoving) {
      nb.walkPhase = (nb.walkPhase || 0) + dt * 5.2;
      const stepIdx = Math.floor(nb.walkPhase) % 4;
      if (stepIdx !== nb.lastStepIdx && (stepIdx === 1 || stepIdx === 3)) {
        nb.lastStepIdx = stepIdx;
        pushGroundCrack(nb.x + (stepIdx === 1 ? -14 : 14), nb.y + 34, 26, 1.15, false);
        deps.spawnParticles(nb.x, nb.y + 34, nb.dustColor || "#d97706", 4);
      }
    }
    resolveEntity(nb);
  }

  // Move & attack for 4 Guard Lackies
  for (let i = 0; i < nb.lackies.length; i++) {
    const lk = nb.lackies[i];
    if (lk.hp <= 0) continue;
    lk.animT += dt;
    lk.atkCd = Math.max(0, lk.atkCd - dt);
    lk.slowTimer = Math.max(0, lk.slowTimer - dt);
    lk.stunTimer = Math.max(0, lk.stunTimer - dt);
    lk.flashTimer = Math.max(0, lk.flashTimer - dt);
    if (lk.stunTimer > 0) continue;

    (lk as any).atkAnimT = Math.max(0, ((lk as any).atkAnimT || 0) - dt);
    (lk as any).isMoving = false;
    if (nb.aggroTarget && !isWallBlocked(lk.x, lk.y, nb.aggroTarget.x, nb.aggroTarget.y)) {
      const t = nb.aggroTarget;
      const dx = t.x - lk.x, dy = t.y - lk.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 4) (lk as any).facing = dx >= 0 ? 1 : -1;
      if (d > lk.r + (t.r || 24) + 12) {
        const sp = lk.spd * (lk.slowTimer > 0 ? 0.65 : 1);
        lk.x += (dx / d) * sp * dt;
        lk.y += (dy / d) * sp * dt;
        (lk as any).isMoving = true;
      } else if (lk.atkCd <= 0) {
        lk.atkCd = 1.15;
        (lk as any).atkAnimT = 0.24;
        dealBossHit(t, lk.atk);
      }
    } else {
      const dx = lk.homeX - lk.x, dy = lk.homeY - lk.y, d = Math.hypot(dx, dy);
      if (d > 4) {
        if (Math.abs(dx) > 4) (lk as any).facing = dx >= 0 ? 1 : -1;
        lk.x += (dx / d) * 130 * dt;
        lk.y += (dy / d) * 130 * dt;
        (lk as any).isMoving = true;
        if (lk.hp < lk.maxHp) {
          lk.hp = Math.min(lk.maxHp, lk.hp + lk.maxHp * 0.08 * dt);
        }
      } else if (lk.hp < lk.maxHp) {
        lk.hp = Math.min(lk.maxHp, lk.hp + lk.maxHp * 0.05 * dt);
      }
    }
    resolveEntity(lk);
  }
}

export function renderNeutralBoss(
  ctx: CanvasRenderingContext2D,
  S: any,
  time: number,
  IMGS: Record<string, HTMLImageElement>,
  drawSpriteCell: (...args: any[]) => any,
  drawHpBar: (x: number, y: number, w: number, h: number, ratio: number, col: string) => void,
  inView: (x: number, y: number, pad?: number) => boolean,
  lang: string
): void {
  const nb: NeutralBossState | undefined = S.neutralBoss;
  if (!nb) return;

  // 1. Pit Sanctuary Ring
  if (inView(nb.pitX, nb.pitY, 180)) {
    ctx.save();
    ctx.strokeStyle = nb.altar.active ? "rgba(253, 224, 71, 0.72)" : "rgba(192, 132, 252, 0.35)";
    ctx.lineWidth = nb.altar.active ? 3.5 : 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(nb.pitX, nb.pitY, nb.altar.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Boss + 4 Guard Lackies
  if (nb.hp > 0) {
    const aliveGuards = getLivingLackeyCount(nb);
    if (inView(nb.x, nb.y, 260)) {
      // Guard Tether Lines
      if (aliveGuards > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(192, 132, 252, 0.55)";
        ctx.lineWidth = 2.4;
        for (let i = 0; i < nb.lackies.length; i++) {
          const lk = nb.lackies[i];
          if (lk.hp <= 0) continue;
          ctx.beginPath();
          ctx.moveTo(nb.x, nb.y);
          ctx.lineTo(lk.x, lk.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const worldForVis = (S as any).world || (typeof window !== "undefined" ? (window as any).KaiMLBB?.ENGINE?.getWorld?.() : undefined);
      const bossVisible = isPointInAllyVision(nb.x, nb.y, S, worldForVis);
      // Draw 4 Guard Lackies (custom polished Obsidian Guard Lackey sprite)
      for (let i = 0; i < nb.lackies.length; i++) {
        const lk = nb.lackies[i];
        if (lk.hp <= 0 || !inView(lk.x, lk.y, 90)) continue;
        if (!bossVisible && !isPointInAllyVision(lk.x, lk.y, S, worldForVis)) continue;
        const lkMoving = Boolean((lk as any).isMoving);
        const lkFace = (lk as any).facing || (lk.x > nb.x ? -1 : 1);
        const lkAtk = (lk as any).atkAnimT || 0;
        const bob = lkMoving ? Math.abs(Math.sin(lk.animT * 7.2 + i)) * -4.2 : Math.sin(lk.animT * 3.4 + i) * 2.2;
        const tilt = lkMoving ? Math.sin(lk.animT * 7.2 + i) * 0.075 : 0;
        const lungeX = lkAtk > 0 ? lkFace * Math.sin((lkAtk / 0.24) * Math.PI) * 10 : 0;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath(); ctx.ellipse(lk.x, lk.y + 18, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        if (lk.flashTimer > 0) ctx.globalAlpha = 0.65;
        const lkSheet = IMGS.biomeLackeys;
        const lkImg = IMGS.obsidianLackey;
        if (!lkSheet || !lkSheet.complete || lkSheet.naturalWidth <= 0) {
          ensureAssetLoaded("biomeLackeys", IMGS, ASSETS);
        }
        if (lkSheet && lkSheet.complete && lkSheet.naturalWidth > 0) {
          const lkRow = nb.sheetKey === "sylvanTreantSheet" ? 1
            : nb.sheetKey === "mireBehemothSheet" ? 2
            : nb.sheetKey === "sakuraKomainuSheet" ? 3 : 0;
          const lkCol = lkAtk > 0
            ? (lkAtk > 0.12 ? 2 : 3)
            : (Math.floor(lk.animT * (lkMoving ? 6.2 : 3.2) + i) % 2);
          ctx.translate(lk.x + lungeX, lk.y - 3 + bob);
          ctx.rotate(tilt);
          drawSpriteCell(lkSheet, lkCol, lkRow, 0, 0, 68, 68, lkFace < 0, lk.flashTimer > 0 ? 0.65 : 1);
        } else if (lkImg && lkImg.complete && lkImg.naturalWidth > 0) {
          ctx.translate(lk.x + lungeX, lk.y - 3 + bob);
          ctx.rotate(tilt);
          ctx.scale(lkFace < 0 ? -1 : 1, 1 + (lkAtk > 0 ? 0.05 : 0));
          ctx.drawImage(lkImg, -31, -31, 62, 62);
        } else {
          drawSpriteCell(IMGS.swarm, Math.floor(lk.animT * 6) % 4, 1, lk.x, lk.y + bob, 56, 56, lk.x > nb.x, lk.flashTimer > 0 ? 0.65 : 1);
        }
        ctx.restore();
        drawHpBar(lk.x, lk.y - 38, 44, 5, lk.hp / lk.maxHp, "#fbbf24");
      }

      const drawAtlasQuad = (img: HTMLImageElement | undefined, q: number, x: number, y: number, w: number, h: number, rot = 0, alpha = 1, comp: GlobalCompositeOperation = "source-over", scaleY = 1) => {
        if (!img || !img.complete || img.naturalWidth === 0) return false;
        const col = q % 2, row = Math.floor(q / 2);
        const qw = img.naturalWidth / 2, qh = img.naturalHeight / 2;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.globalCompositeOperation = comp;
        ctx.translate(x, y);
        ctx.scale(1, scaleY);
        if (rot) ctx.rotate(rot);
        ctx.drawImage(img, col * qw, row * qh, qw, qh, -w / 2, -h / 2, w, h);
        ctx.restore();
        return true;
      };
      const floorAtlas = IMGS.guardianHeavyFloorVfx;
      const impactAtlas = IMGS.kaiTier3ImpactVfx;
      const gFloorQuad = nb.variantKey === "sylvan_treant" ? 1
        : nb.variantKey === "mire_behemoth" ? 2
        : nb.variantKey === "sakura_komainu" ? 3 : 0;

      // Draw Persistent Painted Heavy Elemental Floor Hazards + Footstep Cracks (v8.33.0)
      if (bossVisible && nb.cracks && nb.cracks.length > 0) {
        for (let ci = 0; ci < nb.cracks.length; ci++) {
          const cr = nb.cracks[ci];
          const fade = Math.max(0, Math.min(1, cr.life / Math.max(0.01, cr.maxLife)));
          const age = cr.maxLife - cr.life;
          const fadeOut = cr.life < 0.45 ? Math.max(0, cr.life / 0.45) : 1;

          if (cr.heavy && floorAtlas && floorAtlas.complete && floorAtlas.naturalWidth > 0) {
            // Stage 3: High-Res Painted 512x512 Isometric Biome Floor Medallion (CUSTOM_20)
            const pop = Math.min(1, age / 0.16);
            const scalePop = 0.35 + 0.68 * (1 - Math.pow(1 - pop, 3));
            const pulse = 1 + Math.sin(age * 5.2) * 0.025;
            const rot = gFloorQuad === 2 ? age * 0.42 : (gFloorQuad === 3 ? -age * 0.16 : 0);
            const decSz = cr.r * 2.45 * scalePop * pulse;
            drawAtlasQuad(floorAtlas, gFloorQuad, cr.x, cr.y, decSz, decSz, rot, 0.94 * fadeOut, "source-over", 0.56);
            drawAtlasQuad(floorAtlas, gFloorQuad, cr.x, cr.y, decSz * 1.04, decSz * 1.04, rot, (0.24 + 0.16 * Math.sin(age * 6.5)) * fadeOut, "lighter", 0.56);

            // Stage 3 Active Hazard Countdown Rim + Biome-Specific Live Elemental FX (v8.41.0)
            if (cr.isFinisher) {
              ctx.save();
              ctx.translate(cr.x, cr.y);
              ctx.scale(1, 0.56);
              ctx.globalCompositeOperation = "lighter";
              ctx.strokeStyle = nb.accentColor || "#fbbf24";
              ctx.lineWidth = 3.2;
              ctx.globalAlpha = 0.72 * fadeOut;
              ctx.beginPath();
              ctx.arc(0, 0, cr.r * 1.02, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fade);
              ctx.stroke();
              if (gFloorQuad === 0) {
                // Obsidian Warden: 8 rising crackling lava embers
                for (let ei = 0; ei < 8; ei++) {
                  const ea = ei * (Math.PI / 4) + age * 0.7;
                  const er = cr.r * (0.35 + ((ei * 29) % 55) / 100);
                  const lift = ((age * 52 + ei * 17) % 44);
                  ctx.fillStyle = ei % 2 === 0 ? "#fde047" : "#fb923c";
                  ctx.globalAlpha = (1 - lift / 44) * 0.85 * fadeOut;
                  ctx.beginPath();
                  ctx.arc(Math.cos(ea) * er, Math.sin(ea) * er - lift, 4.2, 0, Math.PI * 2);
                  ctx.fill();
                }
              } else if (gFloorQuad === 3) {
                // Crimson Komainu: orbiting crimson-gold thunder seal arcs
                ctx.strokeStyle = "#fda4af";
                ctx.lineWidth = 2.6;
                ctx.globalAlpha = (0.55 + 0.35 * Math.sin(age * 14)) * fadeOut;
                for (let ti = 0; ti < 4; ti++) {
                  const ta = age * 2.4 + ti * (Math.PI / 2);
                  ctx.beginPath();
                  ctx.arc(0, 0, cr.r * 0.86, ta, ta + 0.55);
                  ctx.stroke();
                }
              }
              ctx.restore();
            }

            // Guardian-specific Stage 2/3 Elemental Animations on top of Painted Medallion
            if (gFloorQuad === 1) {
              // Sylvan Treant: 8 snaking glowing emerald vine whips
              ctx.save();
              ctx.translate(cr.x, cr.y);
              ctx.scale(1, 0.56);
              ctx.globalCompositeOperation = "lighter";
              ctx.strokeStyle = "#4ade80";
              ctx.lineWidth = 2.8;
              ctx.globalAlpha = 0.62 * fadeOut;
              const reach = Math.min(cr.r * 1.12, age * 320);
              for (let vi = 0; vi < 8; vi++) {
                const a = vi * (Math.PI / 4) + Math.sin(age * 2 + vi) * 0.14;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
                ctx.quadraticCurveTo(Math.cos(a + 0.24) * reach * 0.6, Math.sin(a + 0.24) * reach * 0.6, Math.cos(a) * reach, Math.sin(a) * reach);
                ctx.stroke();
              }
              ctx.restore();
            } else if (gFloorQuad === 2) {
              // Mire Behemoth: 4 pressurized vertical cyan-violet spore geysers
              const gOff: [number, number][] = [[-54, -10], [56, -8], [-32, 24], [36, 20]];
              for (let gi = 0; gi < gOff.length; gi++) {
                const [ox, oy] = gOff[gi];
                const gPulse = Math.max(0, Math.sin(age * 4.6 - gi * 0.6));
                const eruptBoost = age < 0.65 ? (1 - age / 0.65) : 0.25;
                const jetH = (28 + 68 * eruptBoost) * (0.45 + 0.55 * gPulse) * fadeOut;
                ctx.save();
                ctx.globalCompositeOperation = "lighter";
                const jg = ctx.createLinearGradient(cr.x + ox, cr.y + oy, cr.x + ox, cr.y + oy - jetH);
                jg.addColorStop(0, "rgba(34, 211, 238, 0.85)");
                jg.addColorStop(0.55, "rgba(192, 132, 252, 0.62)");
                jg.addColorStop(1, "rgba(34, 211, 238, 0)");
                ctx.fillStyle = jg;
                ctx.beginPath();
                ctx.ellipse(cr.x + ox, cr.y + oy - jetH * 0.5, 10 + eruptBoost * 6, jetH * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }

            // Stage 2 Eruption Foreground (0..0.62s): Painted Smoke Ring + Boss Burst (Fire Explosion / 3x Crimson Lightning)
            if (age < 0.62 && impactAtlas) {
              const sp = age / 0.58;
              if (sp <= 1) {
                const smW = cr.r * (1.2 + sp * 1.85);
                drawAtlasQuad(impactAtlas, 1, cr.x, cr.y + 4, smW, smW, sp * 0.25, (1 - sp) * 0.92, "source-over", 0.58);
              }
              if (gFloorQuad === 0) {
                const fp = age / 0.62;
                const fSz = cr.r * (1.1 + Math.sin(fp * Math.PI * 0.85) * 1.4);
                drawAtlasQuad(impactAtlas, 0, cr.x, cr.y - 24, fSz, fSz, 0, 1 - fp * 0.85, "lighter", 1);
              } else if (gFloorQuad === 3) {
                const strikes = [{ t0: 0, ox: -62, oy: -6 }, { t0: 0.14, ox: 64, oy: -4 }, { t0: 0.28, ox: 0, oy: 14 }];
                for (let si = 0; si < strikes.length; si++) {
                  const lt = age - strikes[si].t0;
                  if (lt >= 0 && lt <= 0.36) {
                    const lp = lt / 0.36;
                    const lA = lp < 0.22 ? (lp / 0.22) : (1 - (lp - 0.22) / 0.78);
                    drawAtlasQuad(impactAtlas, 3, cr.x + strikes[si].ox, cr.y + strikes[si].oy - 52, 126, 162, 0, lA, "lighter", 1);
                    drawAtlasQuad(impactAtlas, 1, cr.x + strikes[si].ox, cr.y + strikes[si].oy + 4, 60 + lp * 76, 60 + lp * 76, lp * 0.3, (1 - lp) * 0.8, "source-over", 0.56);
                  }
                }
              }
            }
          } else {
            ctx.save();
            ctx.globalAlpha = fade * (cr.heavy ? 0.52 : 0.30);
            ctx.fillStyle = "#0b0f18";
            ctx.beginPath();
            ctx.ellipse(cr.x, cr.y, cr.r * 0.72, cr.r * 0.36, 0, 0, Math.PI * 2);
            ctx.fill();
            const rays = cr.heavy ? 8 : 5;
            for (let ri = 0; ri < rays; ri++) {
              const ang = (ri / rays) * Math.PI * 2 + (cr.seed % 3.14);
              const len = cr.r * (0.68 + ((ri * 37 + Math.floor(cr.seed * 10)) % 35) / 100);
              const midX = cr.x + Math.cos(ang + 0.14) * len * 0.52;
              const midY = cr.y + Math.sin(ang + 0.14) * len * 0.28;
              const endX = cr.x + Math.cos(ang) * len;
              const endY = cr.y + Math.sin(ang) * len * 0.52;
              ctx.globalAlpha = fade * (cr.heavy ? 0.88 : 0.62);
              ctx.strokeStyle = "#111827";
              ctx.lineWidth = cr.heavy ? 4.4 : 2.6;
              ctx.lineCap = "round";
              ctx.beginPath(); ctx.moveTo(cr.x, cr.y); ctx.lineTo(midX, midY); ctx.lineTo(endX, endY); ctx.stroke();
              ctx.globalAlpha = fade * (cr.heavy ? 0.82 : 0.45);
              ctx.strokeStyle = cr.color;
              ctx.lineWidth = cr.heavy ? 1.9 : 1.1;
              ctx.beginPath(); ctx.moveTo(cr.x, cr.y); ctx.lineTo(midX, midY); ctx.lineTo(endX, endY); ctx.stroke();
            }
            ctx.restore();
          }
        }
      }

      // Stage 1 Telegraph (v8.41.0): Airborne Floor Lock-On + Heavy Elemental Finisher Warning Ring
      const rProf = getBiomeGuardianProfile(nb.mapId);
      const isFinVis = Boolean(nb.finisherActive);
      const wDur = nb.slamWindupDur || (isFinVis ? 0.78 : 0.38);
      const iDur = nb.slamImpactDur || (isFinVis ? 0.52 : 0.42);
      if (bossVisible && (nb.slamWindupT || 0) > 0) {
        const wProg = 1 - Math.max(0, Math.min(1, (nb.slamWindupT || 0) / wDur));
        const tx = nb.slamTargetX ?? nb.x;
        const ty = nb.slamTargetY ?? (nb.y + 28);
        const tRad = isFinVis ? rProf.finisher.hazardRadius : 108;
        renderAirborneFloorTelegraph(ctx, tx, ty, tRad, wProg, nb.accentColor || "#f59e0b", nb.crackGlow || "#fbbf24", time);
        if (isFinVis) {
          ctx.save();
          ctx.translate(tx, ty);
          ctx.scale(1, 0.56);
          ctx.strokeStyle = nb.crackGlow || "#fde047";
          ctx.lineWidth = 3.2;
          ctx.setLineDash([12, 8]);
          ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 16);
          ctx.beginPath();
          ctx.arc(0, 0, tRad * (1.06 - wProg * 0.08), time * 2.2, time * 2.2 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          ctx.save();
          ctx.font = "900 12px system-ui, -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3.2;
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(8, 14, 24, 0.92)";
          ctx.fillStyle = nb.crackGlow || "#fef08a";
          const finTxt = lang === "zh" ? rProf.finisher.label.zh : rProf.finisher.label.en;
          ctx.strokeText(finTxt, tx, ty + tRad * 0.58 + 16);
          ctx.fillText(finTxt, tx, ty + tRad * 0.58 + 16);
          ctx.restore();
        }
      }
      // Stage 2 Touchdown Flash (v8.41.0): High-Impact Shockwave Ring strictly on Guardian Slam Touchdown
      if (bossVisible && (nb.slamImpactT || 0) > 0) {
        const landP = 1 - Math.max(0, Math.min(1, (nb.slamImpactT || 0) / iDur));
        const tx = nb.slamTargetX ?? nb.x;
        const ty = nb.slamTargetY ?? (nb.y + 28);
        const fRad = isFinVis ? Math.round(rProf.finisher.hazardRadius * 1.18) : 126;
        renderLandingImpactFlash(ctx, tx, ty, fRad, landP, nb.accentColor || "#f59e0b", nb.crackGlow || "#fef08a");
      }

      // Draw Animated 4x4 Biome Guardian Boss (Obsidian Warden / Sylvan Treant / Mire Behemoth / Crimson Komainu)
      if (bossVisible) {
        const nbMoving = Boolean((nb as any).isMoving);
        const nbFace = (nb as any).facing || -1;
        const windupT = nb.slamWindupT || 0;
        const impactT = nb.slamImpactT || 0;
        const roarT = nb.roarAnimT || 0;
        const wPhase = nb.walkPhase || 0;
        const stepBounce = nbMoving ? -Math.abs(Math.sin(wPhase * Math.PI * 0.5)) * 5.5 : 0;
        // v8.41.0: 118px Peak Leap-Slam on 3-Stage Heavy Floor Finisher (0.78s), 94px on regular slam (0.38s)
        const peakZ = isFinVis ? 118 : 94;
        const wProg = windupT > 0 ? (1 - Math.max(0, Math.min(1, windupT / wDur))) : 0;
        const iProg = impactT > 0 ? (1 - Math.max(0, Math.min(1, impactT / iDur))) : 0;
        const gJump = windupT > 0
          ? evaluateZJumpArc(wProg * 0.719, peakZ, { touchdownAt: 0.72, gravityExp: 0.75, squashStrength: isFinVis ? 0.24 : 0.20 })
          : (impactT > 0
              ? evaluateZJumpArc(0.72 + iProg * 0.28, peakZ, { touchdownAt: 0.72, gravityExp: 0.75, squashStrength: isFinVis ? 0.24 : 0.20 })
              : null);
        syncLeapAudioTriggers(nb as any, gJump, { heavy: true, pan: computeStereoPan(nb.x, S?.kai?.x ?? nb.x), calmMode: Boolean(S?.calmMode) });
        const jumpLift = gJump ? -gJump.z : 0;
        const impactDrop = impactT > 0.22 ? 6 : 0;
        const squashX = gJump ? gJump.scaleX : 1.0;
        const squashY = gJump ? gJump.scaleY : 1.0;
        const shScale = gJump ? gJump.shadowScale : 1.0;
        const shAlpha = gJump ? gJump.shadowAlpha : 1.0;

        // Select 4x4 row & col: Row 0=Idle, Row 1=Heavy Walk, Row 2=Double-Fist Ground Slam, Row 3=Seismic Roar
        let bRow = 0;
        let bCol = Math.floor(nb.animT * 3.2) % 4;
        if (impactT > 0) {
          bRow = 2;
          bCol = impactT > 0.22 ? 2 : 3;
        } else if (windupT > 0) {
          bRow = 2;
          bCol = windupT > 0.17 ? 0 : 1;
        } else if (roarT > 0) {
          bRow = 3;
          bCol = Math.min(3, Math.floor((1 - roarT / 1.1) * 4));
        } else if (nbMoving) {
          bRow = 1;
          bCol = Math.floor(wPhase) % 4;
        }

        ctx.save();
        ctx.fillStyle = `rgba(0,0,0,${(0.36 * shAlpha).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(nb.x, nb.y + 42, 48 * shScale, 18 * shScale, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = aliveGuards > 0 ? (nb.ringColor || "rgba(251, 191, 36, 0.72)") : "rgba(192, 132, 252, 0.55)";
        ctx.lineWidth = aliveGuards > 0 ? 3.5 : 2.2;
        ctx.beginPath(); ctx.arc(nb.x, nb.y + 12, 56 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.stroke();

        const sheetKey = nb.sheetKey || "obsidianWardenSheet";
        const sheetImg = IMGS[sheetKey] || IMGS.obsidianWardenSheet;
        if (!IMGS[sheetKey] || !IMGS[sheetKey].complete || IMGS[sheetKey].naturalWidth <= 0) {
          ensureAssetLoaded(sheetKey, IMGS, ASSETS);
        }
        if (sheetImg && sheetImg.complete && sheetImg.naturalWidth > 0) {
          ctx.translate(nb.x, nb.y - 12 + stepBounce + impactDrop + jumpLift);
          ctx.scale(squashX, squashY);
          drawSpriteCell(sheetImg, bCol, bRow, 0, 0, 164, 164, nbFace < 0, nb.flashTimer > 0 ? 0.65 : 1);
        } else if (IMGS.obsidianWarden && IMGS.obsidianWarden.complete && IMGS.obsidianWarden.naturalWidth > 0) {
          ctx.translate(nb.x, nb.y - 10 + stepBounce);
          ctx.scale(nbFace < 0 ? -1 : 1, 1);
          ctx.drawImage(IMGS.obsidianWarden, -74, -74, 148, 148);
        } else {
          drawSpriteCell(IMGS.neutrals, Math.floor(nb.animT * 5) % 4, 1, nb.x, nb.y + stepBounce, 128, 128, false, nb.flashTimer > 0 ? 0.65 : 1);
        }
        ctx.restore();
        drawHpBar(nb.x, nb.y - 88, 108, 8, nb.hp / nb.maxHp, nb.accentColor || "#f59e0b");
      }
      if (bossVisible) {
        ctx.save();
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef3c7";
        const shieldTag = aliveGuards > 0 ? ` 🛡-${aliveGuards * 10}%` : "";
        const bName = nb.name ? (lang === "zh" ? nb.name.zh : nb.name.en) : (lang === "zh" ? "黑曜聖殿巨獸" : "OBSIDIAN WARDEN");
        ctx.fillText(bName + shieldTag, nb.x, nb.y - 96);
        ctx.restore();
      }
    }
  }

  // 3. Active 10-Second Special Relic Capture Altar
  const alt = nb.altar;
  if (alt.active && inView(alt.x, alt.y, 160)) {
    const pct = Math.max(0, Math.min(1, alt.progress / alt.captureTime));
    const pulse = 0.85 + Math.sin(time * 5) * 0.15;
    ctx.save();
    ctx.fillStyle = alt.contested
      ? "rgba(244, 63, 94, 0.20)"
      : alt.capturerTeam === "enemy"
        ? "rgba(236, 72, 153, 0.22)"
        : "rgba(253, 224, 71, 0.20)";
    ctx.beginPath();
    ctx.arc(alt.x, alt.y, alt.r, 0, Math.PI * 2);
    ctx.fill();

    // Radial 10s Progress Arc
    if (pct > 0) {
      ctx.strokeStyle = alt.contested ? "#f43f5e" : (alt.capturerTeam === "enemy" ? "#ec4899" : "#fde047");
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(alt.x, alt.y, alt.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    // Polished Heart of Sanctuary Relic Altar sprite
    const gy = alt.y - 6 + Math.sin(time * 3.5) * 4;
    const altImg = IMGS.relicAltar;
    if (altImg && altImg.complete && altImg.naturalWidth > 0) {
      const sz = 90 * pulse;
      ctx.drawImage(altImg, alt.x - sz / 2, gy - sz / 2, sz, sz);
    } else {
      drawSpriteCell(IMGS.relics, SPECIAL_BOSS_RELIC.col, SPECIAL_BOSS_RELIC.row, alt.x, gy, 54 * pulse, 54 * pulse, false, 1);
    }

    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = alt.contested ? "#fda4af" : "#fef08a";
    const rem = Math.max(0, alt.captureTime - alt.progress).toFixed(1);
    const label = alt.contested
      ? (lang === "zh" ? "⚔ 爭奪中！" : "⚔ CONTESTED!")
      : pct > 0
        ? (lang === "zh" ? `奪取聖物 ${rem}s` : `CLAIMING ${rem}s`)
        : (lang === "zh" ? "站立 10 秒奪取聖物" : "STAND 10s FOR RELIC");
    ctx.fillText(label, alt.x, alt.y + alt.r + 16);
    ctx.restore();
  }

  // 4. Golden Rotating Aura on Any Hero Carrying the Special Relic
  const carriers: any[] = [];
  if (S.kai && S.kai.hasSpecialRelic && S.kai.respawnTimer <= 0) carriers.push(S.kai);
  (S.allyPartners || []).forEach((ap: any) => { if (ap && ap.hasSpecialRelic && ap.respawnTimer <= 0) carriers.push(ap); });
  (S.enemyHeroes || []).forEach((rv: any) => { if (rv && rv.hasSpecialRelic && rv.respawnTimer <= 0) carriers.push(rv); });
  for (let i = 0; i < carriers.length; i++) {
    const c = carriers[i];
    if (!inView(c.x, c.y, 90)) continue;
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 38, time * 2.4, time * 2.4 + Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }
}
