import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ASSETS,
  PLAYABLE_HEROES,
  DUO_COMBOS,
  ALLY_ARCHETYPES,
  PARALLEL_KINGS,
  MAPS,
  WORLD,
  MATCH_MODES,
  DIFFICULTIES,
  BATTLE_SPELLS,
  RELICS,
  MYTHIC_RELICS,
  UI,
  getHeroByKey,
  getHeroFaction,
} from "../src/data";
import {
  CANONICAL_MAP_IDS,
  MODULAR_TILEMAPS,
  EXTRA_MAP_REQUIRED_KEYS,
  BIOME_BOSS_SHEET_KEYS,
  getMapPack,
  listMapPacks,
  loadMapPackDynamic,
  registerMapPack,
  MAP_PACKS,
} from "../src/maps";

const ROOT = path.resolve(process.cwd());
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("v8.58.0 Phase 2: src/legacy/data.ts is a thin facade assembling all 22 keys from src/data/*", async () => {
  const legacyLines = read("src/legacy/data.ts").split("\n").length;
  assert.ok(legacyLines < 75, `Expected thin facade (<75 lines), got ${legacyLines}`);

  const prevWin = (globalThis as any).window;
  const mockWin: any = { KaiMLBB: {} };
  (globalThis as any).window = mockWin;
  try {
    await import("../src/legacy/data");
    const D = mockWin.KaiMLBB.DATA;
    const expectedKeys = [
      "ASSETS", "PLAYABLE_HEROES", "DUO_COMBOS", "MAPS", "ALLY_ARCHETYPES",
      "WORLD", "MANA_COST", "RIVAL_MANA_COST", "RIVAL_COUNTER_RELICS",
      "MATCH_MODES", "PARALLEL_KINGS", "DIFFICULTIES", "STATUS_SKILLS",
      "BATTLE_SPELLS", "RELICS", "MYTHIC_RELICS", "CONSUMABLES",
      "SKILL_UPGRADES", "KINGDOM_BOOSTS", "APHORISMS", "SKILL_GUIDE", "UI",
    ];
    for (const k of expectedKeys) {
      assert.ok(D[k] !== undefined, `window.KaiMLBB.DATA.${k} must remain populated`);
    }
    assert.equal(Object.keys(ASSETS).length, Object.keys(D.ASSETS).length);
    assert.equal(PLAYABLE_HEROES.length, 11);
    assert.equal(getHeroByKey("kai").key, "kai");
    assert.equal(getHeroFaction("bug_king"), "void");
    assert.equal(getHeroFaction("sage"), "hero");
    assert.ok(DUO_COMBOS.sage && ALLY_ARCHETYPES.sage && PARALLEL_KINGS.frost);
    assert.ok(MAPS.royal_causeway_modular && WORLD.W > 0 && MATCH_MODES.length >= 3 && DIFFICULTIES.length >= 3);
    assert.ok(BATTLE_SPELLS.length === 5 && RELICS.length > 0 && MYTHIC_RELICS.length > 0);
    assert.ok(UI.en && UI.zh);
  } finally {
    (globalThis as any).window = prevWin;
  }
});

test("v8.58.0 Phase 2: Plug-and-play src/maps/ registry is SSOT for tilemapEngine & mapLoader", async () => {
  assert.equal(CANONICAL_MAP_IDS.length, 4);
  assert.ok(listMapPacks().length >= 4);

  for (const mapId of CANONICAL_MAP_IDS) {
    const pack = getMapPack(mapId);
    assert.ok(pack, `Expected map pack for ${mapId}`);
    assert.equal(MODULAR_TILEMAPS[mapId], pack!.tilemapDef);
    assert.deepEqual(EXTRA_MAP_REQUIRED_KEYS[mapId], pack!.extraRequiredKeys);
    assert.deepEqual(BIOME_BOSS_SHEET_KEYS[mapId], pack!.biomeBossSheets);

    const dynPack = await loadMapPackDynamic(mapId);
    assert.equal(dynPack.id, mapId, `loadMapPackDynamic(${mapId}) must resolve matching pack`);
  }

  const tmSrc = read("src/modules/tilemapEngine.ts");
  const mlSrc = read("src/modules/mapLoader.ts");
  assert.ok(tmSrc.includes('from "../maps"'), "tilemapEngine.ts must import map defs from ../maps");
  assert.ok(mlSrc.includes('from "../maps"'), "mapLoader.ts must import map IDs & boss sheets from ../maps");

  // Verify plug-and-play runtime registration for future 5th+ arenas
  const customId = "_test_future_arena_5";
  registerMapPack({
    id: customId,
    biomeBossSheets: ["obsidianWardenSheet"],
    extraRequiredKeys: ["tileGrassMeadow"],
    tilemapDef: {
      ...getMapPack("royal_causeway_modular")!.tilemapDef,
      id: customId,
    },
  });
  assert.ok(getMapPack(customId), "registerMapPack must register new arenas cleanly");
  assert.equal(MODULAR_TILEMAPS[customId].id, customId);
  // Clean up test registration
  delete MAP_PACKS[customId];
  delete MODULAR_TILEMAPS[customId];
  delete EXTRA_MAP_REQUIRED_KEYS[customId];
  delete BIOME_BOSS_SHEET_KEYS[customId];
});
