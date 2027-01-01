/**
 * Neutral Jungle Camp Simulation Stepper (v8.61.0)
 * Handles respawn, wall-aware leashing, packmate rallying, combat, and rival camp KO.
 */
import type { GameState } from "../engineTypes";
import { computeRespawnSeconds } from "../combatBalance";

export interface NeutralCampsDeps {
  TERRAIN: Record<string, any> | null;
  worldW: number;
  worldH: number;
  lang: string;
  updateUnitStatuses: (unit: any, dt: number, kind: string) => void;
  applyDamageToKai: (dmg: number, fromRival?: boolean, attackerRef?: any) => void;
  applyDamageToAllyPartner: (partner: any, dmg: number) => void;
  spawnParticles: (x: number, y: number, color: string, count: number, speed?: number) => void;
  addPopup: (x: number, y: number, text: string, color?: string) => void;
}

export function tickNeutralCamps(S: GameState, dt: number, deps: NeutralCampsDeps): void {
  if (!Number.isFinite(dt) || dt <= 0 || !S || !Array.isArray(S.neutrals)) return;
  const k = S.kai;
  const { TERRAIN, worldW, worldH, lang, updateUnitStatuses, applyDamageToKai, applyDamageToAllyPartner, spawnParticles, addPopup } = deps;
  S.neutrals.forEach((n) => {
    n.animT += dt;
    n.atkCd = Math.max(0, n.atkCd - dt);
    n.slowTimer = Math.max(0, n.slowTimer - dt);
    n.stunTimer = Math.max(0, (n.stunTimer || 0) - dt);
    n.flashTimer = Math.max(0, n.flashTimer - dt);
    if (n.respawnTimer > 0) {
      n.respawnTimer -= dt;
      if (n.respawnTimer <= 0) {
        n.hp = n.maxHp; n.x = n.homeX; n.y = n.homeY; n.aggro = null; n.statuses = {};
        n.slowTimer = 0; n.stunTimer = 0; n.flashTimer = 0; n.atkCd = 0;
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
    if (n.aggro && !aggroWallBlocked && n.aggro.hp > 0 && (n.aggro.respawnTimer || 0) <= 0 && dHome < 280) {
      const habId = (n as any).habitatId;
      if (habId) {
        const allNeutrals = S.neutrals;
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
        const a = Math.atan2(n.y - n.aggro.y, n.x - n.aggro.x) + Math.sin(S.time * 3) * 0.6;
        n.x += Math.cos(a) * campSpd * dt; n.y += Math.sin(a) * campSpd * dt;
      } else if (dtgt > 58) {
        n.x += ((n.aggro.x - n.x) / dtgt) * campSpd * dt;
        n.y += ((n.aggro.y - n.y) / dtgt) * campSpd * dt;
      } else if (n.atkCd <= 0) {
        n.atkCd = 1.25;
        if (n.aggro === k) {
          applyDamageToKai(n.atk);
        } else if (n.aggro && n.aggro.hp > 0 && (n.aggro.respawnTimer || 0) <= 0) {
          const isPartner = Boolean(n.aggro.isPartner || (S.allyPartners && S.allyPartners.includes(n.aggro)));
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
              const prevDStreak = n.aggro.deathStreak || 0;
              n.aggro.deaths = (n.aggro.deaths || 0) + 1;
              n.aggro.killStreak = 0;
              n.aggro.deathStreak = prevDStreak + 1;
              n.aggro.respawnTimer = computeRespawnSeconds({
                deaths: n.aggro.deaths,
                victimLevel: n.aggro.level || 1,
                avgOpponentLevel: S.kai?.level || 1,
                role: "rival",
              });
              n.aggro.statuses = {};
              n.aggro.retreating = false;
              n.aggro.recallTimer = 0;
              spawnParticles(n.aggro.x, n.aggro.y, "#f59e0b", 18);
              addPopup(n.aggro.x, n.aggro.y - 48, lang === "zh" ? "野怪處決！" : "CAMP KO!", "#f59e0b");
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
      }
      if (n.hp < n.maxHp) {
        n.hp = Math.min(n.maxHp, n.hp + 35 * dt);
      }
    }
    if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
      TERRAIN.resolveObstacles(n, false, worldW, worldH);
    }
  });
}
