import { applyShieldedDamage } from "./combatPrimitives";
import { triggerHitStop } from "./simTick";
import { isPointInPropBush } from "./mapProps";
import { getPreBattleSecondsLeft, isPreBattleActive } from "./preBattle";
import { computeKillBounty, computeRespawnSeconds, computeTowerDeficitAura, getAverageRivalLevel, computeBasicAtkCd, getSkillUnlockLevel, isSkillUnlocked } from "./combatBalance";
import type { DifficultyDef, GameState, LangCode, MinionUnit, RivalHero, TowerUnit, WorldDef } from "./engineTypes";
import type { EnemyTargetHit } from "./atelierShop";
import { getBossDamageMultiplier, onNeutralBossDefeated } from "./neutralBoss";
import { KAI_ULT_ANIM_DUR, getHeroTier, getTierPalette, startChoreography } from "./heroChoreography";
import { getCompanionActionTimings, heroKeyToCompanionRole } from "./companionChoreography";
import { getHeroBasicEngageRange, isMouseTargetAlive, resetMouseControlState } from "./mouseControls";
import { castCustomS1Skill, castCustomS2Skill, getS1LoadoutMeta, getS2LoadoutMeta } from "./loadoutSkills";

export interface CombatActionsDeps {
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getLang: () => LangCode;
  getSelectedSpellId: () => string;
  getSelectedStatusSkillId: () => string;
  getSelectedS1SkillId?: () => string;
  getSelectedS2SkillId?: () => string;
  getDiff: () => DifficultyDef;
  t: (key: string) => string;
  AUDIO: Record<string, any>;
  PARALLEL_KINGS: Record<string, any>;
  BATTLE_SPELLS: any[];
  STATUS_SKILLS: any[];
  MANA_COST: Record<string, number>;
  TERRAIN: Record<string, any> | null;
  COMBAT: Record<string, any> | null;
  getTargetLock: () => string;
  getSelectedMatchMode: () => string;
  getCalmMode: () => boolean;
  PARALLEL_ROTATION: string[];
  addComicCallout: (x: number, y: number, text: string, color?: string, stroke?: string, size?: number) => void;
  triggerComicEdge: (color?: string, dur?: number) => void;
  triggerMultiKillFx: (count: number, fxX: number, fxY: number, bonusXp?: number) => void;
  spawnButterfly: (x: number, y: number) => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  addShockwave: (x: number, y: number, r: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  showAnnouncer: (text: string) => void;
  showAphorismToast: (key: string) => void;
  showUltComicBanner: (who: string, title?: string, quote?: string) => void;
  addResonance: (amount: number) => void;
  gainKaiXp: (amount: number) => void;
  gainRivalXp: (amount: number, targetRival?: any) => void;
  awardNearbyRivalsXp: (killX: number, killY: number, baseXp: number, killerRef?: any, assistXp?: number) => any[];
  applyStatus: (unit: any, type: string, duration: number, dps?: number, fromKai?: boolean, addStacks?: number) => void;
  cleanseStatuses: (unit: any) => void;
  registerClashHit: (isHeavy?: boolean) => void;
  updateShopUI: () => void;
  finishMatch: (victory: boolean) => void;
  isKaiAtBaseShop: () => boolean;
}

export function createCombatActions(deps: CombatActionsDeps) {
  const {
    t,
    AUDIO,
    PARALLEL_KINGS,
    BATTLE_SPELLS,
    MANA_COST,
    TERRAIN,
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
    awardNearbyRivalsXp,
    applyStatus,
    cleanseStatuses,
    registerClashHit,
    updateShopUI,
    finishMatch,
  } = deps;

  function getEnemyTargetsInRange(x: number, y: number, range: number): EnemyTargetHit[] {
    const st = deps.getState()!;
    const list: any[] = [];
    const rSq = range * range;
    const eHeroes = (st.enemyHeroes && st.enemyHeroes.length) ? st.enemyHeroes : [st.rival, st.rival2, st.rival3];
    for (let i = 0; i < eHeroes.length; i++) {
      const rv = eHeroes[i];
      if (rv && rv.respawnTimer <= 0 && (rv.hp || 0) > 0) {
        const dx = rv.x - x, dy = rv.y - y, dSq = dx * dx + dy * dy;
        if (dSq <= rSq) list.push({ type: "rival", ref: rv, dist: Math.sqrt(dSq) });
      }
    }
    const enemies = st.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e: MinionUnit = enemies[i];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - x, dy = e.y - y, dSq = dx * dx + dy * dy;
      if (dSq <= rSq) list.push({ type: "enemy", ref: e, dist: Math.sqrt(dSq) });
    }
    const towers = st.towers;
    for (let i = 0; i < towers.length; i++) {
      const tw: TowerUnit = towers[i];
      if (tw.team === "enemy" && tw.hp > 0) {
        const dx = tw.x - x, dy = tw.y - y, dSq = dx * dx + dy * dy;
        if (dSq <= rSq) list.push({ type: "tower", ref: tw, dist: Math.sqrt(dSq) });
      }
    }
    const neutrals = st.neutrals;
    for (let i = 0; i < neutrals.length; i++) {
      const n = neutrals[i];
      if (n.respawnTimer <= 0 && n.hp > 0) {
        const dx = n.x - x, dy = n.y - y, dSq = dx * dx + dy * dy;
        if (dSq <= rSq) list.push({ type: "neutral", ref: n, dist: Math.sqrt(dSq) });
      }
    }
    const secrets = st.secrets;
    for (let i = 0; i < secrets.length; i++) {
      const sc = secrets[i];
      if (!sc.claimed && sc.hp > 0) {
        const dx = sc.x - x, dy = sc.y - y, dSq = dx * dx + dy * dy;
        if (dSq <= rSq) list.push({ type: "secret", ref: sc, dist: Math.sqrt(dSq) });
      }
    }
    const nb = (st as any).neutralBoss;
    if (nb && nb.hp > 0) {
      const dx = nb.x - x, dy = nb.y - y, dSq = dx * dx + dy * dy;
      if (dSq <= rSq) list.push({ type: "neutral_boss", ref: nb, dist: Math.sqrt(dSq) });
      for (let i = 0; i < nb.lackies.length; i++) {
        const lk = nb.lackies[i];
        if (lk.hp > 0) {
          const ldx = lk.x - x, ldy = lk.y - y, ldSq = ldx * ldx + ldy * ldy;
          if (ldSq <= rSq) list.push({ type: "boss_lackey", ref: lk, dist: Math.sqrt(ldSq) });
        }
      }
    }
    if (st.rift.hp > 0) {
      const dx = st.rift.x - x, dy = st.rift.y - y, dSq = dx * dx + dy * dy;
      if (dSq <= rSq) list.push({ type: "rift", ref: st.rift, dist: Math.sqrt(dSq) });
    }
    return list;
  }

  function findKaiTarget(range = 420) {
    const k = deps.getState()!.kai;
    const candidates = getEnemyTargetsInRange(k.x, k.y, range);
    if (!candidates.length) return null;
    candidates.sort((a, b) => {
      let sa = a.dist, sb = b.dist;
      if (deps.getTargetLock() === "boss") {
        if (a.type === "rival" || a.type === "neutral_boss" || (a.ref && a.ref.isColossus)) sa -= 550;
        if (b.type === "rival" || b.type === "neutral_boss" || (b.ref && b.ref.isColossus)) sb -= 550;
      } else if (deps.getTargetLock() === "swarm") {
        if ((a.type === "enemy" && !a.ref.isColossus) || a.type === "boss_lackey") sa -= 450;
        if ((b.type === "enemy" && !b.ref.isColossus) || b.type === "boss_lackey") sb -= 450;
      } else {
        if (a.type === "rival") sa -= 95;
        else if (a.type === "neutral_boss") sa -= 55;
        else if (a.type === "boss_lackey") sa -= 35;
        else if (a.type === "tower" || a.type === "rift") sa -= 15;
        if (b.type === "rival") sb -= 95;
        else if (b.type === "neutral_boss") sb -= 55;
        else if (b.type === "boss_lackey") sb -= 35;
        else if (b.type === "tower" || b.type === "rift") sb -= 15;
      }
      if (TERRAIN && typeof TERRAIN.isBlockedByWall === "function") {
        if (TERRAIN.isBlockedByWall(k.x, k.y, a.ref.x, a.ref.y)) sa += 10000;
        if (TERRAIN.isBlockedByWall(k.x, k.y, b.ref.x, b.ref.y)) sb += 10000;
      }
      return sa - sb;
    });
    return candidates[0];
  }

  function isPointInBush(x: number, y: number): boolean {
    if (isPointInPropBush(x, y, (deps.getWorld() as any).id || "royal_causeway")) return true;
    return (deps.getWorld().BUSHES || []).some((b) => Math.hypot(x - b.x, y - b.y) <= b.r);
  }
  function isKaiHiddenFromRival() {
    const k = deps.getState()!.kai;
    if (!k.inBush || k.stealthRevealT > 0) return false;
    const eHeroes = (deps.getState()!.enemyHeroes && deps.getState()!.enemyHeroes.length) ? deps.getState()!.enemyHeroes : [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3];
    for (let i = 0; i < eHeroes.length; i++) {
      const rv = eHeroes[i];
      if (rv && rv.respawnTimer <= 0 && Math.hypot(k.x - rv.x, k.y - rv.y) <= 118) return false;
    }
    return true;
  }

  function hasAllyMinionNear(x: number, y: number, dist = 315): boolean {
    return deps.getState()!.allies.some((a) => Math.hypot(a.x - x, a.y - y) <= dist);
  }

  function hasEnemyMinionNear(x: number, y: number, dist = 315): boolean {
    return deps.getState()!.enemies.some((e) => Math.hypot(e.x - x, e.y - y) <= dist);
  }

  const XP_SOAK_RADIUS = 560;
  function isKaiNear(x: number, y: number): boolean {
    const k = deps.getState()!.kai;
    return Boolean(k && k.respawnTimer <= 0 && Math.hypot(k.x - x, k.y - y) <= XP_SOAK_RADIUS);
  }

