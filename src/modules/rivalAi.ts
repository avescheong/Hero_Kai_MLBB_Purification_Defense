import { applyShieldedDamage } from "./combatPrimitives";
import { deploySpyWard } from "./fogAndWards";
import { SPECIAL_BOSS_RELIC } from "./neutralBoss";
import type { AiProfileKey, DifficultyDef, GameState, LangCode, RivalAiState, RivalHero, WorldDef } from "./engineTypes";
import { clamp } from "./hudHelpers";
import { computeTowerDeficitAura } from "./combatBalance";

export interface RivalAiDeps {
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getLang: () => LangCode;
  getDiff: () => DifficultyDef;
  getAiHpMult: () => number;
  t: (key: string) => string;
  AUDIO: Record<string, any>;
  PARALLEL_KINGS: Record<string, any>;
  TERRAIN: Record<string, any> | null;
  RIVAL_MANA_COST: Record<string, number>;
  isKaiHiddenFromRival: () => boolean;
  hasAllyMinionNear: (x: number, y: number, r?: number) => boolean;
  hasEnemyMinionNear?: (x: number, y: number, r?: number) => boolean;
  getAiProfile?: () => AiProfileKey;
  finishMatch?: (victory: boolean) => void;
  isPointInBush: (x: number, y: number) => boolean;
  applyDamageToKai: (dmg: number, fromRival?: boolean, attackerRef?: any) => void;
  applyDamageToAllyPartner: (partner: any, dmg: number) => void;
  applyStatus: (unit: any, type: string, duration: number, dps?: number, fromKai?: boolean, addStacks?: number) => void;
  cleanseStatuses: (unit: any) => void;
  damageTarget: (target: any, amount: number, isSkill?: boolean, src?: string, fromEnemyTeam?: boolean, attackerRef?: any) => void;
  gainRivalXp: (amount: number, targetRival?: any) => void;
  awardNearbyRivalsXp: (killX: number, killY: number, baseXp: number, killerRef?: any, assistXp?: number) => any[];
  rivalBuyCounterRelic: (rv?: RivalHero) => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  addShockwave: (x: number, y: number, r: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  showAnnouncer: (text: string) => void;
  showBossIntroBanner: (variantKey: string) => void;
  showUltComicBanner: (who: string, title?: string, quote?: string) => void;
}

export function createRivalAi(deps: RivalAiDeps) {
  const {
    getDiff,
    t,
    AUDIO,
    PARALLEL_KINGS,
    TERRAIN,
    RIVAL_MANA_COST,
    isKaiHiddenFromRival,
    isPointInBush,
    applyDamageToKai,
    applyDamageToAllyPartner,
    applyStatus,
    cleanseStatuses,
    damageTarget,
    awardNearbyRivalsXp,
    rivalBuyCounterRelic,
    addPopup,
    addShockwave,
    spawnParticles,
    showAnnouncer,
    showBossIntroBanner,
    showUltComicBanner,
  } = deps;

  const AI_PROFILE_CONFIG: Record<AiProfileKey, {
    huntRadius: number;
    huntBias: number;
    pushBias: number;
    objectiveBias: number;
    defendBias: number;
    retreatHp: number;
    stickiness: number;
  }> = {
    balanced: { huntRadius: 820, huntBias: 1.0, pushBias: 1.0, objectiveBias: 1.0, defendBias: 1.15, retreatHp: 0.30, stickiness: 1.75 },
    auto_hunt: { huntRadius: 900, huntBias: 1.65, pushBias: 0.72, objectiveBias: 0.80, defendBias: 0.95, retreatHp: 0.24, stickiness: 1.85 },
    siege: { huntRadius: 790, huntBias: 0.96, pushBias: 1.52, objectiveBias: 0.95, defendBias: 1.12, retreatHp: 0.26, stickiness: 1.85 },
    objective_first: { huntRadius: 760, huntBias: 0.85, pushBias: 0.80, objectiveBias: 1.75, defendBias: 1.05, retreatHp: 0.28, stickiness: 1.80 },
  };

  function getActiveProfileConfig() {
    const key: AiProfileKey = (deps.getAiProfile ? deps.getAiProfile() : (deps.getState()?.aiProfile || "balanced")) as AiProfileKey;
    return AI_PROFILE_CONFIG[key] || AI_PROFILE_CONFIG.balanced;
  }

  function getRoleWeights(variantKey: string) {
    if (variantKey === "phantom" || variantKey === "venom" || variantKey === "storm") {
      return { hunt: 1.35, push: 0.85, objective: 0.95, defend: 0.95 };
    }
    if (variantKey === "clockwork" || variantKey === "solar") {
      return { hunt: 0.90, push: 1.35, objective: 1.0, defend: 1.15 };
    }
    if (variantKey === "frost") {
      return { hunt: 0.95, push: 1.05, objective: 1.25, defend: 1.25 };
    }
    return { hunt: 1.10, push: 1.10, objective: 1.15, defend: 1.15 };
  }

  function hasEnemyMinionCover(x: number, y: number, r = 315): boolean {
    if (typeof deps.hasEnemyMinionNear === "function") return deps.hasEnemyMinionNear(x, y, r);
    return deps.getState()!.enemies.some((e) => Math.hypot(e.x - x, e.y - y) <= r);
  }

  function findBestHuntHero(rv: RivalHero, kaiVisible: boolean, maxRadius: number): { type: "kai" | "partner"; ref: any; dist: number } | null {
    const st = deps.getState()!;
    const k = st.kai;
    let best: { type: "kai" | "partner"; ref: any; dist: number } | null = null;
    if (kaiVisible && k.hp > 0 && k.respawnTimer <= 0) {
      const dk = Math.hypot(k.x - rv.x, k.y - rv.y);
      if (dk <= maxRadius) best = { type: "kai", ref: k, dist: dk };
    }
    const partners = st.allyPartners || [];
    for (let i = 0; i < partners.length; i++) {
      const ap = partners[i];
      if (!ap || ap.respawnTimer > 0 || ap.hp <= 0) continue;
      const dp = Math.hypot(ap.x - rv.x, ap.y - rv.y);
      if (dp <= maxRadius) {
        const effBest = best ? best.dist - (best.ref.hp < best.ref.maxHp * 0.35 ? 110 : 0) : Infinity;
        const effCur = dp - (ap.hp < ap.maxHp * 0.35 ? 110 : 0);
        if (effCur < effBest) best = { type: "partner", ref: ap, dist: dp };
      }
    }
    // v8.43.0 Coordinated Squad AI: prefer shared enemy squad focus target or artillery peel target when in range
    const enemyPlan = (st as any).squadPlan && (st as any).squadPlan.enemy;
    if (enemyPlan) {
      const peel = enemyPlan.peelBoostByRivalId && enemyPlan.peelBoostByRivalId[rv.id];
      const teamRad = (deps.getDiff?.()?.id === "master") ? (maxRadius + 160) : maxRadius;
      if (peel && peel.attackerRef && peel.attackerRef.hp > 0 && (peel.attackerRef.respawnTimer || 0) <= 0) {
        const dPeel = Math.hypot(peel.attackerRef.x - rv.x, peel.attackerRef.y - rv.y);
        if (dPeel <= teamRad && (peel.attackerType !== "kai" || kaiVisible)) {
          return { type: peel.attackerType, ref: peel.attackerRef, dist: dPeel };
        }
      }
      const focus = enemyPlan.focusTarget;
      if (focus && focus.ref && focus.ref.hp > 0 && (focus.ref.respawnTimer || 0) <= 0) {
        const dFocus = Math.hypot(focus.ref.x - rv.x, focus.ref.y - rv.y);
        if (dFocus <= teamRad && (focus.type !== "kai" || kaiVisible)) {
          return { type: focus.type, ref: focus.ref, dist: dFocus };
        }
      }
    }
    return best;
  }

  function findBaseInvader(kaiVisible: boolean): { type: "kai" | "partner"; ref: any; distToStruct: number } | null {
    const st = deps.getState()!;
    const world = deps.getWorld();
    const enemyStructs: { x: number; y: number }[] = [world.RIFT];
    for (let i = 0; i < st.towers.length; i++) {
      const tw = st.towers[i];
      if (tw.team === "enemy" && tw.hp > 0) enemyStructs.push(tw);
    }
    const candidates: { type: "kai" | "partner"; ref: any }[] = [];
    if (kaiVisible && st.kai.respawnTimer <= 0 && st.kai.hp > 0) candidates.push({ type: "kai", ref: st.kai });
    (st.allyPartners || []).forEach((ap: any) => {
      if (ap && ap.respawnTimer <= 0 && ap.hp > 0) candidates.push({ type: "partner", ref: ap });
    });
    let best: { type: "kai" | "partner"; ref: any; distToStruct: number } | null = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = candidates[ci];
      for (let si = 0; si < enemyStructs.length; si++) {
        const s = enemyStructs[si];
        const d = Math.hypot(c.ref.x - s.x, c.ref.y - s.y);
        const radius = si === 0 ? 740 : 540;
        if (d < radius && (!best || d < best.distToStruct)) {
          best = { type: c.type, ref: c.ref, distToStruct: d };
        }
      }
    }
    return best;
  }

