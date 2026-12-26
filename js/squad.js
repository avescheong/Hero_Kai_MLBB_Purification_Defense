window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.SQUAD = (function () {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function createAllyPartner(WORLD, diff) {
    const startX = WORLD.HEART.x + 165;
    const startY = WORLD.LANE_Y + 70;
    return {
      id: 88888,
      name: { en: "Sage Lin", zh: "蓮竹行者·林" },
      team: "ally",
      isPartner: true,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      facing: 1,
      r: 23,
      level: 1,
      hp: 1240,
      maxHp: 1240,
      mp: 280,
      maxMp: 280,
      mpRegen: 9,
      shield: 0,
      atk: 44,
      speed: 212,
      stance: "guard", // guard | push | hunt
      cds: { atk: 0, s1: 2.0, s2: 3.5, ult: 10.0 },
      attackAnimT: 0,
      castAnimT: 0,
      ultAnimT: 0,
      hitAnimT: 0,
      recallTimer: 0,
      respawnTimer: 0,
      retreating: false,
      slowTimer: 0,
      inBush: false,
      stealthRevealT: 0,
      terrainZone: "meadow",
      terrainSpeedMult: 1,
      terrainMpRegenMult: 1,
      terrainCurrVx: 0,
      terrainCurrVy: 0,
      breezeTimer: 0,
      riverTideTimer: 0,
      combatTimer: 0,
      statuses: {},
      freezeImmuneTimer: 0,
      reactionCd: 0,
      assists: 0,
      animT: 0,
      _scaleMult: diff && diff.id === "master" ? 1.12 : 1.0
    };
  }

  /* Anti-Dogpile Fairness System: max 2 enemy bosses hard-dive Kai simultaneously */
  function assignEnemyEngagementSlots(S) {
    const enemies = (S.enemyHeroes || []).filter(rv => rv && rv.respawnTimer <= 0);
    if (enemies.length === 0) return;
    const kai = S.kai;
    const partner = S.allyPartner && S.allyPartner.respawnTimer <= 0 ? S.allyPartner : null;

    if (enemies.length <= 2 && !partner) {
      enemies.forEach(rv => { rv.engageSlot = "kai"; });
      return;
    }

    const sortedByKai = enemies.slice().sort((a, b) =>
      Math.hypot(a.x - kai.x, a.y - kai.y) - Math.hypot(b.x - kai.x, b.y - kai.y)
    );
    let kaiCount = 0;
    let partnerCount = 0;
    for (let i = 0; i < sortedByKai.length; i++) {
      const rv = sortedByKai[i];
      if (kaiCount < 2) {
        rv.engageSlot = "kai";
        kaiCount++;
      } else if (partner && partnerCount < 2) {
        rv.engageSlot = "partner";
        partnerCount++;
      } else {
        rv.engageSlot = "lane";
      }
    }
  }

  function updateAllyPartner(S, dt, api) {
    const p = S.allyPartner;
    if (!p) return;
    const { WORLD, TERRAIN, AUDIO, t, addPopup, addShockwave, spawnParticles, showAnnouncer, showUltComicBanner, damageTarget, getEnemyTargetsInRange, cleanseStatuses } = api;
    const k = S.kai;

    p.animT += dt;
    const chronoTick = (p.statuses && p.statuses.chrono) ? 0.7 : 1.0;
    p.cds.atk = Math.max(0, p.cds.atk - dt * chronoTick);
    p.cds.s1 = Math.max(0, p.cds.s1 - dt * chronoTick);
    p.cds.s2 = Math.max(0, p.cds.s2 - dt * chronoTick);
    p.cds.ult = Math.max(0, p.cds.ult - dt * chronoTick);
    p.slowTimer = Math.max(0, p.slowTimer - dt);
    p.freezeImmuneTimer = Math.max(0, (p.freezeImmuneTimer || 0) - dt);
    p.reactionCd = Math.max(0, (p.reactionCd || 0) - dt);
    p.attackAnimT = Math.max(0, p.attackAnimT - dt);
    p.castAnimT = Math.max(0, p.castAnimT - dt);
    p.ultAnimT = Math.max(0, p.ultAnimT - dt);
    p.hitAnimT = Math.max(0, p.hitAnimT - dt);
    p.stealthRevealT = Math.max(0, p.stealthRevealT - dt);

    // Sync level with Kai + gentle auto-scaling resilience
    while (p.level < k.level && p.level < 15) {
      p.level++;
      p.maxHp += 125;
      p.hp = Math.min(p.maxHp, p.hp + 125);
      p.maxMp += 22;
      p.mp = Math.min(p.maxMp, p.mp + 22);
      p.atk += 7;
      if (p.level % 2 === 0) { p.maxHp += 60; p.hp += 60; }
    }

    if (p.respawnTimer > 0) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        p.shield = 0;
        p.statuses = {};
        p.retreating = false;
        p.x = WORLD.HEART.x + 150;
        p.y = WORLD.LANE_Y + 60;
        spawnParticles(p.x, p.y, "#14b8a6", 16);
      }
      return;
    }

    const distBase = Math.hypot(p.x - WORLD.HEART.x, p.y - WORLD.HEART.y);
    const atBase = distBase < 250;
    if (atBase) {
      p.hp = Math.min(p.maxHp, p.hp + 185 * dt);
      p.mp = Math.min(p.maxMp, p.mp + 85 * dt);
      if (p.statuses && Object.keys(p.statuses).length) cleanseStatuses(p);
      if (p.hp > p.maxHp * 0.85) p.retreating = false;
    } else {
      p.mp = Math.min(p.maxMp, p.mp + p.mpRegen * (p.terrainMpRegenMult || 1) * dt);
    }

    if (p.hp < p.maxHp * 0.28) p.retreating = true;
    if (p.statuses && p.statuses.freeze) { p.vx = 0; p.vy = 0; return; }
    const pSilenced = Boolean(p.statuses && p.statuses.silence);

    const aliveEnemies = (S.enemyHeroes || []).filter(rv => rv && rv.respawnTimer <= 0);
    const nearEnemyHeroes = aliveEnemies.filter(rv => Math.hypot(rv.x - p.x, rv.y - p.y) < 380);
    const closestDiverToKai = aliveEnemies
      .slice()
      .sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];

    // S2 — Bamboo Blossom Aegis (heals + shields Kai & Sage Lin!)
    const kaiLow = k.respawnTimer <= 0 && k.hp < k.maxHp * 0.76 && Math.hypot(k.x - p.x, k.y - p.y) < 420;
    if (!pSilenced && p.cds.s2 <= 0 && p.mp >= 45 && (kaiLow || p.hp < p.maxHp * 0.65)) {
      p.cds.s2 = 10.5;
      p.mp -= 45;
      p.castAnimT = 0.34;
      const healAmt = Math.round(k.maxHp * 0.12);
      const shieldAmt = 160 + p.level * 16;
      if (k.respawnTimer <= 0) {
        k.hp = Math.min(k.maxHp, k.hp + healAmt);
        k.shield = Math.max(k.shield, shieldAmt);
        cleanseStatuses(k);
        addPopup(k.x, k.y - 54, t("popPartnerShield"), "#5eead4");
      }
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12));
      p.shield = Math.max(p.shield, shieldAmt);
      cleanseStatuses(p);
      addShockwave(p.x, p.y, 135, "#2dd4bf");
      spawnParticles(p.x, p.y, "#99f6e4", 12);
      AUDIO.sfx("purify");
    }

    // Ult — Grand Bodhi Sanctuary (team peel + heal + stun!)
    const ultTrigger = (nearEnemyHeroes.length >= 2 || (k.respawnTimer <= 0 && k.hp < k.maxHp * 0.48 && nearEnemyHeroes.length >= 1));
    if (!pSilenced && p.cds.ult <= 0 && p.mp >= 80 && ultTrigger) {
      p.cds.ult = 24.0;
      p.mp -= 80;
      p.ultAnimT = 0.52;
      if (showUltComicBanner) showUltComicBanner("sage");
      if (showAnnouncer) showAnnouncer(t("annPartnerUlt"));
      const healU = 240 + p.level * 18;
      if (k.respawnTimer <= 0) {
        k.hp = Math.min(k.maxHp, k.hp + healU);
        k.shield += 220;
        cleanseStatuses(k);
      }
      p.hp = Math.min(p.maxHp, p.hp + healU);
      p.shield += 220;
      getEnemyTargetsInRange(p.x, p.y, 260).forEach(tObj => {
        if (tObj.type === "rival" || tObj.type === "enemy") {
          tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.1);
          tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 2.2);
        }
        damageTarget(tObj, Math.round(p.atk * 1.6), false, "skill");
      });
      addShockwave(p.x, p.y, 260, "#14b8a6");
      addShockwave(p.x, p.y, 180, "#fde047");
      spawnParticles(p.x, p.y, "#5eead4", 22);
      AUDIO.sfx("sage_ult");
    }

    // Determine tactical goal by stance
    let goalX = WORLD.HEART.x + 260;
    let goalY = WORLD.LANE_Y + 70;
    let targetObj = null;

    if (p.retreating) {
      goalX = WORLD.HEART.x + 90;
      goalY = WORLD.LANE_Y + 40;
    } else if (p.stance === "hunt") {
      const sh = S.terrain && S.terrain.riverShrine;
      const readyBud = S.terrain && (S.terrain.dewBuds || []).find(b => b.ready);
      const aliveNeutral = (S.neutrals || [])
        .filter(n => n.respawnTimer <= 0 && n.hp > 0)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (sh && sh.active) {
        goalX = sh.x; goalY = sh.y;
      } else if (aliveNeutral) {
        goalX = aliveNeutral.x - 105; goalY = aliveNeutral.y;
        targetObj = { type: "neutral", ref: aliveNeutral };
      } else if (readyBud) {
        goalX = readyBud.x; goalY = readyBud.y;
      } else if (k.respawnTimer <= 0) {
        goalX = k.x - 110; goalY = k.y + 80;
      }
    } else if (p.stance === "push") {
      const frontAlly = (S.allies || []).slice().sort((a, b) => b.x - a.x)[0];
      const nearEnemies = getEnemyTargetsInRange(p.x, p.y, 420);
      targetObj = nearEnemies[0] || null;
      if (targetObj) {
        goalX = targetObj.ref.x - 175;
        goalY = targetObj.ref.y + 25;
      } else if (frontAlly) {
        goalX = clamp(frontAlly.x - 45, 220, WORLD.RIFT.x - 240);
        goalY = WORLD.LANE_Y + 35;
      } else {
        goalX = WORLD.W * 0.55;
        goalY = WORLD.LANE_Y + 25;
      }
    } else {
      // Guard Kai stance (default)
      if (k.respawnTimer <= 0) {
        goalX = clamp(k.x - 105 * (k.facing || 1), 220, WORLD.W - 220);
        goalY = clamp(k.y + 72, 160, WORLD.H - 160);
      }
      if (closestDiverToKai && Math.hypot(closestDiverToKai.x - k.x, closestDiverToKai.y - k.y) < 380) {
        targetObj = { type: "rival", ref: closestDiverToKai };
      } else {
        const nearby = getEnemyTargetsInRange(p.x, p.y, 330);
        targetObj = nearby[0] || null;
      }
    }

    // Avoid suiciding into enemy towers without minions
    const dangerTower = (S.towers || []).find(tw => tw.team === "enemy" && tw.hp > 0 && Math.hypot(p.x - tw.x, p.y - tw.y) < tw.range + 35);
    const hasWave = (S.allies || []).some(a => dangerTower && Math.hypot(a.x - dangerTower.x, a.y - dangerTower.y) < dangerTower.range);
    if (dangerTower && !hasWave && !p.retreating) {
      goalX = Math.min(goalX, dangerTower.x - dangerTower.range - 95);
    }

    // Move smoothly around obstacles with terrain speed/current modifiers
    const steer = TERRAIN ? TERRAIN.steerAroundObstacles(p, goalX, goalY) : { x: goalX, y: goalY };
    const dx = steer.x - p.x, dy = steer.y - p.y;
    const dist = Math.hypot(dx, dy);
    const pChillMult = (p.statuses && p.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (p.statuses.chill.stacks || 1)) : 1.0;
    const pChronoMult = (p.statuses && p.statuses.chrono) ? 0.75 : 1.0;
    const spd = p.speed * (p.slowTimer > 0 ? 0.65 : 1.0) * pChillMult * pChronoMult * (p.terrainSpeedMult || 1.0);
    if (dist > 22) {
      p.vx = (dx / dist) * spd;
      p.vy = (dy / dist) * spd;
      p.x += (p.vx + (p.terrainCurrVx || 0)) * dt;
      p.y += (p.vy + (p.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(p, false, WORLD.W, WORLD.H);
      p.facing = (targetObj ? targetObj.ref.x - p.x : p.vx) >= 0 ? 1 : -1;
    } else {
      p.vx = 0; p.vy = 0;
      if (TERRAIN && (p.terrainCurrVx || p.terrainCurrVy)) {
        p.x += (p.terrainCurrVx || 0) * dt;
        p.y += (p.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(p, false, WORLD.W, WORLD.H);
      }
      if (targetObj) p.facing = targetObj.ref.x >= p.x ? 1 : -1;
    }

    p.inBush = (WORLD.BUSHES || []).some(b => Math.hypot(p.x - b.x, p.y - b.y) <= b.r);

    if (!p.retreating && targetObj && targetObj.ref && targetObj.ref.hp > 0) {
      const tr = targetObj.ref;
      const dT = Math.hypot(tr.x - p.x, tr.y - p.y);
      const ang = Math.atan2(tr.y - p.y, tr.x - p.x);

      // S1 — Emerald Vine Root (peels divers & triggers Resonant Bind on Lotus-Marked targets!)
      if (!pSilenced && p.cds.s1 <= 0 && p.mp >= 38 && dT < 340 && (targetObj.type === "rival" || targetObj.type === "enemy")) {
        p.cds.s1 = 8.5;
        p.mp -= 38;
        p.castAnimT = 0.3;
        if (typeof tr.stunTimer === "number") tr.stunTimer = Math.max(tr.stunTimer, 1.15);
        if (typeof tr.slowTimer === "number") tr.slowTimer = Math.max(tr.slowTimer, 2.4);
        damageTarget(targetObj, Math.round(p.atk * 1.25), false, "skill");
        addShockwave(tr.x, tr.y, 74, "#10b981");
        spawnParticles(tr.x, tr.y, "#34d399", 10);
        addPopup(tr.x, tr.y - 52, t("popRooted"), "#34d399");
        AUDIO.sfx("vine_root");
        if (tr.lotusMarkTimer > 0 && typeof api.triggerResonantBind === "function") {
          api.triggerResonantBind(tr);
        }
      } else if (p.cds.atk <= 0 && dT < 265) {
        p.cds.atk = 0.95;
        p.attackAnimT = 0.24;
        S.projectiles.push({
          x: p.x, y: p.y,
          vx: Math.cos(ang) * 485, vy: Math.sin(ang) * 485,
          r: 10, dmg: p.atk, pierce: false, hitIds: new Set(),
          life: 0.78, color: "#2dd4bf", team: "ally", fromKai: false, fromPartner: true
        });
      }
    }
  }

  function renderAllyPartner(ctx, p, S, IMGS, drawSpriteCell, drawSmoothSpriteCell, drawShadow, drawHpBar, renderUnitStatuses, lang, t) {
    if (!p || p.respawnTimer > 0) return;
    const moving = Math.hypot(p.vx || 0, p.vy || 0) > 12;
    let row = moving ? 1 : 0;
    let staticCol = null;
    if (p.ultAnimT > 0) { row = 3; staticCol = 2; }
    else if (p.castAnimT > 0) { row = 2; staticCol = Math.min(3, Math.floor((1 - p.castAnimT / 0.34) * 4)); }
    else if (p.attackAnimT > 0) { row = 2; staticCol = 1; }
    drawShadow(p.x, p.y + 12, 26, 11);
    ctx.save();
    ctx.strokeStyle = p.shield > 0 ? "rgba(94, 234, 212, 0.9)" : "rgba(20, 184, 166, 0.55)";
    ctx.lineWidth = p.shield > 0 ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 32, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const bob = moving ? Math.sin(p.animT * 12) * -2 : Math.sin(p.animT * 3.2) * 1.5;
    const pImg = IMGS.lotusSage;
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      if (staticCol !== null) drawSpriteCell(pImg, staticCol, row, p.x, p.y - 6 + bob, 88, 88, p.facing < 0, p.hitAnimT > 0 ? 0.72 : 1);
      else drawSmoothSpriteCell(pImg, p.animT * 6.5, row, p.x, p.y - 6 + bob, 88, 88, p.facing < 0, p.hitAnimT > 0 ? 0.72 : 1, 4, 0);
    }
    renderUnitStatuses(p, p.x, p.y - 4, 74);
    drawHpBar(p.x, p.y - 60, 68, 6.5, p.hp / Math.max(1, p.maxHp), "#2dd4bf");
    drawHpBar(p.x, p.y - 52, 68, 3.5, p.mp / Math.max(1, p.maxMp), "#38bdf8");
    const icon = p.stance === "push" ? "⚔" : (p.stance === "hunt" ? "🌿" : "🛡");
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#99f6e4";
    ctx.fillText(`${icon} Lv.${p.level} ${t("partnerName")}`, p.x, p.y - 64);
  }

  return {
    createAllyPartner,
    assignEnemyEngagementSlots,
    updateAllyPartner,
    renderAllyPartner
  };
})();
