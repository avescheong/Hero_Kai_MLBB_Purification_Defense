import { isPointInAllyVision } from "./fogAndWards";
export interface BossLackey {
  id: string;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  atk: number;
  spd: number;
  atkCd: number;
  slowTimer: number;
  stunTimer: number;
  flashTimer: number;
  animT: number;
  statuses: Record<string, any>;
}

export interface RelicAltarState {
  active: boolean;
  x: number;
  y: number;
  r: number;
  captureTime: number;
  progress: number;
  capturerRef: any | null;
  capturerTeam: "ally" | "enemy" | null;
  contested: boolean;
  relicId: string;
  fullWarnCd: number;
}

export interface NeutralBossState {
  id: string;
  pitX: number;
  pitY: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  atk: number;
  spd: number;
  leashR: number;
  respawnTimer: number;
  atkCd: number;
  slowTimer: number;
  stunTimer: number;
  flashTimer: number;
  animT: number;
  cycle: number;
  aggroTarget: any | null;
  aggroTimer: number;
  statuses: Record<string, any>;
  aiHpMult?: number;
  lackies: BossLackey[];
  altar: RelicAltarState;
}

export const SPECIAL_BOSS_RELIC = {
  id: "heart_of_sanctuary",
  cost: 0,
  col: 3,
  row: 2,
  name: { en: "Heart of Sanctuary", zh: "聖殿之心聖物" },
  stat: {
    en: "+55 Power, +450 HP, +15% Spd, +15% Lifesteal (Limit 1/Hero)",
    zh: "+55 淨化力、+450 生命、+15% 移速、+15% 汲取（每英雄限1）",
  },
  apply: (hero: any) => {
    hero.atk = (hero.atk || 50) + 55;
    hero.maxHp = (hero.maxHp || 1200) + 450;
    hero.hp = Math.min(hero.maxHp, (hero.hp || 0) + 450);
    hero.speed = Math.round((hero.speed || 220) * 1.15);
    hero.lifesteal = Math.min(0.45, (hero.lifesteal || 0) + 0.15);
    hero.hasSpecialRelic = true;
    hero.specialRelicId = "heart_of_sanctuary";
  },
  unapply: (hero: any) => {
    hero.atk = Math.max(20, (hero.atk || 50) - 55);
    hero.maxHp = Math.max(400, (hero.maxHp || 1200) - 450);
    hero.hp = Math.min(hero.hp, hero.maxHp);
    hero.speed = Math.round((hero.speed || 220) / 1.15);
    hero.lifesteal = Math.max(0, (hero.lifesteal || 0) - 0.15);
    hero.hasSpecialRelic = false;
    hero.specialRelicId = null;
  },
};

const LACKEY_OFFSETS: [number, number][] = [
  [-86, -62],
  [86, -62],
  [-86, 62],
  [86, 62],
];

export function spawnBossLackies(pitX: number, pitY: number, cycle: number, aiHpMult = 1.0): BossLackey[] {
  const hpScale = (1 + cycle * 0.12) * aiHpMult;
  return LACKEY_OFFSETS.map(([ox, oy], idx) => {
    const maxHp = Math.round(680 * hpScale);
    return {
      id: `nb_lackey_${cycle}_${idx}`,
      homeX: pitX + ox,
      homeY: pitY + oy,
      x: pitX + ox,
      y: pitY + oy,
      r: 22,
      hp: maxHp,
      maxHp,
      atk: Math.round(24 * hpScale),
      spd: 122,
      atkCd: 0,
      slowTimer: 0,
      stunTimer: 0,
      flashTimer: 0,
      animT: idx * 0.9,
      statuses: {},
    };
  });
}

