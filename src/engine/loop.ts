export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05; // 50ms ceiling prevents tab-switch catch-up freeze
export const MAX_SUBSTEPS = 3;

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return rawDt > MAX_FRAME_DT ? MAX_FRAME_DT : rawDt;
}

export function createSafeLoop(
  onStep: (dt: number) => void,
  onRender: (alpha: number) => void
): { start: () => void; stop: () => void } {
  let rafId = 0;
  let lastTs = 0;
  let accumulator = 0;
  let running = false;

  const frame = (ts: number): void => {
    if (!running) return;
    if (lastTs === 0) lastTs = ts;
    const rawDt = (ts - lastTs) * 0.001;
    lastTs = ts;
    accumulator += clampDt(rawDt);

    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < MAX_SUBSTEPS) {
      onStep(FIXED_DT);
      accumulator -= FIXED_DT;
      substeps++;
    }
    if (substeps >= MAX_SUBSTEPS) {
      accumulator = 0; // Discard excess backlog to prevent spiral of death
    }
    onRender(accumulator / FIXED_DT);
    rafId = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      lastTs = 0;
      accumulator = 0;
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    },
  };
}
