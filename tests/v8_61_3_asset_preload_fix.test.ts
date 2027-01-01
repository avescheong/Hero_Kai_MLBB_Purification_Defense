import test from "node:test";
import assert from "node:assert/strict";
import { ASSETS } from "../src/data/assets";
import { CANONICAL_MAP_IDS, EXTRA_MAP_REQUIRED_KEYS, MODULAR_TILEMAPS } from "../src/maps";
import { areTileAssetsReady, BASE_REQUIRED_TILE_KEYS } from "../src/modules/tilemap/tilemapPrimitives";
import {
  getTier2MatchKeys,
  preloadTier1Critical,
  preloadTier2Match,
} from "../src/modules/assetPipeline";

/**
 * Browser-faithful HTMLImageElement mock:
 * Per the HTML Living Standard, a brand-new `new Image()` BEFORE `src` is set
 * has `complete === true` and `naturalWidth === 0`.
 * Setting `img.src = url` transitions `complete` to `false` until async load completes.
 */
class BrowserSpecImage {
  private _src = "";
  public complete = true;
  public naturalWidth = 0;
  public naturalHeight = 0;
  public decoding = "auto";
  private _listeners: Record<string, Array<() => void>> = {};

  getAttribute(name: string): string | null {
    if (name === "src") return this._src || null;
    return null;
  }

  get src(): string {
    return this._src;
  }

  set src(val: string) {
    this._src = val;
    if (!val) {
      this.complete = true;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      return;
    }
    this.complete = false;
    queueMicrotask(() => {
      this.complete = true;
      this.naturalWidth = 512;
      this.naturalHeight = 512;
      const list = (this._listeners["load"] || []).slice();
      this._listeners["load"] = [];
      for (const fn of list) fn();
    });
  }

  addEventListener(type: string, fn: () => void) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(fn);
  }

  removeEventListener(type: string, fn: () => void) {
    if (!this._listeners[type]) return;
    this._listeners[type] = this._listeners[type].filter((f) => f !== fn);
  }

  decode(): Promise<void> {
    return Promise.resolve();
  }
}

test("v8.61.3: loadAndDecodeImage assigns img.src even when brand-new Image() starts with complete=true & naturalWidth=0", async () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const origImage = g.Image;
  const origWindow = g.window;

  g.Image = BrowserSpecImage;
  g.window = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  try {
    const IMGS: Record<string, HTMLImageElement> = {};
    const subset: Record<string, string> = {
      portraitKai: ASSETS.portraitKai,
      tileGrassMeadow: ASSETS.tileGrassMeadow,
      kai: ASSETS.kai,
      lotusSage: ASSETS.lotusSage,
      bugKing: ASSETS.bugKing,
    };

    await preloadTier1Critical(IMGS, subset);
    assert.equal(IMGS.portraitKai?.getAttribute("src"), ASSETS.portraitKai);
    assert.equal(IMGS.portraitKai?.naturalWidth, 512);

    await preloadTier2Match(
      { mapId: "royal_causeway_modular", heroKey: "kai", partnerKeys: ["sage"], rivalKeys: ["bug_king"] },
      IMGS,
      subset,
      undefined,
      1000
    );

    for (const key of ["tileGrassMeadow", "kai", "lotusSage", "bugKing"]) {
      assert.equal(IMGS[key]?.getAttribute("src"), subset[key], `${key} must have src assigned`);
      assert.equal(IMGS[key]?.naturalWidth, 512, `${key} must load with naturalWidth > 0`);
    }
  } finally {
    g.Image = origImage;
    g.window = origWindow;
  }
});

test("v8.61.3: all 4 modular maps have 0 dead keys in areTileAssetsReady and become ready after preloadTier2Match", async () => {
  const g = globalThis as unknown as Record<string, unknown>;
  const origImage = g.Image;
  const origWindow = g.window;

  g.Image = BrowserSpecImage;
  g.window = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  try {
    for (const mapId of CANONICAL_MAP_IDS) {
      const def = MODULAR_TILEMAPS[mapId];
      const t2Set = new Set(
        getTier2MatchKeys({ mapId, heroKey: "kai", partnerKeys: ["sage"], rivalKeys: ["bug_king"] }, ASSETS)
      );
      const required = [
        ...BASE_REQUIRED_TILE_KEYS,
        ...(EXTRA_MAP_REQUIRED_KEYS[mapId] || []),
        ...(def?.roadTileKey ? [def.roadTileKey] : []),
        ...(def?.eastRoadTileKey ? [def.eastRoadTileKey] : []),
        ...(def?.showcaseBackdropKey ? [def.showcaseBackdropKey] : []),
      ];
      for (const k of required) {
        assert.ok(ASSETS[k], `${mapId}: required tile key "${k}" must exist in src/data/assets.ts`);
        assert.ok(t2Set.has(k), `${mapId}: required tile key "${k}" must be included in Tier 2 preload`);
      }

      const IMGS: Record<string, HTMLImageElement> = {};
      await preloadTier2Match(
        { mapId, heroKey: "kai", partnerKeys: ["sage"], rivalKeys: ["bug_king"] },
        IMGS,
        ASSETS,
        undefined,
        2000
      );
      assert.equal(areTileAssetsReady(mapId, IMGS), true, `${mapId}: areTileAssetsReady must be true after Tier 2 preload`);
    }
  } finally {
    g.Image = origImage;
    g.window = origWindow;
  }
});
