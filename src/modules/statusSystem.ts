export interface StatusEntry {
  type: string;
  t: number;
  maxT: number;
  stacks: number;
  fromKai: boolean;
  tickCd?: number;
  dps?: number;
  lastX?: number;
  lastY?: number;
}

export interface StatusSystemDeps {
  getState: () => any;
  getCtx: () => CanvasRenderingContext2D;
  getImgs: () => Record<string, HTMLImageElement>;
  TERRAIN: Record<string, any>;
  AUDIO: Record<string, any>;
  t: (key: string) => string;
  addPopup: (x: number, y: number, text: string, color?: string) => void;
  addShockwave: (x: number, y: number, maxR: number, color: string) => void;
  addComicCallout: (x: number, y: number, text: string, fill?: string, stroke?: string, scale?: number) => void;
  triggerSteamReaction: (unit: any) => void;
  getEnemyTargetsInRange: (x: number, y: number, range: number) => any[];
  damageTarget: (tObj: any, rawAmount: number, fromKai?: boolean, sourceType?: string) => void;
  applyDamageToKai: (dmg: number, fromRival?: boolean, attackerRef?: any) => void;
  applyDamageToAllyPartner: (partner: any, dmg: number) => void;
  drawSpriteCell: (
    img: HTMLImageElement | undefined,
    col: number,
    row: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    flipX?: boolean,
    alpha?: number,
    insetPx?: number
  ) => boolean;
}

