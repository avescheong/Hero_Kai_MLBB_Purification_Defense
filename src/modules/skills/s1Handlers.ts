/**
 * Built-in S1 Loadout Skill Handlers (v8.61.0)
 * Registered into S1_SKILL_REGISTRY for O(1) plug-and-play dispatch.
 */
import { computeChainLightningHops } from "../chainLightning";
import { registerS1Skill, type SkillCastContext } from "./skillCatalog";

export function castChainLightningS1({ S, WORLD, k, ax, ay, ang, rk, deps }: SkillCastContext): boolean {
  deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s1" });
  const allTargets = deps.getEnemyTargetsInRange(k.x, k.y, 440)
    .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0);
  const isAtWater = (px: number, py: number): boolean => {
    if (!deps.TERRAIN || typeof deps.TERRAIN.getZone !== "function" || typeof deps.TERRAIN.isWaterZone !== "function") return false;
    return Boolean(deps.TERRAIN.isWaterZone(deps.TERRAIN.getZone(px, py, S.sunlitFrontX)));
  };
  const pool = allTargets.map((tObj: any, idx: number) => ({
    id: `${tObj.type}_${idx}`,
    x: tObj.ref.x,
    y: tObj.ref.y,
    hp: tObj.ref.hp,
    terrainZone: isAtWater(tObj.ref.x, tObj.ref.y) ? "water" : undefined,
    _tObj: tObj,
  }));
  const casterInWater = isAtWater(k.x, k.y);
  const baseDmg = k.atk * (1.85 + (rk - 1) * 0.38);
  const hops = computeChainLightningHops(k.x, k.y, pool, {
    baseDamage: baseDmg,
    maxJumps: 5,
    hopRadius: 320,
    waterBonus: true,
    isWaterZone: (z) => z === "water",
  });
  if (!hops.length) {
    S.chainLightningArcs.push({
      fromX: k.x,
      fromY: k.y - 12,
      toX: Math.max(40, Math.min(WORLD.W - 40, k.x + ax * 220)),
      toY: Math.max(60, Math.min(WORLD.H - 60, k.y + ay * 220)),
      hopIndex: 0,
      createdAt: S.time,
      duration: 0.45,
      waterBoosted: casterInWater,
      damage: 0,
      seed: Math.floor(S.time * 100) + 17,
    });
  } else {
    hops.forEach((h) => {
      const tgt = h.target;
      if (tgt && tgt._tObj) {
        deps.damageTarget(tgt._tObj, h.damage, true, "s1");
        if (h.hopIndex === 0 && tgt._tObj.ref && (tgt._tObj.ref.ccImmuneTimer || 0) <= 0) {
          tgt._tObj.ref.stunTimer = Math.max(tgt._tObj.ref.stunTimer || 0, 0.55);
          if (tgt._tObj.type === "rival" || tgt._tObj.type === "neutral_boss") {
            tgt._tObj.ref.ccImmuneTimer = Math.max(tgt._tObj.ref.ccImmuneTimer || 0, 2.2);
          }
        }
        deps.spawnParticles(tgt.x, tgt.y, h.waterBoosted ? "#67e8f9" : "#93c5fd", 7);
      }
      S.chainLightningArcs.push({
        fromX: h.fromX,
        fromY: h.fromY,
        toX: tgt.x,
        toY: tgt.y,
        hopIndex: h.hopIndex,
        createdAt: S.time,
        duration: 0.52,
        waterBoosted: h.waterBoosted,
        damage: h.damage,
        seed: Math.floor(S.time * 100) + h.hopIndex * 37,
      });
    });
    deps.addPopup(k.x, k.y - 50, `⚡ CHAIN ×${hops.length}`, "#7dd3fc");
  }
  deps.addShockwave(k.x, k.y, 118, "#38bdf8");
  deps.AUDIO.sfx("s1");
  return true;
}

