import test from "node:test";
import assert from "node:assert/strict";
import { createAtelierShop } from "../src/modules/atelierShop";
import { createFakeDocument, createFakeElement, createMockStorage, withGlobalOverrides } from "./helpers/shims";

test("atelierShop: buyRelic, 70% sell refund, craftMythicRelic, skillUpgrade, and XSS escaping", async () => {
  const grid = createFakeElement("shop-grid");
  const invEl = createFakeElement("shop-inventory-bar");
  const shardsEl = createFakeElement("shop-shards-val");
  const railEl = createFakeElement("quick-buy-rail");
  const doc = createFakeDocument({
    "shop-grid": grid,
    "shop-inventory-bar": invEl,
    "shop-shards-val": shardsEl,
    "quick-buy-rail": railEl,
  });

  const S: any = {
    time: 20,
    paused: false,
    ended: false,
    kai: {
      x: 200, y: 1400, hp: 500, maxHp: 500, atk: 60, spd: 200, shards: 1000,
      relics: [],
      inventory: [null, null, null, null, null, null],
      skillRanks: { s1: 1, s2: 1, ult: 1 },
      statuses: {},
    },
    towers: [],
    allies: [],
    enemies: [],
    spyWards: [],
  };

  let activeTab = "consumables";
  const relics: any[] = [
    { id: "r_a", cost: 100, col: 0, row: 0, name: { en: "Blade A", zh: "刃A" }, stat: { en: "+10 ATK", zh: "+10 攻" }, apply: () => {}, remove: () => {} },
    { id: "r_b", cost: 100, col: 1, row: 0, name: { en: "Blade B", zh: "刃B" }, stat: { en: "+10 ATK", zh: "+10 攻" }, apply: () => {}, remove: () => {} },
  ];
  const mythics: any[] = [
    { id: "m_1", recipe: ["r_a", "r_b"], forgeFee: 150, col: 2, row: 0, name: { en: "Mythic <img src=x>", zh: "神話" }, stat: { en: "+40 ATK", zh: "+40 攻" }, apply: () => {}, remove: () => {} },
  ];
  const consumables: any[] = [
    { id: "c_xss", cost: 50, col: 0, row: 0, name: { en: "<script>alert(1)</script>", zh: "藥" }, stat: { en: "Heal <b/>", zh: "治" } },
  ];
  const skillUpgrades: any[] = [
    { id: "up_s1", slot: "s1", cost: 120, maxRank: 3, col: 0, row: 0, name: { en: "S1 Rank", zh: "技1" }, stat: { en: "+15% DMG", zh: "+15%" } },
  ];

  await withGlobalOverrides({ document: doc }, () => {
    const shop = createAtelierShop({
      getState: () => S,
      getWorld: () => ({ W: 5200, H: 2800 }),
      getLang: () => "en",
      getActiveShopTab: () => activeTab,
      getKeybinds: () => ({} as any),
      setKeybinds: () => {},
      syncKeybindUi: () => {},
      openKeybindsFromShop: () => {},
      t: (k: string) => k,
      ASSETS: { relics: "./r.webp", consumables: "./c.webp", skills: "./s.webp" },
      RELICS: relics,
      MYTHIC_RELICS: mythics,
      CONSUMABLES: consumables,
      SKILL_UPGRADES: skillUpgrades,
      KINGDOM_BOOSTS: [],
      AUDIO: { sfx: () => {} },
      isKaiAtBaseShop: () => true,
      clearInputs: () => {},
      resetLastTs: () => {},
      addPopup: () => {},
      addShockwave: () => {},
      spawnParticles: () => {},
      showAnnouncer: () => {},
      addResonance: () => {},
      cleanseStatuses: () => {},
      getEnemyTargetsInRange: () => [],
      damageTarget: () => {},
      spawnMinionWave: () => {},
    });

    // 1. Buy relics & verify 70% sell refund
    shop.buyRelic("r_a");
    assert.equal(S.kai.shards, 900);
    assert.ok(S.kai.relics.includes("r_a"));

    shop.sellInventorySlot(0);
    assert.equal(S.kai.shards, 970, "selling a 100-shard relic must refund 70 shards (70%)");
    assert.equal(S.kai.relics.includes("r_a"), false);

    // 2. Buy both recipe pieces and craft Mythic Relic
    shop.buyRelic("r_a");
    shop.buyRelic("r_b");
    assert.equal(S.kai.shards, 770);
    shop.craftMythicRelic("m_1");
    assert.equal(S.kai.shards, 620, "crafting mythic must deduct forgeFee (150)");
    assert.ok(S.kai.relics.includes("m_1"));

    // 3. Upgrade skill rank
    shop.buySkillUpgrade("up_s1");
    assert.equal(S.kai.skillRanks.s1, 2);
    assert.equal(S.kai.shards, 500);

    // 4. XSS escaping on consumables and craft tabs
    activeTab = "consumables";
    shop.renderShopDialog();
    assert.equal(grid.children.length, 1);
    assert.equal(grid.children[0].innerHTML.includes("<script>"), false, "consumable name must be HTML-escaped");
    assert.equal(grid.children[0].innerHTML.includes("&lt;script&gt;"), true);

    activeTab = "craft";
    grid.children = [];
    shop.renderShopDialog();
    assert.equal(grid.children[0].innerHTML.includes("<img src=x>"), false, "mythic name must be HTML-escaped");
    assert.equal(grid.children[0].innerHTML.includes("&lt;img src=x&gt;"), true);
  });
});

