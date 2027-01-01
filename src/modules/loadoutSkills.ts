/**
 * Hero Kai: Sanctuary of the Kind Heart — Loadout Skills Facade (v8.61.0)
 * Plug-and-play S1/S2 skill registry backed by src/modules/skills/*.
 */
import {
  S1_SKILL_REGISTRY,
  S2_SKILL_REGISTRY,
  SKILL_PLUGIN_HOOKS,
  ensureLoadoutStateArrays,
  getS1LoadoutMeta,
  getS2LoadoutMeta,
  type LoadoutCastDeps,
  type S1LoadoutId,
  type S2LoadoutId,
} from "./skills/skillCatalog";
import "./skills/s1Handlers";
import "./skills/s2Handlers";

export * from "./skills/skillCatalog";
export { drawLoadoutSkillsVfx } from "./skills/loadoutVfx";

/**
 * Casts a selectable custom S1 skill via O(1) plug-and-play registry lookup.
 */
export function castCustomS1Skill(
  skillId: S1LoadoutId | string,
  k: any,
  ax: number,
  ay: number,
  rk: number,
  odCd: number,
  deps: LoadoutCastDeps
): boolean {
  if (skillId === "default") return false;
  const handler = S1_SKILL_REGISTRY[skillId];
  if (!handler) return false;
  const S = deps.getState();
  const WORLD = deps.getWorld();
  if (!S || !k) return false;
  ensureLoadoutStateArrays(S);

  const meta = getS1LoadoutMeta(skillId);
  const ang = Math.atan2(ay, ax);
  const didCast = handler({ S, WORLD, k, ax, ay, ang, rk, deps });
  if (didCast) {
    k.cds.s1 = meta.cd * (k.cdMult || 1) * odCd;
    k.castAnimT = 0.28;
  }
  return didCast;
}

/**
 * Casts a selectable custom S2 skill via O(1) plug-and-play registry lookup.
 */
export function castCustomS2Skill(
  skillId: S2LoadoutId | string,
  k: any,
  ax: number,
  ay: number,
  rk: number,
  odCd: number,
  deps: LoadoutCastDeps
): boolean {
  if (skillId === "default") return false;
  const handler = S2_SKILL_REGISTRY[skillId];
  if (!handler) return false;
  const S = deps.getState();
  const WORLD = deps.getWorld();
  if (!S || !k) return false;
  ensureLoadoutStateArrays(S);

  const meta = getS2LoadoutMeta(skillId);
  const ang = Math.atan2(ay, ax);
  const didCast = handler({ S, WORLD, k, ax, ay, ang, rk, deps });
  if (didCast) {
    k.cds.s2 = meta.cd * (k.cdMult || 1) * odCd;
    k.castAnimT = 0.28;
  }
  return didCast;
}

/**
 * Ticks all active custom S1/S2 loadout effects + Portal Recall Kindness Spell channel.
 */
