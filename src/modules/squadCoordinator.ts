const ARTILLERY_VARIANT_KEYS = new Set(["clockwork", "phantom", "sunpetal", "sage"]);
const BRUISER_VARIANT_KEYS = new Set(["void", "frost", "solar", "kai", "ironwood"]);

/**
 * v8.43.0 — Coordinated Squad AI Engine
 * Rate-limited (0.25s) tactical planner coordinating both the Allied Companion Squad
 * (focus-fire calling, tank peel intercept, support triage, multi-lane coverage)
 * and the Enemy Bug King Squad (shared focus-fire, flank angular offsets, objective
 * pair-rally, artillery peel, and smart closest-defender dispatch).
 */

export interface AllySquadPlan {
  focusTarget: any | null;
  tankPeelTarget: any | null;
  tankInterceptPos: { x: number; y: number } | null;
  supportHealTarget: any | null;
  laneAssignments: Record<number, number>; // partner id -> lane index
}

export interface EnemySquadPlan {
  focusTarget: { type: "kai" | "partner"; ref: any } | null;
  objectiveRallyIds: number[];
  defenderIds: number[];
  peelBoostByRivalId: Record<number, { attackerType: "kai" | "partner"; attackerRef: any; boost: number }>;
  flankOffsetsByRivalId: Record<number, number>; // radians offset for pincer spread
}