  function damageTarget(tObj: EnemyTargetHit, rawAmount: number, fromKai = true, sourceType = "skill", fromEnemyTeam = false, attackerRef?: any) {
    const _ah = window.KaiMLBB.ANTI_HANG;
    if (_ah && !_ah.eventQueue.canEnterDamage()) return;
    if (_ah) _ah.eventQueue.enterDamage();
    try {
    if (!tObj || !tObj.ref) return;
    const k = deps.getState()!.kai;
    const ref = tObj.ref;
    if (ref.hp <= 0) return;
    if (tObj.type === "rival" && (ref.respawnTimer || 0) > 0) return;
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) return;
    // v8.38.1 (H1): Compute shared damage multipliers, combat timers & stealth reveal BEFORE neutral_boss/boss_lackey branches
    let mult = fromKai ? ((k.blessingTimer > 0 ? 1.35 : 1.0) * (k.overdriveTimer > 0 ? 1.25 : 1.0)) : 1.0;
    if (fromKai && k.statuses && k.statuses.blind) mult *= 0.65;
    if (ref.statuses && ref.statuses.shred) mult *= 1.18;
    if (tObj.type === "rival" && typeof ref.sanctuaryDamageTakenMult === "number") mult *= ref.sanctuaryDamageTakenMult;
    if (ref.statuses && ref.statuses.freeze) {
      mult *= 1.35;
      delete ref.statuses.freeze;
      ref.freezeImmuneTimer = 4.5;
      deps.getState()!.elemBursts.push({ x: ref.x, y: ref.y, row: 0, colOverride: 3, rot: 0, size: 140, life: 0.42, maxLife: 0.42 });
      addComicCallout(ref.x, ref.y - 66, t("comicShatter"), "#7dd3fc", "#0c4a6e", 1.15);
      AUDIO.sfx("shatter");
    }
    if (fromKai) {
      k.combatTimer = 3.5;
      k.stealthRevealT = Math.max(k.stealthRevealT || 0, 1.25);
    }
    const assignBossAggro = (bossObj: any) => {
      const aggroCandidate = fromKai
        ? k
        : (attackerRef && attackerRef.hp > 0 && (attackerRef.respawnTimer || 0) <= 0 ? attackerRef : null);
      if (!bossObj || !aggroCandidate) return;
      const distPit = Math.hypot(aggroCandidate.x - bossObj.pitX, aggroCandidate.y - bossObj.pitY);
      const wallBlocked = Boolean(
        TERRAIN &&
        typeof TERRAIN.isBlockedByWall === "function" &&
        (TERRAIN.isBlockedByWall(bossObj.pitX, bossObj.pitY, aggroCandidate.x, aggroCandidate.y) ||
          TERRAIN.isBlockedByWall(bossObj.x, bossObj.y, aggroCandidate.x, aggroCandidate.y))
      );
      if (distPit <= bossObj.leashR && !wallBlocked) bossObj.aggroTarget = aggroCandidate;
    };
    if ((tObj.type as string) === "neutral_boss") {
      const nbRef = ref;
      const bMult = getBossDamageMultiplier(nbRef);
      const finalDmg = Math.max(1, Math.round(rawAmount * Math.min(mult, 1.85) * bMult));
      nbRef.hp -= finalDmg;
      nbRef.flashTimer = 0.14;
      assignBossAggro(nbRef);
      addPopup(nbRef.x + (Math.random() - 0.5) * 28, nbRef.y - 46, `-${finalDmg}`, "#d8b4fe");
      if (nbRef.hp <= 0) {
        if (!fromEnemyTeam) {
          k.shards += 180;
          if (isKaiNear(nbRef.x, nbRef.y)) { gainKaiXp(180); addPopup(nbRef.x, nbRef.y - 68, "+180 XP", "#a7f3d0"); }
          addResonance(40);
          updateShopUI();
        } else {
          if (attackerRef && attackerRef.respawnTimer <= 0 && attackerRef.hp > 0) attackerRef.shards = (attackerRef.shards || 0) + 180;
          awardNearbyRivalsXp(nbRef.x, nbRef.y, 180, attackerRef);
        }
        onNeutralBossDefeated(nbRef, { AUDIO, addShockwave, spawnParticles, showAnnouncer, lang: deps.getLang() });
      }
      return;
    }
    if ((tObj.type as string) === "boss_lackey") {
      const finalDmg = Math.max(1, Math.round(rawAmount * Math.min(mult, 1.85)));
      ref.hp -= finalDmg;
      ref.flashTimer = 0.14;
      const nbParent = (deps.getState() as any).neutralBoss;
      assignBossAggro(nbParent);
      addPopup(ref.x, ref.y - 26, `-${finalDmg}`, "#e9d5ff");
      if (ref.hp <= 0) {
        ref.hp = 0;
        if (!fromEnemyTeam) {
          k.shards += 45;
          if (isKaiNear(ref.x, ref.y)) gainKaiXp(45);
          updateShopUI();
        } else {
          if (attackerRef && attackerRef.respawnTimer <= 0 && attackerRef.hp > 0) attackerRef.shards = (attackerRef.shards || 0) + 45;
          awardNearbyRivalsXp(ref.x, ref.y, 45, attackerRef);
        }
        spawnParticles(ref.x, ref.y, "#c084fc", 12);
      }
      return;
    }
    if (fromKai) {
      if ((sourceType === "melee" || sourceType === "s1" || sourceType === "s2") && (k.ambushReady || 0) > 0 && (tObj.type === "rival" || tObj.type === "enemy")) {
        k.ambushReady = 0;
        mult *= 1.20;
        spawnParticles(ref.x, ref.y, "#fde047", 12);
        addPopup(ref.x, ref.y - 46, t("popAmbush"), "#6ee7b7");
      }
    }
    if (tObj.type === "rival" && fromKai) {
      ref.combatTimer = 3.5;
      k.stealthRevealT = 1.25;
      if (sourceType === "melee" && ref.meleeResist > 0) mult *= (1 - ref.meleeResist);
      if ((sourceType === "skill" || sourceType === "s1" || sourceType === "s2" || sourceType === "ult") && ref.skillResist > 0) mult *= (1 - ref.skillResist);
      // Option C Phase 3: Hero-Aggro Tower Defense Switch!
      deps.getState()!.towers.forEach((tw: TowerUnit) => {
        if (tw.team === "enemy" && tw.hp > 0 && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) {
          if (tw.heroAggroTarget !== k) {
            addPopup(tw.x, tw.y - 168, deps.getLang() === "zh" ? "⚠️ 防禦塔鎖定！" : "⚠️ Tower Aggro!", "#f43f5e");
            AUDIO.sfx("tower_aggro");
          }
          tw.heroAggroTarget = k;
          tw.heroAggroTimer = 2.6;
        }
      });
      if (ref.recallTimer > 0) {
        ref.recallTimer = 0;
        addPopup(ref.x, ref.y - 76, t("rivalInterrupted"), "#fbbf24");
      }
    }
    // Strict Tower-Before-Base Lock: ALL enemy towers must fall before Rift; ALL ally towers before Heart!
    if (tObj.type === "tower" || tObj.type === "rift" || tObj.type === "heart") {
      let locked = false;
      if (tObj.type === "tower" && ref.requires) {
        locked = deps.getState()!.towers.some((t: TowerUnit) => t.id === ref.requires && t.hp > 0);
      } else if (tObj.type === "rift") {
        locked = deps.getState()!.towers.some((t: TowerUnit) => t.team === "enemy" && t.hp > 0);
      } else if (tObj.type === "heart") {
        locked = deps.getState()!.towers.some((t: TowerUnit) => t.team === "ally" && t.hp > 0);
      }
      if (locked) {
        if (tObj.type === "rift" && fromKai) {
          if (!ref._lockPopT || deps.getState()!.time - ref._lockPopT > 0.7) {
            ref._lockPopT = deps.getState()!.time;
            addPopup(ref.x, ref.y - 102, t("allEnemyTowersRequired"), "#38bdf8");
          }
          if (k.respawnTimer <= 0 && Math.hypot(k.x - ref.x, k.y - ref.y) <= 460 && (ref.cd || 0) <= 0.15) {
            ref.cd = 0.65;
            const bAng = Math.atan2(k.y - (ref.y - 68), k.x - ref.x);
            if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
            deps.getState()!.projectiles.push({
              x: ref.x, y: ref.y - 68, vx: Math.cos(bAng) * 540, vy: Math.sin(bAng) * 540,
              r: 14, dmg: 460, pierce: false, hitIds: new Set(), life: 0.95,
              color: "#f43f5e", team: "enemy", fromKai: false,
              isBaseShot: true, originX: ref.x, originY: ref.y, baseKnockback: 120
            });
            ref.beamTimer = 0.22; ref.beamX = k.x; ref.beamY = k.y;
            if (!ref._warnT || deps.getState()!.time - ref._warnT > 1.8) {
              ref._warnT = deps.getState()!.time;
              addPopup(ref.x, ref.y - 135, t("baseDefenseWarn"), "#fb7185");
              AUDIO.sfx("tower_aggro");
            }
          }
        } else if (fromKai && (!ref._lockPopT || deps.getState()!.time - ref._lockPopT > 0.7)) {
          ref._lockPopT = deps.getState()!.time;
          addPopup(ref.x, ref.y - 92, t("laneOuterRequired"), "#38bdf8");
        }
        return;
      }
      // Option C Phase 1: Skill-to-Structure Damage Dampening (melee/minions stay 100%, skills 20-30%)
      if (sourceType === "s1") mult *= 0.30;
      else if (sourceType === "s2") mult *= 0.25;
      else if (sourceType === "ult") mult *= 0.20;
      else if (sourceType === "skill") mult *= 0.30;
      else if (sourceType === "item") mult *= 0.25;
    }
    mult = Math.min(mult, 1.85);
    let backdoorShield = false;
    if (tObj.type === "tower" || tObj.type === "rift" || tObj.type === "heart") {
      const isAllyStructure = tObj.type === "heart" || (tObj.type === "tower" && ref.team === "ally");
      const hasCover = isAllyStructure
        ? hasEnemyMinionNear(ref.x, ref.y, 315)
        : hasAllyMinionNear(ref.x, ref.y, 315);
      if (!hasCover) {
        mult *= 0.35;
        backdoorShield = true;
      }
    }
    if (tObj.type === "rival") {
      const stAura = deps.getState();
      if (stAura && Array.isArray(stAura.towers)) {
        const allyAlive = stAura.towers.filter((tw: any) => tw && tw.team === "ally" && tw.hp > 0).length;
        const enemyAlive = stAura.towers.filter((tw: any) => tw && tw.team === "enemy" && tw.hp > 0).length;
        const aura = computeTowerDeficitAura(allyAlive, enemyAlive);
        if (aura.enemyDamageReduction > 0) mult *= (1 - aura.enemyDamageReduction);
      }
    }
    const dmg = Math.max(1, Math.round(rawAmount * mult));

    // v8.38.1 (H4): Absorb damage via shield before subtracting from HP
    let hpDmg = dmg;
    if (typeof ref.shield === "number" && ref.shield > 0) {
      const absorbed = Math.min(ref.shield, hpDmg);
      ref.shield -= absorbed;
      hpDmg -= absorbed;
    }
    ref.hp -= hpDmg;
    if (fromKai && (tObj.type === "tower" || tObj.type === "rift")) deps.getState()!.towerDamageDealt += dmg;
    if (tObj.type === "neutral") {
      if (fromKai) ref.aggro = deps.getState()!.kai;
      else if (attackerRef && attackerRef.hp > 0 && (attackerRef.respawnTimer || 0) <= 0) ref.aggro = attackerRef;
    }
    if (tObj.type === "secret" && !ref.discovered) {
      ref.discovered = true;
      showAnnouncer(`${t("secretDiscovered")} ${ref.name[deps.getLang()] || ref.name.en}`);
    }
    if (backdoorShield && fromKai && Math.random() < 0.35) {
      addPopup(ref.x, ref.y - 82, t("shielded"), "#38bdf8");
    }
    if (typeof ref.flashTimer === "number") ref.flashTimer = 0.12;
    if (fromKai) {
      addPopup(ref.x + (Math.random() - 0.5) * 14, ref.y - (ref.r || 32), `${dmg}`, "#fef08a");
    }

    if (ref.hp <= 0) {
      if (tObj.type === "rival") {
        const prevVictimKillStreak = ref.killStreak || 0;
        const prevVictimDeathStreak = ref.deathStreak || 0;
        ref.hp = 0;
        ref.deaths = (ref.deaths || 0) + 1;
        ref.killStreak = 0;
        ref.deathStreak = prevVictimDeathStreak + 1;
        ref.respawnTimer = computeRespawnSeconds({
          deaths: ref.deaths,
          victimLevel: ref.level || 1,
          avgOpponentLevel: k.level || 1,
          role: "rival",
        });
        ref.retreating = false;
        ref.recallTimer = 0;
        const isEnvExecution = sourceType === "boss" || sourceType === "neutral";
        const kaiNearKill = !isEnvExecution && isKaiNear(ref.x, ref.y);
        const creditKaiBounty = !isEnvExecution && (fromKai || kaiNearKill);
        if (creditKaiBounty) {
          deps.getState()!.kaiKills++;
          deps.getState()!.purifiedTotal++;
          const vKey = ref.variantKey || "void";
          if (deps.getState()!.bossPurifications) deps.getState()!.bossPurifications[vKey] = (deps.getState()!.bossPurifications[vKey] || 0) + 1;
        }
        (deps.getState()!.allyPartners || []).forEach((ap) => {
          if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - ref.x, ap.y - ref.y) < 420) {
            ap.assists = (ap.assists || 0) + 1;
            deps.getState()!.partnerAssists = (deps.getState()!.partnerAssists || 0) + 1;
          }
        });
        const baseKillShards = (deps.getSelectedMatchMode() === "1v3_gauntlet" || deps.getSelectedMatchMode() === "2v4_squad" || deps.getSelectedMatchMode() === "2v5_legend" || deps.getSelectedMatchMode() === "3v5_vanguard" || deps.getSelectedMatchMode() === "4v5_sanctuary" || deps.getSelectedMatchMode() === "2v7_swarm" || deps.getSelectedMatchMode() === "4v7_omega") ? 132 : 115;
        const bounty = computeKillBounty({
          killerLevel: k.level || 1,
          victimLevel: ref.level || 1,
          victimKillStreak: prevVictimKillStreak,
          victimDeathStreak: prevVictimDeathStreak,
          baseShards: baseKillShards,
          baseXp: 140,
        });
        if (kaiNearKill) {
          deps.getState()!.multiKillCount = deps.getState()!.multiKillTimer > 0 ? (deps.getState()!.multiKillCount + 1) : 1;
          deps.getState()!.multiKillTimer = 14.0;
          const mk = deps.getState()!.multiKillCount;
          const bugKingXp = Math.round(bounty.xp * (1 + 0.5 * (mk - 1)));
          gainKaiXp(bugKingXp);
          addPopup(ref.x, ref.y - 44, mk >= 2 ? `+${bugKingXp} XP (${mk}×!)` : `+${bugKingXp} XP`, mk >= 2 ? "#fde047" : "#a7f3d0");
          if (mk >= 2) triggerMultiKillFx(mk, ref.x, ref.y, bugKingXp);
        }
        if (creditKaiBounty) {
          k.killStreak = (k.killStreak || 0) + 1;
          k.deathStreak = 0;
          k.shards += bounty.shards;
          addResonance(45);
          triggerHitStop(deps.getState(), 0.038, deps.getCalmMode());
          if (bounty.isShutdown || (deps.getState()!.rivalKills >= 2 && deps.getState()!.kaiKills === 1)) {
            if (!bounty.isShutdown) k.shards += 45;
            addPopup(ref.x, ref.y - 68, `${t("popShutdown")} +${bounty.isShutdown ? bounty.shutdownBonusShards : 45}✨`, "#fbbf24");
            AUDIO.sfx("shutdown");
          }
        }
        AUDIO.sfx("colossus");
        addShockwave(ref.x, ref.y, 150, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 28);
        for (let i = 0; i < 6; i++) spawnButterfly(ref.x, ref.y);
        if (ref.isParallel && (deps.getSelectedMatchMode() === "1v2_trio" || deps.getSelectedMatchMode() === "1v3_gauntlet")) {
          const other = (ref === deps.getState()!.rival2) ? deps.getState()!.rival3 : deps.getState()!.rival2;
          const avoid = other ? [other.variantKey, other.nextVariantKey].filter(Boolean) : [];
          let candidate = null;
          for (let tries = 0; tries < PARALLEL_ROTATION.length; tries++) {
            deps.getState()!.parallelRotIdx = (deps.getState()!.parallelRotIdx + 1) % PARALLEL_ROTATION.length;
            const kTry = PARALLEL_ROTATION[deps.getState()!.parallelRotIdx];
            if (!avoid.includes(kTry)) { candidate = kTry; break; }
          }
          ref.nextVariantKey = candidate || PARALLEL_ROTATION[deps.getState()!.parallelRotIdx];
          const pkNext = PARALLEL_KINGS[ref.nextVariantKey];
          const nextName = (pkNext && pkNext.short && (pkNext.short[deps.getLang()] || pkNext.short.en)) || "";
          showAnnouncer(nextName ? `${t("annParallelKo")} → ${nextName}` : t("annParallelKo"));
        } else if (ref.isParallel) {
          showAnnouncer(t("annParallelKo"));
        } else {
          showAnnouncer(deps.getState()!.kaiKills === 1 ? t("annFirst") : t("annStreak"));
        }
        showAphorismToast(deps.getState()!.kaiKills >= 3 ? "streak" : "rival_ko");
        updateShopUI();
      } else if (tObj.type === "enemy") {
        const idx = deps.getState()!.enemies.indexOf(ref);
        if (idx !== -1) deps.getState()!.enemies.splice(idx, 1);
        deps.getState()!.purifiedTotal++;
        if (!ref.isColossus) deps.getState()!.minionsCleared++;
        if (fromKai) {
          if (ref.isColossus) {
            k.shards += ref.shards;
            if (isKaiNear(ref.x, ref.y)) gainKaiXp(165);
            addResonance(50);
          } else {
            const totalCoins = ref.shards + (ref.lastHitBonus || 14);
            deps.getState()!.lastHits++;
            k.shards += totalCoins;
            if (isKaiNear(ref.x, ref.y)) gainKaiXp(42);
            addResonance(10);
            addPopup(ref.x, ref.y - 42, `+${totalCoins}✨ ${t("lastHitTag")}`, "#fde047");
            AUDIO.sfx("buy");
          }
        } else if (ref.isColossus && isKaiNear(ref.x, ref.y)) {
          gainKaiXp(110);
        } else if (!ref.isColossus && isKaiNear(ref.x, ref.y)) {
          const assistCoins = Math.round(ref.shards * 0.50);
          k.shards += assistCoins;
          gainKaiXp(22);
          addPopup(ref.x, ref.y - 26, `+${assistCoins}✨`, "#a7f3d0");
        }
        AUDIO.sfx("purify");
        spawnParticles(ref.x, ref.y, "#fde047", ref.isColossus ? 26 : (fromKai ? 16 : 9));
        for (let i = 0; i < (ref.isColossus ? 6 : 2); i++) spawnButterfly(ref.x, ref.y);
        if (ref.isColossus) {
          k.blessingTimer = 35;
          deps.getState()!.colossusTimer = 42;
          deps.getState()!.towers.forEach((tw: TowerUnit) => {
            if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.25));
          });
          AUDIO.sfx("colossus");
          addShockwave(ref.x, ref.y, 180, "#34d399");
          showAnnouncer(t("annColossus"));
          showAphorismToast("colossus");
        }
        updateShopUI();
      } else if (tObj.type === "tower") {
        ref.hp = 0;
        const stTw = deps.getState() as any;
        if (stTw) {
          if (ref.team === "ally" && typeof stTw._allyTowersAlive === "number") stTw._allyTowersAlive = Math.max(0, stTw._allyTowersAlive - 1);
          if (ref.team === "enemy" && typeof stTw._enemyTowersAlive === "number") stTw._enemyTowersAlive = Math.max(0, stTw._enemyTowersAlive - 1);
        }
        const advDir = deps.getWorld().ADV_DIR ?? 1;
        const isVoidPlayer = deps.getState()!.playerFaction === "void";
        if (!fromEnemyTeam) {
          k.shards += 140;
          if (isKaiNear(ref.x, ref.y)) {
            gainKaiXp(165);
            addPopup(ref.x, ref.y - 72, "+165 XP", "#a7f3d0");
          }
          addResonance(35);
          deps.getState()!.sunlitFrontX = advDir > 0
            ? Math.max(deps.getState()!.sunlitFrontX, ref.x + 260)
            : Math.min(deps.getState()!.sunlitFrontX, ref.x - 260);
          triggerHitStop(deps.getState(), 0.04, deps.getCalmMode());
          AUDIO.sfx("colossus");
          addShockwave(ref.x, ref.y, 210, isVoidPlayer ? "#c084fc" : "#fde047");
          spawnParticles(ref.x, ref.y, isVoidPlayer ? "#c084fc" : "#fde047", 34);
          if (!isVoidPlayer) { for (let i = 0; i < 6; i++) spawnButterfly(ref.x, ref.y); }
          showAnnouncer(t("annTower"));
          showAphorismToast("tower_down");
          updateShopUI();
        } else {
          if (attackerRef && attackerRef.respawnTimer <= 0 && attackerRef.hp > 0) attackerRef.shards = (attackerRef.shards || 0) + 140;
          awardNearbyRivalsXp(ref.x, ref.y, 165, attackerRef);
          AUDIO.sfx("colossus");
          addShockwave(ref.x, ref.y, 190, "#f43f5e");
          spawnParticles(ref.x, ref.y, "#f43f5e", 24);
        }
      } else if (tObj.type === "neutral") {
        ref.hp = 0;
        ref.respawnTimer = 45;
        ref.aggro = null;
        ref.statuses = {};
        deps.getState()!.purifiedTotal++;
        if (!fromEnemyTeam) {
          if (fromKai) deps.getState()!.neutralsCleared++;
        } else {
          const livingKiller = (attackerRef && attackerRef.respawnTimer <= 0 && attackerRef.hp > 0)
            ? attackerRef
            : (deps.getState()!.rival.respawnTimer <= 0 && deps.getState()!.rival.hp > 0 ? deps.getState()!.rival : null);
          if (livingKiller) livingKiller.shards += ref.shards;
          awardNearbyRivalsXp(ref.x, ref.y, ref.xp, livingKiller || undefined);
        }
        const dropCount = ref.buff === "jackpot" ? 3 : 2;
        for (let di = 0; di < dropCount; di++) {
          const a = (Math.PI * 2 * di) / dropCount + Math.random() * 0.5;
          deps.getState()!.pickups.push({
            x: ref.x + Math.cos(a) * 28, y: ref.y + Math.sin(a) * 24,
            col: di === 0 ? ref.dropCol : 0,
            shards: Math.round(ref.shards / dropCount),
            buff: di === 0 ? ref.buff : null,
            xp: di === 0 ? ref.xp : 0,
            life: 24
          });
        }
        AUDIO.sfx("buy");
        addShockwave(ref.x, ref.y, 110, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 18);
      } else if (tObj.type === "secret") {
        ref.hp = 0;
        ref.claimed = true;
        ref.discovered = true;
        if (!fromEnemyTeam) {
          deps.getState()!.secretsClaimed++;
          k.shards += ref.shards;
          if (isKaiNear(ref.x, ref.y)) gainKaiXp(ref.xp);
          addResonance(40);
          if (ref.reward === "power") {
            k.atk += 25;
          } else if (ref.reward === "crown") {
            k.atk += 35; k.maxMp += 120; k.mp = Math.min(k.maxMp, k.mp + 120); k.hp = Math.min(k.maxHp, k.hp + 260);
          } else if (ref.reward === "vault") {
            deps.getState()!.towers.forEach((tw: TowerUnit) => { if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.2)); });
          }
          for (let di = 0; di < 3; di++) {
            const a = (Math.PI * 2 * di) / 3;
            deps.getState()!.pickups.push({ x: ref.x + Math.cos(a) * 34, y: ref.y + Math.sin(a) * 26, col: di === 0 ? 3 : 0, shards: 20, buff: null, xp: 20, life: 28 });
          }
          showAnnouncer(`${t("secretClaimed")} ${ref.name[deps.getLang()] || ref.name.en}`);
          updateShopUI();
        } else {
          const livingKiller = (attackerRef && attackerRef.respawnTimer <= 0 && attackerRef.hp > 0)
            ? attackerRef
            : (deps.getState()!.rival.respawnTimer <= 0 && deps.getState()!.rival.hp > 0 ? deps.getState()!.rival : null);
          if (livingKiller) {
            livingKiller.shards += ref.shards;
            livingKiller.atk += 18;
          }
          awardNearbyRivalsXp(ref.x, ref.y, ref.xp, livingKiller || undefined);
        }
        AUDIO.sfx("colossus");
        addShockwave(ref.x, ref.y, 170, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 28);
      } else if (tObj.type === "rift") {
        ref.hp = 0;
        showAphorismToast("victory");
        finishMatch(true);
      }
    }
    } finally { if (_ah) _ah.eventQueue.leaveDamage(); }
  }

  function applyDamageToKai(dmg: number, fromRival = false, attackerRef: RivalHero | null = null) {
    if (!Number.isFinite(dmg) || dmg <= 0) return;
    const st = deps.getState();
    if (!st || !st.kai || st.kai.respawnTimer > 0) return;
    const k = st.kai;
    if (((k as any).invulnTimer || 0) > 0) return;
    const atkHero = attackerRef || (fromRival ? st.rival : null);
    if (fromRival && atkHero) {
      atkHero.stealthRevealT = 1.25;
      st.towers.forEach((tw: TowerUnit) => {
        if (tw.team === "ally" && tw.hp > 0 && Math.hypot(atkHero.x - tw.x, atkHero.y - tw.y) <= tw.range) {
          tw.heroAggroTarget = atkHero;
          tw.heroAggroTimer = 2.6;
        }
      });
    }
    if (atkHero && atkHero.statuses && atkHero.statuses.blind) dmg = Math.round(dmg * 0.65);
    if (!Number.isFinite(dmg) || dmg <= 0) return;
    if (k.statuses && k.statuses.shred) dmg = Math.round(dmg * 1.18);
    if (k.statuses && k.statuses.freeze) {
      dmg = Math.round(dmg * 1.35);
      delete k.statuses.freeze;
      k.freezeImmuneTimer = 4.5;
      deps.getState()!.elemBursts.push({ x: k.x, y: k.y, row: 0, colOverride: 3, rot: 0, size: 140, life: 0.42, maxLife: 0.42 });
      addComicCallout(k.x, k.y - 66, t("comicShatter"), "#7dd3fc", "#0c4a6e", 1.15);
      AUDIO.sfx("shatter");
    }
    k.combatTimer = 3.5;
    if (atkHero) atkHero.combatTimer = 3.5;
    if (k.recallTimer > 0) k.recallTimer = 0;
    if ((k as any).portalRecallTimer > 0) (k as any).portalRecallTimer = 0;
    if (Array.isArray(st.towers)) {
      let allyAlive = (st as any)._allyTowersAlive;
      let enemyAlive = (st as any)._enemyTowersAlive;
      if (typeof allyAlive !== "number" || typeof enemyAlive !== "number") {
        allyAlive = 0; enemyAlive = 0;
        for (let ti = 0; ti < st.towers.length; ti++) {
          const tw = st.towers[ti];
          if (!tw || tw.hp <= 0) continue;
          if (tw.team === "ally") allyAlive++;
          else if (tw.team === "enemy") enemyAlive++;
        }
      }
      const aura = computeTowerDeficitAura(allyAlive, enemyAlive);
      if (aura.allyDamageReduction > 0) dmg = Math.max(1, Math.round(dmg * (1 - aura.allyDamageReduction)));
    }
    applyShieldedDamage(k, dmg);
    k.hitAnimT = 0.16;
    if (!deps.getCalmMode()) deps.getState()!.camera.shake = 5;
    if (k.hp <= 0) {
      const prevKaiStreak = k.killStreak || 0;
      const prevKaiDeathStreak = k.deathStreak || 0;
      k.deaths = (k.deaths || 0) + 1;
      k.killStreak = 0;
      k.deathStreak = prevKaiDeathStreak + 1;
      k.respawnTimer = computeRespawnSeconds({
        deaths: k.deaths,
        victimLevel: k.level || 1,
        avgOpponentLevel: getAverageRivalLevel(deps.getState()),
        role: "kai",
      });
      k.stunTimer = 0;
      resetMouseControlState(deps.getState());
      deps.getState()!.rivalKills++;
      const killer = atkHero || deps.getState()!.rival;
      const aiBounty = computeKillBounty({
        killerLevel: (killer && killer.level) ? killer.level : 1,
        victimLevel: k.level || 1,
        victimKillStreak: prevKaiStreak,
        victimDeathStreak: prevKaiDeathStreak,
        baseShards: 110,
        baseXp: 160,
      });
      if (killer) {
        killer.shards = (killer.shards || 0) + aiBounty.shards;
        killer.killStreak = (killer.killStreak || 0) + 1;
        killer.deathStreak = 0;
      }
      const stKill = deps.getState()!;
      const eHeroesK = (stKill.enemyHeroes && stKill.enemyHeroes.length) ? stKill.enemyHeroes : [stKill.rival];
      const anyNearEnemy = eHeroesK.some((rvx: any) => rvx && rvx.respawnTimer <= 0 && Math.hypot(rvx.x - k.x, rvx.y - k.y) <= XP_SOAK_RADIUS);
      if (anyNearEnemy) {
        stKill.aiMultiKillCount = (stKill.aiMultiKillTimer || 0) > 0 ? ((stKill.aiMultiKillCount || 0) + 1) : 1;
        stKill.aiMultiKillTimer = 14.0;
        const aiMk = stKill.aiMultiKillCount;
        const aiKillXp = Math.round(aiBounty.xp * (1 + 0.5 * (aiMk - 1)));
        awardNearbyRivalsXp(k.x, k.y, aiKillXp, killer, Math.round(aiKillXp * 0.55));
        if (killer && killer.respawnTimer <= 0 && Math.hypot(killer.x - k.x, killer.y - k.y) <= XP_SOAK_RADIUS) {
          addPopup(killer.x, killer.y - 46, `+${aiKillXp} XP${aiMk >= 2 ? ` (${aiMk}×)` : ""}`, "#f472b6");
        }
      }
      addPopup(k.x, k.y - 30, `${t("respawning")} (${Math.ceil(k.respawnTimer)}s)`, "#fda4af");
    }
  }

  function tryDetonateLotusMark(targetUnit: any, explicitType?: "rival" | "enemy" | "neutral" | "neutral_boss" | "boss_lackey") {
    if (!targetUnit || targetUnit.hp <= 0 || (targetUnit.lotusMarkTimer || 0) <= 0) return false;
    const k = deps.getState()!.kai;
    targetUnit.lotusMarkTimer = 0;
    const burst = Math.round(k.atk * 0.85);
    const tType = explicitType || (targetUnit.isColossus ? "enemy" : "rival");
    damageTarget({ type: tType, ref: targetUnit, dist: 0 }, burst, true, "skill");
    k.mp = Math.min(k.maxMp, k.mp + 20);
    k.cds.s2 = Math.max(0, k.cds.s2 - 1.5);
    deps.getState()!.vfxBursts.push({ x: targetUnit.x, y: targetUnit.y, row: 2, rot: 0, size: 175, life: 0.34, maxLife: 0.34 });
    addShockwave(targetUnit.x, targetUnit.y, 115, "#fde047");
    spawnParticles(targetUnit.x, targetUnit.y, "#fde047", 18);
    addPopup(targetUnit.x, targetUnit.y - 58, t("popLotusMark"), "#fde047");
    addComicCallout(targetUnit.x, targetUnit.y - 78, t("comicLotusBreak"), "#fde047", "#92400e", 1.12);
    AUDIO.sfx("lotus_pop");
    return true;
  }

  /* === MELEE-FIRST PURIFICATION ARC + 3-HIT CRESCENT COMBO (0 MP, Restores MP on Hit!) === */
  let lastPreBattlePopAt = 0;
  function notifyPreBattleLock(k: any) {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - lastPreBattlePopAt < 650) return;
    lastPreBattlePopAt = now;
    const secs = getPreBattleSecondsLeft(deps.getState());
    addPopup(k.x, k.y - 54, t("preBattleLocked").replace("{s}", String(secs)), "#fde047");
  }

  function castBasicAttack() {
    const stNow = deps.getState();
    const k = stNow!.kai;
    if (isPreBattleActive(stNow)) { notifyPreBattleLock(k); return; }
    if (k.respawnTimer > 0 || (k.stunTimer || 0) > 0 || (k.statuses && k.statuses.freeze)) return;
    if (k.atkCd > 0) {
      if (k.atkCd <= 0.18 && (!k.bufferedAction || k.bufferedAction.type !== "skill")) { k.bufferedAction = { type: "attack" }; k.bufferTimer = 0.18; }
      return;
    }
    if (k.recallTimer > 2.8) k.cds.recall = Math.min(k.cds.recall || 0, 2.0);
    k.recallTimer = 0;
    if ((k as any).portalRecallTimer > 0) (k as any).portalRecallTimer = 0;
    const hKeyAtk = (k as any).heroKey || "kai";
    const isRangedBasicHero = hKeyAtk === "sunpetal" || hKeyAtk === "sage";
    const basicSearchRange = Math.max(165, getHeroBasicEngageRange(hKeyAtk, 24, k.r || 20) + 30);
    const mcOrder = deps.getState()?.mouseCtrl?.order;
    let tgt = findKaiTarget(basicSearchRange);
    if (mcOrder && mcOrder.type === "chase" && isMouseTargetAlive(mcOrder.target)) {
      const lockRef = mcOrder.target.ref;
      const lockDist = Math.hypot(lockRef.x - k.x, lockRef.y - k.y);
      const wallBlocked = Boolean(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(k.x, k.y, lockRef.x, lockRef.y));
      const lockMaxDist = Math.max(basicSearchRange, getHeroBasicEngageRange(hKeyAtk, lockRef.r || 18, k.r || 20) + 35);
      if (lockDist <= lockMaxDist && !wallBlocked) {
        tgt = { type: mcOrder.target.type, ref: lockRef, dist: lockDist };
      }
    }
    let ang = k.facing > 0 ? 0 : Math.PI;
    if (tgt) ang = Math.atan2(tgt.ref.y - k.y, tgt.ref.x - k.x);
    k.facing = Math.cos(ang) >= 0 ? 1 : -1;
    // Crisp 10px forward micro-lunge for melee heroes only (ranged companions hold kiting spacing)
    if (!isRangedBasicHero) {
      k.x += Math.cos(ang) * 10;
      k.y += Math.sin(ang) * 10;
      if (TERRAIN) TERRAIN.resolveObstacles(k, false, deps.getWorld().W, deps.getWorld().H);
    }
    const odSpeed = k.overdriveTimer > 0 ? 0.76 : 1.0;
    const chronoAtk = (k.statuses && k.statuses.chrono) ? 1.3 : 1.0;
    k.atkCd = computeBasicAtkCd(k.level || 1, k.atkCdMult, odSpeed, chronoAtk);
    k.passiveStacks = (k.passiveStacks + 1) % 3;
    const comboStep = k.passiveStacks === 0 ? 3 : k.passiveStacks;
    const empowered = comboStep === 3 || k.overdriveTimer > 0;
    const kTier = getHeroTier(k);
    const kPal = getTierPalette(kTier);
    const compRoleAtk = heroKeyToCompanionRole((k as any).heroKey);
    if (compRoleAtk) {
      const compAtkRow = comboStep - 1;
      const compT = getCompanionActionTimings(compRoleAtk, compAtkRow);
      const scaledCompDur = Math.max(0.20, Math.min(compT.atkDur, k.atkCd * 0.96));
      (k as any)._atkRow = compAtkRow;
      k.attackAnimT = scaledCompDur;
      (k as any).attackAnimDur = scaledCompDur;
      (k as any).attackAnimMax = scaledCompDur;
      (k as any).comboStepAnim = comboStep;
      k.swingAng = ang;
      k.spinAnimT = 0;
      (k as any).choreo = null;
    } else {
      k.attackAnimT = empowered ? 0.42 : (comboStep === 2 ? 0.28 : 0.22);
      (k as any).attackAnimMax = k.attackAnimT;
      (k as any).comboStepAnim = comboStep;
      k.swingAng = ang;
      k.spinAnimT = 0;
      startChoreography(k, empowered ? "combo3" : (comboStep === 2 ? "combo2" : "combo1"), {
        dur: empowered ? 0.46 : (comboStep === 2 ? 0.29 : 0.23),
        ang,
      });
    }
    k.stealthRevealT = 1.25;
    AUDIO.sfx("attack");

    // Playable ranged companions (Sunpetal Marksman & Sage Lin Support) dispatch true ranged projectiles
    if (isRangedBasicHero) {
      const projs = deps.getState()!.projectiles;
      if (projs.length >= 250) { projs.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
      const isSunpetal = hKeyAtk === "sunpetal";
      const spd = isSunpetal ? (empowered ? 780 : 720) : (empowered ? 600 : 540);
      const life = isSunpetal ? 0.56 : 0.54;
      const dmg = empowered ? k.atk * 1.45 : k.atk;
      const muzzleX = k.x + Math.cos(ang) * 24;
      const muzzleY = k.y + Math.sin(ang) * 16;
      projs.push({
        x: muzzleX, y: muzzleY,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: isSunpetal ? (empowered ? 15 : 12) : (empowered ? 19 : 15),
        dmg,
        pierce: empowered,
        hitIds: new Set(),
        isBasic: true,
        empowered,
        comboStep: empowered ? 3 : comboStep,
        heroStyle: hKeyAtk,
        heroTier: kTier,
        life, maxLife: life,
        color: isSunpetal ? (empowered ? "#ef4444" : "#fb7185") : (empowered ? "#38bdf8" : "#2dd4bf"),
        team: "ally",
        fromKai: true,
        slow: !isSunpetal ? (empowered ? 1.4 : 0.65) : 0,
        statusType: isSunpetal && empowered ? "burn" : undefined,
      });
      if (empowered) {
        spawnParticles(muzzleX + Math.cos(ang) * 20, muzzleY + Math.sin(ang) * 12, isSunpetal ? "#fde047" : "#67e8f9", kTier >= 3 ? 10 : 6);
      }
      return;
    }

    const isVoidAtk = hKeyAtk === "bug_king" || hKeyAtk.endsWith("_king");
    const voidEngageReach = isVoidAtk ? getHeroBasicEngageRange(hKeyAtk, 18, k.r || 20) : 126;
    const reach = isVoidAtk ? Math.max(empowered ? 156 : 126, voidEngageReach + (empowered ? 24 : 4)) : (hKeyAtk === "ironwood" ? (empowered ? 148 : 118) : (empowered ? 138 : 112));
    const coneHalf = isVoidAtk ? (empowered ? Math.PI * 0.35 : Math.PI * 0.25) : (hKeyAtk === "ironwood" ? (empowered ? Math.PI * 0.34 : Math.PI * 0.24) : (empowered ? Math.PI * 0.29 : Math.PI * 0.19));

    // Visual 3-Hit Tier-Scaled Crescent Slash (Hero Kai gold/jade; Void Bug Kings amethyst/elemental; Ironwood uses locked bastion VFX)
    const voidSlashColMap: Record<string, string> = {
      bug_king: "#c084fc", frost_king: "#38bdf8", clockwork_king: "#fbbf24",
      solar_king: "#fb923c", phantom_king: "#e879f9", venom_king: "#a3e635", storm_king: "#facc15"
    };
    const voidAtkCol = voidSlashColMap[hKeyAtk] || "#c084fc";
    if (!compRoleAtk) {
      deps.getState()!.slashes.push({
        x: k.x, y: k.y, ang, reach, halfArc: coneHalf, comboStep: empowered ? 3 : comboStep,
        tier: kTier,
        color: isVoidAtk ? voidAtkCol : (empowered ? kPal.primary : (comboStep === 2 ? kPal.primary : kPal.secondary)),
        empowered, life: empowered ? 0.34 : 0.22, maxLife: empowered ? 0.34 : 0.22
      });
    }
    if (empowered) {
      const sx = k.x + Math.cos(ang) * 44;
      const sy = k.y + Math.sin(ang) * 24 + 6;
      if (isVoidAtk) {
        spawnParticles(sx, sy, voidAtkCol, kTier >= 3 ? 12 : 8);
        spawnParticles(sx, sy, "#a855f7", kTier >= 3 ? 8 : 5);
      } else {
        spawnParticles(sx, sy, "#7dd3fc", kTier >= 3 ? 12 : 8);
        spawnParticles(sx, sy, "#fde047", kTier >= 3 ? 8 : 5);
      }
    }

    // Hit Dew Fruit Buds inside melee arc
    if (TERRAIN && deps.getState()!.terrain && deps.getState()!.terrain.dewBuds) {
      deps.getState()!.terrain.dewBuds.forEach((bud: any) => {
        if (bud.ready && Math.hypot(bud.x - k.x, bud.y - k.y) <= reach + bud.r) {
          TERRAIN.popDewBud(deps.getState()!, bud, { addShockwave, spawnParticles, AUDIO });
        }
      });
    }
    // Hit enemies inside the focused melee arc
    const candidates = getEnemyTargetsInRange(k.x, k.y, reach + 14);
    let landed = 0;
    let hitHeavy = false;
    candidates.forEach(c => {
      if (TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(k.x, k.y, c.ref.x, c.ref.y)) return;
      const a2 = Math.atan2(c.ref.y - k.y, c.ref.x - k.x);
      let diffA = a2 - ang;
      let _aG1 = 0; while (diffA > Math.PI && ++_aG1 <= 8) diffA -= Math.PI * 2;
      let _aG2 = 0; while (diffA < -Math.PI && ++_aG2 <= 8) diffA += Math.PI * 2;
      if (Math.abs(diffA) <= coneHalf || c.dist < 34) {
        damageTarget(c, empowered ? k.atk * 1.45 : k.atk, true, "melee");
        if (c.type === "rival" || c.type === "enemy") {
          if (empowered) {
            applyStatus(c.ref, "bleed", 4.2, k.atk * 0.34, true);
            applyStatus(c.ref, "shred", 3.5, 0, true);
          }
          if (k.poisonMelee) applyStatus(c.ref, "poison", 4.0, k.atk * 0.28, true);
          if (empowered && (c.type === "rival" || c.ref.isColossus)) {
            hitHeavy = true;
            addComicCallout(c.ref.x, c.ref.y - 60, t("comicCrit"), "#fde047", "#090d16", 0.96);
            tryDetonateLotusMark(c.ref);
          }
          if (c.type === "rival") registerClashHit(empowered);
        }
        spawnParticles(c.ref.x, c.ref.y, empowered ? "#fde047" : "#6ee7b7", empowered ? 10 : 5);
        landed++;
      }
    });
    if (landed > 0) {
      const mpGain = empowered ? 6 : 3;
      k.mp = Math.min(k.maxMp, k.mp + mpGain);
      addResonance(empowered ? 6 : 3);
      if (empowered) {
        if (hitHeavy) triggerHitStop(deps.getState(), 0.04, deps.getCalmMode());
        addShockwave(k.x + Math.cos(ang) * 70, k.y + Math.sin(ang) * 70, 90, isVoidAtk ? voidAtkCol : "#fde047");
        if (isVoidAtk) {
          deps.getState()!.voidBursts.push({ x: k.x + Math.cos(ang) * 84, y: k.y + Math.sin(ang) * 84, row: 1, rot: ang, size: 148, life: 0.26, maxLife: 0.26 });
        } else {
          deps.getState()!.vfxBursts.push({ x: k.x + Math.cos(ang) * 84, y: k.y + Math.sin(ang) * 84, row: 1, rot: ang, size: 148, life: 0.26, maxLife: 0.26 });
        }
        addPopup(k.x, k.y - 46, `+${mpGain} MP`, "#38bdf8");
      }
    }
  }

  function castSkill(slot: string, dirX?: number, dirY?: number) {
    const stNow = deps.getState();
    const k = stNow!.kai;
    if (isPreBattleActive(stNow)) { notifyPreBattleLock(k); return; }
    if (k.respawnTimer > 0 || (k.stunTimer || 0) > 0 || (k.statuses && k.statuses.freeze)) return;
    if (k.statuses && k.statuses.silence && (slot === "s1" || slot === "s2" || slot === "ult" || slot === "spell" || slot === "status_hex")) {
      addPopup(k.x, k.y - 50, t("popSilenced"), "#e9d5ff");
      AUDIO.sfx("warn");
      return;
    }
    if ((slot === "s2" || slot === "spell" || slot === "ult") && !isSkillUnlocked(slot, k.level || 1)) {
      const reqLv = getSkillUnlockLevel(slot);
      const isZh = deps.getLang() === "zh";
      addPopup(k.x, k.y - 50, isZh ? `🔒 需 Lv.${reqLv} 解鎖` : `🔒 Unlocks at Lv.${reqLv}`, "#fbbf24");
      AUDIO.sfx("warn");
      return;
    }
    const cdKey = slot === "status_hex" ? "statusHex" : slot;
    if (k.cds[cdKey] > 0 && k.cds[cdKey] <= 0.18) {
      k.bufferedAction = { type: "skill", slot, dx: dirX, dy: dirY };
      k.bufferTimer = 0.18;
      return;
    }
    if (slot === "recall" && (k as any).portalRecallTimer > 0) return;
    if (slot !== "recall") {
      if (k.recallTimer > 2.8) k.cds.recall = Math.min(k.cds.recall || 0, 2.0);
      k.recallTimer = 0;
    }
    if (slot !== "spell" && slot !== "recall" && (k as any).portalRecallTimer > 0) (k as any).portalRecallTimer = 0;
    const dxIn = dirX ?? 0;
    const dyIn = dirY ?? 0;
    const len = Math.hypot(dxIn, dyIn);
    let ax = len > 0.1 ? dxIn / len : (k.facing > 0 ? 1 : -1);
    let ay = len > 0.1 ? dyIn / len : 0;
    if (len <= 0.1) {
      const mcOrder = deps.getState()?.mouseCtrl?.order;
      let tgt = findKaiTarget(490);
      if (mcOrder && mcOrder.type === "chase" && isMouseTargetAlive(mcOrder.target)) {
        const lockRef = mcOrder.target.ref;
        const lockDist = Math.hypot(lockRef.x - k.x, lockRef.y - k.y);
        const blocked = Boolean(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(k.x, k.y, lockRef.x, lockRef.y));
        if (lockDist <= 520 && !blocked) tgt = { type: mcOrder.target.type, ref: lockRef, dist: lockDist };
      }
      if (tgt) {
        const d = Math.hypot(tgt.ref.x - k.x, tgt.ref.y - k.y) || 1;
        ax = (tgt.ref.x - k.x) / d; ay = (tgt.ref.y - k.y) / d;
      }
    }
    k.facing = ax >= 0 ? 1 : -1;
    const odCd = k.overdriveTimer > 0 ? 0.6 : 1.0;

    const spendMp = (cost: number) => {
      const realCost = k.overdriveTimer > 0 ? Math.round(cost * 0.5) : cost;
      if (k.mp < realCost) {
        addPopup(k.x, k.y - 46, t("lowMana"), "#38bdf8");
        AUDIO.sfx("warn");
        return false;
      }
      k.mp -= realCost;
      k.stealthRevealT = 1.25;
      return true;
    };

    const hKey = (k as any).heroKey || "kai";
    if (slot === "s1" && k.cds.s1 <= 0) {
      const s1LoadoutId = (deps.getSelectedS1SkillId ? deps.getSelectedS1SkillId() : "default") as any;
      const s1Cost = s1LoadoutId !== "default" ? getS1LoadoutMeta(s1LoadoutId).mpCost : MANA_COST.s1;
      if (!spendMp(s1Cost)) return;
      const rk = k.skillRanks.s1;
      if (s1LoadoutId !== "default") {
        const castOk = castCustomS1Skill(s1LoadoutId, k, ax, ay, rk, odCd, {
          getState: deps.getState, getWorld: deps.getWorld, TERRAIN, AUDIO: AUDIO as any,
          damageTarget, applyStatus, cleanseStatuses, getEnemyTargetsInRange,
          addShockwave, spawnParticles, addPopup, startChoreography,
        });
        if (castOk) return;
      }
      const kTier = getHeroTier(k);
      const kPal = getTierPalette(kTier);
      k.cds.s1 = 5.0 * k.cdMult * odCd;
      const compRoleS1 = heroKeyToCompanionRole(hKey);
      const s1Ang = Math.atan2(ay, ax);
      if (compRoleS1) {
        const compT1 = getCompanionActionTimings(compRoleS1);
        k.castAnimT = compT1.castDur;
        (k as any).castAnimDur = compT1.castDur;
        (k as any).choreo = null;
      } else {
        k.castAnimT = 0.34;
        startChoreography(k, "magic", { dur: 0.36, ang: s1Ang, skillSlot: "s1" });
      }
      AUDIO.sfx("s1");
      const VOID_KING_KIT: Record<string, { color: string; s1Col: string; projStyle: string; statusType: "poison" | "chill" | "bleed" | "burn"; speed: number; dashSpeed: number; shieldBase: number; ultShield: number }> = {
        bug_king:       { color: "#a855f7", s1Col: "#c084fc", projStyle: "void_s1",   statusType: "poison", speed: 580, dashSpeed: 660, shieldBase: 160, ultShield: 400 },
        frost_king:     { color: "#38bdf8", s1Col: "#38bdf8", projStyle: "frost",     statusType: "chill",  speed: 610, dashSpeed: 670, shieldBase: 170, ultShield: 410 },
        clockwork_king: { color: "#f59e0b", s1Col: "#fbbf24", projStyle: "clockwork", statusType: "bleed",  speed: 550, dashSpeed: 620, shieldBase: 210, ultShield: 460 },
        solar_king:     { color: "#f97316", s1Col: "#fb923c", projStyle: "solar",     statusType: "burn",   speed: 620, dashSpeed: 680, shieldBase: 155, ultShield: 390 },
        phantom_king:   { color: "#d946ef", s1Col: "#e879f9", projStyle: "phantom",   statusType: "poison", speed: 650, dashSpeed: 730, shieldBase: 145, ultShield: 380 },
        venom_king:     { color: "#84cc16", s1Col: "#a3e635", projStyle: "venom",     statusType: "poison", speed: 590, dashSpeed: 660, shieldBase: 165, ultShield: 405 },
        storm_king:     { color: "#eab308", s1Col: "#facc15", projStyle: "storm",     statusType: "chill",  speed: 680, dashSpeed: 720, shieldBase: 155, ultShield: 395 },
      };
      const vkS1 = VOID_KING_KIT[hKey];
      const s1Col = vkS1 ? vkS1.s1Col : hKey === "sage" ? "#2dd4bf" : hKey === "ironwood" ? "#f59e0b" : hKey === "sunpetal" ? "#fb7185" : (kTier === 3 ? kPal.secondary : (kTier === 2 ? kPal.primary : "#fb923c"));
      addShockwave(k.x, k.y, (hKey === "ironwood" ? 72 : 54) + (kTier - 1) * 14, s1Col);
      deps.getState()!.vfxBursts.push({ x: k.x + ax * 64, y: k.y + ay * 64, row: 1, rot: s1Ang, size: 112 + (kTier - 1) * 24, life: 0.24, maxLife: 0.24 });
      if (hKey === "sunpetal") {
        // Sunpetal S1: 3-Arrow Dawnstar Solar Volley
        const spread = [-0.14, 0, 0.14];
        spread.forEach((off, idx) => {
          const ang = s1Ang + off;
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: k.x, y: k.y, vx: Math.cos(ang) * 690, vy: Math.sin(ang) * 690,
            r: idx === 1 ? 15 + (rk - 1) * 2.5 : 12 + (rk - 1) * 2,
            dmg: k.atk * (idx === 1 ? 1.15 : 0.72) * (1 + (rk - 1) * 0.22),
            pierce: idx === 1, hitIds: new Set(), skillSlot: "s1", heroStyle: "sunpetal", heroTier: kTier,
            life: 0.92, maxLife: 0.92, color: "#fb7185", team: "ally", fromKai: true, slow: 1.1, statusType: "burn"
          });
        });
        spawnParticles(k.x + ax * 20, k.y + ay * 20, "#fda4af", 8);
      } else if (hKey === "sage") {
        // Sage Lin S1: Jade Lotus Orb (piercing + gentle self-heal)
        k.hp = Math.min(k.maxHp, k.hp + 38 + rk * 12);
        if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        deps.getState()!.projectiles.push({
          x: k.x, y: k.y, vx: ax * 500, vy: ay * 500,
          r: 22 + (rk - 1) * 3.8,
          dmg: k.atk * (1.80 + (rk - 1) * 0.38),
          pierce: true, hitIds: new Set(), skillSlot: "s1", heroStyle: "sage", heroTier: kTier,
          life: 1.14, maxLife: 1.14, color: "#2dd4bf", team: "ally", fromKai: true, slow: 1.8
        });
        spawnParticles(k.x, k.y, "#5eead4", 8);
      } else if (vkS1) {
        // Void Bug King / Parallel Bug King S1: 3-spread painted Signature Bolts
        const spread = [-0.18, 0, 0.18];
        spread.forEach((off, idx) => {
          const ang = s1Ang + off;
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: k.x, y: k.y, vx: Math.cos(ang) * vkS1.speed, vy: Math.sin(ang) * vkS1.speed,
            r: idx === 1 ? 18 + (rk - 1) * 3 : 14 + (rk - 1) * 2.2,
            dmg: k.atk * (idx === 1 ? 1.25 : 0.80) * (1 + (rk - 1) * 0.22),
            pierce: idx === 1, hitIds: new Set(), skillSlot: "s1", heroStyle: hKey, kingProjStyle: vkS1.projStyle, heroTier: kTier,
            life: 0.96, maxLife: 0.96, color: vkS1.s1Col, team: "ally", fromKai: true, slow: vkS1.statusType === "chill" ? 2.2 : 1.4, statusType: vkS1.statusType
          });
        });
        deps.getState()!.voidBursts.push({ x: k.x + ax * 48, y: k.y + ay * 48, row: 1, rot: s1Ang, size: 135, life: 0.28, maxLife: 0.28 });
        spawnParticles(k.x + ax * 22, k.y + ay * 22, vkS1.s1Col, 10);
      } else if (hKey === "ironwood") {
        // Ironwood S1: Wide Bamboo Fortress Crescent Shockwave
        if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        deps.getState()!.projectiles.push({
          x: k.x, y: k.y, vx: ax * 460, vy: ay * 460,
          r: 27 + (rk - 1) * 4.2,
          dmg: k.atk * (1.92 + (rk - 1) * 0.40),
          pierce: true, hitIds: new Set(), skillSlot: "s1", heroStyle: "ironwood", heroTier: kTier,
          life: 0.96, maxLife: 0.96, color: "#f59e0b", team: "ally", fromKai: true, slow: 2.2
        });
        spawnParticles(k.x + ax * 18, k.y + ay * 18, "#fbbf24", 10);
      } else {
        if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        deps.getState()!.projectiles.push({
          x: k.x, y: k.y, vx: ax * 520, vy: ay * 520,
          r: 19 + (rk - 1) * 3.5,
          dmg: k.atk * (1.85 + (rk - 1) * 0.40),
          pierce: true, hitIds: new Set(), skillSlot: "s1", heroStyle: "kai", heroTier: kTier,
          life: 1.04, maxLife: 1.04, color: kTier === 3 ? "#38bdf8" : (kTier === 2 ? "#fbbf24" : "#fb923c"), team: "ally", fromKai: true, slow: 1.5, statusType: "burn"
        });
      }
    } else if (slot === "s2" && k.cds.s2 <= 0) {
      const s2LoadoutId = (deps.getSelectedS2SkillId ? deps.getSelectedS2SkillId() : "default") as any;
      const s2Cost = s2LoadoutId !== "default" ? getS2LoadoutMeta(s2LoadoutId).mpCost : MANA_COST.s2;
      if (!spendMp(s2Cost)) return;
      const rk = k.skillRanks.s2;
      if (s2LoadoutId !== "default") {
        const castOk = castCustomS2Skill(s2LoadoutId, k, ax, ay, rk, odCd, {
          getState: deps.getState, getWorld: deps.getWorld, TERRAIN, AUDIO: AUDIO as any,
          damageTarget, applyStatus, cleanseStatuses, getEnemyTargetsInRange,
          addShockwave, spawnParticles, addPopup, startChoreography,
        });
        if (castOk) return;
      }
      const kTier = getHeroTier(k);
      k.cds.s2 = 6.8 * k.cdMult * odCd;
      const compRoleS2 = heroKeyToCompanionRole(hKey);
      const s2Ang = Math.atan2(ay, ax);
      if (compRoleS2) {
        const compT2 = getCompanionActionTimings(compRoleS2);
        k.castAnimT = compT2.castDur;
        (k as any).castAnimDur = compT2.castDur;
        (k as any).choreo = null;
      } else {
        k.castAnimT = 0.28;
        startChoreography(k, "magic", { dur: 0.30, ang: s2Ang, skillSlot: "s2" });
      }
      if (hKey === "sage") {
        // Sage Lin S2: Bamboo Blossom Aegis — heal + shield + cleanse self & nearby allies + gentle lotus glide
        const shieldAmt = 145 + rk * 45;
        const healAmt = Math.round(k.maxHp * (0.12 + (rk - 1) * 0.03));
        k.hp = Math.min(k.maxHp, k.hp + healAmt);
        k.shield = Math.max(k.shield, shieldAmt);
        if (typeof deps.cleanseStatuses === "function") deps.cleanseStatuses(k);
        else k.statuses = {};
        k.slowTimer = 0;
        k.dashTimer = 0.16; k.dashVx = ax * 340; k.dashVy = ay * 340;
        k.s2PendingBloom = null;
        (deps.getState()!.allyPartners || []).forEach((ap: any) => {
          if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 380) {
            ap.hp = Math.min(ap.maxHp, ap.hp + Math.round(ap.maxHp * 0.14));
            ap.shield = Math.max(ap.shield || 0, shieldAmt);
            if (typeof deps.cleanseStatuses === "function") deps.cleanseStatuses(ap);
            else ap.statuses = {};
          }
        });
        (deps.getState()!.allies || []).forEach((m: any) => {
          if (m && m.hp > 0 && Math.hypot(m.x - k.x, m.y - k.y) <= 320) {
            m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.15));
          }
        });
        getEnemyTargetsInRange(k.x, k.y, 165).forEach((tObj) => {
          if (tObj.ref && typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer, 1.8);
          damageTarget(tObj, k.atk * (0.75 + (rk - 1) * 0.2), true, "s2");
        });
        addShockwave(k.x, k.y, 148 + (kTier - 1) * 16, "#2dd4bf");
        addShockwave(k.x, k.y, 96, "#fde047");
        spawnParticles(k.x, k.y, "#99f6e4", 16);
        addPopup(k.x, k.y - 54, t("popPartnerShield"), "#5eead4");
        AUDIO.sfx("purify");
      } else if (hKey === "ironwood") {
        // Ironwood S2: Living Bark Bulwark — fortified fortress shield + vanguard bastion charge
        const fortShield = 220 + rk * 95;
        k.shield = Math.max(k.shield, fortShield);
        (deps.getState()!.allyPartners || []).forEach((ap: any) => {
          if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 320) {
            ap.shield = Math.max(ap.shield || 0, Math.round(fortShield * 0.55));
          }
        });
        k.dashTimer = 0.22; k.dashVx = ax * 480; k.dashVy = ay * 480;
        k.parryWindow = 0.22;
        k._parriedThisDash = false;
        k.s2PendingBloom = { rk, ang: s2Ang, heroKey: "ironwood" } as any;
        addShockwave(k.x, k.y, 130 + (kTier - 1) * 14, "#f59e0b");
        spawnParticles(k.x, k.y, "#fde68a", 14);
        addPopup(k.x, k.y - 54, t("popBarkShield"), "#fde68a");
        AUDIO.sfx("purify");
      } else if (hKey === "sunpetal") {
        // Sunpetal S2: Sunbeam Backflip Escape — evasive vault + haste + parting Dawnstar counter-shot
        let escAx = ax, escAy = ay;
        const closeThreat = findKaiTarget(230);
        if (len <= 0.1 && closeThreat) {
          const td = Math.hypot(k.x - closeThreat.ref.x, k.y - closeThreat.ref.y) || 1;
          escAx = (k.x - closeThreat.ref.x) / td;
          escAy = (k.y - closeThreat.ref.y) / td;
        }
        k.dashTimer = 0.24; k.dashVx = escAx * 720; k.dashVy = escAy * 720;
        k.breezeTimer = Math.max(k.breezeTimer || 0, 2.2);
        k.shield = Math.max(k.shield, 75 * rk);
        k.s2PendingBloom = null;
        // Fire parting Dawnstar counter-arrow at nearest threat in 420px
        const shotTgt = closeThreat || findKaiTarget(420);
        const shotAng = shotTgt ? Math.atan2(shotTgt.ref.y - k.y, shotTgt.ref.x - k.x) : s2Ang;
        const projs = deps.getState()!.projectiles;
        if (projs.length >= 250) { projs.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        projs.push({
          x: k.x, y: k.y, vx: Math.cos(shotAng) * 760, vy: Math.sin(shotAng) * 760,
          r: 14, dmg: k.atk * (1.12 + (rk - 1) * 0.28),
          pierce: false, hitIds: new Set(), skillSlot: "s2", heroStyle: "sunpetal", heroTier: kTier,
          life: 0.68, maxLife: 0.68, color: "#fb7185", team: "ally", fromKai: true, slow: 1.5, statusType: "burn"
        });
        addShockwave(k.x, k.y, 92, "#fda4af");
        spawnParticles(k.x, k.y, "#fda4af", 14);
        AUDIO.sfx("s2");
      } else if (hKey === "bug_king" || hKey.endsWith("_king")) {
        // Void Bug King / Parallel Bug King S2: Phase Dash + Carapace Shield + Elemental Arrival Shockwave
        const s2Meta: Record<string, { col: string; spd: number; sh: number }> = {
          bug_king:       { col: "#c084fc", spd: 660, sh: 160 },
          frost_king:     { col: "#38bdf8", spd: 670, sh: 170 },
          clockwork_king: { col: "#fbbf24", spd: 620, sh: 210 },
          solar_king:     { col: "#fb923c", spd: 680, sh: 155 },
          phantom_king:   { col: "#e879f9", spd: 730, sh: 145 },
          venom_king:     { col: "#a3e635", spd: 660, sh: 165 },
          storm_king:     { col: "#facc15", spd: 720, sh: 155 },
        };
        const m2 = s2Meta[hKey] || s2Meta.bug_king;
        k.dashTimer = 0.24; k.dashVx = ax * m2.spd; k.dashVy = ay * m2.spd;
        k.parryWindow = 0.16;
        k._parriedThisDash = false;
        k.s2PendingBloom = { rk, ang: s2Ang, heroKey: hKey } as any;
        k.shield = Math.max(k.shield, m2.sh * rk);
        AUDIO.sfx("s2");
        addShockwave(k.x, k.y, 96, m2.col);
        deps.getState()!.voidBursts.push({ x: k.x, y: k.y, row: 2, rot: s2Ang, size: 148, life: 0.30, maxLife: 0.30 });
        spawnParticles(k.x, k.y, m2.col, 14);
      } else {
        k.dashTimer = 0.26; k.dashVx = ax * 640; k.dashVy = ay * 640;
        k.parryWindow = 0.16;
        k._parriedThisDash = false;
        k.s2PendingBloom = { rk, ang: s2Ang };
        k.shield = Math.max(k.shield, 95 * rk);
        AUDIO.sfx("s2");
        addShockwave(k.x, k.y, 88, "#fb7185");
        deps.getState()!.vfxBursts.push({ x: k.x + ax * 36, y: k.y + ay * 36, row: 1, rot: s2Ang, size: 132, life: 0.28, maxLife: 0.28 });
        spawnParticles(k.x, k.y, "#fb7185", 12);
      }
    } else if (slot === "ult" && k.cds.ult <= 0) {
      if (!spendMp(MANA_COST.ult)) return;
      const rk = k.skillRanks.ult;
      k.cds.ult = 18.5 * k.cdMult * odCd;
      const compRoleUlt = heroKeyToCompanionRole(hKey);
      if (compRoleUlt) {
        const compTU = getCompanionActionTimings(compRoleUlt);
        const ultTgt = hKey === "sunpetal" ? findKaiTarget(480) : null;
        const ultTx = ultTgt ? ultTgt.ref.x : Math.max(60, Math.min(deps.getWorld().W - 60, k.x + ax * (hKey === "sunpetal" ? 260 : 80)));
        const ultTy = ultTgt ? ultTgt.ref.y : Math.max(80, Math.min(deps.getWorld().H - 80, k.y + ay * (hKey === "sunpetal" ? 260 : 80)));
        (k as any).ultAnimDur = compTU.ultDur;
        (k as any).ultTouchdownAt = compTU.touchdownAt;
        (k as any).ultAnimT = compTU.ultDur;
        (k as any).ultTargetX = ultTx;
        (k as any).ultTargetY = ultTy;
        (k as any)._pendingCompUlt = { role: compRoleUlt, heroKey: hKey, rk, tx: ultTx, ty: ultTy, tier: getHeroTier(k) };
        k.castAnimT = 0;
        (k as any).choreo = null;
      } else {
        k.castAnimT = KAI_ULT_ANIM_DUR;
        startChoreography(k, "magic", { dur: KAI_ULT_ANIM_DUR, ang: Math.atan2(ay, ax), skillSlot: "ult" });
      }
      k.ultTimer = 3.8 + (rk - 1) * 0.9;
      k.ultTickCd = compRoleUlt ? 0.55 : 0; // companions detonate their signature touchdown payload first, then pulse cleanly
      const ultVoidCols: Record<string, { col: string; sh: number }> = {
        bug_king:       { col: "#a855f7", sh: 400 },
        frost_king:     { col: "#38bdf8", sh: 410 },
        clockwork_king: { col: "#f59e0b", sh: 460 },
        solar_king:     { col: "#f97316", sh: 390 },
        phantom_king:   { col: "#d946ef", sh: 380 },
        venom_king:     { col: "#84cc16", sh: 405 },
        storm_king:     { col: "#eab308", sh: 395 },
      };
      const uv = ultVoidCols[hKey];
      k.shield = Math.max(k.shield, (hKey === "ironwood" ? 440 : uv ? uv.sh : 340) + (rk - 1) * 90);
      AUDIO.sfx(hKey === "sage" ? "sage_ult" : (hKey === "ironwood" ? "ironwood_ult" : (hKey === "sunpetal" ? "sunpetal_ult" : "ult")));
      const ultCol = uv ? uv.col : hKey === "sage" ? "#2dd4bf" : hKey === "ironwood" ? "#f59e0b" : hKey === "sunpetal" ? "#fb7185" : "#fde047";
      triggerComicEdge(ultCol, 0.36);
      showUltComicBanner(hKey);
      // Schedule Reactive Boss Counter-Ult (VS Clash) or Sage Lin Co-Op Twin-Ult!
      const nearBosses = (deps.getState()!.enemyHeroes || [deps.getState()!.rival]).filter((rv) =>
        rv && rv.respawnTimer <= 0 && rv.hp > 0 &&
        Math.hypot(rv.x - k.x, rv.y - k.y) <= 540 &&
        rv.ultCd <= 3.5 && rv.mp >= 55 &&
        !(rv.statuses && rv.statuses.freeze) && (rv.stunTimer || 0) <= 0
      );
      if (nearBosses.length && !deps.getState()!.pendingCounterUlt && (!deps.getState()!.firstClashDone || Math.random() < 0.65)) {
        nearBosses.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
        deps.getState()!.firstClashDone = true;
        deps.getState()!.pendingCounterUlt = { boss: nearBosses[0], timer: 0.28 };
      } else if (!deps.getState()!.pendingPartnerUlt) {
        const readyAlly = (deps.getState()!.allyPartners || []).find((ap) =>
          ap && ap.respawnTimer <= 0 &&
          Math.hypot(ap.x - k.x, ap.y - k.y) <= 460 &&
          ap.cds.ult <= 3.5 && ap.mp >= 55 &&
          !(ap.statuses && (ap.statuses.freeze || ap.statuses.silence))
        );
        if (readyAlly) deps.getState()!.pendingPartnerUlt = { partner: readyAlly, timer: 0.34 };
      }
      const ultFxCol = ultCol;
      addShockwave(k.x, k.y + 8, 178, ultFxCol);
      addShockwave(k.x, k.y + 8, 112, "#fef9c3");
      // Spawn activation petals on a hollow ring outside Kai's silhouette so the hero pose is never blocked
      for (let pi = 0; pi < 8; pi++) {
        const pa = (pi * Math.PI) / 4;
        spawnParticles(k.x + Math.cos(pa) * 56, k.y + Math.sin(pa) * 44, ultFxCol, 3);
      }
    } else if (slot === "spell" && k.cds.spell <= 0) {
      const sp = BATTLE_SPELLS.find((s: any) => s.id === deps.getSelectedSpellId()) || BATTLE_SPELLS[0];
      const spellMp = typeof sp.mpCost === "number" ? sp.mpCost : 35;
      if (!spendMp(spellMp)) return;
      k.cds.spell = (sp.cd || 14) * k.cdMult;
      if (sp.id === "flicker") {
        AUDIO.sfx("s1");
        k.dashTimer = 0; k.dashVx = 0; k.dashVy = 0; k.s2PendingBloom = null;
        addShockwave(k.x, k.y, 68, "#38bdf8");
        spawnParticles(k.x, k.y, "#6ee7b7", 12);
        k.x = Math.max(40, Math.min(deps.getWorld().W - 40, k.x + ax * 235));
        k.y = Math.max(60, Math.min(deps.getWorld().H - 60, k.y + ay * 235));
        if (TERRAIN) TERRAIN.resolveObstacles(k, false, deps.getWorld().W, deps.getWorld().H);
        startChoreography(k, "teleport_arrive", { dur: 0.44, ang: Math.atan2(ay, ax) });
        addShockwave(k.x, k.y, 92, "#fde047");
        spawnParticles(k.x, k.y, "#fde047", 18);
        addPopup(k.x, k.y - 36, `-${spellMp} MP`, "#38bdf8");
      } else if (sp.id === "portal_recall") {
        AUDIO.sfx("s2");
        (k as any).portalRecallTimer = 2.2;
        addShockwave(k.x, k.y, 96, "#38bdf8");
        spawnParticles(k.x, k.y, "#7dd3fc", 16);
        addPopup(k.x, k.y - 44, `🌀 Portal Recall (-${spellMp} MP)`, "#7dd3fc");
      } else if (sp.id === "aegis") {
        AUDIO.sfx("s1");
        k.shield += 360;
        const near = deps.getState()!.towers.filter((tw: TowerUnit) => tw.team === "ally" && tw.hp > 0).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];
        if (near) near.shield += 300;
        addPopup(k.x, k.y - 36, `-${spellMp} MP`, "#38bdf8");
      } else if (sp.id === "revitalize") {
        AUDIO.sfx("s1");
        k.revitalizeTimer = 5.0; k.revX = k.x; k.revY = k.y;
        addPopup(k.x, k.y - 36, `-${spellMp} MP`, "#38bdf8");
      } else if (sp.id === "push") {
        AUDIO.sfx("s1");
        getEnemyTargetsInRange(k.x, k.y, 330).forEach(tObj => {
          if (tObj.type === "rival" || tObj.type === "enemy") {
            const dx = tObj.ref.x - k.x, dy = tObj.ref.y - k.y;
            const d = Math.hypot(dx, dy) || 1;
            tObj.ref.x = Math.max(40, Math.min(deps.getWorld().W - 40, tObj.ref.x + (dx / d) * 145));
            tObj.ref.y = Math.max(60, Math.min(deps.getWorld().H - 60, tObj.ref.y + (dy / d) * 145));
            if (TERRAIN) TERRAIN.resolveObstacles(tObj.ref, false, deps.getWorld().W, deps.getWorld().H);
          }
          damageTarget(tObj, k.atk * 1.4, true);
        });
        addShockwave(k.x, k.y, 240, "#fbbf24");
        addPopup(k.x, k.y - 36, `-${spellMp} MP`, "#38bdf8");
      }
    } else if (slot === "regen" && k.cds.regen <= 0) {
      k.cds.regen = 38;
      const healMult = (k.statuses && k.statuses.poison) ? 0.65 : 1.0;
      k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.18 * healMult));
      cleanseStatuses(k);
      addPopup(k.x, k.y - 30, "+HP", "#34d399");
      AUDIO.sfx("purify");
    } else if (slot === "status_hex" && (k.cds.statusHex || 0) <= 0) {
      const stSk = deps.STATUS_SKILLS.find((s: any) => s.id === deps.getSelectedStatusSkillId()) || deps.STATUS_SKILLS[0];
      k.cds.statusHex = (stSk.cd || 12) * k.cdMult * odCd;
      k.castAnimT = 0.30;
      startChoreography(k, "magic", { dur: 0.34, ang: Math.atan2(ay, ax), skillSlot: "status_hex" });
      k.stealthRevealT = 1.25;
      AUDIO.sfx("s1");
      const radius = 265;
      addShockwave(k.x, k.y, radius, stSk.color || "#38bdf8");
      const targets = getEnemyTargetsInRange(k.x, k.y, radius);
      if (stSk.id === "frost_slow") {
        deps.getState()!.elemBursts.push({ x: k.x, y: k.y, row: 0, colOverride: 2, rot: 0, size: 280, life: 0.42, maxLife: 0.42 });
        spawnParticles(k.x, k.y, "#38bdf8", 18);
        targets.forEach(tObj => {
          if (tObj.type === "rival" || tObj.type === "enemy") {
            damageTarget(tObj, k.atk * 0.75, true, "skill");
            tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 4.0);
            applyStatus(tObj.ref, "chill", 4.2, 0, true, 2);
          }
        });
        addPopup(k.x, k.y - 48, t("popFrostSlow"), "#7dd3fc");
      } else if (stSk.id === "venom_poison") {
        deps.getState()!.statusBursts.push({ x: k.x, y: k.y, row: 0, size: 260, life: 0.42, maxLife: 0.42 });
        spawnParticles(k.x, k.y, "#84cc16", 18);
        targets.forEach(tObj => {
          if (tObj.type === "rival" || tObj.type === "enemy") {
            damageTarget(tObj, k.atk * 0.65, true, "skill");
            applyStatus(tObj.ref, "poison", 5.0, k.atk * 0.36, true);
          }
        });
        addPopup(k.x, k.y - 48, t("popVenomPoison"), "#bef264");
      } else {
        deps.getState()!.statusBursts.push({ x: k.x, y: k.y, row: 2, size: 260, life: 0.42, maxLife: 0.42 });
        spawnParticles(k.x, k.y, "#fb7185", 18);
        targets.forEach(tObj => {
          if (tObj.type === "rival" || tObj.type === "enemy") {
            damageTarget(tObj, k.atk * 0.80, true, "skill");
            applyStatus(tObj.ref, "bleed", 5.0, k.atk * 0.42, true);
            applyStatus(tObj.ref, "shred", 4.5, 0, true);
          }
        });
        addPopup(k.x, k.y - 48, t("popThornBleed"), "#fda4af");
      }
    } else if (slot === "recall" && k.cds.recall <= 0) {
      k.recallTimer = 3.2; k.cds.recall = 9;
      addPopup(k.x, k.y - 44, t("recalling"), "#fde047");
      AUDIO.sfx("s2");
    }
  }



  return {
    getEnemyTargetsInRange,
    findKaiTarget,
    isPointInBush,
    tryDetonateLotusMark,
    isKaiHiddenFromRival,
    hasAllyMinionNear,
    hasEnemyMinionNear,
    damageTarget,
    applyDamageToKai,
    castBasicAttack,
    castSkill,
  };
}
