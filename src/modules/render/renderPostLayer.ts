/**
 * Post-DrawList World Overlay Renderer (Z=4.5..7, v8.61.0)
 * Renders always-on-top structure HP bars, afterimages, slashes, Chain Lightning,
 * Loadout VFX, elemental/void/skill bursts, projectiles, biome lantern/wisp blooms,
 * popups, comic callouts, and WC3 mouse world indicators.
 */
import type { TowerUnit } from "../engineTypes";
import { drawChainLightningArcs } from "../chainLightning";
import { drawLoadoutSkillsVfx } from "../loadoutSkills";
import { renderTieredS1Overlay } from "../heroChoreography";
import { isMouseTargetAlive } from "../mouseControls";
import { getProjGlowStamp, getSoftBloomStamp } from "./renderStamps";

export interface PostLayerRenderContext {
  ctx: CanvasRenderingContext2D;
  deps: any;
  IMGS: Record<string, HTMLImageElement>;
  COMBAT: Record<string, any> | null;
  curMapForCitadel: string;
  citadelLayout: any;
  hasAllyMinionNear: (x: number, y: number, dist?: number) => boolean;
  inView: (x: number, y: number, pad?: number) => boolean;
  drawSpriteCell: (img: HTMLImageElement | undefined, col: number, row: number, dx: number, dy: number, dw: number, dh: number, flipX?: boolean, alpha?: number, insetPx?: number, rot?: number) => void;
  drawCanvasHpBar: (x: number, y: number, w: number, h: number, ratio: number, fill: string, border: string, r?: number) => void;
}

