/* ============================================================================
 * src/modules/waveSpawner.ts — Minion Wave & Colossus Spawner Module (v8.59.0)
 * Extracted from src/legacy/engine.ts (Phase 3):
 * - spawnMinionWave (Tier-1, Tier-2 Post-Tower, Tier-3 Apex, empowered waves)
 * - spawnColossus
 * ============================================================================ */

import type { MinionUnit } from "./engineTypes";
import { getOverallHeroLevel, getMinionLevelHpMult } from "./loadoutSkills";

export interface WaveSpawnerDeps {
  getState: () => any;
  getWorld: () => any;
  getLang: () => string;
  getAiHpMult: () => number;
  t: (key: string) => string;
  showAnnouncer: (msg: string) => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  playAudioSfx: (key: string) => void;
}

export function createWaveSpawner(deps: WaveSpawnerDeps) {
  function spawnMinionWave(empoweredAllies = false): number {
    const S = deps.getState();
    const WORLD = deps.getWorld();
    const lang = deps.getLang();
    if (!empoweredAllies) S.waveCount = (S.waveCount || 0) + 1;
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    const perLaneAllyCap = empoweredAllies ? 18 : 10;
    const allyCap = perLaneAllyCap * lanes.length;
    let spawnedAllies = 0;
    const enemyCap = 11 * lanes.length;
    const enemyTowerDown = Boolean(S.towers && S.towers.some((tw: any) => tw.team === "enemy" && tw.hp <= 0));
    const allyTowerDown = Boolean(S.towers && S.towers.some((tw: any) => tw.team === "ally" && tw.hp <= 0));
    const overallHeroLv = getOverallHeroLevel(S);
    const minionLvHpMult = getMinionLevelHpMult(overallHeroLv);
    if (enemyTowerDown && !S.t2AllyAnnounced) {
      S.t2AllyAnnounced = true;
      deps.showAnnouncer(lang === "zh" ? "敵方首塔已破！進階近戰＋遠程聖殿守衛出擊！" : "1ST TOWER DOWN! TIER-2 MELEE & RANGED GUARDIANS DEPLOYED!");
    }
    if (allyTowerDown && !S.t2EnemyAnnounced) {
      S.t2EnemyAnnounced = true;
      deps.showAnnouncer(lang === "zh" ? "我方首塔失守！虛空進階近戰＋遠程攻城隊來襲！" : "ALLY TOWER FALLEN! VOID TIER-2 MELEE & RANGED SIEGE INCOMING!");
    }
    lanes.forEach((laneY: any, laneIdx: any) => {
      const laneAllies = S.allies.filter((a: any) => a.laneIdx === laneIdx).length;
      if (laneAllies < perLaneAllyCap && S.allies.length < allyCap) {
        const aHp = Math.round((empoweredAllies ? (500 + S.kai.level * 32) : (328 + S.kai.level * 26)) * minionLvHpMult);
        const allyApexWave = (S.kai.level >= 8 || S.waveCount >= 14 || (S.kai.relics && S.kai.relics.length >= 4));
        if (enemyTowerDown || allyApexWave) {
          // v8.21.0 Tier-3 Apex Allied Wave (HP-aligned within ±5% of enemy waves)
          const t2AllySpecs = allyApexWave ? [
            { kind: "ally_t3_melee",  isRanged: false, atkRange: 66,  hpMult: 2.22, spd: 88, atkMult: 1.60, r: 21 },
            { kind: "ally_t3_melee",  isRanged: false, atkRange: 66,  hpMult: 2.22, spd: 88, atkMult: 1.60, r: 21 },
            { kind: "ally_t3_ranged", isRanged: true,  atkRange: 255, hpMult: 1.54, spd: 92, atkMult: 1.54, r: 18 },
            { kind: "ally_t3_ranged", isRanged: true,  atkRange: 255, hpMult: 1.54, spd: 92, atkMult: 1.54, r: 18 },
          ] : [
            { kind: "ally_t2_melee",  isRanged: false, atkRange: 60,  hpMult: 1.72, spd: 84, atkMult: 1.35, r: 19 },
            { kind: "ally_t2_melee",  isRanged: false, atkRange: 60,  hpMult: 1.72, spd: 84, atkMult: 1.35, r: 19 },
            { kind: "ally_t2_ranged", isRanged: true,  atkRange: 235, hpMult: 1.18, spd: 88, atkMult: 1.30, r: 16 },
            { kind: "ally_t2_ranged", isRanged: true,  atkRange: 235, hpMult: 1.18, spd: 88, atkMult: 1.30, r: 16 },
          ];
          let curLaneAllies = laneAllies;
          for (let i = 0; i < t2AllySpecs.length; i++) {
            if (curLaneAllies >= perLaneAllyCap || S.allies.length >= allyCap) break;
            const sp = t2AllySpecs[i];
            const hpVal = Math.round(aHp * sp.hpMult);
            spawnedAllies++;
            curLaneAllies++;
            S.allies.push({
              id: S.nextId++,
              laneY,
              laneIdx,
              x: WORLD.HEART.x + (120 - i * 34) * (WORLD.ADV_DIR ?? 1),
              y: laneY + (i - 1.5) * 28,
              r: sp.r,
              hp: hpVal,
              maxHp: hpVal,
              spd: empoweredAllies ? sp.spd + 10 : sp.spd,
              atk: Math.round((21 + S.kai.level * 1.35) * sp.atkMult),
              golden: empoweredAllies || allyApexWave,
              tier: allyApexWave ? 3 : 2,
              isRanged: sp.isRanged,
              atkRange: sp.atkRange,
              summonKind: sp.kind,
              atkCd: 0,
              animT: i + laneIdx,
            });
          }
        } else {
          const allyCount = 3;
          let curLaneAllies = laneAllies;
          for (let i = 0; i < allyCount; i++) {
            if (curLaneAllies >= perLaneAllyCap || S.allies.length >= allyCap) break;
            const isSpirit = (i === 1 && (S.waveCount % 2 === 1 || empoweredAllies));
            spawnedAllies++;
            curLaneAllies++;
            S.allies.push({
              id: S.nextId++,
              laneY,
              laneIdx,
              x: WORLD.HEART.x + (115 - i * 36) * (WORLD.ADV_DIR ?? 1),
              y: laneY + (i - 1) * 32,
              r: empoweredAllies ? 18 : 15,
              hp: isSpirit ? Math.round(aHp * 1.15) : aHp,
              maxHp: isSpirit ? Math.round(aHp * 1.15) : aHp,
              spd: empoweredAllies ? 96 : (isSpirit ? 88 : 80),
              atk: empoweredAllies ? Math.round(32 + S.kai.level * 1.5) : (isSpirit ? (22 + Math.floor(S.kai.level * 1.3)) : (19 + Math.floor(S.kai.level * 1.2))),
              golden: empoweredAllies,
              summonKind: isSpirit ? "lotus_spirit" : "bot",
              atkCd: 0,
              animT: i + laneIdx,
            });
          }
        }
      }
      const laneEnemies = S.enemies.filter((e: MinionUnit) => !e.isColossus && e.laneIdx === laneIdx).length;
      if (!empoweredAllies && laneEnemies < 11 && S.enemies.filter((e: MinionUnit) => !e.isColossus).length < enemyCap) {
        const isEliteWave = (S.waveCount % 2 === 1);
        const enemyApexWave = (S.rival.level >= 8 || S.waveCount >= 14 || (S.rival.relics && S.rival.relics.length >= 4));
        const specs = enemyApexWave ? [
          // v8.17.0 Tier-3 Apex Late-Game Enemy Elite Melee + Ranged Artillery
          { kind: "enemy_t3_melee",  isRanged: false, atkRange: 68,  hp: 760 + S.rival.level * 58, atk: 36 + Math.floor(S.rival.level * 2.2), baseShards: 26, lastHitBonus: 30, r: 22 },
          { kind: "enemy_t3_melee",  isRanged: false, atkRange: 68,  hp: 760 + S.rival.level * 58, atk: 36 + Math.floor(S.rival.level * 2.2), baseShards: 26, lastHitBonus: 30, r: 22 },
          { kind: "enemy_t3_ranged", isRanged: true,  atkRange: 255, hp: 510 + S.rival.level * 40, atk: 33 + Math.floor(S.rival.level * 2.0), baseShards: 24, lastHitBonus: 28, r: 19 },
          { kind: "enemy_t3_ranged", isRanged: true,  atkRange: 255, hp: 510 + S.rival.level * 40, atk: 33 + Math.floor(S.rival.level * 2.0), baseShards: 24, lastHitBonus: 28, r: 19 },
        ] : (allyTowerDown ? [
          // v7.0 Tier-2 Post-Tower-Destruction Enemy Mixed Melee (Void Carapace Juggernaut) + Long-Range (Void Spore-Bolt Artillery)
          { kind: "enemy_t2_melee",  isRanged: false, atkRange: 64,  hp: 590 + S.rival.level * 48, atk: 29 + Math.floor(S.rival.level * 1.8), baseShards: 20, lastHitBonus: 24, r: 20 },
          { kind: "enemy_t2_melee",  isRanged: false, atkRange: 64,  hp: 590 + S.rival.level * 48, atk: 29 + Math.floor(S.rival.level * 1.8), baseShards: 20, lastHitBonus: 24, r: 20 },
          { kind: "enemy_t2_ranged", isRanged: true,  atkRange: 235, hp: 390 + S.rival.level * 32, atk: 26 + Math.floor(S.rival.level * 1.6), baseShards: 18, lastHitBonus: 22, r: 17 },
          { kind: "enemy_t2_ranged", isRanged: true,  atkRange: 235, hp: 390 + S.rival.level * 32, atk: 26 + Math.floor(S.rival.level * 1.6), baseShards: 18, lastHitBonus: 22, r: 17 },
        ] : (isEliteWave ? [
          { kind: "void_lancer", isRanged: false, atkRange: 62, hp: 440 + S.rival.level * 38, atk: 23 + Math.floor(S.rival.level * 1.6), baseShards: 16, lastHitBonus: 20, r: 17 },
          { kind: "shadow_wisp", isRanged: false, atkRange: 62, hp: 315 + S.rival.level * 28, atk: 21 + Math.floor(S.rival.level * 1.4), baseShards: 14, lastHitBonus: 18, r: 17 },
          { kind: "wasp",        isRanged: false, atkRange: 62, hp: 295 + S.rival.level * 26, atk: 18 + Math.floor(S.rival.level * 1.2), baseShards: 10, lastHitBonus: 14, r: 17 },
        ] : [
          { kind: "beetle",      isRanged: false, atkRange: 62, hp: 380 + S.rival.level * 34, atk: 20 + Math.floor(S.rival.level * 1.4), baseShards: 12, lastHitBonus: 16, r: 17 },
          { kind: "shadow_wisp", isRanged: false, atkRange: 62, hp: 305 + S.rival.level * 26, atk: 20 + Math.floor(S.rival.level * 1.3), baseShards: 13, lastHitBonus: 17, r: 17 },
          { kind: "mite",        isRanged: false, atkRange: 62, hp: 265 + S.rival.level * 24, atk: 17 + Math.floor(S.rival.level * 1.1), baseShards: 9, lastHitBonus: 12, r: 17 },
        ]));
        let curLaneEnemies = laneEnemies;
        let curTotalEnemies = S.enemies.filter((e: MinionUnit) => !e.isColossus).length;
        for (let i = 0; i < specs.length; i++) {
          if (curLaneEnemies >= 11 || curTotalEnemies >= enemyCap) break;
          const sp = specs[i];
          const enemyMaxHp = Math.max(50, Math.round(sp.hp * minionLvHpMult * deps.getAiHpMult()));
          curLaneEnemies++;
          curTotalEnemies++;
          S.enemies.push({
            id: S.nextId++,
            laneY,
            laneIdx,
            kind: sp.kind,
            tier: enemyApexWave ? 3 : (allyTowerDown ? 2 : 1),
            level: Math.max(1, Math.round(S.rival.level || 1)),
            isRanged: sp.isRanged,
            atkRange: sp.atkRange,
            x: WORLD.RIFT.x - (115 - i * 34) * (WORLD.ADV_DIR ?? 1),
            y: laneY + (i - 1.5) * 30,
            r: sp.r, hp: enemyMaxHp, maxHp: enemyMaxHp, baseMaxHp: sp.hp,
            spd: sp.isRanged ? 82 : 78, atk: sp.atk, shards: sp.baseShards, lastHitBonus: sp.lastHitBonus, row: sp.kind === "wasp" ? 1 : (sp.kind === "mite" ? 2 : 0),
            isColossus: false, atkCd: 0, slowTimer: 0, flashTimer: 0, animT: i + laneIdx, statuses: {},
          });
        }
      }
    });
    return spawnedAllies;
  }

  function spawnColossus() {
    const S = deps.getState();
    const WORLD = deps.getWorld();
    if (S.enemies.some((e: MinionUnit) => e.isColossus)) return;
    const colLvMult = 1 + (getMinionLevelHpMult(getOverallHeroLevel(S)) - 1) * 0.55;
    const colMaxHp = Math.max(100, Math.round(1450 * colLvMult * deps.getAiHpMult()));
    S.enemies.push({
      id: S.nextId++,
      kind: "colossus",
      x: WORLD.COLOSSUS_PIT.x,
      y: WORLD.COLOSSUS_PIT.y,
      r: 38, hp: colMaxHp, maxHp: colMaxHp, baseMaxHp: 1450,
      spd: 72, atk: 34, shards: 125, row: 2,
      isColossus: true, atkCd: 0, skillCd: 4.5, slowTimer: 0, flashTimer: 0, animT: 0, statuses: {},
    });
    deps.addPopup(WORLD.COLOSSUS_PIT.x, WORLD.COLOSSUS_PIT.y - 44, deps.t("colossusReady"), "#fbbf24");
    deps.playAudioSfx("warn");
  }

  return { spawnMinionWave, spawnColossus };
}
