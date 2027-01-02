import { computeStereoPan, evaluateZJumpArc, renderLandingImpactFlash, syncLeapAudioTriggers } from "../modules/leapPhysics";
import { evaluateCompanionMotion, getCompanionActionTimings, renderCompanionActionFlourish } from "../modules/companionChoreography";
import { computeSpinGhostPose, stepDampedWalkTurn, syncWalkTurnFacing, thinEdgeTurnScaleX } from "../modules/turnSmoothing";
import { isPointInPropBush } from "../modules/mapProps";

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.SQUAD = (function () {
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

  const DEFAULT_ARCHETYPES: Record<string, any> = {
    kai: {
      key: "kai", imgKey: "kai", portraitKey: "portraitKai",
      color: "#34d399", ringColor: "rgba(52, 211, 153, 0.78)",
      name: { en: "Hero Kai", zh: "小凱英雄" },
      role: "striker", lanePref: 0, range: 145,
      hp: 1440, mp: 260, atk: 52, speed: 218,
      spawnOffX: 175, spawnOffY: 64
    },
    sage: {
      key: "sage", imgKey: "lotusSage", portraitKey: "portraitSage",
      color: "#2dd4bf", ringColor: "rgba(45, 212, 191, 0.72)",
      name: { en: "Sage Lin", zh: "蓮竹行者·林" },
      role: "support", lanePref: 0, range: 265,
      hp: 1360, mp: 280, atk: 44, speed: 212,
      spawnOffX: 165, spawnOffY: 70
    },
    ironwood: {
      key: "ironwood", imgKey: "ironwoodTank", portraitKey: "portraitIronwood",
      color: "#f59e0b", ringColor: "rgba(245, 158, 11, 0.78)",
      name: { en: "Ironwood", zh: "鐵木先鋒" },
      role: "tank", lanePref: 0, range: 112,
      hp: 1780, mp: 240, atk: 40, speed: 204,
      spawnOffX: 235, spawnOffY: -78
    },
    sunpetal: {
      key: "sunpetal", imgKey: "sunpetalArcher", portraitKey: "portraitSunpetal",
      color: "#fb7185", ringColor: "rgba(251, 113, 133, 0.78)",
      name: { en: "Sunpetal", zh: "日瓣射手" },
      role: "marksman", lanePref: 1, range: 390,
      hp: 1200, mp: 260, atk: 54, speed: 226,
      spawnOffX: 155, spawnOffY: -96
    },
    bug_king: {
      key: "bug_king", imgKey: "bugKing", portraitKey: "portraitVoid",
      color: "#a855f7", ringColor: "rgba(168, 85, 247, 0.78)",
      name: { en: "Bug King", zh: "虛空蟲王" },
      role: "striker", lanePref: 0, range: 138, isVoidKing: true, nativeFacing: -1,
      hp: 1520, mp: 290, atk: 54, speed: 214,
      spawnOffX: 185, spawnOffY: 64
    },
    frost: {
      key: "frost", imgKey: "frostKing", portraitKey: "portraitFrost",
      color: "#38bdf8", ringColor: "rgba(56, 189, 248, 0.78)",
      name: { en: "Frost Sovereign", zh: "霜晶蟲王" },
      role: "support", lanePref: 0, range: 265, isVoidKing: true, nativeFacing: -1,
      hp: 1420, mp: 280, atk: 46, speed: 210,
      spawnOffX: 165, spawnOffY: 70
    },
    clockwork: {
      key: "clockwork", imgKey: "clockworkKing", portraitKey: "portraitClockwork",
      color: "#f59e0b", ringColor: "rgba(245, 158, 11, 0.78)",
      name: { en: "Clockwork Monarch", zh: "齒輪君王" },
      role: "tank", lanePref: 0, range: 118, isVoidKing: true, nativeFacing: -1,
      hp: 1780, mp: 240, atk: 42, speed: 202,
      spawnOffX: 235, spawnOffY: -78
    },
    solar: {
      key: "solar", imgKey: "solarKing", portraitKey: "portraitSolar",
      color: "#fb923c", ringColor: "rgba(251, 146, 60, 0.78)",
      name: { en: "Solar Beetle", zh: "赤陽甲蟲王" },
      role: "marksman", lanePref: 1, range: 380, isVoidKing: true, nativeFacing: -1,
      hp: 1260, mp: 260, atk: 54, speed: 222,
      spawnOffX: 155, spawnOffY: -96
    },
    phantom: {
      key: "phantom", imgKey: "bugKingCaped", portraitKey: "portraitPhantom",
      color: "#a855f7", ringColor: "rgba(168, 85, 247, 0.78)",
      name: { en: "Phantom Moth", zh: "幻影幽蛾王" },
      role: "marksman", lanePref: 1, range: 365, isVoidKing: true, nativeFacing: -1,
      hp: 1240, mp: 260, atk: 55, speed: 226,
      spawnOffX: 160, spawnOffY: 96
    },
    venom: {
      key: "venom", imgKey: "venomKing", portraitKey: "portraitVenom",
      color: "#22c55e", ringColor: "rgba(34, 197, 94, 0.78)",
      name: { en: "Venom Mantis", zh: "劇毒螳螂王" },
      role: "support", lanePref: 0, range: 260, isVoidKing: true, nativeFacing: -1,
      hp: 1380, mp: 280, atk: 46, speed: 214,
      spawnOffX: 170, spawnOffY: -64
    },
    storm: {
      key: "storm", imgKey: "stormKing", portraitKey: "portraitStorm",
      color: "#60a5fa", ringColor: "rgba(96, 165, 250, 0.78)",
      name: { en: "Storm Scarab", zh: "雷暴聖甲王" },
      role: "tank", lanePref: 0, range: 122, isVoidKing: true, nativeFacing: -1,
      hp: 1720, mp: 240, atk: 44, speed: 206,
      spawnOffX: 225, spawnOffY: 74
    }
  };

  function getArch(key: string): any {
    const data = window.KaiMLBB.DATA && window.KaiMLBB.DATA.ALLY_ARCHETYPES;
    return (data && data[key]) || DEFAULT_ARCHETYPES[key] || DEFAULT_ARCHETYPES.sage;
  }

  function createAllyHero(archetypeKey: string, WORLD: any, diff: any, slotIndex = 0): any {
    const arch = getArch(archetypeKey);
    const advDir = WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1);
    const startX = clamp(WORLD.HEART.x + arch.spawnOffX * advDir, 180, WORLD.W - 220);
    const startY = clamp(WORLD.LANE_Y + arch.spawnOffY, 180, WORLD.H - 180);
    const scaleMult = diff && diff.id === "master" ? 1.12 : 1.0;
    return {
      id: 88888 - slotIndex,
      archetypeKey: arch.key,
      role: arch.role,
      imgKey: arch.imgKey,
      portraitKey: arch.portraitKey,
      color: arch.color,
      ringColor: arch.ringColor,
      lanePref: arch.lanePref,
      atkRange: arch.range,
      name: arch.name,
      team: "ally",
      isPartner: true,
      isVoidKing: Boolean(arch.isVoidKing),
      nativeFacing: arch.nativeFacing || 1,
      spawnX: startX,
      spawnY: startY,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      facing: advDir,
      r: arch.role === "tank" ? 26 : 23,
      level: 1,
      hp: arch.hp,
      maxHp: arch.hp,
      mp: arch.mp,
      maxMp: arch.mp,
      mpRegen: arch.role === "support" ? 9.5 : 8.2,
      shield: 0,
      atk: arch.atk,
      speed: arch.speed,
      stance: "guard", // guard | push | hunt
      cds: { atk: 0, s1: 2.0 + slotIndex * 0.4, s2: 3.5 + slotIndex * 0.5, ult: 10.0 + slotIndex * 1.5 },
      attackAnimT: 0,
      castAnimT: 0,
      ultAnimT: 0,
      hitAnimT: 0,
      recallTimer: 0,
      respawnTimer: 0,
      deaths: 0,
      retreating: false,
      slowTimer: 0,
      inBush: false,
      stealthRevealT: 0,
      terrainZone: "meadow",
      terrainSpeedMult: 1,
      terrainMpRegenMult: 1,
      terrainCurrVx: 0,
      terrainCurrVy: 0,
      breezeTimer: 0,
      riverTideTimer: 0,
      combatTimer: 0,
      statuses: {},
      freezeImmuneTimer: 0,
      reactionCd: 0,
      assists: 0,
      animT: slotIndex * 0.7,
      _scaleMult: scaleMult
    };
  }

  function createAllyPartner(WORLD: any, diff: any): any {
    return createAllyHero("sage", WORLD, diff, 0);
  }

  function voidHeroToArchKey(key?: string): string {
    if (!key) return "";
    if (key === "bug_king") return "bug_king";
    return key.endsWith("_king") ? key.slice(0, -5) : key;
  }

  function createAllySquad(modeId: string, WORLD: any, diff: any, preferredPartnerKey?: string, excludedHeroKey?: string): any[] {
    const isVoidTeam = excludedHeroKey === "bug_king" || (WORLD && WORLD.PLAYER_FACTION === "void");
    const isVoidTeamAny = isVoidTeam || (typeof excludedHeroKey === "string" && excludedHeroKey.endsWith("_king"));
    const excludedArch = isVoidTeamAny ? voidHeroToArchKey(excludedHeroKey) : (excludedHeroKey || "kai");
    const prefArch = isVoidTeamAny ? voidHeroToArchKey(preferredPartnerKey) : preferredPartnerKey;
    const baseOrder = isVoidTeamAny
      ? ["bug_king", "frost", "clockwork", "solar", "phantom", "venom", "storm"].filter((k) => k !== excludedArch)
      : ["sage", "ironwood", "sunpetal", "kai"].filter((k) => k !== excludedArch);
    const ordered: string[] = [];
    if (prefArch && prefArch !== excludedArch && baseOrder.includes(prefArch)) {
      ordered.push(prefArch);
    }
    for (const k of baseOrder) {
      if (!ordered.includes(k)) ordered.push(k);
    }
    let count = 0;
    if (modeId === "4v5_sanctuary" || modeId === "4v7_omega") count = 3;
    else if (modeId === "3v5_vanguard") count = 2;
    else if (modeId === "2v4_squad" || modeId === "2v5_legend" || modeId === "2v7_swarm") count = 1;
    const out: any[] = [];
    for (let i = 0; i < count && i < ordered.length; i++) {
      out.push(createAllyHero(ordered[i], WORLD, diff, i));
    }
    return out;
  }

  /* Anti-Dogpile Fairness System: spreads enemy bosses across Kai, Ally Partners & Lanes */
  function assignEnemyEngagementSlots(S: any) {
    const enemies: any[] = (S.enemyHeroes || []).filter((rv: any) => rv && rv.respawnTimer <= 0);
    if (enemies.length === 0) return;
    const kai = S.kai;
    const partners = (S.allyPartners && S.allyPartners.length ? S.allyPartners : (S.allyPartner ? [S.allyPartner] : []))
      .filter((p: any) => p && p.respawnTimer <= 0);

    if (enemies.length <= 2 && partners.length === 0) {
      enemies.forEach((rv: any) => { rv.engageSlot = "kai"; rv.engagePartnerRef = null; });
      return;
    }

    const sortedByKai = enemies.slice().sort((a: any, b: any) =>
      Math.hypot(a.x - kai.x, a.y - kai.y) - Math.hypot(b.x - kai.x, b.y - kai.y)
    );
    const maxOnKai = partners.length >= 2 ? 1 : 2;
    let kaiCount = 0;
    const partnerCounts: number[] = partners.map(() => 0);
    for (let i = 0; i < sortedByKai.length; i++) {
      const rv = sortedByKai[i];
      if (kaiCount < maxOnKai) {
        rv.engageSlot = "kai";
        rv.engagePartnerRef = null;
        kaiCount++;
      } else {
        // Assign to the least-pressured alive ally partner (max 2 per partner)
        let pickIdx = -1;
        let minC = 2;
        for (let pi = 0; pi < partners.length; pi++) {
          if (partnerCounts[pi] < minC) {
            minC = partnerCounts[pi];
            pickIdx = pi;
          }
        }
        if (pickIdx !== -1) {
          rv.engageSlot = "partner";
          rv.engagePartnerRef = partners[pickIdx];
          partnerCounts[pickIdx]++;
        } else {
          rv.engageSlot = "lane";
          rv.engagePartnerRef = null;
        }
      }
    }
  }

  function updateSingleAllyPartner(p: any, pIdx: number, S: any, dt: number, api: any) {
    if (!p) return;
    const { WORLD, TERRAIN, AUDIO, t, addPopup, addShockwave, spawnParticles, showAnnouncer, showUltComicBanner, damageTarget, getEnemyTargetsInRange, cleanseStatuses, applyStatus } = api;
    const k = S.kai;
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    const allPartners = (S.allyPartners && S.allyPartners.length) ? S.allyPartners : [p];

    p.animT += dt;
    const chronoTick = (p.statuses && p.statuses.chrono) ? 0.7 : 1.0;
    p.cds.atk = Math.max(0, p.cds.atk - dt * chronoTick);
    p.cds.s1 = Math.max(0, p.cds.s1 - dt * chronoTick);
    p.cds.s2 = Math.max(0, p.cds.s2 - dt * chronoTick);
    p.cds.ult = Math.max(0, p.cds.ult - dt * chronoTick);
    p.slowTimer = Math.max(0, p.slowTimer - dt);
    p.stunTimer = Math.max(0, (p.stunTimer || 0) - dt);
    p.freezeImmuneTimer = Math.max(0, (p.freezeImmuneTimer || 0) - dt);
    p.reactionCd = Math.max(0, (p.reactionCd || 0) - dt);
    p.attackAnimT = Math.max(0, p.attackAnimT - dt);
    p.castAnimT = Math.max(0, p.castAnimT - dt);
    p.ultAnimT = Math.max(0, p.ultAnimT - dt);
    p.hitAnimT = Math.max(0, p.hitAnimT - dt);
    p.stealthRevealT = Math.max(0, p.stealthRevealT - dt);

    // Sync level with Kai + role-appropriate scaling
    let _lvlGuard = 0; while (p.level < k.level && p.level < 15 && ++_lvlGuard <= 16) {
      p.level++;
      const hpGain = p.role === "tank" ? 185 : (p.role === "marksman" ? 125 : 140);
      p.maxHp += hpGain;
      p.hp = Math.min(p.maxHp, p.hp + hpGain);
      p.maxMp += 22;
      p.mp = Math.min(p.maxMp, p.mp + 22);
      p.atk += p.role === "marksman" ? 7 : 6;
    }

    if (p.respawnTimer > 0) {
      p._pendingUltPayload = null;
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        p.shield = 0;
        p.statuses = {};
        p.retreating = false;
        p.x = p.spawnX || (WORLD.HEART.x + 150 * (WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1)));
        p.y = p.spawnY || (WORLD.LANE_Y + 60);
        spawnParticles(p.x, p.y, p.color || "#14b8a6", 16);
      }
      return;
    }

    const distBase = Math.hypot(p.x - WORLD.HEART.x, p.y - WORLD.HEART.y);
    const atBase = distBase < 250;
    if (atBase) {
      p.hp = Math.min(p.maxHp, p.hp + 185 * dt);
      p.mp = Math.min(p.maxMp, p.mp + 85 * dt);
      if (p.statuses && Object.keys(p.statuses).length) cleanseStatuses(p);
      if (p.hp > p.maxHp * 0.85) p.retreating = false;
    } else {
      p.mp = Math.min(p.maxMp, p.mp + p.mpRegen * (p.terrainMpRegenMult || 1) * dt);
    }

    const retreatThresh = p.role === "tank" ? 0.22 : 0.28;
    if (p.hp < p.maxHp * retreatThresh) p.retreating = true;
    if ((p.statuses && p.statuses.freeze) || (p.stunTimer || 0) > 0) { p.vx = 0; p.vy = 0; p.recallTimer = 0; return; }
    const pSilenced = Boolean(p.statuses && p.statuses.silence);

    const aliveEnemies: any[] = (S.enemyHeroes || []).filter((rv: any) => rv && rv.respawnTimer <= 0);
    const nearEnemyHeroes = aliveEnemies.filter((rv: any) => Math.hypot(rv.x - p.x, rv.y - p.y) < 380);

    // v8.21.1 Safe 3.2s recall channel for retreating companions far from base (prevents 15-20s walkback on 5120px maps)
    if (p.recallTimer > 0) {
      if (!p.retreating || nearEnemyHeroes.length > 0 || p.hitAnimT > 0) {
        p.recallTimer = 0;
      } else {
        p.vx = 0; p.vy = 0;
        p.recallTimer -= dt;
        if (p.recallTimer <= 0) {
          p.x = WORLD.HEART.x + 115 * (WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1));
          p.y = WORLD.HEART.y;
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          p.retreating = false;
          p._pendingUltPayload = null;
          p.ultAnimT = 0;
          p.castAnimT = 0;
          p.slowTimer = 0;
          p.stunTimer = 0;
          p.statuses = {};
          if (addShockwave) addShockwave(p.x, p.y, 95, p.color || "#34d399");
          if (spawnParticles) spawnParticles(p.x, p.y, "#6ee7b7", 14);
        }
        return;
      }
    } else if (p.retreating && !p._pendingUltPayload && !atBase && distBase > 680 && nearEnemyHeroes.length === 0 && (p.hitAnimT || 0) <= 0) {
      p.recallTimer = 3.2;
      p.vx = 0; p.vy = 0;
      if (addPopup) addPopup(p.x, p.y - 46, "↺ RECALL", "#5eead4");
      return;
    }
    const closestDiverToKai = aliveEnemies
      .slice()
      .sort((a: any, b: any) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];

    // === ROLE-SPECIFIC S2 & ULT ABILITIES ===
    if (!pSilenced && p.role === "support") {
      // Sage Lin S2 — Bamboo Blossom Aegis (heals + shields Kai & lowest-HP ally)
      const kaiLow = k.respawnTimer <= 0 && k.hp < k.maxHp * 0.76 && Math.hypot(k.x - p.x, k.y - p.y) < 420;
      const lowAlly = allPartners.find((a: any) => a && a.respawnTimer <= 0 && a.hp < a.maxHp * 0.70 && Math.hypot(a.x - p.x, a.y - p.y) < 420);
      if (p.cds.s2 <= 0 && p.mp >= 45 && (kaiLow || lowAlly || p.hp < p.maxHp * 0.65)) {
        const _sT = getCompanionActionTimings("support");
        p.cds.s2 = 10.5;
        p.mp -= 45;
        p.castAnimDur = _sT.castDur;
        p.castAnimT = _sT.castDur;
        const shieldAmt = 160 + p.level * 16;
        if (k.respawnTimer <= 0 && Math.hypot(k.x - p.x, k.y - p.y) < 420) {
          k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.12));
          k.shield = Math.max(k.shield, shieldAmt);
          cleanseStatuses(k);
          addPopup(k.x, k.y - 54, t("popPartnerShield"), "#5eead4");
        }
        allPartners.forEach((a: any) => {
          if (a && a.respawnTimer <= 0 && Math.hypot(a.x - p.x, a.y - p.y) < 380) {
            a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.12));
            a.shield = Math.max(a.shield, shieldAmt);
            cleanseStatuses(a);
          }
        });
        const _ptS = (S.partnerUpgradeTier || 0) >= 4 ? 1.28 : ((S.partnerUpgradeTier || 0) >= 2 ? 1.14 : 1.0);
        addShockwave(p.x, p.y, Math.round(135 * _ptS), "#2dd4bf");
        if (_ptS > 1.0) addShockwave(p.x, p.y, Math.round(92 * _ptS), _ptS > 1.2 ? "#38bdf8" : "#fde047");
        spawnParticles(p.x, p.y, "#99f6e4", 12);
        AUDIO.sfx("purify");
      }
      // Sage Lin Ult — Grand Bodhi Sanctuary (v8.38.1 H7: touchdown-synced payload)
      const ultTrigger = (nearEnemyHeroes.length >= 2 || (k.respawnTimer <= 0 && k.hp < k.maxHp * 0.48 && nearEnemyHeroes.length >= 1));
      if (p.cds.ult <= 0 && p.mp >= 80 && ultTrigger) {
        const _sU = getCompanionActionTimings("support");
        p.cds.ult = 24.0;
        p.mp -= 80;
        p.ultAnimDur = _sU.ultDur;
        p.ultTouchdownAt = _sU.touchdownAt;
        p.ultAnimT = _sU.ultDur;
        p._pendingUltPayload = { role: "support" };
        if (showUltComicBanner) showUltComicBanner(p.isVoidKing ? (p.variantKey && p.variantKey !== "void" ? p.variantKey : "bug_king") : "sage");
        if (showAnnouncer) showAnnouncer(t("annPartnerUlt"));
        AUDIO.sfx(p.isVoidKing ? "void_ult" : "sage_ult");
      }
    } else if (!pSilenced && p.role === "tank") {
      // Ironwood S2 — Living Bark Bulwark (self + nearby ally shield)
      const ironCloseThreat = nearEnemyHeroes.some((eh: any) => Math.hypot(eh.x - p.x, eh.y - p.y) < 220);
      const kaiNeedsShield = k.respawnTimer <= 0 && k.hp < k.maxHp * 0.80 && Math.hypot(k.x - p.x, k.y - p.y) < 320;
      if (p.cds.s2 <= 0 && p.mp >= 42 && (p.hp < p.maxHp * 0.85 || kaiNeedsShield || ironCloseThreat || (p.hitAnimT || 0) > 0)) {
        const _iT = getCompanionActionTimings("tank");
        p.cds.s2 = 10.0;
        p.mp -= 42;
        p.castAnimDur = _iT.castDur;
        p.castAnimT = _iT.castDur;
        const sh = 300 + p.level * 22;
        p.shield = Math.max(p.shield, sh);
        if (k.respawnTimer <= 0 && Math.hypot(k.x - p.x, k.y - p.y) < 320) k.shield = Math.max(k.shield, Math.round(sh * 0.6));
        const _ptI = (S.partnerUpgradeTier || 0) >= 4 ? 1.28 : ((S.partnerUpgradeTier || 0) >= 2 ? 1.14 : 1.0);
        addShockwave(p.x, p.y, Math.round(130 * _ptI), "#f59e0b");
        if (_ptI > 1.0) addShockwave(p.x, p.y, Math.round(88 * _ptI), _ptI > 1.2 ? "#38bdf8" : "#fde047");
        spawnParticles(p.x, p.y, "#fde68a", 12);
        addPopup(p.x, p.y - 54, t("popBarkShield"), "#fde68a");
        AUDIO.sfx("purify");
      }
      // Ironwood Ult — Ancient World-Tree Bastion (v8.38.1 H7: touchdown-synced payload)
      if (p.cds.ult <= 0 && p.mp >= 75 && nearEnemyHeroes.length >= 2) {
        const _iU = getCompanionActionTimings("tank");
        p.cds.ult = 25.0;
        p.mp -= 75;
        p.ultAnimDur = _iU.ultDur;
        p.ultTouchdownAt = _iU.touchdownAt;
        p.ultAnimT = _iU.ultDur;
        p._pendingUltPayload = { role: "tank" };
        if (showUltComicBanner) showUltComicBanner(p.isVoidKing ? (p.variantKey && p.variantKey !== "void" ? p.variantKey : "bug_king") : "ironwood");
        if (showAnnouncer) showAnnouncer(t("annIronwoodUlt"));
        AUDIO.sfx(p.isVoidKing ? "void_ult" : "ironwood_ult");
      }
    } else if (!pSilenced && p.role === "marksman") {
      // Sunpetal S2 — Sunbeam Backflip Escape when a boss dives close!
      const closeDive = nearEnemyHeroes.find((rv: any) => Math.hypot(rv.x - p.x, rv.y - p.y) < 165);
      if (p.cds.s2 <= 0 && p.mp >= 38 && closeDive) {
        const _aT2 = getCompanionActionTimings("marksman");
        p.cds.s2 = 9.0;
        p.mp -= 38;
        p.castAnimDur = _aT2.castDur;
        p.castAnimT = _aT2.castDur;
        const backAng = Math.atan2(p.y - closeDive.y, p.x - closeDive.x);
        p.x = clamp(p.x + Math.cos(backAng) * 145, 160, WORLD.W - 160);
        p.y = clamp(p.y + Math.sin(backAng) * 145, 160, WORLD.H - 160);
        if (TERRAIN) TERRAIN.resolveObstacles(p, true, WORLD.W, WORLD.H);
        p.breezeTimer = Math.max(p.breezeTimer || 0, 2.0);
        const _ptA = (S.partnerUpgradeTier || 0) >= 4 ? 1.28 : ((S.partnerUpgradeTier || 0) >= 2 ? 1.14 : 1.0);
        addShockwave(p.x, p.y, Math.round(75 * _ptA), "#fb7185");
        if (_ptA > 1.0) addShockwave(p.x, p.y, Math.round(54 * _ptA), _ptA > 1.2 ? "#38bdf8" : "#fde047");
        AUDIO.sfx("s2");
      }
      // Sunpetal Ult — Dawnstar Arrow Rain (v8.38.1 H7: touchdown-synced payload)
      if (p.cds.ult <= 0 && p.mp >= 80 && nearEnemyHeroes.length >= 1) {
        const tgt = nearEnemyHeroes[0];
        const _aU = getCompanionActionTimings("marksman");
        p.cds.ult = 22.0;
        p.mp -= 80;
        p.ultAnimDur = _aU.ultDur;
        p.ultTouchdownAt = _aU.touchdownAt;
        p.ultAnimT = _aU.ultDur;
        p._pendingUltPayload = { role: "marksman", tx: tgt.x, ty: tgt.y };
        if (showUltComicBanner) showUltComicBanner(p.isVoidKing ? (p.variantKey && p.variantKey !== "void" ? p.variantKey : "bug_king") : "sunpetal");
        if (showAnnouncer) showAnnouncer(t("annSunpetalUlt"));
        AUDIO.sfx(p.isVoidKing ? "void_ult" : "sunpetal_ult");
      }
    } else if (!pSilenced && p.role === "striker") {
      // Allied Striker Partner (Bug King in Void mode or Hero Kai when player plays a Sanctuary companion)
      const strikerTgt = nearEnemyHeroes[0] || null;
      const strikerCol = p.isVoidKing ? (p.color || "#c084fc") : "#fde047";
      const strikerInDashRange = Boolean(strikerTgt && Math.hypot(strikerTgt.x - p.x, strikerTgt.y - p.y) <= 260);
      if (p.cds.s2 <= 0 && p.mp >= 40 && (strikerInDashRange || p.hp < p.maxHp * 0.72)) {
        p.cds.s2 = 7.5;
        p.mp -= 40;
        p.castAnimDur = 0.32;
        p.castAnimT = 0.32;
        const sh = 185 + p.level * 18;
        p.shield = Math.max(p.shield || 0, sh);
        if (strikerTgt) {
          const dashAng = Math.atan2(strikerTgt.y - p.y, strikerTgt.x - p.x);
          const stepD = Math.min(135, Math.max(0, Math.hypot(strikerTgt.x - p.x, strikerTgt.y - p.y) - 65));
          p.x = clamp(p.x + Math.cos(dashAng) * stepD, 140, WORLD.W - 140);
          p.y = clamp(p.y + Math.sin(dashAng) * stepD, 140, WORLD.H - 140);
          if (TERRAIN) TERRAIN.resolveObstacles(p, true, WORLD.W, WORLD.H);
        }
        getEnemyTargetsInRange(p.x, p.y, 145).forEach((eObj: any) => {
          damageTarget(eObj, Math.round(p.atk * 1.35), false, "skill");
          if ((eObj.type === "rival" || eObj.type === "enemy") && typeof applyStatus === "function") {
            applyStatus(eObj.ref, p.isVoidKing ? "poison" : "bleed", 3.6, p.atk * 0.30, true);
          }
        });
        addShockwave(p.x, p.y, 125, strikerCol);
        if (p.isVoidKing && S.voidBursts) S.voidBursts.push({ x: p.x, y: p.y, row: 2, rot: 0, size: 175, life: 0.32, maxLife: 0.32 });
        spawnParticles(p.x, p.y, strikerCol, 14);
        AUDIO.sfx("s2");
      }
      if (p.cds.ult <= 0 && p.mp >= 80 && nearEnemyHeroes.length >= 1) {
        p.cds.ult = 22.0;
        p.mp -= 80;
        p.ultAnimDur = 0.62;
        p.ultTouchdownAt = 0.70;
        p.ultAnimT = 0.62;
        p._pendingUltPayload = { role: "striker", isVoid: Boolean(p.isVoidKing), col: strikerCol };
        if (showUltComicBanner) showUltComicBanner(p.isVoidKing ? (p.variantKey && p.variantKey !== "void" ? p.variantKey : "bug_king") : "kai");
        if (showAnnouncer) showAnnouncer(t("annPartnerUlt"));
        AUDIO.sfx(p.isVoidKing ? "void_ult" : "ult");
      }
    }

    // v8.38.1 (H7): Execute queued companion Ult payload right at Z-jump touchdownAt
    if (p._pendingUltPayload) {
      const dur = p.ultAnimDur || 0.56;
      const tdAt = p.ultTouchdownAt || (p.role === "tank" ? 0.72 : 0.74);
      const prog = p.ultAnimT > 0 ? (1 - p.ultAnimT / dur) : 1;
      if (prog >= tdAt || p.ultAnimT <= 0) {
        const payload = p._pendingUltPayload;
        p._pendingUltPayload = null;
        if (payload.role === "support") {
          const healU = 240 + p.level * 18;
          if (k.respawnTimer <= 0) { k.hp = Math.min(k.maxHp, k.hp + healU); k.shield = Math.min(k.maxHp, (k.shield || 0) + 220); cleanseStatuses(k); }
          allPartners.forEach((a: any) => { if (a && a.respawnTimer <= 0) { a.hp = Math.min(a.maxHp, a.hp + healU); a.shield = Math.min(a.maxHp, (a.shield || 0) + 180); } });
          getEnemyTargetsInRange(p.x, p.y, 260).forEach((tObj: any) => {
            if (tObj.type === "rival" || tObj.type === "enemy") {
              tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.1);
              tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 2.2);
            }
            damageTarget(tObj, Math.round(p.atk * 1.6), false, "skill");
          });
          addShockwave(p.x, p.y, 260, "#14b8a6");
          addShockwave(p.x, p.y, 180, "#fde047");
          spawnParticles(p.x, p.y, "#5eead4", 22);
        } else if (payload.role === "tank") {
          p.shield = Math.min(p.maxHp, (p.shield || 0) + 340 + p.level * 24);
          if (k.respawnTimer <= 0) k.shield = Math.min(k.maxHp, (k.shield || 0) + 240);
          getEnemyTargetsInRange(p.x, p.y, 250).forEach((tObj: any) => {
            if (tObj.type === "rival" || tObj.type === "enemy") {
              tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.2);
              if (typeof applyStatus === "function") applyStatus(tObj.ref, "shred", 4.0, 0, true);
            }
            damageTarget(tObj, Math.round(p.atk * 1.9), false, "skill");
          });
          addShockwave(p.x, p.y, 250, "#d97706");
          addShockwave(p.x, p.y, 170, "#fde047");
          spawnParticles(p.x, p.y, "#f59e0b", 22);
        } else if (payload.role === "marksman") {
          const tx = typeof payload.tx === "number" ? payload.tx : p.x;
          const ty = typeof payload.ty === "number" ? payload.ty : p.y;
          addShockwave(tx, ty, 220, "#f43f5e");
          addShockwave(tx, ty, 150, "#fde047");
          spawnParticles(tx, ty, "#fb7185", 24);
          addPopup(tx, ty - 60, t("popArrowRain"), "#fde047");
          getEnemyTargetsInRange(tx, ty, 220).forEach((tObj: any) => {
            damageTarget(tObj, Math.round(p.atk * 2.2), false, "skill");
            if ((tObj.type === "rival" || tObj.type === "enemy") && typeof applyStatus === "function") {
              applyStatus(tObj.ref, "burn", 4.0, p.atk * 0.3, true);
            }
          });
        } else if (payload.role === "striker") {
          const stCol = payload.col || (payload.isVoid ? "#c084fc" : "#fde047");
          p.shield = Math.min(p.maxHp, (p.shield || 0) + 320 + p.level * 20);
          getEnemyTargetsInRange(p.x, p.y, 240).forEach((tObj: any) => {
            if (tObj.type === "rival" || tObj.type === "enemy") {
              tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 2.0);
              if (typeof applyStatus === "function") {
                applyStatus(tObj.ref, payload.isVoid ? "poison" : "burn", 4.0, p.atk * 0.34, true);
              }
            }
            damageTarget(tObj, Math.round(p.atk * 2.05), false, "skill");
          });
          addShockwave(p.x, p.y, 240, stCol);
          addShockwave(p.x, p.y, 160, payload.isVoid ? "#a855f7" : "#6ee7b7");
          if (payload.isVoid && S.voidBursts) S.voidBursts.push({ x: p.x, y: p.y, row: 3, rot: 0, size: 300, life: 0.45, maxLife: 0.45 });
          spawnParticles(p.x, p.y, stCol, 24);
        }
      }
    }

    // === TACTICAL POSITIONING BY STANCE & ROLE (Supports 1-Lane AND 2-Lane!) ===
    const allyPlan = S.squadPlan && S.squadPlan.ally ? S.squadPlan.ally : null;
    const coordLaneIdx = (allyPlan && allyPlan.laneAssignments && typeof allyPlan.laneAssignments[p.id] === "number")
      ? allyPlan.laneAssignments[p.id]
      : (p.lanePref % lanes.length);
    const assignedLaneY = lanes.length > 1 ? lanes[coordLaneIdx % lanes.length] : WORLD.LANE_Y;
    const _sqAdv = WORLD.ADV_DIR ?? (WORLD.HEART.x < WORLD.RIFT.x ? 1 : -1); let goalX = WORLD.HEART.x + 260 * _sqAdv;
    let goalY = assignedLaneY;
    let targetObj = null;

    // v7.1.1 Companion Ward-Sweep Tactical Ping: detect exposed Enemy Void Eye Wards (age >= 90s)
    const exposedEnemyWards = (S.wards || []).filter((w: any) =>
      w && w.team === "enemy" && w.hp > 0 && (w.age || 0) >= (w.vulnerableAfter || 90)
    ).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const nearestExposedWard = exposedEnemyWards[0] || null;
    let wardSweepTarget: any = null;

    if (p.retreating) {
      goalX = WORLD.HEART.x + 90 * _sqAdv;
      goalY = WORLD.LANE_Y + (pIdx - 1) * 44;
    } else if (p.stance === "sweep") {
      if (nearestExposedWard) {
        wardSweepTarget = nearestExposedWard;
        const stand = p.role === "marksman" ? 185 : 42;
        const dxW = nearestExposedWard.x - p.x, dyW = nearestExposedWard.y - p.y;
        const dW = Math.hypot(dxW, dyW) || 1;
        goalX = nearestExposedWard.x - (dxW / dW) * stand;
        goalY = nearestExposedWard.y - (dyW / dW) * stand;
      } else {
        // Patrol near Obsidian Warden pit / river to spot & sweep incoming enemy wards
        const pit = (S.neutralBoss && S.neutralBoss.pitX)
          ? { x: S.neutralBoss.pitX, y: S.neutralBoss.pitY }
          : (WORLD.COLOSSUS_PIT || { x: WORLD.W * 0.52, y: WORLD.LANE_Y - 220 });
        goalX = pit.x + (pIdx - 1) * 65;
        goalY = pit.y + 85;
        const nearE = getEnemyTargetsInRange(p.x, p.y, p.role === "marksman" ? 420 : 300);
        targetObj = nearE[0] || null;
      }
    } else if (p.stance === "hunt") {
      const sh = S.terrain && S.terrain.riverShrine;
      const readyBud = S.terrain && (S.terrain.dewBuds || []).find((b: any) => b.ready);
      const aliveNeutral = (S.neutrals || [])
        .filter((n: any) => n.respawnTimer <= 0 && n.hp > 0)
        .sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (sh && sh.active) {
        goalX = sh.x + (pIdx - 1) * 35; goalY = sh.y;
      } else if (aliveNeutral) {
        goalX = aliveNeutral.x - (p.role === "marksman" ? 185 : 75) * _sqAdv; goalY = aliveNeutral.y;
        targetObj = { type: "neutral", ref: aliveNeutral };
      } else if (readyBud) {
        goalX = readyBud.x; goalY = readyBud.y;
      } else if (k.respawnTimer <= 0) {
        goalX = k.x - (105 - pIdx * 20) * _sqAdv; goalY = k.y + (pIdx - 1) * 62;
      }
    } else if (p.stance === "push") {
      const laneAllies = (S.allies || []).filter((a: any) => Math.abs((a.laneY || a.y) - assignedLaneY) < 420);
      const frontAlly = (laneAllies.length ? laneAllies : (S.allies || [])).slice().sort((a: any, b: any) => (b.x - a.x) * _sqAdv)[0];
      const nearEnemies = getEnemyTargetsInRange(p.x, p.y, p.role === "marksman" ? 500 : 420);
      const focusHitPush = (allyPlan && allyPlan.focusTarget && allyPlan.focusTarget.hp > 0 && allyPlan.focusTarget.respawnTimer <= 0 && Math.hypot(allyPlan.focusTarget.x - p.x, allyPlan.focusTarget.y - p.y) <= (p.role === "marksman" ? 520 : 420))
        ? { type: "rival", ref: allyPlan.focusTarget }
        : null;
      targetObj = focusHitPush || nearEnemies[0] || null;
      const standOff = (p.role === "tank" || p.role === "striker") ? 68 : (p.role === "marksman" ? 285 : 175);
      if (targetObj) {
        goalX = targetObj.ref.x - standOff * _sqAdv;
        goalY = targetObj.ref.y + (pIdx - 1) * 24;
      } else if (frontAlly) {
        goalX = clamp(frontAlly.x + (p.role === "tank" ? 30 : -60) * _sqAdv, Math.min(WORLD.HEART.x, WORLD.RIFT.x) + 220, Math.max(WORLD.HEART.x, WORLD.RIFT.x) - 240);
        goalY = assignedLaneY;
      } else {
        goalX = WORLD.W * 0.50;
        goalY = assignedLaneY;
      }
    } else {
      // Guard Kai stance (default) — v8.43.0 Coordinated Squad Formation (Tank Peel, Support Triage & Shared Focus-Fire)
      if (k.respawnTimer <= 0) {
        if (p.role === "tank") {
          if (allyPlan && allyPlan.tankInterceptPos) {
            goalX = allyPlan.tankInterceptPos.x;
            goalY = allyPlan.tankInterceptPos.y;
          } else {
            goalX = clamp(k.x + 88 * (k.facing || 1), 220, WORLD.W - 220);
            goalY = clamp(k.y - 44, 160, WORLD.H - 160);
          }
        } else if (p.role === "marksman") {
          goalX = clamp(k.x - 145 * (k.facing || 1), 220, WORLD.W - 220);
          goalY = clamp(k.y - 54, 160, WORLD.H - 160);
        } else if (p.role === "support" && allyPlan && allyPlan.supportHealTarget && p.cds.s2 <= 1.5) {
          const ht = allyPlan.supportHealTarget;
          goalX = clamp(ht.x - 95 * (ht.facing || 1), 220, WORLD.W - 220);
          goalY = clamp(ht.y + 52, 160, WORLD.H - 160);
        } else {
          goalX = clamp(k.x - 105 * (k.facing || 1), 220, WORLD.W - 220);
          goalY = clamp(k.y + 72, 160, WORLD.H - 160);
        }
      }
      if (p.role === "tank" && allyPlan && allyPlan.tankPeelTarget && allyPlan.tankPeelTarget.hp > 0 && allyPlan.tankPeelTarget.respawnTimer <= 0) {
        targetObj = { type: "rival", ref: allyPlan.tankPeelTarget };
      } else if (allyPlan && allyPlan.focusTarget && allyPlan.focusTarget.hp > 0 && allyPlan.focusTarget.respawnTimer <= 0 && Math.hypot(allyPlan.focusTarget.x - p.x, allyPlan.focusTarget.y - p.y) <= (p.role === "marksman" ? 520 : 420)) {
        targetObj = { type: "rival", ref: allyPlan.focusTarget };
      } else if (closestDiverToKai && Math.hypot(closestDiverToKai.x - k.x, closestDiverToKai.y - k.y) < 420) {
        targetObj = { type: "rival", ref: closestDiverToKai };
      } else {
        const nearby = getEnemyTargetsInRange(p.x, p.y, p.role === "marksman" ? 430 : 340);
        targetObj = nearby[0] || null;
      }
    }

    // Avoid suiciding into enemy towers without minions
    const dangerTower = (S.towers || []).find((tw: any) => tw.team === "enemy" && tw.hp > 0 && Math.hypot(p.x - tw.x, p.y - tw.y) < tw.range + 35);
    const hasWave = (S.allies || []).some((a: any) => dangerTower && Math.hypot(a.x - dangerTower.x, a.y - dangerTower.y) < dangerTower.range);
    if (dangerTower && !hasWave && !p.retreating) {
      const awayAng = Math.atan2(p.y - dangerTower.y, p.x - dangerTower.x);
      const safeR = dangerTower.range + 65;
      goalX = clamp(dangerTower.x + Math.cos(awayAng) * safeR, 140, WORLD.W - 140);
      goalY = clamp(dangerTower.y + Math.sin(awayAng) * safeR, 140, WORLD.H - 140);
    }

    if (!p.retreating && !wardSweepTarget && nearestExposedWard && Math.hypot(nearestExposedWard.x - p.x, nearestExposedWard.y - p.y) <= 340) {
      wardSweepTarget = nearestExposedWard;
    }
    if (wardSweepTarget && wardSweepTarget.hp > 0) {
      const wDist = Math.hypot(wardSweepTarget.x - p.x, wardSweepTarget.y - p.y);
      const wAtkR = p.role === "marksman" ? 265 : 105;
      if (wDist <= wAtkR && p.cds.atk <= 0) {
        p.cds.atk = p.role === "marksman" ? 0.65 : 0.78;
        p.attackAnimT = 0.22;
        wardSweepTarget.hp -= Math.max(60, Math.round(p.atk * 1.25));
        wardSweepTarget.flashTimer = 0.16;
        spawnParticles(wardSweepTarget.x, wardSweepTarget.y, "#fde047", 8);
        if (wardSweepTarget.hp <= 0) {
          const wIdx = (S.wards || []).indexOf(wardSweepTarget);
          if (wIdx !== -1) S.wards.splice(wIdx, 1);
          S.kai.shards = (S.kai.shards || 0) + 45;
          addShockwave(wardSweepTarget.x, wardSweepTarget.y, 75, "#fde047");
          addPopup(wardSweepTarget.x, wardSweepTarget.y - 36, "👁 WARD SWEPT +45✨", "#fde047");
          if (AUDIO && AUDIO.sfx) AUDIO.sfx("buy");
        }
      }
    }

    // Move smoothly around bridge obstacles with terrain & status modifiers
    const steer = TERRAIN ? TERRAIN.steerAroundObstacles(p, goalX, goalY) : { x: goalX, y: goalY };
    const dx = steer.x - p.x, dy = steer.y - p.y;
    const dist = Math.hypot(dx, dy);
    const pChillMult = (p.statuses && p.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (p.statuses.chill.stacks || 1)) : 1.0;
    const pChronoMult = (p.statuses && p.statuses.chrono) ? 0.75 : 1.0;
    const spd = p.speed * (p.slowTimer > 0 ? 0.65 : 1.0) * pChillMult * pChronoMult * (p.terrainSpeedMult || 1.0);
    const prevX = p.x, prevY = p.y;
    const goalDist = Math.hypot(goalX - p.x, goalY - p.y);
    if (dist > 22) {
      let mx = dx / dist, my = dy / dist;
      // v8.20.0 Tangent slide when nudging against a tower or bridge corner
      if ((p._stuckT || 0) >= 0.45) {
        const side = Math.floor((p._stuckT || 0) / 0.9) % 2 === 0 ? 1 : -1;
        const tx = -my * side, ty = mx * side;
        mx = mx * 0.35 + tx * 0.94;
        my = my * 0.35 + ty * 0.94;
        const mLen = Math.hypot(mx, my) || 1;
        mx /= mLen; my /= mLen;
      }
      p.vx = mx * spd;
      p.vy = my * spd;
      p.x += (p.vx + (p.terrainCurrVx || 0)) * dt;
      p.y += (p.vy + (p.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(p, false, WORLD.W, WORLD.H);
      p.facing = (targetObj ? targetObj.ref.x - p.x : p.vx) >= 0 ? 1 : -1;

      const moved = Math.hypot(p.x - prevX, p.y - prevY);
      const expected = Math.max(12, spd * dt * 0.32);
      if (goalDist > 42 && moved < expected) {
        p._stuckT = (p._stuckT || 0) + dt;
      } else {
        p._stuckT = Math.max(0, (p._stuckT || 0) - dt * 2.5);
      }
    } else {
      p.vx = 0; p.vy = 0;
      p._stuckT = Math.max(0, (p._stuckT || 0) - dt * 2.5);
      if (TERRAIN && (p.terrainCurrVx || p.terrainCurrVy)) {
        p.x += (p.terrainCurrVx || 0) * dt;
        p.y += (p.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(p, false, WORLD.W, WORLD.H);
      }
      if (targetObj) p.facing = targetObj.ref.x >= p.x ? 1 : -1;
    }

    // v8.27.0 Emergency Lotus-Step leash-blink if wedged >= 1.35s (any stance) or > 820px in guard stance
    const distToKai = Math.hypot(S.kai.x - p.x, S.kai.y - p.y);
    if (S.kai.respawnTimer <= 0 && !p.retreating && ((p._stuckT || 0) >= 1.35 || (p.stance === "guard" && distToKai > 820))) {
      const ang = Math.atan2(p.y - S.kai.y, p.x - S.kai.x);
      p.x = S.kai.x + Math.cos(ang) * 78;
      p.y = S.kai.y + Math.sin(ang) * 78;
      if (TERRAIN) TERRAIN.resolveObstacles(p, false, WORLD.W, WORLD.H);
      p._stuckT = 0;
      if (spawnParticles) spawnParticles(p.x, p.y, "#6ee7b7", 8);
    }

    p.inBush = isPointInPropBush(p.x, p.y, (WORLD as any).id || "royal_causeway") || (WORLD.BUSHES || []).some((b: any) => Math.hypot(p.x - b.x, p.y - b.y) <= b.r);

    // === COMBAT: S1 & Basic Attack by Role ===
    if (!p.retreating && targetObj && targetObj.ref && targetObj.ref.hp > 0) {
      const tr = targetObj.ref;
      const dT = Math.hypot(tr.x - p.x, tr.y - p.y);
      const ang = Math.atan2(tr.y - p.y, tr.x - p.x);

      if (p.role === "support") {
        // Sage Lin S1 — Emerald Vine Root (+ Resonant Bind!)
        if (!pSilenced && p.cds.s1 <= 0 && p.mp >= 38 && dT < 340 && (targetObj.type === "rival" || targetObj.type === "enemy")) {
          const _s1T = getCompanionActionTimings("support");
          p.cds.s1 = 8.5;
          p.mp -= 38;
          p.castAnimDur = _s1T.castDur;
          p.castAnimT = _s1T.castDur;
          if (typeof tr.stunTimer === "number") tr.stunTimer = Math.max(tr.stunTimer, 1.15);
          if (typeof tr.slowTimer === "number") tr.slowTimer = Math.max(tr.slowTimer, 2.4);
          damageTarget(targetObj, Math.round(p.atk * 1.25), false, "skill");
          addShockwave(tr.x, tr.y, 74, "#10b981");
          spawnParticles(tr.x, tr.y, "#34d399", 10);
          addPopup(tr.x, tr.y - 52, t("popRooted"), "#34d399");
          AUDIO.sfx("vine_root");
          if (tr.lotusMarkTimer > 0 && typeof api.triggerResonantBind === "function") api.triggerResonantBind(tr);
        } else if (p.cds.atk <= 0 && dT < p.atkRange) {
          p._atkRow = ((p._atkRow ?? -1) + 1) % 3;
          const _sAtk = getCompanionActionTimings("support", p._atkRow);
          p.cds.atk = 0.95;
          p.attackAnimDur = _sAtk.atkDur;
          p.attackAnimT = _sAtk.atkDur;
          const _sTier = (S.partnerUpgradeTier || 0) >= 4 ? 3 : ((S.partnerUpgradeTier || 0) >= 2 ? 2 : 1);
          if (S.projectiles.length < 250) S.projectiles.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * 485, vy: Math.sin(ang) * 485,
            r: 10, dmg: p.atk, pierce: false, hitIds: new Set(),
            life: 0.78, color: "#2dd4bf", team: "ally", fromKai: false, fromPartner: true,
            heroStyle: "sage", heroTier: _sTier, isBasic: true
          });
        }
      } else if (p.role === "tank") {
        // Ironwood S1 — Ironbark Taunt Slam
        if (!pSilenced && p.cds.s1 <= 0 && p.mp >= 36 && dT < 165 && (targetObj.type === "rival" || targetObj.type === "enemy")) {
          const _i1T = getCompanionActionTimings("tank");
          p.cds.s1 = 8.0;
          p.mp -= 36;
          p.castAnimDur = _i1T.castDur;
          p.castAnimT = _i1T.castDur;
          getEnemyTargetsInRange(p.x, p.y, 155).forEach((eObj: any) => {
            if (eObj.type === "rival" || eObj.type === "enemy") {
              eObj.ref.stunTimer = Math.max(eObj.ref.stunTimer || 0, 0.95);
              if (typeof applyStatus === "function") applyStatus(eObj.ref, "shred", 4.0, 0, true);
              if (eObj.type === "rival") { eObj.ref.engageSlot = "partner"; eObj.ref.engagePartnerRef = p; }
            }
            damageTarget(eObj, Math.round(p.atk * 1.45), false, "skill");
          });
          addShockwave(p.x, p.y, 155, "#f59e0b");
          spawnParticles(p.x, p.y, "#fde047", 14);
          addPopup(p.x, p.y - 58, t("popTaunt"), "#fde047");
          AUDIO.sfx("ironwood_ult");
        } else if (p.cds.atk <= 0 && dT < p.atkRange + 20) {
          p._atkRow = ((p._atkRow ?? -1) + 1) % 3;
          const _iAtk = getCompanionActionTimings("tank", p._atkRow);
          p.cds.atk = 0.88;
          p.attackAnimDur = _iAtk.atkDur;
          p.attackAnimT = _iAtk.atkDur;
          damageTarget(targetObj, p.atk, false, "melee");
          S.slashes.push({ x: p.x, y: p.y, ang, reach: 96, halfArc: 0.55, color: "#f59e0b", empowered: p._atkRow === 2, comboStep: (p._atkRow || 0) + 1, life: 0.20, maxLife: 0.20 });
          spawnParticles(tr.x, tr.y, "#fbbf24", 6);
        }
      } else if (p.role === "marksman") {
        // Sunpetal S1 — 3-Arrow Solar Burn Volley
        if (!pSilenced && p.cds.s1 <= 0 && p.mp >= 40 && dT < 410) {
          const _a1T = getCompanionActionTimings("marksman");
          p.cds.s1 = 6.5;
          p.mp -= 40;
          p.castAnimDur = _a1T.castDur;
          p.castAnimT = _a1T.castDur;
          const _aTier = (S.partnerUpgradeTier || 0) >= 4 ? 3 : ((S.partnerUpgradeTier || 0) >= 2 ? 2 : 1);
          [-0.18, 0, 0.18].forEach(off => {
            if (S.projectiles.length < 250) S.projectiles.push({
              x: p.x, y: p.y, vx: Math.cos(ang + off) * 580, vy: Math.sin(ang + off) * 580,
              r: 10, dmg: Math.round(p.atk * 1.05), pierce: false, hitIds: new Set(),
              life: 0.85, color: "#fb7185", statusType: "burn", team: "ally", fromKai: false, fromPartner: true,
              heroStyle: "sunpetal", skillSlot: "s1", heroTier: _aTier
            });
          });
          AUDIO.sfx("s1");
        } else if (p.cds.atk <= 0 && dT < p.atkRange) {
          p._atkRow = ((p._atkRow ?? -1) + 1) % 3;
          const _aAtk = getCompanionActionTimings("marksman", p._atkRow);
          p.cds.atk = 0.80;
          p.attackAnimDur = _aAtk.atkDur;
          p.attackAnimT = _aAtk.atkDur;
          const _aTier = (S.partnerUpgradeTier || 0) >= 4 ? 3 : ((S.partnerUpgradeTier || 0) >= 2 ? 2 : 1);
          if (S.projectiles.length < 250) S.projectiles.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * 590, vy: Math.sin(ang) * 590,
            r: 8, dmg: p.atk, pierce: false, hitIds: new Set(),
            life: 0.78, color: "#fde047", team: "ally", fromKai: false, fromPartner: true,
            heroStyle: "sunpetal", heroTier: _aTier, isBasic: true
          });
        }
      } else if (p.role === "striker") {
        // Striker Partner S1 + Basic Melee Cleave
        const stCol = p.isVoidKing ? (p.color || "#c084fc") : "#fde047";
        if (!pSilenced && p.cds.s1 <= 0 && p.mp >= 38 && dT < 390) {
          p.cds.s1 = 6.2;
          p.mp -= 38;
          p.castAnimDur = 0.30;
          p.castAnimT = 0.30;
          if (p.isVoidKing) {
            const vkStyle = p.variantKey && p.variantKey !== "void" ? p.variantKey : "void_s1";
            [-0.16, 0, 0.16].forEach(off => {
              if (S.projectiles.length < 250) S.projectiles.push({
                x: p.x, y: p.y, vx: Math.cos(ang + off) * 560, vy: Math.sin(ang + off) * 560,
                r: 12, dmg: Math.round(p.atk * 1.05), pierce: off === 0, hitIds: new Set(),
                life: 0.85, color: stCol, statusType: "poison", team: "ally", fromKai: false, fromPartner: true,
                kingProjStyle: vkStyle, skillSlot: "s1"
              });
            });
          } else {
            if (S.projectiles.length < 250) S.projectiles.push({
              x: p.x, y: p.y, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520,
              r: 18, dmg: Math.round(p.atk * 1.65), pierce: true, hitIds: new Set(),
              life: 0.92, color: "#fb923c", statusType: "burn", team: "ally", fromKai: false, fromPartner: true,
              heroStyle: "kai", skillSlot: "s1"
            });
          }
          AUDIO.sfx("s1");
        } else if (p.cds.atk <= 0 && dT < Math.max(p.atkRange || 115, 115) + 20) {
          p._atkRow = ((p._atkRow ?? -1) + 1) % 3;
          p.cds.atk = 0.78;
          p.attackAnimDur = 0.28;
          p.attackAnimT = 0.28;
          const empowered = p._atkRow === 2;
          damageTarget(targetObj, Math.round(p.atk * (empowered ? 1.32 : 1.0)), false, "melee");
          S.slashes.push({ x: p.x, y: p.y, ang, reach: 108, halfArc: 0.52, color: stCol, empowered, comboStep: (p._atkRow || 0) + 1, life: 0.22, maxLife: 0.22 });
          spawnParticles(tr.x, tr.y, stCol, empowered ? 9 : 5);
        }
      }
    }
  }

  function updateAllyPartners(S: any, dt: number, api: any) {
    const list = (S.allyPartners && S.allyPartners.length) ? S.allyPartners : (S.allyPartner ? [S.allyPartner] : []);
    for (let i = 0; i < list.length; i++) {
      updateSingleAllyPartner(list[i], i, S, dt, api);
    }
  }

  function renderAllyPartner(ctx: CanvasRenderingContext2D, p: any, _S: any, IMGS: Record<string, HTMLImageElement>, drawSpriteCell: (...args: any[]) => void, drawSmoothSpriteCell: (...args: any[]) => void, drawShadow: (...args: any[]) => void, drawHpBar: (...args: any[]) => void, renderUnitStatuses: (...args: any[]) => void, lang: string, t: (k: string) => string) {
    if (!p || p.respawnTimer > 0) return;
    const speedMag = Math.hypot(p.vx || 0, p.vy || 0);
    const moveRatio = Math.min(1, speedMag / Math.max(1, p.speed || 210));
    const moving = speedMag > 14;
    const pDt = Math.min(0.05, Math.max(0, (p.animT || 0) - (p._prevAnimT || (p.animT || 0))));
    p._prevAnimT = p.animT || 0;
    if (moving) p.walkPhase = ((p.walkPhase || 0) + pDt * (7.2 + moveRatio * 3.0)) % 4096;
    else p.walkPhase = 0;
    let row = moving ? 1 : 0;
    const phase = moving ? (p.walkPhase || 0) : ((p.animT || 0) * 5.2);
    const strideLift = moving ? -Math.cos(((p.walkPhase || 0) - 0.5) * Math.PI) : 0;
    let staticCol = null;
    if (p.ultAnimT > 0) { row = 3; staticCol = 1; }
    else if (p.castAnimT > 0) { row = 3; staticCol = p.castAnimT > ((p.castAnimDur || 0.42) * 0.5) ? 0 : 1; }
    else if (p.attackAnimT > 0) { row = 2; staticCol = Math.max(0, Math.min(3, Math.floor((1 - p.attackAnimT / Math.max(0.16, p.attackAnimDur || 0.36)) * 4))); }

    // v8.36.0: Shared High-Arc Z-Jump Physics for Allied Companions
    // Ironwood (tank): 105px Bastion Fortress Leap-Slam -> Aegis Dome on landing
    // Sunpetal (marksman): 78px 360° Leap Volley -> Solar Starburst / Arrow-Rain on landing
    // Sage Lin (support): 72px Celestial Lotus Hover-Drop -> Water-Lotus Sanctuary on landing
    const isTank = p.role === "tank";
    const isMarksman = p.role === "marksman";
    const isSupport = p.role === "support";
    const compTimings = getCompanionActionTimings(p.role || "support", p._atkRow || 0);
    const peakZ = compTimings.peakZ;
    const ultDur = (p.ultAnimDur && p.ultAnimDur > 0) ? p.ultAnimDur : compTimings.ultDur;
    const atkDurNow = (p.attackAnimDur && p.attackAnimDur > 0) ? p.attackAnimDur : compTimings.atkDur;
    const castDurNow = (p.castAnimDur && p.castAnimDur > 0) ? p.castAnimDur : compTimings.castDur;
    const ultProg = p.ultAnimT > 0 ? Math.max(0, Math.min(1, 1 - p.ultAnimT / ultDur)) : 0;
    const allyJump = (p.ultAnimT > 0 && peakZ > 0)
      ? evaluateZJumpArc(ultProg, peakZ, {
          touchdownAt: p.ultTouchdownAt || compTimings.touchdownAt,
          gravityExp: isSupport ? 0.68 : 0.76,
          squashStrength: isTank ? 0.22 : 0.16,
        })
      : null;
    syncLeapAudioTriggers(p, allyJump, { heavy: isTank, pan: computeStereoPan(p.x, _S?.kai?.x ?? p.x), calmMode: Boolean(_S?.calmMode) });
    if (allyJump && allyJump.landProgress > 0 && !p._leapShakeFired) {
      p._leapShakeFired = true;
      if (_S && _S.camera && !_S.calmMode) {
        const shakeAmt = isTank ? 7.5 : (isMarksman ? 5.5 : 4.5);
        _S.camera.shake = Math.max(_S.camera.shake || 0, shakeAmt);
      }
    } else if (!allyJump || allyJump.landProgress === 0) {
      p._leapShakeFired = false;
    }

    // Evaluate motion BEFORE shadow so non-ult leaps (Hit 1/2/3 vaults & slams) shrink the ground shadow
    const targetRot = moving ? ((p.facing < 0 ? -1 : 1) * 0.052 * moveRatio) : 0;
    p.smoothRot = (p.smoothRot || 0) * 0.78 + targetRot * 0.22;
    const compPose = evaluateCompanionMotion({
      role: p.role || "support",
      facing: p.facing || 1,
      moving,
      moveRatio,
      strideLift,
      animT: p.animT || 0,
      smoothRot: p.smoothRot,
      attackAnimT: p.attackAnimT || 0,
      attackDur: atkDurNow,
      atkRow: p._atkRow || 0,
      castAnimT: p.castAnimT || 0,
      castDur: castDurNow,
      ultAnimT: p.ultAnimT || 0,
      ultProg,
      hitAnimT: p.hitAnimT || 0,
      allyJump,
    });
    const baseShRx = moving ? (25.5 - strideLift * 2.2 * moveRatio) : 26;
    const baseShRy = moving ? (10.5 - strideLift * 0.9 * moveRatio) : 11;
    const shScale = allyJump ? allyJump.shadowScale : (compPose.shadowScale ?? 1);
    const shAlpha = allyJump ? allyJump.shadowAlpha : (compPose.shadowAlpha ?? 1);
    drawShadow(p.x, p.y + 12, baseShRx * shScale, baseShRy * shScale, shAlpha);
    ctx.save();
    const tierRing = ((_S && _S.partnerUpgradeTier) || 0);
    if (tierRing >= 2) {
      ctx.strokeStyle = tierRing >= 4 ? "rgba(253, 224, 71, 0.65)" : "rgba(110, 231, 183, 0.52)";
      ctx.lineWidth = tierRing >= 4 ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, tierRing >= 4 ? 38 : 35, tierRing >= 4 ? 17 : 15.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = p.shield > 0 ? "#fef08a" : (p.ringColor || "rgba(20, 184, 166, 0.55)");
    ctx.lineWidth = p.shield > 0 ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 32, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    const pTierRing = (_S && _S.partnerUpgradeTier) || 0;
    if (pTierRing >= 2) {
      const tAnim = (p.animT || 0);
      ctx.strokeStyle = pTierRing >= 4 ? "rgba(56, 189, 248, 0.72)" : "rgba(251, 191, 36, 0.62)";
      ctx.lineWidth = pTierRing >= 4 ? 2.4 : 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 39, 17, 0, tAnim * 1.8, tAnim * 1.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (pTierRing >= 4) {
        for (let mi = 0; mi < 3; mi++) {
          const ma = tAnim * 2.6 + (mi * Math.PI * 2) / 3;
          ctx.fillStyle = mi % 2 === 0 ? "#fde047" : "#38bdf8";
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ma) * 38, p.y + 10 + Math.sin(ma) * 16, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();


    const pTier = (_S && _S.partnerUpgradeTier) || 0;
    const baseKey = p.imgKey || "lotusSage";
    const evoSuffix = pTier >= 4 ? "T3" : (pTier >= 2 ? "T2" : "");
    const evoKey = evoSuffix ? `${baseKey}${evoSuffix}` : baseKey;
    const atk16Key = evoSuffix ? `${baseKey}Attack16${evoSuffix}` : `${baseKey}Attack16`;
    const isCombatAnim = (p.ultAnimT > 0 || p.castAnimT > 0 || p.attackAnimT > 0);
    const hasAtk16 = Boolean(isCombatAnim && IMGS[atk16Key] && IMGS[atk16Key].complete && IMGS[atk16Key].naturalWidth > 0);
    const pImg = hasAtk16
      ? IMGS[atk16Key]
      : ((IMGS[evoKey] && IMGS[evoKey].complete && IMGS[evoKey].naturalWidth > 0 ? IMGS[evoKey] : null)
        || IMGS[baseKey] || IMGS.lotusSage);
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      let aRow = 0;
      let aCol = 0;
      if (hasAtk16) {
        let aProg = 0;
        if (p.ultAnimT > 0) { aRow = 3; aProg = 1 - Math.min(1, p.ultAnimT / ultDur); }
        else if (p.castAnimT > 0) { aRow = 3; aProg = 1 - Math.min(1, p.castAnimT / castDurNow); }
        else { aRow = (p._atkRow || 0) % 3; aProg = 1 - Math.min(1, p.attackAnimT / atkDurNow); }
        aCol = Math.min(3, Math.max(0, Math.floor(aProg * 4)));
      }
      const hasCompSpin = typeof compPose.spinTheta === "number";
      const pTurn = hasCompSpin
        ? { scaleX: 1, scaleY: 1, flipX: thinEdgeTurnScaleX(compPose.spinTheta!, compPose.spinDir ?? (p.facing || 1)) < 0 }
        : stepDampedWalkTurn(p, p.facing || 1, pDt);
      if (hasCompSpin) syncWalkTurnFacing(p, pTurn.flipX ? -1 : 1);
      // v8.48.0: Angular-phase lagged spin ghosts & kinetic motion echoes (Calm-Mode safe)
      if (compPose.ghostCount > 0 && !(_S && _S.calmMode)) {
        for (let gi = compPose.ghostCount; gi >= 1; gi--) {
          const spinGhost = hasCompSpin
            ? computeSpinGhostPose(compPose.spinTheta!, compPose.spinDir ?? (p.facing || 1), gi, 0.42, compPose.rot)
            : null;
          ctx.save();
          ctx.translate(
            p.x + compPose.offsetX + (spinGhost ? spinGhost.offsetX : compPose.ghostSpreadX * gi),
            p.y - 6 + compPose.offsetY + compPose.ghostSpreadY * gi
          );
          ctx.rotate(spinGhost ? spinGhost.rot : compPose.rot * (1 - gi * 0.18));
          ctx.scale(spinGhost ? Math.abs(spinGhost.scaleX) : compPose.scaleX * pTurn.scaleX, compPose.scaleY * pTurn.scaleY);
          const gFlip = spinGhost ? (spinGhost.scaleX < 0) : pTurn.flipX;
          const gAlpha = spinGhost ? spinGhost.alphaScale : Math.max(0.10, 0.34 - gi * 0.09);
          if (hasAtk16) drawSpriteCell(pImg, aCol, aRow, 0, 0, 96, 96, gFlip, gAlpha);
          else if (staticCol !== null) drawSpriteCell(pImg, staticCol, row, 0, 0, 88, 88, gFlip, gAlpha);
          else drawSpriteCell(pImg, ((Math.floor(phase) % 4) + 4) % 4, row, 0, 0, 88, 88, gFlip, gAlpha);
          ctx.restore();
        }
      }
      ctx.save();
      ctx.translate(p.x + compPose.offsetX, p.y - 6 + compPose.offsetY);
      ctx.rotate(compPose.rot);
      ctx.scale(compPose.scaleX * pTurn.scaleX, compPose.scaleY * pTurn.scaleY);
      const pFlip = (!hasAtk16 && p.isVoidKing && p.nativeFacing === -1 && pTier < 2) ? !pTurn.flipX : pTurn.flipX;
      if (hasAtk16) {
        drawSpriteCell(pImg, aCol, aRow, 0, 0, 96, 96, pTurn.flipX, p.hitAnimT > 0 ? 0.72 : 1);
      } else if (staticCol !== null) drawSpriteCell(pImg, staticCol, row, 0, 0, 88, 88, pFlip, p.hitAnimT > 0 ? 0.72 : 1);
      else if (row === 1) drawSpriteCell(pImg, ((Math.floor(phase) % 4) + 4) % 4, 1, 0, 0, 88, 88, pFlip, p.hitAnimT > 0 ? 0.72 : 1);
      else drawSmoothSpriteCell(pImg, phase, row, 0, 0, 88, 88, pFlip, p.hitAnimT > 0 ? 0.72 : 1, 4, 0);
      ctx.restore();
      renderCompanionActionFlourish(ctx, p.x + compPose.offsetX, p.y + compPose.offsetY, p.facing || 1, compPose, pTier, Boolean(_S && _S.calmMode));
    }
    // v8.36.0 Touchdown-Gated Painted Companion Signature VFX (CUSTOM_22 + Landing Impact Flash)
    const compVfx = IMGS.companionVfx;
    const smokeImg = IMGS.kaiTier3ImpactVfx;
    const vScale = pTier >= 4 ? 1.24 : (pTier >= 2 ? 1.10 : 0.96);
    if (allyJump && allyJump.landProgress > 0) {
      const lp = allyJump.landProgress;
      const pCol = isTank ? "#f59e0b" : (isMarksman ? "#fb7185" : "#2dd4bf");
      const sCol = isTank ? "#fef08a" : (isMarksman ? "#fde047" : "#a7f3d0");
      renderLandingImpactFlash(ctx, p.x, p.y + 10, (isTank ? 118 : (isMarksman ? 106 : 112)) * vScale, lp, pCol, sCol);
      if (smokeImg && smokeImg.complete && smokeImg.naturalWidth > 0) {
        const smSz = (isTank ? 118 : 96) * vScale * (0.75 + lp * 0.85);
        ctx.save();
        ctx.translate(p.x, p.y + 12);
        ctx.scale(1, 0.56);
        ctx.globalAlpha = (1 - lp) * 0.82;
        ctx.drawImage(smokeImg, smokeImg.naturalWidth / 2, 0, smokeImg.naturalWidth / 2, smokeImg.naturalHeight / 2, -smSz / 2, -smSz / 2, smSz, smSz);
        ctx.restore();
      }
    }
    if (compVfx && compVfx.complete && compVfx.naturalWidth > 0) {
      const qw = compVfx.naturalWidth / 2;
      const qh = compVfx.naturalHeight / 2;
      if (isSupport) {
        if (allyJump && allyJump.touchdownBurstAlpha > 0) {
          const lp = allyJump.landProgress;
          const sz = Math.round(168 * vScale * (0.78 + lp * 0.44));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = allyJump.touchdownBurstAlpha * 0.92;
          ctx.drawImage(compVfx, 0, 0, qw, qh, p.x - sz / 2, p.y - sz / 2 - 4, sz, sz);
          ctx.restore();
        } else if (p.ultAnimT <= 0 && p.castAnimT > 0) {
          const prog = 1 - Math.min(1, p.castAnimT / castDurNow);
          const sz = Math.round(112 * vScale * (0.72 + prog * 0.48));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, (1 - prog * 0.75) * 0.88);
          ctx.drawImage(compVfx, 0, 0, qw, qh, p.x - sz / 2, p.y - sz / 2 - 4, sz, sz);
          ctx.restore();
        }
      } else if (isTank) {
        if (allyJump && allyJump.touchdownBurstAlpha > 0) {
          const lp = allyJump.landProgress;
          const sz = Math.round(164 * vScale * (0.80 + lp * 0.38));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = allyJump.touchdownBurstAlpha * 0.94;
          ctx.drawImage(compVfx, qw, 0, qw, qh, p.x - sz / 2, p.y - sz / 2 - 6, sz, sz);
          ctx.restore();
        } else if (p.ultAnimT <= 0 && (p.castAnimT > 0 || p.shield > 40)) {
          const pulse = 1 + Math.sin((p.animT || 0) * 6) * 0.05;
          const activeCast = p.castAnimT > 0;
          const sz = Math.round((activeCast ? 140 : 108) * vScale * pulse);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = activeCast ? 0.84 : 0.44;
          ctx.drawImage(compVfx, qw, 0, qw, qh, p.x - sz / 2, p.y - sz / 2 - 6, sz, sz);
          ctx.restore();
        }
      } else if (isMarksman) {
        if (allyJump && allyJump.touchdownBurstAlpha > 0) {
          const lp = allyJump.landProgress;
          const sz = Math.round(162 * vScale * (0.78 + lp * 0.42));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = allyJump.touchdownBurstAlpha * 0.94;
          ctx.drawImage(compVfx, qw, qh, qw, qh, p.x + p.facing * 20 - sz / 2, p.y - sz / 2 - 10, sz, sz);
          ctx.restore();
        } else if (p.ultAnimT <= 0 && p.castAnimT > 0) {
          const prog = 1 - Math.min(1, p.castAnimT / castDurNow);
          const sz = Math.round(98 * vScale * (0.75 + prog * 0.42));
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, (1 - prog * 0.7) * 0.88);
          ctx.drawImage(compVfx, 0, qh, qw, qh, p.x + p.facing * 20 - sz / 2, p.y - sz / 2 - 14, sz, sz);
          ctx.restore();
        }
      }
    }
    renderUnitStatuses(p, p.x, p.y - 4, 74);
    drawHpBar(p.x, p.y - 60, 68, 6.5, p.hp / Math.max(1, p.maxHp), p.color || "#2dd4bf");
    drawHpBar(p.x, p.y - 52, 68, 3.5, p.mp / Math.max(1, p.maxMp), "#38bdf8");
    const roleIcon = p.role === "tank" ? "🛡" : (p.role === "marksman" ? "🏹" : (p.stance === "push" ? "⚔" : (p.stance === "hunt" ? "🌿" : "🪷")));
    const dispName = (p.name && (p.name[lang] || p.name.en)) || t("partnerName");
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    const allyLabelTxt = `${roleIcon} Lv.${p.level} ${dispName}`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "rgba(8, 14, 24, 0.92)";
    ctx.strokeText(allyLabelTxt, p.x, p.y - 64);
    ctx.fillStyle = p.color || "#99f6e4";
    ctx.fillText(allyLabelTxt, p.x, p.y - 64);
  }

  return {
    createAllyHero,
    createAllyPartner,
    createAllySquad,
    assignEnemyEngagementSlots,
    updateAllyPartner: (S: any, dt: number, api: any) => updateSingleAllyPartner(S.allyPartner, 0, S, dt, api),
    updateAllyPartners,
    renderAllyPartner
  };
})();
export {};