export interface SquadCoordinationPlan {
  ally: AllySquadPlan;
  enemy: EnemySquadPlan;
  refreshTimer: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function computeAllySquadPlan(state: any, world: any): AllySquadPlan {
  const plan: AllySquadPlan = {
    focusTarget: null,
    tankPeelTarget: null,
    tankInterceptPos: null,
    supportHealTarget: null,
    laneAssignments: {},
  };
  if (!state || !state.kai) return plan;

  const kai = state.kai;
  const partners: any[] = (state.allyPartners && state.allyPartners.length)
    ? state.allyPartners.filter((p: any) => p && p.respawnTimer <= 0 && p.hp > 0)
    : (state.allyPartner && state.allyPartner.respawnTimer <= 0 && state.allyPartner.hp > 0 ? [state.allyPartner] : []);
  const aliveEnemies: any[] = (state.enemyHeroes && state.enemyHeroes.length ? state.enemyHeroes : (state.rival ? [state.rival] : []))
    .filter((rv: any) => rv && rv.respawnTimer <= 0 && rv.hp > 0);

  // 1. Focus-Fire Target Calling (Kai's active chase target > diver on Kai < 240px > lowest-HP% enemy within 760px)
  const mcOrder = state.mouseCtrl?.order;
  const kaiTarget = (mcOrder && mcOrder.type === "chase" && mcOrder.target && mcOrder.target.type === "rival")
    ? mcOrder.target.ref
    : (state.mouseControl?.targetEnemy?.type === "rival" ? state.mouseControl.targetEnemy.ref : null);
  if (kaiTarget && kaiTarget.respawnTimer <= 0 && kaiTarget.hp > 0 && Math.hypot(kaiTarget.x - kai.x, kaiTarget.y - kai.y) <= 760) {
    plan.focusTarget = kaiTarget;
  } else if (aliveEnemies.length > 0) {
    let bestEnemy: any = null;
    let bestScore = -Infinity;
    for (let i = 0; i < aliveEnemies.length; i++) {
      const rv = aliveEnemies[i];
      const dKai = Math.hypot(rv.x - kai.x, rv.y - kai.y);
      if (dKai > 760) continue;
      const hpPct = rv.hp / Math.max(1, rv.maxHp);
      let score = (1 - hpPct) * 1.6 + Math.max(0, 1 - dKai / 760) * 1.0;
      if (dKai < 240) score += 1.25; // Immediate diver threat on Kai
      if (score > bestScore) {
        bestScore = score;
        bestEnemy = rv;
      }
    }
    plan.focusTarget = bestEnemy;
  }

  // 2. Tank Peel & Intercept Vector (protect Kai or low-HP backliner from <260px diver)
  const protectedAllies: any[] = [];
  if (kai.respawnTimer <= 0 && kai.hp > 0) protectedAllies.push(kai);
  for (let i = 0; i < partners.length; i++) {
    const p = partners[i];
    if (p.role !== "tank" && p.hp / Math.max(1, p.maxHp) < 0.65) {
      protectedAllies.push(p);
    }
  }
  let urgentDiver: any = null;
  let urgentVip: any = null;
  let bestDiverDist = 260;
  for (let vi = 0; vi < protectedAllies.length; vi++) {
    const vip = protectedAllies[vi];
    for (let ei = 0; ei < aliveEnemies.length; ei++) {
      const rv = aliveEnemies[ei];
      const d = Math.hypot(rv.x - vip.x, rv.y - vip.y);
      if (d < bestDiverDist) {
        bestDiverDist = d;
        urgentDiver = rv;
        urgentVip = vip;
      }
    }
  }
  if (urgentDiver && urgentVip) {
    plan.tankPeelTarget = urgentDiver;
    plan.tankInterceptPos = {
      x: clamp(urgentVip.x + (urgentDiver.x - urgentVip.x) * 0.45, 180, (world?.W || 3840) - 180),
      y: clamp(urgentVip.y + (urgentDiver.y - urgentVip.y) * 0.45, 160, (world?.H || 1646) - 160),
    };
  }

  // 3. Support Triage Target (lowest-HP% ally < 78% within 620px of Sage Lin, weighting Kai slightly higher)
  const support = partners.find((p: any) => p.role === "support");
  if (support) {
    const healCandidates: any[] = [];
    if (kai.respawnTimer <= 0 && kai.hp > 0) healCandidates.push(kai);
    for (let i = 0; i < partners.length; i++) {
      if (partners[i] !== support) healCandidates.push(partners[i]);
    }
    let bestHeal: any = null;
    let lowestEffPct = 0.78;
    for (let i = 0; i < healCandidates.length; i++) {
      const cand = healCandidates[i];
      if (Math.hypot(cand.x - support.x, cand.y - support.y) > 620) continue;
      const rawPct = cand.hp / Math.max(1, cand.maxHp);
      const effPct = cand === kai ? rawPct - 0.08 : rawPct;
      if (effPct < lowestEffPct) {
        lowestEffPct = effPct;
        bestHeal = cand;
      }
    }
    plan.supportHealTarget = bestHeal;
  }

  // 4. Multi-Lane Split Coverage (for push stance on 2-lane / 3-lane maps)
  const lanes: number[] = (world && Array.isArray(world.lanes) && world.lanes.length > 1) ? world.lanes : [];
  if (lanes.length > 1 && partners.length > 0) {
    // Identify Kai's current lane
    let kaiLane = 0;
    let minDL = Infinity;
    for (let li = 0; li < lanes.length; li++) {
      const d = Math.abs(kai.y - lanes[li]);
      if (d < minDL) { minDL = d; kaiLane = li; }
    }
    // Count enemy pressure per lane
    const lanePressure = lanes.map((ly) => {
      let pressure = 0;
      for (let ei = 0; ei < aliveEnemies.length; ei++) {
        if (Math.abs(aliveEnemies[ei].y - ly) < 380) pressure += 2;
      }
      const eMinions = state.enemies || [];
      for (let mi = 0; mi < eMinions.length; mi++) {
        if (Math.abs((eMinions[mi].y || 0) - ly) < 340) pressure += 0.4;
      }
      return pressure;
    });
    const laneOrder = lanes.map((_, idx) => idx).sort((a, b) => {
      const aScore = lanePressure[a] + (a !== kaiLane ? 1.1 : 0);
      const bScore = lanePressure[b] + (b !== kaiLane ? 1.1 : 0);
      return bScore - aScore;
    });
    for (let i = 0; i < partners.length; i++) {
      plan.laneAssignments[partners[i].id] = laneOrder[i % laneOrder.length];
    }
  }

  return plan;
}

export function computeEnemySquadPlan(state: any, world: any, diffId?: string): EnemySquadPlan {
  const plan: EnemySquadPlan = {
    focusTarget: null,
    objectiveRallyIds: [],
    defenderIds: [],
    peelBoostByRivalId: {},
    flankOffsetsByRivalId: {},
  };
  if (!state || !state.kai) return plan;

  const kai = state.kai;
  const aliveRivals: any[] = (state.enemyHeroes && state.enemyHeroes.length ? state.enemyHeroes : (state.rival ? [state.rival] : []))
    .filter((rv: any) => rv && rv.respawnTimer <= 0 && rv.hp > 0);
  if (!aliveRivals.length) return plan;

  const aliveAllies: { type: "kai" | "partner"; ref: any }[] = [];
  if (kai.respawnTimer <= 0 && kai.hp > 0) aliveAllies.push({ type: "kai", ref: kai });
  (state.allyPartners || []).forEach((ap: any) => {
    if (ap && ap.respawnTimer <= 0 && ap.hp > 0) aliveAllies.push({ type: "partner", ref: ap });
  });

  const isMasterAi = (diffId || state.diffId) === "master";
  const skirmishRad = isMasterAi ? 860 : 650;

  // 1. Shared Focus-Fire Target (lowest-HP% hero in a skirmish; Master AI widens rally link to 860px)
  if (aliveRivals.length >= 2 && aliveAllies.length > 0) {
    let bestTarget: { type: "kai" | "partner"; ref: any } | null = null;
    let bestScore = -Infinity;
    for (let ai = 0; ai < aliveAllies.length; ai++) {
      const ally = aliveAllies[ai];
      let nearbyRivals = 0;
      for (let ri = 0; ri < aliveRivals.length; ri++) {
        if (Math.hypot(aliveRivals[ri].x - ally.ref.x, aliveRivals[ri].y - ally.ref.y) <= skirmishRad) {
          nearbyRivals++;
        }
      }
      if (nearbyRivals >= 2) {
        const hpPct = ally.ref.hp / Math.max(1, ally.ref.maxHp);
        const score = (1 - hpPct) * 2.0 + (hpPct < 0.45 ? 1.0 : 0) + nearbyRivals * 0.25;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = ally;
        }
      }
    }
    plan.focusTarget = bestTarget;
  }

