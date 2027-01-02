/**
 * Hero Kai MLBB Purification Defense — v8.38.0
 * Optional Compact Color-Coded AI State HUD Telemetry Badges
 *
 * Maps RivalAiState ("HUNT" | "PUSH" | "OBJECTIVE" | "DEFEND" | "RETREAT")
 * to crisp compact badges for enemy overhead tags and top-right rival frames.
 */
import type { LangCode, RivalAiState } from "./engineTypes";

export const AI_TELEMETRY_STORAGE_KEY = "kai_mlbb_ai_telemetry_v1";

export interface AiTelemetryBadgeSpec {
  state: RivalAiState;
  code: string;
  zh: string;
  cssClass: string;
  bg: string;
  border: string;
  text: string;
}

const BADGE_SPECS: Record<RivalAiState, AiTelemetryBadgeSpec> = {
  HUNT: {
    state: "HUNT",
    code: "HUNT",
    zh: "獵殺",
    cssClass: "ai-hunt",
    bg: "rgba(190, 18, 60, 0.92)",
    border: "#fda4af",
    text: "#fff1f2",
  },
  PUSH: {
    state: "PUSH",
    code: "PUSH",
    zh: "推線",
    cssClass: "ai-push",
    bg: "rgba(180, 83, 9, 0.92)",
    border: "#fcd34d",
    text: "#fffbeb",
  },
  OBJECTIVE: {
    state: "OBJECTIVE",
    code: "OBJ",
    zh: "目標",
    cssClass: "ai-objective",
    bg: "rgba(109, 40, 217, 0.92)",
    border: "#c4b5fd",
    text: "#f5f3ff",
  },
  DEFEND: {
    state: "DEFEND",
    code: "DEF",
    zh: "守塔",
    cssClass: "ai-defend",
    bg: "rgba(14, 116, 144, 0.92)",
    border: "#67e8f9",
    text: "#ecfeff",
  },
  RETREAT: {
    state: "RETREAT",
    code: "RET",
    zh: "撤退",
    cssClass: "ai-retreat",
    bg: "rgba(4, 120, 87, 0.92)",
    border: "#6ee7b7",
    text: "#ecfdf5",
  },
};

export function getAiTelemetryBadge(state: string | undefined | null): AiTelemetryBadgeSpec {
  const key = (typeof state === "string" ? state.toUpperCase() : "PUSH") as RivalAiState;
  return BADGE_SPECS[key] || BADGE_SPECS.PUSH;
}

export function formatAiTelemetryLabel(state: string | undefined | null, lang: LangCode = "en"): string {
  const spec = getAiTelemetryBadge(state);
  return lang === "zh" ? spec.zh : spec.code;
}

export function loadAiTelemetryEnabled(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    const raw = localStorage.getItem(AI_TELEMETRY_STORAGE_KEY);
    if (raw === "0" || raw === "false") return false;
    return true;
  } catch (_) {
    return true;
  }
}

export function saveAiTelemetryEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(AI_TELEMETRY_STORAGE_KEY, enabled ? "1" : "0");
  } catch (_) {}
}

/**
 * Draws a crisp, compact rounded AI State Telemetry pill above an enemy hero nameplate.
 * Zero ctx.shadowBlur for 60 FPS stability.
 */
export function drawAiTelemetryCanvasBadge(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  baselineY: number,
  aiState: string | undefined | null,
  lang: LangCode = "en"
): void {
  const spec = getAiTelemetryBadge(aiState);
  const label = lang === "zh" ? spec.zh : spec.code;
  ctx.save();
  ctx.font = "900 9px system-ui, -apple-system, sans-serif";
  const textW = ctx.measureText(label).width;
  const padX = 5;
  const w = Math.max(28, Math.ceil(textW + padX * 2));
  const h = 13;
  const x = Math.round(centerX - w / 2);
  const y = Math.round(baselineY - h);
  const r = 4;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = spec.bg;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = spec.border;
  ctx.stroke();

  ctx.fillStyle = spec.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, centerX, y + h / 2 + 0.5);
  ctx.restore();
}

export interface AiTelemetrySummaryEntry {
  state: RivalAiState;
  seconds: number;
  pct: number;
  spec: AiTelemetryBadgeSpec;
}

export interface AiTelemetrySummary {
  totalSec: number;
  entries: AiTelemetrySummaryEntry[];
}

/**
 * v8.39.0: Aggregates cumulative AI FSM state durations into sorted whole-number
 * percentages (summing cleanly to 100%) for the post-match MVP Scorecard.
 */
export function summarizeAiStateTelemetry(
  counts: Partial<Record<RivalAiState, number>> | null | undefined
): AiTelemetrySummary {
  const states: RivalAiState[] = ["HUNT", "PUSH", "OBJECTIVE", "DEFEND", "RETREAT"];
  const raw: { state: RivalAiState; seconds: number }[] = [];
  let totalSec = 0;
  for (const st of states) {
    const v = counts && typeof counts[st] === "number" && Number.isFinite(counts[st]!) && counts[st]! > 0 ? counts[st]! : 0;
    if (v > 0) {
      raw.push({ state: st, seconds: v });
      totalSec += v;
    }
  }
  if (totalSec <= 0 || raw.length === 0) return { totalSec: 0, entries: [] };
  raw.sort((a, b) => b.seconds - a.seconds);

  // Largest-remainder rounding so non-zero entries sum cleanly to 100%
  const exact = raw.map((r) => ({ ...r, exactPct: (r.seconds / totalSec) * 100 }));
  const floored = exact.map((e) => ({ ...e, pct: Math.floor(e.exactPct), rem: e.exactPct - Math.floor(e.exactPct) }));
  let remSum = 100 - floored.reduce((acc, e) => acc + e.pct, 0);
  const byRem = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remSum && i < byRem.length; i++) {
    byRem[i].pct += 1;
  }

  return {
    totalSec,
    entries: floored.map((e) => ({
      state: e.state,
      seconds: e.seconds,
      pct: e.pct,
      spec: getAiTelemetryBadge(e.state),
    })),
  };
}

