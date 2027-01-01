/**
 * Built-in S2 Loadout Skill Handlers (v8.61.0)
 * Registered into S2_SKILL_REGISTRY for O(1) plug-and-play dispatch.
 */
import { registerS2Skill, type SkillCastContext } from "./skillCatalog";

export function castBladestormS2({ S, k, ang, rk, deps }: SkillCastContext): boolean {
  k.ccImmuneTimer = Math.max(k.ccImmuneTimer || 0, 3.0);
  k.hasteTimer = Math.max(k.hasteTimer || 0, 3.0);
  k.shield = Math.max(k.shield || 0, 120 + rk * 45);
  deps.cleanseStatuses(k);
  k.slowTimer = 0;
  S.dojoBladestorm = {
    timer: 3.0,
    maxTimer: 3.0,
    tickCd: 0.01,
    radius: 148 + (rk - 1) * 10,
    dmgPerTick: k.atk * (0.62 + (rk - 1) * 0.14),
    spin: 0,
  };
  deps.startChoreography(k, "magic", { dur: 0.40, ang, skillSlot: "s2" });
  deps.addShockwave(k.x, k.y, 152, "#34d399");
  deps.spawnParticles(k.x, k.y, "#fde047", 18);
  deps.addPopup(k.x, k.y - 54, "🌀 BLADESTORM", "#6ee7b7");
  deps.AUDIO.sfx("purify");
  return true;
}

export function castCrystalFissureS2({ S, WORLD, k, ax, ay, ang, rk, deps }: SkillCastContext): boolean {
  deps.startChoreography(k, "magic", { dur: 0.34, ang, skillSlot: "s2" });
  const count = 6;
  const hitSet = new Set<any>();
  const dmg = k.atk * (1.75 + (rk - 1) * 0.36);
  for (let i = 0; i < count; i++) {
    const dist = 62 + i * 44;
    const fx = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * dist));
    const fy = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * dist));
    S.dojoFissures.push({
      x: fx,
      y: fy,
      delay: i * 0.035,
      age: 0,
      dur: 3.2,
      scale: 0.85 + (i % 2) * 0.18,
    });
    // Drifting cold frost mist clouds along the glacial fissure
    for (let m = 0; m < 3; m++) {
      S.dojoMistClouds.push({
        x: fx + (Math.random() - 0.5) * 46,
        y: fy + (Math.random() - 0.5) * 32,
        vx: (Math.random() - 0.5) * 20,
        vy: -10 - Math.random() * 14,
        r: 22 + Math.random() * 18,
        age: 0,
        dur: 2.2 + Math.random() * 1.1,
      });
    }
    deps.getEnemyTargetsInRange(fx, fy, 74).forEach((tObj: any) => {
      if (!tObj || !tObj.ref || (tObj.ref.hp || 0) <= 0 || hitSet.has(tObj.ref)) return;
      hitSet.add(tObj.ref);
      deps.damageTarget(tObj, dmg, true, "s2");
      if ((tObj.type === "rival" || tObj.type === "enemy") && (tObj.ref.hp || 0) > 0) {
        if ((tObj.ref.ccImmuneTimer || 0) <= 0) {
          deps.applyStatus(tObj.ref, "freeze", 2.2, 0, true);
          deps.applyStatus(tObj.ref, "chill", 4.0, 0, true, 2);
          tObj.ref.slowTimer = Math.max(tObj.ref.slowTimer || 0, 3.8);
        }
        // Emit extra frost mist right around each frozen target
        for (let m = 0; m < 4; m++) {
          S.dojoMistClouds.push({
            x: tObj.ref.x + (Math.random() - 0.5) * 34,
            y: tObj.ref.y + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 16,
            vy: -12 - Math.random() * 12,
            r: 20 + Math.random() * 14,
            age: 0,
            dur: 2.4,
          });
        }
      }
    });
  }
  deps.addShockwave(k.x + ax * 130, k.y + ay * 130, 155, "#7dd3fc");
  deps.spawnParticles(k.x + ax * 110, k.y + ay * 110, "#bae6fd", 20);
  deps.addPopup(k.x, k.y - 54, "❄️ CRYSTAL FISSURE", "#bae6fd");
  deps.AUDIO.sfx("s1");
  return true;
}

