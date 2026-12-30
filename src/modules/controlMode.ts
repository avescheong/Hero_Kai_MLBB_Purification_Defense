import type { LangCode } from "./engineTypes";

export type ControlMode = "hybrid" | "wc3_mouse" | "touch";

export const VALID_CONTROL_MODES: readonly ControlMode[] = [
  "hybrid",
  "wc3_mouse",
  "touch",
] as const;

export const CONTROL_MODE_STORAGE_KEY = "kai_mlbb_control_mode_v1";

export function normalizeControlMode(raw: string | null | undefined): ControlMode {
  const val = String(raw || "").trim().toLowerCase();
  if (val === "wc3_mouse" || val === "wc3" || val === "mouse") return "wc3_mouse";
  if (val === "touch" || val === "mobile") return "touch";
  return "hybrid";
}

export function cycleControlMode(current: ControlMode): ControlMode {
  const idx = VALID_CONTROL_MODES.indexOf(normalizeControlMode(current));
  return VALID_CONTROL_MODES[(idx + 1) % VALID_CONTROL_MODES.length];
}

export function isWc3MouseEnabled(mode: ControlMode): boolean {
  return normalizeControlMode(mode) !== "touch";
}

export function isTouchJoystickEnabled(mode: ControlMode): boolean {
  return normalizeControlMode(mode) !== "wc3_mouse";
}

export function shouldArmSkillOnMouseClick(mode: ControlMode): boolean {
  return normalizeControlMode(mode) !== "touch";
}

export function loadControlMode(): ControlMode {
  try {
    return normalizeControlMode(localStorage.getItem(CONTROL_MODE_STORAGE_KEY));
  } catch {
    return "hybrid";
  }
}

export function saveControlMode(mode: ControlMode): void {
  try {
    localStorage.setItem(CONTROL_MODE_STORAGE_KEY, normalizeControlMode(mode));
  } catch {
    // Ignore storage errors (private browsing / restricted WebView)
  }
}

export function getControlModeShortLabel(mode: ControlMode, lang: LangCode): string {
  const m = normalizeControlMode(mode);
  if (lang === "zh") {
    if (m === "wc3_mouse") return "WC3 滑鼠";
    if (m === "touch") return "觸控";
    return "混合";
  }
  if (m === "wc3_mouse") return "WC3 MOUSE";
  if (m === "touch") return "TOUCH";
  return "HYBRID";
}

export function getControlModeBadgeLabel(mode: ControlMode, lang: LangCode): string {
  const m = normalizeControlMode(mode);
  const icon = m === "wc3_mouse" ? "🖱" : m === "touch" ? "👆" : "⇄";
  return `${icon} ${getControlModeShortLabel(m, lang)}`;
}
