import { getActiveMapProps, PROP_CATALOG, resolvePropAndTowerColliders, steerAroundProps } from "../modules/mapProps";
type Point2D = [number, number];
interface Rect2D { x1: number; y1: number; x2: number; y2: number; }

const RC_RIVER_NODES: Array<[number, number, number]> = [
  [1460, -80, 166],
  [1540, 140, 172],
  [1830, 380, 194],
  [1620, 720, 162],
  [1920, 1080, 152],
  [2170, 1420, 190],
  [1820, 1740, 172],
  [1980, 2040, 184],
  [2040, 2240, 194],
];

function buildSplineRiverPoly(
  nodes: Array<[number, number, number]>,
  yMin: number,
  yMax: number,
  insetPx = 14
): Point2D[] {
  const dense: Array<{ x: number; y: number; hw: number }> = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p1 = nodes[i];
    const p2 = nodes[i + 1];
    const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push({
        x: cr(p0[0], p1[0], p2[0], p3[0]),
        y: cr(p0[1], p1[1], p2[1], p3[1]),
        hw: cr(p0[2], p1[2], p2[2], p3[2]),
      });
    }
  }
  const last = nodes[nodes.length - 1];
  dense.push({ x: last[0], y: last[1], hw: last[2] });

  const left: Point2D[] = [];
  const right: Point2D[] = [];
  for (let i = 0; i < dense.length; i++) {
    const pt = dense[i];
    if (pt.y < yMin || pt.y > yMax) continue;
    const frac = i / Math.max(1, dense.length - 1);
    const wobbleW = Math.sin(frac * Math.PI * 9 + 0.6) * 14 + Math.cos(frac * Math.PI * 17 + 1.4) * 6;
    const wobbleE = Math.sin(frac * Math.PI * 8.5 + 2.5) * 14 + Math.cos(frac * Math.PI * 15.5 + 0.3) * 6;
    const hwW = Math.max(24, pt.hw - insetPx + wobbleW);
    const hwE = Math.max(24, pt.hw - insetPx + wobbleE);
    left.push([Math.round(pt.x - hwW), Math.round(pt.y)]);
    right.push([Math.round(pt.x + hwE), Math.round(pt.y)]);
  }
  return [...left, ...right.reverse()];
}

function buildLagoonRiverPoly(
  cx: number,
  yMin: number,
  yMax: number,
  H: number,
  baseHalfW: number,
  swellAmp: number,
  basinR: number,
  bendAmp: number,
  insetPx = 12
): Point2D[] {
  const steps = Math.max(6, Math.ceil((yMax - yMin) / 48));
  const left: Point2D[] = [];
  const right: Point2D[] = [];
  const midY = H * 0.5;
  for (let i = 0; i <= steps; i++) {
    const y = yMin + ((yMax - yMin) * i) / steps;
    const yn = (y - midY) / Math.max(1, midY);
    const bend = Math.sin(yn * Math.PI * 1.15) * bendAmp;
    const distMid = Math.abs(y - midY);
    const swell = distMid < basinR ? Math.cos((distMid / basinR) * Math.PI * 0.5) * swellAmp : 0;
    const hw = Math.max(36, baseHalfW + swell - insetPx);
    left.push([Math.round(cx + bend - hw), Math.round(y)]);
    right.push([Math.round(cx + bend + hw), Math.round(y)]);
  }
  return [...left, ...right.reverse()];
}

interface CurvedBridgeSpec {
  idPrefix: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  flipX?: boolean;
  northRailUV: Array<[number, number]>;
  southRailUV: Array<[number, number]>;
  deckPadLeftU?: number;
  deckPadRightU?: number;
  railRadius?: number;
}

function buildCurvedBridge(spec: CurvedBridgeSpec) {
  const {
    idPrefix, x, y, w, h,
    rotation = 0, flipX = false,
    northRailUV, southRailUV,
    deckPadLeftU, deckPadRightU,
    railRadius = 8,
  } = spec;
  const xform = (u: number, v: number): Point2D => {
    let lx = (u - 0.5) * w;
    const ly = (v - 0.5) * h;
    if (flipX) lx = -lx;
    if (rotation) {
      const c = Math.cos(rotation);
      const s = Math.sin(rotation);
      return [Math.round(x + lx * c - ly * s), Math.round(y + lx * s + ly * c)];
    }
    return [Math.round(x + lx), Math.round(y + ly)];
  };
  let northPts = northRailUV.map(([u, v]) => xform(u, v));
  let southPts = southRailUV.map(([u, v]) => xform(u, v));
  if (flipX) {
    northPts = northPts.reverse();
    southPts = southPts.reverse();
  }
  const deckNorth = [...northPts];
  const deckSouth = [...southPts];
  if (deckPadLeftU !== undefined) {
    const nl = xform(deckPadLeftU, northRailUV[0][1]);
    const sl = xform(deckPadLeftU, southRailUV[0][1]);
    if (flipX) { deckNorth.push(nl); deckSouth.push(sl); }
    else { deckNorth.unshift(nl); deckSouth.unshift(sl); }
  }
  if (deckPadRightU !== undefined) {
    const nr = xform(deckPadRightU, northRailUV[northRailUV.length - 1][1]);
    const sr = xform(deckPadRightU, southRailUV[southRailUV.length - 1][1]);
    if (flipX) { deckNorth.unshift(nr); deckSouth.unshift(sr); }
    else { deckNorth.push(nr); deckSouth.push(sr); }
  }
  const deckPoly: Point2D[] = [...deckNorth, ...deckSouth.reverse()];
  const obstacles: Array<Record<string, any>> = [];
  const pushChain = (side: "n" | "s", pts: Point2D[]) => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    for (let i = 0; i < pts.length - 1; i++) {
      obstacles.push({
        id: `${idPrefix}_${side}${i + 1}`,
        x1: pts[i][0],
        y1: pts[i][1],
        x2: pts[i + 1][0],
        y2: pts[i + 1][1],
        r: railRadius,
        vaultable: true,
        chainLeftX: first[0],
        chainLeftY: first[1],
        chainRightX: last[0],
        chainRightY: last[1],
      });
    }
  };
  pushChain("n", northPts);
  pushChain("s", southPts);
  return { deckPoly, obstacles };
}