export interface MatchTelemetryReport {
  schema: "kai-mlbb-telemetry/v1";
  exportedAt: string;
  version: string;
  mapId: string;
  modeKey: string;
  playerFaction: "hero" | "void";
  heroKey: string;
  partnerKey: string;
  opposingHeroes: string[];
  victory: boolean;
  durationSeconds: number;
  mvpGrade: "S+" | "S" | "A" | "B";
  kda: { kills: number; deaths: number; purified: number };
  lastHits: number;
  lastHitPct: number;
  towerDamageDealt: number;
  neutralsCleared: number;
  secretsClaimed: number;
  partnerAssists: number;
  bossPurifications: Record<string, number>;
  aiProfile: string;
  aiTacticsMix: {
    totalSeconds: number;
    shares: Array<{ state: RivalAiState; code: string; pct: number; seconds: number }>;
  };
}

/**
 * v8.40.0: Builds a deterministic, JSON-serializable post-match telemetry report
 * for the MVP Scorecard export button and external replay/analytics review.
 */
export function buildMatchTelemetryReport(
  state: Record<string, any> | null | undefined,
  opts: { victory: boolean; mapId: string; modeKey?: string; version?: string }
): MatchTelemetryReport {
  const st = state || {};
  const victory = Boolean(opts.victory);
  const kills = Number(st.kaiKills) || 0;
  const deaths = Number(st.rivalKills) || 0;
  const purified = Number(st.purifiedTotal) || 0;
  const lastHits = Number(st.lastHits) || 0;
  const lhDenom = (Number(st.minionsCleared) || 0) > 0 ? Number(st.minionsCleared) : purified;
  const lastHitPct = lhDenom > 0 ? Math.min(100, Math.round((lastHits / lhDenom) * 100)) : 0;
  const neutralsCleared = Number(st.neutralsCleared) || 0;
  const secretsClaimed = Number(st.secretsClaimed) || 0;
  const towerDamageDealt = Math.round(Number(st.towerDamageDealt) || 0);
  const objScore = neutralsCleared * 12 + secretsClaimed * 22;
  const score = (victory ? 45 : 15) + kills * 14 - deaths * 8 + Math.round(lastHitPct * 0.35) + Math.min(35, Math.round(towerDamageDealt / 350)) + objScore;
  const mvpGrade: "S+" | "S" | "A" | "B" = score >= 115 ? "S+" : (score >= 85 ? "S" : (score >= 55 ? "A" : "B"));

  const aiSummary = summarizeAiStateTelemetry(st.aiStateTime);
  const bpClean: Record<string, number> = {};
  if (st.bossPurifications && typeof st.bossPurifications === "object") {
    for (const [k, v] of Object.entries(st.bossPurifications)) {
      const n = Number(v) || 0;
      if (n > 0) bpClean[k] = n;
    }
  }

  const playerFaction: "hero" | "void" = st.playerFaction === "void" ? "void" : "hero";
  const heroKey = String(st.kai?.heroKey || (playerFaction === "void" ? "bug_king" : "kai"));
  const partnerKey = String(st.allyPartner?.archetypeKey || st.allyPartner?.variantKey || "none");
  const opposingHeroes = Array.isArray(st.enemyHeroes)
    ? st.enemyHeroes.filter(Boolean).map((rv: any) => String(rv.variantKey || rv.imgKey || "rival"))
    : (st.rival ? [String(st.rival.variantKey || st.rival.imgKey || "rival")] : []);

  return {
    schema: "kai-mlbb-telemetry/v1",
    exportedAt: new Date().toISOString(),
    version: opts.version || "8.63.0",
    mapId: opts.mapId || "royal_causeway_modular",
    modeKey: opts.modeKey || String(st.modeKey || "1v1_duel"),
    playerFaction,
    heroKey,
    partnerKey,
    opposingHeroes,
    victory,
    durationSeconds: Math.round((Number(st.time) || 0) * 10) / 10,
    mvpGrade,
    kda: { kills, deaths, purified },
    lastHits,
    lastHitPct,
    towerDamageDealt,
    neutralsCleared,
    secretsClaimed,
    partnerAssists: Number(st.partnerAssists) || 0,
    bossPurifications: bpClean,
    aiProfile: String(st.aiProfile || "balanced"),
    aiTacticsMix: {
      totalSeconds: Math.round(aiSummary.totalSec * 10) / 10,
      shares: aiSummary.entries.map((s) => ({
        state: s.state,
        code: s.spec.code,
        pct: s.pct,
        seconds: Math.round(s.seconds * 10) / 10,
      })),
    },
  };
}

export function downloadMatchTelemetryJson(report: MatchTelemetryReport): string {
  const safeMap = (report.mapId || "arena").replace(/[^a-z0-9_-]/gi, "_");
  const safeGrade = report.mvpGrade.replace("+", "plus");
  const filename = `kai_match_telemetry_${safeMap}_${safeGrade}.json`;
  if (typeof document === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") {
    return filename;
  }
  try {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (_) {}
  return filename;
}