export function castTranquilityMeteorS2({ S, WORLD, k, ax, ay, ang, rk, deps }: SkillCastContext): boolean {
  deps.startChoreography(k, "magic", { dur: 0.38, ang, skillSlot: "s2" });
  const isVoid = S.playerFaction === "void";
  if (!isVoid) {
    // Sanctuary: Painted Sacred Lotus Mandala AoE Heal + Shield + Cleanse + Haste
    const healSelf = Math.round(k.maxHp * (0.20 + (rk - 1) * 0.04));
    const shieldAmt = 200 + rk * 65;
    k.hp = Math.min(k.maxHp, k.hp + healSelf);
    k.shield = Math.max(k.shield || 0, shieldAmt);
    k.hasteTimer = Math.max(k.hasteTimer || 0, 2.5);
    deps.cleanseStatuses(k);
    (S.allyPartners || []).forEach((ap: any) => {
      if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - k.x, ap.y - k.y) <= 320) {
        ap.hp = Math.min(ap.maxHp, ap.hp + Math.round(ap.maxHp * 0.22));
        ap.shield = Math.max(ap.shield || 0, shieldAmt);
        deps.cleanseStatuses(ap);
      }
    });
    (S.allies || []).forEach((m: any) => {
      if (m && m.hp > 0 && Math.hypot(m.x - k.x, m.y - k.y) <= 300) {
        m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.25));
      }
    });
    S.dojoMeteors.push({
      kind: "lotus",
      x: k.x,
      y: k.y,
      age: 0,
      dur: 2.8,
      impacted: true,
    });
    deps.addShockwave(k.x, k.y, 240, "#34d399");
    deps.addShockwave(k.x, k.y, 155, "#fde047");
    deps.spawnParticles(k.x, k.y, "#6ee7b7", 24);
    deps.addPopup(k.x, k.y - 54, "🪷 TRANQUILITY", "#6ee7b7");
    deps.AUDIO.sfx("purify");
  } else {
    // Void: 3 Blazing Void Meteors crashing onto aim zone / nearest enemy cluster
    const nearEnemies = deps.getEnemyTargetsInRange(k.x, k.y, 440)
      .filter((tObj: any) => tObj && tObj.ref && (tObj.ref.hp || 0) > 0);
    const centerX = nearEnemies.length ? nearEnemies[0].ref.x : Math.max(60, Math.min(WORLD.W - 60, k.x + ax * 220));
    const centerY = nearEnemies.length ? nearEnemies[0].ref.y : Math.max(80, Math.min(WORLD.H - 80, k.y + ay * 220));
    const dmg = k.atk * (1.35 + (rk - 1) * 0.30);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.4;
      const dist = i === 0 ? 0 : 74;
      S.dojoMeteors.push({
        kind: "meteor",
        x: Math.max(50, Math.min(WORLD.W - 50, centerX + Math.cos(a) * dist)),
        y: Math.max(70, Math.min(WORLD.H - 70, centerY + Math.sin(a) * dist)),
        delay: i * 0.18,
        age: 0,
        dur: 1.35,
        impactAt: 0.46,
        impacted: false,
        dmg,
        burnDps: k.atk * 0.32,
      });
    }
    deps.addPopup(k.x, k.y - 54, "☄️ VOID METEORS", "#fb923c");
    deps.AUDIO.sfx("s2");
  }
  return true;
}

registerS2Skill("bladestorm", castBladestormS2);
registerS2Skill("crystal_fissure", castCrystalFissureS2);
registerS2Skill("tranquility_meteor", castTranquilityMeteorS2);
