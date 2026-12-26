export class HudBridge {
  private textCache = new Map<string, string>();
  private widthCache = new Map<string, string>();
  private classCache = new Map<string, boolean>();
  private elCache = new Map<string, HTMLElement | null>();

  private getEl(id: string): HTMLElement | null {
    if (!this.elCache.has(id)) {
      this.elCache.set(id, typeof document !== "undefined" ? document.getElementById(id) : null);
    }
    return this.elCache.get(id) ?? null;
  }

  setText(id: string, value: string): void {
    if (this.textCache.get(id) === value) return;
    const el = this.getEl(id);
    if (!el) return;
    el.textContent = value;
    this.textCache.set(id, value);
  }

  setWidth(id: string, pct: string): void {
    if (this.widthCache.get(id) === pct) return;
    const el = this.getEl(id);
    if (!el) return;
    el.style.width = pct;
    this.widthCache.set(id, pct);
  }

  setClass(id: string, className: string, active: boolean): void {
    const key = `${id}::${className}`;
    if (this.classCache.get(key) === active) return;
    const el = this.getEl(id);
    if (!el) return;
    el.classList.toggle(className, active);
    this.classCache.set(key, active);
  }

  reset(): void {
    this.textCache.clear();
    this.widthCache.clear();
    this.classCache.clear();
    this.elCache.clear();
  }
}