export function createNeutralBossState(pit: { x: number; y: number }, aiHpMult = 1.0): NeutralBossState {
  const baseMaxHp = Math.max(1200, Math.round(4600 * aiHpMult));
  return {
    id: "obsidian_warden_boss",
    pitX: pit.x,
    pitY: pit.y,
    x: pit.x,
    y: pit.y,
    r: 46,
    hp: baseMaxHp,
    maxHp: baseMaxHp,
    baseMaxHp,
    aiHpMult,
    atk: 46,
    spd: 92,
    leashR: 245,
    respawnTimer: 0,
    atkCd: 0,
    slowTimer: 0,
    stunTimer: 0,
    flashTimer: 0,
    animT: 0,
    cycle: 0,
    aggroTarget: null,
    aggroTimer: 0,
    statuses: {},
    lackies: spawnBossLackies(pit.x, pit.y, 0, aiHpMult),
    altar: {
      active: false,
      x: pit.x,
      y: pit.y,
      r: 96,
      captureTime: 10.0,
      progress: 0,
      capturerRef: null,
      capturerTeam: null,
      contested: false,
      relicId: SPECIAL_BOSS_RELIC.id,
      fullWarnCd: 0,
    },
  };
}

export function getLivingLackeyCount(nb: NeutralBossState | null | undefined): number {
  if (!nb) return 0;
  let c = 0;
  for (let i = 0; i < nb.lackies.length; i++) {
    if (nb.lackies[i].hp > 0) c++;
  }
  return c;
}

export function getBossDamageMultiplier(nb: NeutralBossState | null | undefined): number {
  const alive = getLivingLackeyCount(nb);
  return Math.max(0.6, 1 - alive * 0.1);
}

export function onNeutralBossDefeated(
  nb: NeutralBossState,
  deps: {
    AUDIO: any;
    addShockwave: (x: number, y: number, r: number, col: string) => void;
    spawnParticles: (x: number, y: number, col: string, n: number) => void;
    showAnnouncer: (msg: string) => void;
    lang: string;
  }
): void {
  nb.hp = 0;
  nb.respawnTimer = 95;
  nb.aggroTarget = null;
  // Activate the 10-second Special Relic Altar at the pit spot!
  nb.altar.active = true;
  nb.altar.x = nb.pitX;
  nb.altar.y = nb.pitY;
  nb.altar.progress = 0;
  nb.altar.capturerRef = null;
  nb.altar.capturerTeam = null;
  nb.altar.contested = false;
  (nb.altar as any).expireTimer = 75;
  deps.AUDIO.sfx("colossus");
  deps.addShockwave(nb.pitX, nb.pitY, 170, "#fbbf24");
  deps.spawnParticles(nb.pitX, nb.pitY, "#fde047", 30);
  deps.showAnnouncer(
    deps.lang === "zh"
      ? "聖殿巨獸已淨化！站立聖壇 10 秒奪取「聖殿之心」！"
      : "OBS. WARDEN PURIFIED! STAND 10s ON ALTAR FOR SPECIAL RELIC!"
  );
}

