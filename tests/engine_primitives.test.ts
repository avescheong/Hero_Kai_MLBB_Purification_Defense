import test from "node:test";
import assert from "node:assert/strict";
import { FixedPool, ENTITY_CAPS } from "../src/engine/pool";
import { FIXED_DT, MAX_FRAME_DT, MAX_SUBSTEPS, clampDt, createSafeLoop } from "../src/engine/loop";
import { HudBridge } from "../src/engine/hudBridge";
import { DeferredCombatQueue, MAX_CHAIN_DEPTH, MAX_EVENTS_PER_TICK } from "../src/engine/eventQueue";
import { SpatialHashGrid } from "../src/engine/spatialGrid";
import { createFakeDocument, createFakeElement, withGlobalOverrides } from "./helpers/shims";

test("FixedPool: enforces capacity, recycles oldest when requested, and compacts on deactivate", () => {
  let seq = 0;
  const pool = new FixedPool(3, () => ({ id: ++seq, active: false, life: 1 }));
  assert.equal(pool.activeCount, 0);

  const a = pool.acquire();
  const b = pool.acquire();
  const c = pool.acquire();
  assert.ok(a && b && c);
  assert.equal(pool.activeCount, 3);
  assert.equal(pool.acquire(false), null, "should refuse allocation at capacity when recycleOldest=false");

  const recycled = pool.acquire(true);
  assert.equal(recycled, a, "should recycle oldest item when recycleOldest=true");
  assert.equal(pool.activeCount, 3);

  // Deactivate item b during iteration
  let seen = 0;
  pool.forEachActive((item) => {
    seen++;
    return item.id !== b!.id;
  });
  assert.equal(seen, 3);
  assert.equal(pool.activeCount, 2);
  assert.equal(b!.active, false);

  pool.clear();
  assert.equal(pool.activeCount, 0);
  assert.ok(ENTITY_CAPS.MAX_AUDIO_VOICES === 14);
});

test("loop: clampDt guards NaN/negative/huge values and createSafeLoop caps substeps", async () => {
  assert.equal(clampDt(Number.NaN), 0);
  assert.equal(clampDt(-0.5), 0);
  assert.equal(clampDt(Infinity), 0);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(1.5), MAX_FRAME_DT);

  let rafCb: ((now: number) => void) | null = null;
  let cancelledId = -1;
  await withGlobalOverrides(
    {
      requestAnimationFrame: (cb: (now: number) => void) => { rafCb = cb; return 42; },
      cancelAnimationFrame: (id: number) => { cancelledId = id; },
      performance: { now: () => 0 },
    },
    () => {
      let stepCount = 0;
      let renderCount = 0;
      const loop = createSafeLoop(
        (dt) => {
          assert.equal(dt, FIXED_DT);
          stepCount++;
        },
        () => { renderCount++; }
      );
      loop.start();
      assert.ok(rafCb, "start() should schedule requestAnimationFrame");
      // Simulate a massive 500ms frame spike -> clamped to MAX_FRAME_DT (50ms) -> at most MAX_SUBSTEPS (3)
      rafCb!(100);
      rafCb!(600);
      assert.ok(stepCount >= 1 && stepCount <= MAX_SUBSTEPS, `expected 1..${MAX_SUBSTEPS} substeps, got ${stepCount}`);
      assert.equal(renderCount, 2);

      loop.stop();
      assert.equal(cancelledId, 42);
    }
  );
});

test("HudBridge: dirty-diffs setText, setWidth, setClass and resets cache cleanly", async () => {
  const el = createFakeElement("hud-hp");
  let textWrites = 0;
  let textVal = "";
  Object.defineProperty(el, "textContent", {
    get() { return textVal; },
    set(v: string) { textWrites++; textVal = v; },
    configurable: true,
  });

  await withGlobalOverrides(
    { document: createFakeDocument({ "hud-hp": el }) },
    () => {
      const hud = new HudBridge();
      hud.setText("hud-hp", "100/100");
      hud.setText("hud-hp", "100/100"); // duplicate -> skipped
      assert.equal(textWrites, 1);

      hud.setText("hud-hp", "90/100");
      assert.equal(textWrites, 2);
      assert.equal(el.textContent, "90/100");

      hud.setWidth("hud-hp", "90%");
      assert.equal(el.style.width, "90%");

      hud.setClass("hud-hp", "low-hp", true);
      assert.equal(el.classList.contains("low-hp"), true);
      hud.setClass("hud-hp", "low-hp", false);
      assert.equal(el.classList.contains("low-hp"), false);

      // Missing element does not throw
      hud.setText("non-existent-id", "ok");

      // After reset(), writing same value writes again
      hud.reset();
      hud.setText("hud-hp", "90/100");
      assert.equal(textWrites, 3);
    }
  );
});

test("SpatialHashGrid & DeferredCombatQueue: enforce real CombatEvent schema, chainDepth, and event caps", () => {
  const grid = new SpatialHashGrid();
  grid.insert(1, 100, 100, { id: 1 });
  grid.insert(2, 130, 100, { id: 2 });
  grid.insert(3, 500, 500, { id: 3 });
  assert.equal(grid.queryRadiusSq(100, 100, 50).length, 2);
  assert.equal(grid.shouldRunAiTick(10, 10), true);
  grid.clear();
  assert.equal(grid.queryRadiusSq(100, 100, 50).length, 0);

  const q = new DeferredCombatQueue();
  q.beginTick();
  assert.equal(
    q.enqueue({ kind: "damage", sourceId: 1, targetRef: { id: 2 }, amount: 50, sourceType: "basic", chainDepth: 0 }),
    true
  );
  assert.equal(
    q.enqueue({ kind: "damage", sourceId: 1, targetRef: { id: 2 }, amount: 50, sourceType: "basic", chainDepth: MAX_CHAIN_DEPTH + 1 }),
    false,
    "events exceeding MAX_CHAIN_DEPTH must be rejected"
  );
  let processed = 0;
  q.drain(() => { processed++; });
  assert.equal(processed, 1);

  q.beginTick();
  let accepted = 0;
  for (let i = 0; i < MAX_EVENTS_PER_TICK + 20; i++) {
    if (q.enqueue({ kind: "damage", sourceId: i, targetRef: null, amount: 1, sourceType: "dot", chainDepth: 0 })) {
      accepted++;
    }
  }
  assert.equal(accepted, MAX_EVENTS_PER_TICK);
  assert.ok(q.getDroppedEvents() >= 21);
});
