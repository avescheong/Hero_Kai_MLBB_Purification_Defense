/**
 * Pooled Spatial-Bucketed Minion Separation (v8.61.0)
 * Zero per-tick Map or bucket array allocations; prevents clumping on 36-54 minion waves.
 */
import type { MinionUnit } from "../engineTypes";

export function separateMinionWave(
  list: MinionUnit[],
  buckets: Map<number, MinionUnit[]>,
  skipColossus: boolean,
  TERRAIN: Record<string, any> | null,
  worldW: number,
  worldH: number
): void {
  for (const b of buckets.values()) b.length = 0;
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m || (skipColossus && m.isColossus)) continue;
    const bx0 = Math.floor(m.x / 64);
    const by0 = Math.floor(m.y / 64);
    const bKey = ((bx0 + 512) << 16) | ((by0 + 512) & 0xffff);
    let b = buckets.get(bKey);
    if (!b) {
      b = [];
      buckets.set(bKey, b);
    }
    b.push(m);
  }
  for (let i = 0; i < list.length; i++) {
    const m1 = list[i];
    if (!m1 || (skipColossus && m1.isColossus)) continue;
    const bx = Math.floor(m1.x / 64);
    const by = Math.floor(m1.y / 64);
    for (let ox = 0; ox <= 1; ox++) {
      for (let oy = ox === 0 ? 0 : -1; oy <= 1; oy++) {
        const bucket = buckets.get(((bx + ox + 512) << 16) | ((by + oy + 512) & 0xffff));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const m2 = bucket[j];
          if (m2 === m1) continue;
          if (ox === 0 && oy === 0 && (m2.x < m1.x || (m2.x === m1.x && m2.y < m1.y))) continue;
          const sdx = m2.x - m1.x;
          const sdy = m2.y - m1.y;
          const sdSq = sdx * sdx + sdy * sdy;
          if (sdSq <= 0.0001) {
            const angle = ((i * 2.399963) + j * 0.7) % (Math.PI * 2);
            const nudge = 3.5;
            m1.x -= Math.cos(angle) * nudge;
            m1.y -= Math.sin(angle) * nudge;
            m2.x += Math.cos(angle) * nudge;
            m2.y += Math.sin(angle) * nudge;
          } else {
            const minDist = Math.max(28, (m1.r || 15) + (m2.r || 15) - 4);
            if (sdSq >= minDist * minDist) continue;
            const sd = Math.sqrt(sdSq);
            const push = (minDist - sd) * 0.25;
            const nx = sdx / sd;
            const ny = sdy / sd;
            m1.x -= nx * push;
            m1.y -= ny * push;
            m2.x += nx * push;
            m2.y += ny * push;
          }
        }
      }
    }
  }
  if (TERRAIN && typeof TERRAIN.resolveObstacles === "function") {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m && (!skipColossus || !m.isColossus)) {
        TERRAIN.resolveObstacles(m, false, worldW, worldH);
      }
    }
  } else if (Number.isFinite(worldW) && Number.isFinite(worldH) && worldW > 0 && worldH > 0) {
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m && (!skipColossus || !m.isColossus)) {
        m.x = Math.max(24, Math.min(worldW - 24, m.x));
        m.y = Math.max(24, Math.min(worldH - 24, m.y));
      }
    }
  }
}