export function updateNeutralBoss(
  dt: number,
  S: any,
  deps: {
    AUDIO: any;
    lang: string;
    addShockwave: (x: number, y: number, r: number, col: string) => void;
    spawnParticles: (x: number, y: number, col: string, n: number) => void;
    addPopup: (x: number, y: number, txt: string, col: string) => void;
    showAnnouncer: (msg: string) => void;
    applyDamageToKai: (dmg: number, fromRival?: boolean, ref?: any) => void;
    renderEquippedStrip: () => void;
    updateShopUI: () => void;
    TERRAIN?: any;
    worldW?: number;
    worldH?: number;
  }
): void {
  const nb: NeutralBossState | undefined = S.neutralBoss;
  if (!nb) return;

  const terrainApi = deps.TERRAIN || (typeof window !== "undefined" ? (window as any).KaiMLBB?.TERRAIN : null);
  const isWallBlocked = (ax: number, ay: number, bx: number, by: number): boolean =>
    Boolean(terrainApi && typeof terrainApi.isBlockedByWall === "function" && terrainApi.isBlockedByWall(ax, ay, bx, by));
  const resolveEntity = (u: any) => {
    if (terrainApi && typeof terrainApi.resolveObstacles === "function") {
      const w = deps.worldW || (S.world && S.world.W) || 3840;
      const h = deps.worldH || (S.world && S.world.H) || 2160;
      terrainApi.resolveObstacles(u, false, w, h);
    }
  };

  const k = S.kai;
  const allyHeroes: any[] = [];
  if (k && k.respawnTimer <= 0) allyHeroes.push(k);
  const partners = S.allyPartners || [];
  for (let i = 0; i < partners.length; i++) {
    if (partners[i] && partners[i].respawnTimer <= 0) allyHeroes.push(partners[i]);
  }
  const enemyHeroes: any[] = [];
  const eList = S.enemyHeroes && S.enemyHeroes.length ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
  for (let i = 0; i < eList.length; i++) {
    if (eList[i] && eList[i].respawnTimer <= 0) enemyHeroes.push(eList[i]);
  }
  const allHeroes = allyHeroes.concat(enemyHeroes);

  // 1. Active 10-second Special Relic Altar Capture Loop
  const alt = nb.altar;
  if (alt.active) {
    alt.fullWarnCd = Math.max(0, alt.fullWarnCd - dt);
    const rSq = alt.r * alt.r;
    const alliesIn: any[] = [];
    const enemiesIn: any[] = [];
    for (let i = 0; i < allyHeroes.length; i++) {
      const h = allyHeroes[i];
      const dx = h.x - alt.x, dy = h.y - alt.y;
      if (dx * dx + dy * dy <= rSq) alliesIn.push(h);
    }
    for (let i = 0; i < enemyHeroes.length; i++) {
      const h = enemyHeroes[i];
      const dx = h.x - alt.x, dy = h.y - alt.y;
      if (dx * dx + dy * dy <= rSq) enemiesIn.push(h);
    }

    if (alliesIn.length > 0 && enemiesIn.length > 0) {
      alt.contested = true;
    } else {
      alt.contested = false;
      const teamList = alliesIn.length > 0 ? alliesIn : enemiesIn;
      const team: "ally" | "enemy" | null = alliesIn.length > 0 ? "ally" : (enemiesIn.length > 0 ? "enemy" : null);
      // Pick first eligible hero without a Special Relic (limit 1 per hero!)
      let eligible: any = null;
      for (let i = 0; i < teamList.length; i++) {
        const h = teamList[i];
        if (h.hasSpecialRelic) continue;
        if (h === k) {
          const freeSlot = k.inventory.findIndex((x: any) => x === null);
          if (freeSlot === -1) {
            if (alt.fullWarnCd <= 0) {
              alt.fullWarnCd = 2.5;
              deps.addPopup(alt.x, alt.y - 54, deps.lang === "zh" ? "背包已滿 (6/6)！" : "Inventory Full (6/6)!", "#f87171");
            }
            continue;
          }
        }
        eligible = h;
        break;
      }

      if (eligible && team) {
        if (alt.capturerTeam && alt.capturerTeam !== team) {
          alt.progress = 0;
        }
        alt.capturerRef = eligible;
        alt.capturerTeam = team;
        alt.progress = Math.min(alt.captureTime, alt.progress + dt);

        if (alt.progress >= alt.captureTime) {
          // Award Special Relic!
          SPECIAL_BOSS_RELIC.apply(eligible);
          if (eligible === k) {
            const slotIdx = k.inventory.findIndex((x: any) => x === null);
            if (slotIdx !== -1) {
              k.inventory[slotIdx] = { kind: "boss_relic", id: SPECIAL_BOSS_RELIC.id, qty: 1, cd: 0 };
            }
            deps.renderEquippedStrip();
            deps.updateShopUI();
          }
          alt.active = false;
          alt.progress = 0;
          alt.capturerRef = null;
          alt.capturerTeam = null;
          deps.AUDIO.sfx("craft");
          deps.addShockwave(eligible.x, eligible.y, 165, "#fde047");
          deps.spawnParticles(eligible.x, eligible.y, "#fde047", 32);
          const who =
            eligible === k
              ? (deps.lang === "zh" ? "凱" : "Hero Kai")
              : (eligible.name ? (eligible.name[deps.lang] || eligible.name.en) : (team === "enemy" ? (deps.lang === "zh" ? "敵方蟲王" : "Enemy Bug King") : (deps.lang === "zh" ? "我方英雄" : "Ally Hero")));
          deps.showAnnouncer(
            deps.lang === "zh"
              ? `${who} 奪得「聖殿之心」聖物！`
              : `${who} CLAIMED HEART OF SANCTUARY!`
          );
        }
      } else {
        // Decay when empty or only already-holding heroes stand inside
        alt.progress = Math.max(0, alt.progress - dt * 1.5);
        if (alt.progress <= 0) {
          alt.capturerRef = null;
          alt.capturerTeam = null;
        }
      }
    }
  }

  // 2. Boss Respawn Countdown (altar expires after 75s if unclaimed or deadlocked so boss never stalls)
  if (nb.hp <= 0) {
    if (alt.active && (alt.contested || alt.progress <= 0)) {
      (alt as any).expireTimer = ((alt as any).expireTimer ?? 75) - dt;
      if ((alt as any).expireTimer <= 0) {
        alt.active = false;
        alt.progress = 0;
        alt.contested = false;
        alt.capturerRef = null;
        alt.capturerTeam = null;
      }
    }
    if (!alt.active && nb.respawnTimer > 0) {
      nb.respawnTimer -= dt;
      if (nb.respawnTimer <= 0) {
        nb.cycle += 1;
        const scale = 1 + nb.cycle * 0.12;
        nb.maxHp = Math.round(nb.baseMaxHp * scale);
        nb.hp = nb.maxHp;
        nb.x = nb.pitX;
        nb.y = nb.pitY;
        nb.atk = Math.round(46 * scale);
        nb.aggroTarget = null;
        nb.statuses = {};
        nb.slowTimer = 0;
        nb.stunTimer = 0;
        nb.flashTimer = 0;
        nb.atkCd = 0;
        nb.lackies = spawnBossLackies(nb.pitX, nb.pitY, nb.cycle, nb.aiHpMult || 1.0);
        deps.addShockwave(nb.pitX, nb.pitY, 150, "#c084fc");
        deps.showAnnouncer(
          deps.lang === "zh"
            ? "聖殿巨獸與 4 名護衛重新降臨！"
            : "OBSIDIAN WARDEN & 4 GUARDS HAVE RESPAWNED!"
        );
      }
    }
    return;
  }

  // 3. Boss & 4 Lackies Combat / Leash AI
  nb.animT += dt;
  nb.atkCd = Math.max(0, nb.atkCd - dt);
  nb.slowTimer = Math.max(0, nb.slowTimer - dt);
  nb.stunTimer = Math.max(0, nb.stunTimer - dt);
  nb.flashTimer = Math.max(0, nb.flashTimer - dt);

  // Acquire nearest unblocked hero within 190px of pit if not aggroed
  if (nb.aggroTarget) {
    const t = nb.aggroTarget;
    const distPit = Math.hypot(t.x - nb.pitX, t.y - nb.pitY);
    const distBossPit = Math.hypot(nb.x - nb.pitX, nb.y - nb.pitY);
    if (
      t.respawnTimer > 0 ||
      t.hp <= 0 ||
      distPit > nb.leashR ||
      distBossPit > nb.leashR + 24 ||
      isWallBlocked(nb.pitX, nb.pitY, t.x, t.y) ||
      isWallBlocked(nb.x, nb.y, t.x, t.y)
    ) {
      nb.aggroTarget = null;
    }
  }
  if (!nb.aggroTarget) {
    let best: any = null, bestD = 190;
    for (let i = 0; i < allHeroes.length; i++) {
      const h = allHeroes[i];
      const d = Math.hypot(h.x - nb.pitX, h.y - nb.pitY);
      if (d < bestD && !isWallBlocked(nb.pitX, nb.pitY, h.x, h.y) && !isWallBlocked(nb.x, nb.y, h.x, h.y)) {
        bestD = d;
        best = h;
      }
    }
    nb.aggroTarget = best;
  }

  const dealBossHit = (target: any, dmg: number) => {
    if (target === k) {
      deps.applyDamageToKai(dmg, false, null);
    } else if (target && target.hp > 0) {
      target.hp = Math.max(1, target.hp - dmg);
      target.flashTimer = 0.14;
      target.hitAnimT = 0.14;
      if (target.recallTimer > 0) target.recallTimer = 0;
    }
  };

  // Move & attack for Boss (v7.1.0 balanced animation state)
  (nb as any).atkAnimT = Math.max(0, ((nb as any).atkAnimT || 0) - dt);
  (nb as any).isMoving = false;
  if (nb.stunTimer <= 0) {
    if (nb.aggroTarget) {
      const t = nb.aggroTarget;
      const dx = t.x - nb.x, dy = t.y - nb.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 4) (nb as any).facing = dx >= 0 ? 1 : -1;
      if (d > nb.r + (t.r || 24) + 18) {
        const sp = nb.spd * (nb.slowTimer > 0 ? 0.65 : 1);
        nb.x += (dx / d) * sp * dt;
        nb.y += (dy / d) * sp * dt;
        (nb as any).isMoving = true;
      } else if (nb.atkCd <= 0) {
        nb.atkCd = 1.35;
        (nb as any).atkAnimT = 0.28;
        dealBossHit(t, nb.atk);
        deps.addShockwave(t.x, t.y, 48, "#c084fc");
      }
    } else {
      const dx = nb.pitX - nb.x, dy = nb.pitY - nb.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        if (Math.abs(dx) > 4) (nb as any).facing = dx >= 0 ? 1 : -1;
        nb.x += (dx / d) * 140 * dt;
        nb.y += (dy / d) * 140 * dt;
        (nb as any).isMoving = true;
        if (nb.hp < nb.maxHp) {
          nb.hp = Math.min(nb.maxHp, nb.hp + nb.maxHp * 0.08 * dt);
        }
      } else if (nb.hp < nb.maxHp) {
        nb.hp = Math.min(nb.maxHp, nb.hp + nb.maxHp * 0.04 * dt);
      }
    }
    resolveEntity(nb);
  }

  // Move & attack for 4 Guard Lackies
  for (let i = 0; i < nb.lackies.length; i++) {
    const lk = nb.lackies[i];
    if (lk.hp <= 0) continue;
    lk.animT += dt;
    lk.atkCd = Math.max(0, lk.atkCd - dt);
    lk.slowTimer = Math.max(0, lk.slowTimer - dt);
    lk.stunTimer = Math.max(0, lk.stunTimer - dt);
    lk.flashTimer = Math.max(0, lk.flashTimer - dt);
    if (lk.stunTimer > 0) continue;

    (lk as any).atkAnimT = Math.max(0, ((lk as any).atkAnimT || 0) - dt);
    (lk as any).isMoving = false;
    if (nb.aggroTarget && !isWallBlocked(lk.x, lk.y, nb.aggroTarget.x, nb.aggroTarget.y)) {
      const t = nb.aggroTarget;
      const dx = t.x - lk.x, dy = t.y - lk.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 4) (lk as any).facing = dx >= 0 ? 1 : -1;
      if (d > lk.r + (t.r || 24) + 12) {
        const sp = lk.spd * (lk.slowTimer > 0 ? 0.65 : 1);
        lk.x += (dx / d) * sp * dt;
        lk.y += (dy / d) * sp * dt;
        (lk as any).isMoving = true;
      } else if (lk.atkCd <= 0) {
        lk.atkCd = 1.15;
        (lk as any).atkAnimT = 0.24;
        dealBossHit(t, lk.atk);
      }
    } else {
      const dx = lk.homeX - lk.x, dy = lk.homeY - lk.y, d = Math.hypot(dx, dy);
      if (d > 4) {
        if (Math.abs(dx) > 4) (lk as any).facing = dx >= 0 ? 1 : -1;
        lk.x += (dx / d) * 130 * dt;
        lk.y += (dy / d) * 130 * dt;
        (lk as any).isMoving = true;
        if (lk.hp < lk.maxHp) {
          lk.hp = Math.min(lk.maxHp, lk.hp + lk.maxHp * 0.08 * dt);
        }
      } else if (lk.hp < lk.maxHp) {
        lk.hp = Math.min(lk.maxHp, lk.hp + lk.maxHp * 0.05 * dt);
      }
    }
    resolveEntity(lk);
  }
}

