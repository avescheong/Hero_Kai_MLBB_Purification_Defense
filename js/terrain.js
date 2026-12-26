window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.TERRAIN = (function () {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* === PIXEL-ALIGNED ROYAL CAUSEWAY TERRAIN ZONES (3840 x 1646) === */
  const BRIDGE_DECK = { x1: 2040, y1: 720, x2: 2700, y2: 978 };
  const CAUSEWAY_ROAD = { x1: 880, y1: 755, x2: 2045, y2: 970 };
  const FOUNTAIN_PLAZA = { x1: 260, y1: 560, x2: 920, y2: 1120 };
  const VOID_BASTION = { x1: 2710, y1: 430, x2: 3780, y2: 1230 };
  const WOODLAND_ZONE = { x1: 860, y1: 1020, x2: 2080, y2: 1560 };

  const UPPER_RIVER_POLY = [
    [1030, 0], [2020, 0], [2330, 390], [2680, 725], [2060, 725],
    [1860, 495], [1640, 465], [1510, 320], [1370, 215], [1160, 145], [1030, 95]
  ];
  const LOWER_RIVER_POLY = [[2140, 995], [2680, 995], [2920, 1646], [2360, 1646]];
  const UPPER_RAPIDS_POLY = [[1600, 145], [2010, 145], [2210, 420], [1810, 420]];
  const LOWER_RAPIDS_POLY = [[2300, 1220], [2780, 1220], [2940, 1600], [2420, 1600]];

  const RAPIDS_CURRENT = {
    rapids_n: { vx: 34, vy: 28 },
    rapids_s: { vx: 30, vy: 28 }
  };

  /* Vaultable bridge railings — open approaches at x < 2140 and x > 2600 */
  const OBSTACLES = [
    { id: "bridge_rail_n", x1: 2150, y1: 716, x2: 2590, y2: 716, r: 16, vaultable: true },
    { id: "bridge_rail_s", x1: 2150, y1: 990, x2: 2590, y2: 990, r: 16, vaultable: true }
  ];

  const MAX_RIPPLES = 40;

  function pointInRect(x, y, rect) {
    return x >= rect.x1 && x <= rect.x2 && y >= rect.y1 && y <= rect.y2;
  }

  function pointInPoly(x, y, poly) {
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

  function distToSegment(px, py, x1, y1, x2, y2) {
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

  function isWaterZone(zone) {
    return zone === "water" || zone === "rapids_n" || zone === "rapids_s";
  }

  function getZone(x, y, sunlitFrontX) {
    if (pointInRect(x, y, BRIDGE_DECK)) return "bridge";
    if (pointInPoly(x, y, UPPER_RAPIDS_POLY)) return "rapids_n";
    if (pointInPoly(x, y, LOWER_RAPIDS_POLY)) return "rapids_s";
    if (pointInPoly(x, y, UPPER_RIVER_POLY) || pointInPoly(x, y, LOWER_RIVER_POLY)) return "water";
    if (pointInRect(x, y, CAUSEWAY_ROAD)) return "road";
    if (pointInRect(x, y, VOID_BASTION) && x > (sunlitFrontX || 1840) + 90) return "void";
    if (pointInRect(x, y, FOUNTAIN_PLAZA)) return "sanctuary";
    if (pointInRect(x, y, WOODLAND_ZONE)) return "woodland";
    return "meadow";
  }

  function getTerrainEffect(unit, sunlitFrontX) {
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

  function resolveObstacles(unit, isDashing, worldW, worldH) {
    const ur = unit.r || 22;
    for (let i = 0; i < OBSTACLES.length; i++) {
      const obs = OBSTACLES[i];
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

    unit.x = clamp(unit.x, 60, worldW - 60);
    unit.y = clamp(unit.y, 85, worldH - 85);
    if (unit.y > 560 && unit.y < 1120 && unit.x < 245) {
      unit.x = 245;
    }
  }

  function steerAroundObstacles(unit, goalX, goalY) {
    if (unit.x >= 2120 && unit.x <= 2620) {
      if ((unit.y < 716 && goalY > 716) || (unit.y > 716 && goalY < 716) ||
          (unit.y < 990 && goalY > 990) || (unit.y > 990 && goalY < 990)) {
        return { x: unit.x < 2370 ? 2080 : 2660, y: unit.y };
      }
    } else if (goalX >= 2120 && goalX <= 2620) {
      const crossingN = (unit.y < 716 && goalY > 716) || (unit.y > 716 && goalY < 716);
      const crossingS = (unit.y < 990 && goalY > 990) || (unit.y > 990 && goalY < 990);
      if (crossingN || crossingS) {
        return { x: unit.x < 2370 ? 2080 : 2660, y: unit.y };
      }
    }
    return { x: goalX, y: goalY };
  }

  function createTerrainState() {
    return {
      debug: false,
      ripples: [],
      dewBuds: [
        { id: "bud_n", x: 1720, y: 565, r: 30, ready: false, respawnTimer: 12 },
        { id: "bud_s", x: 1830, y: 1105, r: 30, ready: false, respawnTimer: 12 },
        { id: "bud_e", x: 2065, y: 1070, r: 30, ready: false, respawnTimer: 16 }
      ],
      dewBerries: [],
      breezePads: [
        { id: "breeze_w", x: 1210, y: 1180, r: 44, cd: 0 },
        { id: "breeze_m", x: 1820, y: 1345, r: 44, cd: 0 }
      ],
      riverShrine: {
        x: 2445, y: 420, r: 92,
        active: false, cooldown: 20, progress: 0, capturer: null
      },
      voidVents: [
        { id: "vent_1", x: 2940, y: 680, r: 48, timer: 1.5, phase: "idle", purified: false },
        { id: "vent_2", x: 3140, y: 960, r: 48, timer: 3.0, phase: "idle", purified: false },
        { id: "vent_3", x: 3260, y: 720, r: 48, timer: 0.2, phase: "idle", purified: false }
      ]
    };
  }

  function popDewBud(S, bud, api) {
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

  function getActiveHeroes(S) {
    const out = [];
    if (S.allyHeroes && S.allyHeroes.length) {
      S.allyHeroes.forEach(u => { if (u && u.respawnTimer <= 0) out.push(u); });
    } else if (S.kai && S.kai.respawnTimer <= 0) {
      out.push(S.kai);
    }
    if (S.enemyHeroes && S.enemyHeroes.length) {
      S.enemyHeroes.forEach(u => { if (u && u.respawnTimer <= 0) out.push(u); });
    } else {
      [S.rival, S.rival2, S.rival3].forEach(u => { if (u && u.respawnTimer <= 0) out.push(u); });
    }
    return out;
  }

  function updateTerrain(S, dt, api) {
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
        const prog = 1 - rp.life / rp.maxLife;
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
        // Extinguish Solar Burn in water -> Scalding Steam Cloud reaction!
        if (u.statuses && u.statuses.burn) {
          if (typeof api.triggerSteamReaction === "function") {
            api.triggerSteamReaction(u);
          } else {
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
        b.x = clamp(b.x + b.vx * dt, 70, 3770);
        b.y = clamp(b.y + b.vy * dt, 95, 1550);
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
      const kaiIn = alliesList.some(a => a && a.respawnTimer <= 0 && Math.hypot(a.x - shrine.x, a.y - shrine.y) <= shrine.r);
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
          S.kai.riverTideTimer = 20;
          S.kai.wardTimer = Math.max(S.kai.wardTimer || 0, 12);
          addShockwave(shrine.x, shrine.y, 220, "#38bdf8");
          if (S.elemBursts) S.elemBursts.push({ x: shrine.x, y: shrine.y, row: 3, colOverride: 3, rot: 0, size: 220, life: 0.65, maxLife: 0.65 });
          spawnParticles(shrine.x, shrine.y, "#fde047", 24);
          showAnnouncer(t("annRiverShrine"));
          AUDIO.sfx("shrine_capture");
        } else {
          rivals.forEach(rv => {
            if (rv && rv.respawnTimer <= 0) rv.riverTideTimer = 18;
          });
          addShockwave(shrine.x, shrine.y, 180, "#c084fc");
          spawnParticles(shrine.x, shrine.y, "#d8b4fe", 18);
          AUDIO.sfx("void_ult");
        }
      }
    }

    // Void Fissure Vents (cleanse as sunlitFrontX advances!)
    for (let i = 0; i < tr.voidVents.length; i++) {
      const vent = tr.voidVents[i];
      if (!vent.purified && (S.sunlitFrontX || 0) >= vent.x - 40) {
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
        vent.timer -= dt;
        if (vent.phase === "idle" && vent.timer <= 0) {
          vent.phase = "warn";
          vent.timer = 1.3;
        } else if (vent.phase === "warn" && vent.timer <= 0) {
          vent.phase = "idle";
          vent.timer = 3.2;
          if (S.kai && S.kai.respawnTimer <= 0 && Math.hypot(S.kai.x - vent.x, S.kai.y - vent.y) <= vent.r) {
            applyDamageToKai(65 + S.kai.level * 4, false);
          }
          addShockwave(vent.x, vent.y, vent.r * 1.2, "#a855f7");
          spawnParticles(vent.x, vent.y, "#c084fc", 10);
        }
      }
    }
  }

  function tracePoly(ctx, poly) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
  }

  function drawPropCell(ctx, img, col, row, x, y, size, alpha) {
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(img, col * cw, row * ch, cw, ch, x - size / 2, y - size / 2, size, size);
    ctx.restore();
    return true;
  }

  function renderTerrainGround(ctx, S, calmMode, lang, t, IMGS) {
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
        const nx = 1830 + p * 230 + Math.sin(i * 1.7) * 85;
        const ny = 155 + p * 280;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.65;
        ctx.beginPath();
        ctx.moveTo(nx - 10, ny - 14);
        ctx.lineTo(nx + 4, ny + 4);
        ctx.lineTo(nx - 12, ny + 2);
        ctx.stroke();

        const sx = 2460 + p * 260 + Math.cos(i * 1.9) * 95;
        const sy = 1255 + p * 290;
        ctx.beginPath();
        ctx.moveTo(sx - 10, sy - 14);
        ctx.lineTo(sx + 4, sy + 4);
        ctx.lineTo(sx - 12, sy + 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Water ripples
    if (tr.ripples.length > 0) {
      ctx.save();
      for (let i = 0; i < tr.ripples.length; i++) {
        const rp = tr.ripples[i];
        const a = Math.max(0, rp.life / rp.maxLife);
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
          ctx.font = "800 10px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#a7f3d0";
          ctx.fillText(t("breezeLabel"), pad.x, pad.y - pad.r - 6);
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

    // 8. Debug Terrain Overlay (toggle with F9 or KaiMLBB.ENGINE.toggleTerrainDebug())
    if (tr.debug) {
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
      tracePoly(ctx, UPPER_RIVER_POLY); ctx.fill();
      tracePoly(ctx, LOWER_RIVER_POLY); ctx.fill();
      ctx.fillStyle = "rgba(14, 165, 233, 0.42)";
      tracePoly(ctx, UPPER_RAPIDS_POLY); ctx.fill();
      tracePoly(ctx, LOWER_RAPIDS_POLY); ctx.fill();
      ctx.fillStyle = "rgba(253, 224, 71, 0.28)";
      ctx.fillRect(BRIDGE_DECK.x1, BRIDGE_DECK.y1, BRIDGE_DECK.x2 - BRIDGE_DECK.x1, BRIDGE_DECK.y2 - BRIDGE_DECK.y1);
      ctx.fillStyle = "rgba(251, 191, 36, 0.20)";
      ctx.fillRect(CAUSEWAY_ROAD.x1, CAUSEWAY_ROAD.y1, CAUSEWAY_ROAD.x2 - CAUSEWAY_ROAD.x1, CAUSEWAY_ROAD.y2 - CAUSEWAY_ROAD.y1);
      ctx.fillStyle = "rgba(168, 85, 247, 0.22)";
      ctx.fillRect(VOID_BASTION.x1, VOID_BASTION.y1, VOID_BASTION.x2 - VOID_BASTION.x1, VOID_BASTION.y2 - VOID_BASTION.y1);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.9)";
      ctx.lineWidth = 8;
      OBSTACLES.forEach(obs => {
        ctx.beginPath();
        ctx.moveTo(obs.x1, obs.y1);
        ctx.lineTo(obs.x2, obs.y2);
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  function renderTerrainMinimap(miniCtx, S, sx, sy) {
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
    OBSTACLES,
    getZone,
    isWaterZone,
    getTerrainEffect,
    resolveObstacles,
    steerAroundObstacles,
    createTerrainState,
    popDewBud,
    updateTerrain,
    renderTerrainGround,
    renderTerrainMinimap
  };
})();