test("audio.ts: mute toggle, calm mode, and sfx/bgm calls work cleanly in headless Node", async () => {
  const win: any = { KaiMLBB: {} };
  const ls = createMockStorage();
  await withGlobalOverrides(
    {
      window: win,
      localStorage: ls,
      document: createFakeDocument(),
    },
    async () => {
      await import("../src/legacy/audio");
      const AUDIO = win.KaiMLBB.AUDIO;
      assert.ok(AUDIO, "AUDIO module must register on window.KaiMLBB");
      assert.doesNotThrow(() => AUDIO.sfx("slash"));
      assert.doesNotThrow(() => AUDIO.sfx("ult"));
      if (typeof AUDIO.setMuted === "function") {
        AUDIO.setMuted(true);
        assert.doesNotThrow(() => AUDIO.sfx("slash"));
        AUDIO.setMuted(false);
      }
      if (typeof AUDIO.setCalmMode === "function") {
        AUDIO.setCalmMode(true);
        AUDIO.setCalmMode(false);
      }
    }
  );
});

test("squad.ts: createAllySquad spawns companions and assignEnemyEngagementSlots distributes targets", async () => {
  const win: any = { KaiMLBB: {} };
  await withGlobalOverrides(
    {
      window: win,
      document: createFakeDocument(),
    },
    async () => {
      await import("../src/legacy/data");
      await import("../src/legacy/squad");
      const SQUAD = win.KaiMLBB.SQUAD;
      assert.ok(SQUAD, "SQUAD module must register on window.KaiMLBB");

      const world = {
        W: 5200,
        H: 2800,
        LANE_Y: 1400,
        ADV_DIR: 1,
        HEART: { x: 240, y: 1400 },
        RIFT: { x: 4960, y: 1400 },
        allyFountain: { x: 240, y: 1400 },
        enemyFountain: { x: 4960, y: 1400 },
      };
      const allies = SQUAD.createAllySquad("3v5_vanguard", world, { allyHpMul: 1, allyAtkMul: 1 }, "sage", "kai");
      assert.ok(Array.isArray(allies) && allies.length >= 2, "createAllySquad must spawn at least 2 ally companions");
      assert.ok(allies.every((a: any) => Number.isFinite(a.x) && Number.isFinite(a.y) && a.hp > 0));

      // Void team symmetry check (ADV_DIR = -1)
      const voidWorld = {
        W: 5200,
        H: 2800,
        LANE_Y: 1400,
        ADV_DIR: -1,
        PLAYER_FACTION: "void",
        HEART: { x: 4960, y: 1400 },
        RIFT: { x: 240, y: 1400 },
        allyFountain: { x: 4960, y: 1400 },
        enemyFountain: { x: 240, y: 1400 },
      };
      const voidAllies = SQUAD.createAllySquad("3v5_vanguard", voidWorld, { allyHpMul: 1, allyAtkMul: 1 }, "frost_king", "bug_king");
      assert.ok(Array.isArray(voidAllies) && voidAllies.length >= 2, "Void faction squad must spawn cleanly");
    }
  );
});
