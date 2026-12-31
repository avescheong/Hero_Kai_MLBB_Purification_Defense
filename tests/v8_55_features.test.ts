import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { computeChainLightningHops } from "../src/modules/chainLightning";
import {
  applyVoidModeSanctuaryBuff,
  canChainCcOnPlayer,
  cleanseOneDebuff,
  registerSanctuaryCcOnPlayer,
  runSanctuaryCoopTick,
} from "../src/modules/sanctuaryCoop";
import {
  STATUS_CARD_CATALOG,
  collectUnitStatusCards,
  renderPlayerStatusCardTray,
  resetStatusCardTrayCache,
} from "../src/modules/statusCardHud";

test("v8.55.0 chainLightning: jumps up to 5 targets with diminishing damage and never repeats targets", () => {
  const targets = [
    { id: 1, x: 100, y: 0, hp: 500 },
    { id: 2, x: 250, y: 0, hp: 500 },
    { id: 3, x: 400, y: 0, hp: 500 },
    { id: 4, x: 550, y: 0, hp: 500 },
    { id: 5, x: 700, y: 0, hp: 500 },
    { id: 6, x: 850, y: 0, hp: 500 },
  ];
  const hops = computeChainLightningHops(0, 0, targets, {
    baseDamage: 200,
    maxJumps: 5,
    decayFactor: 0.82,
    hopRadius: 340,
    waterBonus: true,
  });

  assert.equal(hops.length, 5, "Must stop at 5 jumps on dry land");
  const ids = new Set(hops.map((h) => h.target.id));
  assert.equal(ids.size, 5, "Must never hit the same target twice");
  assert.equal(hops[0].damage, 200);
  for (let i = 1; i < hops.length; i++) {
    assert.ok(hops[i].damage < hops[i - 1].damage, `Jump ${i + 1} damage must strictly decrease`);
  }
});

test("v8.55.0 chainLightning: water conduction grants +1 bonus jump (6 total) and +15% damage", () => {
  const targets = [
    { id: 1, x: 100, y: 0, hp: 500, terrainZone: "river_water" },
    { id: 2, x: 250, y: 0, hp: 500 },
    { id: 3, x: 400, y: 0, hp: 500 },
    { id: 4, x: 550, y: 0, hp: 500 },
    { id: 5, x: 700, y: 0, hp: 500 },
    { id: 6, x: 850, y: 0, hp: 500 },
  ];
  const hops = computeChainLightningHops(0, 0, targets, {
    baseDamage: 200,
    maxJumps: 5,
    decayFactor: 0.82,
    hopRadius: 340,
    waterBonus: true,
  });

  assert.equal(hops.length, 6, "Water conduction must grant +1 bonus 6th jump");
  assert.equal(hops[0].waterBoosted, true);
  assert.equal(hops[0].damage, 230, "First water-conducted hit must deal +15% damage (200 * 1.15 = 230)");
});

