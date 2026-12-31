import { updateSpyWards } from "./fogAndWards";
import type { AllyPartner, DifficultyDef, GameState, LangCode, MinionUnit, RivalHero, TowerUnit, WorldDef } from "./engineTypes";
import { isMovementPressed, type KeybindMap } from "./keybinds";
import { ensureMouseControlState, evaluateMouseOrder, isMouseTargetAlive, resetMouseControlState } from "./mouseControls";
import { updateNeutralBoss } from "./neutralBoss";
import { getHeroTier, getTierPalette, startChoreography, tickChoreography } from "./heroChoreography";
import { getCompanionActionTimings } from "./companionChoreography";
import { isPreBattleActive, tickPreBattleCountdown } from "./preBattle";
import { computeTowerDeficitAura } from "./combatBalance";
import { updateSquadCoordination } from "./squadCoordinator";
import { runSanctuaryCoopTick } from "./sanctuaryCoop";
import { tickLoadoutSkills } from "./loadoutSkills";

export interface SimTickDeps {
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getLang: () => LangCode;
  getCanvas: () => HTMLCanvasElement | null;
  getBaseZoom: () => number;
  getCalmMode: () => boolean;
  getSelectedMatchMode: () => string;
  getDiff: () => DifficultyDef;
  getKeybinds: () => KeybindMap;
  getAmbientMotes: () => { x: number; y: number; spd: number; phase: number; size: number }[];
  KEYS: Set<string>;
  getJoy: () => { active: boolean; vx: number; vy: number; coyote: number };
  t: (key: string) => string;
  AUDIO: Record<string, any>;
  TERRAIN: Record<string, any> | null;
  COMBAT: Record<string, any> | null;
  SQUAD: Record<string, any> | null;
  BANNERS: Record<string, any> | null;
  PARALLEL_KINGS: Record<string, any>;
  getBannerCtx: () => any;
  isKaiAtBaseShop: () => boolean;
  isPointInBush: (x: number, y: number) => boolean;
  isKaiHiddenFromRival: () => boolean;
  hasAllyMinionNear: (x: number, y: number, dist?: number) => boolean;
  getEnemyTargetsInRange: (x: number, y: number, r: number) => any[];
  damageTarget: (tObj: any, amt: number, fromKai?: boolean, src?: string) => void;
  applyDamageToKai: (dmg: number, fromRival?: boolean, attackerRef?: RivalHero | null) => void;
  applyDamageToAllyPartner: (partner: AllyPartner | null, dmg: number) => void;
  applyStatus: (unit: any, type: string, duration: number, dps?: number, fromKai?: boolean, addStacks?: number) => void;
  cleanseStatuses: (unit: any) => void;
  updateUnitStatuses: (unit: any, dt: number, unitKind: string) => void;
  castBasicAttack: () => void;
  castSkill: (slot: string, dx?: number, dy?: number) => void;
  updateParallelRival: (rv: RivalHero | null, dt: number) => void;
  updateRivalHero: (dt: number) => void;
  executeBossCounterUlt: (rv: RivalHero) => void;
  spawnMinionWave: (empowered?: boolean) => void;
  spawnColossus: () => void;
  gainKaiXp: (amount: number) => void;
  gainRivalXp: (amount: number, targetRival?: any) => void;
  awardNearbyRivalsXp: (killX: number, killY: number, baseXp: number, killerRef?: any, assistXp?: number) => any[];
  addResonance: (amount: number) => void;
  addPopup: (x: number, y: number, text: string, color?: string) => void;
  addShockwave: (x: number, y: number, r: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  addComicCallout: (x: number, y: number, text: string, color?: string, stroke?: string, size?: number) => void;
  triggerComicEdge: (color?: string, dur?: number) => void;
  showAnnouncer: (text: string) => void;
  showAphorismToast: (key: string) => void;
  showUltComicBanner: (who: string) => void;
  updateShopUI: () => void;
  renderEquippedStrip: () => void;
  syncHud: () => void;
  tryDetonateLotusMark: (unit: any, explicitType?: any) => boolean;
  spawnButterfly: (x: number, y: number) => void;
  triggerResonantBind: (targetUnit: any) => void;
  triggerSteamReaction: (unit: any) => void;
  registerClashHit: (isHeavy?: boolean) => void;
  finishMatch: (victory: boolean) => void;
  onPreBattleFinish?: () => void;
}

/**
 * Rate-limited hit-stop trigger (v7.5.1): caps single freeze at 55ms and enforces
 * a 0.45s cooldown so simultaneous 4v7 team-fight ults/kills never chain-freeze.
 */
export function triggerHitStop(state: any, duration: number, calmMode: boolean): void {
  if (!state || calmMode) return;
  if ((state.hitStopCd || 0) > 0) return;
  const capped = Math.min(0.055, Math.max(0, duration));
  state.hitStop = Math.max(state.hitStop || 0, capped);
  state.hitStopCd = 0.45;
}

export function createSimTick(deps: SimTickDeps) {
  const {
    t,
    AUDIO,
    TERRAIN,
    SQUAD,
    KEYS,
    isKaiAtBaseShop,
    isPointInBush,
    getEnemyTargetsInRange,
    damageTarget,
    applyDamageToKai,
    applyDamageToAllyPartner,
    applyStatus,
    cleanseStatuses,
    updateUnitStatuses,
    castBasicAttack,
    castSkill,
    updateParallelRival,
    updateRivalHero,
    executeBossCounterUlt,
    spawnMinionWave,
    spawnColossus,
    gainKaiXp,
    awardNearbyRivalsXp,
    addResonance,
    addPopup,
    addShockwave,
    spawnParticles,
    addComicCallout,
    showAnnouncer,
    showUltComicBanner,
    updateShopUI,
    renderEquippedStrip,
    syncHud,
    tryDetonateLotusMark,
    spawnButterfly,
    triggerResonantBind,
    triggerSteamReaction,
    registerClashHit,
    finishMatch,
  } = deps;

  let hudAcc = 0;

  function update(dt: number, rawDt?: number) {
    const st0 = deps.getState();
    if (!st0 || !st0.running || st0.ended) return;
    if (isPreBattleActive(st0)) {
      const shopOpenOnly = Boolean(
        st0.paused &&
        typeof document !== "undefined" &&
        (document.getElementById("shop-dialog") as HTMLDialogElement | null)?.open &&
        !["pause-dialog", "start-dialog", "end-dialog", "skills-dialog", "lore-dialog", "keybinds-dialog"]
          .some((id) => (document.getElementById(id) as HTMLDialogElement | null)?.open)
      );
      if (st0.paused && !shopOpenOnly) return;
      const pb = tickPreBattleCountdown(st0, dt);
      const k = st0.kai;
      if (k) {
        k.vx = 0;
        k.vy = 0;
        k.walkPhase = 0;
        k.animT += dt;
      }
      if (st0.allyPartners) st0.allyPartners.forEach((p: any) => { if (p) { p.vx = 0; p.vy = 0; p.animT = (p.animT || 0) + dt; } });
      if (st0.rival) { st0.rival.vx = 0; st0.rival.vy = 0; st0.rival.animT = (st0.rival.animT || 0) + dt; }
      if (st0.parallelRivals) st0.parallelRivals.forEach((rv: any) => { if (rv) { rv.vx = 0; rv.vy = 0; rv.animT = (rv.animT || 0) + dt; } });
      const motes = deps.getAmbientMotes();
      const wW = deps.getWorld().W;
      for (let i = 0; i < motes.length; i++) {
        motes[i].x = (motes[i].x + motes[i].spd * dt) % wW;
      }
      for (let i = st0.shockwaves.length - 1; i >= 0; i--) {
        const sw = st0.shockwaves[i];
        sw.life -= dt;
        sw.r = Math.max(0.5, sw.maxR * (1 - Math.max(0, sw.life) / Math.max(0.01, sw.maxLife || 0.01)));
        if (sw.life <= 0) st0.shockwaves.splice(i, 1);
      }
      for (let i = st0.particles.length - 1; i >= 0; i--) {
        const p = st0.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) st0.particles.splice(i, 1);
      }
      for (let i = st0.popups.length - 1; i >= 0; i--) {
        const pop = st0.popups[i];
        pop.y -= 32 * dt; pop.life -= dt;
        if (pop.life <= 0) st0.popups.splice(i, 1);
      }
      if (k && deps.getCanvas()) {
        const curZ = deps.getBaseZoom() * (deps.getCalmMode() ? 1.0 : (st0.camera.zoom || 1.0));
        const effW = Math.min(deps.getWorld().W, deps.getCanvas()!.clientWidth / Math.max(0.15, curZ));
        const effH = Math.min(deps.getWorld().H, deps.getCanvas()!.clientHeight / Math.max(0.15, curZ));
        const targetCamX = Math.max(0, Math.min(deps.getWorld().W - effW, k.x - effW / 2));
        const targetCamY = Math.max(0, Math.min(deps.getWorld().H - effH, k.y - effH / 2));
        const camSmooth = 1 - Math.exp(-10.5 * dt);
        st0.camera.x += (targetCamX - st0.camera.x) * camSmooth;
        st0.camera.y += (targetCamY - st0.camera.y) * camSmooth;
      }
      if (pb.tickedSecond && pb.secondsLeft <= 3 && pb.secondsLeft >= 1) {
        AUDIO.sfx("prebattle_tick");
      }
      if (pb.justFinished) {
        AUDIO.sfx("prebattle_go");
        showAnnouncer(t("preBattleGo"));
        if (k) {
          addShockwave(k.x, k.y, 185, "#fde047");
          spawnParticles(k.x, k.y, "#6ee7b7", 20);
        }
        if (typeof deps.onPreBattleFinish === "function") deps.onPreBattleFinish();
        else spawnMinionWave(false);
        syncHud();
        return;
      }
      hudAcc += dt;
      if (hudAcc >= 0.08 || pb.tickedSecond) {
        hudAcc = 0;
        syncHud();
      }
      return;
    }
    if (st0.paused) return;
    const ah = window.KaiMLBB.ANTI_HANG;
    if (ah) { ah.eventQueue.beginTick(); ah.perf.tickCount++; }
    const realStep = Math.max(dt, Math.min(0.25, typeof rawDt === "number" ? rawDt : dt));
    if ((st0 as any).hitStopCd > 0) { (st0 as any).hitStopCd = Math.max(0, (st0 as any).hitStopCd - realStep); }
    if (st0.hitStop > 0) { st0.hitStop = Math.max(0, st0.hitStop - realStep); return; }

    deps.getState()!.time += dt;
    const k = deps.getState()!.kai;
    k.animT += dt;
    const kChronoTick = (k.statuses && k.statuses.chrono) ? 0.7 : 1.0;
    k.atkCd = Math.max(0, k.atkCd - dt * kChronoTick);
    Object.keys(k.cds).forEach(key => { k.cds[key] = Math.max(0, k.cds[key] - dt * kChronoTick); });
    k.freezeImmuneTimer = Math.max(0, (k.freezeImmuneTimer || 0) - dt);
    k.reactionCd = Math.max(0, (k.reactionCd || 0) - dt);
    // Tick v6.0 Pending Counter-Ult, Co-Op Twin-Ult, Clash Break & Comic FX
    if (deps.getState()!.pendingCounterUlt) {
      deps.getState()!.pendingCounterUlt.timer -= dt;
      if (deps.getState()!.pendingCounterUlt.timer <= 0) {
        const bRef = deps.getState()!.pendingCounterUlt.boss;
        deps.getState()!.pendingCounterUlt = null;
        if (bRef && bRef.respawnTimer <= 0 && bRef.hp > 0 && !(bRef.statuses && (bRef.statuses.freeze || bRef.statuses.silence)) && (bRef.stunTimer || 0) <= 0) {
          executeBossCounterUlt(bRef);
        }
      }
    }
    if (deps.getState()!.pendingPartnerUlt) {
      deps.getState()!.pendingPartnerUlt.timer -= dt;
      if (deps.getState()!.pendingPartnerUlt.timer <= 0) {
        const p = deps.getState()!.pendingPartnerUlt.partner || deps.getState()!.allyPartner;
        deps.getState()!.pendingPartnerUlt = null;
        if (p && p.respawnTimer <= 0 && !(p.statuses && (p.statuses.freeze || p.statuses.silence))) {
          const _twU = getCompanionActionTimings(p.role || "support");
          p.cds.ult = p.role === "marksman" ? 22.0 : 24.0;
          p.mp = Math.max(0, p.mp - 70);
          p.ultAnimDur = _twU.ultDur;
          p.ultTouchdownAt = _twU.touchdownAt;
          p.ultAnimT = _twU.ultDur;
          const aKey = p.archetypeKey || "sage";
          if (p.role === "tank") {
            p.shield += 280; k.shield = (k.shield || 0) + 180;
            addShockwave(p.x, p.y, 240, "#d97706");
            AUDIO.sfx("ironwood_ult");
          } else if (p.role === "marksman") {
            addShockwave(p.x, p.y, 220, "#f43f5e");
            getEnemyTargetsInRange(p.x, p.y, 320).forEach(tObj => damageTarget(tObj, Math.round(p.atk * 1.8), false, "skill"));
            AUDIO.sfx("sunpetal_ult");
          } else {
            const healU = 220 + p.level * 16;
            k.hp = Math.min(k.maxHp, k.hp + healU); k.shield = (k.shield || 0) + 180;
            p.hp = Math.min(p.maxHp, p.hp + healU); p.shield = (p.shield || 0) + 180;
            addShockwave(p.x, p.y, 240, "#14b8a6");
            addShockwave(p.x, p.y, 170, "#fde047");
            AUDIO.sfx("sage_ult");
          }
          showUltComicBanner(aKey);
        }
      }
    }
    if (deps.getState()!.clashState && deps.getState()!.clashState.active) {
      deps.getState()!.clashState.timer -= dt;
      if (deps.getState()!.clashState.timer <= 0) deps.getState()!.clashState = null;
    }
    if (deps.getState()!.comicEdgeFx && deps.getState()!.comicEdgeFx.timer > 0) {
      deps.getState()!.comicEdgeFx.timer = Math.max(0, deps.getState()!.comicEdgeFx.timer - dt);
      if (deps.getState()!.comicEdgeFx.timer <= 0) deps.getState()!.comicEdgeFx = null;
    }
    if (deps.getState()!.comicCallouts) {
      for (let i = deps.getState()!.comicCallouts.length - 1; i >= 0; i--) {
        deps.getState()!.comicCallouts[i].life -= dt;
        if (deps.getState()!.comicCallouts[i].life <= 0) deps.getState()!.comicCallouts.splice(i, 1);
      }
    }
    let mythicCdChanged = false;
    if (k.itemCds) {
      Object.keys(k.itemCds).forEach(cid => {
        if (k.itemCds[cid] > 0) k.itemCds[cid] = Math.max(0, k.itemCds[cid] - dt);
      });
    }
    for (let si = 0; si < 6; si++) {
      const sl = k.inventory[si];
      if (sl && sl.kind === "mythic" && (sl.cd || 0) > 0) {
        const prevSec = Math.ceil(sl.cd || 0);
        sl.cd = Math.max(0, (sl.cd || 0) - dt);
        if (Math.ceil(sl.cd || 0) !== prevSec) mythicCdChanged = true;
      }
    }
    if (mythicCdChanged) renderEquippedStrip();
    k.blessingTimer = Math.max(0, k.blessingTimer - dt);
    k.overdriveTimer = Math.max(0, k.overdriveTimer - dt);

    if (Math.floor(deps.getState()!.time) !== Math.floor(deps.getState()!.time - dt)) {
      const stSh = deps.getState()!;
      const allyTw = (stSh.towers || []).filter((tw: any) => tw && tw.team === "ally" && tw.hp > 0).length;
      const enemyTw = (stSh.towers || []).filter((tw: any) => tw && tw.team === "enemy" && tw.hp > 0).length;
      const aura = computeTowerDeficitAura(allyTw, enemyTw);
      k.shards += Math.max(2, Math.round(2 * aura.allyPassiveShardMult));
      updateShopUI();
    }
    if (k.respawnTimer <= 0) {
      const atBaseRegen = Math.hypot(k.x - deps.getWorld().HEART.x, k.y - deps.getWorld().HEART.y) < 250 || isKaiAtBaseShop();
      const laneMpMult = atBaseRegen ? 1.0 : (k.terrainMpRegenMult || 1.0);
      k.mp = Math.min(k.maxMp, k.mp + (atBaseRegen ? 85 : k.mpRegen * laneMpMult) * dt);
      if (atBaseRegen) k.hp = Math.min(k.maxHp, k.hp + 185 * dt);
    }

    if (k.respawnTimer > 0) {
      k.respawnTimer -= dt;
      if (k.respawnTimer <= 0) {
        k.hp = k.maxHp; k.mp = k.maxMp; k.shield = 0; k.statuses = {}; k.stunTimer = 0; k.hasteTimer = 0; k.wardTimer = 0; k.slowTimer = 0; k.dashTimer = 0; k.s2PendingBloom = null; (k as any)._pendingCompUlt = null; (k as any).ultAnimT = 0; k.ultTimer = 0; k.recallTimer = 0; k.revitalizeTimer = 0; k.bufferedAction = null; k.bufferTimer = 0; k.parryWindow = 0; k._parriedThisDash = false; k.ambushReady = 0; k.breezeTimer = 0; k.combatTimer = 0; k.x = deps.getWorld().HEART.x + 180 * (deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1)); k.y = deps.getWorld().LANE_Y;
        resetMouseControlState(deps.getState());
        spawnParticles(k.x, k.y, "#6ee7b7", 18);
      }
    } else {
      let mx = 0, my = 0;
      const kb = deps.getKeybinds();
      if (isMovementPressed(kb, KEYS, "moveUp")) my -= 1;
      if (isMovementPressed(kb, KEYS, "moveDown")) my += 1;
      if (isMovementPressed(kb, KEYS, "moveLeft")) mx -= 1;
      if (isMovementPressed(kb, KEYS, "moveRight")) mx += 1;
      if (deps.getJoy().active || deps.getJoy().coyote > 0) {
        mx += deps.getJoy().vx; my += deps.getJoy().vy;
        if (!deps.getJoy().active) deps.getJoy().coyote = Math.max(0, deps.getJoy().coyote - dt);
      }
      k.stunTimer = Math.max(0, (k.stunTimer || 0) - dt);
      const kFrozen = Boolean(k.statuses && k.statuses.freeze);
      const kStunned = (k.stunTimer || 0) > 0;
      const kImmobilized = kFrozen || kStunned;
      const stTick = deps.getState()!;
      const mc = ensureMouseControlState(stTick);
      if (mc.ping) {
        mc.ping.life -= dt;
        if (mc.ping.life <= 0) mc.ping = null;
      }
      if (mc.hovered && !isMouseTargetAlive(mc.hovered, stTick)) mc.hovered = null;
      const manualMoveActive = Math.hypot(mx, my) > 0.05;
      if (mc.armedSkill && manualMoveActive) {
        const aimLen = Math.hypot(mx, my) || 1;
        mc.aimSource = "keyboard";
        mc.kbAimX = mx / aimLen;
        mc.kbAimY = my / aimLen;
      }
      const mouseSteer = evaluateMouseOrder(stTick, manualMoveActive, TERRAIN, dt, deps.getWorld());
      if (!manualMoveActive) {
        mx = mouseSteer.mx;
        my = mouseSteer.my;
        if (!kImmobilized && mouseSteer.faceDir !== null && Math.hypot(mx, my) <= 0.05) {
          k.facing = mouseSteer.faceDir;
        }
        if (mouseSteer.shouldAttack && !kImmobilized && k.atkCd <= 0 && k.dashTimer <= 0) {
          castBasicAttack();
        }
      }
      const kChillMult = (k.statuses && k.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (k.statuses.chill.stacks || 1)) : 1.0;
      const kChronoMult = (k.statuses && k.statuses.chrono) ? 0.75 : 1.0;
      const mlen = kImmobilized ? 0 : Math.hypot(mx, my);
      let targetVx = 0, targetVy = 0;
      if (mlen > 0.05) {
        k.recallTimer = 0;
        const capSpd = (k.breezeTimer > 0) ? 480 : 460;
        const spd = Math.min(capSpd, k.speed * (k.blessingTimer > 0 ? 1.22 : 1.0) * (k.overdriveTimer > 0 ? 1.18 : 1.0) * (k.speedBuffT > 0 ? 1.22 : 1.0) * (k.hasteTimer > 0 ? 1.35 : 1.0) * ((k.slowTimer || 0) > 0 ? 0.68 : 1.0) * kChillMult * kChronoMult * (k.terrainSpeedMult || 1.0));
        targetVx = (mx / Math.max(1, mlen)) * spd;
        targetVy = (my / Math.max(1, mlen)) * spd;
        if (Math.abs(targetVx) > 10) k.facing = targetVx > 0 ? 1 : -1;
      }
      const velBlend = 1 - Math.exp(-(mlen > 0.05 ? 18 : 22) * dt);
      k.vx += (targetVx - k.vx) * velBlend;
      k.vy += (targetVy - k.vy) * velBlend;
      if (mlen <= 0.05 && Math.hypot(k.vx, k.vy) < 4) { k.vx = 0; k.vy = 0; }
      const kSpdNow = Math.hypot(k.vx, k.vy);
      if (kSpdNow > 14 && k.dashTimer <= 0) {
        const kMoveRatio = Math.min(1.35, kSpdNow / Math.max(1, k.speed));
        const prevStride = Math.floor(k.walkPhase || 0);
        k.walkPhase = ((k.walkPhase || 0) + dt * (7.2 + kMoveRatio * 3.0)) % 4096;
        const currStride = Math.floor(k.walkPhase);
        if (currStride !== prevStride && (currStride % 2 === 0) && !deps.getCalmMode()) {
          spawnParticles(k.x - k.facing * 8, k.y + 16, "#e7e5d0", 2);
        }
      } else if (kSpdNow <= 14) {
        k.walkPhase = 0;
      }

      k.attackAnimT = Math.max(0, (k.attackAnimT || 0) - dt);
      k.speedBuffT = Math.max(0, (k.speedBuffT || 0) - dt);
      k.vitBuffT = Math.max(0, (k.vitBuffT || 0) - dt);
      k.manaBuffT = Math.max(0, (k.manaBuffT || 0) - dt);
      k.hasteTimer = Math.max(0, (k.hasteTimer || 0) - dt);
      k.wardTimer = Math.max(0, (k.wardTimer || 0) - dt);
      k.slowTimer = Math.max(0, (k.slowTimer || 0) - dt);
      if (k.vitBuffT > 0) k.hp = Math.min(k.maxHp, k.hp + 18 * dt);
      if (k.manaBuffT > 0) k.mp = Math.min(k.maxMp, k.mp + 16 * dt);
      k.castAnimT = Math.max(0, (k.castAnimT || 0) - dt);
      (k as any).ultAnimT = Math.max(0, ((k as any).ultAnimT || 0) - dt);
      k.hitAnimT = Math.max(0, (k.hitAnimT || 0) - dt);
      k.spinAnimT = Math.max(0, (k.spinAnimT || 0) - dt);
      k.parryWindow = Math.max(0, (k.parryWindow || 0) - dt);
      const { ascendedTo } = tickChoreography(k, dt);
      if (ascendedTo) {
        const ascPal = getTierPalette(ascendedTo);
        addShockwave(k.x, k.y, ascendedTo === 3 ? 170 : 130, ascPal.primary);
        if (ascendedTo === 3) addShockwave(k.x, k.y, 120, ascPal.secondary);
        spawnParticles(k.x, k.y, ascPal.primary, ascendedTo === 3 ? 28 : 18);
        addPopup(k.x, k.y - 62, ascendedTo === 3 ? "✦ TIER III CELESTIAL!" : "✦ TIER II AWAKENED!", ascPal.primary);
        AUDIO.sfx("purify");
      }
      // 120ms Input Buffer flush
      if (k.bufferTimer > 0 && k.bufferedAction) {
        k.bufferTimer -= dt;
        const ba = k.bufferedAction;
        if (ba.type === "attack" && k.atkCd <= 0) {
          k.bufferedAction = null; k.bufferTimer = 0; castBasicAttack();
        } else if (ba.type === "skill" && ba.slot && (k.cds[ba.slot] || 0) <= 0) {
          k.bufferedAction = null; k.bufferTimer = 0; castSkill(ba.slot, ba.dx, ba.dy);
        } else if (k.bufferTimer <= 0) {
          k.bufferedAction = null;
        }
      }
      if (Math.hypot(k.vx, k.vy) > 40 && Math.random() < 0.16 && !deps.getCalmMode()) {
        spawnParticles(k.x, k.y + 18, "#fef08a", 1);
      }
      if (Math.hypot(k.x - deps.getWorld().HEART.x, k.y - deps.getWorld().HEART.y) < 220 && k.statuses && Object.keys(k.statuses).length) {
        cleanseStatuses(k);
      }
      if (k.dashTimer > 0) {
        k.dashTimer -= dt;
        if (Math.random() < 0.72) deps.getState()!.afterimages.push({ x: k.x, y: k.y, kind: "kai", facing: k.facing, life: 0.24, maxLife: 0.24 });
        k.x += k.dashVx * dt; k.y += k.dashVy * dt;
        if (TERRAIN) TERRAIN.resolveObstacles(k, true, deps.getWorld().W, deps.getWorld().H);
        if (k.dashTimer <= 0) {
          if (k._vaultedThisDash) {
            k._vaultedThisDash = false;
            addPopup(k.x, k.y - 46, t("popVault"), "#6ee7b7");
            spawnParticles(k.x, k.y, "#6ee7b7", 10);
          }
          if (k.s2PendingBloom) {
            const { rk } = k.s2PendingBloom;
            const s2Hero = (k.s2PendingBloom as any).heroKey || (k as any).heroKey || "kai";
            const kTier = getHeroTier(k);
            const kPal = getTierPalette(kTier);
            k.s2PendingBloom = null;
            if (s2Hero === "ironwood") {
              addShockwave(k.x, k.y, 142 + (kTier - 1) * 20, "#f59e0b");
              addShockwave(k.x, k.y, 94 + (kTier - 1) * 14, "#fde68a");
              spawnParticles(k.x, k.y, "#fbbf24", 16 + (kTier - 1) * 6);
              getEnemyTargetsInRange(k.x, k.y, 145).forEach(tObj => {
                if (tObj.type === "rival" || tObj.type === "enemy") {
                  tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 0.95);
                  if (typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer, 2.0);
                }
                damageTarget(tObj, k.atk * (1.22 + (rk - 1) * 0.35), true, "s2");
                if (tObj.type === "rival" || tObj.ref.isColossus) tryDetonateLotusMark(tObj.ref);
              });
            } else if (s2Hero === "bug_king" || s2Hero.endsWith("_king")) {
              const vkColMap: Record<string, string> = {
                bug_king: "#c084fc", frost_king: "#38bdf8", clockwork_king: "#fbbf24",
                solar_king: "#fb923c", phantom_king: "#e879f9", venom_king: "#a3e635", storm_king: "#facc15"
              };
              const vkCol = vkColMap[s2Hero] || "#c084fc";
              addShockwave(k.x, k.y, 134 + (kTier - 1) * 18, vkCol);
              deps.getState()!.voidBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 220 + (kTier - 1) * 30, life: 0.34, maxLife: 0.34 });
              spawnParticles(k.x, k.y, vkCol, 16 + (kTier - 1) * 6);
              getEnemyTargetsInRange(k.x, k.y, 135).forEach(tObj => {
                if (tObj.ref && typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer, s2Hero === "frost_king" ? 2.4 : 1.6);
                damageTarget(tObj, k.atk * (1.24 + (rk - 1) * 0.35), true, "s2");
                if (tObj.type === "rival" || tObj.type === "enemy") {
                  if (s2Hero === "solar_king") applyStatus(tObj.ref, "burn", 3.5, k.atk * 0.35, true);
                  else if (s2Hero === "frost_king" || s2Hero === "storm_king") applyStatus(tObj.ref, "chill", 3.0, 0, true);
                  else applyStatus(tObj.ref, "poison", 4.0, k.atk * 0.32, true);
                }
              });
            } else {
              addShockwave(k.x, k.y, 115 + (kTier - 1) * 18, kTier === 1 ? "#fb7185" : kPal.primary);
              if (kTier >= 2) addShockwave(k.x, k.y, 84 + (kTier - 1) * 16, kPal.secondary);
              deps.getState()!.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 230 + (kTier - 1) * 34, life: 0.38, maxLife: 0.38 });
              spawnParticles(k.x, k.y, kTier === 1 ? "#fb7185" : kPal.primary, 14 + (kTier - 1) * 6);
              if (TERRAIN && deps.getState()!.terrain && deps.getState()!.terrain.dewBuds) {
                deps.getState()!.terrain.dewBuds.forEach((bud: any) => {
                  if (bud.ready && Math.hypot(bud.x - k.x, bud.y - k.y) <= 115 + bud.r) {
                    TERRAIN.popDewBud(deps.getState()!, bud, { addShockwave, spawnParticles, AUDIO });
                  }
                });
              }
              getEnemyTargetsInRange(k.x, k.y, 115).forEach(tObj => {
                if (tObj.ref && typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = 1.6;
                damageTarget(tObj, k.atk * (1.15 + (rk - 1) * 0.35), true, "s2");
                if (tObj.type === "rival" || tObj.type === "enemy") {
                  applyStatus(tObj.ref, "bleed", 4.4, k.atk * 0.4, true);
                  if (tObj.type === "rival" || tObj.ref.isColossus) tryDetonateLotusMark(tObj.ref);
                }
              });
            }
          }
        }
      } else {
        k.x += (k.vx + (k.terrainCurrVx || 0)) * dt;
        k.y += (k.vy + (k.terrainCurrVy || 0)) * dt;
        if (TERRAIN) TERRAIN.resolveObstacles(k, false, deps.getWorld().W, deps.getWorld().H);
        else {
          k.x = Math.max(40, Math.min(deps.getWorld().W - 40, k.x));
          k.y = Math.max(85, Math.min(deps.getWorld().H - 85, k.y));
        }
      }
      const prevInBush = Boolean(k.inBush);
      const prevHidden = Boolean(k.inBush && k.stealthRevealT <= 0);
      k.inBush = isPointInBush(k.x, k.y);
      if (prevInBush !== k.inBush) spawnParticles(k.x, k.y, "#34d399", 6);
      k.stealthRevealT = Math.max(0, (k.stealthRevealT || 0) - dt);
      const nowHidden = Boolean(k.inBush && k.stealthRevealT <= 0);
      if (nowHidden) k.ambushReady = 1.5;
      if (!prevHidden && nowHidden) AUDIO.sfx("bush_stealth");

      if (k.recallTimer > 0) {
        k.recallTimer -= dt;
        if (k.recallTimer <= 0) {
          const _recAdv = deps.getWorld().ADV_DIR ?? 1;
          const _isVoidRec = deps.getState()!.playerFaction === "void";
          k.x = deps.getWorld().SHOP_ZONE.x - 20 * _recAdv; k.y = deps.getWorld().SHOP_ZONE.y + 110; k.hp = k.maxHp; k.mp = k.maxMp;
          startChoreography(k, "teleport_arrive", { dur: 0.48 });
          addShockwave(k.x, k.y, 130, _isVoidRec ? "#c084fc" : "#fde047");
          addShockwave(k.x, k.y, 85, _isVoidRec ? "#a855f7" : "#6ee7b7");
          spawnParticles(k.x, k.y, _isVoidRec ? "#c084fc" : "#fde047", 28);
          AUDIO.sfx("buy");
          updateShopUI();
        }
      }
      if (k.revitalizeTimer > 0) {
        k.revitalizeTimer -= dt;
        if (Math.hypot(k.x - k.revX, k.y - k.revY) < 130) {
          k.hp = Math.min(k.maxHp, k.hp + k.maxHp * 0.07 * dt);
        }
      }
      // Playable companion touchdown-synced signature Ult detonation
      const pendingCompUlt = (k as any)._pendingCompUlt;
      if (pendingCompUlt) {
        const uDur = (k as any).ultAnimDur || 1.45;
        const uTd = (k as any).ultTouchdownAt || (pendingCompUlt.role === "tank" ? 0.70 : 0.72);
        const uT = (k as any).ultAnimT || 0;
        const uProg = uT > 0 ? (1 - uT / uDur) : 1;
        if (uProg >= uTd || uT <= 0) {
          (k as any)._pendingCompUlt = null;
          const rk = pendingCompUlt.rk || 1;
          if (pendingCompUlt.role === "support") {
            const healU = 240 + k.level * 18 + (rk - 1) * 65;
            k.hp = Math.min(k.maxHp, k.hp + healU);
            k.shield = Math.max(k.shield, 240 + rk * 75);
            cleanseStatuses(k);
            (deps.getState()!.allyPartners || []).forEach((ap: any) => {
              if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 420) {
                ap.hp = Math.min(ap.maxHp, ap.hp + healU);
                ap.shield = Math.max(ap.shield || 0, 200 + rk * 55);
                cleanseStatuses(ap);
              }
            });
            getEnemyTargetsInRange(k.x, k.y, 260).forEach(tObj => {
              if (tObj.type === "rival" || tObj.type === "enemy") {
                tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.15);
                if (typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer, 2.2);
              }
              damageTarget(tObj, k.atk * (1.55 + (rk - 1) * 0.32), true, "ult");
            });
            addShockwave(k.x, k.y, 260, "#14b8a6");
            addShockwave(k.x, k.y, 180, "#fde047");
            spawnParticles(k.x, k.y, "#5eead4", 22);
          } else if (pendingCompUlt.role === "tank") {
            const fortU = 460 + rk * 110;
            k.shield = Math.max(k.shield, fortU);
            (deps.getState()!.allyPartners || []).forEach((ap: any) => {
              if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 380) {
                ap.shield = Math.max(ap.shield || 0, Math.round(fortU * 0.55));
              }
            });
            getEnemyTargetsInRange(k.x, k.y, 250).forEach(tObj => {
              if (tObj.type === "rival" || tObj.type === "enemy") {
                tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.35);
                if (typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer, 2.4);
              }
              damageTarget(tObj, k.atk * (1.75 + (rk - 1) * 0.35), true, "ult");
            });
            addShockwave(k.x, k.y, 250, "#f59e0b");
            addShockwave(k.x, k.y, 170, "#fde68a");
            spawnParticles(k.x, k.y, "#fbbf24", 24);
          } else if (pendingCompUlt.role === "marksman") {
            const tx = pendingCompUlt.tx ?? k.x;
            const ty = pendingCompUlt.ty ?? k.y;
            getEnemyTargetsInRange(tx, ty, 220).forEach(tObj => {
              damageTarget(tObj, k.atk * (1.85 + (rk - 1) * 0.38), true, "ult");
              if (tObj.type === "rival" || tObj.type === "enemy") {
                applyStatus(tObj.ref, "burn", 4.0, k.atk * 0.35, true);
              }
            });
            addShockwave(tx, ty, 220, "#fb7185");
            addShockwave(tx, ty, 150, "#fde047");
            spawnParticles(tx, ty, "#fda4af", 24);
          }
        }
      }

      if (k.ultTimer > 0) {
        const prevUlt = k.ultTimer;
        const hKeyUlt = (k as any).heroKey || "kai";
        k.ultTimer -= dt;
        k.ultTickCd = (k.ultTickCd || 0) - dt;
        if (k.ultTickCd <= 0) {
          k.ultTickCd += 0.50; // Deterministic 0.50s pulse (identical at 30/60/120 FPS!)
          const rk = k.skillRanks.ult;
          const pulseDmg = k.atk * (0.55 + (rk - 1) * 0.15);
          if (hKeyUlt === "sunpetal") {
            const tx = (k as any).ultTargetX ?? k.x;
            const ty = (k as any).ultTargetY ?? k.y;
            getEnemyTargetsInRange(tx, ty, 185).forEach(tObj => damageTarget(tObj, pulseDmg, true, "ult"));
            addShockwave(tx, ty, 145, "#fb7185");
            spawnParticles(tx, ty, "#fde047", 8);
          } else if (hKeyUlt === "sage") {
            getEnemyTargetsInRange(k.x, k.y, 195).forEach(tObj => damageTarget(tObj, pulseDmg * 0.85, true, "ult"));
            k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.04));
            (deps.getState()!.allyPartners || []).forEach((ap: any) => {
              if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 240) {
                ap.hp = Math.min(ap.maxHp, ap.hp + Math.round(ap.maxHp * 0.05));
              }
            });
            deps.getState()!.allies.forEach((a: MinionUnit) => {
              if (Math.hypot(a.x - k.x, a.y - k.y) <= 220) {
                a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.08));
              }
            });
            addShockwave(k.x, k.y, 168, "#2dd4bf");
          } else if (hKeyUlt === "ironwood") {
            getEnemyTargetsInRange(k.x, k.y, 190).forEach(tObj => damageTarget(tObj, pulseDmg * 0.95, true, "ult"));
            addShockwave(k.x, k.y, 165, "#f59e0b");
          } else if (hKeyUlt === "bug_king" || hKeyUlt.endsWith("_king")) {
            const vkUltCols: Record<string, string> = {
              bug_king: "#c084fc", frost_king: "#38bdf8", clockwork_king: "#fbbf24",
              solar_king: "#fb923c", phantom_king: "#e879f9", venom_king: "#a3e635", storm_king: "#facc15"
            };
            const vkCol = vkUltCols[hKeyUlt] || "#c084fc";
            const vkStatus = hKeyUlt === "solar_king" ? "burn" : (hKeyUlt === "frost_king" || hKeyUlt === "storm_king") ? "chill" : hKeyUlt === "clockwork_king" ? "bleed" : "poison";
            getEnemyTargetsInRange(k.x, k.y, 185).forEach(tObj => {
              damageTarget(tObj, pulseDmg, true, "ult");
              if (tObj.type === "rival" || tObj.type === "enemy") {
                applyStatus(tObj.ref, vkStatus, 3.0, vkStatus === "chill" ? 0 : k.atk * 0.28, true);
              }
            });
            addShockwave(k.x, k.y, 172, vkCol);
            deps.getState()!.voidBursts.push({ x: k.x, y: k.y, row: 2, rot: deps.getState()!.time * 1.4, size: 320, life: 0.36, maxLife: 0.36 });
            spawnParticles(k.x, k.y, vkCol, 8);
          } else {
            getEnemyTargetsInRange(k.x, k.y, 170).forEach(tObj => damageTarget(tObj, pulseDmg, true, "ult"));
            // Act 2: Heal Allied Minions inside Sanctuary!
            deps.getState()!.allies.forEach((a: MinionUnit) => {
              if (Math.hypot(a.x - k.x, a.y - k.y) <= 170) {
                a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.06));
                spawnParticles(a.x, a.y, "#6ee7b7", 2);
              }
            });
            deps.getState()!.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: deps.getState()!.time * 1.4, size: 340, life: 0.38, maxLife: 0.38 });
          }
        }
        // Act 3: Closing Finale (Hero Kai Petal Supernova vs Companion Signature Finale)
        if (prevUlt > 0 && k.ultTimer <= 0) {
          k.ultTimer = 0;
          if (hKeyUlt === "sunpetal") {
            const tx = (k as any).ultTargetX ?? k.x;
            const ty = (k as any).ultTargetY ?? k.y;
            getEnemyTargetsInRange(tx, ty, 210).forEach(tObj => damageTarget(tObj, k.atk * 1.25, true, "ult"));
            addShockwave(tx, ty, 210, "#ef4444");
            addShockwave(tx, ty, 150, "#fde047");
            spawnParticles(tx, ty, "#fde047", 18);
          } else if (hKeyUlt === "sage" || hKeyUlt === "ironwood") {
            const finCol = hKeyUlt === "sage" ? "#14b8a6" : "#f59e0b";
            getEnemyTargetsInRange(k.x, k.y, 205).forEach(tObj => damageTarget(tObj, k.atk * 1.15, true, "ult"));
            addShockwave(k.x, k.y, 210, finCol);
            spawnParticles(k.x, k.y, finCol, 16);
          } else if (hKeyUlt === "bug_king" || hKeyUlt.endsWith("_king")) {
            const vkFinCols: Record<string, string> = {
              bug_king: "#c084fc", frost_king: "#38bdf8", clockwork_king: "#fbbf24",
              solar_king: "#fb923c", phantom_king: "#e879f9", venom_king: "#a3e635", storm_king: "#facc15"
            };
            const finCol = vkFinCols[hKeyUlt] || "#c084fc";
            const vkStatus = hKeyUlt === "solar_king" ? "burn" : (hKeyUlt === "frost_king" || hKeyUlt === "storm_king") ? "chill" : hKeyUlt === "clockwork_king" ? "bleed" : "poison";
            getEnemyTargetsInRange(k.x, k.y, 215).forEach(tObj => {
              damageTarget(tObj, k.atk * 1.35, true, "ult");
              if (tObj.type === "rival" || tObj.type === "enemy") {
                applyStatus(tObj.ref, vkStatus, 4.0, vkStatus === "chill" ? 0 : k.atk * 0.35, true);
                const dx = tObj.ref.x - k.x, dy = tObj.ref.y - k.y;
                const d = Math.hypot(dx, dy) || 1;
                tObj.ref.x += (dx / d) * 65;
                tObj.ref.y += (dy / d) * 65;
                if (TERRAIN) TERRAIN.resolveObstacles(tObj.ref, false, deps.getWorld().W, deps.getWorld().H);
              }
            });
            addShockwave(k.x, k.y, 225, finCol);
            addShockwave(k.x, k.y, 160, "#a855f7");
            deps.getState()!.voidBursts.push({ x: k.x, y: k.y, row: 3, rot: 0, size: 370, life: 0.52, maxLife: 0.52 });
            spawnParticles(k.x, k.y, finCol, 22);
            addPopup(k.x, k.y - 58, deps.getLang() === "zh" ? "虛空裂爆!" : "VOID CATACLYSM!", finCol);
            AUDIO.sfx("void_ult");
          } else {
            getEnemyTargetsInRange(k.x, k.y, 205).forEach(tObj => {
              damageTarget(tObj, k.atk * 1.35, true, "ult");
              if (tObj.type === "rival" || tObj.type === "enemy") {
                const dx = tObj.ref.x - k.x, dy = tObj.ref.y - k.y;
                const d = Math.hypot(dx, dy) || 1;
                tObj.ref.x += (dx / d) * 65;
                tObj.ref.y += (dy / d) * 65;
                if (TERRAIN) TERRAIN.resolveObstacles(tObj.ref, false, deps.getWorld().W, deps.getWorld().H);
              }
            });
            addShockwave(k.x, k.y, 220, "#fde047");
            addShockwave(k.x, k.y, 160, "#6ee7b7");
            deps.getState()!.vfxBursts.push({ x: k.x, y: k.y, row: 3, rot: 0, size: 380, life: 0.55, maxLife: 0.55 });
            for (let b = 0; b < 6; b++) spawnButterfly(k.x, k.y);
            addPopup(k.x, k.y - 58, t("popSupernova"), "#fde047");
            AUDIO.sfx("supernova");
          }
        }
      }
    }

    deps.getState()!.waveTimer -= dt;
    if (deps.getState()!.waveTimer <= 0) { const _adv = (deps.getWorld() as any).aiAdvantage; deps.getState()!.waveTimer = 16.5 * (_adv && _adv.enabled ? (_adv.waveCadenceMult || 0.85) : 1.0); spawnMinionWave(false); }
    updateSpyWards(dt, deps.getState()!, { lang: deps.getLang(), spawnParticles, addPopup, showAnnouncer, AUDIO });
    if (!deps.getState()!.enemies.some((e: MinionUnit) => e.isColossus)) {
      deps.getState()!.colossusTimer -= dt;
      if (deps.getState()!.colossusTimer <= 0) spawnColossus();
    }

    if (SQUAD) SQUAD.assignEnemyEngagementSlots(deps.getState()!);
    updateSquadCoordination(deps.getState()!, deps.getWorld(), dt);
    const _stCoop: any = deps.getState()!;
    runSanctuaryCoopTick(_stCoop, dt, { addPopup, addShockwave, addComicCallout, applyStatus, applyDamageToKai, spawnParticles, AUDIO });
    tickLoadoutSkills(_stCoop, dt, {
      getState: deps.getState, getWorld: deps.getWorld, TERRAIN, AUDIO: AUDIO as any,
      damageTarget, applyStatus, cleanseStatuses, getEnemyTargetsInRange,
      addShockwave, spawnParticles, addPopup, startChoreography,
    });
    if (_stCoop.chainLightningCd > 0) _stCoop.chainLightningCd = Math.max(0, _stCoop.chainLightningCd - dt);
    if (Array.isArray(_stCoop.chainLightningArcs) && _stCoop.chainLightningArcs.length > 0) {
      _stCoop.chainLightningArcs = _stCoop.chainLightningArcs.filter((a: any) => _stCoop.time - (a.createdAt + a.hopIndex * 0.065) <= a.duration + 0.05);
    }
    updateRivalHero(dt);
    (deps.getState()!.parallelRivals || [deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rv) => updateParallelRival(rv, dt));
    if (SQUAD && deps.getState()!.allyPartners && deps.getState()!.allyPartners.length) {
      SQUAD.updateAllyPartners(deps.getState()!, dt, {
        WORLD: deps.getWorld(), TERRAIN, AUDIO, t, addPopup, addShockwave, spawnParticles, showAnnouncer,
        showUltComicBanner, damageTarget, getEnemyTargetsInRange, cleanseStatuses, triggerResonantBind, applyStatus
      });
    }
    if (TERRAIN) {
      TERRAIN.updateTerrain(deps.getState()!, dt, { WORLD: deps.getWorld(), t, AUDIO, addPopup, addShockwave, spawnParticles, showAnnouncer, applyDamageToKai, triggerSteamReaction });
    }

    // Towers (Phase 3 Hero-Aggro Switching + Bush Vision Break + Ramping Anti-Hero Damage)
    deps.getState()!.towers.forEach((tw: TowerUnit) => {
      if (tw.hp <= 0) { tw.lockTarget = null; tw.heroAggroTarget = null; return; }
      tw.cd = Math.max(0, tw.cd - dt);
      (tw as any).beamTimer = Math.max(0, ((tw as any).beamTimer || 0) - dt);
      (tw as any).fireFlashT = Math.max(0, ((tw as any).fireFlashT || 0) - dt);
      if (tw.heroAggroTimer > 0) tw.heroAggroTimer = Math.max(0, tw.heroAggroTimer - dt);
      else tw.heroAggroTarget = null;
      let tgt = null;
      const kaiHidden = k.inBush && k.stealthRevealT <= 0;
      const eHeroes = (deps.getState()!.enemyHeroes && deps.getState()!.enemyHeroes.length) ? deps.getState()!.enemyHeroes : [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3];
      if (tw.team === "ally") {
        const aggTgt = tw.heroAggroTarget;
        if (aggTgt && eHeroes.includes(aggTgt) && aggTgt.respawnTimer <= 0 && !(k.wardTimer <= 0 && aggTgt.inBush && aggTgt.stealthRevealT <= 0) && Math.hypot(aggTgt.x - tw.x, aggTgt.y - tw.y) <= tw.range) {
          tgt = aggTgt;
        } else {
          tgt = deps.getState()!.enemies.find((e) => !e.isColossus && Math.hypot(e.x - tw.x, e.y - tw.y) <= tw.range);
          if (!tgt) {
            tgt = eHeroes.find((rv) => rv && rv.respawnTimer <= 0 && !(k.wardTimer <= 0 && rv.inBush && rv.stealthRevealT <= 0) && Math.hypot(rv.x - tw.x, rv.y - tw.y) <= tw.range) || null;
          }
        }
      } else {
        if (tw.heroAggroTarget === k && k.respawnTimer <= 0 && !kaiHidden && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) {
          tgt = k;
        } else {
          tgt = deps.getState()!.allies.find((a) => Math.hypot(a.x - tw.x, a.y - tw.y) <= tw.range);
          if (!tgt && deps.getState()!.allyPartners) tgt = deps.getState()!.allyPartners.find((ap) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - tw.x, ap.y - tw.y) <= tw.range) || null;
          if (!tgt && k.respawnTimer <= 0 && !kaiHidden && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) tgt = k;
        }
      }
      tw.lockTarget = tgt || null;
      if (!tgt) { tw.ramp = 0; return; }
      if (tw.cd > 0) return;
      const isHeroTgt = (tgt === k || (deps.getState()!.allyPartners && deps.getState()!.allyPartners.includes(tgt)) || eHeroes.includes(tgt));
      tw.ramp = isHeroTgt ? Math.min(4, tw.ramp + 1) : 0;
      const customAtk = typeof (tw as any).baseAtk === "number" && (tw as any).baseAtk > 0 ? (tw as any).baseAtk : null;
      const customCd = typeof (tw as any).baseCd === "number" && (tw as any).baseCd > 0 ? (tw as any).baseCd : null;
      const tgtLevel = (tgt && typeof (tgt as any).level === "number") ? (tgt as any).level : (k.level || 1);
      const heroScaleDmg = (customAtk ? Math.round(customAtk * 1.45) : (tw.team === "ally" ? 185 : 180)) + Math.min(70, Math.max(0, tgtLevel - 1) * 14);
      const baseDmg = isHeroTgt ? heroScaleDmg : (customAtk || 115);
      const dmg = Math.round(baseDmg * (1 + tw.ramp * 0.40));
      const stT = deps.getState()!;
      const reqOuterFallen = tw.requires ? stT.towers.some((ot: TowerUnit) => ot.id === tw.requires && ot.hp <= 0) : false;
      const twLv = (tw as any).tier === 3 || (Boolean(tw.requires) && reqOuterFallen) ? 3 : (tw.requires ? 2 : 1);
      (tw as any).towerLevel = twLv;
      (tw as any).fireFlashT = 0.18;
      tw.cd = customCd
        ? Number((customCd * (twLv === 3 ? 0.86 : (twLv === 2 ? 0.93 : 1.0))).toFixed(2))
        : (twLv === 3 ? 0.78 : (twLv === 2 ? 0.84 : 0.90));

      if (twLv >= 3) {
        // Level 3 Tower: Sure-Hit Lock-On Laser Beam (instant guaranteed hit inside fire zone!)
        (tw as any).beamTimer = 0.28;
        (tw as any).beamX = tgt.x;
        (tw as any).beamY = tgt.y;
        const laserDmg = Math.round(dmg * 1.15);
        if (tgt === k) {
          applyDamageToKai(laserDmg, false, null);
        } else if (stT.allyPartners && stT.allyPartners.includes(tgt)) {
          applyDamageToAllyPartner(tgt, laserDmg);
        } else if (eHeroes.includes(tgt)) {
          damageTarget({ type: "rival", ref: tgt }, laserDmg, false, "tower");
        } else if (tw.team === "ally") {
          damageTarget({ type: "enemy", ref: tgt }, laserDmg, false, "tower");
        } else {
          tgt.hp = Math.max(0, tgt.hp - laserDmg);
          if (tgt.hp <= 0) {
            const aIdx = stT.allies.indexOf(tgt);
            if (aIdx !== -1) stT.allies.splice(aIdx, 1);
            awardNearbyRivalsXp(tgt.x, tgt.y, 24);
          }
        }
        spawnParticles(tgt.x, tgt.y, tw.team === "ally" ? "#38bdf8" : "#f43f5e", 10);
        addShockwave(tgt.x, tgt.y, 44, tw.team === "ally" ? "#7dd3fc" : "#fb7185");
      } else {
        const ang = Math.atan2(tgt.y - (tw.y - 68), tgt.x - tw.x);
        const shotSpd = twLv === 2 ? 540 : 455;
        const shotType = twLv === 2 ? "electric" : "fireball";
        const shotCol = twLv === 2 ? (tw.team === "ally" ? "#38bdf8" : "#e879f9") : (tw.team === "ally" ? "#fb923c" : "#f43f5e");
        if (stT.projectiles.length >= 250) { stT.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        stT.projectiles.push({
          x: tw.x, y: tw.y - 68, vx: Math.cos(ang) * shotSpd, vy: Math.sin(ang) * shotSpd,
          r: twLv === 2 ? 11 : 13, dmg, pierce: false, hitIds: new Set(), life: 0.90,
          color: shotCol, team: tw.team, fromKai: false, towerShotType: shotType, towerLevel: twLv
        });
      }
    });

    // Base Defense Turrets (Heart Sanctuary & Enemy Obsidian Rift — range 390px, overcharged while any tower stands!)
    const baseState = deps.getState()!;
    const eHeroesBase = (baseState.enemyHeroes && baseState.enemyHeroes.length) ? baseState.enemyHeroes : [baseState.rival, baseState.rival2, baseState.rival3];
    const allyBase = baseState.heart;
    if (allyBase && allyBase.hp > 0) {
      allyBase.range = allyBase.range || 390;
      allyBase.cd = Math.max(0, (allyBase.cd || 0) - dt);
      allyBase.beamTimer = Math.max(0, (allyBase.beamTimer || 0) - dt);
      const heartProtected = baseState.towers.some((tw: TowerUnit) => tw.team === "ally" && tw.hp > 0);
      let hTgt: any = null;
      if (heartProtected) {
        hTgt = eHeroesBase.find((rv) => rv && rv.respawnTimer <= 0 && Math.hypot(rv.x - allyBase.x, rv.y - allyBase.y) <= allyBase.range) || null;
        if (!hTgt) hTgt = baseState.enemies.find((e) => Math.hypot(e.x - allyBase.x, e.y - allyBase.y) <= allyBase.range) || null;
      } else {
        hTgt = baseState.enemies.find((e) => Math.hypot(e.x - allyBase.x, e.y - allyBase.y) <= allyBase.range) || null;
        if (!hTgt) hTgt = eHeroesBase.find((rv) => rv && rv.respawnTimer <= 0 && Math.hypot(rv.x - allyBase.x, rv.y - allyBase.y) <= allyBase.range) || null;
      }
      allyBase.lockTarget = hTgt || null;
      if (!hTgt) {
        allyBase.ramp = 0;
      } else if (allyBase.cd <= 0) {
        const isHero = eHeroesBase.includes(hTgt);
        allyBase.ramp = isHero ? Math.min(4, (allyBase.ramp || 0) + 1) : 0;
        const baseDmg = isHero ? (heartProtected ? 420 : 290) : (heartProtected ? 240 : 155);
        const dmg = Math.round(baseDmg * (1 + allyBase.ramp * 0.45));
        allyBase.cd = heartProtected ? 0.68 : 0.80;
        allyBase.beamTimer = 0.20; allyBase.beamX = hTgt.x; allyBase.beamY = hTgt.y;
        const bAng = Math.atan2(hTgt.y - (allyBase.y - 68), hTgt.x - allyBase.x);
        if (baseState.projectiles.length >= 250) { baseState.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        baseState.projectiles.push({
          x: allyBase.x, y: allyBase.y - 68, vx: Math.cos(bAng) * 520, vy: Math.sin(bAng) * 520,
          r: 13, dmg, pierce: false, hitIds: new Set(), life: 0.95,
          color: "#fde047", team: "ally", fromKai: false,
          isBaseShot: true, originX: allyBase.x, originY: allyBase.y, baseKnockback: heartProtected ? 95 : 0
        });
        if (heartProtected && isHero && (!allyBase._warnT || baseState.time - allyBase._warnT > 2.2)) {
          allyBase._warnT = baseState.time;
          addPopup(allyBase.x, allyBase.y - 125, t("allyBaseDefense"), "#fde047");
        }
      }
    }

    const enemyBase = baseState.rift;
    if (enemyBase && enemyBase.hp > 0) {
      enemyBase.range = enemyBase.range || 390;
      enemyBase.cd = Math.max(0, (enemyBase.cd || 0) - dt);
      enemyBase.beamTimer = Math.max(0, (enemyBase.beamTimer || 0) - dt);
      const riftProtected = baseState.towers.some((tw: TowerUnit) => tw.team === "enemy" && tw.hp > 0);
      let rTgt: any = null;
      if (riftProtected) {
        if (k.respawnTimer <= 0 && Math.hypot(k.x - enemyBase.x, k.y - enemyBase.y) <= enemyBase.range) rTgt = k;
        if (!rTgt && baseState.allyPartners) rTgt = baseState.allyPartners.find((ap) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - enemyBase.x, ap.y - enemyBase.y) <= enemyBase.range) || null;
        if (!rTgt) rTgt = baseState.allies.find((a) => Math.hypot(a.x - enemyBase.x, a.y - enemyBase.y) <= enemyBase.range) || null;
      } else {
        rTgt = baseState.allies.find((a) => Math.hypot(a.x - enemyBase.x, a.y - enemyBase.y) <= enemyBase.range) || null;
        if (!rTgt && baseState.allyPartners) rTgt = baseState.allyPartners.find((ap) => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - enemyBase.x, ap.y - enemyBase.y) <= enemyBase.range) || null;
        if (!rTgt && k.respawnTimer <= 0 && Math.hypot(k.x - enemyBase.x, k.y - enemyBase.y) <= enemyBase.range) rTgt = k;
      }
      enemyBase.lockTarget = rTgt || null;
      if (!rTgt) {
        enemyBase.ramp = 0;
      } else if (enemyBase.cd <= 0) {
        const isHero = (rTgt === k || Boolean(baseState.allyPartners && baseState.allyPartners.includes(rTgt)));
        enemyBase.ramp = isHero ? Math.min(4, (enemyBase.ramp || 0) + 1) : 0;
        const baseDmg = isHero ? (riftProtected ? 460 : 290) : (riftProtected ? 280 : 155);
        const dmg = Math.round(baseDmg * (1 + enemyBase.ramp * (riftProtected ? 0.50 : 0.45)));
        enemyBase.cd = riftProtected ? 0.65 : 0.82;
        enemyBase.beamTimer = 0.22; enemyBase.beamX = rTgt.x; enemyBase.beamY = rTgt.y;
        const bAng = Math.atan2(rTgt.y - (enemyBase.y - 68), rTgt.x - enemyBase.x);
        if (baseState.projectiles.length >= 250) { baseState.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
        baseState.projectiles.push({
          x: enemyBase.x, y: enemyBase.y - 68, vx: Math.cos(bAng) * 540, vy: Math.sin(bAng) * 540,
          r: 14, dmg, pierce: false, hitIds: new Set(), life: 0.95,
          color: riftProtected ? "#f43f5e" : "#c084fc", team: "enemy", fromKai: false,
          isBaseShot: true, originX: enemyBase.x, originY: enemyBase.y, baseKnockback: riftProtected ? 120 : 0
        });
        if (riftProtected && rTgt === k && (!enemyBase._warnT || baseState.time - enemyBase._warnT > 1.8)) {
          enemyBase._warnT = baseState.time;
          addPopup(enemyBase.x, enemyBase.y - 135, t("baseDefenseWarn"), "#fb7185");
          AUDIO.sfx("tower_aggro");
        }
      }
    }

    // Allies
    for (let i = deps.getState()!.allies.length - 1; i >= 0; i--) {
      const a = deps.getState()!.allies[i];
      if (a.hp <= 0) { deps.getState()!.allies.splice(i, 1); continue; }
      a.animT += dt; a.atkCd = Math.max(0, a.atkCd - dt);
      let tgt: any = null;
      const stA = deps.getState()!;
      const aSearchR = (a as any).isRanged ? 265 : 175;
      const rSqA = aSearchR * aSearchR;
      const eH = (stA.enemyHeroes && stA.enemyHeroes.length) ? stA.enemyHeroes : [stA.rival, stA.rival2, stA.rival3];
      for (let j = 0; j < eH.length && !tgt; j++) {
        const rv = eH[j];
        if (rv && rv.respawnTimer <= 0) {
          if (TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(a.x, a.y, rv.x, rv.y)) continue;
          const dx = rv.x - a.x, dy = rv.y - a.y, dSq = dx * dx + dy * dy;
          if (dSq <= rSqA) tgt = { type: "rival", ref: rv, dist: Math.sqrt(dSq) };
        }
      }
      for (let j = 0; j < stA.enemies.length && !tgt; j++) {
        const en = stA.enemies[j];
        if (!en || en.hp <= 0 || en.isColossus) continue;
        if (TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(a.x, a.y, en.x, en.y)) continue;
        const dx = en.x - a.x, dy = en.y - a.y, dSq = dx * dx + dy * dy;
        if (dSq <= rSqA) tgt = { type: "enemy", ref: en, dist: Math.sqrt(dSq) };
      }
      for (let j = 0; j < stA.towers.length && !tgt; j++) {
        const tw = stA.towers[j];
        if (tw.team === "enemy" && tw.hp > 0) {
          const dx = tw.x - a.x, dy = tw.y - a.y, dSq = dx * dx + dy * dy;
          if (dSq <= rSqA) tgt = { type: "tower", ref: tw, dist: Math.sqrt(dSq) };
        }
      }
      if (!tgt && stA.rift.hp > 0) {
        const dx = stA.rift.x - a.x, dy = stA.rift.y - a.y, dSq = dx * dx + dy * dy;
        if (dSq <= rSqA) tgt = { type: "rift", ref: stA.rift, dist: Math.sqrt(dSq) };
      }
      const spd = a.spd * (k.overdriveTimer > 0 ? 1.25 : 1.0);
      const aAtkRange = (a as any).isRanged ? ((a as any).atkRange || 235) : 56;
      const effAtkRange = (tgt && (tgt.type === "tower" || tgt.type === "rift"))
        ? Math.max(aAtkRange, (tgt.type === "rift" ? 84 : 36) + (a.r || 18) + 14)
        : aAtkRange;
      if (tgt && tgt.dist < effAtkRange) {
        if (a.atkCd <= 0) {
          a.atkCd = (a as any).isRanged ? 1.15 : 1.0;
          if ((a as any).isRanged) {
            const dx = tgt.ref.x - a.x, dy = tgt.ref.y - a.y, d = Math.hypot(dx, dy) || 1;
            if (stA.projectiles.length < 250) {
              stA.projectiles.push({
                x: a.x, y: a.y - 8, vx: (dx / d) * 520, vy: (dy / d) * 520,
                r: 6, dmg: 0, color: "#fde047", life: 0.65, team: "ally", fromAlly: true, fromMinion: true, cosmetic: true, hitIds: new Set()
              });
            }
            damageTarget(tgt, a.atk, false);
          } else {
            damageTarget(tgt, a.atk, false);
          }
        }
      } else if (tgt) {
        const dx = tgt.ref.x - a.x, dy = tgt.ref.y - a.y, d = Math.hypot(dx, dy) || 1;
        a.x += (dx / d) * spd * dt; a.y += (dy / d) * spd * dt;
      } else {
        const converge = Math.abs(deps.getWorld().RIFT.x - a.x) < 920;
        const baseLaneY = converge ? deps.getWorld().LANE_Y : (a.laneY || deps.getWorld().LANE_Y);
        const _aAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1); const lookX = _aAdv > 0 ? Math.min(deps.getWorld().RIFT.x, a.x + 72) : Math.max(deps.getWorld().RIFT.x, a.x - 72);
        const bridgeY = (!converge && TERRAIN && typeof TERRAIN.getBridgeDeckTargetY === "function")
          ? TERRAIN.getBridgeDeckTargetY(lookX, baseLaneY)
          : null;
        const tx = bridgeY !== null ? lookX : deps.getWorld().RIFT.x;
        const ty = bridgeY !== null ? bridgeY : baseLaneY;
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
        a.x += (dx / d) * spd * dt; a.y += (dy / d) * spd * dt;
      }
    }

    // v8.54.0 Spatial-bucketed minion separation (uncapped — prevents clumping on 36-54 minion multi-lane waves)
    const allyList = deps.getState()!.allies;
    const allyBuckets = new Map<number, MinionUnit[]>();
    for (let i = 0; i < allyList.length; i++) {
      const m = allyList[i];
      const bKey = (Math.floor(m.x / 64) << 12) ^ Math.floor(m.y / 64);
      let b = allyBuckets.get(bKey);
      if (!b) { b = []; allyBuckets.set(bKey, b); }
      b.push(m);
    }
    for (let i = 0; i < allyList.length; i++) {
      const m1 = allyList[i];
      const bx = Math.floor(m1.x / 64), by = Math.floor(m1.y / 64);
      for (let ox = 0; ox <= 1; ox++) {
        for (let oy = (ox === 0 ? 0 : -1); oy <= 1; oy++) {
          const bucket = allyBuckets.get(((bx + ox) << 12) ^ (by + oy));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const m2 = bucket[j];
            if (m2 === m1) continue;
            if (ox === 0 && oy === 0 && m2.x < m1.x) continue;
            const sdx = m2.x - m1.x, sdy = m2.y - m1.y;
            const sdSq = sdx * sdx + sdy * sdy;
            if (sdSq > 0.0001 && sdSq < 784) {
              const sd = Math.sqrt(sdSq);
              const push = (28 - sd) * 0.25;
              const nx = sdx / sd, ny = sdy / sd;
              m1.x -= nx * push; m1.y -= ny * push;
              m2.x += nx * push; m2.y += ny * push;
            }
          }
        }
      }
    }
    if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
      for (let i = 0; i < allyList.length; i++) {
        TERRAIN.resolveObstacles(allyList[i], false, deps.getWorld().W, deps.getWorld().H);
      }
    }

    // Enemies
    for (let i = deps.getState()!.enemies.length - 1; i >= 0; i--) {
      const e = deps.getState()!.enemies[i];
      e.animT += dt; e.atkCd = Math.max(0, e.atkCd - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.stunTimer = Math.max(0, (e.stunTimer || 0) - dt);
      e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.stunTimer > 0) continue;

      if (e.isColossus) {
        const pit = deps.getWorld().COLOSSUS_PIT;
        const dk = k.respawnTimer <= 0 ? Math.hypot(k.x - e.x, k.y - e.y) : Infinity;
        const dkPit = k.respawnTimer <= 0 ? Math.hypot(k.x - pit.x, k.y - pit.y) : Infinity;
        const dp = Math.hypot(pit.x - e.x, pit.y - e.y);
        const wallBlocked = Boolean(
          TERRAIN &&
          typeof TERRAIN.isBlockedByWall === "function" &&
          (TERRAIN.isBlockedByWall(e.x, e.y, k.x, k.y) || TERRAIN.isBlockedByWall(pit.x, pit.y, k.x, k.y))
        );
        if (!wallBlocked && dk < 250 && dkPit < 260 && dp < 200) {
          if (dk > 68) { e.x += ((k.x - e.x) / dk) * e.spd * dt; e.y += ((k.y - e.y) / dk) * e.spd * dt; }
          else if (e.atkCd <= 0) { e.atkCd = 1.45; applyDamageToKai(e.atk); }
          e.skillCd -= dt;
          if (e.skillCd <= 0) {
            e.skillCd = 4.6;
            deps.getState()!.telegraphs.push({ x: k.x, y: k.y, r: 92, t: 1.15, maxT: 1.15, dmg: 105, color: "#a855f7" });
          }
        } else {
          if (dp > 14) {
            e.x += ((pit.x - e.x) / dp) * e.spd * 1.15 * dt;
            e.y += ((pit.y - e.y) / dp) * e.spd * 1.15 * dt;
          }
          if (e.hp < e.maxHp) {
            e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (dp > 14 ? 0.08 : 0.04) * dt);
          }
        }
        if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
          TERRAIN.resolveObstacles(e, false, deps.getWorld().W, deps.getWorld().H);
        }
        continue;
      }

      const eRanged = Boolean((e as any).isRanged);
      const eSearchR = eRanged ? 250 : 120;
      const eAtkRange = eRanged ? ((e as any).atkRange || 235) : 62;
      let target = null, kind = null;
      const nearAlly = deps.getState()!.allies.find((a) =>
        a.hp > 0 &&
        Math.hypot(a.x - e.x, a.y - e.y) < eSearchR &&
        !(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(e.x, e.y, a.x, a.y))
      );
      if (nearAlly) { target = nearAlly; kind = "ally"; }
      if (!target && deps.getState()!.allyPartners) {
        const nearPartner = deps.getState()!.allyPartners.find((ap) =>
          ap && ap.respawnTimer <= 0 && ap.hp > 0 &&
          Math.hypot(ap.x - e.x, ap.y - e.y) < eSearchR &&
          !(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(e.x, e.y, ap.x, ap.y))
        );
        if (nearPartner) { target = nearPartner; kind = "partner"; }
      }
      if (!target) {
        const tw = deps.getState()!.towers.find((t2) => t2.team === "ally" && t2.hp > 0 && Math.hypot(t2.x - e.x, t2.y - e.y) < Math.max(76, eAtkRange));
        if (tw) { target = tw; kind = "tower"; }
      }
      if (!target && Math.hypot(deps.getState()!.heart.x - e.x, deps.getState()!.heart.y - e.y) < Math.max(82, eAtkRange)) { target = deps.getState()!.heart; kind = "heart"; }
      if (!target && k.respawnTimer <= 0 &&
          Math.hypot(k.x - e.x, k.y - e.y) < (eRanged ? eAtkRange : 58) &&
          !(TERRAIN && typeof TERRAIN.isBlockedByWall === "function" && TERRAIN.isBlockedByWall(e.x, e.y, k.x, k.y))) {
        target = k; kind = "kai";
      }

      const effEnemyAtkRange = (kind === "tower" || kind === "heart")
        ? Math.max(eAtkRange, (kind === "heart" ? 84 : 36) + (e.r || 18) + 14)
        : eAtkRange;
      if (target && Math.hypot(target.x - e.x, target.y - e.y) < effEnemyAtkRange) {
        if (e.atkCd <= 0) {
          e.atkCd = eRanged ? 1.2 : 1.05;
          if (eRanged) {
            const dx = target.x - e.x, dy = target.y - e.y, d = Math.hypot(dx, dy) || 1;
            if (deps.getState()!.projectiles.length < 250) deps.getState()!.projectiles.push({
              x: e.x, y: e.y - 8, vx: (dx / d) * 480, vy: (dy / d) * 480,
              r: 6, dmg: 0, color: "#c084fc", life: 0.65, fromRival: true, cosmetic: true
            });
          }
          if (kind === "kai") applyDamageToKai(e.atk);
          else if (kind === "partner") applyDamageToAllyPartner(target, e.atk);
          else if (kind === "ally") {
            target.hp -= e.atk;
            if (target.hp <= 0) {
              const aIdx = deps.getState()!.allies.indexOf(target);
              if (aIdx !== -1) deps.getState()!.allies.splice(aIdx, 1);
              awardNearbyRivalsXp(target.x, target.y, 38);
            }
          }
          else if (kind === "tower") {
            const locked = target.requires ? deps.getState()!.towers.some((t: TowerUnit) => t.id === target.requires && t.hp > 0) : false;
            if (!locked) {
              const prevHp = target.hp;
              let rem = e.atk;
              if (target.shield > 0) { const abs = Math.min(target.shield, rem); target.shield -= abs; rem -= abs; }
              target.hp = Math.max(0, target.hp - rem);
              if (prevHp > 0 && target.hp <= 0) awardNearbyRivalsXp(target.x, target.y, 165);
            }
          } else if (kind === "heart") {
            const heartLocked = deps.getState()!.towers.some((t: TowerUnit) => t.team === "ally" && t.hp > 0);
            if (!heartLocked) {
              deps.getState()!.heart.hp = Math.max(0, deps.getState()!.heart.hp - e.atk);
              if (deps.getState()!.heart.hp <= 0) { finishMatch(false); return; }
            }
          }
        }
      } else {
        const converge = Math.abs(e.x - deps.getWorld().HEART.x) < 920;
        const baseLaneY = converge ? deps.getWorld().LANE_Y : (e.laneY || deps.getWorld().LANE_Y);
        const _eAdv = deps.getWorld().ADV_DIR ?? (deps.getWorld().HEART.x < deps.getWorld().RIFT.x ? 1 : -1); const lookX = _eAdv > 0 ? Math.max(deps.getWorld().HEART.x, e.x - 72) : Math.min(deps.getWorld().HEART.x, e.x + 72);
        const bridgeY = (!target && !converge && TERRAIN && typeof TERRAIN.getBridgeDeckTargetY === "function")
          ? TERRAIN.getBridgeDeckTargetY(lookX, baseLaneY)
          : null;
        const tx = target ? target.x : (bridgeY !== null ? lookX : deps.getWorld().HEART.x);
        const ty = target ? target.y : (bridgeY !== null ? bridgeY : baseLaneY);
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
        const spd = e.spd * (e.slowTimer > 0 ? 0.55 : 1.0);
        e.x += (dx / d) * spd * dt; e.y += (dy / d) * spd * dt;
      }
    }

    // v8.54.0 Spatial-bucketed enemy minion separation (uncapped — prevents clumping on 36-54 minion waves)
    const enemyList = deps.getState()!.enemies;
    const enemyBuckets = new Map<number, MinionUnit[]>();
    for (let i = 0; i < enemyList.length; i++) {
      const m = enemyList[i];
      if (!m || m.isColossus) continue;
      const bKey = (Math.floor(m.x / 64) << 12) ^ Math.floor(m.y / 64);
      let b = enemyBuckets.get(bKey);
      if (!b) { b = []; enemyBuckets.set(bKey, b); }
      b.push(m);
    }
    for (let i = 0; i < enemyList.length; i++) {
      const m1 = enemyList[i];
      if (!m1 || m1.isColossus) continue;
      const bx = Math.floor(m1.x / 64), by = Math.floor(m1.y / 64);
      for (let ox = 0; ox <= 1; ox++) {
        for (let oy = (ox === 0 ? 0 : -1); oy <= 1; oy++) {
          const bucket = enemyBuckets.get(((bx + ox) << 12) ^ (by + oy));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const m2 = bucket[j];
            if (m2 === m1) continue;
            if (ox === 0 && oy === 0 && m2.x < m1.x) continue;
            const sdx = m2.x - m1.x, sdy = m2.y - m1.y;
            const sdSq = sdx * sdx + sdy * sdy;
            if (sdSq > 0.0001 && sdSq < 784) {
              const sd = Math.sqrt(sdSq);
              const push = (28 - sd) * 0.25;
              const nx = sdx / sd, ny = sdy / sd;
              m1.x -= nx * push; m1.y -= ny * push;
              m2.x += nx * push; m2.y += ny * push;
            }
          }
        }
      }
    }
    if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
      for (let i = 0; i < enemyList.length; i++) {
        const m = enemyList[i];
        if (m && !m.isColossus) {
          TERRAIN.resolveObstacles(m, false, deps.getWorld().W, deps.getWorld().H);
        }
      }
    }

    // Telegraphs, Projectiles, Shockwaves, Particles, Butterflies, Popups
    for (let i = deps.getState()!.telegraphs.length - 1; i >= 0; i--) {
      const tg = deps.getState()!.telegraphs[i];
      tg.t -= dt;
      if (tg.t <= 0) {
        if (tg.spawnVolley && tg.kind === "clockwork") {
          const baseAng = tg.aimAng || 0;
          [-0.36, -0.18, 0, 0.18, 0.36].forEach(off => {
            if (deps.getState()!.projectiles.length >= 250) { deps.getState()!.projectiles.shift(); if (window.KaiMLBB.ANTI_HANG) window.KaiMLBB.ANTI_HANG.perf.cappedProjectilesTotal++; }
          deps.getState()!.projectiles.push({
              fromKai: false, fromRival: true, fromRivalRef: tg.fromRivalRef || null, elemRow: 1,
              x: tg.x, y: tg.y,
              vx: Math.cos(baseAng + off) * 510, vy: Math.sin(baseAng + off) * 510,
              r: 17, dmg: tg.dmg, life: 1.3, color: "#34d399", statusType: tg.statusType || null,
              kingProjStyle: "clockwork_ult", kingTier: (tg.fromRivalRef && ((tg.fromRivalRef.relics && tg.fromRivalRef.relics.length >= 2) || (tg.fromRivalRef.level || 1) >= 9)) ? 3 : 2
            });
          });
          deps.getState()!.elemBursts.push({ x: tg.x, y: tg.y, row: 1, colOverride: 3, rot: 0, size: 170, life: 0.42, maxLife: 0.42 });
          addShockwave(tg.x, tg.y, 145, "#10b981");
        } else {
          if (k.respawnTimer <= 0 && Math.hypot(k.x - tg.x, k.y - tg.y) <= tg.r + k.r) {
            applyDamageToKai(tg.dmg, Boolean(tg.fromRival), tg.fromRivalRef || null);
            if (tg.slowOnHit) {
              const fInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
              k.slowTimer = Math.max(k.slowTimer || 0, fInWater ? tg.slowOnHit * 1.3 : tg.slowOnHit);
              if (fInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
            }
            if (tg.statusType) applyStatus(k, tg.statusType, 4.2, ((tg.fromRivalRef && tg.fromRivalRef.atk) || deps.getState()!.rival.atk) * 0.32, false, tg.statusStacks || 1);
            if (tg.statusSilence) applyStatus(k, "silence", tg.statusSilence, 0, false);
            if (tg.statusShred) applyStatus(k, "shred", tg.statusShred, 0, false);
          }
          if (tg.hitsAllies) {
            const al = deps.getState()!.allies;
            for (let ai = al.length - 1; ai >= 0; ai--) {
              const a = al[ai];
              if (Math.hypot(a.x - tg.x, a.y - tg.y) <= tg.r + a.r) {
                a.hp -= Math.round(tg.dmg * 0.72);
                if (a.hp <= 0) {
                  al.splice(ai, 1);
                  awardNearbyRivalsXp(a.x, a.y, 38, tg.fromRivalRef || null, 24);
                }
              }
            }
            const aps = deps.getState()!.allyPartners || [];
            for (let pi = 0; pi < aps.length; pi++) {
              const ap = aps[pi];
              if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - tg.x, ap.y - tg.y) <= tg.r + (ap.r || 22)) {
                applyDamageToAllyPartner(ap, Math.round(tg.dmg * 0.72));
                if (tg.statusType) applyStatus(ap, tg.statusType, 3.6, ((tg.fromRivalRef && tg.fromRivalRef.atk) || deps.getState()!.rival.atk) * 0.24, false);
              }
            }
          }
          addShockwave(tg.x, tg.y, tg.r, tg.color);
          if (tg.kind === "frost") deps.getState()!.elemBursts.push({ x: tg.x, y: tg.y, row: 0, colOverride: 3, rot: 0, size: tg.r * 1.9, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "solar") deps.getState()!.elemBursts.push({ x: tg.x, y: tg.y, row: 2, colOverride: 3, rot: 0, size: tg.r * 2.1, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "venom") deps.getState()!.elemBursts.push({ x: tg.x, y: tg.y, row: 1, colOverride: 3, rot: 0, size: tg.r * 1.9, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "storm") deps.getState()!.elemBursts.push({ x: tg.x, y: tg.y, row: 2, colOverride: 2, rot: 0, size: tg.r * 1.85, life: 0.42, maxLife: 0.42 });
          else {
            deps.getState()!.voidBursts.push({ x: tg.x, y: tg.y, row: 3, rot: Math.random() * Math.PI, size: tg.r * 2.2, life: 0.45, maxLife: 0.45 });
            deps.getState()!.voidBursts.push({ x: tg.x, y: tg.y, row: 2, rot: 0, size: tg.r * 2.1, life: 0.36, maxLife: 0.36 });
          }
          spawnParticles(tg.x, tg.y, tg.color, 18);
        }
        deps.getState()!.telegraphs.splice(i, 1);
      }
    }
    for (let i = deps.getState()!.projectiles.length - 1; i >= 0; i--) {
      const p = deps.getState()!.projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.skillSlot === "s1") {
        p.wakeCd = (p.wakeCd || 0) - dt;
        if (p.wakeCd <= 0 && !deps.getCalmMode()) {
          p.wakeCd = 0.06;
          spawnParticles(p.x, p.y, p.waterBoosted ? "#7dd3fc" : "#fde047", 1);
        }
        if (!p.waterBoosted && TERRAIN && TERRAIN.isWaterZone(TERRAIN.getZone(p.x, p.y, deps.getState()!.sunlitFrontX))) {
          p.waterBoosted = true;
          p.vx *= 1.20;
          p.vy *= 1.20;
          p.r = Math.round(p.r * 1.20);
          spawnParticles(p.x, p.y, "#7dd3fc", 8);
          addPopup(p.x, p.y - 24, t("popTideSurge"), "#38bdf8");
        }
      }
      let consumed = false;
      if (p.team === "ally") {
        if (p.fromKai && TERRAIN && deps.getState()!.terrain && deps.getState()!.terrain.dewBuds) {
          deps.getState()!.terrain.dewBuds.forEach((bud: any) => {
            if (bud.ready && Math.hypot(bud.x - p.x, bud.y - p.y) <= p.r + bud.r) {
              TERRAIN.popDewBud(deps.getState()!, bud, { addShockwave, spawnParticles, AUDIO });
            }
          });
        }
        const hits = getEnemyTargetsInRange(p.x, p.y, p.r + 48);
        for (const h of hits) {
          const id = h.ref.id ?? h.ref;
          if (p.cosmetic || (p.hitIds && p.hitIds.has(id))) continue;
          if (h.dist <= p.r + (h.ref.r || 36)) {
            if (p.hitIds) p.hitIds.add(id);
            if (p.slow && typeof h.ref.slowTimer === "number") h.ref.slowTimer = Math.max(h.ref.slowTimer, p.slow);
            damageTarget(h, p.dmg, Boolean(p.fromKai), p.skillSlot || "skill");
            if (deps.getState()!.ended) return;
            if (p.baseKnockback > 0 && (h.type === "rival" || h.type === "enemy") && h.ref.hp > 0) {
              const kx = h.ref.x - (p.originX || h.ref.x), ky = h.ref.y - (p.originY || h.ref.y);
              const kd = Math.hypot(kx, ky) || 1;
              h.ref.x += (kx / kd) * p.baseKnockback;
              h.ref.y += (ky / kd) * p.baseKnockback;
              if (TERRAIN) TERRAIN.resolveObstacles(h.ref, false, deps.getWorld().W, deps.getWorld().H);
              addShockwave(h.ref.x, h.ref.y, 64, "#fde047");
            }
            if (p.fromKai && p.skillSlot === "s1") {
              deps.getState()!.vfxBursts.push({ x: h.ref.x, y: h.ref.y, row: 0, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 92, life: 0.22, maxLife: 0.22 });
              if (h.type === "rival" || (h.type === "enemy" && h.ref.isColossus)) {
                h.ref.lotusMarkTimer = 4.0;
                addShockwave(h.ref.x, h.ref.y, 58, "#fde047");
                if ((h.ref.stunTimer || 0) > 0) triggerResonantBind(h.ref);
              }
            }
            if (p.fromKai && p.isBasic) {
              if (!p._basicMpGranted) {
                p._basicMpGranted = true;
                const mpGain = p.empowered ? 18 : 8;
                k.mp = Math.min(k.maxMp, k.mp + mpGain);
                addResonance(p.empowered ? 6 : 3);
                if (p.empowered) addPopup(k.x, k.y - 46, `+${mpGain} MP`, "#38bdf8");
              }
              if (p.empowered && (h.type === "rival" || h.type === "enemy")) {
                applyStatus(h.ref, "shred", 3.5, 0, true);
                if (h.type === "rival" || h.ref.isColossus) tryDetonateLotusMark(h.ref, h.type);
              }
              if (k.poisonMelee && (h.type === "rival" || h.type === "enemy")) {
                applyStatus(h.ref, "poison", 4.0, k.atk * 0.28, true);
              }
            }
            if (p.fromKai && h.type === "rival") registerClashHit(Boolean(p.empowered));
            if (p.statusType && (h.type === "rival" || h.type === "enemy")) {
              const casterAtk = Number.isFinite(p.casterAtk) && p.casterAtk > 0 ? p.casterAtk : deps.getState()!.kai.atk;
              applyStatus(h.ref, p.statusType, 4.2, casterAtk * 0.36, Boolean(p.fromKai));
            }
            if (!p.pierce) { consumed = true; break; }
          }
        }
      } else if (!p.cosmetic) {
        if (k.respawnTimer <= 0 && Math.hypot(k.x - p.x, k.y - p.y) <= p.r + k.r) {
          if (k.parryWindow > 0 && p.fromRival) {
            if (!k._parriedThisDash) {
              k._parriedThisDash = true;
              k.shield += 90;
              k.mp = Math.min(k.maxMp, k.mp + 18);
              addResonance(12);
              startChoreography(k, "parry", { dur: 0.36 });
              triggerHitStop(deps.getState(), 0.045, deps.getCalmMode());
              addShockwave(k.x, k.y, 92, "#fde047");
              addPopup(k.x, k.y - 52, t("popClutchParry"), "#fde047");
              addComicCallout(k.x, k.y - 72, t("comicParry"), "#fde047", "#065f46", 1.15);
              AUDIO.sfx("parry_clang");
            }
            spawnParticles(p.x, p.y, "#fde047", 8);
            consumed = true;
          } else {
            applyDamageToKai(p.dmg, Boolean(p.fromRival), p.fromRivalRef || null);
            if (p.baseKnockback > 0 && k.respawnTimer <= 0) {
              const kx = k.x - (p.originX || k.x), ky = k.y - (p.originY || k.y);
              const kd = Math.hypot(kx, ky) || 1;
              k.x += (kx / kd) * p.baseKnockback;
              k.y += (ky / kd) * p.baseKnockback;
              if (TERRAIN) TERRAIN.resolveObstacles(k, false, deps.getWorld().W, deps.getWorld().H);
              addShockwave(k.x, k.y, 70, "#f43f5e");
            }
            if (p.slowOnHit) {
              const pInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
              k.slowTimer = Math.max(k.slowTimer || 0, pInWater ? p.slowOnHit * 1.3 : p.slowOnHit);
              if (pInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
            }
            if (p.elemRow !== undefined) {
              deps.getState()!.elemBursts.push({ x: k.x, y: k.y, row: p.elemRow, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 96, life: 0.28, maxLife: 0.28 });
            } else if (p.fromRival) {
              deps.getState()!.voidBursts.push({ x: k.x, y: k.y, row: 0, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 88, life: 0.22, maxLife: 0.22 });
            }
            if (p.statusType) applyStatus(k, p.statusType, 4.0, ((p.fromRivalRef && p.fromRivalRef.atk) || deps.getState()!.rival.atk) * 0.28, false);
            const lsOwner = p.fromRivalRef || deps.getState()!.rival;
            const lsM = (lsOwner && lsOwner.statuses?.poison) ? 0.65 : 1.0;
            if (p.fromRival && lsOwner && lsOwner.respawnTimer <= 0 && lsOwner.hp > 0 && lsOwner.lifesteal > 0) lsOwner.hp = Math.min(lsOwner.maxHp, lsOwner.hp + Math.round(p.dmg * lsOwner.lifesteal * lsM));
            consumed = true;
          }
        }
        if (!consumed && deps.getState()!.allyPartners) {
          for (let apIdx = 0; apIdx < deps.getState()!.allyPartners.length; apIdx++) {
            const ap = deps.getState()!.allyPartners[apIdx];
            if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - p.x, ap.y - p.y) <= p.r + ap.r) {
              applyDamageToAllyPartner(ap, p.dmg);
              if (p.baseKnockback > 0 && ap.respawnTimer <= 0) {
                const kx = ap.x - (p.originX || ap.x), ky = ap.y - (p.originY || ap.y);
                const kd = Math.hypot(kx, ky) || 1;
                ap.x += (kx / kd) * p.baseKnockback;
                ap.y += (ky / kd) * p.baseKnockback;
                if (TERRAIN) TERRAIN.resolveObstacles(ap, false, deps.getWorld().W, deps.getWorld().H);
                addShockwave(ap.x, ap.y, 64, "#f43f5e");
              }
              if (p.statusType) applyStatus(ap, p.statusType, 3.6, ((p.fromRivalRef && p.fromRivalRef.atk) || deps.getState()!.rival.atk) * 0.24, false);
              consumed = true; break;
            }
          }
        }
        if (!consumed) {
          for (let j = deps.getState()!.allies.length - 1; j >= 0; j--) {
            const a = deps.getState()!.allies[j];
            if (Math.hypot(a.x - p.x, a.y - p.y) <= p.r + a.r) {
              a.hp -= p.dmg;
              if (a.hp <= 0) {
                deps.getState()!.allies.splice(j, 1);
                if (p.fromRival) {
                  const killOwner = p.fromRivalRef || deps.getState()!.rival;
                  if (killOwner) killOwner.shards = (killOwner.shards || 0) + 15;
                  awardNearbyRivalsXp(a.x, a.y, 40, killOwner, 24);
                } else {
                  awardNearbyRivalsXp(a.x, a.y, 24);
                }
              }
              consumed = true; break;
            }
          }
        }
      }
      if (consumed || p.life <= 0) deps.getState()!.projectiles.splice(i, 1);
    }
    // Update Neutral Jungle Camps (respawn, leash, combat)
    deps.getState()!.neutrals.forEach((n) => {
      n.animT += dt;
      n.atkCd = Math.max(0, n.atkCd - dt);
      n.slowTimer = Math.max(0, n.slowTimer - dt);
      n.stunTimer = Math.max(0, (n.stunTimer || 0) - dt);
      n.flashTimer = Math.max(0, n.flashTimer - dt);
      if (n.respawnTimer > 0) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.hp = n.maxHp; n.x = n.homeX; n.y = n.homeY; n.aggro = null; n.statuses = {};
        }
        return;
      }
      updateUnitStatuses(n, dt, "neutral");
      if (n.hp <= 0) return;
      const dHome = Math.hypot(n.x - n.homeX, n.y - n.homeY);
      const aggroWallBlocked = Boolean(
        n.aggro &&
        TERRAIN &&
        typeof TERRAIN.isBlockedByWall === "function" &&
        (TERRAIN.isBlockedByWall(n.homeX, n.homeY, n.aggro.x, n.aggro.y) ||
          TERRAIN.isBlockedByWall(n.x, n.y, n.aggro.x, n.aggro.y))
      );
      if (n.aggro && !aggroWallBlocked && n.aggro.hp > 0 && n.aggro.respawnTimer <= 0 && dHome < 280) {
        // v8.30.0: Rally living packmates in the same habitatId to defend together
        const habId = (n as any).habitatId;
        if (habId) {
          const allNeutrals = deps.getState()!.neutrals;
          for (let pi = 0; pi < allNeutrals.length; pi++) {
            const mate = allNeutrals[pi] as any;
            if (mate !== n && mate.habitatId === habId && mate.hp > 0 && mate.respawnTimer <= 0 && !mate.aggro) {
              mate.aggro = n.aggro;
            }
          }
        }
        const dtgt = Math.hypot(n.aggro.x - n.x, n.aggro.y - n.y);
        const campSpd = n.spd * (n.slowTimer > 0 ? 0.58 : 1.0);
        if ((n.stunTimer || 0) > 0) {
          // Stunned camp cannot move or attack
        } else if (n.buff === "jackpot") {
          const a = Math.atan2(n.y - n.aggro.y, n.x - n.aggro.x) + Math.sin(deps.getState()!.time * 3) * 0.6;
          n.x += Math.cos(a) * campSpd * dt; n.y += Math.sin(a) * campSpd * dt;
        } else if (dtgt > 58) {
          n.x += ((n.aggro.x - n.x) / dtgt) * campSpd * dt;
          n.y += ((n.aggro.y - n.y) / dtgt) * campSpd * dt;
        } else if (n.atkCd <= 0) {
          n.atkCd = 1.25;
          if (n.aggro === k) {
            applyDamageToKai(n.atk);
          } else if (n.aggro && n.aggro.hp > 0 && (n.aggro.respawnTimer || 0) <= 0) {
            const stN = deps.getState()!;
            const isPartner = Boolean(n.aggro.isPartner || (stN.allyPartners && stN.allyPartners.includes(n.aggro)));
            if (isPartner) {
              applyDamageToAllyPartner(n.aggro, n.atk);
            } else {
              let campHpDmg = n.atk;
              if (typeof n.aggro.shield === "number" && n.aggro.shield > 0) {
                const absorbed = Math.min(n.aggro.shield, campHpDmg);
                n.aggro.shield -= absorbed;
                campHpDmg -= absorbed;
              }
              n.aggro.hp = Math.max(0, n.aggro.hp - campHpDmg);
              n.aggro.flashTimer = 0.12;
              n.aggro.hitAnimT = 0.12;
              if (n.aggro.recallTimer > 0) n.aggro.recallTimer = 0;
              if (n.aggro.hp <= 0) {
                n.aggro.deaths = (n.aggro.deaths || 0) + 1;
                n.aggro.respawnTimer = 10 + (n.aggro.deaths - 1) * 3;
                n.aggro.statuses = {};
                n.aggro.retreating = false;
                n.aggro.recallTimer = 0;
                spawnParticles(n.aggro.x, n.aggro.y, "#f59e0b", 18);
                addPopup(n.aggro.x, n.aggro.y - 48, deps.getLang() === "zh" ? "野怪處決！" : "CAMP KO!", "#f59e0b");
                n.aggro = null;
              }
            }
          }
        }
      } else {
        n.aggro = null;
        if (dHome > 12) {
          n.x += ((n.homeX - n.x) / dHome) * n.spd * dt;
          n.y += ((n.homeY - n.y) / dHome) * n.spd * dt;
          n.hp = Math.min(n.maxHp, n.hp + 35 * dt);
        }
      }
      if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
        TERRAIN.resolveObstacles(n, false, deps.getWorld().W, deps.getWorld().H);
      }
    });

    // Discoverable Secret Shrines proximity check
    deps.getState()!.secrets.forEach((sc: any) => {
      sc.animT += dt;
      sc.flashTimer = Math.max(0, sc.flashTimer - dt);
      if (!sc.claimed && !sc.discovered && k.respawnTimer <= 0 && Math.hypot(k.x - sc.x, k.y - sc.y) < 340) {
        sc.discovered = true;
        addShockwave(sc.x, sc.y, 130, "#fde047");
        addPopup(sc.x, sc.y - 48, t("secretDiscovered"), "#fde047");
        showAnnouncer(`${t("secretDiscovered")} ${sc.name[deps.getLang()] || sc.name.en}`);
        AUDIO.sfx("buy");
      }
    });

    // Collectible Physical Treasure Pickups (magnetize to Kai)
    for (let i = deps.getState()!.pickups.length - 1; i >= 0; i--) {
      const pk = deps.getState()!.pickups[i];
      pk.life -= dt;
      if (k.respawnTimer <= 0) {
        const dp = Math.hypot(k.x - pk.x, k.y - pk.y);
        if (dp < 150) {
          pk.x += ((k.x - pk.x) / (dp || 1)) * 310 * dt;
          pk.y += ((k.y - pk.y) / (dp || 1)) * 310 * dt;
        }
        if (dp < 34) {
          k.shards += pk.shards;
          if (pk.xp) gainKaiXp(pk.xp);
          if (pk.buff === "speed") { k.speedBuffT = 18; addPopup(k.x, k.y - 54, t("neutralBuffSpeed"), "#fde047"); }
          else if (pk.buff === "vitality") { k.vitBuffT = 22; k.shield += 240; addPopup(k.x, k.y - 54, t("neutralBuffVit"), "#34d399"); }
          else if (pk.buff === "mana") { k.manaBuffT = 22; k.mp = Math.min(k.maxMp, k.mp + 85); addPopup(k.x, k.y - 54, t("neutralBuffMana"), "#38bdf8"); }
          else if (pk.buff === "jackpot") { addPopup(k.x, k.y - 54, t("neutralBuffJackpot"), "#fde047"); }
          addPopup(k.x, k.y - 26, `+${pk.shards}✨`, "#fde047");
          AUDIO.sfx("buy");
          updateShopUI();
          deps.getState()!.pickups.splice(i, 1);
          continue;
        }
      }
      if (pk.life <= 0) deps.getState()!.pickups.splice(i, 1);
    }

    // Tick Poison, Burn, Bleed DoT + Lotus Mark timers
    if (k.respawnTimer <= 0) updateUnitStatuses(k, dt, "kai");
    (deps.getState()!.allyPartners || []).forEach((ap) => { if (ap && ap.respawnTimer <= 0) updateUnitStatuses(ap, dt, "partner"); });
    (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rv) => {
      if (rv && rv.respawnTimer <= 0) {
        updateUnitStatuses(rv, dt, "rival");
        if (rv.lotusMarkTimer > 0) rv.lotusMarkTimer = Math.max(0, rv.lotusMarkTimer - dt);
      }
    });
    for (let i = deps.getState()!.enemies.length - 1; i >= 0; i--) {
      const en = deps.getState()!.enemies[i];
      if (!en) continue;
      updateUnitStatuses(en, dt, "enemy");
      if (en.hp > 0 && en.lotusMarkTimer > 0) en.lotusMarkTimer = Math.max(0, en.lotusMarkTimer - dt);
    }

    for (let i = deps.getState()!.afterimages.length - 1; i >= 0; i--) {
      deps.getState()!.afterimages[i].life -= dt;
      if (deps.getState()!.afterimages[i].life <= 0) deps.getState()!.afterimages.splice(i, 1);
    }
    for (let i = deps.getState()!.voidBursts.length - 1; i >= 0; i--) {
      deps.getState()!.voidBursts[i].life -= dt;
      if (deps.getState()!.voidBursts[i].life <= 0) deps.getState()!.voidBursts.splice(i, 1);
    }
    for (let i = deps.getState()!.elemBursts.length - 1; i >= 0; i--) {
      deps.getState()!.elemBursts[i].life -= dt;
      if (deps.getState()!.elemBursts[i].life <= 0) deps.getState()!.elemBursts.splice(i, 1);
    }
    for (let i = deps.getState()!.vfxBursts.length - 1; i >= 0; i--) {
      deps.getState()!.vfxBursts[i].life -= dt;
      if (deps.getState()!.vfxBursts[i].life <= 0) deps.getState()!.vfxBursts.splice(i, 1);
    }
    for (let i = deps.getState()!.statusBursts.length - 1; i >= 0; i--) {
      deps.getState()!.statusBursts[i].life -= dt;
      if (deps.getState()!.statusBursts[i].life <= 0) deps.getState()!.statusBursts.splice(i, 1);
    }
    for (let i = deps.getState()!.slashes.length - 1; i >= 0; i--) {
      deps.getState()!.slashes[i].life -= dt;
      if (deps.getState()!.slashes[i].life <= 0) deps.getState()!.slashes.splice(i, 1);
    }
    for (let i = deps.getState()!.shockwaves.length - 1; i >= 0; i--) {
      const sw = deps.getState()!.shockwaves[i];
      sw.life -= dt;
      sw.r = Math.max(0.5, sw.maxR * (1 - Math.max(0, sw.life) / Math.max(0.01, sw.maxLife || 0.01)));
      if (sw.life <= 0) deps.getState()!.shockwaves.splice(i, 1);
    }
    for (let i = deps.getState()!.particles.length - 1; i >= 0; i--) {
      const p = deps.getState()!.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) deps.getState()!.particles.splice(i, 1);
    }
    for (let i = deps.getState()!.butterflies.length - 1; i >= 0; i--) {
      const b = deps.getState()!.butterflies[i];
      b.phase += dt * 9; b.x += (b.vx + Math.sin(b.phase) * 24) * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) deps.getState()!.butterflies.splice(i, 1);
    }
    for (let i = deps.getState()!.popups.length - 1; i >= 0; i--) {
      const pop = deps.getState()!.popups[i];
      pop.y -= 32 * dt; pop.life -= dt;
      if (pop.life <= 0) deps.getState()!.popups.splice(i, 1);
    }

    updateNeutralBoss(dt, deps.getState()!, {
      AUDIO,
      lang: deps.getLang(),
      addShockwave,
      spawnParticles,
      addPopup,
      showAnnouncer,
      applyDamageToKai,
        applyDamageToAllyPartner,
      renderEquippedStrip,
      updateShopUI,
      TERRAIN,
      worldW: deps.getWorld().W,
      worldH: deps.getWorld().H,
    });

    // Hard-cap previously unbounded VFX arrays to prevent massive-fight GC/render stalls
    const stCap = deps.getState()!;
    if (stCap.afterimages.length > 40) stCap.afterimages.splice(0, stCap.afterimages.length - 40);
    if (stCap.slashes.length > 36) stCap.slashes.splice(0, stCap.slashes.length - 36);
    if (stCap.statusBursts.length > 48) stCap.statusBursts.splice(0, stCap.statusBursts.length - 48);
    if (stCap.elemBursts.length > 40) stCap.elemBursts.splice(0, stCap.elemBursts.length - 40);
    if (stCap.voidBursts.length > 40) stCap.voidBursts.splice(0, stCap.voidBursts.length - 40);
    if (stCap.vfxBursts.length > 48) stCap.vfxBursts.splice(0, stCap.vfxBursts.length - 48);
    if (stCap.telegraphs.length > 32) stCap.telegraphs.splice(0, stCap.telegraphs.length - 32);

    const leadX = (k.vx || 0) * 0.14;
    const leadY = (k.vy || 0) * 0.10;
    const curZ = deps.getBaseZoom() * (deps.getCalmMode() ? 1.0 : (deps.getState()!.camera.zoom || 1.0));
    const effW = Math.min(deps.getWorld().W, deps.getCanvas()!.clientWidth / Math.max(0.15, curZ));
    const effH = Math.min(deps.getWorld().H, deps.getCanvas()!.clientHeight / Math.max(0.15, curZ));
    const targetCamX = Math.max(0, Math.min(deps.getWorld().W - effW, k.x + leadX - effW / 2));
    const targetCamY = Math.max(0, Math.min(deps.getWorld().H - effH, k.y + leadY - effH / 2));
    const camSmooth = 1 - Math.exp(-10.5 * dt);
    deps.getState()!.camera.x += (targetCamX - deps.getState()!.camera.x) * camSmooth;
    deps.getState()!.camera.y += (targetCamY - deps.getState()!.camera.y) * camSmooth;
    deps.getState()!.camera.shake = Math.max(0, deps.getState()!.camera.shake - dt * 12);
    if (deps.getState()!.camera.zoomTimer > 0) {
      deps.getState()!.camera.zoomTimer = Math.max(0, deps.getState()!.camera.zoomTimer - dt);
      if (deps.getState()!.camera.zoomTimer <= 0) deps.getState()!.camera.zoomTarget = 1.0;
    }
    deps.getState()!.camera.zoom = (deps.getState()!.camera.zoom || 1) + ((deps.getState()!.camera.zoomTarget || 1) - (deps.getState()!.camera.zoom || 1)) * (1 - Math.exp(-8 * dt));
    if (deps.getState()!.multiKillTimer > 0) {
      deps.getState()!.multiKillTimer = Math.max(0, deps.getState()!.multiKillTimer - dt);
      if (deps.getState()!.multiKillTimer <= 0) deps.getState()!.multiKillCount = 0;
    }
    if ((deps.getState()!.aiMultiKillTimer || 0) > 0) {
      deps.getState()!.aiMultiKillTimer = Math.max(0, (deps.getState()!.aiMultiKillTimer || 0) - dt);
      if ((deps.getState()!.aiMultiKillTimer || 0) <= 0) deps.getState()!.aiMultiKillCount = 0;
    }
    if (deps.getState()!.multiKillFlash > 0) deps.getState()!.multiKillFlash = Math.max(0, deps.getState()!.multiKillFlash - dt * 1.4);

    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      const duelNear = (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3]).some((rv) => rv && rv.respawnTimer <= 0 && Math.hypot(rv.x - k.x, rv.y - k.y) < 520);
      AUDIO.setBgmIntensity(k.overdriveTimer > 0 ? 2 : (duelNear ? 1 : 0));
      syncHud();
    }
  }


  return {
    update,
  };
}
