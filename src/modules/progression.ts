/**
 * RPG Progression, XP Scaling, Rival Counter-Relics & Overdrive Module (v8.61.0)
 * Extracted from src/legacy/engine.ts for cleaner lifecycle separation.
 */
import { computeComebackXpMult, getAverageRivalLevel } from "./combatBalance";
import { isPreBattleActive } from "./preBattle";

export interface ProgressionDeps {
  getState: () => any;
  getWorld: () => any;
  getLang: () => string;
  getDiff: () => any;
  getAiHpMult: () => number;
  getMapAiAdv: () => any;
  PARALLEL_KINGS: Record<string, any>;
  RIVAL_COUNTER_RELICS: any[];
  AUDIO: Record<string, any>;
  t: (key: string) => string;
  addPopup: (x: number, y: number, text: string, color?: string) => void;
  addShockwave: (x: number, y: number, maxR: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  spawnButterfly: (x: number, y: number) => void;
  showAnnouncer: (text: string) => void;
  showAphorismToast: (aphKey: string) => void;
}

export function createProgressionSystem(deps: ProgressionDeps) {
  const {
    PARALLEL_KINGS,
    RIVAL_COUNTER_RELICS,
    AUDIO,
    t,
    addPopup,
    addShockwave,
    spawnParticles,
    spawnButterfly,
    showAnnouncer,
    showAphorismToast,
  } = deps;
  const getAiHpMult = () => deps.getAiHpMult();
  const getDiff = () => deps.getDiff();
  const getMapAiAdv = () => deps.getMapAiAdv();

  function gainKaiXp(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const S = deps.getState(); const k = S.kai;
    if (k.level >= 15) return;
    const comebackMult = computeComebackXpMult(k.level || 1, getAverageRivalLevel(S));
    k.xp += Math.round(amount * comebackMult);
    let _kLvlGuard = 0; while (k.xp >= k.nextXp && k.level < 15 && ++_kLvlGuard <= 16) {
      k.xp -= k.nextXp;
      k.level++;
      k.nextXp = Math.round(k.nextXp * 1.28);
      k.maxHp += 125;
      k.hp = Math.min(k.maxHp, k.hp + 100);
      k.maxMp += 32;
      k.mp = Math.min(k.maxMp, k.mp + 15);
      k.mpRegen += 0.25;
      k.atk += 9;
      k.speed += 2.5;
      addPopup(k.x, k.y - 58, `Lv.${k.level} ↑`, "#fde047");
      const langNow = deps.getLang();
      if (k.level === 2) addPopup(k.x, k.y - 84, langNow === "zh" ? "✨ 二技能已解鎖！" : "✨ S2 UNLOCKED!", "#34d399");
      else if (k.level === 3) addPopup(k.x, k.y - 84, langNow === "zh" ? "✨ 戰場技能已解鎖！" : "✨ BATTLE SPELL UNLOCKED!", "#38bdf8");
      else if (k.level === 4) addPopup(k.x, k.y - 84, langNow === "zh" ? "🌟 專屬大招已解鎖！" : "🌟 SIGNATURE ULT UNLOCKED!", "#fbbf24");
      addShockwave(k.x, k.y, 110, "#fde047");
      spawnParticles(k.x, k.y, "#fde047", 16);
      AUDIO.sfx("buy");
    }
  }

  function rivalBuyCounterRelic(targetRv?: any) {
    const S = deps.getState();
    const lang = deps.getLang();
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
    const preHp = rv.hp;
    pick.apply(rv);
    const hpDelta = rv.maxHp - preMax;
    if (hpDelta > 0) {
      const scaledGain = Math.round(hpDelta * getAiHpMult());
      rv.baseMaxHp = (rv.baseMaxHp || preMax) + hpDelta;
      rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * getAiHpMult()));
      rv.hp = Math.max(1, Math.min(rv.maxHp, preHp + scaledGain));
    }
    const rName = pick.name[lang] || pick.name.en;
    addPopup(rv.x, rv.y - 72, `${t("rivalForged")} ${rName}!`, "#d8b4fe");
    addShockwave(rv.x, rv.y, 110, "#c084fc");
    showAnnouncer(`${t("rivalForged")} ${rName}!`);
  }

  function gainRivalXp(amount: number, targetRival?: any) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const S = deps.getState(); const lang = deps.getLang(); const WORLD = deps.getWorld(); const rv = targetRival || S.rival;
    if (!rv || rv.level >= 15) return;
    const diff = getDiff();
    const kaiLv = (S && S.kai && Number.isFinite(S.kai.level)) ? S.kai.level : 1;
    const rivalComebackMult = computeComebackXpMult(rv.level || 1, kaiLv);
    rv.xp += amount * (diff.xpMult || 1.0) * getMapAiAdv().xpMult * rivalComebackMult;
    let _rLvlGuard = 0; while (rv.xp >= rv.nextXp && rv.level < 15 && ++_rLvlGuard <= 16) {
      rv.xp -= rv.nextXp;
      rv.level++;
      rv.nextXp = Math.round(rv.nextXp * 1.28);
      const baseGain = Math.round(125 * diff.multHp);
      rv.baseMaxHp = (rv.baseMaxHp || rv.maxHp) + baseGain;
      rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * getAiHpMult()));
      rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(105 * diff.multHp * getAiHpMult()));
      rv.maxMp += 32;
      rv.mp = Math.min(rv.maxMp, rv.mp + 18);
      rv.mpRegen += 0.35;
      rv.atk += Math.round(8 * diff.multAtk);
      rv.speed += 2.2;
      rv.shards += 55;
      if (rv.respawnTimer <= 0) {
        const rvName = ((rv as any).name && ((rv as any).name[lang] || (rv as any).name.en))
          || ((rv.isParallel && PARALLEL_KINGS[rv.variantKey])
            ? (PARALLEL_KINGS[rv.variantKey].short[lang] || PARALLEL_KINGS[rv.variantKey].short.en)
            : "Bug King");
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
    const S = deps.getState(); if (!S) return [];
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
    const S = deps.getState(); const k = S.kai;
    if (k.overdriveTimer > 0) return;
    k.resonance = Math.min(100, k.resonance + amount);
  }

  function triggerOverdrive() {
    const S = deps.getState();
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

  return {
    gainKaiXp,
    rivalBuyCounterRelic,
    gainRivalXp,
    awardNearbyRivalsXp,
    addResonance,
    triggerOverdrive,
  };
}
