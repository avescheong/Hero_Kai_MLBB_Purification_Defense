/**
 * v8.55.0 — Painted Status Effect Cards HUD Tray & High-Contrast Overhead Pills
 * Uses public/assets/webp/STATUS_EFFECT_CARDS_ATLAS.webp (4 cols x 3 rows, 256x256 per card).
 */

export interface StatusCardSpec {
  key: string;
  col: number;
  row: number;
  kind: "buff" | "debuff";
  labelEn: string;
  labelZh: string;
  descEn: string;
  descZh: string;
  borderColor: string;
  glowColor: string;
  pillBg: string;
}

export interface ActiveStatusCard {
  spec: StatusCardSpec;
  remaining: number;
  maxDuration: number;
  stacks: number;
}

export const STATUS_CARD_CATALOG: Record<string, StatusCardSpec> = {
  poison: {
    key: "poison",
    col: 0,
    row: 0,
    kind: "debuff",
    labelEn: "POISON",
    labelZh: "劇毒",
    descEn: "Corrosive toxin dealing continuous damage over time.",
    descZh: "腐蝕劇毒，持續造成傷害。",
    borderColor: "#4ade80",
    glowColor: "rgba(74, 222, 128, 0.45)",
    pillBg: "rgba(10, 46, 24, 0.90)",
  },
  bleed: {
    key: "bleed",
    col: 1,
    row: 0,
    kind: "debuff",
    labelEn: "BLEED",
    labelZh: "流血",
    descEn: "Deals damage over time; moving triggers bonus bleed damage.",
    descZh: "持續流血，移動時承受額外流血傷害。",
    borderColor: "#f87171",
    glowColor: "rgba(248, 113, 113, 0.50)",
    pillBg: "rgba(69, 10, 10, 0.92)",
  },
  burn: {
    key: "burn",
    col: 2,
    row: 0,
    kind: "debuff",
    labelEn: "BURN",
    labelZh: "灼燒",
    descEn: "Scorches target over time; triggers Steam Blind in water.",
    descZh: "火焰灼燒，遇水觸發蒸氣致盲。",
    borderColor: "#fb923c",
    glowColor: "rgba(251, 146, 60, 0.50)",
    pillBg: "rgba(67, 20, 7, 0.92)",
  },
  chill: {
    key: "chill",
    col: 3,
    row: 0,
    kind: "debuff",
    labelEn: "CHILL",
    labelZh: "寒霜",
    descEn: "Slows movement; 3 stacks crystallize into Freeze.",
    descZh: "降低移動速度，疊滿 3 層觸發冰凍。",
    borderColor: "#7dd3fc",
    glowColor: "rgba(125, 211, 252, 0.48)",
    pillBg: "rgba(12, 42, 68, 0.92)",
  },
  freeze: {
    key: "freeze",
    col: 0,
    row: 1,
    kind: "debuff",
    labelEn: "FROZEN",
    labelZh: "冰凍",
    descEn: "Immobilized in solid ice; next heavy hit shatters for 1.35x damage.",
    descZh: "無法行動與施法，下次重擊造成 1.35 倍碎冰傷害。",
    borderColor: "#38bdf8",
    glowColor: "rgba(56, 189, 248, 0.60)",
    pillBg: "rgba(8, 47, 73, 0.95)",
  },
  stun: {
    key: "stun",
    col: 1,
    row: 1,
    kind: "debuff",
    labelEn: "STUN",
    labelZh: "暈眩",
    descEn: "Incapacitated—cannot move, attack, or cast skills.",
    descZh: "完全暈眩，無法移動、普攻或施放技能。",
    borderColor: "#facc15",
    glowColor: "rgba(250, 204, 21, 0.55)",
    pillBg: "rgba(66, 32, 6, 0.94)",
  },
  silence: {
    key: "silence",
    col: 2,
    row: 1,
    kind: "debuff",
    labelEn: "SILENCE",
    labelZh: "沉默",
    descEn: "Arcane skills sealed—only movement and basic attacks allowed.",
    descZh: "技能封印，無法施放技能。",
    borderColor: "#c084fc",
    glowColor: "rgba(192, 132, 252, 0.52)",
    pillBg: "rgba(46, 16, 101, 0.94)",
  },
  shred: {
    key: "shred",
    col: 3,
    row: 1,
    kind: "debuff",
    labelEn: "SHRED",
    labelZh: "破甲",
    descEn: "Armor fractured—takes increased physical & magic damage.",
    descZh: "護甲碎裂，承受更高傷害。",
    borderColor: "#f59e0b",
    glowColor: "rgba(245, 158, 11, 0.48)",
    pillBg: "rgba(69, 26, 3, 0.92)",
  },
  blind: {
    key: "blind",
    col: 0,
    row: 2,
    kind: "debuff",
    labelEn: "BLIND",
    labelZh: "致盲",
    descEn: "Vision obscured by scalding steam—attacks may miss.",
    descZh: "視野受阻，普攻可能落空。",
    borderColor: "#cbd5e1",
    glowColor: "rgba(203, 213, 225, 0.45)",
    pillBg: "rgba(30, 41, 59, 0.92)",
  },
  chrono: {
    key: "chrono",
    col: 1,
    row: 2,
    kind: "debuff",
    labelEn: "CHRONO",
    labelZh: "時緩",
    descEn: "Time distorted—movement and attack cadence heavily slowed.",
    descZh: "時間扭曲，移動與攻速大幅減緩。",
    borderColor: "#22d3ee",
    glowColor: "rgba(34, 211, 238, 0.50)",
    pillBg: "rgba(8, 51, 68, 0.94)",
  },
  shield: {
    key: "shield",
    col: 2,
    row: 2,
    kind: "buff",
    labelEn: "SHIELD",
    labelZh: "護盾",
    descEn: "Golden sanctuary barrier absorbing incoming damage.",
    descZh: "聖光護盾，吸收即將到來的傷害。",
    borderColor: "#fde047",
    glowColor: "rgba(253, 224, 71, 0.52)",
    pillBg: "rgba(20, 56, 38, 0.92)",
  },
  haste: {
    key: "haste",
    col: 3,
    row: 2,
    kind: "buff",
    labelEn: "HASTE",
    labelZh: "疾風",
    descEn: "Wind-blessed surge granting boosted movement speed.",
    descZh: "疾風加持，大幅提升移動速度。",
    borderColor: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.50)",
    pillBg: "rgba(6, 78, 59, 0.92)",
  },
};

