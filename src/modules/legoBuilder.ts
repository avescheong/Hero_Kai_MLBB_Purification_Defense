/**
 * Hero Kai: Sanctuary of the Kind Heart — 9-Slice Modular Lego Map Builder (v7.5.0-step1)
 *
 * Lets any arena assemble infinitely scalable bridges (longer OR wider without stretching),
 * ~86-degree vertical & horizontal courtyard walls, walk-through gates, riverbanks, and
 * centerpieces from crisp Lego-like WebP modules with automatic unified colliders.
 *
 * Architecture:
 * - Flat / ground-hugging Lego pieces (bridge decks, medallions, stairs, riverbanks)
 *   export as `LegoGroundStamp[]` for single-bake rendering inside `tilemapEngine.ts` (1 GPU draw call).
 * - Elevated / 3D Lego pieces (bridge rails + 3D arches, ~86-deg walls, corners, gates, jungle ridges,
 *   sunken island ring) export as `PlacedProp[]` for Y-sorted foreground depth and unified collision.
 */

import type { PlacedProp, PropKind } from "./mapProps";

let _legoSeq = 0;
const nextLegoId = (prefix: string) => `${prefix}_${++_legoSeq}`;

export interface LegoGroundStamp {
  imgKey: string;
  x: number;
  y: number;
  w: number;
  h: number;
  flipX?: boolean;
  flipY?: boolean;
  rotation?: number;
  alpha?: number;
}

export interface LegoBridgeSpec {
  /** Left-most world X where the bridge starts */
  x: number;
  /** Center world Y of the bridge */
  y: number;
  /** Number of repeatable deck columns horizontally (controls length) */
  lengthCols: number;
  /** Number of repeatable deck rows vertically (controls width, default 2) */
  widthRows?: number;
  /** Width of each deck tile in world px (default 112) */
  tileW?: number;
  /** Height of each deck tile in world px (default 96) */
  tileH?: number;
  /** Whether to place mirrored stone entry end-caps at left & right ends */
  includeEndCaps?: boolean;
}

export interface LegoBridgeAssembly {
  groundStamps: LegoGroundStamp[];
  props: PlacedProp[];
  /** Walkable bridge deck rectangle for terrain.ts */
  deckRect: { x1: number; y1: number; x2: number; y2: number };
}

export type LegoFactionTheme = "jade" | "void";

export interface LegoWallRunSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  theme: LegoFactionTheme;
  /** Spacing between repeated segments (defaults: 176px horizontal, 152px vertical) */
  stepPx?: number;
  scale?: number;
  startCorner?: boolean;
  endCorner?: boolean;
  flipCornerStart?: boolean;
  flipCornerEnd?: boolean;
}

/**
 * Builds a 9-slice modular Lego bridge of arbitrary length (lengthCols) and width (widthRows).
 * - Bridge deck tiles bake into the ground canvas (zero seams, zero stretching).
 * - North balustrade rail & South 3D arched balustrade rail place as Y-sorted props with vaultable colliders.
 */
