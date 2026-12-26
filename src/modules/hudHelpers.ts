export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function iconBgPos(col: number, row: number): string {
  return `${(col / 3) * 100}% ${(row / 3) * 100}%`;
}

export function isForcedLandscapeMode(orientationMode: string): boolean {
  return orientationMode === "landscape" && window.innerHeight > window.innerWidth;
}

export function clientToLocalCoords(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  forcedLandscape: boolean
): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  if (forcedLandscape) {
    return {
      x: clientY - rect.top,
      y: rect.right - clientX,
    };
  }
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

export function getDialogEl(id: string): HTMLDialogElement | null {
  return document.getElementById(id) as HTMLDialogElement | null;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
