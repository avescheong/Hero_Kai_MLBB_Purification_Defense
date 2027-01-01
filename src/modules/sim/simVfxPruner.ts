/**
 * Hard-Cap VFX Pool Pruner (v8.61.0)
 * Caps all combat & Dojo VFX arrays per tick to prevent massive-fight GC/render stalls.
 */
import type { GameState } from "../engineTypes";

export function pruneVfxPools(S: GameState): void {
  if (S.afterimages.length > 40) S.afterimages.splice(0, S.afterimages.length - 40);
  if (S.slashes.length > 36) S.slashes.splice(0, S.slashes.length - 36);
  if (S.statusBursts.length > 48) S.statusBursts.splice(0, S.statusBursts.length - 48);
  if (S.elemBursts.length > 40) S.elemBursts.splice(0, S.elemBursts.length - 40);
  if (S.voidBursts.length > 40) S.voidBursts.splice(0, S.voidBursts.length - 40);
  if (S.vfxBursts.length > 48) S.vfxBursts.splice(0, S.vfxBursts.length - 48);
  if (S.telegraphs.length > 32) S.telegraphs.splice(0, S.telegraphs.length - 32);
  const stAny = S as any;
  if (Array.isArray(stAny.dojoMistClouds) && stAny.dojoMistClouds.length > 64) stAny.dojoMistClouds.splice(0, stAny.dojoMistClouds.length - 64);
  if (Array.isArray(stAny.dojoSpikes) && stAny.dojoSpikes.length > 32) stAny.dojoSpikes.splice(0, stAny.dojoSpikes.length - 32);
  if (Array.isArray(stAny.dojoFissures) && stAny.dojoFissures.length > 32) stAny.dojoFissures.splice(0, stAny.dojoFissures.length - 32);
  if (Array.isArray(stAny.dojoSlashes) && stAny.dojoSlashes.length > 24) stAny.dojoSlashes.splice(0, stAny.dojoSlashes.length - 24);
  if (Array.isArray(stAny.dojoKaiGhosts) && stAny.dojoKaiGhosts.length > 24) stAny.dojoKaiGhosts.splice(0, stAny.dojoKaiGhosts.length - 24);
  if (Array.isArray(stAny.comicCallouts) && stAny.comicCallouts.length > 24) stAny.comicCallouts.splice(0, stAny.comicCallouts.length - 24);
  if (Array.isArray(stAny.chainLightningArcs) && stAny.chainLightningArcs.length > 24) stAny.chainLightningArcs.splice(0, stAny.chainLightningArcs.length - 24);
}
