/* ============================================================================
 * src/modules/duoAndSpells.ts — Duo Combos, Chain Lightning & Partner Upgrades (v8.59.0)
 * Extracted from src/legacy/engine.ts (Phase 3):
 * - showDuoComicStrip
 * - castChainLightningSpell
 * - triggerPartnerDuoCombo
 * - upgradeAllyPartners
 * ============================================================================ */

import { isPreBattleActive } from "./preBattle";
import { computeChainLightningHops } from "./chainLightning";
import { isUnitAlive, withinRange, pushCapped } from "./combatPrimitives";

export interface DuoAndSpellsDeps {
  getState: () => any;
  getLang: () => string;
  getAssets: () => Record<string, string>;
  getParallelKings: () => Record<string, any>;
  getTerrain: () => any;
  getAudio: () => any;
  damageTarget: (target: { type: any; ref: any; dist: number }, dmg: number, isHeroSource?: boolean, kind?: string) => void;
  applyStatus: (unit: any, status: any, duration: number, dps?: number, fromHero?: boolean, stacks?: number) => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  addComicCallout: (x: number, y: number, text: string, color: string, bg: string, dur?: number) => void;
  addShockwave: (x: number, y: number, maxR: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  showAnnouncer: (msg: string) => void;
  updateShopUI: () => void;
  syncHud: () => void;
}

export function createDuoAndSpells(deps: DuoAndSpellsDeps) {
  let duoStripTimer: number | null = null;
  let duoHideTimer: number | null = null;

  function showDuoComicStrip(comboKey: string) {
    if (typeof document === "undefined") return;
    const S = deps.getState();
    const lang = deps.getLang();
    const ASSETS = deps.getAssets();
    const PARALLEL_KINGS = deps.getParallelKings();
    const strip = document.getElementById("duo-comic-strip");
    const imgEl = document.getElementById("duo-comic-img") as HTMLImageElement | null;
    const tagEl = document.getElementById("duo-comic-tag");
    const titleEl = document.getElementById("duo-comic-title");
    const subEl = document.getElementById("duo-comic-sub");
    if (!strip || !imgEl) return;
    const combos = (window.KaiMLBB && window.KaiMLBB.DATA && window.KaiMLBB.DATA.DUO_COMBOS) || {};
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
    const S = deps.getState();
    const TERRAIN = deps.getTerrain();
    const AUDIO = deps.getAudio();
    if (!S || !S.running || S.paused || S.ended || isPreBattleActive(S) || !isUnitAlive(S.kai)) return;
    if ((S.kai.stunTimer || 0) > 0 || (S.kai.statuses && (S.kai.statuses.freeze || S.kai.statuses.silence))) return;
    const stAny: any = S;
    if ((stAny.chainLightningCd || 0) > 0) return;
    if (S.kai.mp < 45) {
      deps.addPopup(S.kai.x, S.kai.y - 54, "LOW MP (45)", "#38bdf8");
      return;
    }
    const eHeroes = (S.enemyHeroes || [S.rival]).filter((rv: any) => isUnitAlive(rv));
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
      deps.addPopup(S.kai.x, S.kai.y - 54, "NO TARGET IN RANGE", "#fde047");
      return;
    }
    S.kai.mp = Math.max(0, S.kai.mp - 45);
    stAny.chainLightningCd = 10.0;
    if (!Array.isArray(stAny.chainLightningArcs)) stAny.chainLightningArcs = [];
    for (const h of hops) {
      const tType = heroSet.has(h.target) ? "rival" : neutralSet.has(h.target) ? "neutral" : "enemy";
      deps.damageTarget({ type: tType as any, ref: h.target, dist: 0 }, h.damage, true, "skill");
      deps.applyStatus(h.target, "chill", 1.2, 0, true, 1);
      deps.addPopup(h.target.x, h.target.y - 46, `⚡-${h.damage}${h.waterBoosted ? "💧" : ""}`, h.waterBoosted ? "#38bdf8" : "#fde047");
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
    deps.addComicCallout(S.kai.x, S.kai.y - 84, `CHAIN LIGHTNING ×${hops.length}!`, "#fde047", "#0c4a6e", 0.95);
    if (AUDIO && typeof AUDIO.sfx === "function") AUDIO.sfx("combo3_thunder");
  }

  function triggerPartnerDuoCombo(forceDebug = false) {
    const S = deps.getState();
    const lang = deps.getLang();
    const AUDIO = deps.getAudio();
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
        deps.addPopup(k.x, k.y - 54, lang === "zh" ? "靠近夥伴發動合擊！" : "Move closer to Partner!", "#fde047");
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
    const enemies = [...(S.enemyHeroes || [S.rival]), ...S.enemies, ...(S.neutrals || [])].filter((e: any) => isUnitAlive(e));
    const dealDuoDamage = (e: any, dmg: number) => {
      const tType = heroSet.has(e) ? "rival" : (neutralSet.has(e) ? "neutral" : "enemy");
      deps.damageTarget({ type: tType, ref: e, dist: 0 }, dmg, true, "skill");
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
      deps.addShockwave(midX, midY, 310, vm.col);
      deps.addShockwave(midX, midY, 195, "#a855f7");
      S.voidBursts.push({ x: midX, y: midY, row: 3, rot: 0, size: 320, life: 0.48, maxLife: 0.48 });
      deps.spawnParticles(midX, midY, vm.col, 24);
      deps.addPopup(midX, midY - 68, lang === "zh" ? vm.zh : vm.en, vm.col);
      enemies.forEach((e: any) => {
        if (withinRange(e.x, e.y, midX, midY, 330)) {
          e.hitAnimT = 0.28;
          if (typeof e.slowTimer === "number") e.slowTimer = Math.max(e.slowTimer, 1.8);
          dealDuoDamage(e, 255);
          deps.applyStatus(e, vm.status, 4.0, k.atk * 0.36, true);
          deps.addPopup(e.x, e.y - 42, `-255 ${vm.status.toUpperCase()}!`, vm.col);
        }
      });
    } else if (comboKey === "ironwood") {
      k.shield = Math.min(k.maxHp * 0.65, (k.shield || 0) + 320);
      partner.shield = Math.min(partner.maxHp * 0.65, (partner.shield || 0) + 320);
      deps.addShockwave(midX, midY, 290, "#f59e0b");
      deps.addPopup(midX, midY - 68, lang === "zh" ? "⚡ 蒼竹神盾震擊!" : "⚡ AEGIS FORTRESS SLAM!", "#fbbf24");
      enemies.forEach((e: any) => {
        if (withinRange(e.x, e.y, midX, midY, 310)) {
          if ((e.freezeImmuneTimer || 0) <= 0) e.stunTimer = Math.max(e.stunTimer || 0, 1.25);
          e.slowTimer = Math.max(e.slowTimer || 0, 1.6);
          e.hitAnimT = 0.3;
          dealDuoDamage(e, 260);
          deps.addPopup(e.x, e.y - 42, "-260 STUN!", "#fbbf24");
        }
      });
    } else if (comboKey === "sunpetal") {
      k.hasteTimer = Math.max(k.hasteTimer || 0, 4.0);
      deps.addShockwave(midX, midY, 240, "#fb7185");
      deps.addPopup(midX, midY - 68, lang === "zh" ? "⚡ 金晨花雨連射!" : "⚡ GOLDEN DAWN VOLLEY!", "#fda4af");
      const sorted = enemies.slice().sort((a: any, b: any) => Math.hypot(a.x - midX, a.y - midY) - Math.hypot(b.x - midX, b.y - midY));
      const baseAng = sorted[0] ? Math.atan2(sorted[0].y - midY, sorted[0].x - midX) : (k.facing < 0 ? Math.PI : 0);
      for (let i = 0; i < 9; i++) {
        const ang = baseAng + (i - 4) * 0.14;
        pushCapped(S.projectiles, {
          team: "ally", x: midX, y: midY,
          vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
          r: 14, dmg: 115, life: 0.95, color: "#fb7185",
          hitIds: new Set(), fromKai: true,
        }, 250);
      }
    } else {
      const healK = Math.round(k.maxHp * 0.35);
      const healP = Math.round(partner.maxHp * 0.35);
      k.hp = Math.min(k.maxHp, k.hp + healK);
      partner.hp = Math.min(partner.maxHp, partner.hp + healP);
      k.statuses = {}; k.slowTimer = 0;
      partner.statuses = {}; partner.slowTimer = 0;
      deps.addShockwave(midX, midY, 320, "#34d399");
      deps.addPopup(k.x, k.y - 54, `+${healK} CLEANSE!`, "#34d399");
      deps.addPopup(partner.x, partner.y - 54, `+${healP} CLEANSE!`, "#2dd4bf");
      enemies.forEach((e: any) => {
        if (withinRange(e.x, e.y, midX, midY, 330)) {
          e.hitAnimT = 0.25;
          dealDuoDamage(e, 220);
          deps.addPopup(e.x, e.y - 42, "-220 PURIFY!", "#6ee7b7");
        }
      });
    }
    deps.syncHud();
    return true;
  }

  function upgradeAllyPartners() {
    const S = deps.getState();
    const lang = deps.getLang();
    const AUDIO = deps.getAudio();
    if (!S || !S.running || S.ended) return false;
    const list = (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).filter(Boolean);
    if (!list.length) return false;
    const tier = S.partnerUpgradeTier || 0;
    if (tier >= 5) {
      deps.addPopup(S.kai.x, S.kai.y - 54, lang === "zh" ? "夥伴裝備已滿級！" : "Partner Gear MAX!", "#fde047");
      return false;
    }
    const cost = 140 + tier * 40;
    if (S.kai.shards < cost) {
      deps.addPopup(S.kai.x, S.kai.y - 54, lang === "zh" ? `需要 ${cost}✨` : `Need ${cost}✨`, "#f87171");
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
      deps.addShockwave(ap.x, ap.y, 110, "#fde047");
      deps.spawnParticles(ap.x, ap.y, "#6ee7b7", 14);
      deps.addPopup(ap.x, ap.y - 68, lang === "zh" ? `夥伴聖物 T${S.partnerUpgradeTier} ↑` : `Partner Relic T${S.partnerUpgradeTier} ↑`, "#fde047");
    });
    if (AUDIO && typeof AUDIO.sfx === "function") AUDIO.sfx("buy");
    deps.showAnnouncer(lang === "zh" ? `夥伴已購買聖物升級 (T${S.partnerUpgradeTier})！` : `ALLY COMPANIONS UPGRADED TO TIER ${S.partnerUpgradeTier}!`);
    deps.updateShopUI();
    deps.syncHud();
    return true;
  }

  function clearDuoStripTimers() {
    if (duoStripTimer) { window.clearTimeout(duoStripTimer); duoStripTimer = null; }
    if (duoHideTimer) { window.clearTimeout(duoHideTimer); duoHideTimer = null; }
    const strip = typeof document !== "undefined" ? document.getElementById("duo-comic-strip") : null;
    if (strip) {
      strip.classList.remove("show");
      strip.hidden = true;
    }
  }

  return {
    showDuoComicStrip,
    clearDuoStripTimers,
    castChainLightningSpell,
    triggerPartnerDuoCombo,
    upgradeAllyPartners,
  };
}
