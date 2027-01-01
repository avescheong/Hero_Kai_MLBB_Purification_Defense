import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { evaluateZJumpArc } from "../src/modules/leapPhysics";
import {
  SPY_WARD_LIFESPAN_SEC,
  SPY_WARD_STEALTH_SEC,
  deploySpyWard,
  updateSpyWards,
} from "../src/modules/fogAndWards";
import { createFakeDocument, withGlobalOverrides } from "./helpers/shims";

test("src/main.ts: must never statically import ./modules/* or ./legacy/* (prevents Rollup circular chunk TDZ crash)", () => {
  const mainSrc = fs.readFileSync(path.resolve("src/main.ts"), "utf8");
  const staticRuntimeImports = mainSrc
    .split("\n")
    .filter((line: string) => /^\s*import\s+(?!type\b)/.test(line));
  for (const line of staticRuntimeImports) {
    assert.ok(
      !/["']\.\/(modules|legacy)\//.test(line),
      `Static runtime import of ./modules/* or ./legacy/* in src/main.ts breaks Vite/Rollup chunk init order: ${line}`
    );
  }
});

test("src/modules/mapProps.ts: modular MAP_PROP_LAYOUTS keys must be lazy getters (prevents tilemaps chunk TDZ crash)", () => {
  const mapPropsSrc = fs.readFileSync(path.resolve("src/modules/mapProps.ts"), "utf8");
  for (const key of [
    "sakura_shrine_modular",
    "royal_causeway_modular",
    "sanctuary_valley_modular",
    "luminous_mire_modular",
  ]) {
    assert.ok(
      mapPropsSrc.includes(`get ${key}()`),
      `MAP_PROP_LAYOUTS.${key} must be a lazy getter to avoid Rollup circular chunk TDZ crash`
    );
  }
});

test("CI & Pages workflows: wire Playwright production boot smoke gate before GitHub Pages upload", () => {
  const ci = fs.readFileSync(path.resolve(".github/workflows/ci.yml"), "utf8");
  const pages = fs.readFileSync(path.resolve(".github/workflows/deploy-pages.yml"), "utf8");
  const smokeScript = fs.readFileSync(path.resolve("scripts/smoke_boot_dist.mjs"), "utf8");
  assert.ok(ci.includes("smoke-boot:") && ci.includes("npm run smoke"), "ci.yml must run smoke-boot job");
  const smokeIdx = pages.indexOf("npm run smoke");
  const uploadIdx = pages.indexOf("actions/upload-pages-artifact");
  assert.ok(smokeIdx > 0 && uploadIdx > smokeIdx, "deploy-pages.yml must run npm run smoke before upload-pages-artifact");
  assert.ok(smokeScript.includes("kai_animation_dojo.html") && smokeScript.includes("companion_animation_dojo.html"));
});

test("leapPhysics: guards NaN/Infinity opts while preserving exact locked finite defaults", () => {
  const lockedMid = evaluateZJumpArc(0.36, 120);
  const lockedLand = evaluateZJumpArc(0.80, 120);

  // Explicit default values must match implicit defaults bit-for-bit (protects locked Dojos)
  const explicitMid = evaluateZJumpArc(0.36, 120, { touchdownAt: 0.72, gravityExp: 0.78, squashStrength: 0.18 });
  assert.deepEqual(lockedMid, explicitMid);

  // NaN / Infinity opts must fall back cleanly to defaults without producing NaN
  const nanOpts = evaluateZJumpArc(0.36, 120, {
    touchdownAt: Number.NaN,
    gravityExp: Number.NaN,
    squashStrength: Number.NaN,
  });
  assert.deepEqual(nanOpts, lockedMid);
  assert.ok(Number.isFinite(nanOpts.z) && Number.isFinite(nanOpts.scaleX) && Number.isFinite(nanOpts.scaleY));

  const infOpts = evaluateZJumpArc(0.80, 120, {
    touchdownAt: Infinity,
    gravityExp: -2,
    squashStrength: -1,
  });
  assert.deepEqual(infOpts, lockedLand);
});

test("fogAndWards: guards NaN dt, transitions stealth at 90s, and expires cleanly at 300s", () => {
  const S: any = {
    time: 0,
    wards: [],
    kai: { x: 500, y: 500, hp: 500, maxHp: 500 },
    allies: [],
    enemies: [],
    enemyHeroes: [],
    rival: { x: 2000, y: 2000, respawnTimer: 0 },
  };
  const popups: string[] = [];
  const announcers: string[] = [];
  const deps = {
    lang: "en",
    spawnParticles: () => {},
    addPopup: (_x: number, _y: number, txt: string) => popups.push(txt),
    showAnnouncer: (msg: string) => announcers.push(msg),
    AUDIO: { sfx: () => {} },
  };

  const w = deploySpyWard(S, "ally", 600, 600, { W: 5200, H: 2800 });
  assert.ok(w);
  assert.equal(S.wards.length, 1);

  // NaN / negative dt must not poison ward age
  updateSpyWards(Number.NaN, S, deps);
  updateSpyWards(-5, S, deps);
  assert.equal(S.wards[0].age, 0);

  // Advance past 90s stealth window -> becomes vulnerable
  updateSpyWards(SPY_WARD_STEALTH_SEC + 1, S, deps);
  assert.equal(S.wards.length, 1);
  assert.ok(S.wards[0].age >= SPY_WARD_STEALTH_SEC);
  assert.ok(S.wards[0].age >= S.wards[0].vulnerableAfter, "ward must transition past stealth window");

  // Advance past 300s lifespan -> natural expiration removes ward
  updateSpyWards(SPY_WARD_LIFESPAN_SEC, S, deps);
  assert.equal(S.wards.length, 0, "ward must expire and be removed after 300s");
});

test("terrain.ts & assetPipeline: Map 1-4 terrain effects, Void faction flip, and pipeline stats", async () => {
  const win: any = { KaiMLBB: {} };
  await withGlobalOverrides(
    {
      window: win,
      document: createFakeDocument(),
    },
    async () => {
      await import("../src/legacy/data");
      await import("../src/legacy/terrain");
      const TERRAIN = win.KaiMLBB.TERRAIN;
      assert.ok(TERRAIN, "TERRAIN module must register on window.KaiMLBB");

      const mapIds = [
        "royal_causeway_modular",
        "sanctuary_valley_modular",
        "luminous_mire_modular",
        "sakura_shrine_modular",
      ];
      for (const mapId of mapIds) {
        TERRAIN.setActiveMap(mapId);
        assert.equal(TERRAIN.getActiveMapId(), mapId);
        const eff = TERRAIN.getTerrainEffect(2600, 1400);
        assert.ok(eff && typeof eff.zone === "string", `${mapId} getTerrainEffect must return a valid zone`);
        assert.ok(Number.isFinite(eff.speedMult) && eff.speedMult > 0, `${mapId} speedMult must be finite > 0`);
      }

      // Map 1 standing lock check: royal_causeway_modular profile exists and Void faction toggle runs cleanly
      TERRAIN.setActiveMap("royal_causeway_modular");
      TERRAIN.setActiveFaction("void");
      assert.ok(Object.keys(TERRAIN.TERRAIN_PROFILES).length >= 4, "All 4 map terrain profiles must remain registered");
      TERRAIN.setActiveFaction("sanctuary");

      // Pure Canvas 2D 3-stage asset pipeline stats
      const { getAssetPipelineStats } = await import("../src/modules/assetPipeline");
      const stats = getAssetPipelineStats();
      assert.equal(stats.tier1.total, 21, "T1 critical boot pack must track 21 assets");
    }
  );
});