export function collectUnitStatusCards(unit: any): ActiveStatusCard[] {
  if (!unit || unit.hp <= 0) return [];
  const list: ActiveStatusCard[] = [];
  const seen = new Set<string>();

  // 1. Buffs first (Shield, Haste)
  if ((unit.shield || 0) > 1) {
    list.push({
      spec: STATUS_CARD_CATALOG.shield,
      remaining: Math.max(0.1, unit.shieldTimer || 6),
      maxDuration: 8,
      stacks: Math.round(unit.shield),
    });
    seen.add("shield");
  }
  const hasteRem = Math.max(unit.hasteTimer || 0, unit.speedBuffTimer || 0, unit.surgeTimer || 0);
  if (hasteRem > 0.05) {
    list.push({
      spec: STATUS_CARD_CATALOG.haste,
      remaining: hasteRem,
      maxDuration: Math.max(hasteRem, 4),
      stacks: 1,
    });
    seen.add("haste");
  }

  // 2. Direct stunTimer fallback (even if not in unit.statuses)
  if ((unit.stunTimer || 0) > 0.05 && !(unit.statuses && unit.statuses.stun)) {
    list.push({
      spec: STATUS_CARD_CATALOG.stun,
      remaining: unit.stunTimer,
      maxDuration: Math.max(unit.stunTimer, 1.5),
      stacks: 1,
    });
    seen.add("stun");
  }

  // 3. All active statuses from statusSystem.ts
  if (unit.statuses && typeof unit.statuses === "object") {
    for (const [key, entry] of Object.entries(unit.statuses) as Array<[string, any]>) {
      if (!entry || entry.t <= 0.04 || seen.has(key)) continue;
      const spec = STATUS_CARD_CATALOG[key];
      if (!spec) continue;
      list.push({
        spec,
        remaining: entry.t,
        maxDuration: Math.max(entry.maxT || entry.t, 0.5),
        stacks: Math.max(1, Math.round(entry.stacks || 1)),
      });
      seen.add(key);
    }
  }

  return list;
}

let lastTraySignature = "";

export function resetStatusCardTrayCache(): void {
  lastTraySignature = "";
}