export function renderPostDrawListLayer(rc: PostLayerRenderContext): void {
  const { ctx, deps, IMGS, COMBAT, curMapForCitadel, citadelLayout, hasAllyMinionNear, inView, drawSpriteCell, drawCanvasHpBar } = rc;
    // Z=4.5: Always-on-top Canvas 2D Structure HP Bars & Tower Tier Labels (never occluded by towers/props/Pixi layer)
    const stStruct = deps.getState()!;
    const _isVoidBars = stStruct.playerFaction === "void";
    const hObjTop = stStruct.heart;
    if (hObjTop && hObjTop.hp > 0 && inView(hObjTop.x, hObjTop.y - 104, 140)) {
      const heartLockedTop = stStruct.towers.some((t2: TowerUnit) => t2.team === "ally" && t2.hp > 0);
      drawCanvasHpBar(
        hObjTop.x,
        hObjTop.y - 104,
        114,
        10,
        hObjTop.hp / Math.max(1, hObjTop.maxHp),
        _isVoidBars ? (heartLockedTop ? "#c084fc" : "#a855f7") : (heartLockedTop ? "#34d399" : "#10b981"),
        heartLockedTop ? (_isVoidBars ? "#d8b4fe" : "#6ee7b7") : "rgba(8, 15, 12, 0.94)",
        4
      );
    }
    const rObjTop = stStruct.rift;
    if (rObjTop && rObjTop.hp > 0 && inView(rObjTop.x, rObjTop.y - 118, 140)) {
      const riftLockedTop = stStruct.towers.some((t2: TowerUnit) => t2.team === "enemy" && t2.hp > 0);
      drawCanvasHpBar(
        rObjTop.x,
        rObjTop.y - 118,
        118,
        10,
        rObjTop.hp / Math.max(1, rObjTop.maxHp),
        riftLockedTop ? "#38bdf8" : (_isVoidBars ? "#10b981" : "#a855f7"),
        riftLockedTop ? "#38bdf8" : "rgba(8, 15, 12, 0.94)",
        4
      );
    }
    stStruct.towers.forEach((tw: TowerUnit) => {
      if (tw.hp <= 0 || !inView(tw.x, tw.y - 166, 150)) return;
      const shielded = tw.team === "enemy" && !hasAllyMinionNear(tw.x, tw.y, 315);
      const anyOuterDown = stStruct.towers.some((ot: TowerUnit) => ot.team === tw.team && !ot.requires && ot.hp <= 0);
      const twLv = (tw as any).tier === 3 || (Boolean(tw.requires) && anyOuterDown) ? 3 : (tw.requires ? 2 : 1);
      drawCanvasHpBar(
        tw.x,
        tw.y - 164,
        92,
        10,
        tw.hp / Math.max(1, tw.maxHp),
        tw.team === "ally" ? "#34d399" : "#f43f5e",
        shielded ? "#38bdf8" : "rgba(8, 15, 12, 0.94)",
        4
      );
      const lbl = twLv === 3 ? "Lv.3 🔦" : (twLv === 2 ? "Lv.2 ⚡" : "Lv.1 🔥");
      ctx.save();
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(8, 15, 12, 0.92)";
      ctx.strokeText(lbl, tw.x, tw.y - 170);
      ctx.fillStyle = twLv === 3 ? "#7dd3fc" : (twLv === 2 ? "#fde047" : "#fdba74");
      ctx.fillText(lbl, tw.x, tw.y - 170);
      ctx.restore();
    });

    // Z=4.8: Golden Petal & Void Dash Afterimages + Animated Cleanse Bursts
    deps.getState()!.afterimages.forEach((ai: any) => {
      const a = Math.max(0, (ai.life / ai.maxLife) * 0.45);
      const st = deps.getState()!;
      if (ai.kind === "kai") {
        const kSt = st.kai;
        const kItems = (kSt.items && kSt.items.length) || 0;
        const kT = (kItems >= 4 || kSt.level >= 8) ? 3 : ((kItems >= 2 || kSt.level >= 4) ? 2 : 1);
        const baseK = kSt.imgKey || "kai";
        const kKey = kT === 3 ? `${baseK}T3` : (kT === 2 ? `${baseK}T2` : baseK);
        const hi = (IMGS[kKey] && IMGS[kKey].complete && IMGS[kKey].naturalWidth > 0) ? IMGS[kKey] : (IMGS[baseK] || IMGS.kai);
        const kIsNativeLeft = (baseK === "bugKing" || baseK === "bugKingCaped") && hi === IMGS[baseK];
        drawSpriteCell(hi, 1, 1, ai.x, ai.y - 6, 76, 76, kIsNativeLeft ? (ai.facing > 0) : (ai.facing < 0), a);
      } else if (ai.kind === "parallel" && IMGS[ai.imgKey]) {
        const pr = (st.parallelRivals || []).find((r: any) => r && r.imgKey === ai.imgKey);
        const prRelics = pr && pr.relics ? pr.relics.length : 0;
        const prT = pr ? ((prRelics >= 4 || pr.level >= 8) ? 3 : ((prRelics >= 2 || pr.level >= 4) ? 2 : 1)) : 1;
        const prKey = prT === 3 ? `${ai.imgKey}T3` : (prT === 2 ? `${ai.imgKey}T2` : ai.imgKey);
        const pImg = (IMGS[prKey] && IMGS[prKey].complete && IMGS[prKey].naturalWidth > 0) ? IMGS[prKey] : IMGS[ai.imgKey];
        const pUp = pImg !== IMGS[ai.imgKey];
        const pFlip = (!pUp && pr && pr.nativeFacing === -1) ? (ai.facing > 0) : (ai.facing < 0);
        drawSpriteCell(pImg, 2, 2, ai.x, ai.y - 8, 92, 92, pFlip, a);
      } else {
        const rvSt = st.rival;
        const rvIsSanctuary = Boolean((rvSt as any).isSanctuaryHero);
        const rvBase = rvIsSanctuary ? (rvSt.imgKey || "kai") : "bugKing";
        const rvT = (rvSt.relics.length >= 4 || rvSt.level >= 8) ? 3 : ((rvSt.relics.length >= 2 || rvSt.level >= 4) ? 2 : 1);
        const rvKey = rvT === 3 ? `${rvBase}T3` : (rvT === 2 ? `${rvBase}T2` : rvBase);
        const rvImg = (IMGS[rvKey] && IMGS[rvKey].complete && IMGS[rvKey].naturalWidth > 0) ? IMGS[rvKey] : (IMGS[rvBase] || (rvIsSanctuary ? IMGS.kai : IMGS.bugKing));
        const rvFlip = rvIsSanctuary ? (ai.facing < 0) : (ai.facing > 0);
        drawSpriteCell(rvImg, 1, rvIsSanctuary ? 1 : (rvImg !== IMGS.bugKing ? 1 : 0), ai.x, ai.y - 8, 92, 92, rvFlip, a);
      }
    });
    deps.getState()!.statusBursts.forEach((sb: any) => {
      if (IMGS.statusVfx && IMGS.statusVfx.complete && IMGS.statusVfx.naturalWidth > 0) {
        const frame = Math.min(3, Math.floor((1 - sb.life / sb.maxLife) * 4));
        drawSpriteCell(IMGS.statusVfx, frame, sb.row, sb.x, sb.y - 6, sb.size, sb.size, false, Math.min(1, sb.life / sb.maxLife * 1.4));
      }
    });

    // Z=5: Glowing 3-Hit Melee Crescent Purification Slashes
    deps.getState()!.slashes.forEach((sl: any) => {
      if (COMBAT) { COMBAT.renderMeleeSlash(ctx, sl, IMGS); return; }
      const tProg = 1 - sl.life / sl.maxLife;
      const alpha = Math.max(0, sl.life / sl.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.translate(sl.x, sl.y);
      ctx.beginPath();
      ctx.arc(0, 0, sl.reach * (0.76 + tProg * 0.24), sl.ang - sl.halfArc, sl.ang + sl.halfArc);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.empowered ? 16 * alpha : 10 * alpha;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    });

    // Z=4.85: Chain Lightning Multi-Bounce Arcs (v8.55.0)
    const _clState: any = deps.getState();
    if (_clState) {
      drawLoadoutSkillsVfx(ctx, _clState, IMGS);
      if (Array.isArray(_clState.chainLightningArcs) && _clState.chainLightningArcs.length > 0) {
        drawChainLightningArcs(ctx, _clState.chainLightningArcs, _clState.time);
      }
    }

    // Z=4.9: Bespoke Elemental Boss & Terrain VFX (CUSTOM_26_Elemental_Boss_VFX_4x4.webp)
    if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      deps.getState()!.elemBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.elemVfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=4.9: Bespoke Animated Bug King Void VFX (CUSTOM_20_BugKing_Void_VFX_4x4.webp, zero shadowBlur!)
    if (IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      deps.getState()!.voidBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.voidVfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=4.9: Bespoke Animated Skill VFX Bursts (CUSTOM_06_Purification_VFX_Z7_4x4.webp, zero shadowBlur!)
    if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
      deps.getState()!.vfxBursts.forEach((vb: any) => {
        const maxL = Math.max(0.01, vb.maxLife || 0.01);
        const prog = 1 - Math.max(0, vb.life) / maxL;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, Math.max(0, (vb.life / maxL) * 1.45));
        const sz = Math.min(vb.size || 64, 340);
        drawSpriteCell(IMGS.vfx, frame, vb.row, vb.x, vb.y, sz, sz, false, alpha, 0, vb.rot || 0);
      });
    }

    // Z=5..7: Bespoke S1 Golden Petal Comet + Optical Glow Projectiles
    deps.getState()!.projectiles.forEach((p: any) => {
      if (!inView(p.x, p.y, Math.max(90, (p.r || 12) * 3))) return;
      if ((p.heroStyle === "sage" || p.heroStyle === "sunpetal") && IMGS.companionProjectiles && IMGS.companionProjectiles.complete && IMGS.companionProjectiles.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const tP = deps.getState()!.time;
        const pTier = p.heroTier || (p.skillSlot === "s1" ? 2 : 1);
        const isHigh = pTier >= 3 || (p.skillSlot === "s1" && pTier >= 2);
        const qCol = isHigh ? 1 : 0;
        const qRow = p.heroStyle === "sage" ? 0 : 1;
        const baseSz = p.heroStyle === "sunpetal"
          ? (p.isBasic ? 54 : 68)
          : (p.isBasic ? 44 : 58);
        const drawSz = Math.round(baseSz * (pTier >= 3 ? 1.18 : (pTier >= 2 ? 1.08 : 1.0)));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = p.heroStyle === "sage" ? "#f472b6" : "#fb923c";
        ctx.beginPath();
        ctx.ellipse(-drawSz * 0.26, 0, drawSz * 0.42, drawSz * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.98;
        const pulse = 1 + Math.sin(tP * 22 + p.x * 0.05) * 0.04;
        ctx.scale(pulse, pulse);
        const _cpW = IMGS.companionProjectiles.naturalWidth / 2;
        const _cpH = IMGS.companionProjectiles.naturalHeight / 2;
        ctx.drawImage(IMGS.companionProjectiles, qCol * _cpW, qRow * _cpH, _cpW, _cpH, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
        ctx.restore();
        return;
      }
      // v8.35.0: Painted Signature Projectiles for all 7 Bug Kings (CUSTOM_23B & CUSTOM_23C)
      if (p.kingProjStyle) {
        const bkMap: Record<string, { atlas: "A" | "B"; col: number; row: number; wake: string; baseSz: number; spin?: boolean }> = {
          frost:         { atlas: "A", col: 0, row: 0, wake: "#38bdf8", baseSz: 56 },
          clockwork:     { atlas: "A", col: 1, row: 0, wake: "#10b981", baseSz: 54, spin: true },
          solar:         { atlas: "A", col: 0, row: 1, wake: "#f97316", baseSz: 58 },
          phantom:       { atlas: "A", col: 1, row: 1, wake: "#d946ef", baseSz: 52 },
          void:          { atlas: "A", col: 1, row: 1, wake: "#c084fc", baseSz: 50 },
          venom:         { atlas: "B", col: 0, row: 0, wake: "#84cc16", baseSz: 54 },
          storm:         { atlas: "B", col: 1, row: 0, wake: "#eab308", baseSz: 60 },
          void_s1:       { atlas: "B", col: 0, row: 1, wake: "#4ade80", baseSz: 56 },
          clockwork_ult: { atlas: "B", col: 1, row: 1, wake: "#34d399", baseSz: 68 },
        };
        const spec = bkMap[p.kingProjStyle];
        const bkAtlas = spec ? (spec.atlas === "A" ? IMGS.bugKingProjectilesA : IMGS.bugKingProjectilesB) : null;
        if (spec && bkAtlas && bkAtlas.complete && bkAtlas.naturalWidth > 0) {
          const ang = Math.atan2(p.vy, p.vx);
          const tP = deps.getState()!.time;
          const kTier = p.kingTier || 1;
          const drawSz = Math.round(spec.baseSz * (kTier >= 3 ? 1.22 : (kTier >= 2 ? 1.10 : 1.0)));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.30;
          ctx.fillStyle = spec.wake;
          ctx.beginPath();
          ctx.ellipse(-drawSz * 0.24, 0, drawSz * 0.44, drawSz * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.98;
          if (spec.spin) ctx.rotate(tP * 11.5);
          const pulse = 1 + Math.sin(tP * 24 + p.x * 0.05) * 0.045;
          ctx.scale(pulse, pulse);
          const cellW = Math.max(1, Math.floor(bkAtlas.naturalWidth / 2));
          const cellH = Math.max(1, Math.floor(bkAtlas.naturalHeight / 2));
          ctx.drawImage(bkAtlas, spec.col * cellW, spec.row * cellH, cellW, cellH, -drawSz / 2, -drawSz / 2, drawSz, drawSz);
          ctx.restore();
          return;
        }
      }
      if (p.skillSlot === "s1") {
        const ang = Math.atan2(p.vy, p.vx);
        const tP = deps.getState()!.time;
        if (p.heroStyle === "sage") {
          // Sage Lin: Luminous Jade Lotus Orb with 4 Orbiting Petals + Turquoise Wake
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.fillStyle = "rgba(45, 212, 191, 0.28)";
          ctx.beginPath(); ctx.ellipse(-18, 0, p.r * 1.9, p.r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
          ctx.rotate(tP * 7.5);
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = "rgba(110, 231, 183, 0.88)";
            ctx.beginPath(); ctx.ellipse(p.r * 0.78, 0, p.r * 0.58, p.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = "#ecfdf5";
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          return;
        }
        if (p.heroStyle === "ironwood") {
          // Ironwood: Heavy Golden-Bamboo Shield Crescent Shockwave
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
          ctx.lineWidth = 14;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(-10, 0, p.r * 1.18, -1.05, 1.05); ctx.stroke();
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(-6, 0, p.r * 1.15, -1.0, 1.0); ctx.stroke();
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(-14, 0, p.r * 0.85, -0.85, 0.85); ctx.stroke();
          ctx.restore();
          return;
        }
        if (p.heroStyle === "sunpetal") {
          // Sunpetal: Razor-Sharp Dawnstar Solar-Rose Arrow + Golden Ribbon Trail
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.strokeStyle = "rgba(251, 113, 133, 0.42)";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(-p.r * 3.1, 0); ctx.lineTo(p.r * 0.6, 0); ctx.stroke();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-p.r * 2.2, 0); ctx.lineTo(p.r * 0.9, 0); ctx.stroke();
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.moveTo(p.r * 1.5, 0); ctx.lineTo(p.r * 0.2, -p.r * 0.55); ctx.lineTo(p.r * 0.5, 0); ctx.lineTo(p.r * 0.2, p.r * 0.55);
          ctx.closePath(); ctx.fill();
          ctx.restore();
          return;
        }
        if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
          const frame = Math.floor(tP * 12) % 3;
          const tierBoost = p.heroTier === 3 ? 1.24 : (p.heroTier === 2 ? 1.12 : 1.0);
          const drawSz = Math.round(p.r * 3.6 * tierBoost);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          drawSpriteCell(IMGS.vfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.96);
          ctx.restore();
          renderTieredS1Overlay(ctx, p, tP);
          return;
        }
      }
      if (p.elemRow !== undefined && IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const drawSz = Math.round(p.r * 4.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.elemVfx, 1, p.elemRow, 0, 0, drawSz, drawSz, false, 0.96);
        ctx.restore();
        return;
      }
      if (p.fromRival && IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const frame = Math.floor(deps.getState()!.time * 12) % 3;
        const drawSz = Math.round(p.r * 4.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.voidVfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.95);
        ctx.restore();
        return;
      }
      if (p.towerShotType === "fireball") {
        const ang = Math.atan2(p.vy, p.vx);
        const flk = 0.88 + Math.sin(deps.getState()!.time * 28 + p.x) * 0.14;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        // Blazing ember tail
        const grad = ctx.createLinearGradient(8, 0, -34 * flk, 0);
        grad.addColorStop(0, p.team === "ally" ? "#fde047" : "#fda4af");
        grad.addColorStop(0.45, p.team === "ally" ? "#f97316" : "#f43f5e");
        grad.addColorStop(1, "rgba(239, 68, 68, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-30 * flk, -11 * flk);
        ctx.lineTo(-22 * flk, 0);
        ctx.lineTo(-30 * flk, 11 * flk);
        ctx.closePath();
        ctx.fill();
        // Fiery core
        ctx.fillStyle = p.team === "ally" ? "#fb923c" : "#e11d48";
        ctx.beginPath(); ctx.arc(0, 0, 11 * flk, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fef9c3";
        ctx.beginPath(); ctx.arc(2, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      if (p.towerShotType === "electric") {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        const zig = Math.sin(deps.getState()!.time * 42 + p.y) > 0 ? 1 : -1;
        ctx.strokeStyle = p.team === "ally" ? "#38bdf8" : "#e879f9";
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-16, 7 * zig);
        ctx.lineTo(-6, -8 * zig);
        ctx.lineTo(4, 6 * zig);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath(); ctx.arc(10, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      ctx.save();
      const glowStamp = getProjGlowStamp(p.color || "#fde047");
      const gRad = p.r * 1.65;
      if (glowStamp) {
        ctx.drawImage(glowStamp, p.x - gRad, p.y - gRad, gRad * 2, gRad * 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, gRad, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = p.r * 0.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
      ctx.stroke();
      ctx.restore();
    });

    // Spy Wards & Neutral Boss rendered Z-sorted inside drawList above (v8.38.1 H11)

    if (!deps.getCalmMode()) {
      const motes = deps.getAmbientMotes();
      const wW = deps.getWorld().W;
      const tNow = deps.getState()!.time;
      ctx.save();
      ctx.globalAlpha = 0.45;
      const isSakuraMap = curMapForCitadel === "sakura_shrine_modular";
      const wHWorld = deps.getWorld().H;
      const voidEmberStamp = getSoftBloomStamp("rgba(192, 132, 252, 0.45)");
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const mx = (m.x + tNow * (isSakuraMap ? m.spd * 1.25 : m.spd)) % wW;
        const isEastVoid = mx >= wW * 0.58;
        const my = isEastVoid
          ? (((m.y - tNow * (16 + (i % 3) * 6)) % wHWorld) + wHWorld) % wHWorld
          : (m.y + Math.sin(tNow * 1.3 + m.phase) * (isSakuraMap ? 26 : 18));
        if (!inView(mx, my, 28)) continue;
        if (isSakuraMap && !isEastVoid) {
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(tNow * 1.1 + m.phase);
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = "#fbcfe8";
          ctx.beginPath();
          ctx.ellipse(0, 0, m.size * 1.7, m.size * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (isEastVoid) {
          const ep = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tNow * 2.5 + m.phase));
          if (voidEmberStamp) {
            const er = m.size * 4.2;
            ctx.globalAlpha = 0.42 * ep;
            ctx.drawImage(voidEmberStamp, mx - er, my - er, er * 2, er * 2);
          }
          ctx.globalAlpha = 0.72 * ep;
          ctx.fillStyle = "#e9d5ff";
          ctx.beginPath(); ctx.arc(mx, my, m.size * 0.95, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.globalAlpha = 0.48;
          ctx.fillStyle = "#fef08a";
          ctx.beginPath(); ctx.arc(mx, my, m.size, 0, Math.PI * 2); ctx.fill();
        }
      }


      // v8.27.0 Step 3: Map 4 (Sakura Shrine) Animated Warm Lantern Firefly Trails on the 3 Vermilion Bridges
      if (isSakuraMap) {
        const ffBloom = getSoftBloomStamp("rgba(255, 206, 108, 0.62)");
        const bridgeCenters = [
          [1920, 480, 240, 62],
          [1920, 1065, 390, 88],
          [1920, 1820, 240, 62],
        ];
        for (let bIdx = 0; bIdx < bridgeCenters.length; bIdx++) {
          const bx = bridgeCenters[bIdx][0];
          const by = bridgeCenters[bIdx][1];
          const spanX = bridgeCenters[bIdx][2];
          const spanY = bridgeCenters[bIdx][3];
          if (!inView(bx, by, spanX + 120)) continue;
          const count = bIdx === 1 ? 10 : 6;
          for (let f = 0; f < count; f++) {
            const seed = bIdx * 19.7 + f * 3.17;
            const driftT = tNow * (0.34 + (f % 3) * 0.08) + seed;
            const fx = bx + Math.sin(driftT * 0.85 + f * 1.1) * spanX;
            const fy = by + Math.cos(driftT * 1.25 + f * 0.7) * spanY - Math.sin(driftT * 2.1) * 14;
            const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(tNow * 3.1 + seed * 2.3));
            // 2 subtle warm trailing embers behind each firefly
            for (let tr = 1; tr <= 2; tr++) {
              const tBack = driftT - tr * 0.14;
              const tx = bx + Math.sin(tBack * 0.85 + f * 1.1) * spanX;
              const ty = by + Math.cos(tBack * 1.25 + f * 0.7) * spanY - Math.sin(tBack * 2.1) * 14;
              ctx.globalAlpha = pulse * (tr === 1 ? 0.34 : 0.18);
              ctx.fillStyle = "#fdba74";
              ctx.beginPath();
              ctx.arc(tx, ty, tr === 1 ? 2.1 : 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
            if (ffBloom) {
              const br = 13 + pulse * 6;
              ctx.globalAlpha = 0.46 * pulse;
              ctx.drawImage(ffBloom, fx - br, fy - br, br * 2, br * 2);
            }
            ctx.globalAlpha = 0.88 * pulse;
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(fx, fy, 2.4 + pulse * 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // v7.9.0: Animated Waterfall Foam Sparkles & Warm Citadel/Atelier Fireflies (0-alloc, frustum-culled)
      if (citadelLayout) {
        const fX = citadelLayout.waterX;
        const fY = citadelLayout.waterY;
        const sz = deps.getWorld().SHOP_ZONE;
        const colX = citadelLayout.courtyardX;
        const colY = citadelLayout.courtyardY;

        // 1) Waterfall Fountain Basin Ripples & Cascading Foam Sparkles
        if (inView(fX, fY, 240)) {
          // Gentle expanding turquoise-white basin ripples
          for (let rIdx = 0; rIdx < 3; rIdx++) {
            const prog = (tNow * 0.42 + rIdx * 0.333) % 1;
            const rad = 18 + prog * 68;
            ctx.globalAlpha = (1 - prog) * 0.34;
            ctx.strokeStyle = "#e0f7ff";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(fX + 12, fY + 12, rad, rad * 0.62, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Cascading waterfall foam droplets + diamond surface glints
          for (let i = 0; i < 16; i++) {
            const cycle = (tNow * (0.72 + (i % 4) * 0.14) + i * 0.19) % 1;
            const laneOff = ((i % 5) - 2) * 14 + Math.sin(tNow * 2.2 + i) * 4;
            const fx = fX - 38 + cycle * 64 + laneOff * 0.55;
            const fy = fY - 68 + cycle * 116 + Math.sin(cycle * Math.PI) * 8;
            const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(tNow * 3.6 + i * 1.7));
            const alpha = Math.sin(cycle * Math.PI) * twinkle * 0.78;
            if (alpha < 0.05) continue;
            const rad = 1.6 + (i % 3) * 0.95;
            // Soft cyan mist halo
            ctx.globalAlpha = alpha * 0.38;
            ctx.fillStyle = "#7dd3fc";
            ctx.beginPath(); ctx.arc(fx, fy, rad * 2.6, 0, Math.PI * 2); ctx.fill();
            // Crisp white foam sparkle core
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "#f0fdff";
            ctx.beginPath(); ctx.arc(fx, fy, rad, 0, Math.PI * 2); ctx.fill();
          }
        }

        // 2) Warm Floating Fireflies around the Botanical Apothecary Pergola & Grand Colonnade Courtyard
        const clusters: Array<[number, number, number, number]> = [
          [sz.x, sz.y - 24, 175, 130],     // Botanical Apothecary Pergola & herb wheelbarrow
          [colX + 40, colY - 10, 195, 115], // Grand Curved Marble Colonnade
          [sz.x - 165, sz.y + 110, 140, 95] // Courtyard flagstone terrace walkway
        ];
        for (let c = 0; c < clusters.length; c++) {
          const [cx, cy, rx, ry] = clusters[c];
          if (!inView(cx, cy, rx + 40)) continue;
          const count = c === 0 ? 11 : 7;
          for (let i = 0; i < count; i++) {
            const seed = c * 17 + i * 2.37;
            const sx = cx + Math.sin(tNow * (0.42 + (i % 3) * 0.11) + seed) * rx * (0.45 + (i % 4) * 0.16);
            const sy = cy + Math.cos(tNow * (0.34 + (i % 4) * 0.09) + seed * 1.3) * ry * (0.42 + ((i + 1) % 3) * 0.22);
            const pulse = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(tNow * (2.1 + (i % 3) * 0.55) + seed * 2.1));
            const coreR = 1.7 + (i % 3) * 0.55;
            const isMire = curMapForCitadel === "luminous_mire_modular";
            const isCyanOrJade = (i % 4) === 0 || (isMire && (i % 2) === 0);
            // Warm outer glow halo (no shadowBlur, no gradient alloc)
            ctx.globalAlpha = pulse * 0.26;
            ctx.fillStyle = isMire ? (isCyanOrJade ? "#2dd4bf" : "#fbbf24") : (isCyanOrJade ? "#6ee7b7" : "#fbbf24");
            ctx.beginPath(); ctx.arc(sx, sy, coreR * 3.6, 0, Math.PI * 2); ctx.fill();
            // Bright firefly core
            ctx.globalAlpha = pulse * 0.88;
            ctx.fillStyle = isCyanOrJade ? "#ecfeff" : "#fef9c3";
            ctx.beginPath(); ctx.arc(sx, sy, coreR, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      if (curMapForCitadel === "luminous_mire_modular") {
        // v8.22.0: Luminous Mire Feathered Bioluminescent Will-o'-Wisps & Optical Swamp Mist (4200x2360 synced, 0-alloc)
        const wispAnchors: Array<[number, number, number, number]> = [
          [725, 380, 190, 130],
          [725, 1980, 190, 130],
          [1380, 950, 240, 165],
          [1380, 1410, 240, 165],
          [2100, 1180, 310, 230],
          [2820, 950, 240, 165],
          [2820, 1410, 240, 165],
          [3475, 380, 190, 130],
          [3475, 1980, 190, 130],
        ];
        const mistStamp = getSoftBloomStamp("rgba(94, 234, 212, 0.22)");
        const goldStamp = getSoftBloomStamp("rgba(252, 211, 77, 0.55)");
        const tealStamp = getSoftBloomStamp("rgba(45, 212, 191, 0.55)");
        for (let c = 0; c < wispAnchors.length; c++) {
          const [cx, cy, rx, ry] = wispAnchors[c];
          if (!inView(cx, cy, rx + 60)) continue;
          if (mistStamp) {
            ctx.globalAlpha = 0.24 + 0.10 * Math.sin(tNow * 0.55 + c * 1.4);
            const mx = cx + Math.sin(tNow * 0.25 + c) * 26;
            const my = cy + Math.cos(tNow * 0.2 + c) * 14;
            ctx.drawImage(mistStamp, mx - rx * 0.85, my - ry * 0.52, rx * 1.7, ry * 1.04);
          }
          for (let i = 0; i < 6; i++) {
            const seed = c * 19 + i * 2.71;
            const wx = cx + Math.sin(tNow * (0.36 + (i % 3) * 0.09) + seed) * rx * 0.78;
            const wy = cy + Math.cos(tNow * (0.29 + (i % 4) * 0.08) + seed * 1.2) * ry * 0.74;
            const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(tNow * (1.8 + (i % 3) * 0.5) + seed * 1.9));
            const coreR = 2.0 + (i % 3) * 0.65;
            const isGold = (i % 3) === 0;
            const bStamp = isGold ? goldStamp : tealStamp;
            if (bStamp) {
              const br = coreR * 6.5;
              ctx.globalAlpha = pulse * 0.62;
              ctx.drawImage(bStamp, wx - br, wy - br, br * 2, br * 2);
            }
            ctx.globalAlpha = pulse * 0.92;
            ctx.fillStyle = isGold ? "#fef9c3" : "#ccfbf1";
            ctx.beginPath(); ctx.arc(wx, wy, coreR, 0, Math.PI * 2); ctx.fill();
          }
        }
        // v8.26.0: Warm brass lantern glow blooms on all 10 Luminous Mire boardwalk lantern posts
        const mireLanterns: Array<[number, number]> = [
          [975, 650], [1725, 525], [2475, 525], [3225, 650],
          [975, 1630], [1725, 1745], [2475, 1745], [3225, 1630],
          [785, 840], [785, 1440],
        ];
        const lanternBloom = getSoftBloomStamp("rgba(253, 224, 71, 0.36)");
        if (lanternBloom) {
          for (let li = 0; li < mireLanterns.length; li++) {
            const [lx, ly] = mireLanterns[li];
            if (!inView(lx, ly, 120)) continue;
            const lp = 0.84 + 0.16 * Math.sin(tNow * 2.6 + li * 1.1);
            const lr = 78 * lp;
            ctx.globalAlpha = 0.72 * lp;
            ctx.drawImage(lanternBloom, lx - lr, ly - lr, lr * 2, lr * 2);
          }
        }
      }
      ctx.restore();
    }

    const parts = deps.getState()!.particles;
    if (parts.length > 0) {
      ctx.save();
      let lastCol = "";
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (!inView(p.x, p.y, p.r + 12)) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        if (p.color !== lastCol) { ctx.fillStyle = p.color; lastCol = p.color; }
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, Number.isFinite(p.r) ? p.r : 0.5), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    const bflies = deps.getState()!.butterflies;
    for (let i = 0; i < bflies.length; i++) {
      const b = bflies[i];
      drawSpriteCell(IMGS.swarm, 3, 3, b.x, b.y, 32, 32, Math.sin(b.phase) < 0, Math.min(1, b.life));
    }
    const pops = deps.getState()!.popups;
    if (pops.length > 0) {
      ctx.save();
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i < pops.length; i++) {
        const pop = pops[i];
        if (!inView(pop.x, pop.y, 80)) continue;
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }
    if (COMBAT) {
      if (COMBAT.renderClashBeam) COMBAT.renderClashBeam(ctx, deps.getState()!, deps.getCalmMode());
      if (COMBAT.renderComicCallouts) COMBAT.renderComicCallouts(ctx, deps.getState()!.comicCallouts);
    }

    // v8.37.0 Warcraft III Mouse Controls World Indicators (Move Ping, Red Hover Ring, Target-Lock Reticle, Armed Skill Trajectory)
    const mcVis = deps.getState()!.mouseCtrl;
    if (mcVis) {
      const tNowM = deps.getState()!.time;
      // 1. Ground Move / Attack Ping Chevrons
      if (mcVis.ping && mcVis.ping.life > 0 && inView(mcVis.ping.x, mcVis.ping.y, 80)) {
        const pg = mcVis.ping;
        const prog = 1 - Math.max(0, pg.life) / Math.max(0.01, pg.maxLife);
        const alpha = Math.max(0, (1 - prog) * 0.92);
        const col = pg.kind === "attack" ? "#ef4444" : "#34d399";
        const rimCol = pg.kind === "attack" ? "#fca5a5" : "#fef08a";
        ctx.save();
        ctx.translate(pg.x, pg.y);
        ctx.globalAlpha = alpha;
        const ringR = pg.kind === "attack" ? (14 + prog * 28) : (26 * (1 - prog * 0.55));
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, ringR, ringR * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
        const chevDist = 28 * (1 - prog * 0.65);
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        for (let ci = 0; ci < 4; ci++) {
          const ang = ci * (Math.PI / 2) + Math.PI / 4;
          const cx0 = Math.cos(ang) * (chevDist + 9);
          const cy0 = Math.sin(ang) * (chevDist + 9) * 0.62;
          const cx1 = Math.cos(ang) * chevDist;
          const cy1 = Math.sin(ang) * chevDist * 0.62;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0);
          ctx.lineTo(cx1, cy1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Subtle Red Hover Ring under hovered enemy
      if (mcVis.hovered && isMouseTargetAlive(mcVis.hovered)) {
        const hv = mcVis.hovered.ref;
        if (inView(hv.x, hv.y, 90)) {
          const hr = Math.max(24, (hv.r || 18) + 8);
          ctx.save();
          ctx.translate(hv.x, hv.y + 10);
          ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, hr, hr * 0.52, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Pulsing WC3 Red Target-Lock Reticle around active chase-locked enemy
      if (mcVis.order && mcVis.order.type === "chase" && isMouseTargetAlive(mcVis.order.target)) {
        const lk = mcVis.order.target.ref;
        if (inView(lk.x, lk.y, 110)) {
          const pulse = 1 + 0.08 * Math.sin(tNowM * 9.5);
          const lr = Math.max(28, (lk.r || 20) + 12) * pulse;
          ctx.save();
          ctx.translate(lk.x, lk.y + 10);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.ellipse(0, 0, lr, lr * 0.54, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2.4;
          for (let ti = 0; ti < 4; ti++) {
            const ang = tNowM * 2.2 + ti * (Math.PI / 2);
            const x0 = Math.cos(ang) * (lr - 4);
            const y0 = Math.sin(ang) * (lr - 4) * 0.54;
            const x1 = Math.cos(ang) * (lr + 8);
            const y1 = Math.sin(ang) * (lr + 8) * 0.54;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 4. Armed Skill True-Hitbox Preview (Keyboard press-aim-press while moving OR Mouse left-click aim)
      if (mcVis.armedSkill && (mcVis.hasCursor || mcVis.aimSource === "keyboard") && deps.getState()!.kai.respawnTimer <= 0) {
        const kk = deps.getState()!.kai;
        const isKbAim = mcVis.aimSource === "keyboard" || !mcVis.hasCursor;
        const rawDx = isKbAim ? (Number.isFinite(mcVis.kbAimX) ? mcVis.kbAimX! : (kk.facing >= 0 ? 1 : -1)) : (mcVis.worldX - kk.x);
        const rawDy = isKbAim ? (Number.isFinite(mcVis.kbAimY) ? mcVis.kbAimY! : 0) : (mcVis.worldY - kk.y);
        const d = Math.hypot(rawDx, rawDy) || 1;
        const ux = rawDx / d;
        const uy = rawDy / d;
        const ang = Math.atan2(uy, ux);
        const dx = isKbAim ? ux * 235 : rawDx;
        const dy = isKbAim ? uy * 235 : rawDy;
        ctx.save();
        if (mcVis.armedSkill === "flicker") {
          const blinkDist = isKbAim ? 235 : Math.min(235, Math.hypot(dx, dy));
          const lx = kk.x + ux * blinkDist;
          const ly = kk.y + uy * blinkDist;
          ctx.strokeStyle = "rgba(110, 231, 183, 0.92)";
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(kk.x, kk.y);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 42, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(110, 231, 183, 0.18)";
          ctx.fill();
          ctx.stroke();
        } else if (mcVis.armedSkill === "spy_ward") {
          const placeDist = Math.min(360, Math.hypot(dx, dy));
          const lx = kk.x + ux * placeDist;
          const ly = kk.y + uy * placeDist;
          ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(kk.x, kk.y, 360, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 165, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(52, 211, 153, 0.12)";
          ctx.fill();
          ctx.strokeStyle = "rgba(253, 224, 71, 0.9)";
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (mcVis.armedSkill === "s2") {
          const lx = kk.x + ux * 166;
          const ly = kk.y + uy * 166;
          ctx.strokeStyle = "rgba(251, 113, 133, 0.9)";
          ctx.lineWidth = 3.5;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(kk.x, kk.y);
          ctx.lineTo(lx, ly);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lx, ly, 115, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(251, 113, 133, 0.16)";
          ctx.fill();
          ctx.stroke();
        } else {
          const w = 19 + ((kk.skillRanks?.s1 || 1) - 1) * 3.5;
          ctx.translate(kk.x, kk.y);
          ctx.rotate(ang);
          const aimGrad = ctx.createLinearGradient(0, 0, 540, 0);
          aimGrad.addColorStop(0, "rgba(253, 224, 71, 0.28)");
          aimGrad.addColorStop(0.75, "rgba(251, 146, 60, 0.16)");
          aimGrad.addColorStop(1, "rgba(251, 146, 60, 0.03)");
          ctx.beginPath();
          ctx.moveTo(0, -w);
          ctx.lineTo(522, -w);
          ctx.lineTo(544, 0);
          ctx.lineTo(522, w);
          ctx.lineTo(0, w);
          ctx.closePath();
          ctx.fillStyle = aimGrad;
          ctx.fill();
          ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

}
