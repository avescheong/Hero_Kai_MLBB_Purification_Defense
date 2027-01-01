import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createDuoAndSpells } from "../src/modules/duoAndSpells";
import { runSanctuaryCoopTick } from "../src/modules/sanctuaryCoop";
import { createWaveSpawner } from "../src/modules/waveSpawner";
import { loadMapExclusiveAssets, BIOME_BOSS_SHEET_KEYS } from "../src/modules/mapLoader";
import { drawChainLightningArcs } from "../src/modules/chainLightning";

const ROOT = process.cwd();
const noop = () => {};

test("v8.60.1: Chain Lightning spell passes type 'enemy' (not 'minion') and finite seed", () => {
  const damaged: Array<{ type: string; ref: any; amt: number }> = [];
  const minion = { id: 42, x: 200, y: 100, hp: 50, maxHp: 100 };
  const state: any = {
    running: true,
    paused: false,
    ended: false,
    time: 12.5,
    kai: { x: 100, y: 100, hp: 1000, maxHp: 1000, mp: 200, atk: 80, level: 5, respawnTimer: 0 },
    enemyHeroes: [],
    enemies: [minion],
    neutrals: [],
    chainLightningCd: 0,
    chainLightningArcs: [],
  };
  const api = createDuoAndSpells({
    getState: () => state,
    getLang: () => "en",
    getAudio: () => ({ sfx: noop }),
    getTerrain: () => null,
    getImgs: () => ({}),
    getAssets: () => ({}),
    t: (k: string) => k,
    damageTarget: (tObj: any, amt: number) => {
      damaged.push({ type: tObj.type, ref: tObj.ref, amt });
    },
    applyStatus: noop,
    addPopup: noop,
    addShockwave: noop,
    spawnParticles: noop,
    addComicCallout: noop,
    showAnnouncer: noop,
    updateShopUI: noop,
    syncHud: noop,
  } as any);

  api.castChainLightningSpell();
  assert.equal(damaged.length, 1);
  assert.equal(damaged[0].type, "enemy");
  assert.equal(damaged[0].ref, minion);
  assert.equal(Number.isFinite(state.chainLightningArcs[0].seed), true);
});

test("v8.60.1: drawChainLightningArcs guards missing/NaN seed without emitting NaN coordinates", () => {
  const coords: number[] = [];
  const ctx: any = {
    save: noop,
    restore: noop,
    beginPath: noop,
    moveTo: (x: number, y: number) => coords.push(x, y),
    lineTo: (x: number, y: number) => coords.push(x, y),
    stroke: noop,
    arc: (x: number, y: number) => coords.push(x, y),
    fill: noop,
    lineCap: "",
    lineJoin: "",
    globalAlpha: 1,
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 1,
  };
  drawChainLightningArcs(
    ctx,
    [
      {
        fromX: 100,
        fromY: 100,
        toX: 300,
        toY: 140,
        hopIndex: 0,
        createdAt: 10,
        duration: 0.5,
        waterBoosted: false,
        seed: Number.NaN,
      },
    ],
    10.1
  );
  assert.ok(coords.length > 4);
  assert.equal(coords.every((n) => Number.isFinite(n)), true);
});

test("v8.60.1: runSanctuaryCoopTick respects dead player, bush stealth, silenced caster, and wall LOS", () => {
  let statusCalls = 0;
  let dmgCalls = 0;
  const applyStatus = () => { statusCalls++; };
  const applyDamageToKai = () => { dmgCalls++; };
  const mkState = (overrides: Record<string, any> = {}): any => ({
    playerFaction: "void",
    time: 20,
    _sanctuaryCoopTimer: 0,
    kai: { x: 500, y: 500, hp: 1000, maxHp: 1000, respawnTimer: 0, stunTimer: 0 },
    enemyHeroes: [
      {
        variantKey: "ironwood",
        x: 600,
        y: 500,
        hp: 1500,
        maxHp: 1500,
        atk: 80,
        respawnTimer: 0,
        coopCcCd: 0,
        stunTimer: 0,
        statuses: {} as Record<string, any>,
      },
    ],
    ...overrides,
  });

  // 1) Player respawning -> no CC
  const sDead = mkState({ kai: { x: 500, y: 500, hp: 1000, maxHp: 1000, respawnTimer: 5, stunTimer: 0 } });
  runSanctuaryCoopTick(sDead, 0.25, { addPopup: noop, addShockwave: noop, applyStatus, applyDamageToKai });
  assert.equal(statusCalls, 0);

  // 2) Player hidden in bush -> no CC
  const sHidden = mkState();
  runSanctuaryCoopTick(sHidden, 0.25, {
    addPopup: noop,
    addShockwave: noop,
    applyStatus,
    applyDamageToKai,
    isKaiHiddenFromRival: () => true,
  });
  assert.equal(statusCalls, 0);

  // 3) Caster silenced -> no CC
  const sSilenced = mkState();
  sSilenced.enemyHeroes[0].statuses.silence = { rem: 2.0 };
  runSanctuaryCoopTick(sSilenced, 0.25, { addPopup: noop, addShockwave: noop, applyStatus, applyDamageToKai });
  assert.equal(statusCalls, 0);

  // 4) Wall blocks LOS -> no CC
  const sWall = mkState();
  runSanctuaryCoopTick(sWall, 0.25, {
    addPopup: noop,
    addShockwave: noop,
    applyStatus,
    applyDamageToKai,
    TERRAIN: { isBlockedByWall: () => true },
  });
  assert.equal(statusCalls, 0);

  // 5) Clear LOS + visible + unsilenced -> fires CC
  const sClear = mkState();
  runSanctuaryCoopTick(sClear, 0.25, {
    addPopup: noop,
    addShockwave: noop,
    applyStatus,
    applyDamageToKai,
    TERRAIN: { isBlockedByWall: () => false },
    isKaiHiddenFromRival: () => false,
  });
  assert.equal(statusCalls, 1);
  assert.equal(dmgCalls, 1);
});

