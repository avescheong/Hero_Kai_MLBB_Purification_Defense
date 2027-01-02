/**
 * v8.55.0 — Sanctuary Team Cooperation & Void-Mode Difficulty Engine
 *
 * When the player fights on the Void (Bug King) team, opposing Sanctuary heroes
 * coordinate like a real MOBA squad:
 * 1. Stat scaling (+32% HP, +15% ATK, 15% incoming damage reduction) so companions aren't farmed.
 * 2. Staggered CC Chain Coordinator (Ironwood Stun -> Kai Knock-up -> Sage Lin Root/Slow)
 *    with anti-overlap timing (triggers 0.22s before current CC ends instead of wasting CC).
 * 3. Sage Lin Emergency Triage Heal + Shield + 1-debuff Cleanse for allies < 55% HP.
 * 4. Tactical Retreat & Squad Regroup (low-HP Sanctuary heroes retreat behind Ironwood/towers).
 */

export interface SanctuaryCoopDeps {
  addPopup: (x: number, y: number, text: string, color?: string) => void;
  addShockwave: (x: number, y: number, maxR: number, color: string) => void;
  addComicCallout?: (x: number, y: number, text: string, fill?: string, stroke?: string, scale?: number) => void;
  applyStatus?: (unit: any, type: string, duration: number, dps?: number, fromKai?: boolean, addStacks?: number) => void;
  applyDamageToKai?: (dmg: number, fromRival?: boolean, attackerRef?: any) => void;
  spawnParticles?: (x: number, y: number, color: string, count: number, speed?: number) => void;
  AUDIO?: Record<string, any>;
  TERRAIN?: Record<string, any> | null;
  isKaiHiddenFromRival?: () => boolean;
}

const DEBUFF_CLEANSE_ORDER = ["freeze", "stun", "silence", "bleed", "poison", "burn", "chill", "shred", "chrono", "blind"];

/**
 * Applies Void-mode Sanctuary boss stat scaling once per hero instance.
 */
export function applyVoidModeSanctuaryBuff(rv: any): boolean {
  if (!rv || rv._voidModeSanctuaryBuffed) return false;
  rv._voidModeSanctuaryBuffed = true;
  const hpBoost = 1.32;
  if (Number.isFinite(rv.baseMaxHp) && rv.baseMaxHp > 0) {
    rv.baseMaxHp = Math.round(rv.baseMaxHp * hpBoost);
  }
  rv.maxHp = Math.round((rv.maxHp || 1200) * hpBoost);
  rv.hp = Math.min(rv.maxHp, Math.round((rv.hp || rv.maxHp) * hpBoost));
  if (typeof rv.atk === "number") rv.atk = Math.round(rv.atk * 1.15);
  rv.sanctuaryDamageTakenMult = 0.85; // 15% Armor/MR reduction vs Void burst
  if (typeof rv.coopHealCd !== 'number') rv.coopHealCd = 2.0;
  if (typeof rv.coopCcCd !== 'number') rv.coopCcCd = 3.0;
  return true;
}

/**
 * Returns true when the player is ready to receive the next staggered CC link
 * (either not currently CC'd, or <= 0.22s remaining on the active Sanctuary CC chain).
 */
export function canChainCcOnPlayer(S: any, nowT: number): boolean {
  const endT = typeof S?.sanctuaryCcChainEndT === "number" ? S.sanctuaryCcChainEndT : 0;
  return nowT >= endT - 0.22;
}

export function registerSanctuaryCcOnPlayer(S: any, duration: number, nowT: number): number {
  const nextEnd = Math.max(S.sanctuaryCcChainEndT || 0, nowT + Math.max(0.2, duration));
  S.sanctuaryCcChainEndT = nextEnd;
  return nextEnd;
}

/**
 * Cleanses up to 1 active debuff from a Sanctuary hero. Returns the cleansed key or null.
 */
