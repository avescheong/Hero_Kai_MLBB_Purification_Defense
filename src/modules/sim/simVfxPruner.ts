/**
 * Hard-Cap VFX Pool Pruner (v8.61.0)
 * Caps all combat & Dojo VFX arrays per tick to prevent massive-fight GC/render stalls.
 */
import type { GameState } from "../engineTypes";

function capArr(arr: unknown, max: number): void {
  if (Array.isArray(arr) && arr.length > max) {
    arr.splice(0, arr.length - max);
  }
}

export function pruneVfxPools(S: GameState): void {
  if (!S) return;
  const stAny = S as any;
  capArr(stAny.afterimages, 40);
  capArr(stAny.slashes, 36);
  capArr(stAny.statusBursts, 48);
  capArr(stAny.elemBursts, 40);
  capArr(stAny.voidBursts, 40);
  capArr(stAny.vfxBursts, 48);
  // Note: S.telegraphs carries active boss/skill damage telegraphs and is intentionally NOT truncated here.
  capArr(stAny.dojoMistClouds, 64);
  capArr(stAny.dojoSpikes, 32);
  capArr(stAny.dojoFissures, 32);
  capArr(stAny.dojoSlashes, 24);
  capArr(stAny.dojoKaiGhosts, 24);
  capArr(stAny.dojoMeteors, 24);
  capArr(stAny.dojoZigzagQueue, 8);
  capArr(stAny.pickups, 48);
  capArr(stAny.comicCallouts, 24);
  capArr(stAny.chainLightningArcs, 24);
  capArr(stAny.shockwaves, 40);
  capArr(stAny.particles, 140);
  capArr(stAny.butterflies, 48);
  capArr(stAny.popups, 48);
}