  function findObjectiveTarget(rv: RivalHero): { kind: "altar" | "neutral_boss" | "secret" | "neutral"; ref: any; x: number; y: number; dist: number; priority: number } | null {
    const st = deps.getState()! as any;
    const world = deps.getWorld();
    const nb = st.neutralBoss;
    if (nb && nb.altar && nb.altar.active && (!rv.hasSpecialRelic || nb.altar.contested)) {
      const d = Math.hypot(nb.altar.x - rv.x, nb.altar.y - rv.y);
      if (d < 1700) return { kind: "altar", ref: nb.altar, x: nb.altar.x, y: nb.altar.y, dist: d, priority: 1.45 };
    }
    if (nb && nb.hp > 0 && (nb.respawnTimer || 0) <= 0 && rv.hp > rv.maxHp * 0.52) {
      const d = Math.hypot(nb.x - rv.x, nb.y - rv.y);
      if (d < 1150) return { kind: "neutral_boss", ref: nb, x: nb.x, y: nb.y, dist: d, priority: 1.10 };
    }
    const objAdv = world.ADV_DIR ?? (world.HEART.x < world.RIFT.x ? 1 : -1);
    const inContestZone = (ox: number) => objAdv > 0 ? ox >= world.W * 0.36 : ox <= world.W * 0.64;
    const contestSecret = (st.secrets || []).find((sc: any) => !sc.claimed && Math.hypot(sc.x - rv.x, sc.y - rv.y) < 760 && inContestZone(sc.x));
    if (contestSecret && rv.hp > rv.maxHp * 0.50) {
      return { kind: "secret", ref: contestSecret, x: contestSecret.x, y: contestSecret.y, dist: Math.hypot(contestSecret.x - rv.x, contestSecret.y - rv.y), priority: 0.95 };
    }
    const contestNeutral = (st.neutrals || []).find((n: any) => n.respawnTimer <= 0 && n.hp > 0 && Math.hypot(n.x - rv.x, n.y - rv.y) < 680 && inContestZone(n.x));
    if (contestNeutral && rv.hp > rv.maxHp * 0.50) {
      return { kind: "neutral", ref: contestNeutral, x: contestNeutral.x, y: contestNeutral.y, dist: Math.hypot(contestNeutral.x - rv.x, contestNeutral.y - rv.y), priority: 0.82 };
    }
    return null;
  }

  function evaluateRivalFsm(
    rv: RivalHero,
    dt: number,
    opts: {
      forceRetreat: boolean;
      huntTarget: { type: "kai" | "partner"; ref: any; dist: number } | null;
      invader: { type: "kai" | "partner"; ref: any; distToStruct: number } | null;
      objective: { kind: string; ref: any; x: number; y: number; dist: number; priority: number } | null;
    }
  ): RivalAiState {
    const prof = getActiveProfileConfig();
    const role = getRoleWeights(rv.variantKey || "void");
    rv.aiStateTimer = Math.max(0, (rv.aiStateTimer || 0) - dt);

    const recordAiTime = (stKey: RivalAiState): RivalAiState => {
      const gs = deps.getState();
      if (gs && dt > 0 && Number.isFinite(dt)) {
        if (!gs.aiStateTime) gs.aiStateTime = { HUNT: 0, PUSH: 0, OBJECTIVE: 0, DEFEND: 0, RETREAT: 0 };
        gs.aiStateTime[stKey] = (gs.aiStateTime[stKey] || 0) + dt;
      }
      return stKey;
    };

    if (opts.forceRetreat) {
      rv.aiState = "RETREAT";
      rv.aiStateTimer = Math.max(1.5, Math.min(2.0, prof.stickiness));
      rv.aiTargetKind = "rift";
      return recordAiTime("RETREAT");
    }

    const cur = rv.aiState as RivalAiState | undefined;
    const isCurrentValid =
      cur === "HUNT" ? Boolean(opts.huntTarget) :
      cur === "DEFEND" ? Boolean(opts.invader) :
      cur === "OBJECTIVE" ? Boolean(opts.objective) :
      cur === "PUSH";

    if (cur && cur !== "RETREAT" && rv.aiStateTimer > 0 && isCurrentValid) {
      return recordAiTime(cur);
    }

    const enemyPlan = (deps.getState() as any)?.squadPlan?.enemy;
    const isRallyMember = Boolean(enemyPlan && Array.isArray(enemyPlan.objectiveRallyIds) && enemyPlan.objectiveRallyIds.includes(rv.id));
    const hasDefenderRoster = Boolean(enemyPlan && Array.isArray(enemyPlan.defenderIds) && enemyPlan.defenderIds.length > 0);
    const isDesignatedDefender = !hasDefenderRoster || enemyPlan.defenderIds.includes(rv.id);
    const peelBonus = (enemyPlan && enemyPlan.peelBoostByRivalId && enemyPlan.peelBoostByRivalId[rv.id]) ? enemyPlan.peelBoostByRivalId[rv.id].boost : 0;

    const scores: Record<"HUNT" | "PUSH" | "OBJECTIVE" | "DEFEND", number> = {
      PUSH: 1.0 * role.push * prof.pushBias,
      HUNT: opts.huntTarget
        ? (1.28 + Math.max(0, 1 - opts.huntTarget.dist / prof.huntRadius) * 0.55 + peelBonus) * role.hunt * prof.huntBias
        : -1,
      DEFEND: opts.invader
        ? (1.42 + (opts.invader.distToStruct < 360 ? 0.45 : 0)) * role.defend * prof.defendBias * (isDesignatedDefender ? 1.0 : 0.48)
        : -1,
      OBJECTIVE: opts.objective
        ? (1.15 * opts.objective.priority + (isRallyMember ? 0.55 : 0)) * role.objective * prof.objectiveBias
        : -1,
    };

    let best: RivalAiState = "PUSH";
    let bestScore = scores.PUSH;
    (["DEFEND", "OBJECTIVE", "HUNT"] as const).forEach((stKey) => {
      if (scores[stKey] > bestScore) {
        bestScore = scores[stKey];
        best = stKey;
      }
    });

    rv.aiState = best;
    rv.aiStateTimer = Math.max(1.5, Math.min(2.0, prof.stickiness));
    return recordAiTime(best);
  }

  function applyRivalDamageToAllyStructure(rv: RivalHero, structRef: any, kind: "tower" | "heart", rawDmg: number) {
    if (!Number.isFinite(rawDmg) || rawDmg <= 0 || !structRef) return;
    const st = deps.getState()!;
    if (kind === "tower") {
      const locked = structRef.requires ? st.towers.some((t) => t.id === structRef.requires && t.hp > 0) : false;
      if (locked) return;
      const hasCover = hasEnemyMinionCover(structRef.x, structRef.y, 315);
      const effDmg = Math.max(1, Math.round(rawDmg * (hasCover ? 1.0 : 0.35)));
      const prevHp = structRef.hp;
      applyShieldedDamage(structRef, effDmg);
      if (prevHp > 0 && structRef.hp <= 0) {
        if (structRef.team === "ally" && typeof (st as any)._allyTowersAlive === "number") (st as any)._allyTowersAlive = Math.max(0, (st as any)._allyTowersAlive - 1);
        if (structRef.team === "enemy" && typeof (st as any)._enemyTowersAlive === "number") (st as any)._enemyTowersAlive = Math.max(0, (st as any)._enemyTowersAlive - 1);
        awardNearbyRivalsXp(structRef.x, structRef.y, 165, rv, 110);
      }
    } else if (kind === "heart") {
      const heartLocked = st.towers.some((t) => t.team === "ally" && t.hp > 0);
      if (heartLocked) return;
      const hasCover = hasEnemyMinionCover(structRef.x, structRef.y, 315);
      const effDmg = Math.max(1, Math.round(rawDmg * (hasCover ? 1.0 : 0.35)));
      st.heart.hp = Math.max(0, st.heart.hp - effDmg);
      if (st.heart.hp <= 0 && typeof deps.finishMatch === "function") {
        deps.finishMatch(false);
      }
    }
  }

