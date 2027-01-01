/**
 * Loadout Skills Canvas 2D VFX Renderer (v8.61.2)
 */
import { getFrostMistStamp } from "../render/renderStamps";
import { SKILL_PLUGIN_HOOKS } from "./skillCatalog";
function drawVfxAtlasCell(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLImageElement | undefined,
  col: number,
  row: number,
  x: number,
  y: number,
  size: number,
  rot: number,
  alpha: number,
  additive = false
): void {
  if (!atlas || !atlas.complete || !atlas.naturalWidth) return;
  const cw = atlas.naturalWidth / 3;
  const ch = atlas.naturalHeight / 2;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (additive) ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(atlas, col * cw, row * ch, cw, ch, -size / 2, -size / 2, size, size);
  ctx.restore();
}

/**
 * Renders all painted SKILL_LAB_VFX_ATLAS.webp effects, Portal Recall circle,
 * and drifting frost mist clouds in world coordinates.
 */
export function drawLoadoutSkillsVfx(
  ctx: CanvasRenderingContext2D,
  S: any,
  IMGS: Record<string, HTMLImageElement | undefined>
): void {
  if (!S) return;
  const atlas = IMGS.skillLabVfxAtlas;

  // 1. Sacred Lotus Mandala / Void Meteors
  if (Array.isArray(S.dojoMeteors)) {
    for (const m of S.dojoMeteors) {
      if ((m.delay || 0) > 0) continue;
      if (m.kind === "lotus") {
        const p = m.age / m.dur;
        const alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.55) / 0.45);
        drawVfxAtlasCell(ctx, atlas, 0, 1, m.x, m.y, 265 + Math.sin(m.age * 5) * 10, m.age * 0.55, alpha * 0.92, true);
      } else {
        const imp = m.impactAt || 0.46;
        if (m.age < imp) {
          const p = m.age / imp;
          // Target ground telegraph ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(m.x, m.y, 82 * (0.4 + p * 0.6), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.35 + p * 0.55})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
          // Falling painted Void Meteor
          const dropY = m.y - (1 - p) * 260;
          const dropX = m.x + (1 - p) * 95;
          drawVfxAtlasCell(ctx, atlas, 1, 1, dropX, dropY, 128 + p * 26, -0.45, 0.96, false);
        } else {
          const p = (m.age - imp) / Math.max(0.01, m.dur - imp);
          drawVfxAtlasCell(ctx, atlas, 1, 1, m.x, m.y, 178 + p * 44, p * 0.8, (1 - p) * 0.92, true);
        }
      }
    }
  }

  // 2. Crystal Fissure Glacial Walls (2, 0)
  if (Array.isArray(S.dojoFissures)) {
    for (const f of S.dojoFissures) {
      if (f.delay > 0) continue;
      const p = f.age / f.dur;
      const pop = p < 0.08 ? p / 0.08 : 1;
      const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
      drawVfxAtlasCell(ctx, atlas, 2, 0, f.x, f.y - 8, 92 * (f.scale || 1) * pop, 0, fade * 0.95, false);
    }
  }

  // 3. Impale Molten Obsidian Spires (1, 0)
  if (Array.isArray(S.dojoSpikes)) {
    for (const sp of S.dojoSpikes) {
      if (sp.delay > 0) continue;
      const p = sp.age / sp.dur;
      const pop = p < 0.14 ? p / 0.14 : 1;
      const fade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
      drawVfxAtlasCell(ctx, atlas, 1, 0, sp.x, sp.y - 12 * pop, 94 * (sp.scale || 1) * pop, 0, fade * 0.95, false);
    }
  }

  // 4. Bladestorm Jade-Gold Cyclone around Kai (0, 0)
  if (S.dojoBladestorm && S.kai) {
    const bs = S.dojoBladestorm;
    const fade = Math.min(1, bs.timer / 0.35);
    drawVfxAtlasCell(ctx, atlas, 0, 0, S.kai.x, S.kai.y, bs.radius * 2.05, bs.spin, fade * 0.88, true);
    drawVfxAtlasCell(ctx, atlas, 0, 0, S.kai.x, S.kai.y, bs.radius * 1.55, -bs.spin * 1.3, fade * 0.55, true);
  }

  // 5. Shadow Zigzag Phantom Ghosts + Painted Twin-Katana X-Slashes (2, 1)
  if (Array.isArray(S.dojoKaiGhosts)) {
    for (const g of S.dojoKaiGhosts) {
      const a = Math.max(0, g.life / Math.max(0.01, g.maxLife));
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = "#c084fc";
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 * (1 + (1 - a) * 0.3), 34 * (1 + (1 - a) * 0.2), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (Array.isArray(S.dojoSlashes)) {
    for (const sl of S.dojoSlashes) {
      const p = sl.age / sl.dur;
      drawVfxAtlasCell(ctx, atlas, 2, 1, sl.x, sl.y, (sl.size || 118) * (0.85 + p * 0.35), sl.rot || 0, (1 - p) * 0.96, true);
    }
  }

  // 6. Drifting Cold Frost Mist Clouds (Crystal Fissure & Frozen after-effect — pre-baked stamp)
  if (Array.isArray(S.dojoMistClouds) && S.dojoMistClouds.length > 0) {
    const mistStamp = getFrostMistStamp();
    ctx.save();
    for (let i = 0; i < S.dojoMistClouds.length; i++) {
      const mc = S.dojoMistClouds[i];
      const p = mc.age / mc.dur;
      const alpha = (p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8)) * 0.42;
      if (alpha <= 0.005) continue;
      const rad = mc.r * (0.85 + p * 0.55);
      if (mistStamp) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(mistStamp, mc.x - rad, mc.y - rad, rad * 2, rad * 2);
      } else {
        const grad = ctx.createRadialGradient(mc.x, mc.y, 2, mc.x, mc.y, rad);
        grad.addColorStop(0, `rgba(224, 242, 254, ${alpha})`);
        grad.addColorStop(0.55, `rgba(125, 211, 252, ${alpha * 0.55})`);
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mc.x, mc.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 7. Portal Recall Kindness Spell Ring around Hero Kai
  if (S.kai && (S.kai.portalRecallTimer || 0) > 0) {
    const k = S.kai;
    const pct = Math.max(0, Math.min(1, 1 - k.portalRecallTimer / 2.2));
    const col = S.playerFaction === "void" ? "#c084fc" : "#38bdf8";
    ctx.save();
    ctx.translate(k.x, k.y + 8);
    // Glowing outer portal ring
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Progress arc
    ctx.beginPath();
    ctx.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();
    // Rotating inner rune diamond
    ctx.rotate((S.time || 0) * 3.4);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();
  }

  // 8. Plug-and-play Skill Registry v2 custom draw hooks
  for (const id in SKILL_PLUGIN_HOOKS) {
    const drawFn = SKILL_PLUGIN_HOOKS[id]?.draw;
    if (drawFn) drawFn(ctx, S, IMGS);
  }
}