test("v8.60.1: waveSpawner strictly enforces per-lane ally & enemy caps without overshoot", () => {
  const state: any = {
    waveCount: 0,
    nextId: 1,
    kai: { level: 10, relics: [1, 2, 3, 4] },
    rival: { level: 10, relics: [1, 2, 3, 4] },
    towers: [],
    allies: Array.from({ length: 9 }, (_, i) => ({ id: i + 1, laneIdx: 0 })),
    enemies: Array.from({ length: 10 }, (_, i) => ({ id: 100 + i, laneIdx: 0, isColossus: false })),
  };
  const spawner = createWaveSpawner({
    getState: () => state,
    getWorld: () => ({ LANE_Y: 800, lanes: [800], HEART: { x: 200 }, RIFT: { x: 3800 }, ADV_DIR: 1 }),
    getLang: () => "en",
    getAiHpMult: () => 1,
    t: (k: string) => k,
    showAnnouncer: noop,
    addPopup: noop,
    playAudioSfx: noop,
  });
  spawner.spawnMinionWave(false);
  assert.ok(state.allies.length <= 10, `Expected allies <= 10, got ${state.allies.length}`);
  assert.ok(state.enemies.length <= 11, `Expected enemies <= 11, got ${state.enemies.length}`);
});

test("v8.60.1: loadMapExclusiveAssets skips excluded biome boss keys during T2 preload", () => {
  const IMGS: Record<string, any> = {};
  const bossKeys = BIOME_BOSS_SHEET_KEYS.sanctuary_valley_modular;
  const ASSETS: Record<string, string> = {};
  for (const k of bossKeys) ASSETS[k] = `./assets/webp/${k}.webp`;
  const res = loadMapExclusiveAssets(
    "sanctuary_valley_modular",
    IMGS,
    ASSETS,
    () => ({ decoding: "", src: "" } as any),
    new Set(bossKeys)
  );
  for (const k of bossKeys) {
    assert.equal(res.loadedKeys.includes(k), false);
    assert.equal(IMGS[k], undefined);
  }
});

test("v8.60.1: Structural invariants for SW, landscape joystick CSS, eq-slot, loadout seeds, rival respawn & input buffer", () => {
  const mainTs = fs.readFileSync(path.join(ROOT, "src/main.ts"), "utf8");
  const swJs = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
  const css04 = fs.readFileSync(path.join(ROOT, "src/css/partials/04_controls_and_mobile_ergonomics.css"), "utf8");
  const inputTs = fs.readFileSync(path.join(ROOT, "src/modules/inputControls.ts"), "utf8");
  const loadoutTs = ["src/modules/loadoutSkills.ts", "src/modules/skills/s1Handlers.ts", "src/modules/skills/s2Handlers.ts"].map((p) => fs.readFileSync(path.join(ROOT, p), "utf8")).join("\n");
  const rivalAiTs = fs.readFileSync(path.join(ROOT, "src/modules/rivalAi.ts"), "utf8");
  const simTickTs = fs.readFileSync(path.join(ROOT, "src/modules/simTick.ts"), "utf8");

  assert.equal(mainTs.includes('navigator.serviceWorker.register("./sw.js"'), false);
  assert.equal(swJs.includes('cache: "reload"'), false);
  assert.equal(swJs.includes('req.mode === "navigate"'), true);
  assert.equal(/\.joy-knob[^}]*left:\s*29px\s*!important/.test(css04), false);
  assert.equal(/\.joy-base[^}]*left:\s*8px\s*!important/.test(css04), false);
  assert.equal(inputTs.includes('".eq-slot"'), true);
  assert.equal(inputTs.includes('".hud-inv-slot"'), false);
  assert.equal(loadoutTs.includes("seed: Math.floor(S.time * 100) + h.hopIndex * 37"), true);
  assert.equal(rivalAiTs.includes("_voidModeSanctuaryBuffed = false"), true);
  assert.equal(simTickTs.includes('ba.slot === "status_hex" ? "statusHex" : ba.slot'), true);
});
