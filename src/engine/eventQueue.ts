import type { CombatEvent } from "../types/game";

export const MAX_EVENTS_PER_TICK = 200;
export const MAX_CHAIN_DEPTH = 2;

export class DeferredCombatQueue {
  private queue: CombatEvent[] = [];
  private eventsThisTick = 0;
  private damageDepth = 0;
  private droppedTotal = 0;

  beginTick(): void {
    this.eventsThisTick = 0;
    this.damageDepth = 0;
  }

  canEnterDamage(): boolean {
    if (this.damageDepth >= MAX_CHAIN_DEPTH || this.eventsThisTick >= MAX_EVENTS_PER_TICK) {
      this.droppedTotal++;
      return false;
    }
    return true;
  }

  enterDamage(): void {
    this.damageDepth++;
    this.eventsThisTick++;
  }

  leaveDamage(): void {
    if (this.damageDepth > 0) this.damageDepth--;
  }

  enqueue(ev: CombatEvent): boolean {
    if (ev.chainDepth > MAX_CHAIN_DEPTH || this.eventsThisTick + this.queue.length >= MAX_EVENTS_PER_TICK) {
      this.droppedTotal++;
      return false;
    }
    this.queue.push(ev);
    return true;
  }

  drain(handler: (ev: CombatEvent) => void): number {
    let processed = 0;
    let head = 0;
    try {
      while (head < this.queue.length && processed < MAX_EVENTS_PER_TICK && this.eventsThisTick < MAX_EVENTS_PER_TICK) {
        const ev = this.queue[head++];
        this.eventsThisTick++;
        processed++;
        handler(ev);
      }
    } finally {
      if (head < this.queue.length) {
        this.droppedTotal += this.queue.length - head;
      }
      this.queue.length = 0;
    }
    return processed;
  }

  getDroppedEvents(): number {
    return this.droppedTotal;
  }
}