export function renderNeutralBoss(
  ctx: CanvasRenderingContext2D,
  S: any,
  time: number,
  IMGS: Record<string, HTMLImageElement>,
  drawSpriteCell: (...args: any[]) => any,
  drawHpBar: (x: number, y: number, w: number, h: number, ratio: number, col: string) => void,
  inView: (x: number, y: number, pad?: number) => boolean,
  lang: string
): void {
  const nb: NeutralBossState | undefined = S.neutralBoss;
  if (!nb) return;

  // 1. Pit Sanctuary Ring
  if (inView(nb.pitX, nb.pitY, 180)) {
    ctx.save();
    ctx.strokeStyle = nb.altar.active ? "rgba(253, 224, 71, 0.72)" : "rgba(192, 132, 252, 0.35)";
    ctx.lineWidth = nb.altar.active ? 3.5 : 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(nb.pitX, nb.pitY, nb.altar.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Boss + 4 Guard Lackies
  if (nb.hp > 0) {
    const aliveGuards = getLivingLackeyCount(nb);
    if (inView(nb.x, nb.y, 260)) {
      // Guard Tether Lines
      if (aliveGuards > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(192, 132, 252, 0.55)";
        ctx.lineWidth = 2.4;
        for (let i = 0; i < nb.lackies.length; i++) {
          const lk = nb.lackies[i];
          if (lk.hp <= 0) continue;
          ctx.beginPath();
          ctx.moveTo(nb.x, nb.y);
          ctx.lineTo(lk.x, lk.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      const bossVisible = isPointInAllyVision(nb.x, nb.y, S);
      // Draw 4 Guard Lackies (custom polished Obsidian Guard Lackey sprite)
      for (let i = 0; i < nb.lackies.length; i++) {
        const lk = nb.lackies[i];
        if (lk.hp <= 0 || !inView(lk.x, lk.y, 90)) continue;
        if (!bossVisible && !isPointInAllyVision(lk.x, lk.y, S)) continue;
        const lkMoving = Boolean((lk as any).isMoving);
        const lkFace = (lk as any).facing || (lk.x > nb.x ? -1 : 1);
        const lkAtk = (lk as any).atkAnimT || 0;
        const bob = lkMoving ? Math.abs(Math.sin(lk.animT * 7.2 + i)) * -4.2 : Math.sin(lk.animT * 3.4 + i) * 2.2;
        const tilt = lkMoving ? Math.sin(lk.animT * 7.2 + i) * 0.075 : 0;
        const lungeX = lkAtk > 0 ? lkFace * Math.sin((lkAtk / 0.24) * Math.PI) * 10 : 0;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath(); ctx.ellipse(lk.x, lk.y + 18, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        if (lk.flashTimer > 0) ctx.globalAlpha = 0.65;
        const lkImg = IMGS.obsidianLackey;
        if (lkImg && lkImg.complete && lkImg.naturalWidth > 0) {
          ctx.translate(lk.x + lungeX, lk.y - 3 + bob);
          ctx.rotate(tilt);
          ctx.scale(lkFace < 0 ? -1 : 1, 1 + (lkAtk > 0 ? 0.05 : 0));
          ctx.drawImage(lkImg, -31, -31, 62, 62);
        } else {
          drawSpriteCell(IMGS.swarm, Math.floor(lk.animT * 6) % 4, 1, lk.x, lk.y + bob, 56, 56, lk.x > nb.x, lk.flashTimer > 0 ? 0.65 : 1);
        }
        ctx.restore();
        drawHpBar(lk.x, lk.y - 38, 44, 5, lk.hp / lk.maxHp, "#fbbf24");
      }

      // Draw Boss (polished Ancient Obsidian Warden Guardian sprite)
      if (bossVisible) {
        const nbMoving = Boolean((nb as any).isMoving);
        const nbFace = (nb as any).facing || -1;
        const nbAtk = (nb as any).atkAnimT || 0;
        const bBob = nbMoving ? Math.abs(Math.sin(nb.animT * 5.6)) * -6.0 : Math.sin(nb.animT * 2.5) * 3.0;
        const bTilt = nbMoving ? Math.sin(nb.animT * 5.6) * 0.055 : 0;
        const bLungeX = nbAtk > 0 ? nbFace * Math.sin((nbAtk / 0.28) * Math.PI) * 14 : 0;
        const bBreath = 1 + (nbAtk > 0 ? 0.06 : Math.sin(nb.animT * 2.5) * 0.018);
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.34)";
        ctx.beginPath(); ctx.ellipse(nb.x, nb.y + 42, 46, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = aliveGuards > 0 ? "rgba(251, 191, 36, 0.72)" : "rgba(192, 132, 252, 0.55)";
        ctx.lineWidth = aliveGuards > 0 ? 3.5 : 2.2;
        ctx.beginPath(); ctx.arc(nb.x, nb.y + 12, 56 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.stroke();
        if (nb.flashTimer > 0) ctx.globalAlpha = 0.65;
        const wImg = IMGS.obsidianWarden;
        if (wImg && wImg.complete && wImg.naturalWidth > 0) {
          ctx.translate(nb.x + bLungeX, nb.y - 10 + bBob);
          ctx.rotate(bTilt);
          ctx.scale((nbFace < 0 ? -1 : 1) * bBreath, bBreath);
          ctx.drawImage(wImg, -74, -74, 148, 148);
        } else {
          drawSpriteCell(IMGS.neutrals, Math.floor(nb.animT * 5) % 4, 1, nb.x, nb.y + bBob, 128, 128, false, nb.flashTimer > 0 ? 0.65 : 1);
        }
        ctx.restore();
        drawHpBar(nb.x, nb.y - 84, 102, 8, nb.hp / nb.maxHp, "#f59e0b");
      }
      if (bossVisible) {
        ctx.save();
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef3c7";
        const shieldTag = aliveGuards > 0 ? ` 🛡-${aliveGuards * 10}%` : "";
        ctx.fillText((lang === "zh" ? "黑曜聖殿巨獸" : "OBSIDIAN WARDEN") + shieldTag, nb.x, nb.y - 92);
        ctx.restore();
      }
    }
  }

  // 3. Active 10-Second Special Relic Capture Altar
  const alt = nb.altar;
  if (alt.active && inView(alt.x, alt.y, 160)) {
    const pct = Math.max(0, Math.min(1, alt.progress / alt.captureTime));
    const pulse = 0.85 + Math.sin(time * 5) * 0.15;
    ctx.save();
    ctx.fillStyle = alt.contested
      ? "rgba(244, 63, 94, 0.20)"
      : alt.capturerTeam === "enemy"
        ? "rgba(236, 72, 153, 0.22)"
        : "rgba(253, 224, 71, 0.20)";
    ctx.beginPath();
    ctx.arc(alt.x, alt.y, alt.r, 0, Math.PI * 2);
    ctx.fill();

    // Radial 10s Progress Arc
    if (pct > 0) {
      ctx.strokeStyle = alt.contested ? "#f43f5e" : (alt.capturerTeam === "enemy" ? "#ec4899" : "#fde047");
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(alt.x, alt.y, alt.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    // Polished Heart of Sanctuary Relic Altar sprite
    const gy = alt.y - 6 + Math.sin(time * 3.5) * 4;
    const altImg = IMGS.relicAltar;
    if (altImg && altImg.complete && altImg.naturalWidth > 0) {
      const sz = 90 * pulse;
      ctx.drawImage(altImg, alt.x - sz / 2, gy - sz / 2, sz, sz);
    } else {
      drawSpriteCell(IMGS.relics, SPECIAL_BOSS_RELIC.col, SPECIAL_BOSS_RELIC.row, alt.x, gy, 54 * pulse, 54 * pulse, false, 1);
    }

    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = alt.contested ? "#fda4af" : "#fef08a";
    const rem = Math.max(0, alt.captureTime - alt.progress).toFixed(1);
    const label = alt.contested
      ? (lang === "zh" ? "⚔ 爭奪中！" : "⚔ CONTESTED!")
      : pct > 0
        ? (lang === "zh" ? `奪取聖物 ${rem}s` : `CLAIMING ${rem}s`)
        : (lang === "zh" ? "站立 10 秒奪取聖物" : "STAND 10s FOR RELIC");
    ctx.fillText(label, alt.x, alt.y + alt.r + 16);
    ctx.restore();
  }

  // 4. Golden Rotating Aura on Any Hero Carrying the Special Relic
  const carriers: any[] = [];
  if (S.kai && S.kai.hasSpecialRelic && S.kai.respawnTimer <= 0) carriers.push(S.kai);
  (S.allyPartners || []).forEach((ap: any) => { if (ap && ap.hasSpecialRelic && ap.respawnTimer <= 0) carriers.push(ap); });
  (S.enemyHeroes || []).forEach((rv: any) => { if (rv && rv.hasSpecialRelic && rv.respawnTimer <= 0) carriers.push(rv); });
  for (let i = 0; i < carriers.length; i++) {
    const c = carriers[i];
    if (!inView(c.x, c.y, 90)) continue;
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 38, time * 2.4, time * 2.4 + Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();
  }
}