  // 2. Flank Angle Offsets (fan out coordinated Bug Kings instead of stacking on 1 pixel)
  const flankAngles = [0, -0.55, 0.55, -1.0, 1.0, -0.3, 0.3];
  for (let i = 0; i < aliveRivals.length; i++) {
    plan.flankOffsetsByRivalId[aliveRivals[i].id] = flankAngles[i % flankAngles.length];
  }

  // 3. Objective Pair-Rally (up to 2 nearest healthy Bug Kings when Altar is active or Neutral Boss < 55% HP)
  const nb = state.neutralBoss;
  const objPoint = (nb && nb.altar && nb.altar.active)
    ? { x: nb.altar.x, y: nb.altar.y }
    : (nb && nb.hp > 0 && (nb.respawnTimer || 0) <= 0 && nb.hp < nb.maxHp * 0.55 ? { x: nb.x, y: nb.y } : null);
  if (objPoint) {
    const healthy = aliveRivals
      .filter((rv: any) => !rv.retreating && rv.hp > rv.maxHp * 0.45)
      .sort((a: any, b: any) => Math.hypot(a.x - objPoint.x, a.y - objPoint.y) - Math.hypot(b.x - objPoint.x, b.y - objPoint.y));
    const rallyCap = isMasterAi && aliveRivals.length >= 4 ? 3 : 2;
    plan.objectiveRallyIds = healthy.slice(0, rallyCap).map((rv: any) => rv.id);
  }