export function castImpaleSpikesS1({ S, WORLD, k, ax, ay, ang, rk, deps }: SkillCastContext): boolean {
  deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s1" });
  const count = 7;
  const hitSet = new Set<any>();
  const dmg = k.atk * (1.95 + (rk - 1) * 0.40);
  for (let i = 0; i < count; i++) {
    const dist = 56 + i * 44;
    const sx = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * dist));
    const sy = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * dist));
    S.dojoSpikes.push({
      x: sx,
      y: sy,
      delay: i * 0.045,
      age: 0,
      dur: 0.95,
      scale: 0.86 + (i / count) * 0.34,
      erupted: false,
    });
    deps.getEnemyTargetsInRange(sx, sy, 62).forEach((tObj: any) => {
      if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0 || hitSet.has(tObj.ref)) return;
      hitSet.add(tObj.ref);
      deps.damageTarget(tObj, dmg, true, "s1");
      if ((tObj.type === "rival" || tObj.type === "enemy") && (tObj.ref.hp || 0) > 0) {
        if ((tObj.ref.ccImmuneTimer || 0) <= 0) {
          tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.55);
          if (tObj.type === "rival" || tObj.type === "neutral_boss") {
            tObj.ref.ccImmuneTimer = Math.max(tObj.ref.ccImmuneTimer || 0, 3.0);
          }
          tObj.ref._dojoKnockZ = 34;
          tObj.ref._dojoKnockT = 0.65;
        }
        deps.applyStatus(tObj.ref, "shred", 4.0, 0, true);
      }
    });
  }
  deps.addShockwave(k.x + ax * 140, k.y + ay * 140, 145, "#fb923c");
  deps.spawnParticles(k.x + ax * 90, k.y + ay * 90, "#f97316", 16);
  deps.addPopup(k.x, k.y - 50, "🌋 IMPALE", "#fb923c");
  deps.AUDIO.sfx("s1");
  return true;
}

export function castShadowZigzagS1({ S, WORLD, k, ax, ay, ang, rk, deps }: SkillCastContext): boolean {
  const targets = deps.getEnemyTargetsInRange(k.x, k.y, 430)
    .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0)
    .sort((a: any, b: any) => Math.hypot(a.ref.x - k.x, a.ref.y - k.y) - Math.hypot(b.ref.x - k.x, b.ref.y - k.y))
    .slice(0, 4);
  const dmg = k.atk * (1.28 + (rk - 1) * 0.26);
  k.invulnTimer = Math.max(k.invulnTimer || 0, 0.72);
  deps.startChoreography(k, "teleport_arrive", { dur: 0.42, ang });
  if (!targets.length) {
    // Phantom dash forward if no enemies nearby
    S.dojoKaiGhosts.push({ x: k.x, y: k.y, life: 0.48, maxLife: 0.48, spin: 0 });
    k.x = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * 210));
    k.y = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * 210));
    if (deps.TERRAIN && typeof deps.TERRAIN.resolveObstacles === "function") {
      deps.TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
    }
    S.dojoSlashes.push({ x: k.x, y: k.y, rot: ang, age: 0, dur: 0.42, size: 120 });
  } else {
    S.dojoZigzagQueue.push({
      targets,
      idx: 0,
      stepT: 0.01,
      dmg,
      bleedDps: k.atk * 0.34,
      returnX: k.x,
      returnY: k.y,
    });
  }
  deps.addShockwave(k.x, k.y, 105, "#c084fc");
  deps.spawnParticles(k.x, k.y, "#e879f9", 14);
  deps.addPopup(k.x, k.y - 50, "⚔ SHADOW ZIGZAG", "#e879f9");
  deps.AUDIO.sfx("s2");
  return true;
}

registerS1Skill("chain_lightning", castChainLightningS1);
registerS1Skill("impale_spikes", castImpaleSpikesS1);
registerS1Skill("shadow_zigzag", castShadowZigzagS1);
