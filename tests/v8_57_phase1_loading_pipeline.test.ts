import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ASSET_CACHE_VERSION,
  T1_CRITICAL_BOOT_KEYS,
  getTier2MatchKeys,
  getTier3LateMatchKeys,
  getAssetPipelineStats,
} from "../src/modules/assetPipeline";
import { isMapExclusiveAssetKey } from "../src/modules/mapLoader";

const ROOT = path.resolve(process.cwd());
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("v8.57.0 Phase 1: Pure Canvas 2D (zero PixiJS dependency or imports)", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.ok(/^8\.(5[7-9]|[6-9]\d)\.\d+$/.test(pkg.version), `Expected >=8.57.0, got ${pkg.version}`);
  assert.equal(pkg.dependencies?.["pixi.js"], undefined, "pixi.js must be removed from dependencies");
  assert.equal(fs.existsSync(path.join(ROOT, "src/render/rendererPixi.ts")), false);
  assert.equal(fs.existsSync(path.join(ROOT, "src/modules/pixiRenderAdapter.ts")), false);

  const viteCfg = read("vite.config.ts");
  assert.ok(!viteCfg.includes("pixi.js"), "vite.config.ts must not bundle pixi chunk");
  const mainSrc = read("src/main.ts");
  assert.ok(!mainSrc.includes("rendererPixi"), "src/main.ts must not import rendererPixi");
  assert.ok(mainSrc.includes('document.readyState !== "loading"'), "src/main.ts must fix readyState !== loading race");
  assert.ok(mainSrc.includes("Promise.all(["), "src/main.ts must fetch independent legacy modules in parallel");
});

test("v8.57.0 Phase 1: 2 orphaned WebPs removed & Service Worker precaches all 21 T1 assets", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "public/assets/webp/CUSTOM_08_Neutral_Boss_And_Ward_2x2.webp")), false);
  assert.equal(fs.existsSync(path.join(ROOT, "public/assets/webp/CUSTOM_09_Tier2_Siege_Minions_2x2.webp")), false);

  const swSrc = read("public/sw.js");
  assert.ok(swSrc.includes(ASSET_CACHE_VERSION), "sw.js cache name must match ASSET_CACHE_VERSION");
  assert.ok(swSrc.includes("T1_PRECACHE_URLS"), "sw.js must precache T1 critical assets");
  assert.ok(swSrc.includes("assets\\/webp\\/"), "sw.js must cache WebP assets at runtime");
  assert.ok(swSrc.includes('req.headers.has("range")'), "sw.js must bypass Range/audio streaming requests");
});

test("v8.57.0 Phase 1: 3-Stage Asset Pipeline tiering (T1 Boot -> T2 Match/10s -> T3 5-6s Lane Walk)", async () => {
  const prevWin = (globalThis as any).window;
  const mockWin: any = { KaiMLBB: {} };
  (globalThis as any).window = mockWin;
  try {
    await import("../src/legacy/data");
    const ASSETS = mockWin.KaiMLBB.DATA.ASSETS as Record<string, string>;

    assert.equal(T1_CRITICAL_BOOT_KEYS.length, 21, "T1 critical boot pack must have 21 assets");
    for (const k of T1_CRITICAL_BOOT_KEYS) {
      assert.ok(ASSETS[k], `T1 key ${k} must exist in ASSETS`);
      assert.equal(isMapExclusiveAssetKey(k), false, `T1 key ${k} must not be map-exclusive`);
    }

    const sel = {
      mapId: "royal_causeway_modular",
      heroKey: "kai",
      partnerKeys: ["sage"],
      rivalKeys: ["bug_king"],
    };
    const t2 = getTier2MatchKeys(sel, ASSETS);
    const t3 = getTier3LateMatchKeys(sel, ASSETS);

    assert.ok(t2.includes("kai") && t2.includes("kaiAttack16"), "T2 must include selected Hero T1 sheets");
    assert.ok(t2.includes("lotusSage") && t2.includes("lotusSageAttack16"), "T2 must include selected Partner T1 sheets");
    assert.ok(t2.includes("bugKing") && t2.includes("bugKingAttack16"), "T2 must include selected Rival T1 sheets");
    assert.ok(t2.includes("swarm") && t2.includes("skillLabVfxAtlas"), "T2 must include core combat & VFX sheets");
    assert.ok(!t2.includes("obsidianWardenSheet"), "T2 must defer Biome Boss sheets to T3");

    assert.ok(t3.includes("obsidianWardenSheet") && t3.includes("colossusJadeSentinel"), "T3 must stream active map Biome Boss & Colossus");
    assert.ok(t3.includes("kaiT2") && t3.includes("kaiT3"), "T3 must stream Hero T2/T3 evolutions");
    assert.ok(t3.includes("comicDuoSageLin"), "T3 must stream Duo Comic Cut-Ins");
    assert.ok(t3.includes("allyT2Melee") && t3.includes("enemyT3Ranged"), "T3 must stream T2/T3 siege minions");

    const stats = getAssetPipelineStats();
    assert.equal(stats.cacheVersion, ASSET_CACHE_VERSION);
  } finally {
    (globalThis as any).window = prevWin;
  }
});

test("v8.57.0 Phase 1: Live bug fixes (engine.ts L3064/L3217, tilemapEngine.ts leak, index.html preload)", () => {
  const engSrc = read("src/legacy/engine.ts") + "\n" + read("src/modules/duoAndSpells.ts");
  assert.ok(!engSrc.includes("S.gameOver"), "castChainLightningSpell must not check non-existent S.gameOver");
  assert.ok(!engSrc.includes("fromHero: true"), "Sunpetal Duo Combo must use fromKai: true instead of fromHero: true");
  assert.ok(engSrc.includes("hitIds: new Set(), fromKai: true"), "Sunpetal Duo Combo projectile must set fromKai: true");

  const tileSrc = read("src/modules/tilemapEngine.ts") + "\n" + read("src/modules/tilemap/riverBakers.ts");
  assert.ok(tileSrc.includes("wCanvas.width = 0; wCanvas.height = 0;"), "yForkSlantedRiver must release wCanvas");
  assert.ok(tileSrc.includes("mCanvas.width = 0; mCanvas.height = 0;"), "yForkSlantedRiver must release mCanvas");
  assert.ok(tileSrc.includes("probeCanvas.width = 0; probeCanvas.height = 0;"), "yForkSlantedRiver must release downscaled probeCanvas");
  assert.ok(!tileSrc.includes("mCtx.getImageData(0, 0, cw, ch)"), "Must not perform 9.44 MB full-res getImageData readback");
  assert.ok(tileSrc.includes("evictTilemapCache(mapId);\n  bakedCache.set(mapId, entry);"), "bakedCache must auto-evict older maps");

  const html = read("index.html");
  assert.ok(html.includes('id="boot-loader"'), "index.html must include Stage 1 #boot-loader");
  assert.ok(html.includes('id="match-loader"'), "index.html must include Stage 2 #match-loader");
  assert.ok(html.includes('id="bgm-audio-2" src="./assets/audio/bgm_battle.mp3" loop preload="none"'), "bgm_battle.mp3 must use preload=none");
});
