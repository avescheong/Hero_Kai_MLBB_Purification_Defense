import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { S1_LOADOUT_SKILLS, S2_LOADOUT_SKILLS, getMinionLevelHpMult } from "../src/modules/skills/skillCatalog";
import { PLAYABLE_HEROES, getHeroByKey } from "../src/data/heroes";
import { BATTLE_SPELLS } from "../src/data/itemsAndSkills";
import { getHeroBasicEngageRange } from "../src/modules/mouseControls";
import { ASSET_CACHE_VERSION } from "../src/modules/assetPipeline";
import { createStatusSystem } from "../src/modules/statusSystem";
import { runSanctuaryCoopTick } from "../src/modules/sanctuaryCoop";

const REPO_ROOT = process.cwd();

test("v8.63.0: all S1+S2 loadout combos fit inside the lowest tank base mana pool (110 MP)", () => {
  const minHeroMp = Math.min(...PLAYABLE_HEROES.map((h) => h.mp));
  assert.equal(minHeroMp, 110);
  const maxS1Mp = Math.max(...S1_LOADOUT_SKILLS.map((s) => s.mpCost));
  const maxS2Mp = Math.max(...S2_LOADOUT_SKILLS.map((s) => s.mpCost));
  assert.ok(maxS1Mp + maxS2Mp <= minHeroMp, `S1(${maxS1Mp}) + S2(${maxS2Mp}) must fit inside ${minHeroMp} MP`);
  const bladestorm = S2_LOADOUT_SKILLS.find((s) => s.id === "bladestorm");
  assert.ok(bladestorm && bladestorm.cd >= 12.0, "Bladestorm CD tuned to >= 12.0s");
  const flicker = BATTLE_SPELLS.find((s) => s.id === "flicker");
  assert.ok(flicker && flicker.cd === 8 && flicker.mpCost === 35, "Flicker tuned to 8s CD / 35 MP");
});

test("v8.63.0: late-game minion HP scaling is capped at 2.8x to prevent wave stalls", () => {
  assert.equal(getMinionLevelHpMult(1), 1);
  assert.ok(getMinionLevelHpMult(12) <= 2.8);
  assert.equal(getMinionLevelHpMult(15), 2.8);
});

test("v8.63.0: statusSystem applies burn during water steam ICD instead of silently dropping it", () => {
  let steamTriggers = 0;
  const state: any = { time: 10, elemBursts: [], popups: [], shockwaves: [] };
  const statusSys = createStatusSystem({
    getState: () => state,
    TERRAIN: { isWaterZone: () => true },
    AUDIO: { sfx: () => {} },
    t: (k: string) => k,
    addPopup: () => {},
    addShockwave: () => {},
    spawnParticles: () => {},
    triggerSteamReaction: () => { steamTriggers++; },
    getEnemyTargetsInRange: () => [],
    damageTarget: () => {},
    applyDamageToKai: () => {},
    applyDamageToAllyPartner: () => {},
    damageRivalUnit: () => {},
  } as any);
  const unit: any = { x: 100, y: 100, hp: 1000, maxHp: 1000, terrainZone: "river", statuses: {} };
  statusSys.applyStatus(unit, "burn", 3.0, 20, true, 1);
  assert.equal(steamTriggers, 1, "First burn in water triggers Steam Reaction");
  assert.ok(!unit.statuses.burn, "Steam reaction consumes the triggering burn");
  state.time = 11.0; // within 4.5s ICD
  statusSys.applyStatus(unit, "burn", 3.0, 20, true, 1);
  assert.equal(steamTriggers, 1, "Second burn during ICD does not re-trigger steam");
  assert.ok(unit.statuses.burn, "Second burn during steam ICD must still apply burn DoT");
});

test("v8.63.0: Void-mode Sanctuary co-op stun respects player.ccImmuneTimer", () => {
  const player: any = { x: 1000, y: 1000, hp: 1200, maxHp: 1200, respawnTimer: 0, stunTimer: 0, ccImmuneTimer: 1.5, inBush: false };
  const ironwood: any = {
    id: 1, heroKey: "ironwood", isSanctuaryHero: true, hp: 1600, maxHp: 1600, atk: 55,
    x: 1050, y: 1000, respawnTimer: 0, coopCcCd: 0, statuses: {},
  };
  const S: any = { time: 20, kai: player, rival: ironwood, parallelRivals: [], sanctuaries: [] };
  runSanctuaryCoopTick(S, 0.05, {
    getWorld: () => ({ PLAYER_FACTION: "void", W: 3840, H: 2160 }),
    addShockwave: () => {},
    addPopup: () => {},
    spawnParticles: () => {},
  } as any);
  assert.equal(player.stunTimer, 0, "Sanctuary co-op stun must not bypass player.ccImmuneTimer");
});

test("v8.63.0: extended Void King melee reach, symmetric rapids/turrets, and zero-overlap landscape CSS", () => {
  assert.equal(ASSET_CACHE_VERSION, "v8.63.0");
  assert.ok(getHeroBasicEngageRange("clockwork_king", 18, 20) >= 195);
  const kai = getHeroByKey("kai");
  assert.ok(kai && kai.hp === 1280 && kai.atk === 57);
  const combatSrc = fs.readFileSync(path.join(REPO_ROOT, "src/modules/combatActions.ts"), "utf8");
  assert.ok(combatSrc.includes("voidEngageReach"), "Void King melee reach must derive from engage range");
  const terrainSrc = fs.readFileSync(path.join(REPO_ROOT, "src/legacy/terrain.ts"), "utf8");
  assert.ok(terrainSrc.includes("rapids_n: { vx: 0, vy: 28 }"), "River rapids must have symmetric vx: 0");
  const cssSrc = fs.readFileSync(path.join(REPO_ROOT, "src/css/partials/04_controls_and_mobile_ergonomics.css"), "utf8");
  assert.ok(cssSrc.includes("right: 56px !important;") && cssSrc.includes("bottom: 56px !important;"), "#btn-s2 shifted to prevent #btn-attack overlap");
  assert.ok(cssSrc.includes(".icon-btn-row:not(.hud-tools-open) #btn-lore"), "Native landscape More-Tools toggle must reveal hidden buttons");
});