export function createStatusSystem(deps: StatusSystemDeps) {
  function applyStatus(
    unit: any,
    type: string,
    duration: number,
    dps = 0,
    fromKai = true,
    addStacks = 1
  ): void {
    if (!unit || unit.hp <= 0) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    if (!Number.isFinite(dps)) dps = 0;
    if (!unit.statuses) unit.statuses = {};
    const S = deps.getState();

    // Reaction: Burn in Water -> Scalding Steam Cloud Blind (4.5s per-unit ICD)
    if (type === "burn" && deps.TERRAIN && deps.TERRAIN.isWaterZone(unit.terrainZone)) {
      const nowT = (S && typeof S.time === "number") ? S.time : 0;
      if (!unit._steamNextT || nowT >= unit._steamNextT) {
        unit._steamNextT = nowT + 4.5;
        deps.triggerSteamReaction(unit);
        return;
      }
    }
    if (type === "freeze") {
      if ((unit.freezeImmuneTimer || 0) > 0) return;
      delete unit.statuses.chill;
      unit.statuses.freeze = {
        type: "freeze",
        t: Math.max(unit.statuses.freeze ? unit.statuses.freeze.t : 0, duration || 1.15),
        maxT: duration || 1.15,
        stacks: 1,
        fromKai,
      };
      S.elemBursts.push({ x: unit.x, y: unit.y, row: 0, colOverride: 0, rot: 0, size: 112, life: 0.45, maxLife: 0.45 });
      deps.addPopup(unit.x, unit.y - 52, deps.t("popFrozen"), "#7dd3fc");
      deps.AUDIO.sfx("freeze");
      return;
    }
    if (type === "silence") {
      unit.statuses.silence = {
        type: "silence",
        t: Math.max(unit.statuses.silence ? unit.statuses.silence.t : 0, duration || 1.0),
        maxT: duration || 1.0,
        stacks: 1,
        fromKai,
      };
      deps.AUDIO.sfx("silence");
      return;
    }
    if (type === "chrono") {
      const was = Boolean(unit.statuses.chrono);
      unit.statuses.chrono = {
        type: "chrono",
        t: Math.max(was ? unit.statuses.chrono.t : 0, duration || 3.5),
        maxT: duration || 3.5,
        stacks: 1,
        fromKai,
      };
      if (!was) deps.AUDIO.sfx("chrono_drag");
      return;
    }
    if (type === "shred" || type === "blind") {
      unit.statuses[type] = {
        type,
        t: Math.max(unit.statuses[type] ? unit.statuses[type].t : 0, duration || 3.5),
        maxT: duration || 3.5,
        stacks: 1,
        fromKai,
      };
      return;
    }

    const cur: StatusEntry | undefined = unit.statuses[type];
    const stacks = cur ? Math.min(3, cur.stacks + addStacks) : Math.min(3, addStacks);
    // Reaction: Chill + Water OR 3x Chill -> Deep Freeze
    if (type === "chill") {
      const inWater = deps.TERRAIN && deps.TERRAIN.isWaterZone(unit.terrainZone);
      if (!unit.statuses.freeze && (unit.freezeImmuneTimer || 0) <= 0 && (stacks >= 3 || inWater)) {
        applyStatus(unit, "freeze", 1.15, 0, fromKai, 1);
        return;
      }
      unit.statuses.chill = {
        type: "chill",
        t: Math.max(cur ? cur.t : 0, duration || 3.5),
        maxT: duration || 3.5,
        stacks,
        fromKai,
      };
      return;
    }

    unit.statuses[type] = {
      type,
      t: Math.max(cur ? cur.t : 0, duration),
      maxT: duration,
      tickCd: cur ? cur.tickCd : 0.45,
      dps: Math.max(cur ? (cur.dps || 0) : 0, dps),
      stacks,
      fromKai,
      lastX: cur ? cur.lastX : unit.x,
      lastY: cur ? cur.lastY : unit.y,
    };

    // Reaction: Poison + Burn -> Spore Bloom Detonation
    if (
      ((type === "burn" && unit.statuses.poison) || (type === "poison" && unit.statuses.burn)) &&
      (unit.reactionCd || 0) <= 0
    ) {
      unit.reactionCd = 2.4;
      unit.statuses.poison.stacks -= 1;
      unit.statuses.burn.stacks -= 1;
      if (unit.statuses.poison.stacks <= 0) delete unit.statuses.poison;
      if (unit.statuses.burn.stacks <= 0) delete unit.statuses.burn;
      const baseAtk = fromKai ? (S.kai?.atk || 65) : (S.rival?.atk || 65);
      const boomDmg = Math.max(1, Math.round((Number.isFinite(baseAtk) ? baseAtk : 65) * 0.95));
      S.statusBursts.push({ x: unit.x, y: unit.y, row: 0, size: 145, life: 0.46, maxLife: 0.46 });
      S.vfxBursts.push({ x: unit.x, y: unit.y, row: 2, rot: 0, size: 155, life: 0.42, maxLife: 0.42 });
      deps.addShockwave(unit.x, unit.y, 135, "#a3e635");
      deps.addComicCallout(unit.x, unit.y - 68, deps.t("comicSporeBoom"), "#a3e635", "#14532d", 1.15);
      deps.AUDIO.sfx("spore_detonate");
      if (fromKai) {
        deps.getEnemyTargetsInRange(unit.x, unit.y, 135).forEach((tObj: any) =>
          deps.damageTarget(tObj, boomDmg, true, "skill")
        );
      } else if (S.kai && S.kai.hp > 0 && (S.kai.respawnTimer || 0) <= 0 && Math.hypot(S.kai.x - unit.x, S.kai.y - unit.y) <= 135 && !(deps.TERRAIN && typeof deps.TERRAIN.isBlockedByWall === "function" && deps.TERRAIN.isBlockedByWall(unit.x, unit.y, S.kai.x, S.kai.y))) {
        deps.applyDamageToKai(boomDmg, true);
      }
    }
  }

  function cleanseStatuses(unit: any): boolean {
    if (!unit || !unit.statuses) return false;
    const keys = Object.keys(unit.statuses);
    if (!keys.length) return false;
    unit.statuses = {};
    const S = deps.getState();
    S.statusBursts.push({ x: unit.x, y: unit.y, row: 3, life: 0.48, maxLife: 0.48, size: 96 });
    deps.addPopup(unit.x, unit.y - 52, deps.t("statusCleansed"), "#67e8f9");
    return true;
  }

  function updateUnitStatuses(unit: any, dt: number, unitKind: string): void {
    if (!Number.isFinite(dt) || dt <= 0 || !unit || !unit.statuses || unit.hp <= 0) return;
    unit.freezeImmuneTimer = Math.max(0, (unit.freezeImmuneTimer || 0) - dt);
    unit.reactionCd = Math.max(0, (unit.reactionCd || 0) - dt);
    for (const type in unit.statuses) {
      if (!Object.prototype.hasOwnProperty.call(unit.statuses, type)) continue;
      const st: StatusEntry = unit.statuses[type];
      st.t -= dt;
      if (type === "poison" || type === "burn" || type === "bleed") {
        st.tickCd = (st.tickCd ?? 0.45) - dt;
        if (st.tickCd <= 0) {
          st.tickCd = 0.65;
          let tickDmg = (st.dps || 0) * 0.65 * (1 + (st.stacks - 1) * 0.25);
          if (type === "burn") {
            tickDmg += Math.min((unit.maxHp || 400) * 0.015, 55);
          } else if (type === "bleed") {
            const moved = Math.hypot((unit.x || 0) - (st.lastX ?? unit.x), (unit.y || 0) - (st.lastY ?? unit.y));
            if (moved > 14) tickDmg *= 1.5;
          }
          st.lastX = unit.x;
          st.lastY = unit.y;
          const dmg = Math.max(4, Math.round(Number.isFinite(tickDmg) ? tickDmg : 4));
          const icon = type === "poison" ? "☠" : type === "burn" ? "🔥" : "🩸";
          const col = type === "poison" ? "#4ade80" : type === "burn" ? "#fb923c" : "#fb7185";
          if (unitKind === "kai") {
            deps.applyDamageToKai(dmg);
            deps.addPopup(unit.x + (Math.random() - 0.5) * 18, unit.y - 42, `-${dmg} ${icon}`, col);
          } else if (unitKind === "partner") {
            deps.applyDamageToAllyPartner(unit, dmg);
          } else {
            deps.damageTarget({ type: unitKind, ref: unit }, dmg, st.fromKai, "skill");
            deps.addPopup(unit.x + (Math.random() - 0.5) * 18, unit.y - 38, `${dmg} ${icon}`, col);
          }
          if (unit.hp <= 0) return;
        }
      }
      if (st.t <= 0) {
        if (type === "freeze") unit.freezeImmuneTimer = 4.5;
        delete unit.statuses[type];
      }
    }
  }

  function renderUnitStatuses(unit: any, x: number, y: number, size: number): void {
    if (!unit || !unit.statuses) return;
    const keys = Object.keys(unit.statuses);
    if (!keys.length) return;
    const S = deps.getState();
    const ctx = deps.getCtx();
    const IMGS = deps.getImgs();
    const rowMap: Record<string, number> = { poison: 0, burn: 1, bleed: 2 };
    if (IMGS.statusVfx && IMGS.statusVfx.complete && IMGS.statusVfx.naturalWidth > 0) {
      keys.forEach((type, idx) => {
        const row = rowMap[type];
        if (row === undefined) return;
        const frame = Math.floor(S.time * 7 + idx * 2) % 4;
        const ox = (idx - (keys.length - 1) / 2) * 18;
        deps.drawSpriteCell(IMGS.statusVfx, frame, row, x + ox, y - 4, size, size, false, 0.9);
      });
    }
    if (unit.statuses.chrono && IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      ctx.save();
      ctx.translate(x, y + 6);
      ctx.rotate(S.time * 1.4);
      deps.drawSpriteCell(IMGS.elemVfx, 0, 1, 0, 0, size * 0.92, size * 0.92, false, 0.62);
      ctx.restore();
    }
    if (unit.statuses.silence && IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      const sFrame = Math.floor(S.time * 7) % 4;
      deps.drawSpriteCell(IMGS.voidVfx, sFrame, 2, x, y - 6, size * 0.95, size * 0.95, false, 0.78);
    }
    if (unit.statuses.freeze) {
      if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
        deps.drawSpriteCell(IMGS.elemVfx, 0, 0, x, y - 6, size * 1.05, size * 1.05, false, 0.78);
      }
      ctx.save();
      ctx.translate(x, y - 6);
      const rx = size * 0.46;
      const ry = size * 0.52;
      const mistGrad = ctx.createRadialGradient(0, 6, rx * 0.25, 0, 6, rx * 1.55);
      mistGrad.addColorStop(0, "rgba(224, 242, 254, 0.28)");
      mistGrad.addColorStop(0.6, "rgba(125, 211, 252, 0.14)");
      mistGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.arc(0, 6, rx * 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const iceGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      iceGrad.addColorStop(0, "rgba(224, 242, 254, 0.44)");
      iceGrad.addColorStop(0.5, "rgba(125, 211, 252, 0.28)");
      iceGrad.addColorStop(1, "rgba(56, 189, 248, 0.42)");
      ctx.fillStyle = iceGrad;
      ctx.fill();
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-rx * 0.55, -ry * 0.35);
      ctx.lineTo(rx * 0.15, -ry * 0.72);
      ctx.lineTo(rx * 0.45, -ry * 0.1);
      ctx.lineTo(-rx * 0.25, ry * 0.35);
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 255, 255, 0.26)";
      ctx.fill();
      for (let w = 0; w < 3; w++) {
        const phase = (S.time * 0.9 + w * 0.37) % 1;
        const wx = Math.sin(S.time * 2.1 + w * 2.2) * (rx * 0.75);
        const wy = ry * 0.4 - phase * (ry * 1.35);
        ctx.fillStyle = `rgba(224, 242, 254, ${(1 - phase) * 0.34})`;
        ctx.beginPath();
        ctx.arc(wx, wy, 5 + phase * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    const badgeMap: Record<string, [string, string]> = {
      poison: ["☠", "#4ade80"],
      burn: ["🔥", "#fb923c"],
      bleed: ["🩸", "#fb7185"],
      chill: ["❄", "#7dd3fc"],
      freeze: ["🧊", "#e0f2fe"],
      chrono: ["⏳", "#fbbf24"],
      silence: ["🔇", "#e9d5ff"],
      shred: ["🛡", "#fca5a5"],
      blind: ["💨", "#bae6fd"],
    };
    ctx.save();
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    keys.forEach((type, idx) => {
      const [ico, col] = badgeMap[type] || ["•", "#fff"];
      const bx = x + (idx - (keys.length - 1) / 2) * 20;
      ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      ctx.beginPath();
      ctx.arc(bx, y - size * 0.72, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.fillText(ico, bx, y - size * 0.72 + 3.5);
    });
    ctx.restore();
  }

  return { applyStatus, cleanseStatuses, updateUnitStatuses, renderUnitStatuses };
}
