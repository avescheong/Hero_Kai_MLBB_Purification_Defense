export const ENTITY_CAPS = {
  MAX_PROJECTILES: 250,
  MAX_PARTICLES: 400,
  MAX_POPUPS: 60,
  MAX_SHOCKWAVES: 48,
  SFX_COOLDOWN_MS: 50,
  MAX_AUDIO_VOICES: 14,
} as const;

export class FixedPool<T extends { active: boolean }> {
  private readonly items: T[];
  private count = 0;
  private recycleCursor = 0;

  constructor(private readonly capacity: number, factory: () => T) {
    this.items = new Array<T>(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = factory();
    }
  }

  acquire(recycleOldest = false): T | null {
    if (this.count < this.capacity) {
      const item = this.items[this.count++];
      item.active = true;
      return item;
    }
    if (!recycleOldest) return null;
    const item = this.items[this.recycleCursor];
    this.recycleCursor = (this.recycleCursor + 1) % this.capacity;
    item.active = true;
    return item;
  }

  forEachActive(fn: (item: T) => boolean): void {
    let i = 0;
    while (i < this.count) {
      const item = this.items[i];
      if (!item.active || !fn(item)) {
        item.active = false;
        const last = this.count - 1;
        if (i !== last) {
          const tmp = this.items[last];
          this.items[last] = item;
          this.items[i] = tmp;
        }
        this.count--;
      } else {
        i++;
      }
    }
  }

  clear(): void {
    for (let i = 0; i < this.count; i++) this.items[i].active = false;
    this.count = 0;
    this.recycleCursor = 0;
  }

  get activeCount(): number {
    return this.count;
  }
}