export function tickLoadoutSkills(S: any, dt: number, deps: LoadoutCastDeps): void {
  if (!S || !S.kai) return;
  ensureLoadoutStateArrays(S);
  const k = S.kai;
  const WORLD = deps.getWorld();

  // Decay invuln & CC immunity timers
  if ((k.invulnTimer || 0) > 0) k.invulnTimer = Math.max(0, k.invulnTimer - dt);
  if ((k.ccImmuneTimer || 0) > 0) {
    k.ccImmuneTimer = Math.max(0, k.ccImmuneTimer - dt);
    if (k.stunTimer > 0) k.stunTimer = 0;
    if (k.statuses && (k.statuses.freeze || k.statuses.silence)) {
      delete k.statuses.freeze;
      delete k.statuses.silence;
    }
  }

  // 1. Portal Recall Kindness Spell channel
  if ((k.portalRecallTimer || 0) > 0) {
    const interrupted = (k.stunTimer || 0) > 0 || Boolean(k.statuses && k.statuses.freeze);
    if (interrupted) {
      k.portalRecallTimer = 0;
      deps.addPopup(k.x, k.y - 44, "Portal Interrupted!", "#fca5a5");
    } else {
      k.portalRecallTimer -= dt;
      if (k.portalRecallTimer <= 0) {
        k.portalRecallTimer = 0;
        const adv = WORLD.ADV_DIR ?? 1;
        const isVoid = S.playerFaction === "void";
        const destX = WORLD.SHOP_ZONE ? WORLD.SHOP_ZONE.x - 20 * adv : WORLD.HEART.x + 120 * adv;
        const destY = WORLD.SHOP_ZONE ? WORLD.SHOP_ZONE.y + 96 : WORLD.HEART.y;
        deps.addShockwave(k.x, k.y, 110, isVoid ? "#c084fc" : "#38bdf8");
        deps.spawnParticles(k.x, k.y, isVoid ? "#c084fc" : "#7dd3fc", 18);
        k.x = destX;
        k.y = destY;
        k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.30));
        k.mp = Math.min(k.maxMp, k.mp + Math.round(k.maxMp * 0.25));
        deps.cleanseStatuses(k);
        deps.startChoreography(k, "teleport_arrive", { dur: 0.48 });
        deps.addShockwave(k.x, k.y, 138, isVoid ? "#c084fc" : "#fde047");
        deps.addShockwave(k.x, k.y, 92, "#38bdf8");
        deps.spawnParticles(k.x, k.y, isVoid ? "#e879f9" : "#fde047", 26);
        deps.addPopup(k.x, k.y - 54, "🌀 PORTAL RECALL", "#7dd3fc");
        deps.AUDIO.sfx("purify");
      }
    }
  }

  // 2. Bladestorm mobile cyclone
  if (S.dojoBladestorm) {
    const bs = S.dojoBladestorm;
    bs.timer -= dt;
    bs.spin = (bs.spin || 0) + dt * 13.5;
    bs.tickCd -= dt;
    if (bs.tickCd <= 0) {
      bs.tickCd = 0.36;
      deps.getEnemyTargetsInRange(k.x, k.y, bs.radius).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0) return;
        deps.damageTarget(tObj, bs.dmgPerTick, true, "s2");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          deps.applyStatus(tObj.ref, "shred", 3.2, 0, true);
        }
      });
      deps.spawnParticles(k.x, k.y, "#34d399", 5);
    }
    if (bs.timer <= 0 || k.respawnTimer > 0) {
      S.dojoBladestorm = null;
    }
  }

  // 3. Shadow Zigzag multi-target choreographed dashes (abort cleanly if caster dies)
  if (k.respawnTimer > 0 || (k.hp || 0) <= 0) {
    S.dojoZigzagQueue.length = 0;
  }
  for (let i = S.dojoZigzagQueue.length - 1; i >= 0; i--) {
    const zq = S.dojoZigzagQueue[i];
    zq.stepT -= dt;
    if (zq.stepT <= 0) {
      if (zq.idx < zq.targets.length) {
        const tObj = zq.targets[zq.idx];
        zq.idx++;
        zq.stepT = 0.135;
        if (tObj && tObj.ref && (tObj.ref.hp || 0) > 0) {
          S.dojoKaiGhosts.push({ x: k.x, y: k.y, life: 0.48, maxLife: 0.48, spin: zq.idx * 1.4 });
          const side = zq.idx % 2 === 0 ? 1 : -1;
          const nx = Math.max(44, Math.min(WORLD.W - 44, tObj.ref.x + side * 42));
          const ny = Math.max(64, Math.min(WORLD.H - 64, tObj.ref.y - 10));
          const dashAng = Math.atan2(ny - k.y, nx - k.x);
          k.x = nx;
          k.y = ny;
          if (deps.TERRAIN && typeof deps.TERRAIN.resolveObstacles === "function") {
            deps.TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
          }
          deps.startChoreography(k, "teleport_arrive", { dur: 0.24, ang: dashAng });
          deps.damageTarget(tObj, zq.dmg, true, "s1");
          if (tObj.type === "rival" || tObj.type === "enemy") {
            deps.applyStatus(tObj.ref, "bleed", 4.5, zq.bleedDps, true);
          }
          S.dojoSlashes.push({ x: tObj.ref.x, y: tObj.ref.y, rot: dashAng, age: 0, dur: 0.46, size: 118 });
          deps.spawnParticles(tObj.ref.x, tObj.ref.y, "#e879f9", 9);
          deps.AUDIO.sfx("s2");
        }
      } else {
        S.dojoZigzagQueue.splice(i, 1);
      }
    }
  }

  // 4. Spikes, Fissures, Meteors, Slashes, Ghosts, Mist Clouds
  for (let i = S.dojoSpikes.length - 1; i >= 0; i--) {
    const sp = S.dojoSpikes[i];
    if (sp.delay > 0) { sp.delay -= dt; continue; }
    if (!sp.erupted) {
      sp.erupted = true;
      deps.spawnParticles(sp.x, sp.y, "#fb923c", 6);
    }
    sp.age += dt;
    if (sp.age >= sp.dur) S.dojoSpikes.splice(i, 1);
  }

  for (let i = S.dojoFissures.length - 1; i >= 0; i--) {
    const f = S.dojoFissures[i];
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.age += dt;
    if (f.age >= f.dur) S.dojoFissures.splice(i, 1);
  }

  for (let i = S.dojoMeteors.length - 1; i >= 0; i--) {
    const m = S.dojoMeteors[i];
    if ((m.delay || 0) > 0) { m.delay -= dt; continue; }
    m.age += dt;
    if (m.kind === "meteor" && !m.impacted && m.age >= (m.impactAt || 0.46)) {
      m.impacted = true;
      deps.addShockwave(m.x, m.y, 138, "#f97316");
      deps.spawnParticles(m.x, m.y, "#fb923c", 18);
      deps.getEnemyTargetsInRange(m.x, m.y, 125).forEach((tObj: any) => {
        if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0) return;
        deps.damageTarget(tObj, m.dmg, true, "s2");
        if (tObj.type === "rival" || tObj.type === "enemy") {
          deps.applyStatus(tObj.ref, "burn", 4.5, m.burnDps, true);
          if ((tObj.ref.freezeImmuneTimer || 0) <= 0) {
            tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 0.9);
          }
        }
      });
      deps.AUDIO.sfx("s1");
    }
    if (m.age >= m.dur) S.dojoMeteors.splice(i, 1);
  }

  for (let i = S.dojoSlashes.length - 1; i >= 0; i--) {
    S.dojoSlashes[i].age += dt;
    if (S.dojoSlashes[i].age >= S.dojoSlashes[i].dur) S.dojoSlashes.splice(i, 1);
  }

  for (let i = S.dojoKaiGhosts.length - 1; i >= 0; i--) {
    S.dojoKaiGhosts[i].life -= dt;
    if (S.dojoKaiGhosts[i].life <= 0) S.dojoKaiGhosts.splice(i, 1);
  }

  for (let i = S.dojoMistClouds.length - 1; i >= 0; i--) {
    const mc = S.dojoMistClouds[i];
    mc.age += dt;
    mc.x += mc.vx * dt;
    mc.y += mc.vy * dt;
    if (mc.age >= mc.dur) S.dojoMistClouds.splice(i, 1);
  }

  // Decay Impale Z-knockup visual bounce on enemies (zero-alloc hot loop)
  const decayKnock = (u: any) => {
    if (u && (u._dojoKnockT || 0) > 0) {
      u._dojoKnockT = Math.max(0, u._dojoKnockT - dt);
      if (u._dojoKnockT <= 0) u._dojoKnockZ = 0;
    }
  };
  if (Array.isArray(S.enemies)) for (let i = 0; i < S.enemies.length; i++) decayKnock(S.enemies[i]);
  if (Array.isArray(S.enemyHeroes)) for (let i = 0; i < S.enemyHeroes.length; i++) decayKnock(S.enemyHeroes[i]);
  decayKnock(S.rival);

  // 5. Run any plug-and-play Skill Registry v2 tick hooks
  for (const id in SKILL_PLUGIN_HOOKS) {
    const tickFn = SKILL_PLUGIN_HOOKS[id]?.tick;
    if (tickFn) tickFn(S, dt, deps);
  }
}
