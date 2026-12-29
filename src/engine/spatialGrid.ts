export const CELL_SIZE = 128;

interface GridEntry {
  id: number;
  x: number;
  y: number;
  ref: unknown;
}

export class SpatialHashGrid {
  private cells = new Map<number, GridEntry[]>();
  private invCell = 1 / CELL_SIZE;

  private key(cx: number, cy: number): number {
    return ((cx + 32768) << 16) | ((cy + 32768) & 0xffff);
  }

  clear(): void {
    this.cells.clear();
  }

  insert(id: number, x: number, y: number, ref: unknown): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const cx = Math.floor(x * this.invCell);
    const cy = Math.floor(y * this.invCell);
    const k = this.key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push({ id, x, y, ref });
  }

  queryRadiusSq<T>(x: number, y: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius < 0) return out;
    const rSq = radius * radius;
    const span = Math.max(1, Math.ceil(radius * this.invCell));
    const cx0 = Math.floor(x * this.invCell);
    const cy0 = Math.floor(y * this.invCell);

    for (let dxCell = -span; dxCell <= span; dxCell++) {
      for (let dyCell = -span; dyCell <= span; dyCell++) {
        const bucket = this.cells.get(this.key(cx0 + dxCell, cy0 + dyCell));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const dx = item.x - x;
          const dy = item.y - y;
          if (dx * dx + dy * dy <= rSq) {
            out.push(item.ref as T);
          }
        }
      }
    }
    return out;
  }

  shouldRunAiTick(entityId: number, tick: number): boolean {
    return (Math.abs(entityId | 0) % 6) === (tick % 6);
  }
}