export function buildLegoBridge(spec: LegoBridgeSpec): LegoBridgeAssembly {
  const cols = Math.max(1, Math.round(spec.lengthCols));
  const rows = Math.max(1, Math.round(spec.widthRows ?? 2));
  const tileW = spec.tileW ?? 112;
  const tileH = spec.tileH ?? 96;
  const totalW = cols * tileW;
  const totalH = rows * tileH;
  const topY = spec.y - totalH * 0.5;
  const botY = spec.y + totalH * 0.5;

  const groundStamps: LegoGroundStamp[] = [];
  const props: PlacedProp[] = [];

  // 1. Repeatable stone bridge deck tiles (lengthCols x widthRows)
  for (let r = 0; r < rows; r++) {
    const cy = topY + (r + 0.5) * tileH;
    for (let c = 0; c < cols; c++) {
      const cx = spec.x + (c + 0.5) * tileW;
      groundStamps.push({
        imgKey: "legoBridgeDeckMid",
        x: cx,
        y: cy,
        w: tileW + 2,
        h: tileH + 2,
      });
    }
  }

  // 2. Optional left & right entry end-caps (baked onto deck transition)
  if (spec.includeEndCaps !== false) {
    const capH = totalH + 32;
    const capW = Math.round(capH * 0.62);
    groundStamps.push({
      imgKey: "legoBridgeEndCap",
      x: spec.x - capW * 0.32,
      y: spec.y,
      w: capW,
      h: capH,
      flipX: false,
    });
    groundStamps.push({
      imgKey: "legoBridgeEndCap",
      x: spec.x + totalW + capW * 0.32,
      y: spec.y,
      w: capW,
      h: capH,
      flipX: true,
    });
  }

  // 3. North balustrade rail segments (top edge) + South 3D arched rail segments (bottom edge)
  const railSpan = 168;
  const railCount = Math.max(1, Math.round(totalW / railSpan));
  const actualRailStep = totalW / railCount;
  const railScale = Number((actualRailStep / 184).toFixed(3));

  for (let i = 0; i < railCount; i++) {
    const rx = spec.x + (i + 0.5) * actualRailStep;
    props.push({
      id: nextLegoId("lego_br_t"),
      kind: "lego_bridge_rail_top",
      x: Math.round(rx),
      y: Math.round(topY + 4),
      scale: Math.max(0.75, Math.min(1.25, railScale)),
    });
    props.push({
      id: nextLegoId("lego_br_b"),
      kind: "lego_bridge_rail_bot_arch",
      x: Math.round(rx),
      y: Math.round(botY + 12),
      scale: Math.max(0.75, Math.min(1.25, railScale)),
    });
  }

  return {
    groundStamps,
    props,
    deckRect: {
      x1: Math.round(spec.x - 36),
      y1: Math.round(topY - 8),
      x2: Math.round(spec.x + totalW + 36),
      y2: Math.round(botY + 8),
    },
  };
}

/**
 * Builds a straight horizontal or steep ~86-degree vertical courtyard wall run
 * from (x1, y1) to (x2, y2), automatically choosing H vs V86 pieces and optional corners.
 */
export function buildLegoWallRun(spec: LegoWallRunSpec): PlacedProp[] {
  const dx = spec.x2 - spec.x1;
  const dy = spec.y2 - spec.y1;
  const dist = Math.hypot(dx, dy);
  const isVertical = Math.abs(dy) > Math.abs(dx);
  const scale = spec.scale ?? 1.0;

  const hKind: PropKind = spec.theme === "jade" ? "lego_wall_jade_h" : "lego_wall_void_h";
  const vKind: PropKind = spec.theme === "jade" ? "lego_wall_jade_v86" : "lego_wall_void_v86";
  const cKind: PropKind = spec.theme === "jade" ? "lego_wall_jade_corner" : "lego_wall_void_corner";

  const step = (spec.stepPx ?? (isVertical ? 148 : 172)) * scale;
  const segCount = Math.max(1, Math.round(dist / step));
  const props: PlacedProp[] = [];

  if (spec.startCorner) {
    props.push({
      id: nextLegoId("lego_wc"),
      kind: cKind,
      x: Math.round(spec.x1),
      y: Math.round(spec.y1),
      scale,
      flipX: !!spec.flipCornerStart,
    });
  }

  for (let i = 0; i < segCount; i++) {
    const t = (i + 0.5) / segCount;
    props.push({
      id: nextLegoId("lego_w"),
      kind: isVertical ? vKind : hKind,
      x: Math.round(spec.x1 + dx * t),
      y: Math.round(spec.y1 + dy * t),
      scale,
    });
  }

  if (spec.endCorner) {
    props.push({
      id: nextLegoId("lego_wc"),
      kind: cKind,
      x: Math.round(spec.x2),
      y: Math.round(spec.y2),
      scale,
      flipX: !!spec.flipCornerEnd,
    });
  }

  return props;
}

/**
 * Places a steep ~86-degree North-South walk-through gate spanning across an East-West lane.
 * Note: The gate itself is non-blocking at the center passage so heroes walk cleanly through it.
 */
export function buildLegoGate86(x: number, y: number, theme: LegoFactionTheme, scale = 1.0): PlacedProp {
  return {
    id: nextLegoId("lego_gate"),
    kind: theme === "jade" ? "lego_gate_jade_86" : "lego_gate_void_86",
    x: Math.round(x),
    y: Math.round(y),
    scale,
  };
}