function escapeAttr(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Updates the dedicated bottom-center Status Card Tray above the skill bar.
 * Dirty-diffed at 0.1s resolution so zero unnecessary DOM churn happens.
 */
export function renderPlayerStatusCardTray(
  containerEl: HTMLElement | null,
  unit: any,
  lang: string = "en"
): void {
  if (!containerEl) return;
  const cards = collectUnitStatusCards(unit);
  if (cards.length === 0) {
    if (lastTraySignature !== "EMPTY") {
      lastTraySignature = "EMPTY";
      containerEl.innerHTML = "";
      containerEl.classList.remove("has-cards");
    }
    return;
  }

  const sig = cards
    .map((c) => `${c.spec.key}:${Math.ceil(c.remaining * 10)}:${c.stacks}`)
    .join("|") + `:${lang}`;
  if (sig === lastTraySignature) return;
  lastTraySignature = sig;

  const isZh = lang === "zh" || lang === "zh_tw";
  const html = cards
    .map((c) => {
      const { spec, remaining, maxDuration, stacks } = c;
      const pct = Math.max(0, Math.min(100, Math.round((remaining / Math.max(0.1, maxDuration)) * 100)));
      const bgPosX = `${(spec.col / 3) * 100}%`;
      const bgPosY = `${(spec.row / 2) * 100}%`;
      const label = isZh ? spec.labelZh : spec.labelEn;
      const desc = isZh ? spec.descZh : spec.descEn;
      const timeStr = spec.key === "shield" ? `${stacks}` : `${remaining.toFixed(1)}s`;
      const stackBadge =
        spec.key !== "shield" && stacks > 1
          ? `<span class="sc-stack">×${stacks}</span>`
          : "";
      return (
        `<div class="status-card-pill status-card-${spec.kind}" ` +
        `style="--sc-border:${spec.borderColor};--sc-glow:${spec.glowColor};--sc-pct:${pct}%" ` +
        `title="${escapeAttr(`${label}: ${desc}`)}" data-status="${spec.key}">` +
        `<div class="sc-art" style="background-image:url('./assets/webp/STATUS_EFFECT_CARDS_ATLAS.webp');background-position:${bgPosX} ${bgPosY}">` +
        `<div class="sc-sweep" style="height:${100 - pct}%"></div>` +
        `${stackBadge}` +
        `</div>` +
        `<div class="sc-meta">` +
        `<span class="sc-name">${label}</span>` +
        `<span class="sc-time">${timeStr}</span>` +
        `</div>` +
        `</div>`
      );
    })
    .join("");

  containerEl.innerHTML = html;
  containerEl.classList.add("has-cards");
}

/**
 * Draws crisp high-contrast overhead status pills with cropped painted card art
 * + shrinking timer arcs directly above a hero's HP bar on the 2D canvas.
 */
export function drawOverheadStatusPills(
  ctx: CanvasRenderingContext2D,
  unit: any,
  sx: number,
  sy: number,
  statusAtlasImg?: HTMLImageElement | null
): void {
  const cards = collectUnitStatusCards(unit);
  if (cards.length === 0) return;

  const shown = cards.slice(0, 4);
  const pillSize = 22;
  const gap = 5;
  const totalW = shown.length * pillSize + (shown.length - 1) * gap;
  const startX = sx - totalW / 2;
  const y = sy - 14;
  const atlasReady = Boolean(statusAtlasImg && statusAtlasImg.complete && statusAtlasImg.naturalWidth > 0);
  const cellW = atlasReady ? statusAtlasImg!.naturalWidth / 4 : 256;
  const cellH = atlasReady ? statusAtlasImg!.naturalHeight / 3 : 256;

  ctx.save();
  for (let i = 0; i < shown.length; i++) {
    const c = shown[i];
    const cx = startX + i * (pillSize + gap) + pillSize / 2;
    const cy = y;
    const r = pillSize / 2;

    // Dark pill backing + colored glow ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = c.spec.pillBg;
    ctx.fill();

    // Painted card icon clipped to circle
    if (atlasReady) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(
        statusAtlasImg!,
        c.spec.col * cellW + 10,
        c.spec.row * cellH + 10,
        cellW - 20,
        cellH - 20,
        cx - r,
        cy - r,
        pillSize,
        pillSize
      );
      ctx.restore();
    }

    // Remaining duration arc ring
    const frac = Math.max(0.05, Math.min(1, c.remaining / Math.max(0.1, c.maxDuration)));
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = c.spec.borderColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Stack badge or short duration text
    if (c.stacks > 1 && c.spec.key !== "shield") {
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#0b1120";
      ctx.beginPath();
      ctx.arc(cx + r - 2, cy - r + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(c.stacks), cx + r - 2, cy - r + 2);
    }
  }
  ctx.restore();
}