  function updateParallelRival(rv: RivalHero | null, dt: number) {
    if (!rv) return;
    const k = deps.getState()!.kai;
    const diff = getDiff();
    rv.animT += dt;
    const pChronoTick = (rv.statuses && rv.statuses.chrono) ? 0.7 : 1.0;
    rv.atkCd = Math.max(0, rv.atkCd - dt * pChronoTick);
    rv.s1Cd = Math.max(0, rv.s1Cd - dt * pChronoTick);
    rv.s2Cd = Math.max(0, rv.s2Cd - dt * pChronoTick);
    rv.ultCd = Math.max(0, rv.ultCd - dt * pChronoTick);
    rv.freezeImmuneTimer = Math.max(0, (rv.freezeImmuneTimer || 0) - dt);
    rv.ccImmuneTimer = Math.max(0, (rv.ccImmuneTimer || 0) - dt);
    rv.reactionCd = Math.max(0, (rv.reactionCd || 0) - dt);
    rv.flashTimer = Math.max(0, rv.flashTimer - dt);
    rv.slowTimer = Math.max(0, rv.slowTimer - dt);
    rv.stunTimer = Math.max(0, (rv.stunTimer || 0) - dt);
    rv.attackAnimT = Math.max(0, rv.attackAnimT - dt);
    rv.castAnimT = Math.max(0, rv.castAnimT - dt);
    rv.ultAnimT = Math.max(0, rv.ultAnimT - dt);
    rv.hitAnimT = Math.max(0, rv.hitAnimT - dt);
    rv.stealthRevealT = Math.max(0, rv.stealthRevealT - dt);
    const stShR = deps.getState()!;
    const aTwR = (stShR.towers || []).filter((tw) => tw && tw.team === "ally" && tw.hp > 0).length;
    const eTwR = (stShR.towers || []).filter((tw) => tw && tw.team === "enemy" && tw.hp > 0).length;
    const rAura = computeTowerDeficitAura(aTwR, eTwR);
    rv.shards += 1.8 * rAura.enemyPassiveShardMult * dt;

    if (rv.respawnTimer > 0) {
      rv.respawnTimer -= dt;
      if (rv.respawnTimer <= 0) {
        const isSanctuaryRv = Boolean((rv as any).isSanctuaryHero);
        const nextKey = rv.nextVariantKey || rv.variantKey;
        const pk = isSanctuaryRv ? null : (PARALLEL_KINGS[nextKey] || PARALLEL_KINGS.frost);
        const hpScale = rv.hpScale || 1.0;
        const laneSign = rv.laneSign || 1;
        const lvlScale = Math.max(0, rv.level - 1);
        const _rAdv = (deps.getWorld() as any).aiAdvantage;
        const _hpAdv = (_rAdv && _rAdv.enabled) ? (_rAdv.hpMult || 1.0) : 1.0;
        const _atkAdv = (_rAdv && _rAdv.enabled) ? (_rAdv.atkMult || 1.0) : 1.0;
        if (isSanctuaryRv) {
          rv.nextVariantKey = null;
          (rv as any)._voidModeSanctuaryBuffed = false;
          const sHpMult = rv.variantKey === "ironwood" ? 1.24 : rv.variantKey === "sunpetal" ? 0.92 : 1.0;
          const sAtkMult = rv.variantKey === "sunpetal" ? 1.14 : rv.variantKey === "ironwood" ? 0.94 : 1.04;
          rv.baseMaxHp = Math.round((1320 * sHpMult + lvlScale * 125) * diff.multHp * hpScale * _hpAdv);
          rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * deps.getAiHpMult()));
          rv.atk = Math.round((44 * sAtkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * _atkAdv);
        } else if (pk) {
          rv.variantKey = pk.key;
          rv.imgKey = pk.imgKey;
          rv.color = pk.color;
          rv.aura = pk.aura;
          rv.laneOffsetY = pk.laneOffsetY * laneSign;
          rv.speed = pk.speed;
          rv.nextVariantKey = null;
          rv.baseMaxHp = Math.round((1320 * pk.hpMult + lvlScale * 125) * diff.multHp * hpScale * _hpAdv);
          rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * deps.getAiHpMult()));
          rv.atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * _atkAdv);
        }
        // v8.38.1 (H2): Re-apply owned counter-relics and Heart of Sanctuary after base respawn recalculation
        const counterRelicCatalog = (window as any).KaiMLBB?.RIVAL_COUNTER_RELICS || [];
        if (Array.isArray(rv.relics) && rv.relics.length && counterRelicCatalog.length) {
          for (let ri = 0; ri < rv.relics.length; ri++) {
            const relicDef = counterRelicCatalog.find((r: any) => r && r.id === rv.relics[ri]);
            if (relicDef && typeof relicDef.apply === "function") {
              const preMax = rv.maxHp;
              relicDef.apply(rv);
              const hpDelta = rv.maxHp - preMax;
              if (hpDelta > 0) {
                rv.baseMaxHp = (rv.baseMaxHp || preMax) + hpDelta;
                rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * deps.getAiHpMult()));
              }
            }
          }
        }
        if (rv.hasSpecialRelic) {
          SPECIAL_BOSS_RELIC.apply(rv);
        }
        rv.hp = rv.maxHp;
        rv.mp = rv.maxMp;
        rv.x = deps.getWorld().RIFT.x - 280 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1));
        rv.y = clamp(deps.getWorld().LANE_Y + rv.laneOffsetY, 260, deps.getWorld().H - 220);
        rv.statuses = {};
        rv.slowTimer = 0; rv.stunTimer = 0; rv.dashTimer = 0; rv.recallTimer = 0; rv.retreating = false;
        rv.aiState = "PUSH"; rv.aiStateTimer = 0;
        rivalBuyCounterRelic(rv);
        addShockwave(rv.x, rv.y, 150, rv.color);
        const arriveName = isSanctuaryRv
          ? (((rv as any).name && ((rv as any).name[deps.getLang()] || (rv as any).name.en)) || rv.variantKey)
          : (pk ? pk.name[deps.getLang()] : rv.variantKey);
        const arriveKey = isSanctuaryRv ? rv.variantKey : (pk ? pk.key : rv.variantKey);
        showAnnouncer(`${t("annParallelArrive")} ${arriveName}`);
        AUDIO.sfx(`${arriveKey}_arrive`);
        showBossIntroBanner(arriveKey);
      }
      return;
    }

    const atRift = Math.hypot(rv.x - deps.getWorld().RIFT.x, rv.y - deps.getWorld().RIFT.y) < 300;
    rv.mp = Math.min(rv.maxMp, rv.mp + (atRift ? 72 : rv.mpRegen) * dt);
    if (atRift) {
      const rHealMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
      rv.hp = Math.min(rv.maxHp, rv.hp + 155 * rHealMult * dt);
      cleanseStatuses(rv);
      rivalBuyCounterRelic(rv);
    }

    rv.inBush = isPointInBush(rv.x, rv.y);
    if (rv.stunTimer > 0 || (rv.statuses && rv.statuses.freeze)) { rv.vx = 0; rv.vy = 0; rv.dashTimer = 0; rv.recallTimer = 0; return; }
    const rvSilenced = Boolean(rv.statuses && rv.statuses.silence);

    if (rv.dashTimer > 0) {
      rv.dashTimer -= dt;
      rv.x += rv.dashVx * dt;
      rv.y += rv.dashVy * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, true, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = clamp(rv.x, 180, deps.getWorld().W - 180);
        rv.y = clamp(rv.y, 220, deps.getWorld().H - 180);
      }
      if (Math.random() < 0.65) {
        deps.getState()!.afterimages.push({ kind: "parallel", imgKey: rv.imgKey, x: rv.x, y: rv.y, facing: rv.facing, life: 0.24, maxLife: 0.24 });
      }
      if (k.respawnTimer <= 0 && Math.hypot(k.x - rv.x, k.y - rv.y) < 62 && rv.atkCd <= 0) {
        rv.atkCd = 0.45;
        applyDamageToKai(Math.round(rv.atk * 1.15), true, rv);
        if (rv.variantKey === "solar") applyStatus(k, "burn", 3.5, rv.atk * 0.26, false);
        addShockwave(k.x, k.y, 70, rv.color);
      }
      return;
    }

    const profP = getActiveProfileConfig();
    const hpPct = rv.hp / Math.max(1, rv.maxHp);
    const mpPct = rv.mp / Math.max(1, rv.maxMp || 145);
    if (hpPct < profP.retreatHp || (mpPct < 0.16 && hpPct < 0.65)) rv.retreating = true;
    else if (hpPct > 0.72 && mpPct > 0.55) rv.retreating = false;

    if (rv.retreating) {
      evaluateRivalFsm(rv, dt, { forceRetreat: true, huntTarget: null, invader: null, objective: null });
      const distRiftP = Math.hypot(deps.getWorld().RIFT.x - rv.x, deps.getWorld().LANE_Y - rv.y);
      const nearThreatP = (k.respawnTimer <= 0 && Math.hypot(k.x - rv.x, k.y - rv.y) < 360) ||
        (deps.getState()!.allyPartners || []).some((ap: any) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - rv.x, ap.y - rv.y) < 360);
      if ((rv.recallTimer || 0) > 0) {
        if ((rv.hitAnimT || 0) > 0 || nearThreatP) {
          rv.recallTimer = 0;
        } else {
          rv.vx = 0; rv.vy = 0;
          rv.recallTimer -= dt;
          if (rv.recallTimer <= 0) {
            rv.x = deps.getWorld().RIFT.x - 140 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1));
            rv.y = deps.getWorld().LANE_Y + (rv.laneOffsetY || 0) * 0.4;
            rv.hp = rv.maxHp; rv.mp = rv.maxMp; rv.retreating = false;
            addShockwave(rv.x, rv.y, 95, "#a855f7");
            spawnParticles(rv.x, rv.y, "#c084fc", 14);
          }
          return;
        }
      } else if (distRiftP > 700 && !nearThreatP && (rv.hitAnimT || 0) <= 0) {
        rv.recallTimer = 3.2;
        rv.vx = 0; rv.vy = 0;
        return;
      }
      const tx = deps.getWorld().RIFT.x - 180 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1)), ty = deps.getWorld().LANE_Y + rv.laneOffsetY * 0.5;
      const steerR = TERRAIN ? TERRAIN.steerAroundObstacles(rv, tx, ty) : { x: tx, y: ty };
      const d = Math.hypot(steerR.x - rv.x, steerR.y - rv.y) || 1;
      const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.75 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.65 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
      rv.vx = ((steerR.x - rv.x) / d) * spd;
      rv.vy = ((steerR.y - rv.y) / d) * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = clamp(rv.x, 180, deps.getWorld().W - 180);
        rv.y = clamp(rv.y, 220, deps.getWorld().H - 180);
      }
      rv.facing = rv.vx >= 0 ? 1 : -1;
      return;
    }

    const kaiVisible = k.respawnTimer <= 0 && !isKaiHiddenFromRival();
    const dKai = kaiVisible ? Math.hypot(k.x - rv.x, k.y - rv.y) : 9999;
    const isArtillery = rv.variantKey === "clockwork" || rv.variantKey === "phantom";
    const idealDist = rv.variantKey === "clockwork" ? 310 : (rv.variantKey === "phantom" ? 260 : 145);

    const huntTargetP = findBestHuntHero(rv, kaiVisible, profP.huntRadius);
    const invaderP = findBaseInvader(kaiVisible);
    const objTargetP = findObjectiveTarget(rv);
    const parState = evaluateRivalFsm(rv, dt, {
      forceRetreat: false,
      huntTarget: huntTargetP,
      invader: invaderP,
      objective: objTargetP,
    });

    const _pAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1);
    let tx = deps.getWorld().HEART.x + 260 * _pAdv, ty = deps.getWorld().LANE_Y + rv.laneOffsetY;
    let targetUnit: any = null;
    if (parState === "DEFEND" && invaderP) {
      const inv = invaderP.ref;
      tx = inv.x + (inv.x < rv.x ? idealDist * 0.65 : -idealDist * 0.65);
      ty = clamp(inv.y + rv.laneOffsetY * 0.35, 250, deps.getWorld().H - 210);
      targetUnit = inv;
      rv.aiTargetKind = invaderP.type;
    } else if (parState === "OBJECTIVE" && objTargetP) {
      tx = objTargetP.x + (objTargetP.kind === "altar" ? 0 : 65 * _pAdv);
      ty = clamp(objTargetP.y, 240, deps.getWorld().H - 200);
      if (objTargetP.kind !== "altar") targetUnit = objTargetP.ref;
      rv.aiTargetKind = objTargetP.kind;
    } else if (parState === "HUNT" && huntTargetP) {
      const ht = huntTargetP.ref;
      const flankOff = (deps.getState() as any)?.squadPlan?.enemy?.flankOffsetsByRivalId?.[rv.id] || 0;
      const baseAng = Math.atan2(rv.y - ht.y, rv.x - ht.x) + flankOff;
      tx = clamp(ht.x + Math.cos(baseAng) * (idealDist * 0.78), 200, deps.getWorld().W - 200);
      ty = clamp(ht.y + Math.sin(baseAng) * (idealDist * 0.78), 250, deps.getWorld().H - 210);
      targetUnit = ht;
      rv.aiTargetKind = huntTargetP.type;
    } else {
      rv.aiTargetKind = "lane";
      const stP = deps.getState()!;
      const allyTowersAliveP = stP.towers.some((tw) => tw.team === "ally" && tw.hp > 0);
      let nearAlly: any = null, bestAllySq = 620 * 620;
      const alliesR = stP.allies;
      for (let ai = 0; ai < alliesR.length; ai++) {
        const al = alliesR[ai];
        const dSq = (al.x - rv.x) * (al.x - rv.x) + (al.y - rv.y) * (al.y - rv.y);
        if (dSq < bestAllySq) { bestAllySq = dSq; nearAlly = al; }
      }
      if (nearAlly) {
        tx = nearAlly.x + 85 * _pAdv; ty = nearAlly.y + rv.laneOffsetY * 0.45;
        targetUnit = nearAlly;
      } else if (!allyTowersAliveP && stP.heart && stP.heart.hp > 0) {
        tx = stP.heart.x + 125 * _pAdv; ty = stP.heart.y + rv.laneOffsetY * 0.25;
        targetUnit = stP.heart;
        rv.aiTargetKind = "heart";
      } else {
        const openAllyTower = stP.towers.find((tw) => tw.team === "ally" && tw.hp > 0 && (!tw.requires || !stP.towers.some((ot) => ot.id === tw.requires && ot.hp > 0)));
        if (openAllyTower) {
          tx = openAllyTower.x + 160 * _pAdv; ty = clamp(openAllyTower.y + rv.laneOffsetY * 0.25, 250, deps.getWorld().H - 210);
          targetUnit = openAllyTower;
          rv.aiTargetKind = "tower";
        } else if (stP.rival && stP.rival.respawnTimer <= 0) {
          tx = clamp(stP.rival.x + (isArtillery ? 110 : -40) * _pAdv, 260, deps.getWorld().W - 260);
          ty = clamp(stP.rival.y + rv.laneOffsetY, 250, deps.getWorld().H - 210);
        }
      }
    }

    const dangerTower = deps.getState()!.towers.find((tw) => tw.team === "ally" && tw.hp > 0 && Math.hypot(rv.x - tw.x, rv.y - tw.y) < tw.range + 40);
    const hasWaveCover = deps.getState()!.enemies.some((e) => !e.isColossus && dangerTower && Math.hypot(e.x - dangerTower.x, e.y - dangerTower.y) < dangerTower.range);
    if (dangerTower && !hasWaveCover) {
      const stageX = dangerTower.x + (dangerTower.range + 92) * _pAdv;
      const incomingWave = deps.getState()!.enemies.find((e) => !e.isColossus && ((e.x - dangerTower.x) * _pAdv) > dangerTower.range && ((e.x - stageX) * _pAdv) < 420);
      tx = _pAdv > 0
        ? Math.max(tx, incomingWave ? Math.max(stageX, incomingWave.x + 28) : stageX)
        : Math.min(tx, incomingWave ? Math.min(stageX, incomingWave.x - 28) : stageX);
      const tPatrol = (deps.getState()!.time || 0) * 1.9 + (rv.id || 1) * 1.3;
      ty = clamp(dangerTower.y + Math.sin(tPatrol) * 115, 250, deps.getWorld().H - 210);
    }

    const steerP = TERRAIN ? TERRAIN.steerAroundObstacles(rv, tx, ty) : { x: tx, y: ty };
    const dx = steerP.x - rv.x, dy = steerP.y - rv.y;
    const dist = Math.hypot(dx, dy);
    const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.75 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.65 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
    if (dist > 24) {
      const prevPx = rv.x, prevPy = rv.y;
      let mvX = dx / dist, mvY = dy / dist;
      if ((rv._stuckT || 0) > 0.35) {
        const flipPhase = Math.floor((deps.getState()!.time || 0) / 0.9) % 2 === 0 ? 1 : -1;
        const sgn = (((rv.id || 1) % 2 === 0) ? 1 : -1) * flipPhase;
        mvX = -dy / dist * sgn;
        mvY = dx / dist * sgn;
      }
      rv.vx = mvX * spd;
      rv.vy = mvY * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = clamp(rv.x, 180, deps.getWorld().W - 180);
        rv.y = clamp(rv.y, 220, deps.getWorld().H - 180);
      }
      if (Math.hypot(rv.x - prevPx, rv.y - prevPy) < spd * dt * 0.18) {
        rv._stuckT = Math.min(1.2, (rv._stuckT || 0) + dt);
      } else {
        rv._stuckT = Math.max(0, (rv._stuckT || 0) - dt * 2.0);
      }
      rv.facing = (targetUnit ? targetUnit.x - rv.x : rv.vx) >= 0 ? 1 : -1;
    } else {
      rv.vx = 0; rv.vy = 0;
      if (TERRAIN && (rv.terrainCurrVx || rv.terrainCurrVy)) {
        rv.x += (rv.terrainCurrVx || 0) * dt;
        rv.y += (rv.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      }
      if (targetUnit) rv.facing = targetUnit.x >= rv.x ? 1 : -1;
    }

    const aimX = targetUnit ? targetUnit.x : k.x;
    const aimY = targetUnit ? targetUnit.y : k.y;
    const aimAng = Math.atan2(aimY - rv.y, aimX - rv.x);
    const aimDist = targetUnit ? Math.hypot(aimX - rv.x, aimY - rv.y) : 9999;
    const aimWallBlocked = Boolean(TERRAIN && targetUnit && TERRAIN.isBlockedByWall(rv.x, rv.y, aimX, aimY));
    const kaiWallBlocked = Boolean(TERRAIN && kaiVisible && TERRAIN.isBlockedByWall(rv.x, rv.y, k.x, k.y));
    const rvCdMult = rv.cdMult || 1;
    const pS1Cost = RIVAL_MANA_COST?.s1 ?? 40;
    const pS2Cost = RIVAL_MANA_COST?.s2 ?? 45;
    const pUltCost = RIVAL_MANA_COST?.ult ?? 85;

    if (!rvSilenced && !aimWallBlocked && rv.s1Cd <= 0 && rv.mp >= pS1Cost && targetUnit && aimDist < (isArtillery ? 520 : 380)) {
      rv.mp -= pS1Cost;
      rv.s1Cd = (isArtillery ? 6.2 : 5.6) * diff.cdMult * rvCdMult;
      rv.castAnimT = 0.34;
      rv.stealthRevealT = 1.2;
      if (rv.variantKey === "frost") {
        [-0.24, 0, 0.24].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 0,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 520, vy: Math.sin(aimAng + off) * 520,
            r: 13, dmg: Math.round(rv.atk * 0.92), life: 0.95,
            color: "#38bdf8", slowOnHit: 2.2, statusType: "chill",
            kingProjStyle: "frost", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      } else if (rv.variantKey === "clockwork") {
        [-0.14, 0.14].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 480, vy: Math.sin(aimAng + off) * 480,
            r: 16, dmg: Math.round(rv.atk * 1.15), life: 1.25,
            color: "#10b981", statusType: "chrono",
            kingProjStyle: "clockwork", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      } else if (rv.variantKey === "phantom") {
        [-0.2, 0.2].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 465, vy: Math.sin(aimAng + off) * 465,
            r: 14, dmg: Math.round(rv.atk * 1.0), life: 1.15,
            color: "#d946ef", slowOnHit: 1.8, statusType: "poison",
            kingProjStyle: "phantom", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      } else if (rv.variantKey === "venom") {
        [-0.22, 0, 0.22].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 500, vy: Math.sin(aimAng + off) * 500,
            r: 13, dmg: Math.round(rv.atk * 0.90), life: 1.05,
            color: "#84cc16", slowOnHit: 1.6, statusType: "poison",
            kingProjStyle: "venom", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      } else if (rv.variantKey === "storm") {
        [-0.12, 0.12].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 2,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 580, vy: Math.sin(aimAng + off) * 580,
            r: 12, dmg: Math.round(rv.atk * 1.06), life: 0.98,
            color: "#eab308", statusType: "chrono",
            kingProjStyle: "storm", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      } else {
        [-0.16, 0.16].forEach(off => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 2,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 540, vy: Math.sin(aimAng + off) * 540,
            r: 15, dmg: Math.round(rv.atk * 1.05), life: 0.9,
            color: "#f97316", statusType: "burn",
            kingProjStyle: "solar", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      }
      AUDIO.sfx("s1");
    }

    if (!rvSilenced && !kaiWallBlocked && rv.s2Cd <= 0 && rv.mp >= pS2Cost && kaiVisible && dKai < 460) {
      rv.mp -= pS2Cost;
      rv.s2Cd = 9.5 * diff.cdMult * rvCdMult;
      rv.castAnimT = 0.36;
      rv.stealthRevealT = 1.2;
      if (rv.variantKey === "frost") {
        const flankAng = aimAng + (Math.random() < 0.5 ? 1.1 : -1.1);
        rv.x = clamp(k.x + Math.cos(flankAng) * 125, 180, deps.getWorld().W - 180);
        rv.y = clamp(k.y + Math.sin(flankAng) * 105, 220, deps.getWorld().H - 180);
        if (TERRAIN) TERRAIN.resolveObstacles(rv, true, deps.getWorld().W, deps.getWorld().H);
        addShockwave(rv.x, rv.y, 130, "#38bdf8");
        spawnParticles(rv.x, rv.y, "#7dd3fc", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 145) {
          applyDamageToKai(Math.round(rv.atk * 1.1), true, rv);
          const fInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
          k.slowTimer = Math.max(k.slowTimer || 0, fInWater ? 2.2 * 1.3 : 2.2);
          applyStatus(k, "chill", 3.5, 0, false, 2);
          if (fInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
        }
      } else if (rv.variantKey === "clockwork") {
        const healSelf = Math.round(rv.maxHp * 0.14);
        rv.hp = Math.min(rv.maxHp, rv.hp + healSelf);
        addShockwave(rv.x, rv.y, 120, "#10b981");
        addPopup(rv.x, rv.y - 44, `+${healSelf} HP`, "#34d399");
        const nearAllies = (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3])
          .filter((allyB) => allyB && allyB !== rv && allyB.respawnTimer <= 0 && Math.hypot(allyB.x - rv.x, allyB.y - rv.y) <= 420)
          .sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))
          .slice(0, 2);
        nearAllies.forEach((allyB) => {
          const healAlly = Math.round(allyB.maxHp * 0.10);
          allyB.hp = Math.min(allyB.maxHp, allyB.hp + healAlly);
          addShockwave(allyB.x, allyB.y, 120, "#10b981");
          addPopup(allyB.x, allyB.y - 44, `+${healAlly} HP`, "#34d399");
        });
      } else if (rv.variantKey === "phantom") {
        const lowAlly = (deps.getState()!.enemyHeroes || [rv]).filter((b) => b && b.respawnTimer <= 0).sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))[0] || rv;
        const healP = Math.round(lowAlly.maxHp * 0.16);
        lowAlly.hp = Math.min(lowAlly.maxHp, lowAlly.hp + healP);
        addShockwave(lowAlly.x, lowAlly.y, 130, "#d946ef");
        addPopup(lowAlly.x, lowAlly.y - 48, `${t("popPhantomMend")} +${healP}`, "#f5d0fe");
      } else if (rv.variantKey === "venom") {
        rv.x = clamp(k.x + Math.cos(aimAng + Math.PI) * 110, 180, deps.getWorld().W - 180);
        rv.y = clamp(k.y + Math.sin(aimAng + Math.PI) * 110, 220, deps.getWorld().H - 180);
        if (TERRAIN) TERRAIN.resolveObstacles(rv, true, deps.getWorld().W, deps.getWorld().H);
        addShockwave(rv.x, rv.y, 130, "#84cc16");
        spawnParticles(rv.x, rv.y, "#a3e635", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 145) {
          applyDamageToKai(Math.round(rv.atk * 1.05), true, rv);
          applyStatus(k, "bleed", 3.5, rv.atk * 0.25, false);
        }
        const vHeal = Math.round(rv.maxHp * 0.12);
        rv.hp = Math.min(rv.maxHp, rv.hp + vHeal);
        addPopup(rv.x, rv.y - 46, t("popVenomLeap"), "#bef264");
      } else if (rv.variantKey === "storm") {
        const flankAng = aimAng + (Math.random() < 0.5 ? 1.25 : -1.25);
        rv.x = clamp(k.x + Math.cos(flankAng) * 125, 180, deps.getWorld().W - 180);
        rv.y = clamp(k.y + Math.sin(flankAng) * 125, 220, deps.getWorld().H - 180);
        if (TERRAIN) TERRAIN.resolveObstacles(rv, true, deps.getWorld().W, deps.getWorld().H);
        addShockwave(rv.x, rv.y, 135, "#eab308");
        spawnParticles(rv.x, rv.y, "#fef08a", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 148) {
          applyDamageToKai(Math.round(rv.atk * 1.12), true, rv);
          applyStatus(k, "chrono", 2.5, 0, false);
        }
        addPopup(rv.x, rv.y - 46, t("popStormBlink"), "#fef08a");
      } else {
        rv.dashTimer = 0.34;
        rv.dashVx = Math.cos(aimAng) * 690;
        rv.dashVy = Math.sin(aimAng) * 690;
        rv.facing = rv.dashVx >= 0 ? 1 : -1;
        addShockwave(rv.x, rv.y, 95, "#f97316");
      }
      AUDIO.sfx("s2");
    }

    if (!rvSilenced && !kaiWallBlocked && rv.ultCd <= 0 && rv.mp >= pUltCost && kaiVisible && dKai < (isArtillery ? 500 : 260)) {
      rv.mp -= pUltCost;
      rv.ultCd = 20.0 * diff.cdMult * rvCdMult;
      rv.ultAnimT = 0.58;
      rv.stealthRevealT = 1.6;
      deps.getState()!._lastClashBoss = rv;
      showUltComicBanner(rv.variantKey);
      if (rv.variantKey === "frost") {
        deps.getState()!.telegraphs.push({
          x: rv.x, y: rv.y, r: 215, t: 0.78, maxT: 0.78,
          dmg: Math.round(rv.atk * 1.95), color: "#38bdf8", kind: "frost",
          fromRival: true, fromRivalRef: rv, slowOnHit: 2.8, statusType: "chill", statusStacks: 2, hitsAllies: true
        });
      } else if (rv.variantKey === "clockwork") {
        deps.getState()!.telegraphs.push({
          x: rv.x, y: rv.y, r: 140, aimAng, t: 0.70, maxT: 0.70,
          dmg: Math.round(rv.atk * 1.25), color: "#10b981", kind: "clockwork",
          fromRival: true, fromRivalRef: rv, spawnVolley: true, statusType: "chrono"
        });
      } else if (rv.variantKey === "phantom") {
        deps.getState()!.telegraphs.push({
          x: k.x, y: k.y, r: 160, t: 0.85, maxT: 0.85,
          dmg: Math.round(rv.atk * 1.7), color: "#d946ef", kind: "void",
          fromRival: true, fromRivalRef: rv, slowOnHit: 2.2, statusType: "poison", statusSilence: 1.0, hitsAllies: true
        });
      } else if (rv.variantKey === "venom") {
        deps.getState()!.telegraphs.push({
          x: k.x, y: k.y, r: 195, t: 0.78, maxT: 0.78,
          dmg: Math.round(rv.atk * 1.78), color: "#84cc16", kind: "venom",
          fromRival: true, fromRivalRef: rv, statusType: "poison", statusStacks: 2, statusShred: 4.5, hitsAllies: true
        });
      } else if (rv.variantKey === "storm") {
        [0, 1, 2].forEach(idx => {
          const angOff = idx * 2.09 + Math.random() * 0.35;
          const distOff = idx === 0 ? 0 : 115;
          deps.getState()!.telegraphs.push({
            x: clamp(k.x + Math.cos(angOff) * distOff, 140, deps.getWorld().W - 140),
            y: clamp(k.y + Math.sin(angOff) * distOff, 180, deps.getWorld().H - 160),
            r: 100, t: 0.62 + idx * 0.16, maxT: 0.62 + idx * 0.16,
            dmg: Math.round(rv.atk * 1.72), color: "#eab308", kind: "storm",
            fromRival: true, fromRivalRef: rv, statusType: "chrono", statusSilence: 0.85, hitsAllies: true
          });
        });
        AUDIO.sfx("storm_ult");
      } else {
        [0, 1, 2].forEach(idx => {
          const angOff = idx * 2.1 + Math.random() * 0.4;
          const distOff = idx === 0 ? 0 : 120;
          deps.getState()!.telegraphs.push({
            x: clamp(k.x + Math.cos(angOff) * distOff, 140, deps.getWorld().W - 140),
            y: clamp(k.y + Math.sin(angOff) * distOff, 180, deps.getWorld().H - 160),
            r: 105, t: 0.72 + idx * 0.16, maxT: 0.72 + idx * 0.16,
            dmg: Math.round(rv.atk * 1.65), color: "#f97316", kind: "solar",
            fromRival: true, fromRivalRef: rv, statusType: "burn", hitsAllies: true
          });
        });
      }
      AUDIO.sfx("void_ult");
    }

    if (!aimWallBlocked && rv.atkCd <= 0 && targetUnit && aimDist < (isArtillery ? 360 : 120)) {
      rv.atkCd = 1.05 * diff.cdMult * rvCdMult;
      rv.attackAnimT = 0.26;
      rv.stealthRevealT = 1.1;
      if (isArtillery) {
        if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
          fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
          x: rv.x, y: rv.y,
          vx: Math.cos(aimAng) * 490, vy: Math.sin(aimAng) * 490,
          r: 12, dmg: rv.atk, life: 0.9, color: rv.color,
          kingProjStyle: rv.variantKey || "clockwork", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
        });
      } else {
        if (targetUnit === k) {
          applyDamageToKai(rv.atk, true, rv);
        } else if (targetUnit.isPartner) {
          applyDamageToAllyPartner(targetUnit, rv.atk);
        } else if (targetUnit === deps.getState()!.heart) {
          applyRivalDamageToAllyStructure(rv, targetUnit, "heart", rv.atk);
        } else if (deps.getState()!.towers.includes(targetUnit)) {
          applyRivalDamageToAllyStructure(rv, targetUnit, "tower", rv.atk);
        } else if (targetUnit === (deps.getState() as any).neutralBoss) {
          damageTarget({ type: "neutral_boss", ref: targetUnit }, rv.atk, false, "melee", true, rv);
        } else if (deps.getState()!.neutrals.includes(targetUnit)) {
          damageTarget({ type: "neutral", ref: targetUnit }, rv.atk, false, "melee", true, rv);
        } else if (deps.getState()!.secrets.includes(targetUnit)) {
          damageTarget({ type: "secret", ref: targetUnit }, rv.atk, false, "melee", true, rv);
        } else {
          targetUnit.hp -= rv.atk;
          if (targetUnit.hp <= 0) {
            const aIdx = deps.getState()!.allies.indexOf(targetUnit);
            if (aIdx !== -1) deps.getState()!.allies.splice(aIdx, 1);
            rv.shards += 15;
            awardNearbyRivalsXp(targetUnit.x, targetUnit.y, 40, rv, 22);
          }
        }
        spawnParticles(targetUnit.x, targetUnit.y, rv.color, 6);
      }
    }
  }

  function updateRivalHero(dt: number) {
    const rv = deps.getState()!.rival;
    const k = deps.getState()!.kai;
    const diff = getDiff();
    rv.animT += dt;
    const pChronoTick = (rv.statuses && rv.statuses.chrono) ? 0.7 : 1.0;
    rv.atkCd = Math.max(0, rv.atkCd - dt * pChronoTick);
    rv.s1Cd = Math.max(0, rv.s1Cd - dt * pChronoTick);
    rv.s2Cd = Math.max(0, rv.s2Cd - dt * pChronoTick);
    rv.ultCd = Math.max(0, rv.ultCd - dt * pChronoTick);
    rv.freezeImmuneTimer = Math.max(0, (rv.freezeImmuneTimer || 0) - dt);
    rv.ccImmuneTimer = Math.max(0, (rv.ccImmuneTimer || 0) - dt);
    rv.reactionCd = Math.max(0, (rv.reactionCd || 0) - dt);
    rv.slowTimer = Math.max(0, rv.slowTimer - dt);
    rv.stunTimer = Math.max(0, (rv.stunTimer || 0) - dt);
    rv.flashTimer = Math.max(0, rv.flashTimer - dt);
    rv.attackAnimT = Math.max(0, (rv.attackAnimT || 0) - dt);
    rv.castAnimT = Math.max(0, (rv.castAnimT || 0) - dt);
    rv.ultAnimT = Math.max(0, (rv.ultAnimT || 0) - dt);
    rv.hitAnimT = Math.max(0, (rv.hitAnimT || 0) - dt);
    rv.shards += 2.1 * dt;

    if (rv.respawnTimer > 0) {
      rv.respawnTimer -= dt;
      rv.recallTimer = 0;
      if (rv.respawnTimer <= 0) {
        rv.hp = rv.maxHp;
        rv.mp = rv.maxMp;
        rv.x = deps.getWorld().RIFT.x - 180 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1)); rv.y = deps.getWorld().LANE_Y;
        rv.retreating = false;
        rv.statuses = {};
        rv.dashTimer = 0;
        rv.slowTimer = 0;
        rv.stunTimer = 0;
        rv.aiState = "PUSH"; rv.aiStateTimer = 0;
        rivalBuyCounterRelic(rv);
        addPopup(rv.x, rv.y - 42, t("rivalBack"), "#f472b6");
        AUDIO.sfx("warn");
      }
      return;
    }

    if (rv.stunTimer > 0 || (rv.statuses && rv.statuses.freeze)) { rv.vx = 0; rv.vy = 0; rv.dashTimer = 0; rv.recallTimer = 0; return; }
    const rvVoidSilenced = Boolean(rv.statuses && rv.statuses.silence);
    const distRift = Math.hypot(rv.x - deps.getWorld().RIFT.x, rv.y - deps.getWorld().RIFT.y);
    const atRiftBase = distRift < 230;
    if (atRiftBase) {
      const rHealMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
      rv.hp = Math.min(rv.maxHp, rv.hp + 185 * rHealMult * dt);
      if (rv.statuses && Object.keys(rv.statuses).length) cleanseStatuses(rv);
      rv.mp = Math.min(rv.maxMp, rv.mp + 90 * dt);
      rivalBuyCounterRelic(rv);
      if (rv.hp > rv.maxHp * 0.85 && rv.mp > rv.maxMp * 0.8) rv.retreating = false;
    } else {
      rv.mp = Math.min(rv.maxMp, rv.mp + rv.mpRegen * dt);
    }

    // Active 3.2s Obsidian Rift Recall Channel (interruptible by damage!)
    if (rv.recallTimer > 0) {
      if ((rv.hitAnimT || 0) > 0) {
        rv.recallTimer = 0;
      } else {
        rv.recallTimer -= dt;
      if (rv.recallTimer <= 0) {
        rv.x = deps.getWorld().RIFT.x - 165 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1)); rv.y = deps.getWorld().LANE_Y;
        rv.hp = rv.maxHp; rv.mp = rv.maxMp;
        rv.retreating = false;
        addShockwave(rv.x, rv.y, 120, "#c084fc");
        spawnParticles(rv.x, rv.y, "#c084fc", 22);
        rivalBuyCounterRelic(rv);
      }
      return;
      }
    }

    if (rv.dashTimer > 0) {
      rv.dashTimer -= dt;
      if (Math.random() < 0.65) deps.getState()!.afterimages.push({ x: rv.x, y: rv.y, kind: "rival", facing: rv.facing, life: 0.24, maxLife: 0.24 });
      rv.x += rv.dashVx * dt;
      rv.y += rv.dashVy * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, true, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = Math.max(60, Math.min(deps.getWorld().W - 60, rv.x));
        rv.y = Math.max(80, Math.min(deps.getWorld().H - 80, rv.y));
      }
      return;
    }

    rv.inBush = isPointInBush(rv.x, rv.y);
    rv.stealthRevealT = Math.max(0, (rv.stealthRevealT || 0) - dt);
    const kaiVisible = k.respawnTimer <= 0 && !isKaiHiddenFromRival();
    const distKai = kaiVisible ? Math.hypot(k.x - rv.x, k.y - rv.y) : Infinity;
    const underAllyTower = deps.getState()!.towers.some((tw) => tw.team === "ally" && tw.hp > 0 && Math.hypot(tw.x - rv.x, tw.y - rv.y) < tw.range);
    const enemyMinionsNear = deps.getState()!.enemies.some((e) => !e.isColossus && Math.hypot(e.x - rv.x, e.y - rv.y) < 180);
    const profM = getActiveProfileConfig();
    const lowHp = rv.hp < rv.maxHp * profM.retreatHp;
    const lowMp = rv.mp < rv.maxMp * 0.16 && rv.hp < rv.maxHp * 0.65;
    const canFinishKai = kaiVisible && k.hp < k.maxHp * 0.16 && distKai < 240 && rv.hp > rv.maxHp * 0.25;
    if ((lowHp || lowMp) && !canFinishKai) rv.retreating = true;
    else if (underAllyTower && !enemyMinionsNear && !canFinishKai) rv.retreating = true;
    else if (!atRiftBase && !underAllyTower && !lowHp && !lowMp && rv.hp > rv.maxHp * 0.55 && rv.mp > rv.maxMp * 0.35) rv.retreating = false;

    const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.45, 1 - 0.18 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.78 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.58 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
    if (rv.retreating) {
      evaluateRivalFsm(rv, dt, { forceRetreat: true, huntTarget: null, invader: null, objective: null });
      const nearAllyPartner = (deps.getState()!.allyPartners || []).some((ap: any) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - rv.x, ap.y - rv.y) < 340);
      if (!atRiftBase && distRift > 420 && distKai > 390 && !nearAllyPartner && !underAllyTower && (rv.hitAnimT || 0) <= 0) {
        rv.recallTimer = 3.2;
        addPopup(rv.x, rv.y - 68, t("rivalRecalling"), "#d8b4fe");
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 3, rot: 0, size: 140, life: 0.5, maxLife: 0.5 });
        return;
      }
      const _rAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1); const steerR = TERRAIN ? TERRAIN.steerAroundObstacles(rv, deps.getWorld().RIFT.x - 120 * _rAdv, deps.getWorld().LANE_Y) : { x: deps.getWorld().RIFT.x - 120 * _rAdv, y: deps.getWorld().LANE_Y };
      const dx = steerR.x - rv.x, dy = steerR.y - rv.y, d = Math.hypot(dx, dy) || 1;
      rv.x += ((dx / d) * spd + (rv.terrainCurrVx || 0)) * dt;
      rv.y += ((dy / d) * spd + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      rv.facing = dx >= 0 ? 1 : -1;
      if (!rvVoidSilenced && rv.s2Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s2 && kaiVisible && distKai < 190) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        rv.dashTimer = 0.22; rv.dashVx = (dx / d) * 620; rv.dashVy = (dy / d) * 620;
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 2, rot: 0, size: 150, life: 0.32, maxLife: 0.32 });
      }
      return;
    }

    // Option C Phase 3: Offensive S2 Void Dash (gap-close low-HP/recalling Kai or dodge incoming S1!)
    if (!rvVoidSilenced && rv.s2Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s2 && kaiVisible && !underAllyTower) {
      const canReactDodge = (rv.reactionCd || 0) <= 0 && (diff.cdMult || 1) <= 1.05;
      const incomingS1 = canReactDodge ? deps.getState()!.projectiles.find((p: any) => p.skillSlot === "s1" && (p.fromKai || p.team === "ally") && Math.hypot(p.x - rv.x, p.y - rv.y) < 165 && ((rv.x - p.x) * p.vx + (rv.y - p.y) * p.vy > 0)) : null;
      if (incomingS1) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        rv.reactionCd = (diff.cdMult || 1) < 0.9 ? 2.2 : 4.5;
        const pAng = Math.atan2(incomingS1.vy, incomingS1.vx) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        rv.dashTimer = 0.20; rv.dashVx = Math.cos(pAng) * 620; rv.dashVy = Math.sin(pAng) * 620;
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 1, rot: pAng, size: 140, life: 0.28, maxLife: 0.28 });
        return;
      } else if ((k.hp < k.maxHp * 0.48 || k.recallTimer > 0) && distKai > 140 && distKai < 340) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        const pAng = Math.atan2(k.y - rv.y, k.x - rv.x);
        rv.dashTimer = 0.22; rv.dashVx = Math.cos(pAng) * 640; rv.dashVy = Math.sin(pAng) * 640;
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 1, rot: pAng, size: 150, life: 0.30, maxLife: 0.30 });
        deps.getState()!.voidBursts.push({ x: rv.x + Math.cos(pAng) * 120, y: rv.y + Math.sin(pAng) * 120, row: 2, rot: 0, size: 170, life: 0.36, maxLife: 0.36 });
        return;
      }
    }

    // v7.1.0 AI Rival Counter-Warding: periodically deploy Enemy Void Eye Wards near Obsidian Warden pit
    const stW = deps.getState()!;
    if (stW.time >= 25 && rv.respawnTimer <= 0) {
      if (typeof (stW as any)._enemyWardCd !== "number") (stW as any)._enemyWardCd = 8;
      (stW as any)._enemyWardCd -= dt;
      const activeEnemyWards = (stW.wards || []).filter((w: any) => w.team === "enemy");
      const _advW = (deps.getWorld() as any).aiAdvantage;
      const _maxEW = (_advW && _advW.enabled && _advW.maxEnemyWards) ? _advW.maxEnemyWards : 2;
      if ((stW as any)._enemyWardCd <= 0 && activeEnemyWards.length < _maxEW) {
        const pit = (stW.neutralBoss && stW.neutralBoss.pitX)
          ? { x: stW.neutralBoss.pitX, y: stW.neutralBoss.pitY }
          : deps.getWorld().COLOSSUS_PIT;
        const offAng = activeEnemyWards.length === 0 ? -0.65 : 2.35;
        const wx = pit.x + Math.cos(offAng) * 145;
        const wy = pit.y + Math.sin(offAng) * 115;
        deploySpyWard(stW, "enemy", wx, wy, deps.getWorld());
        (stW as any)._enemyWardCd = Math.round(55 * (_advW && _advW.enabled ? (_advW.enemyWardCdMult || 0.70) : 1.0));
        deps.spawnParticles(wx, wy, "#c084fc", 10);
      }
    }

    const stM = deps.getState()!;
    const colossus = stM.enemies.find((e) => e.isColossus);
    const kaiNearRiver = colossus && kaiVisible && Math.hypot(k.x - deps.getWorld().COLOSSUS_PIT.x, k.y - deps.getWorld().COLOSSUS_PIT.y) < 330;
    const huntTargetM = findBestHuntHero(rv, kaiVisible, profM.huntRadius);
    const invaderM = findBaseInvader(kaiVisible);
    const objTargetM = findObjectiveTarget(rv);
    const mainState = evaluateRivalFsm(rv, dt, {
      forceRetreat: false,
      huntTarget: huntTargetM,
      invader: invaderM,
      objective: objTargetM,
    });

    let goalX = deps.getWorld().W * 0.52, goalY = deps.getWorld().LANE_Y;
    let combatTarget: { type: string; ref: any } | null = null;

    if (mainState === "DEFEND" && invaderM) {
      const inv = invaderM.ref;
      combatTarget = { type: invaderM.type, ref: inv };
      const ang = Math.atan2(rv.y - inv.y, rv.x - inv.x);
      const prefDist = rv.mp < RIVAL_MANA_COST.bolt ? 98 : 195;
      goalX = inv.x + Math.cos(ang) * prefDist;
      goalY = clamp(inv.y + Math.sin(ang + 0.3) * 120, 240, deps.getWorld().H - 180);
      rv.aiTargetKind = invaderM.type;
    } else if (mainState === "OBJECTIVE" && objTargetM) {
      rv.aiTargetKind = objTargetM.kind;
      if (objTargetM.kind === "altar") {
        goalX = objTargetM.x;
        goalY = objTargetM.y;
        // Opportunistically attack nearby hero contesting the altar
        if (huntTargetM && huntTargetM.dist < 380) combatTarget = { type: huntTargetM.type, ref: huntTargetM.ref };
      } else {
        const _mAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1);
        combatTarget = { type: objTargetM.kind, ref: objTargetM.ref };
        goalX = objTargetM.x + 70 * _mAdv;
        goalY = objTargetM.y;
      }
    } else if (mainState === "HUNT" && huntTargetM) {
      const ht = huntTargetM.ref;
      combatTarget = { type: huntTargetM.type, ref: ht };
      rv.aiTargetKind = huntTargetM.type;
      const ang = Math.atan2(rv.y - ht.y, rv.x - ht.x);
      const prefDist = rv.mp < RIVAL_MANA_COST.bolt ? 98 : 205;
      goalX = ht.x + Math.cos(ang) * prefDist;
      goalY = clamp(ht.y + Math.sin(ang + 0.35) * 155, 240, deps.getWorld().H - 180);
    } else if (kaiNearRiver) {
      const _mAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1);
      goalX = k.x + 120 * _mAdv; goalY = k.y;
      rv.aiTargetKind = "kai";
      if (distKai < 380) combatTarget = { type: "kai", ref: k };
    } else {
      const _mAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1);
      rv.aiTargetKind = "lane";
      const nearAlly = stM.allies.find((a) => Math.hypot(a.x - rv.x, a.y - rv.y) < 380);
      const allyTowersAlive = stM.towers.some((tw) => tw.team === "ally" && tw.hp > 0);
      const openAllyTower = stM.towers
        .filter((tw) => tw.team === "ally" && tw.hp > 0 && (!tw.requires || !stM.towers.some((ot) => ot.id === tw.requires && ot.hp > 0)))
        .sort((a, b) => Math.hypot(a.x - rv.x, a.y - rv.y) - Math.hypot(b.x - rv.x, b.y - rv.y))[0];
      if (nearAlly) {
        combatTarget = { type: "ally", ref: nearAlly };
        goalX = nearAlly.x + 145 * _mAdv;
        goalY = nearAlly.y;
      } else if (!allyTowersAlive && stM.heart && stM.heart.hp > 0) {
        combatTarget = { type: "heart", ref: stM.heart };
        goalX = stM.heart.x + 115 * _mAdv;
        goalY = stM.heart.y;
        rv.aiTargetKind = "heart";
      } else if (openAllyTower && (enemyMinionsNear || Math.hypot(openAllyTower.x - rv.x, openAllyTower.y - rv.y) < 480)) {
        combatTarget = { type: "tower", ref: openAllyTower };
        const mainHasWave = hasEnemyMinionCover(openAllyTower.x, openAllyTower.y, openAllyTower.range + 20);
        if (mainHasWave) {
          goalX = openAllyTower.x + 175 * _mAdv;
          goalY = openAllyTower.y;
        } else {
          goalX = openAllyTower.x + (openAllyTower.range + 86) * _mAdv;
          goalY = clamp(openAllyTower.y + Math.sin((stM.time || 0) * 1.8) * 110, 240, deps.getWorld().H - 200);
        }
        rv.aiTargetKind = "tower";
      } else {
        const frontEnemy = stM.enemies.find((e) => !e.isColossus);
        const _gAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1); goalX = frontEnemy ? (_gAdv > 0 ? Math.min(deps.getWorld().RIFT.x - 210, frontEnemy.x + 115) : Math.max(deps.getWorld().RIFT.x + 210, frontEnemy.x - 115)) : (openAllyTower ? openAllyTower.x + 260 * _gAdv : deps.getWorld().W * 0.52);
        goalY = frontEnemy ? (frontEnemy.y + Math.sin(stM.time * 0.9) * 28) : (deps.getWorld().LANE_Y + Math.sin(stM.time * 0.9) * 55);
      }
    }

    const steerG = TERRAIN ? TERRAIN.steerAroundObstacles(rv, goalX, goalY) : { x: goalX, y: goalY };
    const gx = steerG.x - rv.x, gy = steerG.y - rv.y, gd = Math.hypot(gx, gy);
    if (gd > 18) {
      const prevRx = rv.x, prevRy = rv.y;
      let rmx = gx / gd, rmy = gy / gd;
      if (((rv as any)._stuckT || 0) >= 0.55) {
        const rSide = Math.floor(((rv as any)._stuckT || 0) / 0.9) % 2 === 0 ? 1 : -1;
        const rtx = -rmy * rSide, rty = rmx * rSide;
        rmx = rmx * 0.35 + rtx * 0.94; rmy = rmy * 0.35 + rty * 0.94;
        const rLen = Math.hypot(rmx, rmy) || 1; rmx /= rLen; rmy /= rLen;
      }
      rv.vx = rmx * spd;
      rv.vy = rmy * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = Math.max(60, Math.min(deps.getWorld().W - 60, rv.x));
        rv.y = Math.max(80, Math.min(deps.getWorld().H - 80, rv.y));
      }
      const rMoved = Math.hypot(rv.x - prevRx, rv.y - prevRy);
      if (rMoved < Math.max(8, spd * dt * 0.28)) (rv as any)._stuckT = ((rv as any)._stuckT || 0) + dt;
      else (rv as any)._stuckT = Math.max(0, ((rv as any)._stuckT || 0) - dt * 2.5);
      rv.facing = gx >= 0 ? 1 : -1;
    } else {
      rv.vx = 0; rv.vy = 0;
      if (TERRAIN && (rv.terrainCurrVx || rv.terrainCurrVy)) {
        rv.x += (rv.terrainCurrVx || 0) * dt;
        rv.y += (rv.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      }
    }

    if (combatTarget) {
      const ref = combatTarget.ref;
      const dRef = Math.hypot(ref.x - rv.x, ref.y - rv.y);
      const ang = Math.atan2(ref.y - rv.y, ref.x - rv.x);
      rv.facing = Math.cos(ang) >= 0 ? 1 : -1;
      if (rv.atkCd <= 0) {
        rv.atkCd = 0.98 * diff.cdMult * rv.cdMult;
        if (dRef <= 125) {
          // 0-MP Melee Rift Claw (restores +10 MP + twin claw slash VFX + Venom Poison!)
          rv.attackAnimT = 0.26;
          rv.mp = Math.min(rv.maxMp, rv.mp + 10);
          deps.getState()!.slashes.push({ x: rv.x, y: rv.y, ang, reach: 108, halfArc: 0.45, color: "#c084fc", empowered: false, life: 0.22, maxLife: 0.22 });
          deps.getState()!.voidBursts.push({ x: rv.x + Math.cos(ang) * 48, y: rv.y + Math.sin(ang) * 48, row: 1, rot: ang, size: 128, life: 0.26, maxLife: 0.26 });
          if (combatTarget.type === "kai") {
            applyDamageToKai(rv.atk, true, rv);
            applyStatus(k, "poison", 3.6, rv.atk * 0.26, false);
            applyStatus(k, "shred", 4.0, 0, false);
          } else if (combatTarget.type === "partner") {
            applyDamageToAllyPartner(ref, rv.atk);
            applyStatus(ref, "poison", 3.6, rv.atk * 0.24, false);
          } else if (combatTarget.type === "neutral" || combatTarget.type === "secret" || combatTarget.type === "neutral_boss") {
            damageTarget(combatTarget, rv.atk, false, "melee", true, rv);
          } else if (combatTarget.type === "ally") {
            ref.hp -= rv.atk;
            if (ref.hp <= 0) {
              const aIdx = deps.getState()!.allies.indexOf(ref);
              if (aIdx !== -1) deps.getState()!.allies.splice(aIdx, 1);
              rv.shards += 15;
              awardNearbyRivalsXp(ref.x, ref.y, 40, rv, 22);
            }
          } else if (combatTarget.type === "tower") {
            applyRivalDamageToAllyStructure(rv, ref, "tower", rv.atk);
          } else if (combatTarget.type === "heart") {
            applyRivalDamageToAllyStructure(rv, ref, "heart", rv.atk);
          }
          const lsMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
          if (rv.lifesteal > 0) rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(rv.atk * rv.lifesteal * lsMult));
          spawnParticles(ref.x, ref.y, "#c084fc", 7);
        } else if (rv.mp >= RIVAL_MANA_COST.bolt && dRef < 420 && !(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(rv.x, rv.y, ref.x, ref.y))) {
          rv.castAnimT = 0.24;
          rv.mp -= RIVAL_MANA_COST.bolt;
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang) * 375, vy: Math.sin(ang) * 375,
            r: 10, dmg: rv.atk, pierce: false, hitIds: new Set(), life: 0.95, color: "#c084fc", team: "enemy", fromRival: true,
            kingProjStyle: "void", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        }
      }
      const aimWallBlocked = Boolean(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(rv.x, rv.y, ref.x, ref.y));
      if (!rvVoidSilenced && !aimWallBlocked && rv.s1Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s1 && (combatTarget.type === "kai" || combatTarget.type === "partner") && dRef < 460) {
        rv.castAnimT = 0.36;
        rv.mp -= RIVAL_MANA_COST.s1;
        rv.s1Cd = 6.8 * diff.cdMult * rv.cdMult;
        [-0.22, 0, 0.22].forEach(offset => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang + offset) * 395, vy: Math.sin(ang + offset) * 395,
            r: 12, dmg: rv.atk * 1.1, pierce: false, hitIds: new Set(), life: 1.05, color: "#4ade80", team: "enemy", fromRival: true, statusType: "poison",
            kingProjStyle: "void_s1", kingTier: ((rv.relics && rv.relics.length >= 2) || (rv.level || 1) >= 9 ? 3 : ((rv.relics && rv.relics.length >= 1) || (rv.level || 1) >= 5 ? 2 : 1))
          });
        });
      }
      if (!rvVoidSilenced && !aimWallBlocked && rv.ultCd <= 0 && rv.mp >= RIVAL_MANA_COST.ult && (combatTarget.type === "kai" || combatTarget.type === "partner") && dRef < 340) {
        rv.ultAnimT = 0.55;
        rv.mp -= RIVAL_MANA_COST.ult;
        rv.ultCd = 16.5 * diff.cdMult * rv.cdMult;
        deps.getState()!._lastClashBoss = rv;
        showUltComicBanner("void");
        deps.getState()!.telegraphs.push({ x: ref.x, y: ref.y, r: 108, t: 1.48, maxT: 1.48, dmg: Math.round((130 + rv.level * 12) * diff.multAtk), color: "#ec4899", kind: "void", fromRival: true, fromRivalRef: rv, statusSilence: 1.0, statusShred: 4.0 });
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 3, rot: 0, size: 170, life: 0.55, maxLife: 0.55 });
        AUDIO.sfx("void_ult");
      }
    }
  }


  return {
    updateParallelRival,
    updateRivalHero,
  };
}