export function cleanseOneDebuff(unit: any): string | null {
  if (!unit) return null;
  if (unit.statuses && typeof unit.statuses === "object") {
    for (const key of DEBUFF_CLEANSE_ORDER) {
      if (unit.statuses[key] && unit.statuses[key].t > 0) {
        delete unit.statuses[key];
        if (key === "stun") unit.stunTimer = 0;
        return key;
      }
    }
  }
  if ((unit.stunTimer || 0) > 0) {
    unit.stunTimer = 0;
    return "stun";
  }
  return null;
}

function getSanctuaryRole(rv: any): "kai" | "sage" | "ironwood" | "sunpetal" | "other" {
  const k = String(rv?.variantKey || rv?.heroKey || rv?.key || "").toLowerCase();
  if (k.includes("sage")) return "sage";
  if (k.includes("ironwood")) return "ironwood";
  if (k.includes("sunpetal")) return "sunpetal";
  if (k.includes("kai") || k === "sanctuary") return "kai";
  return "other";
}

/**
 * Runs coordinated Sanctuary team tactics whenever S.playerFaction === "void".
 * Safe to invoke every frame (internally throttled to 0.20s steps).
 */
export function runSanctuaryCoopTick(S: any, dt: number, deps: SanctuaryCoopDeps): void {
  if (!S || S.playerFaction !== "void") return;
  if (!Number.isFinite(dt) || dt <= 0) return;

  const heroes: any[] = (S.enemyHeroes || [S.rival]).filter(
    (rv: any) => rv && rv.hp > 0 && (rv.respawnTimer || 0) <= 0
  );
  if (heroes.length === 0) return;

  // Ensure every opposing Sanctuary hero has Void-mode stat buffs + decrement cooldowns
  // (runs even while player is respawning so respawned Sanctuary heroes never miss their buff)
  for (const rv of heroes) {
    applyVoidModeSanctuaryBuff(rv);
    rv.coopHealCd = Math.max(0, (rv.coopHealCd || 0) - dt);
    rv.coopCcCd = Math.max(0, (rv.coopCcCd || 0) - dt);
  }

  if (!S.kai || S.kai.hp <= 0 || (S.kai.respawnTimer || 0) > 0) return;

  S._sanctuaryCoopTimer = (S._sanctuaryCoopTimer || 0) - dt;
  if (S._sanctuaryCoopTimer > 0) return;
  S._sanctuaryCoopTimer = 0.20;

  const nowT = typeof S.time === "number" ? S.time : 0;
  const player = S.kai;

  // 1. Tactical Retreat & Regroup: stop low-HP Sanctuary heroes from feeding 1-by-1 in PUSH
  const aliveIronwood = heroes.find((h) => getSanctuaryRole(h) === "ironwood");
  for (const rv of heroes) {
    const hpPct = rv.hp / Math.max(1, rv.maxHp || 1);
    if (hpPct < 0.36 && rv.aiState !== "RETREAT") {
      rv.aiState = "RETREAT";
      rv.aiStateTimer = 2.6;
      rv.retreating = true;
    } else if (hpPct > 0.65 && rv.retreating) {
      rv.retreating = false;
      if (rv.aiState === "RETREAT") rv.aiState = "PUSH";
    } else if (hpPct > 0.65 && rv.aiState === "PUSH") {
      // If 2+ Sanctuary heroes are within 520px of the player, rally into HUNT together
      const nearPlayer = heroes.filter((h) => Math.hypot(h.x - player.x, h.y - player.y) < 560);
      if (nearPlayer.length >= 2) {
        rv.aiState = "HUNT";
        rv.aiStateTimer = 2.4;
      }
    }
  }

  // 2. Sage Lin Emergency Triage Heal + Shield + Debuff Cleanse
  const healers = heroes.filter((h) => getSanctuaryRole(h) === "sage" && (h.coopHealCd || 0) <= 0);
  if (healers.length > 0) {
    const injured = heroes
      .filter((h) => h.hp / Math.max(1, h.maxHp || 1) < 0.56)
      .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
    if (injured) {
      const sage = healers.find((h) => Math.hypot(h.x - injured.x, h.y - injured.y) <= 520);
      if (sage) {
        sage.coopHealCd = 8.5;
        const healAmt = Math.round((injured.maxHp || 1000) * 0.18);
        const shieldAmt = Math.round((injured.maxHp || 1000) * 0.12);
        injured.hp = Math.min(injured.maxHp, injured.hp + healAmt);
        injured.shield = Math.max(injured.shield || 0, shieldAmt);
        injured.shieldTimer = 4.5;
        const cleansed = cleanseOneDebuff(injured);
        deps.addShockwave(injured.x, injured.y, 125, "#34d399");
        deps.addPopup(
          injured.x,
          injured.y - 52,
          cleansed ? `+${healAmt} HP · CLEANSE!` : `+${healAmt} HP · SHIELD`,
          "#34d399"
        );
        if (deps.spawnParticles) deps.spawnParticles(injured.x, injured.y, "#6ee7b7", 12, 110);
        if (deps.AUDIO && typeof deps.AUDIO.sfx === "function") deps.AUDIO.sfx("heal");
      }
    }
  }

  // 3. Staggered CC Chain Coordinator (Ironwood -> Kai -> Sage Lin)
  const playerHidden = Boolean(deps.isKaiHiddenFromRival && deps.isKaiHiddenFromRival());
  if (!playerHidden && canChainCcOnPlayer(S, nowT)) {
    // Priority order: Ironwood (frontline stun) -> Kai (knock-up stun) -> Sage (binding chill/silence)
    const ccOrder: Array<{ role: "ironwood" | "kai" | "sage"; range: number; dur: number; status: string; label: string; color: string }> = [
      { role: "ironwood", range: 360, dur: 1.05, status: "stun", label: "TECTONIC STUN!", color: "#facc15" },
      { role: "kai", range: 400, dur: 0.90, status: "stun", label: "LOTUS CHAIN!", color: "#fbbf24" },
      { role: "sage", range: 450, dur: 1.35, status: "silence", label: "SANCTUARY SEAL!", color: "#c084fc" },
    ];
    for (const spec of ccOrder) {
      const caster = heroes.find(
        (h) =>
          getSanctuaryRole(h) === spec.role &&
          (h.coopCcCd || 0) <= 0 &&
          (h.stunTimer || 0) <= 0 &&
          !(h.statuses && h.statuses.silence) &&
          Math.hypot(h.x - player.x, h.y - player.y) <= spec.range &&
          !(deps.TERRAIN && typeof deps.TERRAIN.isBlockedByWall === "function" && deps.TERRAIN.isBlockedByWall(h.x, h.y, player.x, player.y))
      );
      if (!caster) continue;
      caster.coopCcCd = 11.5;
      registerSanctuaryCcOnPlayer(S, spec.dur, nowT);
      if (spec.status === "stun" && (player.ccImmuneTimer || 0) <= 0) {
        player.stunTimer = Math.max(player.stunTimer || 0, spec.dur);
        player.ccImmuneTimer = Math.max(player.ccImmuneTimer || 0, spec.dur + 1.8);
      }
      if (deps.applyStatus) {
        deps.applyStatus(player, spec.status, spec.dur, 0, false, 1);
      }
      if (deps.applyDamageToKai) {
        deps.applyDamageToKai(Math.round((caster.atk || 60) * 0.75), true, caster);
      }
      deps.addShockwave(player.x, player.y, 110, spec.color);
      deps.addPopup(player.x, player.y - 60, spec.label, spec.color);
      if (deps.addComicCallout && aliveIronwood) {
        deps.addComicCallout(player.x, player.y - 90, spec.label, spec.color, "#0f172a", 0.85);
      }
      if (deps.AUDIO && typeof deps.AUDIO.sfx === "function") deps.AUDIO.sfx("hit");
      break; // Strictly 1 CC link per chain step — never overlap!
    }
  }
}