  // 4. Smart Defender Dispatch (closest 1-2 Bug Kings defend an attacked enemy tower/Rift instead of pulling all 7)
  const enemyStructs: { x: number; y: number }[] = [];
  if (world && world.RIFT) enemyStructs.push(world.RIFT);
  (state.towers || []).forEach((tw: any) => {
    if (tw && tw.team === "enemy" && tw.hp > 0) enemyStructs.push(tw);
  });
  let threatenedStruct: { x: number; y: number } | null = null;
  for (let si = 0; si < enemyStructs.length && !threatenedStruct; si++) {
    const s = enemyStructs[si];
    const rad = si === 0 ? 740 : 540;
    for (let ai = 0; ai < aliveAllies.length; ai++) {
      if (Math.hypot(aliveAllies[ai].ref.x - s.x, aliveAllies[ai].ref.y - s.y) < rad) {
        threatenedStruct = s;
        break;
      }
    }
  }
  if (threatenedStruct) {
    const s = threatenedStruct;
    const defenders = aliveRivals
      .filter((rv: any) => !rv.retreating)
      .sort((a: any, b: any) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
    const maxDefenders = aliveRivals.length >= 4 ? 2 : 1;
    plan.defenderIds = defenders.slice(0, maxDefenders).map((rv: any) => rv.id);
  }

  // 5. Artillery Peel (nearest healthy bruiser peels for low-HP clockwork/phantom under melee pressure)
  for (let i = 0; i < aliveRivals.length; i++) {
    const art = aliveRivals[i];
    if (!ARTILLERY_VARIANT_KEYS.has(art.variantKey || "")) continue;
    if (art.hp > art.maxHp * 0.45) continue;
    const threat = aliveAllies.find((a) => Math.hypot(a.ref.x - art.x, a.ref.y - art.y) < 280);
    if (!threat) continue;
    const helper = aliveRivals
      .filter((rv: any) => rv !== art && !rv.retreating && rv.hp > rv.maxHp * 0.45 && BRUISER_VARIANT_KEYS.has(rv.variantKey || "void"))
      .sort((a: any, b: any) => Math.hypot(a.x - art.x, a.y - art.y) - Math.hypot(b.x - art.x, b.y - art.y))[0];
    if (helper && Math.hypot(helper.x - art.x, helper.y - art.y) <= 520) {
      plan.peelBoostByRivalId[helper.id] = {
        attackerType: threat.type,
        attackerRef: threat.ref,
        boost: 0.35,
      };
    }
  }

  // 6. Master AI Retreat Peel: healthy nearby Bug King screens for a retreating teammate
  if (isMasterAi && aliveRivals.length >= 2 && aliveAllies.length > 0) {
    for (let ri = 0; ri < aliveRivals.length; ri++) {
      const lowRv = aliveRivals[ri];
      if (!lowRv.retreating && lowRv.hp > lowRv.maxHp * 0.36) continue;
      let chaser: { type: "kai" | "partner"; ref: any; dist: number } | null = null;
      for (let ai = 0; ai < aliveAllies.length; ai++) {
        const dCh = Math.hypot(aliveAllies[ai].ref.x - lowRv.x, aliveAllies[ai].ref.y - lowRv.y);
        if (dCh <= 440 && (!chaser || dCh < chaser.dist)) {
          chaser = { type: aliveAllies[ai].type, ref: aliveAllies[ai].ref, dist: dCh };
        }
      }
      if (!chaser) continue;
      const peeler = aliveRivals
        .filter((r: any) => r.id !== lowRv.id && !r.retreating && r.hp > r.maxHp * 0.5 && !plan.peelBoostByRivalId[r.id])
        .sort((a: any, b: any) => Math.hypot(a.x - chaser!.ref.x, a.y - chaser!.ref.y) - Math.hypot(b.x - chaser!.ref.x, b.y - chaser!.ref.y))[0];
      if (peeler && Math.hypot(peeler.x - chaser.ref.x, peeler.y - chaser.ref.y) <= 780) {
        plan.peelBoostByRivalId[peeler.id] = { attackerType: chaser.type, attackerRef: chaser.ref, boost: 1.45 };
      }
    }
  }

  return plan;
}

export function updateSquadCoordination(state: any, world: any, dt: number, diffId?: string): SquadCoordinationPlan | null {
  if (!state || !state.kai) return null;
  if (!state.squadPlan) {
    state.squadPlan = {
      ally: computeAllySquadPlan(state, world),
      enemy: computeEnemySquadPlan(state, world, diffId),
      refreshTimer: 0.25,
    };
    return state.squadPlan;
  }
  state.squadPlan.refreshTimer = (state.squadPlan.refreshTimer || 0) - dt;
  if (state.squadPlan.refreshTimer <= 0) {
    state.squadPlan.ally = computeAllySquadPlan(state, world);
    state.squadPlan.enemy = computeEnemySquadPlan(state, world, diffId);
    state.squadPlan.refreshTimer = 0.25;
  }
  return state.squadPlan;
}