function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number
): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (ry - py) * (qx - px) > (qy - py) * (rx - px);
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.TERRAIN = (function () {
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

  /* === MULTI-MAP TERRAIN PROFILES (1-Lane Causeway 3840x2160 & 2/3-Lane Arenas) === */
  const SV_NW_BRIDGE = buildCurvedBridge({
    idPrefix: "v_rail_nw",
    x: 1885, y: 538, w: 610, h: 374, rotation: 0.23,
    northRailUV: [[0.043, 0.618], [0.233, 0.456], [0.451, 0.332], [0.659, 0.258], [0.848, 0.229]],
    southRailUV: [[0.215, 0.885], [0.425, 0.680], [0.630, 0.575], [0.800, 0.565], [0.955, 0.600]],
  });
  const SV_NE_BRIDGE = buildCurvedBridge({
    idPrefix: "v_rail_ne",
    x: 3235, y: 538, w: 610, h: 374, flipX: true, rotation: -0.23,
    northRailUV: [[0.043, 0.618], [0.233, 0.456], [0.451, 0.332], [0.659, 0.258], [0.848, 0.229]],
    southRailUV: [[0.215, 0.885], [0.425, 0.680], [0.630, 0.575], [0.800, 0.565], [0.955, 0.600]],
  });
  const SV_BOT_BRIDGE = buildCurvedBridge({
    idPrefix: "v_rail_s",
    x: 2180, y: 2320, w: 660, h: 286, rotation: 0.02,
    northRailUV: [[0.095, 0.335], [0.295, 0.235], [0.500, 0.200], [0.705, 0.235], [0.905, 0.335]],
    southRailUV: [[0.065, 0.760], [0.280, 0.645], [0.500, 0.610], [0.720, 0.645], [0.935, 0.760]],
    deckPadLeftU: 0.03,
    deckPadRightU: 0.97,
  });
  const LM_TOP_BRIDGE = buildCurvedBridge({
    idPrefix: "lm_rail_t",
    x: 2100, y: 655, w: 880, h: 370,
    northRailUV: [[0.160, 0.370], [0.330, 0.240], [0.500, 0.200], [0.670, 0.240], [0.840, 0.370]],
    southRailUV: [[0.140, 0.695], [0.320, 0.565], [0.500, 0.520], [0.680, 0.565], [0.860, 0.695]],
    deckPadLeftU: 0.04,
    deckPadRightU: 0.96,
  });
  const LM_BOT_BRIDGE = buildCurvedBridge({
    idPrefix: "lm_rail_b",
    x: 2100, y: 1705, w: 880, h: 370,
    northRailUV: [[0.160, 0.370], [0.330, 0.240], [0.500, 0.200], [0.670, 0.240], [0.840, 0.370]],
    southRailUV: [[0.140, 0.695], [0.320, 0.565], [0.500, 0.520], [0.680, 0.565], [0.860, 0.695]],
    deckPadLeftU: 0.04,
    deckPadRightU: 0.96,
  });
  const SL_TOP_BRIDGE = buildCurvedBridge({
    idPrefix: "sl_rail_t",
    x: 1920, y: 480, w: 585, h: 224,
    northRailUV: [[0.185, 0.330], [0.340, 0.200], [0.500, 0.160], [0.660, 0.200], [0.815, 0.330]],
    southRailUV: [[0.165, 0.760], [0.325, 0.625], [0.500, 0.580], [0.675, 0.625], [0.835, 0.760]],
    deckPadLeftU: 0.03,
    deckPadRightU: 0.97,
  });
  const SL_MID_BRIDGE = buildCurvedBridge({
    idPrefix: "sl_rail_c",
    x: 1920, y: 1065, w: 930, h: 344,
    northRailUV: [[0.028, 0.500], [0.295, 0.260], [0.500, 0.205], [0.705, 0.260], [0.972, 0.500]],
    southRailUV: [[0.018, 0.875], [0.285, 0.625], [0.500, 0.560], [0.715, 0.625], [0.982, 0.875]],
  });
  const SL_BOT_BRIDGE = buildCurvedBridge({
    idPrefix: "sl_rail_b",
    x: 1920, y: 1820, w: 585, h: 224,
    northRailUV: [[0.185, 0.330], [0.340, 0.200], [0.500, 0.160], [0.660, 0.200], [0.815, 0.330]],
    southRailUV: [[0.165, 0.760], [0.325, 0.625], [0.500, 0.580], [0.675, 0.625], [0.835, 0.760]],
    deckPadLeftU: 0.03,
    deckPadRightU: 0.97,
  });

  const TERRAIN_PROFILES: Record<string, any> = {
    royal_causeway: {
      W: 3840,
      H: 2160,
      bridgeDecks: [],
      bridgePolys: [
        [
          [1540, 952], [1760, 876], [1920, 848], [2080, 876], [2300, 952],
          [2300, 1184], [2080, 1112], [1920, 1080], [1760, 1112], [1540, 1184]
        ]
      ],
      roads: [
        { x1: 880, y1: 965, x2: 1600, y2: 1195 },
        { x1: 2240, y1: 965, x2: 2960, y2: 1195 }
      ],
      fountainPlaza: { x1: 120, y1: 680, x2: 960, y2: 1440 },
      fountainWall: { y1: 680, y2: 1440, minX: 165 },
      voidBastion: { x1: 2860, y1: 620, x2: 3780, y2: 1520 },
      woodlandZone: { x1: 840, y1: 1320, x2: 2450, y2: 2080 },
      waterPolys: [
        buildSplineRiverPoly(RC_RIVER_NODES, -10, 1085, 14),
        buildSplineRiverPoly(RC_RIVER_NODES, 1075, 2170, 14)
      ],
      rapidsN: buildSplineRiverPoly(RC_RIVER_NODES, 0, 380, 20),
      rapidsS: buildSplineRiverPoly(RC_RIVER_NODES, 1785, 2160, 20),
      rapidStreaks: [
        { bx: 1550, by: 55, dx: 195, dy: 270 },
        { bx: 1875, by: 1815, dx: 115, dy: 240 }
      ],
      obstacles: [
        { id: "bridge_rail_n1", x1: 1600, y1: 952, x2: 1760, y2: 876, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 952, chainRightX: 2240, chainRightY: 952 },
        { id: "bridge_rail_n2", x1: 1760, y1: 876, x2: 1920, y2: 848, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 952, chainRightX: 2240, chainRightY: 952 },
        { id: "bridge_rail_n3", x1: 1920, y1: 848, x2: 2080, y2: 876, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 952, chainRightX: 2240, chainRightY: 952 },
        { id: "bridge_rail_n4", x1: 2080, y1: 876, x2: 2240, y2: 952, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 952, chainRightX: 2240, chainRightY: 952 },
        { id: "bridge_rail_s1", x1: 1600, y1: 1180, x2: 1760, y2: 1112, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 1180, chainRightX: 2240, chainRightY: 1180 },
        { id: "bridge_rail_s2", x1: 1760, y1: 1112, x2: 1920, y2: 1080, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 1180, chainRightX: 2240, chainRightY: 1180 },
        { id: "bridge_rail_s3", x1: 1920, y1: 1080, x2: 2080, y2: 1112, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 1180, chainRightX: 2240, chainRightY: 1180 },
        { id: "bridge_rail_s4", x1: 2080, y1: 1112, x2: 2240, y2: 1180, r: 8, vaultable: true, chainLeftX: 1600, chainLeftY: 1180, chainRightX: 2240, chainRightY: 1180 }
      ],
      cliffPolys: [
        [[375, 0], [895, 0], [905, 310], [815, 420], [645, 450], [475, 420], [385, 310]],
        [[0, 1525], [240, 1480], [440, 1545], [465, 1735], [320, 1925], [0, 1925]],
        [[0, 1955], [1760, 1955], [1835, 1995], [2165, 1995], [2240, 1955], [3840, 1955], [3840, 2160], [0, 2160]]
      ],
      dewBuds: [
        { id: "bud_n", x: 1860, y: 690, r: 30, ready: false, respawnTimer: 12 },
        { id: "bud_s", x: 1580, y: 1470, r: 30, ready: false, respawnTimer: 12 },
        { id: "bud_e", x: 2340, y: 680, r: 30, ready: false, respawnTimer: 16 }
      ],
      breezePads: [
        { id: "breeze_w", x: 1180, y: 1590, r: 44, cd: 0 },
        { id: "breeze_m", x: 1880, y: 1620, r: 44, cd: 0 }
      ],
      riverShrine: { x: 2560, y: 410, r: 92, active: false, cooldown: 20, progress: 0, capturer: null },
      voidVents: [
        { id: "vent_1", x: 2920, y: 860, r: 48, timer: 1.5, phase: "idle", purified: false },
        { id: "vent_2", x: 3120, y: 1290, r: 48, timer: 3.0, phase: "idle", purified: false },
        { id: "vent_3", x: 3220, y: 880, r: 48, timer: 0.2, phase: "idle", purified: false }
      ]
    },
    royal_causeway_elegance: {
      W: 3840,
      H: 1646,
      bridgeDecks: [{ x1: 1660, y1: 705, x2: 2180, y2: 965 }],
      roads: [
        { x1: 740, y1: 750, x2: 1670, y2: 940 },
        { x1: 2170, y1: 750, x2: 3100, y2: 940 }
      ],
      fountainPlaza: { x1: 180, y1: 540, x2: 780, y2: 1060 },
      fountainWall: { y1: 540, y2: 1060, minX: 250 },
      voidBastion: { x1: 2960, y1: 380, x2: 3780, y2: 1220 },
      woodlandZone: { x1: 980, y1: 1040, x2: 2450, y2: 1580 },
      waterPolys: [
        [[860, 0], [1300, 0], [1320, 290], [1540, 455], [1980, 565], [2130, 710], [1680, 710], [1480, 620], [1220, 460], [1080, 220]],
        [[1760, 965], [2200, 965], [2590, 1210], [2920, 1646], [2480, 1646], [2310, 1340], [1940, 1180], [1760, 1050]]
      ],
      rapidsN: [[1090, 110], [1310, 110], [1360, 340], [1140, 340]],
      rapidsS: [[2420, 1340], [2760, 1340], [2890, 1620], [2540, 1620]],
      rapidStreaks: [
        { bx: 1200, by: 130, dx: 70, dy: 210 },
        { bx: 2600, by: 1360, dx: 160, dy: 240 }
      ],
      obstacles: [
        { id: "rce_bridge_rail_n", x1: 1675, y1: 705, x2: 2165, y2: 705, r: 16, vaultable: true },
        { id: "rce_bridge_rail_s", x1: 1675, y1: 968, x2: 2165, y2: 968, r: 16, vaultable: true }
      ],
      dewBuds: [
        { id: "rce_bud_n", x: 1930, y: 420, r: 30, ready: false, respawnTimer: 12 },
        { id: "rce_bud_s", x: 1660, y: 1230, r: 30, ready: false, respawnTimer: 12 },
        { id: "rce_bud_e", x: 2420, y: 445, r: 30, ready: false, respawnTimer: 16 }
      ],
      breezePads: [
        { id: "rce_breeze_w", x: 1240, y: 1265, r: 44, cd: 0 },
        { id: "rce_breeze_m", x: 1940, y: 1255, r: 44, cd: 0 }
      ],
      riverShrine: { x: 2560, y: 280, r: 92, active: false, cooldown: 20, progress: 0, capturer: null },
      voidVents: [
        { id: "rce_vent_1", x: 2980, y: 660, r: 48, timer: 1.5, phase: "idle", purified: false },
        { id: "rce_vent_2", x: 3140, y: 980, r: 48, timer: 3.0, phase: "idle", purified: false },
        { id: "rce_vent_3", x: 3240, y: 700, r: 48, timer: 0.2, phase: "idle", purified: false }
      ]
    },
    sanctuary_valley: {
      W: 5120,
      H: 2880,
      bridgeDecks: [],
      bridgePolys: [SV_NW_BRIDGE.deckPoly, SV_NE_BRIDGE.deckPoly, SV_BOT_BRIDGE.deckPoly],
      roads: [
        { x1: 920, y1: 470, x2: 4200, y2: 650 },
        { x1: 920, y1: 2230, x2: 4200, y2: 2410 }
      ],
      fountainPlaza: { x1: 180, y1: 1020, x2: 980, y2: 1860 },
      fountainWall: { y1: 1020, y2: 1860, minX: 385 },
      voidBastion: { x1: 4050, y1: 600, x2: 5040, y2: 2280 },
      woodlandZone: { x1: 1080, y1: 720, x2: 2220, y2: 2160 },
      waterPolys: [
        [[1420, 0], [1740, 0], [2120, 605], [2460, 1180], [2080, 1260], [1760, 605]],
        [[3380, 0], [3700, 0], [3360, 605], [3040, 1260], [2660, 1180], [3000, 605]],
        [[2060, 1080], [3060, 1080], [3020, 1840], [2100, 1840]],
        [[2140, 1820], [2540, 1820], [2140, 2880], [1760, 2880]]
      ],
      dryIslands: [
        { x: 2560, y: 1440, r: 215 }
      ],
      rapidsN: [[1480, 40], [1740, 40], [1920, 340], [1660, 340]],
      rapidsS: [[2140, 1850], [2500, 1850], [2340, 2165], [1990, 2165]],
      rapidStreaks: [
        { bx: 1640, by: 60, dx: 150, dy: 250 },
        { bx: 2310, by: 1875, dx: -120, dy: 255 }
      ],
      obstacles: [
        ...SV_NW_BRIDGE.obstacles,
        ...SV_NE_BRIDGE.obstacles,
        ...SV_BOT_BRIDGE.obstacles
      ],
      cliffPolys: [
        [[0, 0], [1260, 0], [1160, 240], [640, 290], [0, 360]],
        [[0, 2520], [640, 2590], [1160, 2640], [1260, 2880], [0, 2880]],
        [[3880, 0], [5120, 0], [5120, 380], [4520, 300], [3980, 230]],
        [[3980, 2650], [4520, 2580], [5120, 2500], [5120, 2880], [3880, 2880]]
      ],
      dewBuds: [
        { id: "v_bud_1", x: 1860, y: 920, r: 30, ready: false, respawnTimer: 10 },
        { id: "v_bud_2", x: 1860, y: 1960, r: 30, ready: false, respawnTimer: 10 },
        { id: "v_bud_3", x: 2560, y: 980, r: 30, ready: false, respawnTimer: 12 },
        { id: "v_bud_4", x: 2560, y: 1900, r: 30, ready: false, respawnTimer: 12 },
        { id: "v_bud_5", x: 3180, y: 1440, r: 30, ready: false, respawnTimer: 15 }
      ],
      breezePads: [
        { id: "v_brz_nw", x: 1260, y: 960, r: 44, cd: 0 },
        { id: "v_brz_sw", x: 1260, y: 1920, r: 44, cd: 0 },
        { id: "v_brz_mid_w", x: 2020, y: 1440, r: 44, cd: 0 },
        { id: "v_brz_mid_e", x: 3100, y: 1440, r: 44, cd: 0 }
      ],
      riverShrine: { x: 2560, y: 1140, r: 96, active: false, cooldown: 18, progress: 0, capturer: null },
      voidVents: [
        { id: "v_vent_1", x: 3820, y: 760, r: 48, timer: 1.5, phase: "idle", purified: false },
        { id: "v_vent_2", x: 3560, y: 2245, r: 48, timer: 2.8, phase: "idle", purified: false },
        { id: "v_vent_3", x: 4160, y: 1180, r: 48, timer: 0.4, phase: "idle", purified: false },
        { id: "v_vent_4", x: 4160, y: 1700, r: 48, timer: 2.0, phase: "idle", purified: false }
      ]
    },
    luminous_mire: {
      W: 4200,
      H: 2360,
      bridgeDecks: [],
      bridgePolys: [LM_TOP_BRIDGE.deckPoly, LM_BOT_BRIDGE.deckPoly],
      mudZones: [
        { x: 725, y: 380, rx: 230, ry: 165 },
        { x: 725, y: 1980, rx: 230, ry: 165 },
        { x: 3475, y: 380, rx: 230, ry: 165 },
        { x: 3475, y: 1980, rx: 230, ry: 165 },
        { x: 1355, y: 1180, rx: 135, ry: 100 },
        { x: 2845, y: 1180, rx: 135, ry: 100 }
      ],
      roads: [
        { x1: 860, y1: 620, x2: 3340, y2: 760 },
        { x1: 860, y1: 1600, x2: 3340, y2: 1740 }
      ],
      fountainPlaza: { x1: 180, y1: 850, x2: 880, y2: 1510 },
      fountainWall: { y1: 850, y2: 1510, minX: 340 },
      voidBastion: { x1: 3360, y1: 650, x2: 4140, y2: 1710 },
      woodlandZone: { x1: 940, y1: 790, x2: 1900, y2: 1570 },
      dryIslands: [
        { x: 2100, y: 1205, r: 265 },
        { x: 2100, y: 335, r: 155 }
      ],
      waterPolys: [
        buildLagoonRiverPoly(2100, 0, 2360, 2360, 210, 355, 565, 24, 12)
      ],
      rapidsN: [[1930, 220], [2270, 220], [2270, 470], [1930, 470]],
      rapidsS: [[1930, 1890], [2270, 1890], [2270, 2140], [1930, 2140]],
      rapidStreaks: [
        { bx: 2100, by: 245, dx: 0, dy: 210 },
        { bx: 2100, by: 1915, dx: 0, dy: 210 }
      ],
      obstacles: [
        ...LM_TOP_BRIDGE.obstacles,
        ...LM_BOT_BRIDGE.obstacles
      ],
      dewBuds: [
        { id: "lm_bud_1", x: 1520, y: 820, r: 30, ready: false, respawnTimer: 10 },
        { id: "lm_bud_2", x: 1520, y: 1540, r: 30, ready: false, respawnTimer: 10 },
        { id: "lm_bud_3", x: 2680, y: 820, r: 30, ready: false, respawnTimer: 12 },
        { id: "lm_bud_4", x: 2680, y: 1540, r: 30, ready: false, respawnTimer: 12 }
      ],
      breezePads: [
        { id: "lm_brz_nw", x: 1040, y: 990, r: 44, cd: 0 },
        { id: "lm_brz_sw", x: 1040, y: 1370, r: 44, cd: 0 },
        { id: "lm_brz_ne", x: 3160, y: 990, r: 44, cd: 0 },
        { id: "lm_brz_se", x: 3160, y: 1370, r: 44, cd: 0 }
      ],
      riverShrine: { x: 2100, y: 855, r: 84, active: false, cooldown: 16, progress: 0, capturer: null },
      voidVents: [
        { id: "lm_vent_1", x: 3180, y: 690, r: 48, timer: 1.5, phase: "idle", purified: false },
        { id: "lm_vent_2", x: 3180, y: 1670, r: 48, timer: 2.6, phase: "idle", purified: false },
        { id: "lm_vent_3", x: 3440, y: 1050, r: 48, timer: 0.7, phase: "idle", purified: false },
        { id: "lm_vent_4", x: 3440, y: 1310, r: 48, timer: 2.1, phase: "idle", purified: false }
      ]
    },
    sakura_lotus_shrine: {
      W: 3840,
      H: 2160,
      bridgeDecks: [],
      bridgePolys: [SL_TOP_BRIDGE.deckPoly, SL_MID_BRIDGE.deckPoly, SL_BOT_BRIDGE.deckPoly],
      roads: [
        { x1: 720, y1: 400, x2: 3120, y2: 560 },
        { x1: 720, y1: 990, x2: 3120, y2: 1150 },
        { x1: 720, y1: 1740, x2: 3120, y2: 1900 }
      ],
      fountainPlaza: { x1: 160, y1: 720, x2: 820, y2: 1440 },
      fountainWall: { y1: 720, y2: 1440, minX: 185 },
      voidBastion: { x1: 2880, y1: 320, x2: 3780, y2: 1840 },
      woodlandZone: { x1: 860, y1: 480, x2: 1640, y2: 1680 },
      dryIslands: [
        { x: 1920, y: 1225, r: 185 },
        { x: 1920, y: 695, r: 155 },
        { x: 1920, y: 1515, r: 175 }
      ],
      waterPolys: [
        buildLagoonRiverPoly(1920, 0, 2160, 2160, 205, 240, 445, 56, 12)
      ],
      rapidsN: [[1720, 620], [2120, 620], [2120, 890], [1720, 890]],
      rapidsS: [[1720, 1410], [2120, 1410], [2120, 1680], [1720, 1680]],
      rapidStreaks: [
        { bx: 1920, by: 625, dx: 0, dy: 240 },
        { bx: 1920, by: 1435, dx: 0, dy: 220 }
      ],
      obstacles: [
        ...SL_TOP_BRIDGE.obstacles,
        ...SL_MID_BRIDGE.obstacles,
        ...SL_BOT_BRIDGE.obstacles
      ],
      cliffPolys: [
        [[0, 0], [520, 0], [420, 210], [310, 490], [310, 620], [0, 640]],
        [[0, 1520], [310, 1540], [310, 1690], [420, 1950], [520, 2160], [0, 2160]],
        [[3380, 0], [3840, 0], [3840, 240], [3460, 190]],
        [[3460, 1970], [3840, 1920], [3840, 2160], [3380, 2160]]
      ],
      dewBuds: [
        { id: "sl_bud_nw", x: 1440, y: 660, r: 30, ready: false, respawnTimer: 11 },
        { id: "sl_bud_sw", x: 1440, y: 1500, r: 30, ready: false, respawnTimer: 11 },
        { id: "sl_bud_ne", x: 2400, y: 660, r: 30, ready: false, respawnTimer: 13 },
        { id: "sl_bud_se", x: 2400, y: 1500, r: 30, ready: false, respawnTimer: 13 }
      ],
      breezePads: [
        { id: "sl_brz_w1", x: 1060, y: 780, r: 44, cd: 0 },
        { id: "sl_brz_w2", x: 1060, y: 1380, r: 44, cd: 0 },
        { id: "sl_brz_e1", x: 2780, y: 780, r: 44, cd: 0 },
        { id: "sl_brz_e2", x: 2780, y: 1380, r: 44, cd: 0 }
      ],
      riverShrine: { x: 1920, y: 1585, r: 86, active: false, cooldown: 16, progress: 0, capturer: null },
      voidVents: [
        { id: "sl_vent_1", x: 2820, y: 520, r: 48, timer: 1.2, phase: "idle", purified: false },
        { id: "sl_vent_2", x: 2820, y: 1640, r: 48, timer: 2.4, phase: "idle", purified: false },
        { id: "sl_vent_3", x: 3080, y: 840, r: 48, timer: 0.6, phase: "idle", purified: false },
        { id: "sl_vent_4", x: 3080, y: 1320, r: 48, timer: 1.8, phase: "idle", purified: false }
      ]
    }
  };

  let activeMapId = "royal_causeway_modular";
  let active = TERRAIN_PROFILES.royal_causeway;
  const RAPIDS_CURRENT: Record<string, { vx: number; vy: number }> = {
    rapids_n: { vx: 0, vy: 28 },
    rapids_s: { vx: 0, vy: 28 }
  };

  let activeFaction: "hero" | "void" = "hero";
  let activeAdvDir = 1;

  function setActiveFaction(faction: "hero" | "void", advDir?: number) {
    activeFaction = faction === "void" ? "void" : "hero";
    activeAdvDir = typeof advDir === "number" ? (advDir < 0 ? -1 : 1) : (activeFaction === "void" ? -1 : 1);
  }

  function setActiveMap(mapId: string) {
    const MODULAR_BASE_MAP: Record<string, string> = {
      sakura_shrine_modular: "sakura_lotus_shrine",
      sakura_shrine_elegance: "sakura_lotus_shrine",
      royal_causeway_modular: "royal_causeway",
      royal_causeway_elegance: "royal_causeway",
      sanctuary_valley_modular: "sanctuary_valley",
      luminous_mire_modular: "luminous_mire",
      luminous_mire_elegance: "luminous_mire",
    };
    const resolvedId = MODULAR_BASE_MAP[mapId] || mapId;
    activeMapId = TERRAIN_PROFILES[resolvedId] ? mapId : "royal_causeway";
    active = TERRAIN_PROFILES[resolvedId] || TERRAIN_PROFILES.royal_causeway;
  }
  function getActiveMapId() { return activeMapId; }

  const MAX_RIPPLES = 40;

  function pointInRect(x: number, y: number, rect: Rect2D): boolean {
    return x >= rect.x1 && x <= rect.x2 && y >= rect.y1 && y <= rect.y2;
  }

  const polyBboxCache = new WeakMap<Point2D[], [number, number, number, number]>();
  function getPolyBbox(poly: Point2D[]): [number, number, number, number] {
    let box = polyBboxCache.get(poly);
    if (box) return box;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      const px = poly[i][0], py = poly[i][1];
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    box = [minX, maxX, minY, maxY];
    polyBboxCache.set(poly, box);
    return box;
  }

  function pointInPoly(x: number, y: number, poly: Point2D[]): boolean {
    if (!poly || poly.length < 3) return false;
    const box = getPolyBbox(poly);
    if (x < box[0] || x > box[1] || y < box[2] || y > box[3]) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = ((yi > y) !== (yj > y)) &&
        (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
      t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    }
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return { cx, cy, dist: Math.hypot(px - cx, py - cy) };
  }

  function isWaterZone(zone: string): boolean {
    return zone === "water" || zone === "rapids_n" || zone === "rapids_s";
  }

  function getZone(x: number, y: number, sunlitFrontX?: number): string {
    if (active.bridgePolys) {
      for (let i = 0; i < active.bridgePolys.length; i++) {
        if (pointInPoly(x, y, active.bridgePolys[i])) return "bridge";
      }
    }
    for (let i = 0; i < active.bridgeDecks.length; i++) {
      if (pointInRect(x, y, active.bridgeDecks[i])) return "bridge";
    }
    if (active.dryIslands) {
      for (let i = 0; i < active.dryIslands.length; i++) {
        const isl = active.dryIslands[i];
        if (Math.hypot(x - isl.x, y - isl.y) <= isl.r) return "road";
      }
    }
    if (pointInPoly(x, y, active.rapidsN)) return "rapids_n";
    if (pointInPoly(x, y, active.rapidsS)) return "rapids_s";
    for (let i = 0; i < active.waterPolys.length; i++) {
      if (pointInPoly(x, y, active.waterPolys[i])) return "water";
    }
    if (active.mudZones) {
      for (let i = 0; i < active.mudZones.length; i++) {
        const m = active.mudZones[i];
        const nx = (x - m.x) / m.rx;
        const ny = (y - m.y) / m.ry;
        if (nx * nx + ny * ny <= 1.0) return "mud";
      }
    }
    for (let i = 0; i < active.roads.length; i++) {
      if (pointInRect(x, y, active.roads[i])) return "road";
    }
    if (activeFaction === "void") {
      if (pointInRect(x, y, active.voidBastion)) return "sanctuary";
      if (pointInRect(x, y, active.fountainPlaza) && x < (sunlitFrontX ?? active.W * 0.52) - 90) return "void";
    } else {
      if (pointInRect(x, y, active.voidBastion) && x > (sunlitFrontX || active.W * 0.48) + 90) return "void";
      if (pointInRect(x, y, active.fountainPlaza)) return "sanctuary";
    }
    if (pointInRect(x, y, active.woodlandZone)) return "woodland";
    return "meadow";
  }

  function isLuminousMirePlatform(x: number, y: number): { onPlatform: boolean; kind: "bridge" | "sanctuary" | "road" | "swamp" } {
    // 1. Two Grand Arched Timber Lantern Bridges (Top & Bottom — synced to curved bridgePolys)
    const lmBridges: Point2D[][] = TERRAIN_PROFILES.luminous_mire.bridgePolys || [];
    for (let i = 0; i < lmBridges.length; i++) {
      if (pointInPoly(x, y, lmBridges[i])) {
        return { onPlatform: true, kind: "bridge" };
      }
    }
    // 2. West Lantern-Root Sanctuary Platform & Wooden Marsh Piers
    if (x <= 1020 && y >= 760 && y <= 1600) {
      return { onPlatform: true, kind: activeFaction === "void" ? "road" : "sanctuary" };
    }
    // 3. East Sunken Obsidian-Root Bog Fortress Platform
    if (x >= 3180 && y >= 740 && y <= 1620) {
      return { onPlatform: true, kind: activeFaction === "void" ? "sanctuary" : "road" };
    }
    // 4. Central Sunken Mangrove-Temple Island
    if (Math.hypot(x - 2100, y - 1205) <= 265) {
      return { onPlatform: true, kind: "road" };
    }
    // 5. Four Corner Boardwalk Staircase Ramps
    if (
      Math.hypot(x - 1185, y - 580) <= 115 ||
      Math.hypot(x - 3015, y - 580) <= 115 ||
      Math.hypot(x - 1150, y - 1748) <= 115 ||
      Math.hypot(x - 3050, y - 1748) <= 115
    ) {
      return { onPlatform: true, kind: "road" };
    }
    // 6. Sweeping Elliptical Timber Boardwalk (exact match to tilemapEngine.ts: cx=2100, cy=1180, rx=1400, ry=545, n=2.6)
    const dx = Math.abs(x - 2100) / 1400;
    const dy = Math.abs(y - 1180) / 545;
    const r = Math.pow(Math.pow(dx, 2.6) + Math.pow(dy, 2.6), 1 / 2.6);
    if (r >= 0.85 && r <= 1.15) {
      // Approximate normal distance to the super-ellipse curve (half-width ~92 world px for generous footing)
      const scaleDist = Math.abs(r - 1.0) * (545 + 855 * (dx / (dx + dy + 1e-6)));
      if (scaleDist <= 92) {
        return { onPlatform: true, kind: "road" };
      }
    }
    return { onPlatform: false, kind: "swamp" };
  }

  function getTerrainEffect(unit: any, sunlitFrontX?: number) {
    // Luminous Mire Special Stage Mechanic: 100% speed on timber boardwalk/bridges/platforms, -25% (0.75x) in swampy areas!
    if (active === TERRAIN_PROFILES.luminous_mire) {
      const plat = isLuminousMirePlatform(unit.x, unit.y);
      let zone: string = plat.onPlatform ? plat.kind : getZone(unit.x, unit.y, sunlitFrontX);
      let isWater = !plat.onPlatform && isWaterZone(zone);
      let speedMult = plat.onPlatform ? (((plat.kind === "road" || plat.kind === "bridge") && (unit.combatTimer || 0) <= 0) ? 1.10 : 1.0) : 0.75;
      let currVx = 0;
      let currVy = 0;
      const mpRegenMult = (!plat.onPlatform && zone === "void") ? 0.75 : 1.0;

      if (!plat.onPlatform) {
        if (!isWater) zone = "mud";
        if (isWater && (unit.riverTideTimer || 0) > 0) {
          speedMult = 1.12;
        } else if (isWater && RAPIDS_CURRENT[zone]) {
          currVx = RAPIDS_CURRENT[zone].vx;
          currVy = RAPIDS_CURRENT[zone].vy;
        }
      }
      if ((unit.breezeTimer || 0) > 0) {
        speedMult *= 1.35;
      }
      return { zone, isWater, speedMult, currVx, currVy, mpRegenMult };
    }

    const zone = getZone(unit.x, unit.y, sunlitFrontX);
    const isWater = isWaterZone(zone);
    let speedMult = 1.0;
    let currVx = 0;
    let currVy = 0;
    let mpRegenMult = 1.0;

    if (isWater) {
      if ((unit.riverTideTimer || 0) > 0) {
        speedMult = 1.12;
      } else {
        speedMult = 0.72;
        if (RAPIDS_CURRENT[zone]) {
          currVx = RAPIDS_CURRENT[zone].vx;
          currVy = RAPIDS_CURRENT[zone].vy;
        }
      }
    } else if (zone === "mud") {
      speedMult = 0.78;
    } else if ((zone === "road" || zone === "bridge") && (unit.combatTimer || 0) <= 0) {
      speedMult = 1.10;
    } else if (zone === "void") {
      mpRegenMult = 0.75;
    }

    if ((unit.breezeTimer || 0) > 0) {
      speedMult *= 1.35;
    }

    return { zone, isWater, speedMult, currVx, currVy, mpRegenMult };
  }

  function isBlockedByWall(x1: number, y1: number, x2: number, y2: number): boolean {
    const obsList = active.obstacles;
    for (let i = 0; i < obsList.length; i++) {
      const o = obsList[i];
      if (segmentsIntersect(x1, y1, x2, y2, o.x1, o.y1, o.x2, o.y2)) return true;
    }
    return false;
  }

  function getBridgeDeckTargetY(x: number, laneY: number): number | null {
    const margin = 80;
    const polys: Point2D[][] = active.bridgePolys || [];
    for (let p = 0; p < polys.length; p++) {
      const poly = polys[p];
      if (!poly || poly.length < 3) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < poly.length; i++) {
        if (poly[i][0] < minX) minX = poly[i][0];
        if (poly[i][0] > maxX) maxX = poly[i][0];
        if (poly[i][1] < minY) minY = poly[i][1];
        if (poly[i][1] > maxY) maxY = poly[i][1];
      }
      if (x < minX - margin || x > maxX + margin) continue;
      if (laneY < minY - 120 || laneY > maxY + 120) continue;
      const qx = clamp(x, minX + 4, maxX - 4);
      let yTop = Infinity, yBot = -Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if ((a[0] <= qx && b[0] > qx) || (b[0] <= qx && a[0] > qx)) {
          const t = (qx - a[0]) / ((b[0] - a[0]) || 1e-9);
          const iy = a[1] + t * (b[1] - a[1]);
          if (iy < yTop) yTop = iy;
          if (iy > yBot) yBot = iy;
        }
      }
      if (yTop < Infinity && yBot > -Infinity) {
        const centerY = (yTop + yBot) * 0.5;
        let blend = 1;
        if (x < minX) blend = clamp((x - (minX - margin)) / margin, 0, 1);
        else if (x > maxX) blend = clamp(((maxX + margin) - x) / margin, 0, 1);
        return laneY + (centerY - laneY) * blend;
      }
    }
    const decks: Rect2D[] = active.bridgeDecks || [];
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (x < d.x1 - margin || x > d.x2 + margin) continue;
      if (laneY < d.y1 - 120 || laneY > d.y2 + 120) continue;
      const centerY = (d.y1 + d.y2) * 0.5;
      let blend = 1;
      if (x < d.x1) blend = clamp((x - (d.x1 - margin)) / margin, 0, 1);
      else if (x > d.x2) blend = clamp(((d.x2 + margin) - x) / margin, 0, 1);
      return laneY + (centerY - laneY) * blend;
    }
    return null;
  }

  function resolveObstacles(unit: any, isDashing: boolean, worldW: number, worldH: number) {
    const ur = unit.r || 22;
    const obsList = active.obstacles;
    const liveTowers = (window as any).KaiMLBB?.ENGINE?.getState?.()?.towers;
    for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obsList.length; i++) {
      const obs = obsList[i];
      const hit = distToSegment(unit.x, unit.y, obs.x1, obs.y1, obs.x2, obs.y2);
      const minSep = obs.r + ur;
      if (hit.dist < minSep) {
        if (isDashing && obs.vaultable) {
          unit._vaultedThisDash = true;
          continue;
        }
        let nx = unit.x - hit.cx;
        let ny = unit.y - hit.cy;
        const d = Math.hypot(nx, ny);
        if (d < 0.001) {
          nx = 0;
          ny = unit.y < obs.y1 ? -1 : 1;
        } else {
          nx /= d;
          ny /= d;
        }
        unit.x = hit.cx + nx * (minSep + 0.5);
        unit.y = hit.cy + ny * (minSep + 0.5);
      }
    }

    // Impassable natural cliff / waterfall boundaries (non-vaultable even while dashing)
    const cliffs: Point2D[][] = active.cliffPolys || [];
    for (let p = 0; p < cliffs.length; p++) {
      const poly = cliffs[p];
      if (!poly || poly.length < 3) continue;
      let bestDist = Infinity;
      let bestCx = poly[0][0];
      let bestCy = poly[0][1];
      let bestEx = 0;
      let bestEy = -1;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const hit = distToSegment(unit.x, unit.y, a[0], a[1], b[0], b[1]);
        if (hit.dist < bestDist) {
          bestDist = hit.dist;
          bestCx = hit.cx;
          bestCy = hit.cy;
          const edx = b[0] - a[0];
          const edy = b[1] - a[1];
          const elen = Math.hypot(edx, edy) || 1;
          bestEx = edy / elen;
          bestEy = -edx / elen;
        }
      }
      const inside = pointInPoly(unit.x, unit.y, poly);
      if (inside || bestDist < ur) {
        let nx = inside ? (bestCx - unit.x) : (unit.x - bestCx);
        let ny = inside ? (bestCy - unit.y) : (unit.y - bestCy);
        const d = Math.hypot(nx, ny);
        if (d < 0.001) {
          nx = bestEx;
          ny = bestEy;
        } else {
          nx /= d;
          ny /= d;
        }
        unit.x = bestCx + nx * (ur + 0.5);
        unit.y = bestCy + ny * (ur + 0.5);
      }
    }

    // v7.2.0 Data-Driven Solid Map Props + Standing Tower Colliders
    resolvePropAndTowerColliders(unit, isDashing, activeMapId, liveTowers);
    }

    unit.x = clamp(unit.x, 60, worldW - 60);
    unit.y = clamp(unit.y, 85, worldH - 85);
    const fw = active.fountainWall;
    if (fw && activeFaction !== "void" && unit.y > fw.y1 && unit.y < fw.y2 && unit.x < fw.minX) {
      unit.x = fw.minX;
    }
    if (fw && activeFaction === "void" && unit.y > fw.y1 && unit.y < fw.y2) {
      const eastMaxX = worldW - fw.minX;
      if (unit.x > eastMaxX) unit.x = eastMaxX;
    }
  }

  function steerAroundObstacles(unit: any, goalX: number, goalY: number) {
    const obsList = active.obstacles;
    for (let i = 0; i < obsList.length; i++) {
      const o = obsList[i];
      const hitSeg = segmentsIntersect(unit.x, unit.y, goalX, goalY, o.x1, o.y1, o.x2, o.y2);
      const minX = Math.min(o.x1, o.x2) - 30;
      const maxX = Math.max(o.x1, o.x2) + 30;
      const midY = (o.y1 + o.y2) * 0.5;
      const crossingY = (unit.y < midY && goalY > midY) || (unit.y > midY && goalY < midY);
      if (hitSeg || (crossingY && ((unit.x >= minX && unit.x <= maxX) || (goalX >= minX && goalX <= maxX)))) {
        const leftEnd = (o.chainLeftX ?? Math.min(o.x1, o.x2)) - 60;
        const rightEnd = (o.chainRightX ?? Math.max(o.x1, o.x2)) + 60;
        const costLeft = Math.abs(unit.x - leftEnd) + Math.abs(goalX - leftEnd);
        const costRight = Math.abs(unit.x - rightEnd) + Math.abs(goalX - rightEnd);
        const exitX = costLeft <= costRight ? leftEnd : rightEnd;
        const endY = costLeft <= costRight
          ? (o.chainLeftY ?? midY)
          : (o.chainRightY ?? midY);
        // Blend y slightly toward the safe side of the rail/mouth so companions enter curved bridge mouths cleanly
        const safeY = unit.y < midY ? Math.min(endY, unit.y, midY - 36) : Math.max(endY, unit.y, midY + 36);
        return { x: exitX, y: safeY };
      }
    }
    const cliffs: Point2D[][] = active.cliffPolys || [];
    if (cliffs.length > 0) {
      const mx = (unit.x + goalX) * 0.5;
      const my = (unit.y + goalY) * 0.5;
      for (let p = 0; p < cliffs.length; p++) {
        const poly = cliffs[p];
        if (!poly || poly.length < 3) continue;
        if (pointInPoly(goalX, goalY, poly) || pointInPoly(mx, my, poly)) {
          let bestDist = Infinity;
          let bestCx = poly[0][0];
          let bestCy = poly[0][1];
          let tx = 1;
          let ty = 0;
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i];
            const b = poly[(i + 1) % poly.length];
            const hit = distToSegment(unit.x, unit.y, a[0], a[1], b[0], b[1]);
            if (hit.dist < bestDist) {
              bestDist = hit.dist;
              bestCx = hit.cx;
              bestCy = hit.cy;
              const edx = b[0] - a[0];
              const edy = b[1] - a[1];
              const elen = Math.hypot(edx, edy) || 1;
              tx = edx / elen;
              ty = edy / elen;
            }
          }
          const gdx = goalX - unit.x;
          const gdy = goalY - unit.y;
          if (tx * gdx + ty * gdy < 0) { tx = -tx; ty = -ty; }
          const outDx = unit.x - bestCx;
          const outDy = unit.y - bestCy;
          const outLen = Math.hypot(outDx, outDy) || 1;
          return {
            x: bestCx + tx * 95 + (outDx / outLen) * 58,
            y: bestCy + ty * 95 + (outDy / outLen) * 58,
          };
        }
      }
    }
    const liveTowers = (window as any).KaiMLBB?.ENGINE?.getState?.()?.towers;
    return steerAroundProps(unit, goalX, goalY, activeMapId, liveTowers);
  }

  function createTerrainState() {
    return {
      debug: typeof location !== "undefined" && location.search.includes("terrainDebug=1"),
      ripples: [],
      dewBuds: active.dewBuds.map((b: any) => ({ ...b })),
      dewBerries: [],
      breezePads: active.breezePads.map((p: any) => ({ ...p })),
      riverShrine: { ...active.riverShrine },
      voidVents: active.voidVents.map((v: any) => ({ ...v }))
    };
  }

  function popDewBud(S: any, bud: any, api: any) {
    if (!bud || !bud.ready) return false;
    const { addShockwave, spawnParticles, AUDIO } = api;
    bud.ready = false;
    bud.respawnTimer = 35;
    const angles = [0, 2.1, 4.2];
    angles.forEach((a, idx) => {
      S.terrain.dewBerries.push({
        x: bud.x,
        y: bud.y,
        vx: Math.cos(a) * 185,
        vy: Math.sin(a) * 165,
        r: 16,
        life: 14,
        pickupDelay: 0.35,
        bobPhase: idx * 2.0
      });
    });
    if (addShockwave) addShockwave(bud.x, bud.y, 58, "#86efac");
    if (spawnParticles) spawnParticles(bud.x, bud.y, "#bbf7d0", 12);
    if (AUDIO) AUDIO.sfx("dew_pop");
    return true;
  }

  function getActiveHeroes(S: any): any[] {
    const out: any[] = [];
    if (S.allyHeroes && S.allyHeroes.length) {
      S.allyHeroes.forEach((u: any) => { if (u && u.respawnTimer <= 0) out.push(u); });
    } else if (S.kai && S.kai.respawnTimer <= 0) {
      out.push(S.kai);
    }
    if (S.enemyHeroes && S.enemyHeroes.length) {
      S.enemyHeroes.forEach((u: any) => { if (u && u.respawnTimer <= 0) out.push(u); });
    } else {
      [S.rival, S.rival2, S.rival3].forEach((u: any) => { if (u && u.respawnTimer <= 0) out.push(u); });
    }
    return out;
  }

  function updateTerrain(S: any, dt: number, api: any) {
    const tr = S.terrain;
    if (!tr) return;
    const { t, AUDIO, addPopup, addShockwave, spawnParticles, showAnnouncer, applyDamageToKai } = api;

    // Update water ripples
    for (let i = tr.ripples.length - 1; i >= 0; i--) {
      const rp = tr.ripples[i];
      rp.life -= dt;
      if (rp.life <= 0) {
        tr.ripples.splice(i, 1);
      } else {
        const prog = 1 - rp.life / Math.max(0.01, rp.maxLife);
        rp.r = 10 + (rp.maxR - 10) * prog;
      }
    }

    const heroes = getActiveHeroes(S);

    // Update unit terrain effects
    for (let i = 0; i < heroes.length; i++) {
      const u = heroes[i];
      u.breezeTimer = Math.max(0, (u.breezeTimer || 0) - dt);
      u.riverTideTimer = Math.max(0, (u.riverTideTimer || 0) - dt);
      u.combatTimer = Math.max(0, (u.combatTimer || 0) - dt);
      u.ambushReady = Math.max(0, (u.ambushReady || 0) - dt);
      u._waterRippleCd = Math.max(0, (u._waterRippleCd || 0) - dt);
      u._waterSfxCd = Math.max(0, (u._waterSfxCd || 0) - dt);

      const eff = getTerrainEffect(u, S.sunlitFrontX);
      u.terrainZone = eff.zone;
      u.terrainSpeedMult = eff.speedMult;
      u.terrainMpRegenMult = eff.mpRegenMult;
      u.terrainCurrVx = eff.currVx;
      u.terrainCurrVy = eff.currVy;

      if (eff.isWater) {
        // Extinguish Solar Burn in water -> Scalding Steam Cloud reaction (4.5s ICD)!
        if (u.statuses && u.statuses.burn) {
          const nowT = S.time || 0;
          if (typeof api.triggerSteamReaction === "function" && (!u._steamNextT || nowT >= u._steamNextT)) {
            u._steamNextT = nowT + 4.5;
            api.triggerSteamReaction(u);
          } else if (typeof api.triggerSteamReaction !== "function") {
            delete u.statuses.burn;
            spawnParticles(u.x, u.y - 10, "#e0f2fe", 10);
            if (S.elemBursts) S.elemBursts.push({ x: u.x, y: u.y - 10, row: 3, colOverride: 1, rot: 0, size: 112, life: 0.42, maxLife: 0.42 });
            addPopup(u.x, u.y - 44, t("popSteam"), "#bae6fd");
            AUDIO.sfx("steam_hiss");
          }
        }
        const moving = Math.hypot(u.vx || 0, u.vy || 0) > 25 || (u.smoothMove || 0) > 0.25;
        if (moving && u._waterRippleCd <= 0) {
          if (tr.ripples.length >= MAX_RIPPLES) tr.ripples.shift();
          tr.ripples.push({
            x: u.x,
            y: u.y + 12,
            r: 10,
            maxR: 34,
            life: 0.55,
            maxLife: 0.55,
            color: u.riverTideTimer > 0 ? "rgba(253, 224, 71, 0.75)" : "rgba(186, 230, 253, 0.72)"
          });
          u._waterRippleCd = 0.24;
          spawnParticles(u.x, u.y + 10, "#bae6fd", 2);
          if (u === S.kai && u._waterSfxCd <= 0) {
            AUDIO.sfx("water_step");
            u._waterSfxCd = 0.45;
          }
        }
      }
    }

    // Breeze Wind Pads
    for (let i = 0; i < tr.breezePads.length; i++) {
      const pad = tr.breezePads[i];
      if (pad.cd > 0) {
        pad.cd = Math.max(0, pad.cd - dt);
        continue;
      }
      for (let h = 0; h < heroes.length; h++) {
        const u = heroes[h];
        if (Math.hypot(u.x - pad.x, u.y - pad.y) <= pad.r + (u.r || 22)) {
          pad.cd = 12;
          u.breezeTimer = 2.5;
          addShockwave(pad.x, pad.y, 85, "#34d399");
          if (S.elemBursts) S.elemBursts.push({ x: pad.x, y: pad.y, row: 3, colOverride: 2, rot: 0, size: 124, life: 0.4, maxLife: 0.4 });
          spawnParticles(pad.x, pad.y, "#6ee7b7", 14);
          addPopup(u.x, u.y - 42, t("popTailwind"), "#6ee7b7");
          AUDIO.sfx("wind_pad");
          break;
        }
      }
    }

    // Dew Fruit Buds
    for (let i = 0; i < tr.dewBuds.length; i++) {
      const bud = tr.dewBuds[i];
      if (!bud.ready) {
        bud.respawnTimer -= dt;
        if (bud.respawnTimer <= 0) {
          bud.ready = true;
          bud.respawnTimer = 0;
          addShockwave(bud.x, bud.y, 44, "#4ade80");
        }
        continue;
      }
      for (let h = 0; h < heroes.length; h++) {
        const u = heroes[h];
        if (Math.hypot(u.x - bud.x, u.y - bud.y) <= bud.r + 22) {
          popDewBud(S, bud, api);
          break;
        }
      }
    }

    // Dew Berries
    for (let i = tr.dewBerries.length - 1; i >= 0; i--) {
      const b = tr.dewBerries[i];
      b.life -= dt;
      if (b.life <= 0) {
        tr.dewBerries.splice(i, 1);
        continue;
      }
      b.bobPhase += dt * 4.5;
      if ((b.pickupDelay || 0) > 0) b.pickupDelay = Math.max(0, b.pickupDelay - dt);
      if (Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2) {
        const wMax = (api.WORLD && api.WORLD.W) || active.W;
        const hMax = (api.WORLD && api.WORLD.H) || active.H;
        b.x = clamp(b.x + b.vx * dt, 70, wMax - 70);
        b.y = clamp(b.y + b.vy * dt, 95, hMax - 95);
        const damp = Math.exp(-5.2 * dt);
        b.vx *= damp;
        b.vy *= damp;
      }
      if ((b.pickupDelay || 0) > 0) continue;
      let picked = false;
      for (let h = 0; h < heroes.length; h++) {
        const u = heroes[h];
        if (Math.hypot(u.x - b.x, u.y - b.y) <= 42) {
          u.hp = Math.min(u.maxHp, u.hp + 120);
          u.mp = Math.min(u.maxMp, u.mp + 45);
          spawnParticles(u.x, u.y - 6, "#86efac", 8);
          addPopup(u.x, u.y - 36, t("popDewBerry"), "#4ade80");
          AUDIO.sfx("potion");
          picked = true;
          break;
        }
      }
      if (picked) tr.dewBerries.splice(i, 1);
    }

    // Northern River Shrine Capture Pad
    const shrine = tr.riverShrine;
    if (!shrine.active) {
      shrine.cooldown -= dt;
      if (shrine.cooldown <= 0) {
        shrine.active = true;
        shrine.cooldown = 0;
        shrine.progress = 0;
        shrine.capturer = null;
        addShockwave(shrine.x, shrine.y, 110, "#38bdf8");
      }
    } else {
      const alliesList = (S.allyHeroes && S.allyHeroes.length) ? S.allyHeroes : [S.kai];
      const kaiIn = alliesList.some((a: any) => a && a.respawnTimer <= 0 && Math.hypot(a.x - shrine.x, a.y - shrine.y) <= shrine.r);
      let rivalIn = false;
      const rivals = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        if (rv && rv.respawnTimer <= 0 && Math.hypot(rv.x - shrine.x, rv.y - shrine.y) <= shrine.r) {
          rivalIn = true;
          break;
        }
      }
      if (kaiIn && !rivalIn) {
        shrine.capturer = "ally";
        shrine.progress = Math.min(1, shrine.progress + dt / 3.0);
      } else if (rivalIn && !kaiIn) {
        shrine.capturer = "enemy";
        shrine.progress = Math.min(1, shrine.progress + dt / 3.0);
      } else if (!kaiIn && !rivalIn) {
        shrine.progress = Math.max(0, shrine.progress - dt * 0.25);
        if (shrine.progress <= 0) shrine.capturer = null;
      }

      if (shrine.progress >= 1) {
        const winner = shrine.capturer;
        shrine.active = false;
        shrine.cooldown = 45;
        shrine.progress = 0;
        shrine.capturer = null;
        if (winner === "ally") {
          if (S.kai) {
            S.kai.riverTideTimer = 20;
            S.kai.wardTimer = Math.max(S.kai.wardTimer || 0, 12);
          }
          (S.allyPartners || []).forEach((ap: any) => { if (ap && ap.respawnTimer <= 0) ap.riverTideTimer = 20; });
          addShockwave(shrine.x, shrine.y, 220, "#38bdf8");
          if (S.elemBursts) S.elemBursts.push({ x: shrine.x, y: shrine.y, row: 3, colOverride: 3, rot: 0, size: 220, life: 0.65, maxLife: 0.65 });
          spawnParticles(shrine.x, shrine.y, "#fde047", 24);
          showAnnouncer(t("annRiverShrine"));
          AUDIO.sfx("shrine_capture");
        } else {
          rivals.forEach((rv: any) => {
            if (rv && rv.respawnTimer <= 0) rv.riverTideTimer = 18;
          });
          addShockwave(shrine.x, shrine.y, 180, "#c084fc");
          spawnParticles(shrine.x, shrine.y, "#d8b4fe", 18);
          AUDIO.sfx("void_ult");
        }
      }
    }

    // Void Fissure Vents (cleanse as sunlitFrontX advances; Void Team draws MP instead of taking home-vent damage!)
    for (let i = 0; i < tr.voidVents.length; i++) {
      const vent = tr.voidVents[i];
      const frontReached = activeAdvDir > 0
        ? ((S.sunlitFrontX || 0) >= vent.x - 40)
        : ((S.sunlitFrontX ?? active.W) <= vent.x + 40);
      if (activeFaction !== "void" && !vent.purified && frontReached) {
        vent.purified = true;
        vent.phase = "idle";
        addShockwave(vent.x, vent.y, 90, "#34d399");
        spawnParticles(vent.x, vent.y, "#fde047", 14);
        addPopup(vent.x, vent.y - 34, t("ventPurified"), "#6ee7b7");
      }
      if (vent.purified) {
        if (S.kai && S.kai.respawnTimer <= 0 && Math.hypot(S.kai.x - vent.x, S.kai.y - vent.y) <= vent.r + 24) {
          S.kai.mp = Math.min(S.kai.maxMp, S.kai.mp + 12 * dt);
          if (Math.random() < 0.08) spawnParticles(vent.x, vent.y, "#6ee7b7", 1);
        }
      } else {
        if (activeFaction === "void" && S.kai && S.kai.respawnTimer <= 0 && Math.hypot(S.kai.x - vent.x, S.kai.y - vent.y) <= vent.r + 24) {
          S.kai.mp = Math.min(S.kai.maxMp, S.kai.mp + 10 * dt);
          if (Math.random() < 0.08) spawnParticles(vent.x, vent.y, "#c084fc", 1);
        }
        vent.timer -= dt;
        if (vent.phase === "idle" && vent.timer <= 0) {
          vent.phase = "warn";
          vent.timer = 1.3;
        } else if (vent.phase === "warn" && vent.timer <= 0) {
          vent.phase = "idle";
          vent.timer = 3.2;
          if (activeFaction !== "void" && S.kai && S.kai.respawnTimer <= 0 && Math.hypot(S.kai.x - vent.x, S.kai.y - vent.y) <= vent.r) {
            applyDamageToKai(65 + S.kai.level * 4, false);
          }
          addShockwave(vent.x, vent.y, vent.r * 1.2, "#a855f7");
          spawnParticles(vent.x, vent.y, "#c084fc", 10);
        }
      }
    }
  }

  function tracePoly(ctx: CanvasRenderingContext2D, poly: Point2D[]) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
  }

  function drawPropCell(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, col: number, row: number, x: number, y: number, size: number, alpha?: number): boolean {
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    const ins = 2; ctx.drawImage(img, col * cw + ins, row * ch + ins, Math.max(1, cw - ins * 2), Math.max(1, ch - ins * 2), x - size / 2, y - size / 2, size, size);
    ctx.restore();
    return true;
  }

  function renderTerrainGround(ctx: CanvasRenderingContext2D, S: any, calmMode: boolean, _lang: string, t: (k: string) => string, IMGS: Record<string, HTMLImageElement>) {
    const tr = S.terrain;
    if (!tr) return;
    const now = S.time || 0;
    const propsImg = IMGS && IMGS.mapProps && IMGS.mapProps.complete && IMGS.mapProps.naturalWidth > 0 ? IMGS.mapProps : null;

    // 1. Animated rapids current chevron streaks
    if (!calmMode) {
      ctx.save();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.42)";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        const p = (now * 0.55 + i / 6) % 1;
        for (let sIdx = 0; sIdx < active.rapidStreaks.length; sIdx++) {
          const st = active.rapidStreaks[sIdx];
          const nx = st.bx + p * st.dx + Math.sin(i * 1.7 + sIdx) * 85;
          const ny = st.by + p * st.dy;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.65;
          ctx.beginPath();
          ctx.moveTo(nx - 10, ny - 14);
          ctx.lineTo(nx + 4, ny + 4);
          ctx.lineTo(nx - 12, ny + 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Water ripples
    if (tr.ripples.length > 0) {
      ctx.save();
      for (let i = 0; i < tr.ripples.length; i++) {
        const rp = tr.ripples[i];
        const a = Math.max(0, rp.life / Math.max(0.01, rp.maxLife));
        ctx.globalAlpha = a;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Breeze Wind Runes
    ctx.save();
    for (let i = 0; i < tr.breezePads.length; i++) {
      const pad = tr.breezePads[i];
      const ready = pad.cd <= 0;
      if (propsImg) {
        drawPropCell(ctx, propsImg, ready ? 1 : 0, 1, pad.x, pad.y, 92, ready ? 0.95 : 0.6);
        if (ready && !calmMode) {
          ctx.save();
          ctx.translate(pad.x, pad.y);
          ctx.rotate(now * 2.1);
          drawPropCell(ctx, propsImg, 3, 1, 0, 0, 96, 0.72);
          ctx.restore();
        }
        if (ready) {
          ctx.save();
          ctx.font = "800 10.5px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(6, 20, 14, 0.88)";
          ctx.lineWidth = 3.2;
          ctx.strokeText(t("breezeLabel"), pad.x, pad.y - pad.r - 6);
          ctx.fillStyle = "#d1fae5";
          ctx.fillText(t("breezeLabel"), pad.x, pad.y - pad.r - 6);
          ctx.restore();
        } else {
          const pct = 1 - pad.cd / 12;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, pad.r - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }
        continue;
      }
      const pulse = 0.72 + Math.sin(now * 3.6 + i) * 0.2;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, pad.r, 0, Math.PI * 2);
      const rg = ctx.createRadialGradient(pad.x, pad.y, 4, pad.x, pad.y, pad.r);
      if (ready) {
        rg.addColorStop(0, "rgba(110, 231, 183, 0.34)");
        rg.addColorStop(1, "rgba(16, 185, 129, 0.04)");
      } else {
        rg.addColorStop(0, "rgba(148, 163, 184, 0.16)");
        rg.addColorStop(1, "rgba(15, 23, 42, 0.03)");
      }
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.strokeStyle = ready ? `rgba(52, 211, 153, ${pulse})` : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (ready) {
        ctx.save();
        ctx.translate(pad.x, pad.y);
        ctx.rotate(now * 1.6);
        ctx.strokeStyle = "rgba(236, 253, 245, 0.85)";
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 3; k++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.moveTo(12, -8);
          ctx.lineTo(22, 0);
          ctx.lineTo(12, 8);
          ctx.stroke();
        }
        ctx.restore();
        ctx.font = "800 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#a7f3d0";
        ctx.fillText(t("breezeLabel"), pad.x, pad.y - pad.r - 6);
      } else {
        const pct = 1 - pad.cd / 12;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, pad.r - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Northern River Shrine Capture Pad
    const sh = tr.riverShrine;
    ctx.save();
    if (propsImg) {
      drawPropCell(ctx, propsImg, sh.active ? (sh.progress > 0.2 ? 2 : 1) : 0, 2, sh.x, sh.y, sh.r * 1.9, sh.active ? 0.92 : 0.65);
      if (sh.active && !calmMode) {
        drawPropCell(ctx, propsImg, 3, 2, sh.x, sh.y - 12 + Math.sin(now * 3.2) * 5, 76, 0.88);
      }
    } else {
      const shGrad = ctx.createRadialGradient(sh.x, sh.y, 12, sh.x, sh.y, sh.r);
      if (sh.active) {
        shGrad.addColorStop(0, "rgba(56, 189, 248, 0.34)");
        shGrad.addColorStop(0.7, "rgba(253, 224, 71, 0.14)");
        shGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      } else {
        shGrad.addColorStop(0, "rgba(148, 163, 184, 0.16)");
        shGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      }
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = sh.active ? "rgba(125, 211, 252, 0.85)" : "rgba(148, 163, 184, 0.36)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (sh.active && sh.progress > 0) {
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sh.progress);
      ctx.strokeStyle = sh.capturer === "enemy" ? "#c084fc" : "#fde047";
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = sh.active ? "#e0f2fe" : "#cbd5e1";
    const shText = sh.active
      ? `💧 ${t("shrineLabel")}`
      : `💧 ${t("shrineLabel")} (${Math.ceil(sh.cooldown)}s)`;
    ctx.fillText(shText, sh.x, sh.y - sh.r - 8);
    ctx.restore();

    // 5. Dew Fruit Buds
    ctx.save();
    for (let i = 0; i < tr.dewBuds.length; i++) {
      const bud = tr.dewBuds[i];
      if (propsImg) {
        drawPropCell(ctx, propsImg, bud.ready ? 1 : 0, 0, bud.x, bud.y - 4, bud.ready ? 74 : 58, bud.ready ? 1 : 0.65);
        if (bud.ready) {
          ctx.font = "800 10px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#bbf7d0";
          ctx.fillText(t("dewBudLabel"), bud.x, bud.y - 34);
        }
        continue;
      }
      if (!bud.ready) {
        ctx.fillStyle = "rgba(22, 101, 52, 0.45)";
        ctx.beginPath();
        ctx.arc(bud.x, bud.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(134, 239, 172, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();
        continue;
      }
      const glow = ctx.createRadialGradient(bud.x, bud.y, 4, bud.x, bud.y, 38);
      glow.addColorStop(0, "rgba(187, 247, 208, 0.55)");
      glow.addColorStop(1, "rgba(34, 197, 94, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bud.x, bud.y, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#15803d";
      ctx.beginPath();
      ctx.ellipse(bud.x, bud.y + 4, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = Math.sin(now * 3.8 + i) * 2;
      const pts = [[-9, -2], [9, -1], [0, -10]];
      pts.forEach(p => {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(bud.x + p[0], bud.y + p[1] + bob, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath();
        ctx.arc(bud.x + p[0] - 2, bud.y + p[1] + bob - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.font = "800 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#bbf7d0";
      ctx.fillText(t("dewBudLabel"), bud.x, bud.y - 26);
    }
    ctx.restore();

    // 6. Dew Berries
    ctx.save();
    for (let i = 0; i < tr.dewBerries.length; i++) {
      const b = tr.dewBerries[i];
      const by = b.y + Math.sin(b.bobPhase) * 4;
      const alpha = b.life < 3 ? b.life / 3 : 1;
      ctx.globalAlpha = alpha;
      if (propsImg) {
        drawPropCell(ctx, propsImg, 3, 0, b.x, by, 40, alpha);
        continue;
      }
      const g = ctx.createRadialGradient(b.x, by, 2, b.x, by, 20);
      g.addColorStop(0, "rgba(253, 224, 71, 0.8)");
      g.addColorStop(0.55, "rgba(74, 222, 128, 0.35)");
      g.addColorStop(1, "rgba(74, 222, 128, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, by, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.arc(b.x, by, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(b.x - 2.5, by - 2.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 7. Void Fissure Vents
    ctx.save();
    for (let i = 0; i < tr.voidVents.length; i++) {
      const v = tr.voidVents[i];
      if (propsImg) {
        if (v.purified) {
          drawPropCell(ctx, propsImg, 3, 3, v.x, v.y, v.r * 1.9, 0.95);
        } else {
          drawPropCell(ctx, propsImg, v.phase === "warn" ? 1 : 0, 3, v.x, v.y, v.r * 1.9, 0.9);
          if (v.phase === "warn") {
            const fillP = 1 - Math.max(0, v.timer) / 1.3;
            ctx.fillStyle = "rgba(192, 132, 252, 0.25)";
            ctx.beginPath();
            ctx.arc(v.x, v.y, v.r * fillP, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(232, 121, 249, 0.92)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        continue;
      }
      if (v.purified) {
        const g = ctx.createRadialGradient(v.x, v.y, 6, v.x, v.y, v.r);
        g.addColorStop(0, "rgba(110, 231, 183, 0.34)");
        g.addColorStop(1, "rgba(52, 211, 153, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(110, 231, 183, 0.55)";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(v.x, v.y, 6, v.x, v.y, v.r);
        g.addColorStop(0, v.phase === "warn" ? "rgba(192, 132, 252, 0.45)" : "rgba(126, 34, 206, 0.28)");
        g.addColorStop(1, "rgba(88, 28, 135, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
        ctx.fill();
        if (v.phase === "warn") {
          const fillP = 1 - Math.max(0, v.timer) / 1.3;
          ctx.fillStyle = "rgba(192, 132, 252, 0.28)";
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.r * fillP, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(232, 121, 249, 0.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(168, 85, 247, 0.5)";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    ctx.restore();

    // 8. Debug Terrain Overlay (toggle with F9, ?terrainDebug=1, or KaiMLBB.ENGINE.toggleTerrainDebug())
    if (tr.debug) {
      ctx.save();
      // Water & Rapids (-28% Spd / + Push) — subtract bridges via evenodd clip so zero water overlay draws on bridge decks
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, active.W, active.H);
      active.bridgeDecks.forEach((bd: Rect2D) => {
        ctx.rect(bd.x1, bd.y1, bd.x2 - bd.x1, bd.y2 - bd.y1);
      });
      if (active.bridgePolys?.length) {
        active.bridgePolys.forEach((poly: Point2D[]) => {
          if (!poly.length) return;
          ctx.moveTo(poly[0][0], poly[0][1]);
          for (let pi = 1; pi < poly.length; pi++) ctx.lineTo(poly[pi][0], poly[pi][1]);
          ctx.closePath();
        });
      }
      ctx.clip("evenodd");
      if (active.dryIslands?.length) {
        ctx.beginPath();
        ctx.rect(0, 0, active.W, active.H);
        active.dryIslands.forEach((isl: { x: number; y: number; r: number }) => {
          ctx.moveTo(isl.x + isl.r, isl.y);
          ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2);
        });
        ctx.clip("evenodd");
      }
      ctx.fillStyle = "rgba(56, 189, 248, 0.34)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      active.waterPolys.forEach((poly: Point2D[]) => {
        tracePoly(ctx, poly);
        ctx.fill();
        ctx.stroke();
      });
      // Rapids (-28% Spd + Push)
      ctx.fillStyle = "rgba(14, 165, 233, 0.48)";
      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 3;
      if (active.rapidsN?.length) { tracePoly(ctx, active.rapidsN); ctx.fill(); ctx.stroke(); }
      if (active.rapidsS?.length) { tracePoly(ctx, active.rapidsS); ctx.fill(); ctx.stroke(); }
      ctx.restore();
      // Mud zones (if present)
      if (active.mudZones?.length) {
        ctx.fillStyle = "rgba(180, 115, 45, 0.38)";
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 2.5;
        active.mudZones.forEach((mz: any) => {
          ctx.beginPath();
          ctx.ellipse(mz.x, mz.y, mz.rx, mz.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
      // Roads (+10% out-of-combat)
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      active.roads.forEach((rd: Rect2D) => {
        ctx.fillRect(rd.x1, rd.y1, rd.x2 - rd.x1, rd.y2 - rd.y1);
        ctx.strokeRect(rd.x1, rd.y1, rd.x2 - rd.x1, rd.y2 - rd.y1);
      });
      if (active.dryIslands?.length) {
        active.dryIslands.forEach((isl: { x: number; y: number; r: number }) => {
          ctx.beginPath();
          ctx.arc(isl.x, isl.y, isl.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
      ctx.setLineDash([]);
      // Bridge Decks & Arched Bridge Polygons (+10% out-of-combat, overrides water)
      ctx.fillStyle = "rgba(253, 224, 71, 0.34)";
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      active.bridgeDecks.forEach((bd: Rect2D) => {
        ctx.fillRect(bd.x1, bd.y1, bd.x2 - bd.x1, bd.y2 - bd.y1);
        ctx.strokeRect(bd.x1, bd.y1, bd.x2 - bd.x1, bd.y2 - bd.y1);
      });
      if (active.bridgePolys?.length) {
        active.bridgePolys.forEach((poly: Point2D[]) => {
          tracePoly(ctx, poly);
          ctx.fill();
          ctx.stroke();
        });
      }
      // Void Bastion (-25% MP regen)
      const vb = active.voidBastion;
      if (vb) {
        ctx.fillStyle = "rgba(168, 85, 247, 0.22)";
        ctx.strokeStyle = "#a855f7";
        ctx.lineWidth = 2.5;
        ctx.fillRect(vb.x1, vb.y1, vb.x2 - vb.x1, vb.y2 - vb.y1);
        ctx.strokeRect(vb.x1, vb.y1, vb.x2 - vb.x1, vb.y2 - vb.y1);
      }
      // Impassable Cliff / Waterfall Boundaries
      if (active.cliffPolys?.length) {
        ctx.fillStyle = "rgba(249, 115, 22, 0.28)";
        ctx.strokeStyle = "#fb923c";
        ctx.lineWidth = 6;
        active.cliffPolys.forEach((poly: Point2D[]) => {
          tracePoly(ctx, poly);
          ctx.fill();
          ctx.stroke();
        });
      }
      // Vaultable Bridge Rails / Segment Obstacles (Red outer + dashed white core)
      ctx.lineCap = "round";
      active.obstacles.forEach((obs: any) => {
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 10;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(obs.x1, obs.y1);
        ctx.lineTo(obs.x2, obs.y2);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(obs.x1, obs.y1);
        ctx.lineTo(obs.x2, obs.y2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      // Citadel Back Wall (fountainWall)
      const fw = active.fountainWall;
      if (fw) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 7;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.moveTo(fw.minX, fw.y1);
        ctx.lineTo(fw.minX, fw.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Solid Map Props & Standing Tower Colliders
      ctx.fillStyle = "rgba(236, 72, 153, 0.22)";
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 3;
      const props = getActiveMapProps(activeMapId);
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const def = PROP_CATALOG[p.kind];
        if (!def || p.solid === false || !def.solid || def.colliderR <= 0) continue;
        const r = def.colliderR * (p.scale || 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const liveTowers = S.towers || [];
      for (let i = 0; i < liveTowers.length; i++) {
        const tw = liveTowers[i];
        if (!tw || tw.hp <= 0) continue;
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Outer World Clamp
      ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
      ctx.lineWidth = 5;
      ctx.setLineDash([18, 12]);
      ctx.strokeRect(60, 85, active.W - 120, active.H - 170);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function renderTerrainDebugLegend(ctx: CanvasRenderingContext2D, vw: number, vh: number) {
    const items: Array<{ color: string; stroke?: string; label: string; dash?: boolean }> = [
      { color: "rgba(56, 189, 248, 0.55)", stroke: "#38bdf8", label: "Water (-28% Spd)" },
      { color: "rgba(14, 165, 233, 0.72)", stroke: "#0ea5e9", label: "Rapids (-28% + Push)" },
      { color: "rgba(253, 224, 71, 0.55)", stroke: "#facc15", label: "Bridge/Road (+10%)" },
      { color: "rgba(168, 85, 247, 0.45)", stroke: "#a855f7", label: "Void (-25% MP)" },
      { color: "#f43f5e", stroke: "#ffffff", label: "Vaultable Bridge Rail (S2)", dash: true },
      { color: "rgba(249, 115, 22, 0.55)", stroke: "#fb923c", label: "Cliff / Waterfall Wall" },
      { color: "#fde047", stroke: "#fde047", label: "Citadel Back Wall", dash: true },
      { color: "rgba(236, 72, 153, 0.45)", stroke: "#f472b6", label: "Solid Tree / Tower" },
    ];
    const padX = 12;
    const padY = 8;
    const boxW = Math.min(vw - 32, 680);
    const cols = boxW >= 540 ? 4 : 2;
    const rows = Math.ceil(items.length / cols);
    const rowH = 20;
    const boxH = padY * 2 + rows * rowH + 18;
    const x0 = Math.max(16, Math.round((vw - boxW) * 0.5));
    const y0 = Math.max(16, vh - boxH - (vh >= 700 ? 156 : 112));
    const colW = (boxW - padX * 2) / cols;

    ctx.save();
    ctx.fillStyle = "rgba(9, 14, 24, 0.84)";
    ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x0, y0, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.fillText("TERRAIN & INVISIBLE WALL DEBUG (F9 to toggle)", x0 + padX, y0 + padY + 7);

    ctx.font = "600 11px system-ui, sans-serif";
    items.forEach((it, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const ix = x0 + padX + c * colW;
      const iy = y0 + padY + 24 + r * rowH;
      if (it.dash) {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix + 16, iy);
        ctx.stroke();
        ctx.strokeStyle = it.stroke || "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix + 16, iy);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = it.color;
        ctx.strokeStyle = it.stroke || it.color;
        ctx.lineWidth = 1.5;
        ctx.fillRect(ix, iy - 5, 16, 10);
        ctx.strokeRect(ix, iy - 5, 16, 10);
      }
      ctx.fillStyle = "#f1f5f9";
      ctx.fillText(it.label, ix + 22, iy);
    });
    ctx.restore();
  }

  function renderTerrainMinimap(miniCtx: CanvasRenderingContext2D | null, S: any, sx: number, sy: number) {
    const tr = S.terrain;
    if (!tr || !miniCtx) return;

    // Ready Dew Fruit Buds
    miniCtx.fillStyle = "#86efac";
    for (let i = 0; i < tr.dewBuds.length; i++) {
      const bud = tr.dewBuds[i];
      if (!bud.ready) continue;
      miniCtx.beginPath();
      miniCtx.arc(bud.x * sx, bud.y * sy, 2.3, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // Active Breeze Pads
    miniCtx.fillStyle = "#34d399";
    for (let i = 0; i < tr.breezePads.length; i++) {
      const pad = tr.breezePads[i];
      if (pad.cd > 0) continue;
      miniCtx.beginPath();
      miniCtx.arc(pad.x * sx, pad.y * sy, 2.1, 0, Math.PI * 2);
      miniCtx.fill();
    }

    // Active River Shrine (cyan diamond)
    const sh = tr.riverShrine;
    if (sh && sh.active) {
      const dx = sh.x * sx, dy = sh.y * sy;
      miniCtx.fillStyle = "#38bdf8";
      miniCtx.beginPath();
      miniCtx.moveTo(dx, dy - 4);
      miniCtx.lineTo(dx + 4, dy);
      miniCtx.lineTo(dx, dy + 4);
      miniCtx.lineTo(dx - 4, dy);
      miniCtx.closePath();
      miniCtx.fill();
    }

    // Void / Purified Vents
    for (let i = 0; i < tr.voidVents.length; i++) {
      const v = tr.voidVents[i];
      miniCtx.fillStyle = v.purified ? "#34d399" : "#a855f7";
      miniCtx.beginPath();
      miniCtx.arc(v.x * sx, v.y * sy, 1.8, 0, Math.PI * 2);
      miniCtx.fill();
    }
  }

  return {
    TERRAIN_PROFILES,
    setActiveMap,
    setActiveFaction,
    getActiveMapId,
    getZone,
    isWaterZone,
    getTerrainEffect,
    resolveObstacles,
    steerAroundObstacles,
    isBlockedByWall,
    getBridgeDeckTargetY,
    createTerrainState,
    popDewBud,
    updateTerrain,
    renderTerrainGround,
    renderTerrainMinimap,
    renderTerrainDebugLegend
  };
})();

export {};
