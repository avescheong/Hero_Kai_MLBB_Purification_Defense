import { deploySpyWard } from "./fogAndWards";
import type { DifficultyDef, GameState, LangCode, RivalHero, WorldDef } from "./engineTypes";
import { clamp } from "./hudHelpers";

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
  isPointInBush: (x: number, y: number) => boolean;
  applyDamageToKai: (dmg: number, fromRival?: boolean, attackerRef?: any) => void;
  applyDamageToAllyPartner: (partner: any, dmg: number) => void;
  applyStatus: (unit: any, type: string, duration: number, dps?: number, fromKai?: boolean, addStacks?: number) => void;
  cleanseStatuses: (unit: any) => void;
  damageTarget: (target: any, amount: number, isSkill?: boolean, src?: string, fromEnemyTeam?: boolean) => void;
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
    rv.reactionCd = Math.max(0, (rv.reactionCd || 0) - dt);
    rv.flashTimer = Math.max(0, rv.flashTimer - dt);
    rv.slowTimer = Math.max(0, rv.slowTimer - dt);
    rv.stunTimer = Math.max(0, (rv.stunTimer || 0) - dt);
    rv.attackAnimT = Math.max(0, rv.attackAnimT - dt);
    rv.castAnimT = Math.max(0, rv.castAnimT - dt);
    rv.ultAnimT = Math.max(0, rv.ultAnimT - dt);
    rv.hitAnimT = Math.max(0, rv.hitAnimT - dt);
    rv.stealthRevealT = Math.max(0, rv.stealthRevealT - dt);
    rv.shards += 1.8 * dt;

    if (rv.respawnTimer > 0) {
      rv.respawnTimer -= dt;
      if (rv.respawnTimer <= 0) {
        const nextKey = rv.nextVariantKey || rv.variantKey;
        const pk = PARALLEL_KINGS[nextKey] || PARALLEL_KINGS.frost;
        rv.variantKey = pk.key;
        rv.imgKey = pk.imgKey;
        rv.color = pk.color;
        rv.aura = pk.aura;
        const hpScale = rv.hpScale || 1.0;
        const laneSign = rv.laneSign || 1;
        rv.laneOffsetY = pk.laneOffsetY * laneSign;
        rv.speed = pk.speed;
        rv.nextVariantKey = null;
        const lvlScale = Math.max(0, rv.level - 1);
        const _rAdv = (deps.getWorld() as any).aiAdvantage;
        const _hpAdv = (_rAdv && _rAdv.enabled) ? (_rAdv.hpMult || 1.0) : 1.0;
        const _atkAdv = (_rAdv && _rAdv.enabled) ? (_rAdv.atkMult || 1.0) : 1.0;
        rv.baseMaxHp = Math.round((1220 * pk.hpMult + lvlScale * 115) * diff.multHp * hpScale * _hpAdv);
        rv.maxHp = Math.max(100, Math.round(rv.baseMaxHp * deps.getAiHpMult()));
        rv.atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0) * _atkAdv);
        rv.hp = rv.maxHp;
        rv.mp = rv.maxMp;
        rv.x = deps.getWorld().RIFT.x - 280;
        rv.y = clamp(deps.getWorld().LANE_Y + rv.laneOffsetY, 260, deps.getWorld().H - 220);
        rv.statuses = {};
        rv.slowTimer = 0; rv.stunTimer = 0; rv.dashTimer = 0; rv.recallTimer = 0; rv.retreating = false;
        addShockwave(rv.x, rv.y, 150, rv.color);
        showAnnouncer(`${t("annParallelArrive")} ${pk.name[deps.getLang()]}`);
        AUDIO.sfx(`${pk.key}_arrive`);
        showBossIntroBanner(pk.key);
      }
      return;
    }

    const atRift = Math.hypot(rv.x - deps.getWorld().RIFT.x, rv.y - deps.getWorld().RIFT.y) < 300;
    rv.mp = Math.min(rv.maxMp, rv.mp + (atRift ? 72 : rv.mpRegen) * dt);
    if (atRift) {
      const rHealMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
      rv.hp = Math.min(rv.maxHp, rv.hp + 155 * rHealMult * dt);
      cleanseStatuses(rv);
    }

    rv.inBush = (deps.getWorld().BUSHES || []).some((b) => Math.hypot(rv.x - b.x, rv.y - b.y) <= b.r);
    if (rv.stunTimer > 0 || (rv.statuses && rv.statuses.freeze)) { rv.vx = 0; rv.vy = 0; rv.dashTimer = 0; return; }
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

    const hpPct = rv.hp / Math.max(1, rv.maxHp);
    if (hpPct < 0.26) rv.retreating = true;
    else if (hpPct > 0.72) rv.retreating = false;

    if (rv.retreating) {
      const tx = deps.getWorld().RIFT.x - 180, ty = deps.getWorld().LANE_Y + rv.laneOffsetY * 0.5;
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

    let tx = deps.getWorld().HEART.x + 260, ty = deps.getWorld().LANE_Y + rv.laneOffsetY;
    let targetUnit = null;
    if (rv.engageSlot === "lane") {
      let nearAlly: any = null, bestAllySq = Infinity;
      const alliesL = deps.getState()!.allies;
      for (let ai = 0; ai < alliesL.length; ai++) {
        const al = alliesL[ai];
        const dSq = (al.x - rv.x) * (al.x - rv.x) + (al.y - rv.y) * (al.y - rv.y);
        if (dSq < bestAllySq) { bestAllySq = dSq; nearAlly = al; }
      }
      if (nearAlly) {
        tx = nearAlly.x + 90; ty = nearAlly.y + rv.laneOffsetY * 0.4; targetUnit = nearAlly;
      } else {
        tx = deps.getWorld().W * 0.50; ty = clamp(deps.getWorld().LANE_Y + rv.laneOffsetY, 260, deps.getWorld().H - 220);
      }
    } else if (rv.engageSlot === "partner" && rv.engagePartnerRef && rv.engagePartnerRef.respawnTimer <= 0) {
      const ep = rv.engagePartnerRef;
      tx = ep.x + (ep.x < rv.x ? idealDist * 0.65 : -idealDist * 0.65);
      ty = clamp(ep.y + rv.laneOffsetY * 0.45, 250, deps.getWorld().H - 210);
      targetUnit = ep;
    } else if (kaiVisible && dKai < 680) {
      tx = k.x + (k.x < rv.x ? idealDist * 0.65 : -idealDist * 0.65);
      ty = clamp(k.y + rv.laneOffsetY * 0.8, 250, deps.getWorld().H - 210);
      targetUnit = k;
    } else {
      let nearAlly: any = null, bestAllySq = 580 * 580;
      const alliesR = deps.getState()!.allies;
      for (let ai = 0; ai < alliesR.length; ai++) {
        const al = alliesR[ai];
        const dSq = (al.x - rv.x) * (al.x - rv.x) + (al.y - rv.y) * (al.y - rv.y);
        if (dSq < bestAllySq) { bestAllySq = dSq; nearAlly = al; }
      }
      if (nearAlly) {
        tx = nearAlly.x + 85; ty = nearAlly.y + rv.laneOffsetY * 0.45;
        targetUnit = nearAlly;
      } else if (deps.getState()!.rival && deps.getState()!.rival.respawnTimer <= 0) {
        tx = clamp(deps.getState()!.rival.x + (isArtillery ? 110 : -40), 420, deps.getWorld().W - 260);
        ty = clamp(deps.getState()!.rival.y + rv.laneOffsetY, 250, deps.getWorld().H - 210);
      }
    }

    // AI Hero Relic Altar Contest/Claim Priority (if altar active, healthy, and doesn't already hold 1 Special Relic)
    const nbAi = (deps.getState() as any).neutralBoss;
    if (nbAi && nbAi.altar && nbAi.altar.active && !rv.hasSpecialRelic && hpPct > 0.45) {
      const dAlt = Math.hypot(nbAi.altar.x - rv.x, nbAi.altar.y - rv.y);
      if (dAlt < 1200) {
        tx = nbAi.altar.x;
        ty = nbAi.altar.y;
      }
    }

    const dangerTower = deps.getState()!.towers.find((tw) => tw.team === "ally" && tw.hp > 0 && Math.hypot(rv.x - tw.x, rv.y - tw.y) < tw.range + 40);
    const hasWaveCover = deps.getState()!.enemies.some((e) => !e.isColossus && dangerTower && Math.hypot(e.x - dangerTower.x, e.y - dangerTower.y) < dangerTower.range);
    if (dangerTower && !hasWaveCover) {
      tx = Math.max(tx, dangerTower.x + dangerTower.range + 90);
    }

    const steerP = TERRAIN ? TERRAIN.steerAroundObstacles(rv, tx, ty) : { x: tx, y: ty };
    const dx = steerP.x - rv.x, dy = steerP.y - rv.y;
    const dist = Math.hypot(dx, dy);
    const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.75 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.65 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
    if (dist > 24) {
      rv.vx = (dx / dist) * spd;
      rv.vy = (dy / dist) * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, deps.getWorld().W, deps.getWorld().H);
      else {
        rv.x = clamp(rv.x, 180, deps.getWorld().W - 180);
        rv.y = clamp(rv.y, 220, deps.getWorld().H - 180);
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

    if (!rvSilenced && rv.s1Cd <= 0 && rv.mp >= 40 && targetUnit && aimDist < (isArtillery ? 520 : 380)) {
      rv.mp -= 40;
      rv.s1Cd = (isArtillery ? 6.2 : 5.6) * diff.cdMult;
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
            color: "#38bdf8", slowOnHit: 2.2, statusType: "chill"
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
            color: "#10b981", statusType: "chrono"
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
            color: "#d946ef", slowOnHit: 1.8, statusType: "poison"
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
            color: "#84cc16", slowOnHit: 1.6, statusType: "poison"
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
            color: "#eab308", statusType: "chrono"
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
            color: "#f97316", statusType: "burn"
          });
        });
      }
      AUDIO.sfx("s1");
    }

    if (!rvSilenced && rv.s2Cd <= 0 && rv.mp >= 45 && kaiVisible && dKai < 460) {
      rv.mp -= 45;
      rv.s2Cd = 9.5 * diff.cdMult;
      rv.castAnimT = 0.36;
      rv.stealthRevealT = 1.2;
      if (rv.variantKey === "frost") {
        const flankAng = aimAng + (Math.random() < 0.5 ? 1.1 : -1.1);
        rv.x = clamp(k.x + Math.cos(flankAng) * 125, 180, deps.getWorld().W - 180);
        rv.y = clamp(k.y + Math.sin(flankAng) * 105, 220, deps.getWorld().H - 180);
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
        addPopup(rv.x, rv.y - 44, `+${healSelf} Shield`, "#34d399");
        const nearAllies = (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3])
          .filter((allyB) => allyB && allyB !== rv && allyB.respawnTimer <= 0 && Math.hypot(allyB.x - rv.x, allyB.y - rv.y) <= 420)
          .sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)))
          .slice(0, 2);
        nearAllies.forEach((allyB) => {
          const healAlly = Math.round(allyB.maxHp * 0.10);
          allyB.hp = Math.min(allyB.maxHp, allyB.hp + healAlly);
          addShockwave(allyB.x, allyB.y, 120, "#10b981");
          addPopup(allyB.x, allyB.y - 44, `+${healAlly} Shield`, "#34d399");
        });
      } else if (rv.variantKey === "phantom") {
        const lowAlly = (deps.getState()!.enemyHeroes || [rv]).filter((b) => b && b.respawnTimer <= 0).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || rv;
        const healP = Math.round(lowAlly.maxHp * 0.16);
        lowAlly.hp = Math.min(lowAlly.maxHp, lowAlly.hp + healP);
        addShockwave(lowAlly.x, lowAlly.y, 130, "#d946ef");
        addPopup(lowAlly.x, lowAlly.y - 48, `${t("popPhantomMend")} +${healP}`, "#f5d0fe");
      } else if (rv.variantKey === "venom") {
        rv.x = clamp(k.x + Math.cos(aimAng + Math.PI) * 110, 180, deps.getWorld().W - 180);
        rv.y = clamp(k.y + Math.sin(aimAng + Math.PI) * 110, 220, deps.getWorld().H - 180);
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

    if (!rvSilenced && rv.ultCd <= 0 && rv.mp >= 85 && kaiVisible && dKai < (isArtillery ? 500 : 260)) {
      rv.mp -= 85;
      rv.ultCd = 20.0 * diff.cdMult;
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

    if (rv.atkCd <= 0 && targetUnit && aimDist < (isArtillery ? 360 : 120)) {
      rv.atkCd = 1.05 * diff.cdMult;
      rv.attackAnimT = 0.26;
      rv.stealthRevealT = 1.1;
      if (isArtillery) {
        if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
          fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
          x: rv.x, y: rv.y,
          vx: Math.cos(aimAng) * 490, vy: Math.sin(aimAng) * 490,
          r: 12, dmg: rv.atk, life: 0.9, color: rv.color
        });
      } else {
        if (targetUnit === k) {
          applyDamageToKai(rv.atk, true, rv);
        } else if (targetUnit.isPartner) {
          applyDamageToAllyPartner(targetUnit, rv.atk);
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
        rv.x = deps.getWorld().RIFT.x - 180; rv.y = deps.getWorld().LANE_Y;
        rv.retreating = false;
        rv.statuses = {};
        rv.dashTimer = 0;
        rv.slowTimer = 0;
        rv.stunTimer = 0;
        rivalBuyCounterRelic();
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
      rivalBuyCounterRelic();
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
        rv.x = deps.getWorld().RIFT.x - 165; rv.y = deps.getWorld().LANE_Y;
        rv.hp = rv.maxHp; rv.mp = rv.maxMp;
        rv.retreating = false;
        addShockwave(rv.x, rv.y, 120, "#c084fc");
        spawnParticles(rv.x, rv.y, "#c084fc", 22);
        rivalBuyCounterRelic();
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
    const lowHp = rv.hp < rv.maxHp * 0.30;
    const lowMp = rv.mp < rv.maxMp * 0.16;
    const canFinishKai = kaiVisible && k.hp < k.maxHp * 0.16 && distKai < 240;
    if ((lowHp || lowMp || (underAllyTower && !enemyMinionsNear)) && !canFinishKai) rv.retreating = true;
    else if (!underAllyTower && rv.hp > rv.maxHp * 0.72 && rv.mp > rv.maxMp * 0.50) rv.retreating = false;

    const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.45, 1 - 0.18 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.78 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.58 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
    if (rv.retreating) {
      const nearAllyPartner = (deps.getState()!.allyPartners || []).some((ap: any) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - rv.x, ap.y - rv.y) < 340);
      if (!atRiftBase && distRift > 420 && distKai > 390 && !nearAllyPartner && !underAllyTower) {
        rv.recallTimer = 3.2;
        addPopup(rv.x, rv.y - 68, t("rivalRecalling"), "#d8b4fe");
        deps.getState()!.voidBursts.push({ x: rv.x, y: rv.y, row: 3, rot: 0, size: 140, life: 0.5, maxLife: 0.5 });
        return;
      }
      const steerR = TERRAIN ? TERRAIN.steerAroundObstacles(rv, deps.getWorld().RIFT.x - 120, deps.getWorld().LANE_Y) : { x: deps.getWorld().RIFT.x - 120, y: deps.getWorld().LANE_Y };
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
      const incomingS1 = deps.getState()!.projectiles.find((p: { skillSlot?: string; x: number; y: number; vx: number; vy: number }) => p.skillSlot === "s1" && Math.hypot(p.x - rv.x, p.y - rv.y) < 165 && ((rv.x - p.x) * p.vx + (rv.y - p.y) * p.vy > 0));
      if (incomingS1) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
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

    const colossus = deps.getState()!.enemies.find((e) => e.isColossus);
    const kaiNearRiver = colossus && kaiVisible && Math.hypot(k.x - deps.getWorld().COLOSSUS_PIT.x, k.y - deps.getWorld().COLOSSUS_PIT.y) < 330;
    let goalX = deps.getWorld().W * 0.52, goalY = deps.getWorld().LANE_Y, combatTarget = null;

    if (kaiNearRiver) {
      goalX = k.x + 120; goalY = k.y;
      if (distKai < 380) combatTarget = { type: "kai", ref: k };
    } else if (distKai < 420) {
      combatTarget = { type: "kai", ref: k };
      const ang = Math.atan2(rv.y - k.y, rv.x - k.x);
      const prefDist = rv.mp < RIVAL_MANA_COST.bolt ? 98 : 205;
      goalX = k.x + Math.cos(ang) * prefDist;
      goalY = Math.max(240, Math.min(deps.getWorld().H - 180, k.y + Math.sin(ang + 0.35) * 155));
    } else {
      const nearAlly = deps.getState()!.allies.find((a) => Math.hypot(a.x - rv.x, a.y - rv.y) < 360);
      const nearAllyTower = deps.getState()!.towers.find((tw) => tw.team === "ally" && tw.hp > 0 && Math.hypot(tw.x - rv.x, tw.y - rv.y) < 320);
      const midContestX = deps.getWorld().W * 0.44;
      const contestSecret = deps.getState()!.secrets.find((sc: { x: number; y: number; claimed?: boolean; discovered?: boolean }) => !sc.claimed && Math.hypot(sc.x - rv.x, sc.y - rv.y) < 620 && sc.x >= midContestX);
      const contestNeutral = deps.getState()!.neutrals.find((n) => n.respawnTimer <= 0 && n.hp > 0 && Math.hypot(n.x - rv.x, n.y - rv.y) < 560 && n.x >= midContestX);
      if (nearAlly) { combatTarget = { type: "ally", ref: nearAlly }; goalX = nearAlly.x + 150; goalY = nearAlly.y; }
      else if (nearAllyTower && enemyMinionsNear) { combatTarget = { type: "tower", ref: nearAllyTower }; goalX = nearAllyTower.x + 185; goalY = deps.getWorld().LANE_Y; }
      else if (contestSecret && rv.hp > rv.maxHp * 0.55) { combatTarget = { type: "secret", ref: contestSecret }; goalX = contestSecret.x + 65; goalY = contestSecret.y; }
      else if (contestNeutral && rv.hp > rv.maxHp * 0.55) { combatTarget = { type: "neutral", ref: contestNeutral }; goalX = contestNeutral.x + 70; goalY = contestNeutral.y; }
      else {
        const frontEnemy = deps.getState()!.enemies.find((e) => !e.isColossus);
        goalX = frontEnemy ? Math.min(deps.getWorld().RIFT.x - 210, frontEnemy.x + 115) : deps.getWorld().W * 0.52;
        goalY = frontEnemy ? (frontEnemy.y + Math.sin(deps.getState()!.time * 0.9) * 28) : (deps.getWorld().LANE_Y + Math.sin(deps.getState()!.time * 0.9) * 55);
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
          } else if (combatTarget.type === "neutral" || combatTarget.type === "secret") {
            damageTarget(combatTarget, rv.atk, false, "melee", true);
          } else if (combatTarget.type === "ally") {
            ref.hp -= rv.atk;
            if (ref.hp <= 0) {
              const aIdx = deps.getState()!.allies.indexOf(ref);
              if (aIdx !== -1) deps.getState()!.allies.splice(aIdx, 1);
              rv.shards += 15;
              awardNearbyRivalsXp(ref.x, ref.y, 40, rv, 22);
            }
          } else if (combatTarget.type === "tower") {
            const allyOuterAlive = ref.requires ? deps.getState()!.towers.some((t) => t.id === ref.requires && t.hp > 0) : false;
            if (!allyOuterAlive) {
              const prevHp = ref.hp;
              let rem = rv.atk;
              if (ref.shield > 0) { const abs = Math.min(ref.shield, rem); ref.shield -= abs; rem -= abs; }
              ref.hp = Math.max(0, ref.hp - rem);
              if (prevHp > 0 && ref.hp <= 0) awardNearbyRivalsXp(ref.x, ref.y, 165, rv, 110);
            }
          }
          const lsMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
          if (rv.lifesteal > 0) rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(rv.atk * rv.lifesteal * lsMult));
          spawnParticles(ref.x, ref.y, "#c084fc", 7);
        } else if (rv.mp >= RIVAL_MANA_COST.bolt) {
          rv.castAnimT = 0.24;
          rv.mp -= RIVAL_MANA_COST.bolt;
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang) * 375, vy: Math.sin(ang) * 375,
            r: 10, dmg: rv.atk, pierce: false, hitIds: new Set(), life: 0.95, color: "#c084fc", team: "enemy", fromRival: true
          });
        }
      }
      if (!rvVoidSilenced && rv.s1Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s1 && combatTarget.type === "kai") {
        rv.castAnimT = 0.36;
        rv.mp -= RIVAL_MANA_COST.s1;
        rv.s1Cd = 6.8 * diff.cdMult * rv.cdMult;
        [-0.22, 0, 0.22].forEach(offset => {
          if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang + offset) * 395, vy: Math.sin(ang + offset) * 395,
            r: 12, dmg: rv.atk * 1.1, pierce: false, hitIds: new Set(), life: 1.05, color: "#4ade80", team: "enemy", fromRival: true, statusType: "poison"
          });
        });
      }
      if (!rvVoidSilenced && rv.ultCd <= 0 && rv.mp >= RIVAL_MANA_COST.ult && combatTarget.type === "kai" && distKai < 340) {
        rv.ultAnimT = 0.55;
        rv.mp -= RIVAL_MANA_COST.ult;
        rv.ultCd = 16.5 * diff.cdMult * rv.cdMult;
        deps.getState()!._lastClashBoss = rv;
        showUltComicBanner("void");
        deps.getState()!.telegraphs.push({ x: k.x, y: k.y, r: 108, t: 1.48, maxT: 1.48, dmg: Math.round((130 + rv.level * 12) * diff.multAtk), color: "#ec4899", kind: "void", fromRival: true, fromRivalRef: rv, statusSilence: 1.0, statusShred: 4.0 });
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