test("v8.55.0 sanctuaryCoop: Void-mode stat buff, staggered CC chain anti-overlap, and Sage Lin triage cleanse", () => {
  const S: any = {
    time: 10.0,
    playerFaction: "void",
    kai: { x: 500, y: 500, hp: 1200, maxHp: 1200, stunTimer: 0, statuses: {} },
    enemyHeroes: [
      { variantKey: "ironwood", x: 620, y: 500, hp: 1000, maxHp: 1000, atk: 80, respawnTimer: 0, aiState: "PUSH", coopCcCd: 0 },
      { variantKey: "kai", x: 660, y: 520, hp: 1000, maxHp: 1000, atk: 90, respawnTimer: 0, aiState: "PUSH", coopCcCd: 0 },
      {
        variantKey: "sage",
        x: 680,
        y: 540,
        hp: 400,
        maxHp: 1000,
        atk: 70,
        respawnTimer: 0,
        aiState: "PUSH",
        coopHealCd: 0,
        coopCcCd: 0,
        statuses: { poison: { t: 4.0, maxT: 4.0, stacks: 1 } },
      },
    ],
  };

  // Pre-verify stat buff idempotency
  assert.equal(applyVoidModeSanctuaryBuff(S.enemyHeroes[0]), true);
  assert.equal(S.enemyHeroes[0].maxHp, 1320);
  assert.equal(S.enemyHeroes[0].sanctuaryDamageTakenMult, 0.85);
  assert.equal(applyVoidModeSanctuaryBuff(S.enemyHeroes[0]), false);

  // Zero out cooldowns for deterministic tick test
  for (const h of S.enemyHeroes) {
    h.coopCcCd = 0;
    h.coopHealCd = 0;
  }

  const popups: string[] = [];
  const appliedStatuses: string[] = [];
  runSanctuaryCoopTick(S, 0.25, {
    addPopup: (_x, _y, txt) => popups.push(txt),
    addShockwave: () => {},
    applyStatus: (_u, type) => appliedStatuses.push(type),
    applyDamageToKai: () => {},
  });

  // 1. Ironwood fired first CC link, registering CC chain end time; Hero Kai did NOT overlap
  assert.ok(appliedStatuses.includes("stun"), "Ironwood must fire first CC link");
  assert.equal(canChainCcOnPlayer(S, 10.2), false, "Must block overlapping CC while >0.22s remains");
  assert.equal(canChainCcOnPlayer(S, S.sanctuaryCcChainEndT - 0.15), true, "Must allow next CC link 0.15s before expiry");

  // 2. Sage Lin triage healed & cleansed poison on injured hero
  assert.equal(S.enemyHeroes[2].statuses.poison, undefined, "Sage Lin triage must cleanse 1 active debuff");
  assert.ok(S.enemyHeroes[2].shield > 0, "Sage Lin triage must grant Sanctuary Shield");

  // 3. Cleanse helper works standalone
  const u: any = { statuses: { bleed: { t: 3 } } };
  assert.equal(cleanseOneDebuff(u), "bleed");
  assert.equal(registerSanctuaryCcOnPlayer(S, 1.0, 20.0), 21.0);
});

test("v8.55.0 statusCardHud: 12 painted cards catalog, buff/debuff collection, and HUD tray rendering", () => {
  assert.equal(Object.keys(STATUS_CARD_CATALOG).length, 12, "Must define all 12 painted status cards");
  assert.ok(fs.existsSync(path.resolve("public/assets/webp/STATUS_EFFECT_CARDS_ATLAS.webp")), "Status card WebP atlas must exist");
  assert.ok(fs.existsSync(path.resolve("public/skill_lab_dojo.html")), "Standalone Skill Lab Dojo must exist");

  const unit: any = {
    hp: 800,
    shield: 180,
    hasteTimer: 2.5,
    statuses: {
      poison: { t: 3.2, maxT: 5.0, stacks: 2 },
      freeze: { t: 1.5, maxT: 2.0, stacks: 1 },
    },
  };
  const cards = collectUnitStatusCards(unit);
  const keys = cards.map((c) => c.spec.key);
  assert.deepEqual(keys, ["shield", "haste", "poison", "freeze"]);

  resetStatusCardTrayCache();
  const fakeEl: any = {
    innerHTML: "",
    classes: new Set<string>(),
    classList: {
      add(c: string) { fakeEl.classes.add(c); },
      remove(c: string) { fakeEl.classes.delete(c); },
    },
  };
  renderPlayerStatusCardTray(fakeEl, unit, "en");
  assert.ok(fakeEl.classes.has("has-cards"));
  assert.ok(fakeEl.innerHTML.includes("POISON") && fakeEl.innerHTML.includes("FROZEN") && fakeEl.innerHTML.includes("SHIELD"));
  assert.ok(fakeEl.innerHTML.includes("STATUS_EFFECT_CARDS_ATLAS.webp"));
});
