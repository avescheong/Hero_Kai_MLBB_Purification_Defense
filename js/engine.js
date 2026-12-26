window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.ENGINE = (function () {
  const { ASSETS, MAPS, ALLY_ARCHETYPES, MANA_COST, RIVAL_MANA_COST, RIVAL_COUNTER_RELICS, MATCH_MODES, PARALLEL_KINGS, DIFFICULTIES, BATTLE_SPELLS, RELICS, MYTHIC_RELICS, CONSUMABLES, SKILL_UPGRADES, KINGDOM_BOOSTS, APHORISMS, SKILL_GUIDE, UI } = window.KaiMLBB.DATA;
  const AUDIO = window.KaiMLBB.AUDIO;
  const TERRAIN = window.KaiMLBB.TERRAIN;
  const BANNERS = window.KaiMLBB.BANNERS;
  const COMBAT = window.KaiMLBB.COMBAT;
  const SQUAD = window.KaiMLBB.SQUAD;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  let selectedMapId = "royal_causeway";
  let WORLD = (MAPS && MAPS.royal_causeway) || window.KaiMLBB.DATA.WORLD;
  let baseZoom = WORLD.defaultZoom || 1.0;

  const IMGS = {};
  const MAX_PARTICLES = 150;
  const KEYS = new Set();

  let canvas, ctx, miniCanvas, miniCtx;
  let miniBgCache = null, miniAcc = 5, hudAcc = 0;
  const _hudCache = Object.create(null);
  function setHudText(id, val) {
    if (_hudCache[id] === val) return;
    _hudCache[id] = val;
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }
  function setHudWidth(id, pctStr) {
    const key = id + ":w";
    if (_hudCache[key] === pctStr) return;
    _hudCache[key] = pctStr;
    const el = document.getElementById(id);
    if (el) el.style.width = pctStr;
  }
  let lang = "en"; try { const sl = localStorage.getItem("kai_mlbb_lang"); if (sl === "en" || sl === "zh") lang = sl; } catch (_) {}
  let calmMode = false;
  let joyFloating = false;
  let orientationMode = "auto"; // auto | portrait | landscape
  let selectedSpellId = "flicker";
  let selectedDiffId = "balanced";
  let selectedMatchMode = "1v2_trio";
  const PARALLEL_ROTATION = ["frost", "clockwork", "solar"];
  let activeShopTab = "relics"; // relics | skills | boosts
  let targetLock = "auto";
  let renderSkillsGuideRef = null;
  let rafId = null;
  let lastTs = 0;
  let toastTimer = null;
  let announcerTimer = null;
  let bossBannerTimer = null;

  const joy = { active: false, pointerId: null, originX: 72, originY: 72, vx: 0, vy: 0, coyote: 0 };
  const aim = { active: false, pointerId: null, skill: null, dx: 1, dy: 0, canceled: false };
  const ambientMotes = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % WORLD.W,
    y: (i * 61) % WORLD.H,
    spd: 14 + (i % 5) * 6,
    phase: i * 0.7,
    size: 2.5 + (i % 3) * 1.4
  }));

  function selectMap(mapId) {
    if (!MAPS || !MAPS[mapId]) return;
    selectedMapId = mapId;
    WORLD = MAPS[mapId];
    baseZoom = WORLD.defaultZoom || 1.0;
    miniBgCache = null;
    if (TERRAIN && typeof TERRAIN.setActiveMap === "function") TERRAIN.setActiveMap(mapId);
    ambientMotes.forEach((m, i) => {
      m.x = (i * 131) % WORLD.W;
      m.y = (i * 89) % WORLD.H;
    });
    updateZoomButtons();
    const mb = document.getElementById("minimap-badge");
    if (mb && WORLD.minimapLabel) mb.textContent = WORLD.minimapLabel[lang] || WORLD.minimapLabel.en;
  }

  function updateZoomButtons() {
    const isWide = baseZoom < 0.95;
    const bq = document.getElementById("btn-zoom-quick");
    if (bq) { bq.textContent = isWide ? "0.85×" : "1×"; bq.setAttribute("aria-pressed", String(isWide)); }
    const bp = document.getElementById("btn-zoom-pause");
    if (bp) { bp.textContent = isWide ? t("zoomWide") : t("zoomNormal"); bp.setAttribute("aria-pressed", String(isWide)); }
  }

  function toggleCameraZoom() {
    baseZoom = baseZoom < 0.95 ? 1.0 : 0.85;
    updateZoomButtons();
    if (S && S.kai) addPopup(S.kai.x, S.kai.y - 68, baseZoom < 0.95 ? "0.85×" : "1.0×", "#7dd3fc");
  }

  let S = null;

  function t(key) {
    return (UI[lang] && UI[lang][key]) || UI.en[key] || key;
  }

  function loadImages() {
    Object.entries(ASSETS).forEach(([k, src]) => {
      const img = new Image();
      img.src = src;
      IMGS[k] = img;
    });
  }

  function iconBgPos(col, row) {
    return `${(col / 3) * 100}% ${(row / 3) * 100}%`;
  }

  function getDiff() {
    return DIFFICULTIES.find(d => d.id === selectedDiffId) || DIFFICULTIES[1];
  }


  function getBannerCtx() {
    return {
      S, ASSETS, PARALLEL_KINGS, lang, calmMode, AUDIO, t,
      addShockwave, spawnParticles, spawnButterfly,
      onUltStart: () => {
        if (!calmMode && S) {
          S.hitStop = Math.max(S.hitStop || 0, 0.10);
          S.camera.zoomTarget = 1.06;
          S.camera.zoomTimer = 0.55;
        }
      },
      onClash: (mode) => {
        const isCoop = mode === "coop";
        if (!calmMode && S) {
          S.hitStop = Math.max(S.hitStop || 0, 0.11);
          S.camera.zoomTarget = 1.08;
          S.camera.zoomTimer = 0.72;
          S.camera.shake = Math.max(S.camera.shake || 0, isCoop ? 7 : 9);
        }
        if (isCoop) {
          S.kai.shield = (S.kai.shield || 0) + 100;
          (S.allyPartners || (S.allyPartner ? [S.allyPartner] : [])).forEach(ap => {
            if (ap && ap.respawnTimer <= 0) ap.shield = (ap.shield || 0) + 100;
          });
          addComicCallout(S.kai.x, S.kai.y - 84, t("comicTwinBloom"), "#5eead4", "#065f46", 1.3);
          triggerComicEdge("#34d399", 0.45);
          addPopup(S.kai.x, S.kai.y - 60, "+100 SHIELD", "#5eead4");
        } else {
          const aliveBosses = (S.enemyHeroes || [S.rival]).filter(rv => rv && rv.respawnTimer <= 0);
          aliveBosses.sort((a, b) => Math.hypot(a.x - S.kai.x, a.y - S.kai.y) - Math.hypot(b.x - S.kai.x, b.y - S.kai.y));
          const targetBoss = (S._lastClashBoss && S._lastClashBoss.respawnTimer <= 0) ? S._lastClashBoss : (aliveBosses[0] || null);
          S.clashState = { active: true, timer: 1.75, maxTimer: 1.75, hits: 0, target: targetBoss };
          addComicCallout(S.kai.x, S.kai.y - 84, t("comicClash"), "#fde047", "#dc2626", 1.3);
          triggerComicEdge("#f97316", 0.50);
          addPopup(S.kai.x, S.kai.y - 60, t("ultClash"), "#fde047");
        }
      }
    };
  }
  function showBossIntroBanner(variantKey) {
    if (BANNERS) BANNERS.showBossIntroBanner(variantKey, getBannerCtx());
  }
  function showUltComicBanner(profileKey) {
    if (BANNERS) BANNERS.showUltComicBanner(profileKey, getBannerCtx());
  }
  function triggerMultiKillFx(count, fxX, fxY) {
    if (BANNERS) BANNERS.triggerMultiKillFx(count, fxX, fxY, getBannerCtx());
  }

  function createParallelRival(variantKey, diff, level = 1, slotId = 99998, hpScale = 1.0, laneSign = 1) {
    const pk = PARALLEL_KINGS[variantKey] || PARALLEL_KINGS.frost;
    const lvlScale = Math.max(0, level - 1);
    const maxHp = Math.round((1220 * pk.hpMult + lvlScale * 135) * diff.multHp * hpScale);
    const atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0));
    const offsetY = pk.laneOffsetY * laneSign;
    return {
      id: slotId,
      hpScale,
      laneSign,
      isParallel: true,
      variantKey: pk.key,
      imgKey: pk.imgKey,
      nativeFacing: pk.nativeFacing || 1,
      color: pk.color,
      aura: pk.aura,
      engageSlot: "kai",
      laneOffsetY: offsetY,
      x: WORLD.RIFT.x - (slotId === 99997 ? 355 : 320),
      y: clamp(WORLD.LANE_Y + offsetY, 260, WORLD.H - 220),
      vx: 0, vy: 0,
      facing: -1,
      r: 27,
      level, xp: 0, nextXp: 130 + lvlScale * 48,
      relicsOwned: 0, relics: [], shards: 60,
      hp: maxHp, maxHp,
      mp: 240, maxMp: 240, mpRegen: 8.0,
      atk, speed: pk.speed, cdMult: 1.0,
      attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0,
      statuses: {}, freezeImmuneTimer: 0, reactionCd: 0, meleeResist: 0, skillResist: 0, lifesteal: 0,
      atkCd: 0, s1Cd: 3.5, s2Cd: 7.5, ultCd: 16.0,
      dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0, lotusMarkTimer: 0,
      recallTimer: 0, respawnTimer: 0,
      retreating: false, slowTimer: 0, stunTimer: 0, flashTimer: 0,
      inBush: false, stealthRevealT: 0,
      animT: 0, smoothTilt: 0
    };
  }

  function buildEnemyParallelList(diff) {
    if (selectedMatchMode === "1v2_frost") return [createParallelRival("frost", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_clockwork") return [createParallelRival("clockwork", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_solar") return [createParallelRival("solar", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v2_trio") return [createParallelRival("frost", diff, 1, 99998, 1.0, 1)];
    if (selectedMatchMode === "1v3_gauntlet") return [
      createParallelRival("frost", diff, 1, 99998, 0.82, 1),
      createParallelRival("solar", diff, 1, 99997, 0.82, -1)
    ];
    if (selectedMatchMode === "2v4_squad") return [
      createParallelRival("frost", diff, 1, 99998, 0.76, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.76, -1),
      createParallelRival("solar", diff, 1, 99996, 0.76, 0.65)
    ];
    if (selectedMatchMode === "2v5_legend") return [
      createParallelRival("frost", diff, 1, 99998, 0.70, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.70, -1),
      createParallelRival("solar", diff, 1, 99996, 0.70, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.70, -0.65)
    ];
    if (selectedMatchMode === "3v5_vanguard") return [
      createParallelRival("frost", diff, 1, 99998, 0.78, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.78, -1),
      createParallelRival("solar", diff, 1, 99996, 0.78, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.78, -0.65)
    ];
    if (selectedMatchMode === "4v5_sanctuary") return [
      createParallelRival("frost", diff, 1, 99998, 0.88, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.88, -1),
      createParallelRival("solar", diff, 1, 99996, 0.88, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.88, -0.65)
    ];
    if (selectedMatchMode === "2v7_swarm") return [
      createParallelRival("frost", diff, 1, 99998, 0.62, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.62, -1),
      createParallelRival("solar", diff, 1, 99996, 0.62, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.62, -0.65),
      createParallelRival("venom", diff, 1, 99994, 0.62, 0.9),
      createParallelRival("storm", diff, 1, 99993, 0.62, -0.9)
    ];
    if (selectedMatchMode === "4v7_omega") return [
      createParallelRival("frost", diff, 1, 99998, 0.78, 1),
      createParallelRival("clockwork", diff, 1, 99997, 0.78, -1),
      createParallelRival("solar", diff, 1, 99996, 0.78, 0.65),
      createParallelRival("phantom", diff, 1, 99995, 0.78, -0.65),
      createParallelRival("venom", diff, 1, 99994, 0.78, 0.9),
      createParallelRival("storm", diff, 1, 99993, 0.78, -0.9)
    ];
    return [];
  }

  function createInitialState() {
    const diff = getDiff();
    const allyTowers = structuredClone(WORLD.ALLIED_TOWERS).map(tw => ({
      ...tw, team: "ally", hp: tw.maxHp, cd: 0, range: 305, shield: 0, lockTarget: null, ramp: 0
    }));
    const enemyTowers = structuredClone(WORLD.ENEMY_TOWERS).map(tw => ({
      ...tw, team: "enemy", hp: tw.maxHp, cd: 0, range: 305, shield: 0, lockTarget: null, ramp: 0
    }));
    const rivalScale = selectedMatchMode === "4v5_sanctuary" ? 0.88
      : ((selectedMatchMode === "3v5_vanguard" || selectedMatchMode === "4v7_omega") ? 0.78
      : (selectedMatchMode === "2v4_squad" ? 0.76
      : (selectedMatchMode === "2v5_legend" ? 0.70
      : (selectedMatchMode === "2v7_swarm" ? 0.62 : 1.0))));
    const parallels = buildEnemyParallelList(diff);
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    if (lanes.length > 1) {
      parallels.forEach((rv, idx) => {
        rv.laneIndex = (idx + 1) % lanes.length;
        rv.y = clamp(lanes[rv.laneIndex] + (rv.laneOffsetY * 0.3), 240, WORLD.H - 220);
      });
    }
    const allyPartners = (SQUAD && typeof SQUAD.createAllySquad === "function")
      ? SQUAD.createAllySquad(selectedMatchMode, WORLD, diff)
      : [];
    const allyPartner = allyPartners[0] || null;
    const state = {
      running: false,
      paused: false,
      ended: false,
      time: 0,
      hitStop: 0,
      waveTimer: 1.4,
      colossusTimer: 22,
      kaiKills: 0, multiKillCount: 0, multiKillTimer: 0, multiKillFlash: 0, multiKillFlashCol: "#fde047",
      rivalKills: 0,
      purifiedTotal: 0,
      minionsCleared: 0,
      lastHits: 0,
      towerDamageDealt: 0,
      neutralsCleared: 0,
      secretsClaimed: 0,
      bossPurifications: { void: 0, frost: 0, clockwork: 0, solar: 0, phantom: 0, venom: 0, storm: 0 },
      partnerAssists: 0,
      lastVictory: false,
      sunlitFrontX: WORLD.W * 0.48,
      unlockedAphorisms: [],
      nextId: 1,
      heart: { ...structuredClone(WORLD.HEART), team: "ally", hp: WORLD.HEART.maxHp },
      rift: { ...structuredClone(WORLD.RIFT), team: "enemy", hp: WORLD.RIFT.maxHp },
      towers: [...allyTowers, ...enemyTowers],
      kai: {
        x: WORLD.HEART.x + 215,
        y: WORLD.LANE_Y,
        vx: 0, vy: 0,
        facing: 1,
        r: 22,
        level: 1, xp: 0, nextXp: 130,
        hp: 1120, maxHp: 1120,
        mp: 260, maxMp: 260, mpRegen: 8,
        shield: 0,
        atk: 54,
        atkCd: 0, atkCdMult: 1,
        cdMult: 1,
        speed: 214,
        shards: 60,
        relics: [],
        itemCds: {},
        inventory: [null, null, null, null, null, null],
        poisonMelee: false,
        speedBuffT: 0, vitBuffT: 0, manaBuffT: 0, hasteTimer: 0, wardTimer: 0,
        attackAnimT: 0, castAnimT: 0, hitAnimT: 0, spinAnimT: 0, swingAng: 0,
        statuses: {}, freezeImmuneTimer: 0, reactionCd: 0,
        skillRanks: { s1: 1, s2: 1, ult: 1 },
        passiveStacks: 0,
        resonance: 20,      // 0..100% Kindness Resonance
        overdriveTimer: 0,  // 10s Radiant Blooming Overdrive!
        cds: { s1: 0, s2: 0, ult: 0, spell: 0, regen: 0, recall: 0 },
        ultTimer: 0,
        ultTickCd: 0,
        s2PendingBloom: null,
        parryWindow: 0,
        _parriedThisDash: false,
        bufferedAction: null,
        bufferTimer: 0,
        dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0,
        recallTimer: 0,
        revitalizeTimer: 0, revX: 0, revY: 0,
        blessingTimer: 0,
        respawnTimer: 0,
        inBush: false, stealthRevealT: 0,
        animT: 0
      },
      rival: {
        id: 99999,
        x: WORLD.RIFT.x - 280,
        y: WORLD.LANE_Y,
        vx: 0, vy: 0,
        facing: -1,
        r: 28,
        level: 1, xp: 0, nextXp: 130, relicsOwned: 0,
        relics: [],
        shards: 60,
        hp: Math.round(1280 * diff.multHp * rivalScale),
        maxHp: Math.round(1280 * diff.multHp * rivalScale),
        mp: 240, maxMp: 240, mpRegen: 7.5,
        atk: Math.round(46 * diff.multAtk * (rivalScale < 1 ? 0.90 : 1.0)),
        speed: 196,
        cdMult: 1.0,
        variantKey: "void",
        engageSlot: "kai",
        attackAnimT: 0, castAnimT: 0, ultAnimT: 0, hitAnimT: 0,
        statuses: {}, freezeImmuneTimer: 0, reactionCd: 0,
        meleeResist: 0,
        skillResist: 0,
        lifesteal: 0,
        atkCd: 0, s1Cd: 2.5, s2Cd: 6.0, ultCd: 14.0,
        dashTimer: 0, dashVx: 0, dashVy: 0,
      terrainZone: "meadow", terrainSpeedMult: 1, terrainMpRegenMult: 1,
      terrainCurrVx: 0, terrainCurrVy: 0, breezeTimer: 0, riverTideTimer: 0,
      combatTimer: 0, ambushReady: 0,
        recallTimer: 0,
        respawnTimer: 0,
        retreating: false,
        slowTimer: 0,
        stunTimer: 0,
        lotusMarkTimer: 0,
        flashTimer: 0,
        inBush: false, stealthRevealT: 0,
        animT: 0
      },
      rival2: parallels[0] || null,
      rival3: parallels[1] || null,
      parallelRivals: parallels,
      allyPartner,
      allyPartners,
      allyHeroes: [],
      enemyHeroes: [],
      parallelRotIdx: 0,
      allies: [],
      enemies: [],
      neutrals: (WORLD.NEUTRAL_CAMPS || []).map(c => ({
        ...c, homeX: c.x, homeY: c.y, r: 28, hp: c.maxHp, aggro: null,
        respawnTimer: 0, atkCd: 0, slowTimer: 0, flashTimer: 0, animT: Math.random() * 4, statuses: {}
      })),
      secrets: (WORLD.SECRET_SHRINES || []).map(sc => ({
        ...sc, r: 34, hp: sc.maxHp, discovered: false, claimed: false,
        flashTimer: 0, animT: 0
      })),
      pickups: [],
      projectiles: [],
      telegraphs: [],
      slashes: [],
      afterimages: [],
      statusBursts: [],
      vfxBursts: [],
      voidBursts: [],
      elemBursts: [],
      shockwaves: [],
      particles: [],
      butterflies: [],
      popups: [],
      comicCallouts: [],
      comicEdgeFx: null,
      clashState: null,
      pendingCounterUlt: null,
      pendingPartnerUlt: null,
      firstClashDone: false,
      _lastClashBoss: null,
      terrain: TERRAIN ? TERRAIN.createTerrainState() : null,
      camera: { x: 0, y: 0, shake: 0, zoom: baseZoom, zoomTarget: 1, zoomTimer: 0 }
    };
    state.allyHeroes = [state.kai, ...state.allyPartners];
    state.enemyHeroes = [state.rival, ...state.parallelRivals];
    return state;
  }

  function releaseJoystick() {
    joy.active = false;
    joy.pointerId = null;
    joy.vx = 0; joy.vy = 0; joy.coyote = 0;
    const knob = document.getElementById("joy-knob");
    const base = document.getElementById("joy-base");
    if (knob) { knob.style.left = "47px"; knob.style.top = "47px"; }
    if (base) { base.style.left = "12px"; base.style.top = "12px"; }
  }

  function clearInputs() {
    KEYS.clear();
    releaseJoystick();
    aim.active = false; aim.pointerId = null; aim.skill = null;
    const cz = document.getElementById("cancel-cast-zone");
    if (cz) cz.classList.remove("visible", "armed");
  }

  function showAnnouncer(text) {
    const el = document.getElementById("announcer-ribbon");
    if (!el) return;
    el.textContent = text;
    el.classList.add("visible");
    if (announcerTimer) clearTimeout(announcerTimer);
    announcerTimer = setTimeout(() => el.classList.remove("visible"), 2600);
  }

  function showAphorismToast(aphKey) {
    const aph = APHORISMS.find(a => a.key === aphKey);
    if (!aph) return;
    if (S && !S.unlockedAphorisms.includes(aphKey)) S.unlockedAphorisms.push(aphKey);
    const toast = document.getElementById("aphorism-toast");
    if (!toast) return;
    toast.querySelector(".toast-tag").textContent = aph.tag[lang];
    toast.querySelector(".toast-quote").textContent = lang === "zh" ? `${aph.zh} — ${aph.en}` : `${aph.en} (${aph.zh})`;
    toast.classList.add("visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 5000);
  }

  function addPopup(x, y, text, color = "#fde047") {
    if (S.popups.length > 26) S.popups.shift();
    S.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function addShockwave(x, y, maxR, color) {
    if (S.shockwaves.length > 18) S.shockwaves.shift();
    S.shockwaves.push({ x, y, r: 16, maxR, color, life: 0.42, maxLife: 0.42 });
  }

  function spawnParticles(x, y, color, count) {
    const cap = calmMode ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < cap; i++) {
      if (S.particles.length >= MAX_PARTICLES) S.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      S.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 2.5 + Math.random() * 3.5, color,
        life: 0.42 + Math.random() * 0.36, maxLife: 0.78
      });
    }
  }

  function spawnButterfly(x, y) {
    if (S.butterflies.length > 40) S.butterflies.shift();
    S.butterflies.push({
      x, y, vx: (Math.random() - 0.5) * 48, vy: -36 - Math.random() * 44,
      phase: Math.random() * Math.PI * 2, life: 2.3
    });
  }

  function addComicCallout(x, y, text, fill = "#fde047", stroke = "#090d16", scale = 1.0) {
    if (!S || !S.comicCallouts) return;
    if (S.comicCallouts.length >= 10) S.comicCallouts.shift();
    S.comicCallouts.push({
      x, y, text, fill, stroke, scale,
      tilt: (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.08),
      life: 0.92, maxLife: 0.92
    });
  }

  function triggerComicEdge(color = "#fde047", dur = 0.42) {
    if (!S || calmMode) return;
    S.comicEdgeFx = { timer: dur, maxTimer: dur, color };
  }

  function isUnitAllySide(unit) {
    return unit === S.kai || (S.allyPartners && S.allyPartners.includes(unit)) || S.allies.includes(unit);
  }

  function applyDamageToAllyPartner(partner, dmg) {
    if (!partner || partner.respawnTimer > 0) return;
    if (partner.statuses && partner.statuses.shred) dmg = Math.round(dmg * 1.18);
    if (partner.statuses && partner.statuses.freeze) {
      dmg = Math.round(dmg * 1.35);
      delete partner.statuses.freeze;
      partner.freezeImmuneTimer = 4.5;
      S.elemBursts.push({ x: partner.x, y: partner.y, row: 0, colOverride: 3, rot: 0, size: 120, life: 0.4, maxLife: 0.4 });
      AUDIO.sfx("shatter");
    }
    let rem = Math.max(1, Math.round(dmg));
    if (partner.shield > 0) {
      const abs = Math.min(partner.shield, rem);
      partner.shield -= abs;
      rem -= abs;
    }
    partner.hp = Math.max(0, partner.hp - rem);
    partner.hitAnimT = 0.14;
    partner.combatTimer = 3.5;
    if (partner.hp <= 0) {
      partner.respawnTimer = 8.5;
      partner.statuses = {};
      partner.shield = 0;
      addPopup(partner.x, partner.y - 38, t("respawning"), "#fda4af");
    }
  }

  function triggerSteamReaction(unit) {
    if (!unit || !S) return;
    if (unit.statuses) delete unit.statuses.burn;
    S.elemBursts.push({ x: unit.x, y: unit.y - 10, row: 3, colOverride: 1, rot: 0, size: 155, life: 0.55, maxLife: 0.55 });
    spawnParticles(unit.x, unit.y - 10, "#e0f2fe", 14);
    addComicCallout(unit.x, unit.y - 62, t("comicSteam"), "#e0f2fe", "#0369a1", 1.08);
    AUDIO.sfx("steam_hiss");
    // Blind opposing units within 130px (-35% outgoing dmg for 2.2s)
    const srcIsAlly = isUnitAllySide(unit);
    const allUnits = [S.kai, ...(S.allyPartners || []), ...(S.enemyHeroes || [S.rival]), ...S.enemies].filter(u => u && u.hp > 0 && (u.respawnTimer || 0) <= 0);
    allUnits.forEach(other => {
      if (isUnitAllySide(other) === srcIsAlly) return;
      if (Math.hypot(other.x - unit.x, other.y - unit.y) <= 130) {
        if (!other.statuses) other.statuses = {};
        other.statuses.blind = { type: "blind", t: 2.2, maxT: 2.2, stacks: 1, fromKai: srcIsAlly };
      }
    });
  }

  function triggerResonantBind(targetUnit) {
    if (!targetUnit || targetUnit.hp <= 0 || (targetUnit.lotusMarkTimer || 0) <= 0) return false;
    const k = S.kai;
    targetUnit.lotusMarkTimer = 0;
    const burst = Math.round(k.atk * 0.85);
    const tType = targetUnit.isColossus ? "enemy" : "rival";
    damageTarget({ type: tType, ref: targetUnit }, burst, true, "skill");
    k.mp = Math.min(k.maxMp, k.mp + 25);
    k.cds.s2 = Math.max(0, k.cds.s2 - 1.5);
    if (S.allyPartner && S.allyPartner.respawnTimer <= 0) {
      S.allyPartner.mp = Math.min(S.allyPartner.maxMp, S.allyPartner.mp + 25);
    }
    S.vfxBursts.push({ x: targetUnit.x, y: targetUnit.y, row: 2, rot: 0, size: 175, life: 0.36, maxLife: 0.36 });
    addShockwave(targetUnit.x, targetUnit.y, 125, "#5eead4");
    addComicCallout(targetUnit.x, targetUnit.y - 72, t("comicBind"), "#5eead4", "#0f766e", 1.15);
    AUDIO.sfx("lotus_pop");
    return true;
  }

  function registerClashHit(isHeavy = false) {
    if (!S || !S.clashState || !S.clashState.active) return;
    S.clashState.hits += isHeavy ? 2 : 1;
    if (S.clashState.hits < 2) return;
    const boss = S.clashState.target;
    S.clashState = null;
    const bx = (boss && boss.respawnTimer <= 0) ? boss.x : S.kai.x + S.kai.facing * 90;
    const by = (boss && boss.respawnTimer <= 0) ? boss.y : S.kai.y;
    const breakDmg = Math.round(S.kai.atk * 1.4);
    getEnemyTargetsInRange(bx, by, 210).forEach(tObj => {
      damageTarget(tObj, breakDmg, true, "ult");
      if (tObj.type === "rival" || tObj.type === "enemy") {
        tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.1);
      }
    });
    S.kai.shield = (S.kai.shield || 0) + 120;
    addResonance(25);
    if (!calmMode) {
      S.hitStop = Math.max(S.hitStop || 0, 0.07);
      S.camera.shake = Math.max(S.camera.shake || 0, 10);
    }
    addShockwave(bx, by, 220, "#fde047");
    addShockwave(bx, by, 150, "#34d399");
    S.vfxBursts.push({ x: bx, y: by, row: 2, rot: 0, size: 280, life: 0.45, maxLife: 0.45 });
    spawnParticles(bx, by, "#fde047", 26);
    addComicCallout(bx, by - 78, t("comicClashBreak"), "#fef08a", "#ea580c", 1.45);
    triggerComicEdge("#34d399", 0.42);
    AUDIO.sfx("clash_break");
  }

  function executeBossCounterUlt(rv) {
    if (!rv || rv.respawnTimer > 0 || rv.hp <= 0 || (rv.statuses && rv.statuses.freeze) || (rv.stunTimer || 0) > 0) return;
    const diff = getDiff();
    const k = S.kai;
    rv.mp = Math.max(0, rv.mp - 70);
    rv.ultCd = 20.0 * diff.cdMult * (rv.cdMult || 1.0);
    rv.ultAnimT = 0.56;
    S._lastClashBoss = rv;
    const vKey = rv.variantKey || "void";
    showUltComicBanner(vKey);
    const aimAng = Math.atan2(k.y - rv.y, k.x - rv.x);
    if (vKey === "frost") {
      S.telegraphs.push({ x: rv.x, y: rv.y, r: 215, t: 0.55, maxT: 0.55, dmg: Math.round(rv.atk * 1.95), color: "#38bdf8", kind: "frost", fromRival: true, fromRivalRef: rv, slowOnHit: 2.8, statusType: "chill", statusStacks: 2, hitsAllies: true });
    } else if (vKey === "clockwork") {
      S.telegraphs.push({ x: rv.x, y: rv.y, r: 140, aimAng, t: 0.45, maxT: 0.45, dmg: Math.round(rv.atk * 1.25), color: "#10b981", kind: "clockwork", fromRival: true, fromRivalRef: rv, spawnVolley: true, statusType: "chrono" });
    } else if (vKey === "solar") {
      S.telegraphs.push({ x: clamp(k.x, 140, WORLD.W - 140), y: clamp(k.y, 180, WORLD.H - 160), r: 115, t: 0.72, maxT: 0.72, dmg: Math.round(rv.atk * 1.65), color: "#f97316", kind: "solar", fromRival: true, fromRivalRef: rv, statusType: "burn", hitsAllies: true });
    } else if (vKey === "phantom") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 160, t: 0.85, maxT: 0.85, dmg: Math.round(rv.atk * 1.7), color: "#d946ef", kind: "void", fromRival: true, fromRivalRef: rv, slowOnHit: 2.2, statusType: "poison", statusSilence: 1.0, hitsAllies: true });
    } else if (vKey === "venom") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 195, t: 0.78, maxT: 0.78, dmg: Math.round(rv.atk * 1.78), color: "#84cc16", kind: "venom", fromRival: true, fromRivalRef: rv, statusType: "poison", statusStacks: 2, statusShred: 4.5, hitsAllies: true });
    } else if (vKey === "storm") {
      S.telegraphs.push({ x: k.x, y: k.y, r: 130, t: 0.62, maxT: 0.62, dmg: Math.round(rv.atk * 1.82), color: "#eab308", kind: "storm", fromRival: true, fromRivalRef: rv, statusType: "chrono", statusSilence: 0.85, hitsAllies: true });
      AUDIO.sfx("storm_ult");
      return;
    } else {
      S.telegraphs.push({ x: k.x, y: k.y, r: 118, t: 1.48, maxT: 1.48, dmg: Math.round((130 + rv.level * 12) * diff.multAtk), color: "#ec4899", kind: "void", fromRival: true, fromRivalRef: rv, statusSilence: 1.0, statusShred: 4.0 });
    }
    AUDIO.sfx("void_ult");
  }

  function isKaiAtBaseShop() {
    if (!S || !S.kai) return false;
    const k = S.kai;
    const dShop = Math.hypot(k.x - WORLD.SHOP_ZONE.x, k.y - WORLD.SHOP_ZONE.y);
    const dHeart = Math.hypot(k.x - WORLD.HEART.x, k.y - WORLD.HEART.y);
    return dShop <= WORLD.SHOP_ZONE.r + 30 || dHeart <= 285;
  }

  function gainKaiXp(amount) {
    const k = S.kai;
    if (k.level >= 15) return;
    k.xp += amount;
    while (k.xp >= k.nextXp && k.level < 15) {
      k.xp -= k.nextXp;
      k.level++;
      k.nextXp = Math.round(k.nextXp * 1.24);
      k.maxHp += 105;
      k.hp = Math.min(k.maxHp, k.hp + 145);
      k.maxMp += 24;
      k.mp = Math.min(k.maxMp, k.mp + 45);
      k.mpRegen += 0.6;
      k.atk += 9;
      k.speed += 2.5;
      addPopup(k.x, k.y - 58, `Lv.${k.level} ↑`, "#fde047");
      addShockwave(k.x, k.y, 110, "#fde047");
      spawnParticles(k.x, k.y, "#fde047", 16);
      AUDIO.sfx("buy");
    }
  }

  function rivalBuyCounterRelic() {
    const rv = S.rival;
    const k = S.kai;
    if (!rv || rv.relics.length >= 6) return;
    const available = RIVAL_COUNTER_RELICS.filter(r => !rv.relics.includes(r.id) && rv.shards >= r.cost);
    if (!available.length) return;
    // Adaptive counter-pick scoring based on Kai's equipped relics & skill ranks
    const kaiSkillHeavy = (k.skillRanks.s1 + k.skillRanks.s2 + k.skillRanks.ult >= 5) || k.relics.includes("lotus_dew") || k.relics.includes("bodhi_emblem");
    const kaiMeleeHeavy = k.relics.includes("bamboo_staff") || k.relics.includes("marigold_crown");
    const kaiTanky = k.relics.includes("sunlit_cloak") || k.relics.includes("orchid_charm") || k.maxHp >= 1500;
    const kaiFast = k.relics.includes("marigold_crown");
    available.sort((a, b) => {
      const score = (r) => {
        let sc = 0;
        if (r.counterTag === "skill" && kaiSkillHeavy) sc += 40;
        if (r.counterTag === "melee" && (kaiMeleeHeavy || !kaiSkillHeavy)) sc += 32;
        if (r.counterTag === "tank" && kaiTanky) sc += 36;
        if (r.counterTag === "speed" && kaiFast) sc += 30;
        if (r.counterTag === "mana" && rv.mp < rv.maxMp * 0.45) sc += 38;
        if (r.counterTag === "late" && rv.level >= 7) sc += 45;
        return sc - r.cost * 0.05;
      };
      return score(b) - score(a);
    });
    const pick = available[0];
    rv.shards -= pick.cost;
    rv.relics.push(pick.id);
    rv.relicsOwned = rv.relics.length;
    pick.apply(rv);
    const rName = pick.name[lang] || pick.name.en;
    addPopup(rv.x, rv.y - 72, `${t("rivalForged")} ${rName}!`, "#d8b4fe");
    addShockwave(rv.x, rv.y, 110, "#c084fc");
    showAnnouncer(`${t("rivalForged")} ${rName}!`);
  }

  function gainRivalXp(amount) {
    const rv = S.rival;
    if (!rv || rv.level >= 15) return;
    const diff = getDiff();
    rv.xp += amount * (diff.xpMult || 1.0);
    while (rv.xp >= rv.nextXp && rv.level < 15) {
      rv.xp -= rv.nextXp;
      rv.level++;
      rv.nextXp = Math.round(rv.nextXp * 1.24);
      rv.maxHp += Math.round(115 * diff.multHp);
      rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(150 * diff.multHp));
      rv.maxMp += 28;
      rv.mp = Math.min(rv.maxMp, rv.mp + 45);
      rv.mpRegen += 0.85;
      rv.atk += Math.round(8 * diff.multAtk);
      rv.speed += 2.2;
      rv.shards += 55;
      if (rv.respawnTimer <= 0) {
        addPopup(rv.x, rv.y - 62, `Bug King Lv.${rv.level} ↑`, "#f472b6");
        addShockwave(rv.x, rv.y, 105, "#c084fc");
      }
      if (Math.hypot(rv.x - WORLD.RIFT.x, rv.y - WORLD.RIFT.y) < 340) {
        rivalBuyCounterRelic();
      }
    }
  }

  function addResonance(amount) {
    const k = S.kai;
    if (k.overdriveTimer > 0) return;
    k.resonance = Math.min(100, k.resonance + amount);
  }

  function triggerOverdrive() {
    const k = S.kai;
    if (!S || !S.running || k.respawnTimer > 0 || k.overdriveTimer > 0 || k.resonance < 100) return;
    k.resonance = 0;
    k.overdriveTimer = 10.0;
    k.shield = Math.max(k.shield, 260);
    AUDIO.sfx("victory");
    addShockwave(k.x, k.y, 260, "#fde047");
    spawnParticles(k.x, k.y, "#fde047", 30);
    for (let i = 0; i < 6; i++) spawnButterfly(k.x, k.y);
    showAnnouncer(t("annOverdrive"));
    showAphorismToast("streak");
  }

  /* === STATUS EFFECTS ENGINE (v6.0 Expanded Statuses + 4 Elemental Reactions + Studio VFX Reuse) === */
  function applyStatus(unit, type, duration, dps = 0, fromKai = true, addStacks = 1) {
    if (!unit || unit.hp <= 0) return;
    if (!unit.statuses) unit.statuses = {};
    // Reaction: Burn in Water -> Scalding Steam Cloud Blind!
    if (type === "burn" && TERRAIN && TERRAIN.isWaterZone(unit.terrainZone)) {
      triggerSteamReaction(unit);
      return;
    }
    if (type === "freeze") {
      if ((unit.freezeImmuneTimer || 0) > 0) return;
      delete unit.statuses.chill;
      unit.statuses.freeze = { type: "freeze", t: Math.max(unit.statuses.freeze ? unit.statuses.freeze.t : 0, duration || 1.15), maxT: duration || 1.15, stacks: 1, fromKai };
      S.elemBursts.push({ x: unit.x, y: unit.y, row: 0, colOverride: 0, rot: 0, size: 112, life: 0.45, maxLife: 0.45 });
      addPopup(unit.x, unit.y - 52, t("popFrozen"), "#7dd3fc");
      AUDIO.sfx("freeze");
      return;
    }
    if (type === "silence") {
      unit.statuses.silence = { type: "silence", t: Math.max(unit.statuses.silence ? unit.statuses.silence.t : 0, duration || 1.0), maxT: duration || 1.0, stacks: 1, fromKai };
      AUDIO.sfx("silence");
      return;
    }
    if (type === "chrono") {
      const was = Boolean(unit.statuses.chrono);
      unit.statuses.chrono = { type: "chrono", t: Math.max(was ? unit.statuses.chrono.t : 0, duration || 3.5), maxT: duration || 3.5, stacks: 1, fromKai };
      if (!was) AUDIO.sfx("chrono_drag");
      return;
    }
    if (type === "shred" || type === "blind") {
      unit.statuses[type] = { type, t: Math.max(unit.statuses[type] ? unit.statuses[type].t : 0, duration || 3.5), maxT: duration || 3.5, stacks: 1, fromKai };
      return;
    }
    const cur = unit.statuses[type];
    const stacks = cur ? Math.min(3, cur.stacks + addStacks) : Math.min(3, addStacks);
    // Reaction: Chill + Water OR 3x Chill -> Deep Freeze!
    if (type === "chill") {
      const inWater = TERRAIN && TERRAIN.isWaterZone(unit.terrainZone);
      if ((unit.freezeImmuneTimer || 0) <= 0 && (stacks >= 3 || inWater)) {
        applyStatus(unit, "freeze", 1.15, 0, fromKai, 1);
        return;
      }
      unit.statuses.chill = { type: "chill", t: Math.max(cur ? cur.t : 0, duration || 3.5), maxT: duration || 3.5, stacks, fromKai };
      return;
    }
    unit.statuses[type] = {
      type,
      t: Math.max(cur ? cur.t : 0, duration),
      maxT: duration,
      tickCd: cur ? cur.tickCd : 0.45,
      dps: Math.max(cur ? cur.dps : 0, dps),
      stacks,
      fromKai,
      lastX: cur ? cur.lastX : unit.x,
      lastY: cur ? cur.lastY : unit.y
    };
    // Reaction: Poison + Burn -> Spore Bloom Detonation!
    if (((type === "burn" && unit.statuses.poison) || (type === "poison" && unit.statuses.burn)) && (unit.reactionCd || 0) <= 0) {
      unit.reactionCd = 2.4;
      unit.statuses.poison.stacks -= 1;
      unit.statuses.burn.stacks -= 1;
      if (unit.statuses.poison.stacks <= 0) delete unit.statuses.poison;
      if (unit.statuses.burn.stacks <= 0) delete unit.statuses.burn;
      const boomDmg = Math.round((fromKai ? S.kai.atk : S.rival.atk) * 0.95);
      const srcIsAlly = fromKai;
      S.statusBursts.push({ x: unit.x, y: unit.y, row: 0, size: 145, life: 0.46, maxLife: 0.46 });
      S.vfxBursts.push({ x: unit.x, y: unit.y, row: 2, rot: 0, size: 155, life: 0.42, maxLife: 0.42 });
      addShockwave(unit.x, unit.y, 135, "#a3e635");
      addComicCallout(unit.x, unit.y - 68, t("comicSporeBoom"), "#a3e635", "#14532d", 1.15);
      AUDIO.sfx("spore_detonate");
      if (srcIsAlly) {
        getEnemyTargetsInRange(unit.x, unit.y, 135).forEach(tObj => damageTarget(tObj, boomDmg, true, "skill"));
      } else if (Math.hypot(S.kai.x - unit.x, S.kai.y - unit.y) <= 135) {
        applyDamageToKai(boomDmg, true);
      }
    }
  }

  function cleanseStatuses(unit) {
    if (!unit || !unit.statuses) return false;
    const keys = Object.keys(unit.statuses);
    if (!keys.length) return false;
    unit.statuses = {};
    S.statusBursts.push({ x: unit.x, y: unit.y, row: 3, life: 0.48, maxLife: 0.48, size: 96 });
    addPopup(unit.x, unit.y - 52, t("statusCleansed"), "#67e8f9");
    return true;
  }

  function updateUnitStatuses(unit, dt, unitKind) {
    if (!unit || !unit.statuses || unit.hp <= 0) return;
    unit.freezeImmuneTimer = Math.max(0, (unit.freezeImmuneTimer || 0) - dt);
    unit.reactionCd = Math.max(0, (unit.reactionCd || 0) - dt);
    for (const type of Object.keys(unit.statuses)) {
      const st = unit.statuses[type];
      st.t -= dt;
      if (type === "poison" || type === "burn" || type === "bleed") {
        st.tickCd = (st.tickCd || 0.45) - dt;
        if (st.tickCd <= 0) {
          st.tickCd = 0.65;
          let tickDmg = st.dps * 0.65 * (1 + (st.stacks - 1) * 0.25);
          if (type === "burn") {
            tickDmg += (unit.maxHp || 400) * 0.018;
          } else if (type === "bleed") {
            const moved = Math.hypot((unit.x || 0) - st.lastX, (unit.y || 0) - st.lastY);
            if (moved > 14) tickDmg *= 1.5; // Moving amplifies Briar Bleed!
          }
          st.lastX = unit.x; st.lastY = unit.y;
          const dmg = Math.max(4, Math.round(tickDmg));
          const icon = type === "poison" ? "☠" : (type === "burn" ? "🔥" : "🩸");
          const col = type === "poison" ? "#4ade80" : (type === "burn" ? "#fb923c" : "#fb7185");
          if (unitKind === "kai") {
            applyDamageToKai(dmg);
            addPopup(unit.x + (Math.random() - 0.5) * 18, unit.y - 42, `-${dmg} ${icon}`, col);
          } else if (unitKind === "partner") {
            applyDamageToAllyPartner(unit, dmg);
          } else {
            damageTarget({ type: unitKind, ref: unit }, dmg, st.fromKai, "skill");
            addPopup(unit.x + (Math.random() - 0.5) * 18, unit.y - 38, `${dmg} ${icon}`, col);
          }
        }
      }
      if (st.t <= 0) {
        if (type === "freeze") unit.freezeImmuneTimer = 4.5;
        delete unit.statuses[type];
      }
    }
  }

  function renderUnitStatuses(unit, x, y, size) {
    if (!unit || !unit.statuses) return;
    const keys = Object.keys(unit.statuses);
    if (!keys.length) return;
    const rowMap = { poison: 0, burn: 1, bleed: 2 };
    if (IMGS.statusVfx && IMGS.statusVfx.complete && IMGS.statusVfx.naturalWidth > 0) {
      keys.forEach((type, idx) => {
        const row = rowMap[type];
        if (row === undefined) return;
        const frame = Math.floor(S.time * 7 + idx * 2) % 4;
        const ox = (idx - (keys.length - 1) / 2) * 18;
        drawSpriteCell(IMGS.statusVfx, frame, row, x + ox, y - 4, size, size, false, 0.9);
      });
    }
    // v6.0 Zero-Quota Studio Asset Overlays (CUSTOM_26 & CUSTOM_20)
    if (unit.statuses.chrono && IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      ctx.save();
      ctx.translate(x, y + 6);
      ctx.rotate(S.time * 1.4);
      drawSpriteCell(IMGS.elemVfx, 0, 1, 0, 0, size * 0.92, size * 0.92, false, 0.62);
      ctx.restore();
    }
    if (unit.statuses.silence && IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      const sFrame = Math.floor(S.time * 7) % 4;
      drawSpriteCell(IMGS.voidVfx, sFrame, 2, x, y - 6, size * 0.95, size * 0.95, false, 0.78);
    }
    if (unit.statuses.freeze) {
      if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
        drawSpriteCell(IMGS.elemVfx, 0, 0, x, y - 6, size * 1.05, size * 1.05, false, 0.85);
      }
      ctx.save();
      ctx.translate(x, y - 6);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * (size * 0.44), py = Math.sin(a) * (size * 0.48);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }
    // Crisp mini badges right above HP bar
    const badgeMap = {
      poison: ["☠", "#4ade80"], burn: ["🔥", "#fb923c"], bleed: ["🩸", "#fb7185"],
      chill: ["❄", "#7dd3fc"], freeze: ["🧊", "#e0f2fe"], chrono: ["⏳", "#fbbf24"],
      silence: ["🔇", "#e9d5ff"], shred: ["🛡", "#fca5a5"], blind: ["💨", "#bae6fd"]
    };
    ctx.save();
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    keys.forEach((type, idx) => {
      const [ico, col] = badgeMap[type] || ["•", "#fff"];
      const bx = x + (idx - (keys.length - 1) / 2) * 20;
      ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      ctx.beginPath(); ctx.arc(bx, y - size * 0.72, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.fillText(ico, bx, y - size * 0.72 + 3.5);
    });
    ctx.restore();
  }

  function spawnMinionWave(empoweredAllies = false) {
    const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
    const allyCap = 10 * lanes.length;
    const enemyCap = 11 * lanes.length;
    lanes.forEach((laneY, laneIdx) => {
      if (S.allies.length < allyCap) {
        const aHp = empoweredAllies ? (490 + S.kai.level * 30) : (305 + S.kai.level * 24);
        for (let i = 0; i < 3; i++) {
          S.allies.push({
            id: S.nextId++,
            laneY,
            laneIdx,
            x: WORLD.HEART.x + 115 - i * 36,
            y: laneY + (i - 1) * 32,
            r: empoweredAllies ? 18 : 15,
            hp: aHp,
            maxHp: aHp,
            spd: empoweredAllies ? 96 : 80,
            atk: empoweredAllies ? 32 : (19 + Math.floor(S.kai.level * 1.2)),
            golden: empoweredAllies,
            atkCd: 0, animT: i + laneIdx
          });
        }
      }
      if (!empoweredAllies && S.enemies.filter(e => !e.isColossus).length < enemyCap) {
        const specs = [
          { kind: "beetle", hp: 380 + S.rival.level * 34, atk: 20 + Math.floor(S.rival.level * 1.4), baseShards: 12, lastHitBonus: 16 },
          { kind: "wasp",   hp: 295 + S.rival.level * 26, atk: 18 + Math.floor(S.rival.level * 1.2), baseShards: 10, lastHitBonus: 14 },
          { kind: "mite",   hp: 265 + S.rival.level * 24, atk: 17 + Math.floor(S.rival.level * 1.1), baseShards: 9, lastHitBonus: 12 }
        ];
        specs.forEach((sp, i) => {
          S.enemies.push({
            id: S.nextId++,
            laneY,
            laneIdx,
            kind: sp.kind,
            x: WORLD.RIFT.x - 115 + i * 36,
            y: laneY + (i - 1) * 34,
            r: 17, hp: sp.hp, maxHp: sp.hp,
            spd: 78, atk: sp.atk, shards: sp.baseShards, lastHitBonus: sp.lastHitBonus, row: 0,
            isColossus: false, atkCd: 0, slowTimer: 0, flashTimer: 0, animT: i + laneIdx, statuses: {}
          });
        });
      }
    });
  }

  function spawnColossus() {
    if (S.enemies.some(e => e.isColossus)) return;
    S.enemies.push({
      id: S.nextId++,
      kind: "colossus",
      x: WORLD.COLOSSUS_PIT.x,
      y: WORLD.COLOSSUS_PIT.y,
      r: 38, hp: 1450, maxHp: 1450,
      spd: 72, atk: 34, shards: 125, row: 2,
      isColossus: true, atkCd: 0, skillCd: 4.5, slowTimer: 0, flashTimer: 0, animT: 0, statuses: {}
    });
    addPopup(WORLD.COLOSSUS_PIT.x, WORLD.COLOSSUS_PIT.y - 44, t("colossusReady"), "#fbbf24");
    AUDIO.sfx("warn");
  }

  function getEnemyTargetsInRange(x, y, range) {
    const list = [];
    const eHeroes = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
    for (let i = 0; i < eHeroes.length; i++) {
      const rv = eHeroes[i];
      if (rv && rv.respawnTimer <= 0) {
        const d = Math.hypot(rv.x - x, rv.y - y);
        if (d <= range) list.push({ type: "rival", ref: rv, dist: d });
      }
    }
    S.enemies.forEach(e => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= range) list.push({ type: "enemy", ref: e, dist: d });
    });
    S.towers.forEach(tw => {
      if (tw.team === "enemy" && tw.hp > 0) {
        const d = Math.hypot(tw.x - x, tw.y - y);
        if (d <= range) list.push({ type: "tower", ref: tw, dist: d });
      }
    });
    S.neutrals.forEach(n => {
      if (n.respawnTimer <= 0 && n.hp > 0) {
        const d = Math.hypot(n.x - x, n.y - y);
        if (d <= range) list.push({ type: "neutral", ref: n, dist: d });
      }
    });
    S.secrets.forEach(sc => {
      if (!sc.claimed && sc.hp > 0) {
        const d = Math.hypot(sc.x - x, sc.y - y);
        if (d <= range) list.push({ type: "secret", ref: sc, dist: d });
      }
    });
    if (S.rift.hp > 0) {
      const d = Math.hypot(S.rift.x - x, S.rift.y - y);
      if (d <= range) list.push({ type: "rift", ref: S.rift, dist: d });
    }
    return list;
  }

  function findKaiTarget(range = 420) {
    const k = S.kai;
    const candidates = getEnemyTargetsInRange(k.x, k.y, range);
    if (!candidates.length) return null;
    candidates.sort((a, b) => {
      let sa = a.dist, sb = b.dist;
      if (targetLock === "boss") {
        if (a.type === "rival" || (a.ref && a.ref.isColossus)) sa -= 550;
        if (b.type === "rival" || (b.ref && b.ref.isColossus)) sb -= 550;
      } else if (targetLock === "swarm") {
        if (a.type === "enemy" && !a.ref.isColossus) sa -= 450;
        if (b.type === "enemy" && !b.ref.isColossus) sb -= 450;
      } else {
        if (a.type === "rival") sa -= 95;
        if (b.type === "rival") sb -= 95;
      }
      return sa - sb;
    });
    return candidates[0];
  }

  function isPointInBush(x, y) {
    return (WORLD.BUSHES || []).some(b => Math.hypot(x - b.x, y - b.y) <= b.r);
  }
  function isKaiHiddenFromRival() {
    const k = S.kai;
    if (!k.inBush || k.stealthRevealT > 0) return false;
    const eHeroes = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
    for (let i = 0; i < eHeroes.length; i++) {
      const rv = eHeroes[i];
      if (rv && rv.respawnTimer <= 0 && Math.hypot(k.x - rv.x, k.y - rv.y) <= 118) return false;
    }
    return true;
  }

  function hasAllyMinionNear(x, y, dist = 315) {
    return S.allies.some(a => Math.hypot(a.x - x, a.y - y) <= dist);
  }

  function damageTarget(tObj, rawAmount, fromKai = true, sourceType = "skill") {
    if (!tObj || !tObj.ref) return;
    const k = S.kai;
    const ref = tObj.ref;
    if (ref.hp <= 0) return;
    let mult = fromKai ? ((k.blessingTimer > 0 ? 1.35 : 1.0) * (k.overdriveTimer > 0 ? 1.25 : 1.0)) : 1.0;
    if (fromKai && k.statuses && k.statuses.blind) mult *= 0.65;
    if (ref.statuses && ref.statuses.shred) mult *= 1.18;
    if (ref.statuses && ref.statuses.freeze) {
      mult *= 1.35;
      delete ref.statuses.freeze;
      ref.freezeImmuneTimer = 4.5;
      S.elemBursts.push({ x: ref.x, y: ref.y, row: 0, colOverride: 3, rot: 0, size: 140, life: 0.42, maxLife: 0.42 });
      addComicCallout(ref.x, ref.y - 66, t("comicShatter"), "#7dd3fc", "#0c4a6e", 1.15);
      AUDIO.sfx("shatter");
    }
    if (fromKai) {
      k.combatTimer = 3.5;
      if ((sourceType === "melee" || sourceType === "s1" || sourceType === "s2") && (k.ambushReady || 0) > 0 && (tObj.type === "rival" || tObj.type === "enemy")) {
        k.ambushReady = 0;
        mult *= 1.20;
        spawnParticles(ref.x, ref.y, "#fde047", 12);
        addPopup(ref.x, ref.y - 46, t("popAmbush"), "#6ee7b7");
      }
    }
    if (tObj.type === "rival" && fromKai) {
      ref.combatTimer = 3.5;
      k.stealthRevealT = 1.25;
      if (sourceType === "melee" && ref.meleeResist > 0) mult *= (1 - ref.meleeResist);
      if ((sourceType === "skill" || sourceType === "s1" || sourceType === "s2" || sourceType === "ult") && ref.skillResist > 0) mult *= (1 - ref.skillResist);
      // Option C Phase 3: Hero-Aggro Tower Defense Switch!
      S.towers.forEach(tw => {
        if (tw.team === "enemy" && tw.hp > 0 && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) {
          if (tw.heroAggroTarget !== k) {
            addPopup(tw.x, tw.y - 168, lang === "zh" ? "⚠️ 防禦塔鎖定！" : "⚠️ Tower Aggro!", "#f43f5e");
            AUDIO.sfx("tower_aggro");
          }
          tw.heroAggroTarget = k;
          tw.heroAggroTimer = 2.6;
        }
      });
      if (ref.recallTimer > 0) {
        ref.recallTimer = 0;
        addPopup(ref.x, ref.y - 76, t("rivalInterrupted"), "#fbbf24");
      }
    }
    // Sequential Tower Progression Lock (per-lane Outer -> Inner; break ANY lane's Inner to unlock Heart/Rift!)
    if (tObj.type === "tower" || tObj.type === "rift" || tObj.type === "heart") {
      let locked = false;
      if (tObj.type === "tower" && ref.requires) {
        locked = S.towers.some(t => t.id === ref.requires && t.hp > 0);
      } else if (tObj.type === "rift") {
        const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
        locked = lanes.every((_, lIdx) => S.towers.some(t => t.team === "enemy" && (t.lane || 0) === lIdx && t.hp > 0));
      } else if (tObj.type === "heart") {
        const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
        locked = lanes.every((_, lIdx) => S.towers.some(t => t.team === "ally" && (t.lane || 0) === lIdx && t.hp > 0));
      }
      if (locked) {
        if (fromKai && (!ref._lockPopT || S.time - ref._lockPopT > 0.7)) {
          ref._lockPopT = S.time;
          addPopup(ref.x, ref.y - 92, t("laneOuterRequired"), "#38bdf8");
        }
        return;
      }
      // Option C Phase 1: Skill-to-Structure Damage Dampening (melee/minions stay 100%, skills 20-30%)
      if (sourceType === "s1") mult *= 0.30;
      else if (sourceType === "s2") mult *= 0.25;
      else if (sourceType === "ult") mult *= 0.20;
      else if (sourceType === "skill") mult *= 0.30;
      else if (sourceType === "item") mult *= 0.25;
    }
    let backdoorShield = false;
    if ((tObj.type === "tower" || tObj.type === "rift") && !hasAllyMinionNear(ref.x, ref.y, 315)) {
      mult *= 0.35;
      backdoorShield = true;
    }
    const dmg = Math.max(1, Math.round(rawAmount * mult));

    ref.hp -= dmg;
    if (fromKai && (tObj.type === "tower" || tObj.type === "rift")) S.towerDamageDealt += dmg;
    if (tObj.type === "neutral" && fromKai) ref.aggro = S.kai;
    if (tObj.type === "secret" && !ref.discovered) {
      ref.discovered = true;
      showAnnouncer(`${t("secretDiscovered")} ${ref.name[lang] || ref.name.en}`);
    }
    if (backdoorShield && fromKai && Math.random() < 0.35) {
      addPopup(ref.x, ref.y - 82, t("shielded"), "#38bdf8");
    }
    if (typeof ref.flashTimer === "number") ref.flashTimer = 0.12;
    if (fromKai) {
      addPopup(ref.x + (Math.random() - 0.5) * 14, ref.y - (ref.r || 32), `${dmg}`, "#fef08a");
    }

    if (ref.hp <= 0) {
      if (tObj.type === "rival") {
        ref.hp = 0;
        ref.respawnTimer = 10 + Math.min(8, S.kaiKills * 2);
        ref.level = Math.min(15, ref.level + 1);
        S.kaiKills++;
        S.purifiedTotal++;
        const vKey = ref.variantKey || "void";
        if (S.bossPurifications) S.bossPurifications[vKey] = (S.bossPurifications[vKey] || 0) + 1;
        (S.allyPartners || []).forEach(ap => {
          if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - ref.x, ap.y - ref.y) < 420) {
            ap.assists = (ap.assists || 0) + 1;
            S.partnerAssists = (S.partnerAssists || 0) + 1;
          }
        });
        S.multiKillCount = S.multiKillTimer > 0 ? (S.multiKillCount + 1) : 1;
        S.multiKillTimer = 14.0;
        if (S.multiKillCount >= 2) triggerMultiKillFx(S.multiKillCount, ref.x, ref.y);
        k.shards += ((selectedMatchMode === "1v3_gauntlet" || selectedMatchMode === "2v4_squad" || selectedMatchMode === "2v5_legend" || selectedMatchMode === "3v5_vanguard" || selectedMatchMode === "4v5_sanctuary" || selectedMatchMode === "2v7_swarm" || selectedMatchMode === "4v7_omega") ? 132 : 115);
        gainKaiXp(140);
        addResonance(45);
        if (!calmMode) S.hitStop = 0.038;
        if (ref.level >= k.level + 2 || (S.rivalKills >= 2 && S.kaiKills === 1)) {
          k.shards += 40;
          addPopup(ref.x, ref.y - 68, t("popShutdown"), "#fbbf24");
          AUDIO.sfx("shutdown");
        }
        AUDIO.sfx("colossus");
        addShockwave(ref.x, ref.y, 150, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 28);
        for (let i = 0; i < 6; i++) spawnButterfly(ref.x, ref.y);
        if (ref.isParallel && (selectedMatchMode === "1v2_trio" || selectedMatchMode === "1v3_gauntlet")) {
          const other = (ref === S.rival2) ? S.rival3 : S.rival2;
          const avoid = other ? [other.variantKey, other.nextVariantKey].filter(Boolean) : [];
          let candidate = null;
          for (let tries = 0; tries < PARALLEL_ROTATION.length; tries++) {
            S.parallelRotIdx = (S.parallelRotIdx + 1) % PARALLEL_ROTATION.length;
            const kTry = PARALLEL_ROTATION[S.parallelRotIdx];
            if (!avoid.includes(kTry)) { candidate = kTry; break; }
          }
          ref.nextVariantKey = candidate || PARALLEL_ROTATION[S.parallelRotIdx];
          const pkNext = PARALLEL_KINGS[ref.nextVariantKey];
          showAnnouncer(`${t("annParallelKo")} → ${pkNext.short[lang]}`);
        } else if (ref.isParallel) {
          showAnnouncer(t("annParallelKo"));
        } else {
          showAnnouncer(S.kaiKills === 1 ? t("annFirst") : t("annStreak"));
        }
        showAphorismToast(S.kaiKills >= 3 ? "streak" : "rival_ko");
        updateShopUI();
      } else if (tObj.type === "enemy") {
        const idx = S.enemies.indexOf(ref);
        if (idx !== -1) S.enemies.splice(idx, 1);
        S.purifiedTotal++;
        if (!ref.isColossus) S.minionsCleared++;
        if (fromKai) {
          if (ref.isColossus) {
            k.shards += ref.shards;
            gainKaiXp(165);
            addResonance(50);
          } else {
            const totalCoins = ref.shards + (ref.lastHitBonus || 14);
            S.lastHits++;
            k.shards += totalCoins;
            gainKaiXp(42);
            addResonance(10);
            addPopup(ref.x, ref.y - 42, `+${totalCoins}✨ ${t("lastHitTag")}`, "#fde047");
            AUDIO.sfx("buy");
          }
        } else if (!ref.isColossus && k.respawnTimer <= 0 && Math.hypot(k.x - ref.x, k.y - ref.y) < 560) {
          const assistCoins = Math.round(ref.shards * 0.50);
          k.shards += assistCoins;
          gainKaiXp(22);
          addPopup(ref.x, ref.y - 26, `+${assistCoins}✨`, "#a7f3d0");
        }
        AUDIO.sfx("purify");
        spawnParticles(ref.x, ref.y, "#fde047", ref.isColossus ? 26 : (fromKai ? 16 : 9));
        for (let i = 0; i < (ref.isColossus ? 6 : 2); i++) spawnButterfly(ref.x, ref.y);
        if (ref.isColossus) {
          k.blessingTimer = 35;
          S.colossusTimer = 42;
          S.towers.forEach(tw => {
            if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.25));
          });
          AUDIO.sfx("colossus");
          addShockwave(ref.x, ref.y, 180, "#34d399");
          showAnnouncer(t("annColossus"));
          showAphorismToast("colossus");
        }
        updateShopUI();
      } else if (tObj.type === "tower") {
        ref.hp = 0;
        k.shards += 140;
        gainKaiXp(165);
        addResonance(35);
        S.sunlitFrontX = Math.max(S.sunlitFrontX, ref.x + 260);
        if (!calmMode) S.hitStop = 0.04;
        AUDIO.sfx("colossus");
        addShockwave(ref.x, ref.y, 210, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 34);
        for (let i = 0; i < 6; i++) spawnButterfly(ref.x, ref.y);
        showAnnouncer(t("annTower"));
        showAphorismToast("tower_down");
        updateShopUI();
      } else if (tObj.type === "neutral") {
        ref.hp = 0;
        ref.respawnTimer = 45;
        ref.aggro = null;
        ref.statuses = {};
        S.purifiedTotal++;
        if (fromKai) S.neutralsCleared++;
        else { S.rival.shards += ref.shards; gainRivalXp(ref.xp); }
        const dropCount = ref.buff === "jackpot" ? 3 : 2;
        for (let di = 0; di < dropCount; di++) {
          const a = (Math.PI * 2 * di) / dropCount + Math.random() * 0.5;
          S.pickups.push({
            x: ref.x + Math.cos(a) * 28, y: ref.y + Math.sin(a) * 24,
            col: di === 0 ? ref.dropCol : 0,
            shards: Math.round(ref.shards / dropCount),
            buff: di === 0 ? ref.buff : null,
            xp: di === 0 ? ref.xp : 0,
            life: 24
          });
        }
        AUDIO.sfx("buy");
        addShockwave(ref.x, ref.y, 110, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 18);
      } else if (tObj.type === "secret") {
        ref.hp = 0;
        ref.claimed = true;
        ref.discovered = true;
        if (fromKai) {
          S.secretsClaimed++;
          k.shards += ref.shards;
          gainKaiXp(ref.xp);
          addResonance(40);
          if (ref.reward === "power") {
            k.atk += 25;
          } else if (ref.reward === "crown") {
            k.atk += 35; k.maxMp += 120; k.mp = Math.min(k.maxMp, k.mp + 120); k.hp = Math.min(k.maxHp, k.hp + 260);
          } else if (ref.reward === "vault") {
            S.towers.forEach(tw => { if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.2)); });
          }
          for (let di = 0; di < 3; di++) {
            const a = (Math.PI * 2 * di) / 3;
            S.pickups.push({ x: ref.x + Math.cos(a) * 34, y: ref.y + Math.sin(a) * 26, col: di === 0 ? 3 : 0, shards: 20, buff: null, xp: 20, life: 28 });
          }
          showAnnouncer(`${t("secretClaimed")} ${ref.name[lang] || ref.name.en}`);
          updateShopUI();
        } else {
          S.rival.shards += ref.shards;
          gainRivalXp(ref.xp);
          S.rival.atk += 18;
        }
        AUDIO.sfx("colossus");
        addShockwave(ref.x, ref.y, 170, "#fde047");
        spawnParticles(ref.x, ref.y, "#fde047", 28);
      } else if (tObj.type === "rift") {
        ref.hp = 0;
        showAphorismToast("victory");
        finishMatch(true);
      }
    }
  }

  function applyDamageToKai(dmg, fromRival = false, attackerRef = null) {
    const atkHero = attackerRef || (fromRival && S ? S.rival : null);
    if (fromRival && atkHero) {
      atkHero.stealthRevealT = 1.25;
      S.towers.forEach(tw => {
        if (tw.team === "ally" && tw.hp > 0 && Math.hypot(atkHero.x - tw.x, atkHero.y - tw.y) <= tw.range) {
          tw.heroAggroTarget = atkHero;
          tw.heroAggroTimer = 2.6;
        }
      });
    }
    const k = S.kai;
    if (k.respawnTimer > 0) return;
    if (atkHero && atkHero.statuses && atkHero.statuses.blind) dmg = Math.round(dmg * 0.65);
    if (k.statuses && k.statuses.shred) dmg = Math.round(dmg * 1.18);
    if (k.statuses && k.statuses.freeze) {
      dmg = Math.round(dmg * 1.35);
      delete k.statuses.freeze;
      k.freezeImmuneTimer = 4.5;
      S.elemBursts.push({ x: k.x, y: k.y, row: 0, colOverride: 3, rot: 0, size: 140, life: 0.42, maxLife: 0.42 });
      addComicCallout(k.x, k.y - 66, t("comicShatter"), "#7dd3fc", "#0c4a6e", 1.15);
      AUDIO.sfx("shatter");
    }
    k.combatTimer = 3.5;
    if (atkHero) atkHero.combatTimer = 3.5;
    if (k.recallTimer > 0) k.recallTimer = 0;
    let rem = dmg;
    if (k.shield > 0) {
      const abs = Math.min(k.shield, rem);
      k.shield -= abs; rem -= abs;
    }
    k.hp = Math.max(0, k.hp - rem);
    k.hitAnimT = 0.16;
    if (!calmMode) S.camera.shake = 5;
    if (k.hp <= 0) {
      k.respawnTimer = 7.5;
      S.rivalKills++;
      const killer = atkHero || S.rival;
      if (killer) killer.shards = (killer.shards || 0) + 110;
      gainRivalXp(220);
      addPopup(k.x, k.y - 30, t("respawning"), "#fda4af");
    }
  }

  function tryDetonateLotusMark(targetUnit) {
    if (!targetUnit || (targetUnit.lotusMarkTimer || 0) <= 0) return false;
    const k = S.kai;
    targetUnit.lotusMarkTimer = 0;
    const burst = Math.round(k.atk * 0.85);
    const tType = targetUnit.isColossus ? "enemy" : "rival";
    damageTarget({ type: tType, ref: targetUnit }, burst, true, "skill");
    k.mp = Math.min(k.maxMp, k.mp + 20);
    k.cds.s2 = Math.max(0, k.cds.s2 - 1.5);
    S.vfxBursts.push({ x: targetUnit.x, y: targetUnit.y, row: 2, rot: 0, size: 175, life: 0.34, maxLife: 0.34 });
    addShockwave(targetUnit.x, targetUnit.y, 115, "#fde047");
    spawnParticles(targetUnit.x, targetUnit.y, "#fde047", 18);
    addPopup(targetUnit.x, targetUnit.y - 58, t("popLotusMark"), "#fde047");
    addComicCallout(targetUnit.x, targetUnit.y - 78, t("comicLotusBreak"), "#fde047", "#92400e", 1.12);
    AUDIO.sfx("lotus_pop");
    return true;
  }

  /* === MELEE-FIRST PURIFICATION ARC + 3-HIT CRESCENT COMBO (0 MP, Restores MP on Hit!) === */
  function castBasicAttack() {
    const k = S.kai;
    if (k.respawnTimer > 0 || (k.statuses && k.statuses.freeze)) return;
    if (k.atkCd > 0) {
      if (k.atkCd <= 0.12) { k.bufferedAction = { type: "attack" }; k.bufferTimer = 0.12; }
      return;
    }
    const tgt = findKaiTarget(165);
    let ang = k.facing > 0 ? 0 : Math.PI;
    if (tgt) ang = Math.atan2(tgt.ref.y - k.y, tgt.ref.x - k.x);
    k.facing = Math.cos(ang) >= 0 ? 1 : -1;
    // Crisp 10px forward micro-lunge resolved through terrain obstacles
    k.x += Math.cos(ang) * 10;
    k.y += Math.sin(ang) * 10;
    if (TERRAIN) TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
    const odSpeed = k.overdriveTimer > 0 ? 0.76 : 1.0;
    const chronoAtk = (k.statuses && k.statuses.chrono) ? 1.3 : 1.0;
    k.atkCd = 0.62 * k.atkCdMult * odSpeed * chronoAtk;
    k.passiveStacks = (k.passiveStacks + 1) % 3;
    const comboStep = k.passiveStacks === 0 ? 3 : k.passiveStacks;
    const empowered = comboStep === 3 || k.overdriveTimer > 0;
    k.attackAnimT = empowered ? 0.28 : 0.22;
    k.swingAng = ang;
    if (empowered) k.spinAnimT = 0.30;
    const reach = empowered ? 138 : 112;
    const coneHalf = empowered ? Math.PI * 0.29 : Math.PI * 0.19;
    k.stealthRevealT = 1.25;
    AUDIO.sfx("attack");

    // Visual 3-Hit Crescent Purification Slash
    S.slashes.push({
      x: k.x, y: k.y, ang, reach, halfArc: coneHalf, comboStep: empowered ? 3 : comboStep,
      color: empowered ? "#fde047" : (comboStep === 2 ? "#34d399" : "#6ee7b7"),
      empowered, life: empowered ? 0.24 : 0.2, maxLife: empowered ? 0.24 : 0.2
    });

    // Hit Dew Fruit Buds inside melee arc
    if (TERRAIN && S.terrain && S.terrain.dewBuds) {
      S.terrain.dewBuds.forEach(bud => {
        if (bud.ready && Math.hypot(bud.x - k.x, bud.y - k.y) <= reach + bud.r) {
          TERRAIN.popDewBud(S, bud, { addShockwave, spawnParticles, AUDIO });
        }
      });
    }
    // Hit enemies inside the focused melee arc
    const candidates = getEnemyTargetsInRange(k.x, k.y, reach + 14);
    let landed = 0;
    let hitHeavy = false;
    candidates.forEach(c => {
      const a2 = Math.atan2(c.ref.y - k.y, c.ref.x - k.x);
      let diffA = a2 - ang;
      while (diffA > Math.PI) diffA -= Math.PI * 2;
      while (diffA < -Math.PI) diffA += Math.PI * 2;
      if (Math.abs(diffA) <= coneHalf || c.dist < 34) {
        damageTarget(c, empowered ? k.atk * 1.45 : k.atk, true, "melee");
        if (c.type === "rival" || c.type === "enemy") {
          if (empowered) {
            applyStatus(c.ref, "bleed", 4.2, k.atk * 0.34, true);
            applyStatus(c.ref, "shred", 3.5, 0, true);
          }
          if (k.poisonMelee) applyStatus(c.ref, "poison", 4.0, k.atk * 0.28, true);
          if (empowered && (c.type === "rival" || c.ref.isColossus)) {
            hitHeavy = true;
            addComicCallout(c.ref.x, c.ref.y - 60, t("comicCrit"), "#fde047", "#090d16", 0.96);
            tryDetonateLotusMark(c.ref);
          }
          if (c.type === "rival") registerClashHit(empowered);
        }
        spawnParticles(c.ref.x, c.ref.y, empowered ? "#fde047" : "#6ee7b7", empowered ? 10 : 5);
        landed++;
      }
    });
    if (landed > 0) {
      const mpGain = empowered ? 26 : 12;
      k.mp = Math.min(k.maxMp, k.mp + mpGain);
      addResonance(empowered ? 6 : 3);
      if (empowered) {
        if (hitHeavy && !calmMode) S.hitStop = Math.max(S.hitStop || 0, 0.04);
        addShockwave(k.x + Math.cos(ang) * 70, k.y + Math.sin(ang) * 70, 90, "#fde047");
        S.vfxBursts.push({ x: k.x + Math.cos(ang) * 58, y: k.y + Math.sin(ang) * 58, row: 1, rot: ang, size: 148, life: 0.26, maxLife: 0.26 });
        addPopup(k.x, k.y - 46, `+${mpGain} MP`, "#38bdf8");
      }
    }
  }

  function castSkill(slot, dirX, dirY) {
    const k = S.kai;
    if (k.respawnTimer > 0 || (k.statuses && k.statuses.freeze)) return;
    if (k.statuses && k.statuses.silence && (slot === "s1" || slot === "s2" || slot === "ult" || slot === "spell")) {
      addPopup(k.x, k.y - 50, t("popSilenced"), "#e9d5ff");
      AUDIO.sfx("warn");
      return;
    }
    if (k.cds[slot] > 0 && k.cds[slot] <= 0.12) {
      k.bufferedAction = { type: "skill", slot, dx: dirX, dy: dirY };
      k.bufferTimer = 0.12;
      return;
    }
    const len = Math.hypot(dirX, dirY);
    let ax = len > 0.1 ? dirX / len : (k.facing > 0 ? 1 : -1);
    let ay = len > 0.1 ? dirY / len : 0;
    if (len <= 0.1) {
      const tgt = findKaiTarget(490);
      if (tgt) {
        const d = Math.hypot(tgt.ref.x - k.x, tgt.ref.y - k.y) || 1;
        ax = (tgt.ref.x - k.x) / d; ay = (tgt.ref.y - k.y) / d;
      }
    }
    k.facing = ax >= 0 ? 1 : -1;
    const odCd = k.overdriveTimer > 0 ? 0.6 : 1.0;

    const spendMp = (cost) => {
      const realCost = k.overdriveTimer > 0 ? Math.round(cost * 0.5) : cost;
      if (k.mp < realCost) {
        addPopup(k.x, k.y - 46, t("lowMana"), "#38bdf8");
        AUDIO.sfx("warn");
        return false;
      }
      k.mp -= realCost;
      k.stealthRevealT = 1.25;
      return true;
    };

    if (slot === "s1" && k.cds.s1 <= 0) {
      if (!spendMp(MANA_COST.s1)) return;
      const rk = k.skillRanks.s1;
      k.cds.s1 = 5.0 * k.cdMult * odCd;
      k.castAnimT = 0.32;
      AUDIO.sfx("s1");
      addShockwave(k.x, k.y, 52, "#fb923c");
      const s1Ang = Math.atan2(ay, ax);
      S.vfxBursts.push({ x: k.x + ax * 28, y: k.y + ay * 28, row: 1, rot: s1Ang, size: 112, life: 0.24, maxLife: 0.24 });
      S.projectiles.push({
        x: k.x, y: k.y, vx: ax * 520, vy: ay * 520,
        r: 19 + (rk - 1) * 3.5,
        dmg: k.atk * (1.85 + (rk - 1) * 0.40),
        pierce: true, hitIds: new Set(), skillSlot: "s1",
        life: 1.04, maxLife: 1.04, color: "#fb923c", team: "ally", fromKai: true, slow: 1.5, statusType: "burn"
      });
    } else if (slot === "s2" && k.cds.s2 <= 0) {
      if (!spendMp(MANA_COST.s2)) return;
      const rk = k.skillRanks.s2;
      k.cds.s2 = 6.8 * k.cdMult * odCd;
      k.castAnimT = 0.28;
      k.dashTimer = 0.26; k.dashVx = ax * 640; k.dashVy = ay * 640;
      k.parryWindow = 0.16;
      k._parriedThisDash = false;
      k.s2PendingBloom = { rk, ang: Math.atan2(ay, ax) };
      k.shield = Math.max(k.shield, 95 * rk);
      AUDIO.sfx("s2");
      S.vfxBursts.push({ x: k.x + ax * 36, y: k.y + ay * 36, row: 1, rot: Math.atan2(ay, ax), size: 132, life: 0.28, maxLife: 0.28 });
      spawnParticles(k.x, k.y, "#fb7185", 10);
    } else if (slot === "ult" && k.cds.ult <= 0) {
      if (!spendMp(MANA_COST.ult)) return;
      const rk = k.skillRanks.ult;
      k.cds.ult = 18.5 * k.cdMult * odCd;
      k.castAnimT = 0.42;
      k.ultTimer = 3.8 + (rk - 1) * 0.9;
      k.ultTickCd = 0; // immediate first pulse, then deterministic 0.50s pulses!
      k.shield = Math.max(k.shield, 340 + (rk - 1) * 90);
      AUDIO.sfx("ult");
      triggerComicEdge("#fde047", 0.36);
      showUltComicBanner("kai");
      // Schedule Reactive Boss Counter-Ult (VS Clash) or Sage Lin Co-Op Twin-Ult!
      const nearBosses = (S.enemyHeroes || [S.rival]).filter(rv =>
        rv && rv.respawnTimer <= 0 && rv.hp > 0 &&
        Math.hypot(rv.x - k.x, rv.y - k.y) <= 540 &&
        rv.ultCd <= 3.5 && rv.mp >= 55 &&
        !(rv.statuses && rv.statuses.freeze) && (rv.stunTimer || 0) <= 0
      );
      if (nearBosses.length && !S.pendingCounterUlt && (!S.firstClashDone || Math.random() < 0.65)) {
        nearBosses.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
        S.firstClashDone = true;
        S.pendingCounterUlt = { boss: nearBosses[0], timer: 0.28 };
      } else if (!S.pendingPartnerUlt) {
        const readyAlly = (S.allyPartners || []).find(ap =>
          ap && ap.respawnTimer <= 0 &&
          Math.hypot(ap.x - k.x, ap.y - k.y) <= 460 &&
          ap.cds.ult <= 3.5 && ap.mp >= 55 &&
          !(ap.statuses && (ap.statuses.freeze || ap.statuses.silence))
        );
        if (readyAlly) S.pendingPartnerUlt = { partner: readyAlly, timer: 0.34 };
      }
      addShockwave(k.x, k.y, 170, "#fde047");
      S.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 340, life: 0.45, maxLife: 0.45 });
      spawnParticles(k.x, k.y, "#fde047", 20);
    } else if (slot === "spell" && k.cds.spell <= 0) {
      const sp = BATTLE_SPELLS.find(s => s.id === selectedSpellId) || BATTLE_SPELLS[0];
      k.cds.spell = sp.cd * k.cdMult;
      AUDIO.sfx("s1");
      if (sp.id === "flicker") {
        k.x = Math.max(40, Math.min(WORLD.W - 40, k.x + ax * 235));
        k.y = Math.max(60, Math.min(WORLD.H - 60, k.y + ay * 235));
        if (TERRAIN) TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
        addShockwave(k.x, k.y, 85, "#fde047");
        spawnParticles(k.x, k.y, "#fde047", 18);
      } else if (sp.id === "aegis") {
        k.shield += 360;
        const near = S.towers.filter(tw => tw.team === "ally" && tw.hp > 0).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0];
        if (near) near.shield += 300;
      } else if (sp.id === "revitalize") {
        k.revitalizeTimer = 5.0; k.revX = k.x; k.revY = k.y;
      } else if (sp.id === "push") {
        getEnemyTargetsInRange(k.x, k.y, 330).forEach(tObj => {
          if (tObj.type === "rival" || tObj.type === "enemy") {
            const dx = tObj.ref.x - k.x, dy = tObj.ref.y - k.y;
            const d = Math.hypot(dx, dy) || 1;
            tObj.ref.x = Math.max(40, Math.min(WORLD.W - 40, tObj.ref.x + (dx / d) * 145));
            tObj.ref.y = Math.max(60, Math.min(WORLD.H - 60, tObj.ref.y + (dy / d) * 145));
          }
          damageTarget(tObj, k.atk * 1.4, true);
        });
        addShockwave(k.x, k.y, 240, "#fbbf24");
      }
    } else if (slot === "regen" && k.cds.regen <= 0) {
      k.cds.regen = 24;
      const healMult = (k.statuses && k.statuses.poison) ? 0.65 : 1.0;
      k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.28 * healMult));
      cleanseStatuses(k);
      addPopup(k.x, k.y - 30, "+HP", "#34d399");
      AUDIO.sfx("purify");
    } else if (slot === "recall" && k.cds.recall <= 0) {
      k.recallTimer = 3.2; k.cds.recall = 9;
      addPopup(k.x, k.y - 44, t("recalling"), "#fde047");
      AUDIO.sfx("s2");
    }
  }


  function updateParallelRival(rv, dt) {
    if (!rv) return;
    const k = S.kai;
    const diff = getDiff();
    rv.animT += dt;
    const pChronoTick = (rv.statuses && rv.statuses.chrono) ? 0.7 : 1.0;
    rv.atkCd = Math.max(0, rv.atkCd - dt * pChronoTick);
    rv.s1Cd = Math.max(0, rv.s1Cd - dt * pChronoTick);
    rv.s2Cd = Math.max(0, rv.s2Cd - dt * pChronoTick);
    rv.ultCd = Math.max(0, rv.ultCd - dt * pChronoTick);
    rv.freezeImmuneTimer = Math.max(0, (rv.freezeImmuneTimer || 0) - dt);
    rv.reactionCd = Math.max(0, (rv.reactionCd || 0) - dt);
    rv.flashTimer = Math.max(0, rv.flashTimer - dt);
    rv.slowTimer = Math.max(0, rv.slowTimer - dt);
    rv.stunTimer = Math.max(0, (rv.stunTimer || 0) - dt);
    rv.attackAnimT = Math.max(0, rv.attackAnimT - dt);
    rv.castAnimT = Math.max(0, rv.castAnimT - dt);
    rv.ultAnimT = Math.max(0, rv.ultAnimT - dt);
    rv.hitAnimT = Math.max(0, rv.hitAnimT - dt);
    rv.stealthRevealT = Math.max(0, rv.stealthRevealT - dt);
    rv.shards += 1.8 * dt;
    if (rv.respawnTimer <= 0) {
      rv.xp += 7 * diff.xpMult * dt;
      if (rv.xp >= rv.nextXp && rv.level < 15) {
        rv.xp -= rv.nextXp;
        rv.level++;
        rv.nextXp = Math.round(rv.nextXp * 1.28);
        rv.maxHp += 130; rv.hp = Math.min(rv.maxHp, rv.hp + 130);
        rv.atk += 8;
        addPopup(rv.x, rv.y - 54, `${PARALLEL_KINGS[rv.variantKey].short[lang]} Lv.${rv.level}`, rv.color);
      }
    }

    if (rv.respawnTimer > 0) {
      rv.respawnTimer -= dt;
      if (rv.respawnTimer <= 0) {
        const nextKey = rv.nextVariantKey || rv.variantKey;
        const pk = PARALLEL_KINGS[nextKey] || PARALLEL_KINGS.frost;
        rv.variantKey = pk.key;
        rv.imgKey = pk.imgKey;
        rv.color = pk.color;
        rv.aura = pk.aura;
        const hpScale = rv.hpScale || 1.0;
        const laneSign = rv.laneSign || 1;
        rv.laneOffsetY = pk.laneOffsetY * laneSign;
        rv.speed = pk.speed;
        rv.nextVariantKey = null;
        const lvlScale = Math.max(0, rv.level - 1);
        rv.maxHp = Math.round((1220 * pk.hpMult + lvlScale * 135) * diff.multHp * hpScale);
        rv.atk = Math.round((44 * pk.atkMult + lvlScale * 8) * diff.multAtk * (hpScale < 1 ? 0.90 : 1.0));
        rv.hp = rv.maxHp;
        rv.mp = rv.maxMp;
        rv.x = WORLD.RIFT.x - 280;
        rv.y = clamp(WORLD.LANE_Y + rv.laneOffsetY, 260, WORLD.H - 220);
        rv.statuses = {};
        rv.slowTimer = 0; rv.stunTimer = 0; rv.dashTimer = 0; rv.recallTimer = 0; rv.retreating = false;
        addShockwave(rv.x, rv.y, 150, rv.color);
        showAnnouncer(`${t("annParallelArrive")} ${pk.name[lang]}`);
        AUDIO.sfx(`${pk.key}_arrive`);
        showBossIntroBanner(pk.key);
      }
      return;
    }

    const atRift = Math.hypot(rv.x - WORLD.RIFT.x, rv.y - WORLD.RIFT.y) < 300;
    rv.mp = Math.min(rv.maxMp, rv.mp + (atRift ? 72 : rv.mpRegen) * dt);
    if (atRift) rv.hp = Math.min(rv.maxHp, rv.hp + 155 * dt);

    rv.inBush = (WORLD.BUSHES || []).some(b => Math.hypot(rv.x - b.x, rv.y - b.y) <= b.r);
    if (rv.stunTimer > 0 || (rv.statuses && rv.statuses.freeze)) { rv.vx = 0; rv.vy = 0; rv.dashTimer = 0; return; }
    const rvSilenced = Boolean(rv.statuses && rv.statuses.silence);

    if (rv.dashTimer > 0) {
      rv.dashTimer -= dt;
      rv.x += rv.dashVx * dt;
      rv.y += rv.dashVy * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, true, WORLD.W, WORLD.H);
      else {
        rv.x = clamp(rv.x, 180, WORLD.W - 180);
        rv.y = clamp(rv.y, 220, WORLD.H - 180);
      }
      if (Math.random() < 0.65) {
        S.afterimages.push({ kind: "parallel", imgKey: rv.imgKey, x: rv.x, y: rv.y, facing: rv.facing, life: 0.24, maxLife: 0.24 });
      }
      if (k.respawnTimer <= 0 && Math.hypot(k.x - rv.x, k.y - rv.y) < 62 && rv.atkCd <= 0) {
        rv.atkCd = 0.45;
        applyDamageToKai(Math.round(rv.atk * 1.15), true, rv);
        if (rv.variantKey === "solar") applyStatus(k, "burn", 3.5, rv.atk * 0.26, false);
        addShockwave(k.x, k.y, 70, rv.color);
      }
      return;
    }

    const hpPct = rv.hp / Math.max(1, rv.maxHp);
    if (hpPct < 0.26) rv.retreating = true;
    else if (hpPct > 0.72) rv.retreating = false;

    if (rv.retreating) {
      const tx = WORLD.RIFT.x - 180, ty = WORLD.LANE_Y + rv.laneOffsetY * 0.5;
      const steerR = TERRAIN ? TERRAIN.steerAroundObstacles(rv, tx, ty) : { x: tx, y: ty };
      const d = Math.hypot(steerR.x - rv.x, steerR.y - rv.y) || 1;
      const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.75 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.65 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
      rv.vx = ((steerR.x - rv.x) / d) * spd;
      rv.vy = ((steerR.y - rv.y) / d) * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      else {
        rv.x = clamp(rv.x, 180, WORLD.W - 180);
        rv.y = clamp(rv.y, 220, WORLD.H - 180);
      }
      rv.facing = rv.vx >= 0 ? 1 : -1;
      return;
    }

    const kaiVisible = k.respawnTimer <= 0 && !isKaiHiddenFromRival();
    const dKai = kaiVisible ? Math.hypot(k.x - rv.x, k.y - rv.y) : 9999;
    const isArtillery = rv.variantKey === "clockwork" || rv.variantKey === "phantom";
    const idealDist = rv.variantKey === "clockwork" ? 310 : (rv.variantKey === "phantom" ? 260 : 145);

    let tx = WORLD.HEART.x + 260, ty = WORLD.LANE_Y + rv.laneOffsetY;
    let targetUnit = null;
    if (rv.engageSlot === "lane") {
      const nearAlly = S.allies.slice().sort((a, b) => Math.hypot(a.x - rv.x, a.y - rv.y) - Math.hypot(b.x - rv.x, b.y - rv.y))[0];
      if (nearAlly) {
        tx = nearAlly.x + 90; ty = nearAlly.y + rv.laneOffsetY * 0.4; targetUnit = nearAlly;
      } else {
        tx = WORLD.W * 0.50; ty = clamp(WORLD.LANE_Y + rv.laneOffsetY, 260, WORLD.H - 220);
      }
    } else if (rv.engageSlot === "partner" && rv.engagePartnerRef && rv.engagePartnerRef.respawnTimer <= 0) {
      const ep = rv.engagePartnerRef;
      tx = ep.x + (ep.x < rv.x ? idealDist * 0.65 : -idealDist * 0.65);
      ty = clamp(ep.y + rv.laneOffsetY * 0.45, 250, WORLD.H - 210);
      targetUnit = ep;
    } else if (kaiVisible && dKai < 680) {
      tx = k.x + (k.x < rv.x ? idealDist * 0.65 : -idealDist * 0.65);
      ty = clamp(k.y + rv.laneOffsetY * 0.8, 250, WORLD.H - 210);
      targetUnit = k;
    } else {
      const nearAlly = S.allies.slice().sort((a, b) => Math.hypot(a.x - rv.x, a.y - rv.y) - Math.hypot(b.x - rv.x, b.y - rv.y))[0];
      if (nearAlly && Math.hypot(nearAlly.x - rv.x, nearAlly.y - rv.y) < 580) {
        tx = nearAlly.x + 85; ty = nearAlly.y + rv.laneOffsetY * 0.45;
        targetUnit = nearAlly;
      } else if (S.rival && S.rival.respawnTimer <= 0) {
        tx = clamp(S.rival.x + (isArtillery ? 110 : -40), 420, WORLD.W - 260);
        ty = clamp(S.rival.y + rv.laneOffsetY, 250, WORLD.H - 210);
      }
    }

    const dangerTower = S.towers.find(tw => tw.team === "ally" && tw.hp > 0 && Math.hypot(rv.x - tw.x, rv.y - tw.y) < tw.range + 40);
    const hasWaveCover = S.enemies.some(e => !e.isColossus && dangerTower && Math.hypot(e.x - dangerTower.x, e.y - dangerTower.y) < dangerTower.range);
    if (dangerTower && !hasWaveCover && hpPct < 0.78) {
      tx = Math.max(tx, dangerTower.x + dangerTower.range + 90);
    }

    const steerP = TERRAIN ? TERRAIN.steerAroundObstacles(rv, tx, ty) : { x: tx, y: ty };
    const dx = steerP.x - rv.x, dy = steerP.y - rv.y;
    const dist = Math.hypot(dx, dy);
    const rvChillMult = (rv.statuses && rv.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (rv.statuses.chill.stacks || 1)) : 1.0;
    const rvChronoMult = (rv.statuses && rv.statuses.chrono) ? 0.75 : 1.0;
    const spd = rv.speed * (rv.slowTimer > 0 ? 0.65 : 1.0) * rvChillMult * rvChronoMult * (rv.terrainSpeedMult || 1.0);
    if (dist > 24) {
      rv.vx = (dx / dist) * spd;
      rv.vy = (dy / dist) * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      else {
        rv.x = clamp(rv.x, 180, WORLD.W - 180);
        rv.y = clamp(rv.y, 220, WORLD.H - 180);
      }
      rv.facing = (targetUnit ? targetUnit.x - rv.x : rv.vx) >= 0 ? 1 : -1;
    } else {
      rv.vx = 0; rv.vy = 0;
      if (TERRAIN && (rv.terrainCurrVx || rv.terrainCurrVy)) {
        rv.x += (rv.terrainCurrVx || 0) * dt;
        rv.y += (rv.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      }
      if (targetUnit) rv.facing = targetUnit.x >= rv.x ? 1 : -1;
    }

    const aimX = targetUnit ? targetUnit.x : k.x;
    const aimY = targetUnit ? targetUnit.y : k.y;
    const aimAng = Math.atan2(aimY - rv.y, aimX - rv.x);
    const aimDist = targetUnit ? Math.hypot(aimX - rv.x, aimY - rv.y) : 9999;

    if (!rvSilenced && rv.s1Cd <= 0 && rv.mp >= 40 && targetUnit && aimDist < (isArtillery ? 520 : 380)) {
      rv.mp -= 40;
      rv.s1Cd = (isArtillery ? 6.2 : 5.6) * diff.cdMult;
      rv.castAnimT = 0.34;
      rv.stealthRevealT = 1.2;
      if (rv.variantKey === "frost") {
        [-0.24, 0, 0.24].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 0,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 520, vy: Math.sin(aimAng + off) * 520,
            r: 13, dmg: Math.round(rv.atk * 0.92), life: 0.95,
            color: "#38bdf8", slowOnHit: 2.2, statusType: "chill"
          });
        });
      } else if (rv.variantKey === "clockwork") {
        [-0.14, 0.14].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 480, vy: Math.sin(aimAng + off) * 480,
            r: 16, dmg: Math.round(rv.atk * 1.15), life: 1.25,
            color: "#10b981", statusType: "chrono"
          });
        });
      } else if (rv.variantKey === "phantom") {
        [-0.2, 0.2].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 465, vy: Math.sin(aimAng + off) * 465,
            r: 14, dmg: Math.round(rv.atk * 1.0), life: 1.15,
            color: "#d946ef", slowOnHit: 1.8, statusType: "poison"
          });
        });
      } else if (rv.variantKey === "venom") {
        [-0.22, 0, 0.22].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 500, vy: Math.sin(aimAng + off) * 500,
            r: 13, dmg: Math.round(rv.atk * 0.90), life: 1.05,
            color: "#84cc16", slowOnHit: 1.6, statusType: "poison"
          });
        });
      } else if (rv.variantKey === "storm") {
        [-0.12, 0.12].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 2,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 580, vy: Math.sin(aimAng + off) * 580,
            r: 12, dmg: Math.round(rv.atk * 1.06), life: 0.98,
            color: "#eab308", statusType: "chrono"
          });
        });
      } else {
        [-0.16, 0.16].forEach(off => {
          S.projectiles.push({
            fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 2,
            x: rv.x, y: rv.y,
            vx: Math.cos(aimAng + off) * 540, vy: Math.sin(aimAng + off) * 540,
            r: 15, dmg: Math.round(rv.atk * 1.05), life: 0.9,
            color: "#f97316", statusType: "burn"
          });
        });
      }
      AUDIO.sfx("s1");
    }

    if (!rvSilenced && rv.s2Cd <= 0 && rv.mp >= 45 && kaiVisible && dKai < 460) {
      rv.mp -= 45;
      rv.s2Cd = 9.5 * diff.cdMult;
      rv.castAnimT = 0.36;
      rv.stealthRevealT = 1.2;
      if (rv.variantKey === "frost") {
        const flankAng = aimAng + (Math.random() < 0.5 ? 1.1 : -1.1);
        rv.x = clamp(k.x + Math.cos(flankAng) * 125, 180, WORLD.W - 180);
        rv.y = clamp(k.y + Math.sin(flankAng) * 105, 220, WORLD.H - 180);
        addShockwave(rv.x, rv.y, 130, "#38bdf8");
        spawnParticles(rv.x, rv.y, "#7dd3fc", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 145) {
          applyDamageToKai(Math.round(rv.atk * 1.1), true, rv);
          const fInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
          k.slowTimer = Math.max(k.slowTimer || 0, fInWater ? 2.2 * 1.3 : 2.2);
          applyStatus(k, "chill", 3.5, 0, false, 2);
          if (fInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
        }
      } else if (rv.variantKey === "clockwork") {
        const healSelf = Math.round(rv.maxHp * 0.14);
        rv.hp = Math.min(rv.maxHp, rv.hp + healSelf);
        addShockwave(rv.x, rv.y, 120, "#10b981");
        addPopup(rv.x, rv.y - 44, `+${healSelf} Shield`, "#34d399");
        (S.enemyHeroes || [S.rival, S.rival2, S.rival3]).forEach(allyB => {
          if (allyB && allyB !== rv && allyB.respawnTimer <= 0) {
            const healAlly = Math.round(allyB.maxHp * 0.14);
            allyB.hp = Math.min(allyB.maxHp, allyB.hp + healAlly);
            addShockwave(allyB.x, allyB.y, 120, "#10b981");
            addPopup(allyB.x, allyB.y - 44, `+${healAlly} Shield`, "#34d399");
          }
        });
      } else if (rv.variantKey === "phantom") {
        const lowAlly = (S.enemyHeroes || [rv]).filter(b => b && b.respawnTimer <= 0).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || rv;
        const healP = Math.round(lowAlly.maxHp * 0.16);
        lowAlly.hp = Math.min(lowAlly.maxHp, lowAlly.hp + healP);
        addShockwave(lowAlly.x, lowAlly.y, 130, "#d946ef");
        addPopup(lowAlly.x, lowAlly.y - 48, `${t("popPhantomMend")} +${healP}`, "#f5d0fe");
      } else if (rv.variantKey === "venom") {
        rv.x = clamp(k.x + Math.cos(aimAng + Math.PI) * 110, 180, WORLD.W - 180);
        rv.y = clamp(k.y + Math.sin(aimAng + Math.PI) * 110, 220, WORLD.H - 180);
        addShockwave(rv.x, rv.y, 130, "#84cc16");
        spawnParticles(rv.x, rv.y, "#a3e635", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 145) {
          applyDamageToKai(Math.round(rv.atk * 1.05), true, rv);
          applyStatus(k, "bleed", 3.5, rv.atk * 0.25, false);
        }
        const vHeal = Math.round(rv.maxHp * 0.12);
        rv.hp = Math.min(rv.maxHp, rv.hp + vHeal);
        addPopup(rv.x, rv.y - 46, t("popVenomLeap"), "#bef264");
      } else if (rv.variantKey === "storm") {
        const flankAng = aimAng + (Math.random() < 0.5 ? 1.25 : -1.25);
        rv.x = clamp(k.x + Math.cos(flankAng) * 125, 180, WORLD.W - 180);
        rv.y = clamp(k.y + Math.sin(flankAng) * 125, 220, WORLD.H - 180);
        addShockwave(rv.x, rv.y, 135, "#eab308");
        spawnParticles(rv.x, rv.y, "#fef08a", 16);
        if (Math.hypot(k.x - rv.x, k.y - rv.y) < 148) {
          applyDamageToKai(Math.round(rv.atk * 1.12), true, rv);
          applyStatus(k, "chrono", 2.5, 0, false);
        }
        addPopup(rv.x, rv.y - 46, t("popStormBlink"), "#fef08a");
      } else {
        rv.dashTimer = 0.34;
        rv.dashVx = Math.cos(aimAng) * 690;
        rv.dashVy = Math.sin(aimAng) * 690;
        rv.facing = rv.dashVx >= 0 ? 1 : -1;
        addShockwave(rv.x, rv.y, 95, "#f97316");
      }
      AUDIO.sfx("s2");
    }

    if (!rvSilenced && rv.ultCd <= 0 && rv.mp >= 85 && kaiVisible && dKai < (isArtillery ? 500 : 260)) {
      rv.mp -= 85;
      rv.ultCd = 20.0 * diff.cdMult;
      rv.ultAnimT = 0.58;
      rv.stealthRevealT = 1.6;
      S._lastClashBoss = rv;
      showUltComicBanner(rv.variantKey);
      if (rv.variantKey === "frost") {
        S.telegraphs.push({
          x: rv.x, y: rv.y, r: 215, t: 0.55, maxT: 0.55,
          dmg: Math.round(rv.atk * 1.95), color: "#38bdf8", kind: "frost",
          fromRival: true, fromRivalRef: rv, slowOnHit: 2.8, statusType: "chill", statusStacks: 2, hitsAllies: true
        });
      } else if (rv.variantKey === "clockwork") {
        S.telegraphs.push({
          x: rv.x, y: rv.y, r: 140, aimAng, t: 0.45, maxT: 0.45,
          dmg: Math.round(rv.atk * 1.25), color: "#10b981", kind: "clockwork",
          fromRival: true, fromRivalRef: rv, spawnVolley: true, statusType: "chrono"
        });
      } else if (rv.variantKey === "phantom") {
        S.telegraphs.push({
          x: k.x, y: k.y, r: 160, t: 0.85, maxT: 0.85,
          dmg: Math.round(rv.atk * 1.7), color: "#d946ef", kind: "void",
          fromRival: true, fromRivalRef: rv, slowOnHit: 2.2, statusType: "poison", statusSilence: 1.0, hitsAllies: true
        });
      } else if (rv.variantKey === "venom") {
        S.telegraphs.push({
          x: k.x, y: k.y, r: 195, t: 0.78, maxT: 0.78,
          dmg: Math.round(rv.atk * 1.78), color: "#84cc16", kind: "venom",
          fromRival: true, fromRivalRef: rv, statusType: "poison", statusStacks: 2, statusShred: 4.5, hitsAllies: true
        });
      } else if (rv.variantKey === "storm") {
        [0, 1, 2].forEach(idx => {
          const angOff = idx * 2.09 + Math.random() * 0.35;
          const distOff = idx === 0 ? 0 : 115;
          S.telegraphs.push({
            x: clamp(k.x + Math.cos(angOff) * distOff, 140, WORLD.W - 140),
            y: clamp(k.y + Math.sin(angOff) * distOff, 180, WORLD.H - 160),
            r: 100, t: 0.62 + idx * 0.16, maxT: 0.62 + idx * 0.16,
            dmg: Math.round(rv.atk * 1.72), color: "#eab308", kind: "storm",
            fromRival: true, fromRivalRef: rv, statusType: "chrono", statusSilence: 0.85, hitsAllies: true
          });
        });
        AUDIO.sfx("storm_ult");
      } else {
        [0, 1, 2].forEach(idx => {
          const angOff = idx * 2.1 + Math.random() * 0.4;
          const distOff = idx === 0 ? 0 : 120;
          S.telegraphs.push({
            x: clamp(k.x + Math.cos(angOff) * distOff, 140, WORLD.W - 140),
            y: clamp(k.y + Math.sin(angOff) * distOff, 180, WORLD.H - 160),
            r: 105, t: 0.72 + idx * 0.16, maxT: 0.72 + idx * 0.16,
            dmg: Math.round(rv.atk * 1.65), color: "#f97316", kind: "solar",
            fromRival: true, fromRivalRef: rv, statusType: "burn", hitsAllies: true
          });
        });
      }
      AUDIO.sfx("void_ult");
    }

    if (rv.atkCd <= 0 && targetUnit && aimDist < (isArtillery ? 360 : 120)) {
      rv.atkCd = 1.05 * diff.cdMult;
      rv.attackAnimT = 0.26;
      rv.stealthRevealT = 1.1;
      if (isArtillery) {
        S.projectiles.push({
          fromKai: false, fromRival: true, fromRivalRef: rv, elemRow: 1,
          x: rv.x, y: rv.y,
          vx: Math.cos(aimAng) * 490, vy: Math.sin(aimAng) * 490,
          r: 12, dmg: rv.atk, life: 0.9, color: rv.color
        });
      } else {
        if (targetUnit === k) {
          applyDamageToKai(rv.atk, true, rv);
        } else {
          targetUnit.hp -= rv.atk;
          if (targetUnit.hp <= 0) {
            const aIdx = S.allies.indexOf(targetUnit);
            if (aIdx !== -1) S.allies.splice(aIdx, 1);
            rv.shards += 15;
          }
        }
        spawnParticles(targetUnit.x, targetUnit.y, rv.color, 6);
      }
    }
  }

  function updateRivalHero(dt) {
    const rv = S.rival;
    const k = S.kai;
    const diff = getDiff();
    rv.animT += dt;
    const pChronoTick = (rv.statuses && rv.statuses.chrono) ? 0.7 : 1.0;
    rv.atkCd = Math.max(0, rv.atkCd - dt * pChronoTick);
    rv.s1Cd = Math.max(0, rv.s1Cd - dt * pChronoTick);
    rv.s2Cd = Math.max(0, rv.s2Cd - dt * pChronoTick);
    rv.ultCd = Math.max(0, rv.ultCd - dt * pChronoTick);
    rv.freezeImmuneTimer = Math.max(0, (rv.freezeImmuneTimer || 0) - dt);
    rv.reactionCd = Math.max(0, (rv.reactionCd || 0) - dt);
    rv.slowTimer = Math.max(0, rv.slowTimer - dt);
    rv.stunTimer = Math.max(0, (rv.stunTimer || 0) - dt);
    rv.flashTimer = Math.max(0, rv.flashTimer - dt);
    rv.attackAnimT = Math.max(0, (rv.attackAnimT || 0) - dt);
    rv.castAnimT = Math.max(0, (rv.castAnimT || 0) - dt);
    rv.ultAnimT = Math.max(0, (rv.ultAnimT || 0) - dt);
    rv.shards += 2.1 * dt;

    if (rv.respawnTimer > 0) {
      rv.respawnTimer -= dt;
      rv.recallTimer = 0;
      if (rv.respawnTimer <= 0) {
        rv.hp = rv.maxHp;
        rv.mp = rv.maxMp;
        rv.x = WORLD.RIFT.x - 180; rv.y = WORLD.LANE_Y;
        rv.retreating = false;
        rv.statuses = {};
        rv.dashTimer = 0;
        rv.slowTimer = 0;
        rv.stunTimer = 0;
        rivalBuyCounterRelic();
        addPopup(rv.x, rv.y - 42, t("rivalBack"), "#f472b6");
        AUDIO.sfx("warn");
      }
      return;
    }

    if (rv.stunTimer > 0 || (rv.statuses && rv.statuses.freeze)) { rv.vx = 0; rv.vy = 0; rv.dashTimer = 0; rv.recallTimer = 0; return; }
    const rvVoidSilenced = Boolean(rv.statuses && rv.statuses.silence);
    const distRift = Math.hypot(rv.x - WORLD.RIFT.x, rv.y - WORLD.RIFT.y);
    const atRiftBase = distRift < 230;
    if (atRiftBase) {
      const rHealMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
      rv.hp = Math.min(rv.maxHp, rv.hp + 185 * rHealMult * dt);
      if (rv.statuses && Object.keys(rv.statuses).length) cleanseStatuses(rv);
      rv.mp = Math.min(rv.maxMp, rv.mp + 90 * dt);
      rivalBuyCounterRelic();
      if (rv.hp > rv.maxHp * 0.85 && rv.mp > rv.maxMp * 0.8) rv.retreating = false;
    } else {
      rv.mp = Math.min(rv.maxMp, rv.mp + rv.mpRegen * dt);
    }

    // Active 3.2s Obsidian Rift Recall Channel (interruptible by Kai damage!)
    if (rv.recallTimer > 0) {
      rv.recallTimer -= dt;
      if (rv.recallTimer <= 0) {
        rv.x = WORLD.RIFT.x - 165; rv.y = WORLD.LANE_Y;
        rv.hp = rv.maxHp; rv.mp = rv.maxMp;
        rv.retreating = false;
        addShockwave(rv.x, rv.y, 120, "#c084fc");
        spawnParticles(rv.x, rv.y, "#c084fc", 22);
        rivalBuyCounterRelic();
      }
      return;
    }

    if (rv.dashTimer > 0) {
      rv.dashTimer -= dt;
      if (Math.random() < 0.65) S.afterimages.push({ x: rv.x, y: rv.y, kind: "rival", facing: rv.facing, life: 0.24, maxLife: 0.24 });
      rv.x += rv.dashVx * dt;
      rv.y += rv.dashVy * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, true, WORLD.W, WORLD.H);
      else {
        rv.x = Math.max(60, Math.min(WORLD.W - 60, rv.x));
        rv.y = Math.max(80, Math.min(WORLD.H - 80, rv.y));
      }
      return;
    }

    rv.inBush = isPointInBush(rv.x, rv.y);
    rv.stealthRevealT = Math.max(0, (rv.stealthRevealT || 0) - dt);
    const kaiVisible = k.respawnTimer <= 0 && !isKaiHiddenFromRival();
    const distKai = kaiVisible ? Math.hypot(k.x - rv.x, k.y - rv.y) : Infinity;
    const underAllyTower = S.towers.some(tw => tw.team === "ally" && tw.hp > 0 && Math.hypot(tw.x - rv.x, tw.y - rv.y) < tw.range);
    const enemyMinionsNear = S.enemies.some(e => !e.isColossus && Math.hypot(e.x - rv.x, e.y - rv.y) < 180);
    const lowHp = rv.hp < rv.maxHp * 0.30;
    const lowMp = rv.mp < rv.maxMp * 0.16;
    const canFinishKai = kaiVisible && k.hp < k.maxHp * 0.16 && distKai < 240;
    if ((lowHp || lowMp || (underAllyTower && !enemyMinionsNear)) && !canFinishKai) rv.retreating = true;

    const spd = rv.speed * (rv.slowTimer > 0 ? 0.58 : 1.0) * (rv.terrainSpeedMult || 1.0);
    if (rv.retreating) {
      if (!atRiftBase && distRift > 420 && distKai > 390 && !underAllyTower) {
        rv.recallTimer = 3.2;
        addPopup(rv.x, rv.y - 68, t("rivalRecalling"), "#d8b4fe");
        S.voidBursts.push({ x: rv.x, y: rv.y, row: 3, rot: 0, size: 140, life: 0.5, maxLife: 0.5 });
        return;
      }
      const steerR = TERRAIN ? TERRAIN.steerAroundObstacles(rv, WORLD.RIFT.x - 120, WORLD.LANE_Y) : { x: WORLD.RIFT.x - 120, y: WORLD.LANE_Y };
      const dx = steerR.x - rv.x, dy = steerR.y - rv.y, d = Math.hypot(dx, dy) || 1;
      rv.x += ((dx / d) * spd + (rv.terrainCurrVx || 0)) * dt;
      rv.y += ((dy / d) * spd + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      rv.facing = dx >= 0 ? 1 : -1;
      if (rv.s2Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s2 && kaiVisible && distKai < 190) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        rv.dashTimer = 0.22; rv.dashVx = (dx / d) * 620; rv.dashVy = (dy / d) * 620;
        S.voidBursts.push({ x: rv.x, y: rv.y, row: 2, rot: 0, size: 150, life: 0.32, maxLife: 0.32 });
      }
      return;
    }

    // Option C Phase 3: Offensive S2 Void Dash (gap-close low-HP/recalling Kai or dodge incoming S1!)
    if (rv.s2Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s2 && kaiVisible && !underAllyTower) {
      const incomingS1 = S.projectiles.find(p => p.skillSlot === "s1" && Math.hypot(p.x - rv.x, p.y - rv.y) < 165 && ((rv.x - p.x) * p.vx + (rv.y - p.y) * p.vy > 0));
      if (incomingS1) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        const pAng = Math.atan2(incomingS1.vy, incomingS1.vx) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        rv.dashTimer = 0.20; rv.dashVx = Math.cos(pAng) * 620; rv.dashVy = Math.sin(pAng) * 620;
        S.voidBursts.push({ x: rv.x, y: rv.y, row: 1, rot: pAng, size: 140, life: 0.28, maxLife: 0.28 });
        return;
      } else if ((k.hp < k.maxHp * 0.48 || k.recallTimer > 0) && distKai > 140 && distKai < 340) {
        rv.mp -= RIVAL_MANA_COST.s2;
        rv.s2Cd = 7.5 * diff.cdMult * rv.cdMult;
        const pAng = Math.atan2(k.y - rv.y, k.x - rv.x);
        rv.dashTimer = 0.22; rv.dashVx = Math.cos(pAng) * 640; rv.dashVy = Math.sin(pAng) * 640;
        S.voidBursts.push({ x: rv.x, y: rv.y, row: 1, rot: pAng, size: 150, life: 0.30, maxLife: 0.30 });
        S.voidBursts.push({ x: rv.x + Math.cos(pAng) * 120, y: rv.y + Math.sin(pAng) * 120, row: 2, rot: 0, size: 170, life: 0.36, maxLife: 0.36 });
        return;
      }
    }

    const colossus = S.enemies.find(e => e.isColossus);
    const kaiNearRiver = colossus && kaiVisible && Math.hypot(k.x - WORLD.COLOSSUS_PIT.x, k.y - WORLD.COLOSSUS_PIT.y) < 330;
    let goalX = WORLD.W * 0.52, goalY = WORLD.LANE_Y, combatTarget = null;

    if (kaiNearRiver) {
      goalX = k.x + 120; goalY = k.y;
      if (distKai < 380) combatTarget = { type: "kai", ref: k };
    } else if (distKai < 420) {
      combatTarget = { type: "kai", ref: k };
      const ang = Math.atan2(rv.y - k.y, rv.x - k.x);
      const prefDist = rv.mp < RIVAL_MANA_COST.bolt ? 98 : 205;
      goalX = k.x + Math.cos(ang) * prefDist;
      goalY = Math.max(240, Math.min(WORLD.H - 180, k.y + Math.sin(ang + 0.35) * 155));
    } else {
      const nearAlly = S.allies.find(a => Math.hypot(a.x - rv.x, a.y - rv.y) < 360);
      const nearAllyTower = S.towers.find(tw => tw.team === "ally" && tw.hp > 0 && Math.hypot(tw.x - rv.x, tw.y - rv.y) < 320);
      const contestSecret = S.secrets.find(sc => !sc.claimed && Math.hypot(sc.x - rv.x, sc.y - rv.y) < 620 && sc.x >= 1700);
      const contestNeutral = S.neutrals.find(n => n.respawnTimer <= 0 && n.hp > 0 && Math.hypot(n.x - rv.x, n.y - rv.y) < 560 && n.x >= 1750);
      if (nearAlly) { combatTarget = { type: "ally", ref: nearAlly }; goalX = nearAlly.x + 150; goalY = nearAlly.y; }
      else if (nearAllyTower && enemyMinionsNear) { combatTarget = { type: "tower", ref: nearAllyTower }; goalX = nearAllyTower.x + 185; goalY = WORLD.LANE_Y; }
      else if (contestSecret && rv.hp > rv.maxHp * 0.55) { combatTarget = { type: "secret", ref: contestSecret }; goalX = contestSecret.x + 65; goalY = contestSecret.y; }
      else if (contestNeutral && rv.hp > rv.maxHp * 0.55) { combatTarget = { type: "neutral", ref: contestNeutral }; goalX = contestNeutral.x + 70; goalY = contestNeutral.y; }
      else {
        const frontEnemy = S.enemies.find(e => !e.isColossus);
        goalX = frontEnemy ? Math.min(WORLD.RIFT.x - 210, frontEnemy.x + 115) : WORLD.W * 0.56;
        goalY = WORLD.LANE_Y + Math.sin(S.time * 0.9) * 55;
      }
    }

    const steerG = TERRAIN ? TERRAIN.steerAroundObstacles(rv, goalX, goalY) : { x: goalX, y: goalY };
    const gx = steerG.x - rv.x, gy = steerG.y - rv.y, gd = Math.hypot(gx, gy);
    if (gd > 18) {
      rv.vx = (gx / gd) * spd;
      rv.vy = (gy / gd) * spd;
      rv.x += (rv.vx + (rv.terrainCurrVx || 0)) * dt;
      rv.y += (rv.vy + (rv.terrainCurrVy || 0)) * dt;
      if (TERRAIN) TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      else {
        rv.x = Math.max(60, Math.min(WORLD.W - 60, rv.x));
        rv.y = Math.max(80, Math.min(WORLD.H - 80, rv.y));
      }
      rv.facing = gx >= 0 ? 1 : -1;
    } else {
      rv.vx = 0; rv.vy = 0;
      if (TERRAIN && (rv.terrainCurrVx || rv.terrainCurrVy)) {
        rv.x += (rv.terrainCurrVx || 0) * dt;
        rv.y += (rv.terrainCurrVy || 0) * dt;
        TERRAIN.resolveObstacles(rv, false, WORLD.W, WORLD.H);
      }
    }

    if (combatTarget) {
      const ref = combatTarget.ref;
      const dRef = Math.hypot(ref.x - rv.x, ref.y - rv.y);
      const ang = Math.atan2(ref.y - rv.y, ref.x - rv.x);
      rv.facing = Math.cos(ang) >= 0 ? 1 : -1;
      if (rv.atkCd <= 0) {
        rv.atkCd = 0.98 * diff.cdMult * rv.cdMult;
        if (dRef <= 125) {
          // 0-MP Melee Rift Claw (restores +10 MP + twin claw slash VFX + Venom Poison!)
          rv.attackAnimT = 0.26;
          rv.mp = Math.min(rv.maxMp, rv.mp + 10);
          S.slashes.push({ x: rv.x, y: rv.y, ang, reach: 108, halfArc: 0.45, color: "#c084fc", empowered: false, life: 0.22, maxLife: 0.22 });
          S.voidBursts.push({ x: rv.x + Math.cos(ang) * 48, y: rv.y + Math.sin(ang) * 48, row: 1, rot: ang, size: 128, life: 0.26, maxLife: 0.26 });
          if (combatTarget.type === "kai") {
            applyDamageToKai(rv.atk, true);
            applyStatus(k, "poison", 3.6, rv.atk * 0.26, false);
            applyStatus(k, "shred", 4.0, 0, false);
          } else if (combatTarget.type === "neutral" || combatTarget.type === "secret") {
            damageTarget(combatTarget, rv.atk, false, "melee");
          } else if (combatTarget.type === "ally") {
            ref.hp -= rv.atk;
            if (ref.hp <= 0) { const aIdx = S.allies.indexOf(ref); if (aIdx !== -1) S.allies.splice(aIdx, 1); rv.shards += 15; gainRivalXp(40); }
          } else if (combatTarget.type === "tower") {
            const allyOuterAlive = ref.id === "ally_inner" && S.towers.some(t => t.id === "ally_outer" && t.hp > 0);
            if (!allyOuterAlive) {
              let rem = rv.atk;
              if (ref.shield > 0) { const abs = Math.min(ref.shield, rem); ref.shield -= abs; rem -= abs; }
              ref.hp = Math.max(0, ref.hp - rem);
            }
          }
          const lsMult = (rv.statuses && rv.statuses.poison) ? 0.65 : 1.0;
          if (rv.lifesteal > 0) rv.hp = Math.min(rv.maxHp, rv.hp + Math.round(rv.atk * rv.lifesteal * lsMult));
          spawnParticles(ref.x, ref.y, "#c084fc", 7);
        } else if (rv.mp >= RIVAL_MANA_COST.bolt) {
          rv.castAnimT = 0.24;
          rv.mp -= RIVAL_MANA_COST.bolt;
          S.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang) * 375, vy: Math.sin(ang) * 375,
            r: 10, dmg: rv.atk, pierce: false, hitIds: new Set(), life: 0.95, color: "#c084fc", team: "enemy", fromRival: true
          });
        }
      }
      if (!rvVoidSilenced && rv.s1Cd <= 0 && rv.mp >= RIVAL_MANA_COST.s1 && combatTarget.type === "kai") {
        rv.castAnimT = 0.36;
        rv.mp -= RIVAL_MANA_COST.s1;
        rv.s1Cd = 6.8 * diff.cdMult * rv.cdMult;
        [-0.22, 0, 0.22].forEach(offset => {
          S.projectiles.push({
            x: rv.x, y: rv.y, vx: Math.cos(ang + offset) * 395, vy: Math.sin(ang + offset) * 395,
            r: 12, dmg: rv.atk * 1.1, pierce: false, hitIds: new Set(), life: 1.05, color: "#4ade80", team: "enemy", fromRival: true, statusType: "poison"
          });
        });
      }
      if (!rvVoidSilenced && rv.ultCd <= 0 && rv.mp >= RIVAL_MANA_COST.ult && combatTarget.type === "kai" && distKai < 340) {
        rv.ultAnimT = 0.55;
        rv.mp -= RIVAL_MANA_COST.ult;
        rv.ultCd = 16.5 * diff.cdMult * rv.cdMult;
        S._lastClashBoss = rv;
        showUltComicBanner("void");
        S.telegraphs.push({ x: k.x, y: k.y, r: 108, t: 1.48, maxT: 1.48, dmg: Math.round((130 + rv.level * 12) * diff.multAtk), color: "#ec4899", kind: "void", fromRival: true, fromRivalRef: rv, statusSilence: 1.0, statusShred: 4.0 });
        S.voidBursts.push({ x: rv.x, y: rv.y, row: 3, rot: 0, size: 170, life: 0.55, maxLife: 0.55 });
        AUDIO.sfx("void_ult");
      }
    }
  }

  /* === WC3 6-SLOT INVENTORY + BOTANICAL UPGRADE SHOP === */
  function getItemMeta(slot) {
    if (!slot) return null;
    if (slot.kind === "relic") return RELICS.find(x => x.id === slot.id) || null;
    if (slot.kind === "mythic") return MYTHIC_RELICS.find(x => x.id === slot.id) || null;
    return CONSUMABLES.find(x => x.id === slot.id) || null;
  }

  function craftMythicRelic(mythicId) {
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const m = MYTHIC_RELICS.find(x => x.id === mythicId);
    if (!m || k.relics.includes(m.id) || k.shards < m.forgeFee) return;
    const idxA = k.inventory.findIndex(x => x && x.kind === "relic" && x.id === m.recipe[0]);
    const idxB = k.inventory.findIndex(x => x && x.kind === "relic" && x.id === m.recipe[1]);
    if (idxA === -1 || idxB === -1) { addPopup(k.x, k.y - 44, t("needMats"), "#f87171"); AUDIO.sfx("warn"); return; }
    const rA = RELICS.find(x => x.id === m.recipe[0]);
    const rB = RELICS.find(x => x.id === m.recipe[1]);
    if (rA && typeof rA.unapply === "function") rA.unapply(k);
    if (rB && typeof rB.unapply === "function") rB.unapply(k);
    k.relics = k.relics.filter(id => id !== m.recipe[0] && id !== m.recipe[1]);
    const prevCd = (k.itemCds && k.itemCds[m.id]) ? k.itemCds[m.id] : 0;
    k.inventory[idxA] = { kind: "mythic", id: m.id, qty: 1, cd: prevCd };
    k.inventory[idxB] = null;
    k.shards -= m.forgeFee;
    k.relics.push(m.id);
    m.apply(k);
    AUDIO.sfx("craft");
    addShockwave(k.x, k.y, 150, "#f59e0b");
    spawnParticles(k.x, k.y, "#fde047", 26);
    addPopup(k.x, k.y - 48, `${t("craftedTag")} ${m.name[lang]}`, "#fde047");
    showAnnouncer(`${t("craftedTag")} ${m.name[lang]}`);
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function buyRelic(relicId) {
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const r = RELICS.find(x => x.id === relicId);
    const coveredByMythic = MYTHIC_RELICS.some(m => k.relics.includes(m.id) && m.recipe.includes(r.id));
    if (!r || k.relics.includes(r.id) || coveredByMythic || k.shards < r.cost) return;
    const emptyIdx = k.inventory.findIndex(x => x === null);
    if (emptyIdx === -1) { addPopup(k.x, k.y - 44, t("invFull"), "#f87171"); AUDIO.sfx("warn"); return; }
    k.shards -= r.cost;
    k.relics.push(r.id);
    k.inventory[emptyIdx] = { kind: "relic", id: r.id, qty: 1 };
    r.apply(k);
    AUDIO.sfx("buy");
    addPopup(k.x, k.y - 36, r.name[lang], "#fbbf24");
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function buyConsumable(itemId) {
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const c = CONSUMABLES.find(x => x.id === itemId);
    if (!c || k.shards < c.cost) return;
    let slotIdx = k.inventory.findIndex(x => x && x.kind === "consumable" && x.id === c.id && x.qty < c.maxStack);
    if (slotIdx === -1) slotIdx = k.inventory.findIndex(x => x === null);
    if (slotIdx === -1) { addPopup(k.x, k.y - 44, t("invFull"), "#f87171"); AUDIO.sfx("warn"); return; }
    k.shards -= c.cost;
    if (k.inventory[slotIdx]) k.inventory[slotIdx].qty += 1;
    else k.inventory[slotIdx] = { kind: "consumable", id: c.id, qty: 1 };
    AUDIO.sfx("buy");
    addPopup(k.x, k.y - 36, `+1 ${c.name[lang]}`, "#34d399");
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function sellInventorySlot(slotIdx) {
    if (!S) return;
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const slot = k.inventory[slotIdx];
    if (!slot) return;
    const meta = getItemMeta(slot);
    if (!meta) return;
    let refund = 0;
    if (slot.kind === "relic" || slot.kind === "mythic") {
      if (typeof meta.unapply === "function") meta.unapply(k);
      k.relics = k.relics.filter(id => id !== slot.id);
      refund = Math.round(meta.cost * 0.7);
    } else {
      refund = Math.round(meta.cost * 0.7 * slot.qty);
    }
    k.inventory[slotIdx] = null;
    k.shards += refund;
    AUDIO.sfx("sell");
    addPopup(k.x, k.y - 38, `+${refund}✨`, "#fde047");
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function useInventorySlot(slotIdx) {
    if (!S || !S.running || S.paused || S.ended) return;
    const k = S.kai;
    if (k.respawnTimer > 0) return;
    const slot = k.inventory[slotIdx];
    if (!slot) return;
    if (slot.kind === "mythic") {
      const m = MYTHIC_RELICS.find(x => x.id === slot.id);
      if (!m || (slot.cd || 0) > 0) return;
      AUDIO.arm();
      AUDIO.sfx("mythic_cast");
      if (m.id === "celestial_lotus_scepter") {
        addShockwave(k.x, k.y, 290, "#fde047");
        S.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 320, life: 0.45, maxLife: 0.45 });
        spawnParticles(k.x, k.y, "#fde047", 26);
        getEnemyTargetsInRange(k.x, k.y, 290).forEach(tObj => damageTarget(tObj, 210, true, "item"));
        k.mp = Math.min(k.maxMp, k.mp + 180);
        addPopup(k.x, k.y - 48, `${m.name[lang]} · +180 MP`, "#fde047");
      } else if (m.id === "radiant_aegis_mantle") {
        k.shield = Math.min(k.maxHp, (k.shield || 0) + 380);
        k.hasteTimer = Math.max(k.hasteTimer || 0, 5.0);
        k.slowTimer = 0;
        cleanseStatuses(k);
        addShockwave(k.x, k.y, 130, "#38bdf8");
        spawnParticles(k.x, k.y, "#fde047", 24);
        addPopup(k.x, k.y - 48, "+380 SHIELD · HASTE", "#38bdf8");
      } else if (m.id === "sovereign_bodhi_halo") {
        addShockwave(k.x, k.y, 270, "#f59e0b");
        S.vfxBursts.push({ x: k.x, y: k.y, row: 3, rot: 0, size: 320, life: 0.48, maxLife: 0.48 });
        spawnParticles(k.x, k.y, "#f59e0b", 28);
        getEnemyTargetsInRange(k.x, k.y, 270).forEach(tObj => {
          if (tObj.ref && (tObj.type === "rival" || tObj.type === "enemy")) {
            tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 2.0);
            addPopup(tObj.ref.x, tObj.ref.y - 52, t("stunnedTag"), "#fde047");
          }
          damageTarget(tObj, 240, true, "item");
        });
        addResonance(25);
        addPopup(k.x, k.y - 48, `${m.name[lang]} · 2s STUN`, "#f59e0b");
      }
      slot.cd = m.activeCd;
      if (k.itemCds) k.itemCds[m.id] = m.activeCd;
      renderEquippedStrip();
      return;
    }
    if (slot.kind !== "consumable") return;
    const c = CONSUMABLES.find(x => x.id === slot.id);
    if (!c) return;
    AUDIO.arm();

    if (c.id === "pot_heal") {
      k.hp = Math.min(k.maxHp, k.hp + 420);
      k.mp = Math.min(k.maxMp, k.mp + 150);
      addShockwave(k.x, k.y, 95, "#34d399");
      spawnParticles(k.x, k.y, "#34d399", 18);
      AUDIO.sfx("potion");
      addPopup(k.x, k.y - 44, "+420 HP · +150 MP", "#6ee7b7");
    } else if (c.id === "bell_stun") {
      addShockwave(k.x, k.y, 240, "#fde047");
      spawnParticles(k.x, k.y, "#fde047", 22);
      AUDIO.sfx("stun");
      const targets = getEnemyTargetsInRange(k.x, k.y, 240);
      targets.forEach(tObj => {
        if (tObj.ref && (tObj.type === "rival" || tObj.type === "enemy")) {
          tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 1.8);
          addPopup(tObj.ref.x, tObj.ref.y - 52, t("stunnedTag"), "#fde047");
        }
        damageTarget(tObj, 95, true, "item");
      });
      addPopup(k.x, k.y - 44, c.name[lang], "#fde047");
    } else if (c.id === "scroll_haste") {
      k.hasteTimer = Math.max(k.hasteTimer || 0, 6.0);
      k.slowTimer = 0;
      cleanseStatuses(k);
      addShockwave(k.x, k.y, 105, "#38bdf8");
      spawnParticles(k.x, k.y, "#38bdf8", 18);
      AUDIO.sfx("potion");
      addPopup(k.x, k.y - 44, "+35% SPD · CLEANSE", "#38bdf8");
    } else if (c.id === "vial_mana") {
      k.mp = Math.min(k.maxMp, k.mp + 240);
      ["s1", "s2", "ult"].forEach(sk => { k.cds[sk] = Math.max(0, k.cds[sk] - 3.0); });
      addShockwave(k.x, k.y, 95, "#60a5fa");
      spawnParticles(k.x, k.y, "#60a5fa", 16);
      AUDIO.sfx("potion");
      addPopup(k.x, k.y - 44, "+240 MP · -3s CD", "#93c5fd");
    } else if (c.id === "orb_stun") {
      const rivals = (S.enemyHeroes || [S.rival, S.rival2, S.rival3]).filter(r => r && r.respawnTimer <= 0);
      rivals.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
      let hitTarget = null;
      if (rivals.length && Math.hypot(rivals[0].x - k.x, rivals[0].y - k.y) <= 560) {
        const rv = rivals[0];
        hitTarget = { type: "rival", ref: rv, dist: Math.hypot(rv.x - k.x, rv.y - k.y) };
      } else {
        const near = getEnemyTargetsInRange(k.x, k.y, 520).filter(tObj => tObj.type === "enemy" || tObj.type === "rival").sort((a, b) => a.dist - b.dist);
        if (near.length) hitTarget = near[0];
      }
      if (!hitTarget) { addPopup(k.x, k.y - 44, lang === "zh" ? "範圍內無敵人" : "No target in range", "#fbbf24"); return; }
      hitTarget.ref.stunTimer = Math.max(hitTarget.ref.stunTimer || 0, 1.3);
      damageTarget(hitTarget, 185, true, "item");
      addShockwave(hitTarget.ref.x, hitTarget.ref.y, 110, "#fb923c");
      spawnParticles(hitTarget.ref.x, hitTarget.ref.y, "#fde047", 20);
      AUDIO.sfx("stun");
      addPopup(hitTarget.ref.x, hitTarget.ref.y - 54, `${t("stunnedTag")} -185`, "#fde047");
    } else if (c.id === "lantern_ward") {
      k.wardTimer = Math.max(k.wardTimer || 0, 8.0);
      (S.enemyHeroes || [S.rival, S.rival2, S.rival3]).forEach(rv => { if (rv) rv.stealthRevealT = Math.max(rv.stealthRevealT || 0, 8.0); });
      const allyTowers = S.towers.filter(tw => tw.team === "ally" && tw.hp > 0);
      if (allyTowers.length) {
        allyTowers.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
        const tw = allyTowers[0];
        tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.14));
        addShockwave(tw.x, tw.y, 120, "#fde047");
        addPopup(tw.x, tw.y - 70, "+14% TOWER HP", "#fde047");
      }
      AUDIO.sfx("potion");
      addPopup(k.x, k.y - 44, lang === "zh" ? "照亮全草叢 8s!" : "BUSHES REVEALED 8s!", "#fde047");
    }

    slot.qty -= 1;
    if (slot.qty <= 0) k.inventory[slotIdx] = null;
    renderEquippedStrip();
    updateShopUI();
    const shopDlg = document.getElementById("shop-dialog");
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function buySkillUpgrade(upId) {
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const u = SKILL_UPGRADES.find(x => x.id === upId);
    if (!u) return;
    const cur = k.skillRanks[u.slot];
    const price = u.cost * cur;
    if (cur >= u.maxRank || k.shards < price) return;
    k.shards -= price;
    k.skillRanks[u.slot]++;
    AUDIO.sfx("buy");
    addPopup(k.x, k.y - 38, `${u.slot.toUpperCase()} Lv.${k.skillRanks[u.slot]}`, "#6ee7b7");
    updateShopUI();
    renderShopDialog();
  }

  function buyKingdomBoost(boostId) {
    const k = S.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const b = KINGDOM_BOOSTS.find(x => x.id === boostId);
    if (!b || k.shards < b.cost) return;
    k.shards -= b.cost;
    AUDIO.sfx("colossus");
    if (b.id === "boost_towers") {
      S.towers.forEach(tw => {
        if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.35));
      });
      S.heart.hp = Math.min(S.heart.maxHp, S.heart.hp + 260);
    } else if (b.id === "boost_wave") {
      spawnMinionWave(true);
    } else if (b.id === "boost_elixir") {
      k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.5));
      k.mp = Math.min(k.maxMp, k.mp + Math.round(k.maxMp * 0.65));
      addResonance(45);
    }
    addPopup(k.x, k.y - 38, b.name[lang], "#fde047");
    updateShopUI();
    renderShopDialog();
  }

  function openShopDialog() {
    if (!S || S.ended) return;
    if (S.running) { S.paused = true; clearInputs(); }
    AUDIO.setModalDucked(true);
    renderShopDialog();
    const dlg = document.getElementById("shop-dialog");
    if (dlg && !dlg.open) dlg.showModal();
  }

  function closeShopDialog() {
    const dlg = document.getElementById("shop-dialog");
    if (dlg && dlg.open) dlg.close();
    AUDIO.setModalDucked(false);
    if (S && S.running && !S.ended) { S.paused = false; lastTs = performance.now(); }
  }

  function renderShopDialog() {
    const grid = document.getElementById("shop-grid");
    const bal = document.getElementById("shop-balance");
    const banner = document.getElementById("shop-location-banner");
    const locText = document.getElementById("shop-location-text");
    const recallBtn = document.getElementById("btn-shop-recall");
    if (!grid || !S) return;
    const k = S.kai;
    const atBase = isKaiAtBaseShop();
    if (bal) bal.textContent = `${k.shards}✨`;
    if (banner) banner.classList.toggle("away", !atBase);
    if (locText) locText.textContent = atBase ? t("shopAtBaseOk") : t("shopNeedBase");
    if (recallBtn) {
      recallBtn.hidden = atBase;
      recallBtn.textContent = t("shopRecallCta");
    }

    ["relics", "consumables", "craft", "skills", "boosts"].forEach(tab => {
      const btn = document.getElementById(`tab-${tab}`);
      if (btn) btn.setAttribute("aria-pressed", String(tab === activeShopTab));
    });

    // Render WC3 6-Slot Inventory Rack inside Shop with Sell (+70%) buttons
    const invTitle = document.getElementById("shop-inv-title");
    if (invTitle) invTitle.textContent = t("invTitle");
    const invBar = document.getElementById("shop-inv-bar");
    if (invBar) {
      invBar.innerHTML = "";
      for (let i = 0; i < 6; i++) {
        const slot = k.inventory[i];
        const box = document.createElement("div");
        box.className = `shop-inv-box${slot ? " filled" : ""}`;
        if (slot) {
          const meta = getItemMeta(slot);
          if (meta) {
          const sheet = (slot.kind === "relic" || slot.kind === "mythic") ? ASSETS.relics : ASSETS.consumables;
          const refund = Math.round(meta.cost * 0.7 * (slot.kind === "consumable" ? slot.qty : 1));
          const qtyBadge = slot.kind === "consumable" ? `<span class="eq-slot-qty">×${slot.qty}</span>` : "";
          box.innerHTML = `<span class="shop-inv-num">${i + 1}</span><span class="shop-inv-ico" style="background-image:url('${sheet}');background-position:${iconBgPos(meta.col, meta.row)}" title="${meta.name[lang]}"></span>${qtyBadge}<button type="button" class="shop-sell-btn" ${!atBase ? "disabled" : ""} title="${meta.name[lang]}">${t("sellBtn")} +${refund}✨</button>`;
          box.querySelector(".shop-sell-btn").addEventListener("click", () => sellInventorySlot(i));
          }
        } else {
          box.innerHTML = `<span class="shop-inv-num">${i + 1}</span><span class="shop-inv-empty">—</span>`;
        }
        invBar.appendChild(box);
      }
    }

    const hasFreeSlot = k.inventory.some(x => x === null);
    grid.innerHTML = "";
    if (activeShopTab === "relics") {
      RELICS.forEach(r => {
        const owned = k.relics.includes(r.id);
        const canBuy = atBase && !owned && hasFreeSlot && k.shards >= r.cost;
        const card = document.createElement("div");
        card.className = `shop-card${owned ? " owned" : ""}`;
        const label = owned ? t("owned") : (!atBase ? t("shopAtBaseLock") : (!hasFreeSlot ? t("invFull") : `${r.cost}✨`));
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(r.col, r.row)}"></span><div class="card-info"><strong>${r.name[lang]}</strong><small>${r.stat[lang]}</small></div><button type="button" class="buy-mini-btn${owned ? " owned-btn" : ""}" ${owned || !canBuy ? "disabled" : ""}>${label}</button>`;
        if (!owned) card.querySelector("button").addEventListener("click", () => buyRelic(r.id));
        grid.appendChild(card);
      });
    } else if (activeShopTab === "consumables") {
      CONSUMABLES.forEach(c => {
        const stackableSlot = k.inventory.find(x => x && x.kind === "consumable" && x.id === c.id && x.qty < c.maxStack);
        const canFit = Boolean(stackableSlot) || hasFreeSlot;
        const canBuy = atBase && canFit && k.shards >= c.cost;
        const card = document.createElement("div");
        card.className = "shop-card";
        const label = !atBase ? t("shopAtBaseLock") : (!canFit ? t("invFull") : `${c.cost}✨`);
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.consumables}');background-position:${iconBgPos(c.col, c.row)}"></span><div class="card-info"><strong>${c.name[lang]}</strong><small>${c.stat[lang]}</small></div><button type="button" class="buy-mini-btn" ${!canBuy ? "disabled" : ""}>${label}</button>`;
        card.querySelector("button").addEventListener("click", () => buyConsumable(c.id));
        grid.appendChild(card);
      });
    } else if (activeShopTab === "craft") {
      MYTHIC_RELICS.forEach(m => {
        const owned = k.relics.includes(m.id);
        const rA = RELICS.find(x => x.id === m.recipe[0]);
        const rB = RELICS.find(x => x.id === m.recipe[1]);
        const hasA = k.inventory.some(x => x && x.kind === "relic" && x.id === m.recipe[0]);
        const hasB = k.inventory.some(x => x && x.kind === "relic" && x.id === m.recipe[1]);
        const canCraft = atBase && !owned && hasA && hasB && k.shards >= m.forgeFee;
        const card = document.createElement("div");
        card.className = `shop-card mythic-card${owned ? " owned" : ""}`;
        const label = owned ? t("owned") : (!atBase ? t("shopAtBaseLock") : (!(hasA && hasB) ? t("needMats") : `${t("craftBtn")} ${m.forgeFee}✨`));
        const recHtml = `<div class="recipe-row"><span class="recipe-chip${hasA ? " has" : ""}">${hasA ? "✓" : "○"} ${rA ? rA.name[lang] : ""}</span><span class="recipe-chip${hasB ? " has" : ""}">${hasB ? "✓" : "○"} ${rB ? rB.name[lang] : ""}</span></div>`;
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(m.col, m.row)}"></span><div class="card-info"><strong>${m.name[lang]}</strong><small>${m.stat[lang]}</small>${recHtml}</div><button type="button" class="buy-mini-btn${owned ? " owned-btn" : ""}" ${owned || !canCraft ? "disabled" : ""}>${label}</button>`;
        if (!owned) card.querySelector("button").addEventListener("click", () => craftMythicRelic(m.id));
        grid.appendChild(card);
      });
    } else if (activeShopTab === "skills") {
      SKILL_UPGRADES.forEach(u => {
        const rank = k.skillRanks[u.slot];
        const maxed = rank >= u.maxRank;
        const price = u.cost * rank;
        const canBuy = atBase && !maxed && k.shards >= price;
        const card = document.createElement("div");
        card.className = `shop-card${maxed ? " owned" : ""}`;
        const label = maxed ? t("maxed") : (!atBase ? t("shopAtBaseLock") : `${price}✨`);
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(u.col, u.row)}"></span><div class="card-info"><strong>${u.name[lang]} (Lv.${rank}/${u.maxRank})</strong><small>${u.stat[lang]}</small></div><button type="button" class="buy-mini-btn${maxed ? " owned-btn" : ""}" ${maxed || !canBuy ? "disabled" : ""}>${label}</button>`;
        if (!maxed) card.querySelector("button").addEventListener("click", () => buySkillUpgrade(u.id));
        grid.appendChild(card);
      });
    } else {
      KINGDOM_BOOSTS.forEach(b => {
        const canBuy = atBase && k.shards >= b.cost;
        const card = document.createElement("div");
        card.className = "shop-card";
        const label = !atBase ? t("shopAtBaseLock") : `${b.cost}✨`;
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(b.col, b.row)}"></span><div class="card-info"><strong>${b.name[lang]}</strong><small>${b.stat[lang]}</small></div><button type="button" class="buy-mini-btn" ${!canBuy ? "disabled" : ""}>${label}</button>`;
        card.querySelector("button").addEventListener("click", () => buyKingdomBoost(b.id));
        grid.appendChild(card);
      });
    }
  }

  function updateShopUI() {
    const rail = document.getElementById("shop-rail");
    const chip = document.getElementById("btn-shop");
    const chipShards = document.getElementById("shop-chip-shards");
    if (!S) return;
    const k = S.kai;
    const atBase = isKaiAtBaseShop();
    if (chipShards) chipShards.textContent = `${k.shards}✨`;
    const hasFreeSlot = k.inventory.some(x => x === null);
    const affordable = hasFreeSlot ? RELICS.filter(r => !k.relics.includes(r.id) && k.shards >= r.cost).slice(0, 1) : [];
    if (chip) {
      chip.classList.toggle("has-buy", atBase && (affordable.length > 0 || k.shards >= 210));
      chip.classList.toggle("at-base", atBase);
    }
    if (!rail) return;
    rail.innerHTML = "";
    if (!atBase) return;
    affordable.forEach(r => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shop-btn";
      btn.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(r.col, r.row)}"></span><span><strong>${r.name[lang]}</strong><br>${r.stat[lang]} · ${r.cost}✨</span>`;
      btn.addEventListener("click", () => buyRelic(r.id));
      rail.appendChild(btn);
    });
  }

  function renderEquippedStrip() {
    const strip = document.getElementById("equipped-strip");
    if (!strip || !S) return;
    strip.innerHTML = "";
    for (let i = 0; i < 6; i++) {
      const item = S.kai.inventory[i];
      const slot = document.createElement("button");
      slot.type = "button";
      const isMythic = Boolean(item && item.kind === "mythic");
      const isCons = Boolean(item && item.kind === "consumable");
      const cdLeft = isMythic ? Math.ceil(item.cd || 0) : 0;
      slot.className = `eq-slot${isCons ? " usable" : ""}${isMythic ? " mythic" : ""}${cdLeft > 0 ? " on-cd" : ""}`;
      slot.setAttribute("data-slot-idx", String(i));
      const numEl = document.createElement("span");
      numEl.className = "eq-slot-num";
      numEl.textContent = String(i + 1);
      slot.appendChild(numEl);
      if (item) {
        const meta = getItemMeta(item);
        if (meta) {
          const sheet = (item.kind === "relic" || isMythic) ? ASSETS.relics : ASSETS.consumables;
          slot.style.backgroundImage = `url('${sheet}')`;
          slot.style.backgroundPosition = iconBgPos(meta.col, meta.row);
          slot.title = `${meta.name[lang]} — ${meta.stat[lang]}${(isCons || isMythic) ? ` [F${i + 1}]` : ""}`;
          slot.setAttribute("aria-label", slot.title);
          if (isCons) {
            const qtyEl = document.createElement("span");
            qtyEl.className = "eq-slot-qty";
            qtyEl.textContent = `×${item.qty}`;
            slot.appendChild(qtyEl);
            slot.addEventListener("click", () => useInventorySlot(i));
          } else if (isMythic) {
            if (cdLeft > 0) {
              const cdEl = document.createElement("span");
              cdEl.className = "eq-slot-cd";
              cdEl.textContent = `${cdLeft}s`;
              slot.appendChild(cdEl);
            }
            slot.addEventListener("click", () => useInventorySlot(i));
          } else {
            slot.addEventListener("click", () => openShopDialog());
          }
        }
      } else {
        slot.title = `${lang === "zh" ? "道具欄" : "Inventory Slot"} ${i + 1}`;
        slot.setAttribute("aria-label", slot.title);
        slot.addEventListener("click", () => openShopDialog());
      }
      strip.appendChild(slot);
    }
  }

  function update(dt) {
    if (!S || !S.running || S.paused || S.ended) return;
    if (S.hitStop > 0) { S.hitStop -= dt; return; }

    S.time += dt;
    const k = S.kai;
    k.animT += dt;
    const kChronoTick = (k.statuses && k.statuses.chrono) ? 0.7 : 1.0;
    k.atkCd = Math.max(0, k.atkCd - dt * kChronoTick);
    Object.keys(k.cds).forEach(key => { k.cds[key] = Math.max(0, k.cds[key] - dt * kChronoTick); });
    k.freezeImmuneTimer = Math.max(0, (k.freezeImmuneTimer || 0) - dt);
    k.reactionCd = Math.max(0, (k.reactionCd || 0) - dt);
    // Tick v6.0 Pending Counter-Ult, Co-Op Twin-Ult, Clash Break & Comic FX
    if (S.pendingCounterUlt) {
      S.pendingCounterUlt.timer -= dt;
      if (S.pendingCounterUlt.timer <= 0) {
        const bRef = S.pendingCounterUlt.boss;
        S.pendingCounterUlt = null;
        executeBossCounterUlt(bRef);
      }
    }
    if (S.pendingPartnerUlt) {
      S.pendingPartnerUlt.timer -= dt;
      if (S.pendingPartnerUlt.timer <= 0) {
        const p = S.pendingPartnerUlt.partner || S.allyPartner;
        S.pendingPartnerUlt = null;
        if (p && p.respawnTimer <= 0 && !(p.statuses && (p.statuses.freeze || p.statuses.silence))) {
          p.cds.ult = p.role === "marksman" ? 22.0 : 24.0;
          p.mp = Math.max(0, p.mp - 70);
          p.ultAnimT = 0.54;
          const aKey = p.archetypeKey || "sage";
          if (p.role === "tank") {
            p.shield += 280; k.shield = (k.shield || 0) + 180;
            addShockwave(p.x, p.y, 240, "#d97706");
            AUDIO.sfx("ironwood_ult");
          } else if (p.role === "marksman") {
            addShockwave(p.x, p.y, 220, "#f43f5e");
            getEnemyTargetsInRange(p.x, p.y, 320).forEach(tObj => damageTarget(tObj, Math.round(p.atk * 1.8), false, "skill"));
            AUDIO.sfx("sunpetal_ult");
          } else {
            const healU = 220 + p.level * 16;
            k.hp = Math.min(k.maxHp, k.hp + healU); k.shield = (k.shield || 0) + 180;
            p.hp = Math.min(p.maxHp, p.hp + healU); p.shield = (p.shield || 0) + 180;
            addShockwave(p.x, p.y, 240, "#14b8a6");
            addShockwave(p.x, p.y, 170, "#fde047");
            AUDIO.sfx("sage_ult");
          }
          showUltComicBanner(aKey);
        }
      }
    }
    if (S.clashState && S.clashState.active) {
      S.clashState.timer -= dt;
      if (S.clashState.timer <= 0) S.clashState = null;
    }
    if (S.comicEdgeFx && S.comicEdgeFx.timer > 0) {
      S.comicEdgeFx.timer = Math.max(0, S.comicEdgeFx.timer - dt);
      if (S.comicEdgeFx.timer <= 0) S.comicEdgeFx = null;
    }
    if (S.comicCallouts) {
      for (let i = S.comicCallouts.length - 1; i >= 0; i--) {
        S.comicCallouts[i].life -= dt;
        if (S.comicCallouts[i].life <= 0) S.comicCallouts.splice(i, 1);
      }
    }
    let mythicCdChanged = false;
    if (k.itemCds) {
      Object.keys(k.itemCds).forEach(cid => {
        if (k.itemCds[cid] > 0) k.itemCds[cid] = Math.max(0, k.itemCds[cid] - dt);
      });
    }
    for (let si = 0; si < 6; si++) {
      const sl = k.inventory[si];
      if (sl && sl.kind === "mythic" && sl.cd > 0) {
        const prevSec = Math.ceil(sl.cd);
        sl.cd = Math.max(0, sl.cd - dt);
        if (Math.ceil(sl.cd) !== prevSec) mythicCdChanged = true;
      }
    }
    if (mythicCdChanged) renderEquippedStrip();
    k.blessingTimer = Math.max(0, k.blessingTimer - dt);
    k.overdriveTimer = Math.max(0, k.overdriveTimer - dt);

    if (Math.floor(S.time) !== Math.floor(S.time - dt)) {
      k.shards += 2;
      if (k.respawnTimer <= 0) gainKaiXp(7);
      if (S.rival.respawnTimer <= 0) gainRivalXp(8);
      updateShopUI();
    }
    if (k.respawnTimer <= 0) {
      const atBaseRegen = Math.hypot(k.x - WORLD.HEART.x, k.y - WORLD.HEART.y) < 250 || isKaiAtBaseShop();
      const laneMpMult = atBaseRegen ? 1.0 : (k.terrainMpRegenMult || 1.0);
      k.mp = Math.min(k.maxMp, k.mp + (atBaseRegen ? 85 : k.mpRegen * laneMpMult) * dt);
      if (atBaseRegen) k.hp = Math.min(k.maxHp, k.hp + 185 * dt);
    }

    if (k.respawnTimer > 0) {
      k.respawnTimer -= dt;
      if (k.respawnTimer <= 0) {
        k.hp = k.maxHp; k.mp = k.maxMp; k.shield = 0; k.statuses = {}; k.hasteTimer = 0; k.wardTimer = 0; k.slowTimer = 0; k.dashTimer = 0; k.s2PendingBloom = null; k.ultTimer = 0; k.recallTimer = 0; k.revitalizeTimer = 0; k.x = WORLD.HEART.x + 180; k.y = WORLD.LANE_Y;
        spawnParticles(k.x, k.y, "#6ee7b7", 18);
      }
    } else {
      let mx = 0, my = 0;
      if (KEYS.has("KeyW") || KEYS.has("ArrowUp")) my -= 1;
      if (KEYS.has("KeyS") || KEYS.has("ArrowDown")) my += 1;
      if (KEYS.has("KeyA") || KEYS.has("ArrowLeft")) mx -= 1;
      if (KEYS.has("KeyD") || KEYS.has("ArrowRight")) mx += 1;
      if (joy.active || joy.coyote > 0) {
        mx += joy.vx; my += joy.vy;
        if (!joy.active) joy.coyote = Math.max(0, joy.coyote - dt);
      }
      const kFrozen = Boolean(k.statuses && k.statuses.freeze);
      const kChillMult = (k.statuses && k.statuses.chill) ? Math.max(0.4, 1 - 0.20 * (k.statuses.chill.stacks || 1)) : 1.0;
      const kChronoMult = (k.statuses && k.statuses.chrono) ? 0.75 : 1.0;
      const mlen = kFrozen ? 0 : Math.hypot(mx, my);
      let targetVx = 0, targetVy = 0;
      if (mlen > 0.05) {
        k.recallTimer = 0;
        const capSpd = (k.breezeTimer > 0) ? 480 : 460;
        const spd = Math.min(capSpd, k.speed * (k.blessingTimer > 0 ? 1.22 : 1.0) * (k.overdriveTimer > 0 ? 1.18 : 1.0) * (k.speedBuffT > 0 ? 1.22 : 1.0) * (k.hasteTimer > 0 ? 1.35 : 1.0) * ((k.slowTimer || 0) > 0 ? 0.68 : 1.0) * kChillMult * kChronoMult * (k.terrainSpeedMult || 1.0));
        targetVx = (mx / Math.max(1, mlen)) * spd;
        targetVy = (my / Math.max(1, mlen)) * spd;
        if (Math.abs(targetVx) > 10) k.facing = targetVx > 0 ? 1 : -1;
      }
      const velBlend = 1 - Math.exp(-(mlen > 0.05 ? 18 : 22) * dt);
      k.vx += (targetVx - k.vx) * velBlend;
      k.vy += (targetVy - k.vy) * velBlend;
      if (mlen <= 0.05 && Math.hypot(k.vx, k.vy) < 4) { k.vx = 0; k.vy = 0; }

      k.attackAnimT = Math.max(0, (k.attackAnimT || 0) - dt);
      k.speedBuffT = Math.max(0, (k.speedBuffT || 0) - dt);
      k.vitBuffT = Math.max(0, (k.vitBuffT || 0) - dt);
      k.manaBuffT = Math.max(0, (k.manaBuffT || 0) - dt);
      k.hasteTimer = Math.max(0, (k.hasteTimer || 0) - dt);
      k.wardTimer = Math.max(0, (k.wardTimer || 0) - dt);
      k.slowTimer = Math.max(0, (k.slowTimer || 0) - dt);
      if (k.vitBuffT > 0) k.hp = Math.min(k.maxHp, k.hp + 18 * dt);
      if (k.manaBuffT > 0) k.mp = Math.min(k.maxMp, k.mp + 16 * dt);
      k.castAnimT = Math.max(0, (k.castAnimT || 0) - dt);
      k.hitAnimT = Math.max(0, (k.hitAnimT || 0) - dt);
      k.spinAnimT = Math.max(0, (k.spinAnimT || 0) - dt);
      k.parryWindow = Math.max(0, (k.parryWindow || 0) - dt);
      // 120ms Input Buffer flush
      if (k.bufferTimer > 0 && k.bufferedAction) {
        k.bufferTimer -= dt;
        const ba = k.bufferedAction;
        if (ba.type === "attack" && k.atkCd <= 0) {
          k.bufferedAction = null; k.bufferTimer = 0; castBasicAttack();
        } else if (ba.type === "skill" && (k.cds[ba.slot] || 0) <= 0) {
          k.bufferedAction = null; k.bufferTimer = 0; castSkill(ba.slot, ba.dx, ba.dy);
        } else if (k.bufferTimer <= 0) {
          k.bufferedAction = null;
        }
      }
      if (Math.hypot(k.vx, k.vy) > 40 && Math.random() < 0.16 && !calmMode) {
        spawnParticles(k.x, k.y + 18, "#fef08a", 1);
      }
      if (Math.hypot(k.x - WORLD.HEART.x, k.y - WORLD.HEART.y) < 220 && k.statuses && Object.keys(k.statuses).length) {
        cleanseStatuses(k);
      }
      if (k.dashTimer > 0) {
        k.dashTimer -= dt;
        if (Math.random() < 0.72) S.afterimages.push({ x: k.x, y: k.y, kind: "kai", facing: k.facing, life: 0.24, maxLife: 0.24 });
        k.x += k.dashVx * dt; k.y += k.dashVy * dt;
        if (TERRAIN) TERRAIN.resolveObstacles(k, true, WORLD.W, WORLD.H);
        if (k.dashTimer <= 0) {
          if (k._vaultedThisDash) {
            k._vaultedThisDash = false;
            addPopup(k.x, k.y - 46, t("popVault"), "#6ee7b7");
            spawnParticles(k.x, k.y, "#6ee7b7", 10);
          }
          if (k.s2PendingBloom) {
            const { rk } = k.s2PendingBloom;
            k.s2PendingBloom = null;
            addShockwave(k.x, k.y, 115, "#fb7185");
            S.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 230, life: 0.36, maxLife: 0.36 });
            spawnParticles(k.x, k.y, "#fb7185", 14);
            if (TERRAIN && S.terrain && S.terrain.dewBuds) {
              S.terrain.dewBuds.forEach(bud => {
                if (bud.ready && Math.hypot(bud.x - k.x, bud.y - k.y) <= 115 + bud.r) {
                  TERRAIN.popDewBud(S, bud, { addShockwave, spawnParticles, AUDIO });
                }
              });
            }
            getEnemyTargetsInRange(k.x, k.y, 115).forEach(tObj => {
              if (tObj.ref && typeof tObj.ref.slowTimer === "number") tObj.ref.slowTimer = 1.6;
              damageTarget(tObj, k.atk * (1.15 + (rk - 1) * 0.35), true, "s2");
              if (tObj.type === "rival" || tObj.type === "enemy") {
                applyStatus(tObj.ref, "bleed", 4.4, k.atk * 0.4, true);
                if (tObj.type === "rival" || tObj.ref.isColossus) tryDetonateLotusMark(tObj.ref);
              }
            });
          }
        }
      } else {
        k.x += (k.vx + (k.terrainCurrVx || 0)) * dt;
        k.y += (k.vy + (k.terrainCurrVy || 0)) * dt;
        if (TERRAIN) TERRAIN.resolveObstacles(k, false, WORLD.W, WORLD.H);
        else {
          k.x = Math.max(40, Math.min(WORLD.W - 40, k.x));
          k.y = Math.max(85, Math.min(WORLD.H - 85, k.y));
        }
      }
      const prevInBush = Boolean(k.inBush);
      const prevHidden = Boolean(k.inBush && k.stealthRevealT <= 0);
      k.inBush = isPointInBush(k.x, k.y);
      if (prevInBush !== k.inBush) spawnParticles(k.x, k.y, "#34d399", 6);
      k.stealthRevealT = Math.max(0, (k.stealthRevealT || 0) - dt);
      const nowHidden = Boolean(k.inBush && k.stealthRevealT <= 0);
      if (nowHidden) k.ambushReady = 1.5;
      if (!prevHidden && nowHidden) AUDIO.sfx("bush_stealth");

      if (k.recallTimer > 0) {
        k.recallTimer -= dt;
        if (k.recallTimer <= 0) {
          k.x = WORLD.SHOP_ZONE.x - 20; k.y = WORLD.SHOP_ZONE.y + 110; k.hp = k.maxHp; k.mp = k.maxMp;
          addShockwave(k.x, k.y, 120, "#fde047");
          spawnParticles(k.x, k.y, "#fde047", 26);
          AUDIO.sfx("buy");
          updateShopUI();
        }
      }
      if (k.revitalizeTimer > 0) {
        k.revitalizeTimer -= dt;
        if (Math.hypot(k.x - k.revX, k.y - k.revY) < 130) {
          k.hp = Math.min(k.maxHp, k.hp + k.maxHp * 0.07 * dt);
        }
      }
      if (k.ultTimer > 0) {
        const prevUlt = k.ultTimer;
        k.ultTimer -= dt;
        k.ultTickCd = (k.ultTickCd || 0) - dt;
        if (k.ultTickCd <= 0) {
          k.ultTickCd += 0.50; // Deterministic 0.50s pulse (identical at 30/60/120 FPS!)
          const rk = k.skillRanks.ult;
          const pulseDmg = k.atk * (0.55 + (rk - 1) * 0.15);
          getEnemyTargetsInRange(k.x, k.y, 170).forEach(tObj => damageTarget(tObj, pulseDmg, true, "ult"));
          // Act 2: Heal Allied Minions inside Sanctuary!
          S.allies.forEach(a => {
            if (Math.hypot(a.x - k.x, a.y - k.y) <= 170) {
              a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.06));
              spawnParticles(a.x, a.y, "#6ee7b7", 2);
            }
          });
          S.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: S.time * 1.4, size: 340, life: 0.38, maxLife: 0.38 });
        }
        // Act 3: Closing Petal Supernova finale!
        if (prevUlt > 0 && k.ultTimer <= 0) {
          k.ultTimer = 0;
          getEnemyTargetsInRange(k.x, k.y, 205).forEach(tObj => {
            damageTarget(tObj, k.atk * 1.35, true, "ult");
            if (tObj.type === "rival" || tObj.type === "enemy") {
              const dx = tObj.ref.x - k.x, dy = tObj.ref.y - k.y;
              const d = Math.hypot(dx, dy) || 1;
              tObj.ref.x += (dx / d) * 65;
              tObj.ref.y += (dy / d) * 65;
              if (TERRAIN) TERRAIN.resolveObstacles(tObj.ref, false, WORLD.W, WORLD.H);
            }
          });
          addShockwave(k.x, k.y, 220, "#fde047");
          addShockwave(k.x, k.y, 160, "#6ee7b7");
          S.vfxBursts.push({ x: k.x, y: k.y, row: 3, rot: 0, size: 380, life: 0.55, maxLife: 0.55 });
          for (let b = 0; b < 6; b++) spawnButterfly(k.x, k.y);
          addPopup(k.x, k.y - 58, t("popSupernova"), "#fde047");
          AUDIO.sfx("supernova");
        }
      }
    }

    S.waveTimer -= dt;
    if (S.waveTimer <= 0) { S.waveTimer = 16.5; spawnMinionWave(false); }
    if (!S.enemies.some(e => e.isColossus)) {
      S.colossusTimer -= dt;
      if (S.colossusTimer <= 0) spawnColossus();
    }

    if (SQUAD) SQUAD.assignEnemyEngagementSlots(S);
    updateRivalHero(dt);
    (S.parallelRivals || [S.rival2, S.rival3]).forEach(rv => updateParallelRival(rv, dt));
    if (SQUAD && S.allyPartners && S.allyPartners.length) {
      SQUAD.updateAllyPartners(S, dt, {
        WORLD, TERRAIN, AUDIO, t, addPopup, addShockwave, spawnParticles, showAnnouncer,
        showUltComicBanner, damageTarget, getEnemyTargetsInRange, cleanseStatuses, triggerResonantBind, applyStatus
      });
    }
    if (TERRAIN) {
      TERRAIN.updateTerrain(S, dt, { WORLD, t, AUDIO, addPopup, addShockwave, spawnParticles, showAnnouncer, applyDamageToKai, triggerSteamReaction });
    }

    // Towers (Phase 3 Hero-Aggro Switching + Bush Vision Break + Ramping Anti-Hero Damage)
    S.towers.forEach(tw => {
      if (tw.hp <= 0) { tw.lockTarget = null; tw.heroAggroTarget = null; return; }
      tw.cd = Math.max(0, tw.cd - dt);
      if (tw.heroAggroTimer > 0) tw.heroAggroTimer = Math.max(0, tw.heroAggroTimer - dt);
      else tw.heroAggroTarget = null;
      let tgt = null;
      const kaiHidden = k.inBush && k.stealthRevealT <= 0;
      const eHeroes = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival, S.rival2, S.rival3];
      if (tw.team === "ally") {
        const aggTgt = tw.heroAggroTarget;
        if (aggTgt && eHeroes.includes(aggTgt) && aggTgt.respawnTimer <= 0 && !(k.wardTimer <= 0 && aggTgt.inBush && aggTgt.stealthRevealT <= 0) && Math.hypot(aggTgt.x - tw.x, aggTgt.y - tw.y) <= tw.range) {
          tgt = aggTgt;
        } else {
          tgt = S.enemies.find(e => !e.isColossus && Math.hypot(e.x - tw.x, e.y - tw.y) <= tw.range);
          if (!tgt) {
            tgt = eHeroes.find(rv => rv && rv.respawnTimer <= 0 && !(k.wardTimer <= 0 && rv.inBush && rv.stealthRevealT <= 0) && Math.hypot(rv.x - tw.x, rv.y - tw.y) <= tw.range) || null;
          }
        }
      } else {
        if (tw.heroAggroTarget === k && k.respawnTimer <= 0 && !kaiHidden && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) {
          tgt = k;
        } else {
          tgt = S.allies.find(a => Math.hypot(a.x - tw.x, a.y - tw.y) <= tw.range);
          if (!tgt && S.allyPartners) tgt = S.allyPartners.find(ap => ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - tw.x, ap.y - tw.y) <= tw.range) || null;
          if (!tgt && k.respawnTimer <= 0 && !kaiHidden && Math.hypot(k.x - tw.x, k.y - tw.y) <= tw.range) tgt = k;
        }
      }
      tw.lockTarget = tgt || null;
      if (!tgt) { tw.ramp = 0; return; }
      if (tw.cd > 0) return;
      const isHeroTgt = (tgt === k || (S.allyPartners && S.allyPartners.includes(tgt)) || eHeroes.includes(tgt));
      tw.ramp = isHeroTgt ? Math.min(4, tw.ramp + 1) : 0;
      const baseDmg = isHeroTgt ? (tw.team === "ally" ? 255 : 245) : 115;
      const dmg = Math.round(baseDmg * (1 + tw.ramp * 0.45));
      tw.cd = 0.88;
      const ang = Math.atan2(tgt.y - (tw.y - 68), tgt.x - tw.x);
      S.projectiles.push({
        x: tw.x, y: tw.y - 68, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
        r: 11, dmg, pierce: false, hitIds: new Set(), life: 0.85,
        color: tw.team === "ally" ? "#fde047" : "#c084fc", team: tw.team, fromKai: false
      });
    });

    // Allies
    for (let i = S.allies.length - 1; i >= 0; i--) {
      const a = S.allies[i];
      a.animT += dt; a.atkCd = Math.max(0, a.atkCd - dt);
      const tgt = getEnemyTargetsInRange(a.x, a.y, 175)[0];
      const spd = a.spd * (k.overdriveTimer > 0 ? 1.25 : 1.0);
      if (tgt && tgt.dist < 56) {
        if (a.atkCd <= 0) { a.atkCd = 1.0; damageTarget(tgt, a.atk, false); }
      } else if (tgt) {
        const dx = tgt.ref.x - a.x, dy = tgt.ref.y - a.y, d = Math.hypot(dx, dy) || 1;
        a.x += (dx / d) * spd * dt; a.y += (dy / d) * spd * dt;
      } else {
        const converge = Math.abs(WORLD.RIFT.x - a.x) < 920;
        const targetY = converge ? WORLD.LANE_Y : (a.laneY || WORLD.LANE_Y);
        const dx = WORLD.RIFT.x - a.x, dy = targetY - a.y, d = Math.hypot(dx, dy) || 1;
        a.x += (dx / d) * spd * dt; a.y += (dy / d) * spd * dt;
      }
    }

    // Enemies
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i];
      e.animT += dt; e.atkCd = Math.max(0, e.atkCd - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.stunTimer = Math.max(0, (e.stunTimer || 0) - dt);
      e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.stunTimer > 0) continue;

      if (e.isColossus) {
        const dk = k.respawnTimer <= 0 ? Math.hypot(k.x - e.x, k.y - e.y) : Infinity;
        const dp = Math.hypot(WORLD.COLOSSUS_PIT.x - e.x, WORLD.COLOSSUS_PIT.y - e.y);
        if (dk < 280 && dp < 220) {
          if (dk > 68) { e.x += ((k.x - e.x) / dk) * e.spd * dt; e.y += ((k.y - e.y) / dk) * e.spd * dt; }
          else if (e.atkCd <= 0) { e.atkCd = 1.45; applyDamageToKai(e.atk); }
          e.skillCd -= dt;
          if (e.skillCd <= 0) {
            e.skillCd = 4.6;
            S.telegraphs.push({ x: k.x, y: k.y, r: 92, t: 1.15, maxT: 1.15, dmg: 105, color: "#a855f7" });
          }
        } else if (dp > 14) {
          e.x += ((WORLD.COLOSSUS_PIT.x - e.x) / dp) * e.spd * dt;
          e.y += ((WORLD.COLOSSUS_PIT.y - e.y) / dp) * e.spd * dt;
        }
        continue;
      }

      let target = null, kind = null;
      const nearAlly = S.allies.find(a => Math.hypot(a.x - e.x, a.y - e.y) < 120);
      if (nearAlly) { target = nearAlly; kind = "ally"; }
      if (!target) {
        const tw = S.towers.find(t2 => t2.team === "ally" && t2.hp > 0 && Math.hypot(t2.x - e.x, t2.y - e.y) < 62);
        if (tw) { target = tw; kind = "tower"; }
      }
      if (!target && Math.hypot(S.heart.x - e.x, S.heart.y - e.y) < 82) { target = S.heart; kind = "heart"; }
      if (!target && k.respawnTimer <= 0 && Math.hypot(k.x - e.x, k.y - e.y) < 58) { target = k; kind = "kai"; }

      if (target && Math.hypot(target.x - e.x, target.y - e.y) < 62) {
        if (e.atkCd <= 0) {
          e.atkCd = 1.05;
          if (kind === "kai") applyDamageToKai(e.atk);
          else if (kind === "ally") {
            target.hp -= e.atk;
            if (target.hp <= 0) {
              const aIdx = S.allies.indexOf(target);
              if (aIdx !== -1) S.allies.splice(aIdx, 1);
              if (S.rival.respawnTimer <= 0 && Math.hypot(S.rival.x - target.x, S.rival.y - target.y) < 520) gainRivalXp(38);
            }
          }
          else if (kind === "tower") {
            const locked = target.requires ? S.towers.some(t => t.id === target.requires && t.hp > 0) : false;
            if (!locked) {
              let rem = e.atk;
              if (target.shield > 0) { const abs = Math.min(target.shield, rem); target.shield -= abs; rem -= abs; }
              target.hp = Math.max(0, target.hp - rem);
            }
          } else if (kind === "heart") {
            const lanes = (WORLD.lanes && WORLD.lanes.length) ? WORLD.lanes : [WORLD.LANE_Y];
            const heartLocked = lanes.every((_, lIdx) => S.towers.some(t => t.team === "ally" && (t.lane || 0) === lIdx && t.hp > 0));
            if (!heartLocked) {
              S.heart.hp = Math.max(0, S.heart.hp - e.atk);
              if (S.heart.hp <= 0) finishMatch(false);
            }
          }
        }
      } else {
        const converge = Math.abs(e.x - WORLD.HEART.x) < 920;
        const tx = target ? target.x : WORLD.HEART.x;
        const ty = target ? target.y : (converge ? WORLD.LANE_Y : (e.laneY || WORLD.LANE_Y));
        const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
        const spd = e.spd * (e.slowTimer > 0 ? 0.55 : 1.0);
        e.x += (dx / d) * spd * dt; e.y += (dy / d) * spd * dt;
      }
    }

    // Telegraphs, Projectiles, Shockwaves, Particles, Butterflies, Popups
    for (let i = S.telegraphs.length - 1; i >= 0; i--) {
      const tg = S.telegraphs[i];
      tg.t -= dt;
      if (tg.t <= 0) {
        if (tg.spawnVolley && tg.kind === "clockwork") {
          const baseAng = tg.aimAng || 0;
          [-0.36, -0.18, 0, 0.18, 0.36].forEach(off => {
            S.projectiles.push({
              fromKai: false, fromRival: true, fromRivalRef: tg.fromRivalRef || null, elemRow: 1,
              x: tg.x, y: tg.y,
              vx: Math.cos(baseAng + off) * 510, vy: Math.sin(baseAng + off) * 510,
              r: 17, dmg: tg.dmg, life: 1.3, color: "#34d399", statusType: tg.statusType || null
            });
          });
          S.elemBursts.push({ x: tg.x, y: tg.y, row: 1, colOverride: 3, rot: 0, size: 170, life: 0.42, maxLife: 0.42 });
          addShockwave(tg.x, tg.y, 145, "#10b981");
        } else {
          if (k.respawnTimer <= 0 && Math.hypot(k.x - tg.x, k.y - tg.y) <= tg.r + k.r) {
            applyDamageToKai(tg.dmg, Boolean(tg.fromRival), tg.fromRivalRef || null);
            if (tg.slowOnHit) {
              const fInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
              k.slowTimer = Math.max(k.slowTimer || 0, fInWater ? tg.slowOnHit * 1.3 : tg.slowOnHit);
              if (fInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
            }
            if (tg.statusType) applyStatus(k, tg.statusType, 4.2, ((tg.fromRivalRef && tg.fromRivalRef.atk) || S.rival.atk) * 0.32, false, tg.statusStacks || 1);
            if (tg.statusSilence) applyStatus(k, "silence", tg.statusSilence, 0, false);
            if (tg.statusShred) applyStatus(k, "shred", tg.statusShred, 0, false);
          }
          if (tg.hitsAllies) {
            S.allies.forEach(a => { if (Math.hypot(a.x - tg.x, a.y - tg.y) <= tg.r + a.r) a.hp -= Math.round(tg.dmg * 0.72); });
          }
          addShockwave(tg.x, tg.y, tg.r, tg.color);
          if (tg.kind === "frost") S.elemBursts.push({ x: tg.x, y: tg.y, row: 0, colOverride: 3, rot: 0, size: tg.r * 1.9, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "solar") S.elemBursts.push({ x: tg.x, y: tg.y, row: 2, colOverride: 3, rot: 0, size: tg.r * 2.1, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "venom") S.elemBursts.push({ x: tg.x, y: tg.y, row: 1, colOverride: 3, rot: 0, size: tg.r * 1.9, life: 0.48, maxLife: 0.48 });
          else if (tg.kind === "storm") S.elemBursts.push({ x: tg.x, y: tg.y, row: 2, colOverride: 2, rot: 0, size: tg.r * 1.85, life: 0.42, maxLife: 0.42 });
          else {
            S.voidBursts.push({ x: tg.x, y: tg.y, row: 3, rot: Math.random() * Math.PI, size: tg.r * 2.2, life: 0.45, maxLife: 0.45 });
            S.voidBursts.push({ x: tg.x, y: tg.y, row: 2, rot: 0, size: tg.r * 2.1, life: 0.36, maxLife: 0.36 });
          }
          spawnParticles(tg.x, tg.y, tg.color, 18);
        }
        S.telegraphs.splice(i, 1);
      }
    }
    for (let i = S.projectiles.length - 1; i >= 0; i--) {
      const p = S.projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.skillSlot === "s1") {
        p.wakeCd = (p.wakeCd || 0) - dt;
        if (p.wakeCd <= 0 && !calmMode) {
          p.wakeCd = 0.06;
          spawnParticles(p.x, p.y, p.waterBoosted ? "#7dd3fc" : "#fde047", 1);
        }
        if (!p.waterBoosted && TERRAIN && TERRAIN.isWaterZone(TERRAIN.getZone(p.x, p.y, S.sunlitFrontX))) {
          p.waterBoosted = true;
          p.vx *= 1.20;
          p.vy *= 1.20;
          p.r = Math.round(p.r * 1.20);
          spawnParticles(p.x, p.y, "#7dd3fc", 8);
          addPopup(p.x, p.y - 24, t("popTideSurge"), "#38bdf8");
        }
      }
      let consumed = false;
      if (p.team === "ally") {
        if (p.fromKai && TERRAIN && S.terrain && S.terrain.dewBuds) {
          S.terrain.dewBuds.forEach(bud => {
            if (bud.ready && Math.hypot(bud.x - p.x, bud.y - p.y) <= p.r + bud.r) {
              TERRAIN.popDewBud(S, bud, { addShockwave, spawnParticles, AUDIO });
            }
          });
        }
        const hits = getEnemyTargetsInRange(p.x, p.y, p.r + 48);
        for (const h of hits) {
          const id = h.ref.id || h.type;
          if (p.hitIds.has(id)) continue;
          if (h.dist <= p.r + (h.ref.r || 36)) {
            p.hitIds.add(id);
            if (p.slow && typeof h.ref.slowTimer === "number") h.ref.slowTimer = Math.max(h.ref.slowTimer, p.slow);
            damageTarget(h, p.dmg, Boolean(p.fromKai), p.skillSlot || "skill");
            if (p.skillSlot === "s1") {
              S.vfxBursts.push({ x: h.ref.x, y: h.ref.y, row: 0, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 92, life: 0.22, maxLife: 0.22 });
              if (h.type === "rival" || (h.type === "enemy" && h.ref.isColossus)) {
                h.ref.lotusMarkTimer = 4.0;
                addShockwave(h.ref.x, h.ref.y, 58, "#fde047");
                if ((h.ref.stunTimer || 0) > 0) triggerResonantBind(h.ref);
              }
            }
            if (p.fromKai && h.type === "rival") registerClashHit(false);
            if (p.statusType && (h.type === "rival" || h.type === "enemy")) applyStatus(h.ref, p.statusType, 4.2, S.kai.atk * 0.36, true);
            if (!p.pierce) { consumed = true; break; }
          }
        }
      } else {
        if (k.respawnTimer <= 0 && Math.hypot(k.x - p.x, k.y - p.y) <= p.r + k.r) {
          if (k.parryWindow > 0 && p.fromRival) {
            if (!k._parriedThisDash) {
              k._parriedThisDash = true;
              k.shield += 90;
              k.mp = Math.min(k.maxMp, k.mp + 18);
              addResonance(12);
              if (!calmMode) S.hitStop = Math.max(S.hitStop || 0, 0.045);
              addShockwave(k.x, k.y, 92, "#fde047");
              addPopup(k.x, k.y - 52, t("popClutchParry"), "#fde047");
              addComicCallout(k.x, k.y - 72, t("comicParry"), "#fde047", "#065f46", 1.15);
              AUDIO.sfx("parry_clang");
            }
            spawnParticles(p.x, p.y, "#fde047", 8);
            consumed = true;
          } else {
            applyDamageToKai(p.dmg, Boolean(p.fromRival), p.fromRivalRef || null);
            if (p.slowOnHit) {
              const pInWater = TERRAIN && TERRAIN.isWaterZone(k.terrainZone);
              k.slowTimer = Math.max(k.slowTimer || 0, pInWater ? p.slowOnHit * 1.3 : p.slowOnHit);
              if (pInWater) addPopup(k.x, k.y - 48, t("popFrostbite"), "#7dd3fc");
            }
            if (p.elemRow !== undefined) {
              S.elemBursts.push({ x: k.x, y: k.y, row: p.elemRow, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 96, life: 0.28, maxLife: 0.28 });
            } else if (p.fromRival) {
              S.voidBursts.push({ x: k.x, y: k.y, row: 0, colOverride: 3, rot: Math.random() * Math.PI * 2, size: 88, life: 0.22, maxLife: 0.22 });
            }
            if (p.statusType) applyStatus(k, p.statusType, 4.0, ((p.fromRivalRef && p.fromRivalRef.atk) || S.rival.atk) * 0.28, false);
            const lsM = (S.rival.statuses && S.rival.statuses.poison) ? 0.65 : 1.0;
            if (p.fromRival && S.rival.lifesteal > 0) S.rival.hp = Math.min(S.rival.maxHp, S.rival.hp + Math.round(p.dmg * S.rival.lifesteal * lsM));
            consumed = true;
          }
        }
        if (!consumed && S.allyPartners) {
          for (let apIdx = 0; apIdx < S.allyPartners.length; apIdx++) {
            const ap = S.allyPartners[apIdx];
            if (ap && ap.respawnTimer <= 0 && Math.hypot(ap.x - p.x, ap.y - p.y) <= p.r + ap.r) {
              applyDamageToAllyPartner(ap, p.dmg);
              if (p.statusType) applyStatus(ap, p.statusType, 3.6, ((p.fromRivalRef && p.fromRivalRef.atk) || S.rival.atk) * 0.24, false);
              consumed = true; break;
            }
          }
        }
        if (!consumed) {
          for (let j = S.allies.length - 1; j >= 0; j--) {
            const a = S.allies[j];
            if (Math.hypot(a.x - p.x, a.y - p.y) <= p.r + a.r) {
              a.hp -= p.dmg;
              if (a.hp <= 0) {
                S.allies.splice(j, 1);
                if (p.fromRival) { S.rival.shards += 15; gainRivalXp(38); }
              }
              consumed = true; break;
            }
          }
        }
      }
      if (consumed || p.life <= 0) S.projectiles.splice(i, 1);
    }
    // Update Neutral Jungle Camps (respawn, leash, combat)
    S.neutrals.forEach(n => {
      n.animT += dt;
      n.atkCd = Math.max(0, n.atkCd - dt);
      n.slowTimer = Math.max(0, n.slowTimer - dt);
      n.flashTimer = Math.max(0, n.flashTimer - dt);
      if (n.respawnTimer > 0) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.hp = n.maxHp; n.x = n.homeX; n.y = n.homeY; n.aggro = null; n.statuses = {};
        }
        return;
      }
      updateUnitStatuses(n, dt, "neutral");
      if (n.hp <= 0) return;
      const dHome = Math.hypot(n.x - n.homeX, n.y - n.homeY);
      if (n.aggro && n.aggro.hp > 0 && n.aggro.respawnTimer <= 0 && dHome < 280) {
        const dtgt = Math.hypot(n.aggro.x - n.x, n.aggro.y - n.y);
        if (n.buff === "jackpot") {
          const a = Math.atan2(n.y - n.aggro.y, n.x - n.aggro.x) + Math.sin(S.time * 3) * 0.6;
          n.x += Math.cos(a) * n.spd * dt; n.y += Math.sin(a) * n.spd * dt;
        } else if (dtgt > 58) {
          n.x += ((n.aggro.x - n.x) / dtgt) * n.spd * dt;
          n.y += ((n.aggro.y - n.y) / dtgt) * n.spd * dt;
        } else if (n.atkCd <= 0) {
          n.atkCd = 1.25;
          if (n.aggro === k) applyDamageToKai(n.atk);
        }
      } else {
        n.aggro = null;
        if (dHome > 12) {
          n.x += ((n.homeX - n.x) / dHome) * n.spd * dt;
          n.y += ((n.homeY - n.y) / dHome) * n.spd * dt;
          n.hp = Math.min(n.maxHp, n.hp + 35 * dt);
        }
      }
    });

    // Discoverable Secret Shrines proximity check
    S.secrets.forEach(sc => {
      sc.animT += dt;
      sc.flashTimer = Math.max(0, sc.flashTimer - dt);
      if (!sc.claimed && !sc.discovered && k.respawnTimer <= 0 && Math.hypot(k.x - sc.x, k.y - sc.y) < 340) {
        sc.discovered = true;
        addShockwave(sc.x, sc.y, 130, "#fde047");
        addPopup(sc.x, sc.y - 48, t("secretDiscovered"), "#fde047");
        showAnnouncer(`${t("secretDiscovered")} ${sc.name[lang] || sc.name.en}`);
        AUDIO.sfx("buy");
      }
    });

    // Collectible Physical Treasure Pickups (magnetize to Kai)
    for (let i = S.pickups.length - 1; i >= 0; i--) {
      const pk = S.pickups[i];
      pk.life -= dt;
      if (k.respawnTimer <= 0) {
        const dp = Math.hypot(k.x - pk.x, k.y - pk.y);
        if (dp < 150) {
          pk.x += ((k.x - pk.x) / (dp || 1)) * 310 * dt;
          pk.y += ((k.y - pk.y) / (dp || 1)) * 310 * dt;
        }
        if (dp < 34) {
          k.shards += pk.shards;
          if (pk.xp) gainKaiXp(pk.xp);
          if (pk.buff === "speed") { k.speedBuffT = 18; addPopup(k.x, k.y - 54, t("neutralBuffSpeed"), "#fde047"); }
          else if (pk.buff === "vitality") { k.vitBuffT = 22; k.shield += 240; addPopup(k.x, k.y - 54, t("neutralBuffVit"), "#34d399"); }
          else if (pk.buff === "mana") { k.manaBuffT = 22; k.mp = Math.min(k.maxMp, k.mp + 85); addPopup(k.x, k.y - 54, t("neutralBuffMana"), "#38bdf8"); }
          else if (pk.buff === "jackpot") { addPopup(k.x, k.y - 54, t("neutralBuffJackpot"), "#fde047"); }
          addPopup(k.x, k.y - 26, `+${pk.shards}✨`, "#fde047");
          AUDIO.sfx("buy");
          updateShopUI();
          S.pickups.splice(i, 1);
          continue;
        }
      }
      if (pk.life <= 0) S.pickups.splice(i, 1);
    }

    // Tick Poison, Burn, Bleed DoT + Lotus Mark timers
    if (k.respawnTimer <= 0) updateUnitStatuses(k, dt, "kai");
    (S.allyPartners || []).forEach(ap => { if (ap && ap.respawnTimer <= 0) updateUnitStatuses(ap, dt, "partner"); });
    (S.enemyHeroes || [S.rival, S.rival2, S.rival3]).forEach(rv => {
      if (rv && rv.respawnTimer <= 0) {
        updateUnitStatuses(rv, dt, "rival");
        if (rv.lotusMarkTimer > 0) rv.lotusMarkTimer = Math.max(0, rv.lotusMarkTimer - dt);
      }
    });
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      updateUnitStatuses(S.enemies[i], dt, "enemy");
      if (S.enemies[i] && S.enemies[i].lotusMarkTimer > 0) S.enemies[i].lotusMarkTimer = Math.max(0, S.enemies[i].lotusMarkTimer - dt);
    }

    for (let i = S.afterimages.length - 1; i >= 0; i--) {
      S.afterimages[i].life -= dt;
      if (S.afterimages[i].life <= 0) S.afterimages.splice(i, 1);
    }
    for (let i = S.voidBursts.length - 1; i >= 0; i--) {
      S.voidBursts[i].life -= dt;
      if (S.voidBursts[i].life <= 0) S.voidBursts.splice(i, 1);
    }
    for (let i = S.elemBursts.length - 1; i >= 0; i--) {
      S.elemBursts[i].life -= dt;
      if (S.elemBursts[i].life <= 0) S.elemBursts.splice(i, 1);
    }
    for (let i = S.vfxBursts.length - 1; i >= 0; i--) {
      S.vfxBursts[i].life -= dt;
      if (S.vfxBursts[i].life <= 0) S.vfxBursts.splice(i, 1);
    }
    for (let i = S.statusBursts.length - 1; i >= 0; i--) {
      S.statusBursts[i].life -= dt;
      if (S.statusBursts[i].life <= 0) S.statusBursts.splice(i, 1);
    }
    for (let i = S.slashes.length - 1; i >= 0; i--) {
      S.slashes[i].life -= dt;
      if (S.slashes[i].life <= 0) S.slashes.splice(i, 1);
    }
    for (let i = S.shockwaves.length - 1; i >= 0; i--) {
      const sw = S.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) S.shockwaves.splice(i, 1);
    }
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) S.particles.splice(i, 1);
    }
    for (let i = S.butterflies.length - 1; i >= 0; i--) {
      const b = S.butterflies[i];
      b.phase += dt * 9; b.x += (b.vx + Math.sin(b.phase) * 24) * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) S.butterflies.splice(i, 1);
    }
    for (let i = S.popups.length - 1; i >= 0; i--) {
      const pop = S.popups[i];
      pop.y -= 32 * dt; pop.life -= dt;
      if (pop.life <= 0) S.popups.splice(i, 1);
    }

    const leadX = (k.vx || 0) * 0.14;
    const leadY = (k.vy || 0) * 0.10;
    const curZ = baseZoom * (calmMode ? 1.0 : (S.camera.zoom || 1.0));
    const effW = Math.min(WORLD.W, canvas.clientWidth / Math.max(0.5, curZ));
    const effH = Math.min(WORLD.H, canvas.clientHeight / Math.max(0.5, curZ));
    const targetCamX = Math.max(0, Math.min(WORLD.W - effW, k.x + leadX - effW / 2));
    const targetCamY = Math.max(0, Math.min(WORLD.H - effH, k.y + leadY - effH / 2));
    const camSmooth = 1 - Math.exp(-10.5 * dt);
    S.camera.x += (targetCamX - S.camera.x) * camSmooth;
    S.camera.y += (targetCamY - S.camera.y) * camSmooth;
    S.camera.shake = Math.max(0, S.camera.shake - dt * 12);
    if (S.camera.zoomTimer > 0) {
      S.camera.zoomTimer = Math.max(0, S.camera.zoomTimer - dt);
      if (S.camera.zoomTimer <= 0) S.camera.zoomTarget = 1.0;
    }
    S.camera.zoom = (S.camera.zoom || 1) + ((S.camera.zoomTarget || 1) - (S.camera.zoom || 1)) * (1 - Math.exp(-8 * dt));
    if (S.multiKillTimer > 0) {
      S.multiKillTimer = Math.max(0, S.multiKillTimer - dt);
      if (S.multiKillTimer <= 0) S.multiKillCount = 0;
    }
    if (S.multiKillFlash > 0) S.multiKillFlash = Math.max(0, S.multiKillFlash - dt * 1.4);

    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      const duelNear = (S.enemyHeroes || [S.rival, S.rival2, S.rival3]).some(rv => rv && rv.respawnTimer <= 0 && Math.hypot(rv.x - k.x, rv.y - k.y) < 520);
      AUDIO.setBgmIntensity(k.overdriveTimer > 0 ? 2 : (duelNear ? 1 : 0));
      syncHud();
    }
  }

  function renderMvpScorecard(victory) {
    const el = document.getElementById("mvp-scorecard");
    if (!el || !S) return;
    const lhDenom = S.minionsCleared > 0 ? S.minionsCleared : S.purifiedTotal;
    const lhPct = lhDenom > 0 ? Math.min(100, Math.round((S.lastHits / lhDenom) * 100)) : 0;
    const objScore = (S.neutralsCleared || 0) * 12 + (S.secretsClaimed || 0) * 22;
    const score = (victory ? 45 : 15) + S.kaiKills * 14 - S.rivalKills * 8 + Math.round(lhPct * 0.35) + Math.min(35, Math.round((S.towerDamageDealt || 0) / 350)) + objScore;
    const grade = score >= 115 ? "S+" : (score >= 85 ? "S" : (score >= 55 ? "A" : "B"));
    const objText = lang === "zh"
      ? `${S.neutralsCleared || 0} 野怪 · ${S.secretsClaimed || 0} 秘壇`
      : `${S.neutralsCleared || 0} Camps · ${S.secretsClaimed || 0} Shrines`;
    const mins = Math.floor((S.time || 0) / 60);
    const secs = String(Math.floor((S.time || 0) % 60)).padStart(2, "0");
    const clearTimeStr = `${mins}:${secs}`;
    const bp = S.bossPurifications || {};
    const breakdownHtml = Object.entries(bp).filter(([, c]) => c > 0).map(([key, c]) => {
      const label = key === "void" ? "Void" : ((PARALLEL_KINGS[key] && PARALLEL_KINGS[key].short[lang]) || key);
      return `${label}×${c}`;
    }).join(" · ") || "—";
    el.innerHTML = `
      <div class="mvp-grade-banner">
        <span class="mvp-grade-label">${t("mvpGradeLabel")}</span>
        <span class="mvp-grade-pill">${grade}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpKda")}</span>
        <span class="mvp-stat-v">${S.kaiKills} / ${S.rivalKills} / ${S.purifiedTotal}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpLhPct")}</span>
        <span class="mvp-stat-v">${lhPct}% (${S.lastHits})</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpObj")}</span>
        <span class="mvp-stat-v">${objText}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpTowerDmg")}</span>
        <span class="mvp-stat-v">${(S.towerDamageDealt || 0).toLocaleString()}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpClearTime")}</span>
        <span class="mvp-stat-v">${clearTimeStr}</span>
      </div>
      <div class="mvp-stat-tile">
        <span class="mvp-stat-k">${t("mvpBreakdown")}</span>
        <span class="mvp-stat-v">${breakdownHtml}</span>
      </div>
      ${S.allyPartner ? `<div class="mvp-stat-tile"><span class="mvp-stat-k">${t("mvpPartnerAssists")}</span><span class="mvp-stat-v">${S.partnerAssists || 0}</span></div>` : ""}
    `;
  }

  function finishMatch(victory) {
    S.ended = true; S.running = false; S.lastVictory = victory; clearInputs();
    AUDIO.sfx(victory ? "victory" : "warn");
    const dlg = document.getElementById("end-dialog");
    if (dlg) {
      document.getElementById("end-title").textContent = victory ? t("victoryTitle") : t("defeatTitle");
      document.getElementById("end-sub").textContent = victory ? t("victorySub") : t("defeatSub");
      document.getElementById("end-stats").textContent =
        `${t("scoreLabel")}: ${S.kaiKills} - ${S.rivalKills} · Lv.${S.kai.level} · ${t("purified")}: ${S.purifiedTotal}`;
      renderMvpScorecard(victory);
      if (!dlg.open) dlg.showModal();
    }
  }

  function drawShadow(x, y, rx, ry) {
    ctx.save();
    ctx.fillStyle = "rgba(8, 18, 12, 0.36)";
    ctx.beginPath();
    ctx.ellipse(x, y + 14, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpriteCell(img, col, row, dx, dy, dw, dh, flipX = false, alpha = 1, insetPx = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, dy);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, col * cw + insetPx, row * ch + insetPx, cw - insetPx * 2, ch - insetPx * 2, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return true;
  }

  // Silky sub-frame cross-faded sprite cell renderer (eliminates choppy 4-frame stepping!)
  function drawSmoothSpriteCell(img, phase, row, dx, dy, dw, dh, flipX = false, alpha = 1, loopCount = 4, startCol = 0) {
    if (!img || !img.complete || img.naturalWidth === 0) return false;
    const cw = img.naturalWidth / 4, ch = img.naturalHeight / 4;
    const norm = ((phase % loopCount) + loopCount) % loopCount;
    const idx = Math.floor(norm);
    const frac = norm - idx;
    const colA = startCol + idx;
    const colB = startCol + ((idx + 1) % loopCount);
    ctx.save();
    ctx.translate(dx, dy);
    if (flipX) ctx.scale(-1, 1);
    if (frac > 0.62 && colA !== colB) {
      const t = (frac - 0.62) / 0.38;
      const blend = t * t * (3 - 2 * t);
      ctx.globalAlpha = alpha * (1 - blend * 0.65);
      ctx.drawImage(img, colA * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
      ctx.globalAlpha = alpha * blend;
      ctx.drawImage(img, colB * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, colA * cw, row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
    }
    ctx.restore();
    return true;
  }

  function drawHpBar(x, y, w, h, ratio, color) {
    ctx.fillStyle = "rgba(10, 18, 14, 0.84)";
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2 + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, ratio)), h - 2);
  }

  function drawStunStars(x, y) {
    ctx.save();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 48, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ang = S.time * 5.2 + i * (Math.PI * 2 / 3);
      const sx = x + Math.cos(ang) * 26;
      const sy = y - 48 + Math.sin(ang) * 9;
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    if (!ctx || !S) return;
    const vw = canvas.clientWidth, vh = canvas.clientHeight;

    const sx = S.camera.shake > 0 ? (Math.random() - 0.5) * S.camera.shake : 0;
    const sy = S.camera.shake > 0 ? (Math.random() - 0.5) * S.camera.shake : 0;
    const curZ = baseZoom * (calmMode ? 1.0 : (S.camera.zoom || 1.0));
    const effW = vw / Math.max(0.5, curZ);
    const effH = vh / Math.max(0.5, curZ);
    const camX = clamp(S.camera.x + sx, 0, Math.max(0, WORLD.W - effW));
    const camY = clamp(S.camera.y + sy, 0, Math.max(0, WORLD.H - effH));
    ctx.save();
    if (Math.abs(curZ - 1) > 0.002) {
      ctx.scale(curZ, curZ);
    }
    ctx.translate(-camX, -camY);

    // Z=0: Viewport-Culled & Source-Cropped 2x2 High-Res Tiled Valley OR Seamless 1-Lane Royal Causeway
    const viewL = Math.max(0, Math.floor(camX - 2));
    const viewT = Math.max(0, Math.floor(camY - 2));
    const viewR = Math.min(WORLD.W, Math.ceil(camX + effW + 4));
    const viewB = Math.min(WORLD.H, Math.ceil(camY + effH + 4));
    if (effW > WORLD.W || effH > WORLD.H) {
      ctx.fillStyle = "#224a34";
      ctx.fillRect(camX - 2, camY - 2, effW + 6, effH + 6);
    }
    if (WORLD.tiles && WORLD.tiles.length) {
      for (let ti = 0; ti < WORLD.tiles.length; ti++) {
        const tile = WORLD.tiles[ti];
        const ix = Math.max(tile.x, viewL);
        const iy = Math.max(tile.y, viewT);
        const ir = Math.min(tile.x + tile.w, viewR);
        const ib = Math.min(tile.y + tile.h, viewB);
        const iw = ir - ix;
        const ih = ib - iy;
        if (iw <= 0 || ih <= 0) continue;
        const tImg = IMGS[tile.key];
        if (tImg && tImg.complete && tImg.naturalWidth > 0) {
          const sxScale = tImg.naturalWidth / tile.w;
          const syScale = tImg.naturalHeight / tile.h;
          ctx.drawImage(
            tImg,
            (ix - tile.x) * sxScale, (iy - tile.y) * syScale, iw * sxScale, ih * syScale,
            ix, iy, iw, ih
          );
        } else {
          ctx.fillStyle = "#224a34";
          ctx.fillRect(ix, iy, iw, ih);
        }
      }
    } else if (IMGS.backdrop && IMGS.backdrop.complete && IMGS.backdrop.naturalWidth > 0) {
      const visX = viewL;
      const visY = viewT;
      const visW = Math.max(1, viewR - viewL);
      const visH = Math.max(1, viewB - viewT);
      const scaleX = IMGS.backdrop.naturalWidth / WORLD.W;
      const scaleY = IMGS.backdrop.naturalHeight / WORLD.H;
      ctx.drawImage(
        IMGS.backdrop,
        visX * scaleX, visY * scaleY, visW * scaleX, visH * scaleY,
        visX, visY, visW, visH
      );
    } else {
      ctx.fillStyle = "#224a34";
      ctx.fillRect(Math.max(0, camX), Math.max(0, camY), effW + 8, effH + 8);
    }

    // Z=1: Living Territorial Sunlit Bloom + Dynamic Water Shimmer
    ctx.save();
    const terrGrad = ctx.createLinearGradient(0, 0, S.sunlitFrontX + 220, 0);
    terrGrad.addColorStop(0, "rgba(254, 249, 195, 0.08)");
    terrGrad.addColorStop(0.85, "rgba(52, 211, 153, 0.09)");
    terrGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = terrGrad;
    ctx.fillRect(0, 0, S.sunlitFrontX + 220, WORLD.H);
    ctx.restore();
    if (!calmMode) {
      ctx.save();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.36)";
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 8; i++) {
        const wy = ((S.time * 32 + i * 210) % WORLD.H);
        const wx = 1860 + Math.sin(S.time * 1.4 + i) * 44;
        ctx.beginPath(); ctx.moveTo(wx - 28, wy); ctx.lineTo(wx + 28, wy); ctx.stroke();
      }
      ctx.restore();
    }
    if (S.kai.overdriveTimer > 0) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, 0, WORLD.W, 0);
      grad.addColorStop(0, "rgba(253, 224, 71, 0.22)");
      grad.addColorStop(0.55, "rgba(52, 211, 153, 0.16)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0.08)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD.W, WORLD.H);
      ctx.restore();
    }

    if (TERRAIN) {
      TERRAIN.renderTerrainGround(ctx, S, calmMode, lang, t, IMGS);
    }

    // Z=2: Telegraphs, Shockwaves, Aim Indicator, Revitalize Spring
    S.telegraphs.forEach(tg => {
      if (COMBAT) { COMBAT.renderElementalTelegraph(ctx, tg, S.time); return; }
      const p = 1 - tg.t / tg.maxT;
      ctx.save();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(220, 38, 38, 0.16)"; ctx.fill();
      ctx.strokeStyle = tg.color; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * p, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(236, 72, 153, 0.3)"; ctx.fill();
      ctx.restore();
    });
    S.shockwaves.forEach(sw => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    if (aim.active && !aim.canceled) {
      ctx.save();
      const ang = Math.atan2(aim.dy, aim.dx);
      if (aim.skill === "ult") {
        ctx.beginPath(); ctx.arc(S.kai.x, S.kai.y, 170, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(253, 224, 71, 0.12)"; ctx.fill();
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.stroke();
      } else if (aim.skill === "s2") {
        const lx = S.kai.x + aim.dx * 166, ly = S.kai.y + aim.dy * 166;
        ctx.strokeStyle = "#fb7185"; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(S.kai.x, S.kai.y); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.beginPath(); ctx.arc(lx, ly, 115, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(251, 113, 133, 0.14)"; ctx.fill();
        ctx.stroke();
      } else {
        const w = 19 + ((S.kai.skillRanks.s1 || 1) - 1) * 3.5;
        ctx.translate(S.kai.x, S.kai.y);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(251, 146, 60, 0.16)";
        ctx.fillRect(0, -w, 540, w * 2);
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
        ctx.strokeRect(0, -w, 540, w * 2);
      }
      ctx.restore();
    }
    if (S.kai.revitalizeTimer > 0) {
      ctx.save();
      ctx.beginPath(); ctx.arc(S.kai.revX, S.kai.revY, 130, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(52, 211, 153, 0.22)"; ctx.fill();
      ctx.strokeStyle = "#6ee7b7"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }

    // Z=2.4: Active Royal Causeway Stealth Bushes (6 WORLD.BUSHES with Vision Break + Ward Lantern Reveal VFX!)
    (WORLD.BUSHES || []).forEach((b, bi) => {
      if (S.kai.wardTimer > 0) {
        const pulse = 0.65 + 0.35 * Math.sin(S.time * 5 + bi);
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 * pulse})`;
        ctx.fillStyle = `rgba(254, 240, 138, ${0.14 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6 + 4 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const kaiInside = S.kai.respawnTimer <= 0 && Math.hypot(S.kai.x - b.x, S.kai.y - b.y) <= b.r;
      const sway = Math.sin(S.time * 2.2 + bi * 1.3) * 2.5;
      ctx.save();
      ctx.globalAlpha = kaiInside ? 0.56 : 0.88;
      ctx.fillStyle = "rgba(6, 32, 20, 0.42)";
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 18, b.r * 0.92, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      const tufts = [[-26, 4, 34], [26, 6, 32], [0, -14, 38], [-14, -8, 28], [16, -6, 28], [0, 8, 34]];
      tufts.forEach(([ox, oy, tr], ti) => {
        ctx.fillStyle = ti % 2 === 0 ? "#166534" : "#15803d";
        ctx.beginPath(); ctx.arc(b.x + ox + sway * 0.5, b.y + oy, tr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(110, 231, 183, 0.28)";
        ctx.beginPath(); ctx.arc(b.x + ox - 5 + sway * 0.5, b.y + oy - 6, tr * 0.55, 0, Math.PI * 2); ctx.fill();
      });
      if (kaiInside) {
        ctx.strokeStyle = "rgba(110, 231, 183, 0.85)"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });

    // Z=2.5: Base Botanical Atelier Interaction Floor Ring
    const atBaseNow = isKaiAtBaseShop();
    ctx.save();
    const sz = WORLD.SHOP_ZONE;
    const pulse = 1 + Math.sin(S.time * 3.2) * 0.03;
    ctx.beginPath(); ctx.arc(sz.x, sz.y + 42, (sz.r - 22) * pulse, 0, Math.PI * 2);
    ctx.fillStyle = atBaseNow ? "rgba(253, 224, 71, 0.14)" : "rgba(52, 211, 153, 0.08)";
    ctx.fill();
    ctx.strokeStyle = atBaseNow ? "rgba(251, 191, 36, 0.85)" : "rgba(110, 231, 183, 0.45)";
    ctx.lineWidth = atBaseNow ? 3.5 : 2;
    ctx.setLineDash([10, 8]); ctx.stroke();
    ctx.restore();

    // Z=3 & Z=4: Contact Shadows + Y-Sorted Architectural Props & Entities
    const drawList = [];
    drawList.push({ y: sz.y + 52, fn: () => {
      drawShadow(sz.x, sz.y + 52, 96, 36);
      if (IMGS.shopPavilion && IMGS.shopPavilion.complete && IMGS.shopPavilion.naturalWidth > 0) {
        ctx.drawImage(IMGS.shopPavilion, sz.x - 105, sz.y - 142, 210, 245);
      }
      ctx.save();
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      const tag = t("shopWorldTag");
      const tw = ctx.measureText(tag).width + 20;
      const tagY = Math.max(S.camera.y + 26, sz.y - 144);
      ctx.fillStyle = atBaseNow ? "rgba(217, 119, 6, 0.92)" : "rgba(15, 23, 42, 0.76)";
      ctx.beginPath(); ctx.roundRect(sz.x - tw / 2, tagY - 16, tw, 24, 12); ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.fillText(tag, sz.x, tagY);
      ctx.restore();
    }});
    drawList.push({ y: S.heart.y, fn: () => {
      drawShadow(S.heart.x, S.heart.y + 22, 66, 26);
      drawSpriteCell(IMGS.structures, 0, 1, S.heart.x, S.heart.y - 18, 162, 162);
      drawHpBar(S.heart.x, S.heart.y - 102, 114, 10, S.heart.hp / S.heart.maxHp, "#10b981");
    }});
    drawList.push({ y: S.rift.y, fn: () => {
      drawShadow(S.rift.x, S.rift.y + 22, 68, 26);
      drawSpriteCell(IMGS.structures, 0, 2, S.rift.x, S.rift.y - 14, 168, 168);
      const riftLocked = S.towers.some(t => t.team === "enemy" && t.hp > 0);
      if (riftLocked) {
        ctx.save();
        ctx.beginPath(); ctx.arc(S.rift.x, S.rift.y - 14, 86, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke();
        ctx.restore();
      }
      drawHpBar(S.rift.x, S.rift.y - 118, 118, 10, S.rift.hp / S.rift.maxHp, riftLocked ? "#38bdf8" : "#a855f7");
    }});
    S.towers.forEach(tw => {
      if (tw.hp <= 0) return;
      drawList.push({ y: tw.y + 8, fn: () => {
        const shielded = tw.team === "enemy" && !hasAllyMinionNear(tw.x, tw.y, 315);
        ctx.save();
        ctx.beginPath(); ctx.arc(tw.x, tw.y, tw.range, 0, Math.PI * 2);
        ctx.strokeStyle = tw.team === "ally" ? "rgba(52, 211, 153, 0.14)" : (tw.lockTarget === S.kai ? "rgba(244, 63, 94, 0.55)" : "rgba(236, 72, 153, 0.18)");
        ctx.lineWidth = tw.lockTarget === S.kai ? 3 : 2; ctx.stroke();
        if (tw.lockTarget && (tw.lockTarget === S.kai || tw.lockTarget === S.allyPartner || (S.enemyHeroes || []).includes(tw.lockTarget))) {
          ctx.beginPath(); ctx.moveTo(tw.x, tw.y - 72); ctx.lineTo(tw.lockTarget.x, tw.lockTarget.y);
          ctx.strokeStyle = tw.team === "ally" ? "rgba(253, 224, 71, 0.72)" : "rgba(244, 63, 94, 0.8)";
          ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke();
        }
        ctx.restore();
        drawShadow(tw.x, tw.y + 18, 48, 20);
        const tImg = tw.team === "ally" ? IMGS.allyTower : IMGS.enemyTower;
        if (tImg && tImg.complete && tImg.naturalWidth > 0) {
          ctx.drawImage(tImg, tw.x - 58, tw.y - 152, 116, 182);
        } else {
          drawSpriteCell(IMGS.structures, tw.team === "ally" ? 0 : 2, 0, tw.x, tw.y - 24, 110, 110);
        }
        if (shielded) {
          ctx.save();
          ctx.beginPath(); ctx.arc(tw.x, tw.y - 54, 58, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.65)"; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.restore();
        }
        drawHpBar(tw.x, tw.y - 160, 88, 9, tw.hp / tw.maxHp, tw.team === "ally" ? "#34d399" : "#f43f5e");
      }});
    });
    S.allies.forEach(a => {
      drawList.push({ y: a.y, fn: () => {
        drawShadow(a.x, a.y + 4, 16, 8);
        ctx.save();
        ctx.strokeStyle = a.golden ? "rgba(253, 224, 71, 0.85)" : "rgba(52, 211, 153, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(a.x, a.y + 6, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        drawSpriteCell(IMGS.swarm, 3, 3, a.x, a.y, a.golden ? 52 : 44, a.golden ? 52 : 44);
        drawHpBar(a.x, a.y - 28, 34, 5, a.hp / a.maxHp, a.golden ? "#fde047" : "#34d399");
      }});
    });
    S.enemies.forEach(e => {
      drawList.push({ y: e.y, fn: () => {
        const frame = Math.floor(e.animT * 6) % 4;
        if (e.isColossus) {
          drawShadow(e.x, e.y + 16, 42, 18);
          ctx.save();
          ctx.beginPath(); ctx.arc(e.x, e.y + 6, e.r + 10, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(168, 85, 247, 0.65)"; ctx.lineWidth = 3.5; ctx.stroke();
          ctx.restore();
          drawSpriteCell(IMGS.bugKing, frame, 2, e.x, e.y - 8, 102, 102, false, e.flashTimer > 0 ? 0.65 : 1);
          drawHpBar(e.x, e.y - 64, 82, 8, e.hp / e.maxHp, "#a855f7");
        } else {
          drawShadow(e.x, e.y + 6, 17, 8);
          ctx.save();
          ctx.strokeStyle = "rgba(244, 63, 94, 0.55)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y + 8, 18, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          drawSpriteCell(IMGS.swarm, frame, e.row, e.x, e.y, 52, 52, false, e.flashTimer > 0 ? 0.6 : 1);
          renderUnitStatuses(e, e.x, e.y, 54);
          drawHpBar(e.x, e.y - 32, 38, 5, e.hp / e.maxHp, "#f87171");
          // Golden Last-Hit Execution Threshold tick
          const lhRatio = Math.min(0.48, S.kai.atk / Math.max(1, e.maxHp));
          ctx.fillStyle = e.hp <= S.kai.atk ? "#fde047" : "rgba(253, 224, 71, 0.85)";
          ctx.fillRect(e.x - 19 + 38 * lhRatio - 1, e.y - 33, 2, 7);
        }
      }});
    });
    if (S.rival.respawnTimer <= 0) {
      drawList.push({ y: S.rival.y, fn: () => {
        if (S.rival.stunTimer > 0) drawStunStars(S.rival.x, S.rival.y);
        const rv = S.rival;
        const stepDist = Math.hypot(rv.x - (rv.prevX || rv.x), rv.y - (rv.prevY || rv.y));
        rv.prevX = rv.x; rv.prevY = rv.y;
        rv.smoothMove = (rv.smoothMove || 0) * 0.82 + (stepDist > 0.25 ? 1 : 0) * 0.18;
        const rvMoving = rv.smoothMove > 0.25;
        /* CUSTOM_04_Chibi_Bug_King_6Limb_4x4.webp: Row 0=Idle/Walk, Row 1=Claw Slash, Row 2=Cast/Ult/Recall */
        let rvRow = 0;
        let rvPhase = rv.animT * (rvMoving ? 8.5 : 5.2);
        let rvStaticCol = null;
        if (rv.recallTimer > 0) { rvRow = 2; rvStaticCol = 3; }
        else if (rv.ultAnimT > 0) { rvRow = 2; rvStaticCol = rv.ultAnimT > 0.28 ? 1 : 2; }
        else if (rv.castAnimT > 0) { rvRow = 2; rvStaticCol = 0; }
        else if (rv.attackAnimT > 0) { rvRow = 1; rvStaticCol = Math.min(3, Math.floor((1 - rv.attackAnimT / 0.26) * 4)); }
        drawShadow(rv.x, rv.y + 14, 34, 14);
        ctx.save();
        ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 34, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(236, 72, 153, 0.8)"; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
        if (rv.recallTimer > 0) {
          const rPct = 1 - rv.recallTimer / 3.2;
          ctx.save();
          ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 52, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(192, 132, 252, 0.35)"; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.arc(rv.x, rv.y + 10, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rPct);
          ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 5; ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        const rHover = Math.sin(rv.animT * 4.2) * 3.8 - (rv.ultAnimT > 0 ? Math.sin((rv.ultAnimT / 0.55) * Math.PI) * 34 : 0) - (rv.recallTimer > 0 ? 10 : 0);
        const rLunge = rv.attackAnimT > 0 ? Math.sin((rv.attackAnimT / 0.26) * Math.PI) * 18 * rv.facing : 0;
        const targetRTilt = rv.attackAnimT > 0 ? rv.facing * 0.20 : (rv.castAnimT > 0 ? -rv.facing * 0.13 : (rvMoving ? rv.facing * 0.06 : Math.sin(rv.animT * 2.8) * 0.03));
        rv.smoothTilt = (rv.smoothTilt || 0) * 0.8 + targetRTilt * 0.2;
        const rSx = 1 + (rv.castAnimT > 0 ? 0.09 : Math.sin(rv.animT * 4.2) * 0.024);
        const rSy = 1 - (rv.castAnimT > 0 ? 0.05 : Math.sin(rv.animT * 4.2) * 0.024);
        ctx.translate(rv.x + rLunge, rv.y - 8 + rHover);
        ctx.rotate(rv.smoothTilt);
        ctx.scale(rSx, rSy);
        const rvAlpha = rv.flashTimer > 0 ? 0.65 : 1;
        if (rvStaticCol !== null) drawSpriteCell(IMGS.bugKing, rvStaticCol, rvRow, 0, 0, 98, 98, rv.facing > 0, rvAlpha);
        else drawSmoothSpriteCell(IMGS.bugKing, rvPhase, rvRow, 0, 0, 98, 98, rv.facing > 0, rvAlpha, 4, 0);
        ctx.restore();
        renderUnitStatuses(rv, rv.x, rv.y - 6, 84);
        if (COMBAT && rv.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv.x, rv.y, S.time, rv.lotusMarkTimer);
        drawHpBar(rv.x, rv.y - 65, 82, 7, rv.hp / rv.maxHp, "#ec4899");
        drawHpBar(rv.x, rv.y - 57, 82, 4, rv.mp / Math.max(1, rv.maxMp), "#38bdf8");
        drawHpBar(rv.x, rv.y - 52, 82, 2.5, rv.xp / Math.max(1, rv.nextXp), "#c084fc");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fbcfe8";
        const rRelicTag = rv.relics.length ? ` · ◆${rv.relics.length}` : "";
        const labelY = Math.max(S.camera.y + 114, rv.y - 71);
        ctx.fillText(rv.recallTimer > 0 ? t("rivalRecalling") : `Lv.${rv.level} AI${rRelicTag}`, rv.x, labelY);
      }});
    }

    (S.parallelRivals || [S.rival2, S.rival3]).forEach(rv2 => {
      if (!rv2 || rv2.respawnTimer > 0) return;
      drawList.push({ y: rv2.y, fn: () => {
        if (rv2.stunTimer > 0) drawStunStars(rv2.x, rv2.y);
        const rv2Img = IMGS[rv2.imgKey];
        const rv2Moving = Math.hypot(rv2.vx || 0, rv2.vy || 0) > 12;
        let rv2Row = 0, rv2Phase = (rv2.animT * 6.5) % 4, rv2StaticCol = null;
        if (rv2.ultAnimT > 0) { rv2Row = 3; rv2StaticCol = 0; }
        else if (rv2.castAnimT > 0) { rv2Row = 2; rv2Phase = Math.min(3.99, (1 - rv2.castAnimT / 0.36) * 4); }
        else if (rv2.attackAnimT > 0) { rv2Row = 1; rv2Phase = Math.min(3.99, (1 - rv2.attackAnimT / 0.26) * 4); }
        else if (rv2.hitAnimT > 0) { rv2Row = 3; rv2StaticCol = 2; }
        else if (!rv2Moving) { rv2Row = 0; rv2StaticCol = 0; }
        drawShadow(rv2.x, rv2.y + 18, 34, 15);
        ctx.save();
        ctx.strokeStyle = rv2.aura;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(rv2.x, rv2.y + 10, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        const hover = Math.sin(rv2.animT * 4.5 + 1.2) * 3.5 - (rv2.ultAnimT > 0 ? Math.sin((rv2.ultAnimT / 0.58) * Math.PI) * 30 : 0);
        const lunge = rv2.attackAnimT > 0 ? Math.sin((rv2.attackAnimT / 0.26) * Math.PI) * 16 * rv2.facing : 0;
        const tTilt = rv2.attackAnimT > 0 ? rv2.facing * 0.18 : (rv2Moving ? rv2.facing * 0.06 : 0);
        rv2.smoothTilt = (rv2.smoothTilt || 0) * 0.8 + tTilt * 0.2;
        ctx.translate(rv2.x + lunge, rv2.y - 8 + hover);
        ctx.rotate(rv2.smoothTilt);
        const a2 = rv2.flashTimer > 0 ? 0.65 : 1;
        const flipRv2 = rv2.nativeFacing === -1 ? (rv2.facing > 0) : (rv2.facing < 0);
        if (rv2Img && rv2Img.complete) {
          if (rv2StaticCol !== null) drawSpriteCell(rv2Img, rv2StaticCol, rv2Row, 0, 0, 96, 96, flipRv2, a2);
          else drawSmoothSpriteCell(rv2Img, rv2Phase, rv2Row, 0, 0, 96, 96, flipRv2, a2, 4, 0);
        }
        ctx.restore();
        renderUnitStatuses(rv2, rv2.x, rv2.y - 6, 82);
        if (COMBAT && rv2.lotusMarkTimer > 0) COMBAT.renderLotusMark(ctx, rv2.x, rv2.y, S.time, rv2.lotusMarkTimer);
        drawHpBar(rv2.x, rv2.y - 64, 80, 7, rv2.hp / Math.max(1, rv2.maxHp), rv2.color);
        drawHpBar(rv2.x, rv2.y - 56, 80, 3.5, rv2.mp / Math.max(1, rv2.maxMp), "#38bdf8");
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = rv2.color;
        const pk = PARALLEL_KINGS[rv2.variantKey];
        const labelY2 = Math.max(S.camera.y + 114, rv2.y - 70);
        ctx.fillText(`Lv.${rv2.level} ${pk.short[lang]}`, rv2.x, labelY2);
      }});
    });
    if (SQUAD && S.allyPartners && S.allyPartners.length) {
      S.allyPartners.forEach(ap => {
        if (ap && ap.respawnTimer <= 0) {
          drawList.push({ y: ap.y, fn: () => {
            SQUAD.renderAllyPartner(ctx, ap, S, IMGS, drawSpriteCell, drawSmoothSpriteCell, drawShadow, drawHpBar, renderUnitStatuses, lang, t);
          }});
        }
      });
    }
    if (S.kai.respawnTimer <= 0) {
      drawList.push({ y: S.kai.y, fn: () => {
        const k = S.kai;
        const speedMag = Math.hypot(k.vx, k.vy);
        const moveRatio = Math.min(1, speedMag / Math.max(1, k.speed));
        const moving = speedMag > 14;
        let row = moving ? 1 : 0;
        let phase = k.animT * (moving ? (7.5 + moveRatio * 2.5) : 5.2);
        let staticCol = null;
        if (k.recallTimer > 0) { row = 3; staticCol = 3; }
        else if (k.ultTimer > 0) { row = 3; staticCol = 2; }
        else if (k.castAnimT > 0) { row = 3; staticCol = k.castAnimT > 0.16 ? 0 : 1; }
        else if (k.attackAnimT > 0) { row = 2; staticCol = Math.min(3, Math.floor((1 - k.attackAnimT / 0.28) * 4)); }
        drawShadow(k.x, k.y + 12, 26, 11);
        if (k.riverTideTimer > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(k.x, k.y + 14, 34, 15, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (k.breezeTimer > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(52, 211, 153, 0.78)";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.ellipse(k.x, k.y + 12, 38, 17, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (k.overdriveTimer > 0) {
          ctx.save();
          const g = ctx.createRadialGradient(k.x, k.y, 8, k.x, k.y, 64);
          g.addColorStop(0, "rgba(253, 224, 71, 0.55)");
          g.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(k.x, k.y, 64, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          if (COMBAT) COMBAT.renderOverdriveHalo(ctx, k, S.time);
        }
        ctx.save();
        const kBob = moving ? Math.sin(k.animT * 14) * -2.6 * moveRatio : Math.sin(k.animT * 3.4) * 1.8;
        const kLev = (k.ultTimer > 0 || k.recallTimer > 0) ? -9 + Math.sin(k.animT * 5) * 2.5 : 0;
        const kLungeX = k.attackAnimT > 0 ? Math.cos(k.swingAng) * Math.sin((k.attackAnimT / 0.24) * Math.PI) * 14 : 0;
        const kLungeY = k.attackAnimT > 0 ? Math.sin(k.swingAng) * Math.sin((k.attackAnimT / 0.24) * Math.PI) * 14 : 0;
        const targetKRot = moving ? (k.facing * 0.08 * moveRatio) : 0;
        k.smoothRot = (k.smoothRot || 0) * 0.78 + targetKRot * 0.22;
        let kRot = k.smoothRot;
        if (k.spinAnimT > 0) kRot = (1 - k.spinAnimT / 0.30) * Math.PI * 2 * k.facing;
        else if (k.attackAnimT > 0) kRot = k.facing * (0.28 - (k.attackAnimT / 0.24) * 0.52);
        const kSquashX = k.hitAnimT > 0 ? 1.12 : (1 + (moving ? Math.sin(k.animT * 14) * 0.025 * moveRatio : Math.sin(k.animT * 3.4) * 0.02));
        const kSquashY = k.hitAnimT > 0 ? 0.89 : (1 - (moving ? Math.sin(k.animT * 14) * 0.025 * moveRatio : Math.sin(k.animT * 3.4) * 0.02));
        ctx.translate(k.x + kLungeX, k.y - 6 + kBob + kLev + kLungeY);
        ctx.rotate(kRot);
        ctx.scale(kSquashX, kSquashY);
        const kHidden = k.inBush && k.stealthRevealT <= 0;
        const kAlpha = kHidden ? 0.55 : (k.hitAnimT > 0 ? 0.72 : 1);
        if (staticCol !== null) drawSpriteCell(IMGS.kai, staticCol, row, 0, 0, 88, 88, k.facing < 0, kAlpha);
        else drawSmoothSpriteCell(IMGS.kai, phase, row, 0, 0, 88, 88, k.facing < 0, kAlpha, 4, 0);
        ctx.restore();
        renderUnitStatuses(k, k.x, k.y - 4, 74);
        if (k.ultTimer > 0) {
          if (COMBAT) COMBAT.renderUltSanctuaryAct2(ctx, k, S.time, IMGS, drawSpriteCell);
          else {
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.rotate(S.time * 0.9);
            ctx.beginPath(); ctx.arc(0, 0, 170, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
            ctx.lineWidth = 3.5; ctx.stroke();
            ctx.restore();
          }
        } else if (k.shield > 0) {
          ctx.save();
          ctx.beginPath(); ctx.arc(k.x, k.y, 46, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(52, 211, 153, 0.84)";
          ctx.lineWidth = 3.5; ctx.stroke();
          ctx.restore();
        }
        if (k.recallTimer > 0) {
          const pct = 1 - k.recallTimer / 3.2;
          ctx.save();
          ctx.beginPath(); ctx.arc(k.x, k.y + 8, 48, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(253, 224, 71, 0.35)"; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.arc(k.x, k.y + 8, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.strokeStyle = "#fde047"; ctx.lineWidth = 4.5; ctx.stroke();
          ctx.restore();
        }
        drawHpBar(k.x, k.y - 60, 68, 7, k.hp / k.maxHp, "#34d399");
        drawHpBar(k.x, k.y - 52, 68, 4, k.mp / Math.max(1, k.maxMp), "#38bdf8");
        drawHpBar(k.x, k.y - 47, 68, 2.5, k.xp / Math.max(1, k.nextXp), "#fde047");
        ctx.font = "800 10.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef08a";
        ctx.fillText(k.inBush && k.stealthRevealT <= 0 ? `🍃 Lv.${k.level}` : `Lv.${k.level}`, k.x, k.y - 62);
      }});
    }
    // Render Neutral Jungle Mobs (CUSTOM_17)
    S.neutrals.forEach(n => {
      if (n.respawnTimer > 0 || n.hp <= 0) return;
      drawList.push({ y: n.y, fn: () => {
        const nf = Math.floor(n.animT * 6) % 4;
        drawShadow(n.x, n.y + 14, 28, 12);
        ctx.save();
        ctx.beginPath(); ctx.arc(n.x, n.y + 10, 34, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(251, 191, 36, 0.45)"; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke();
        ctx.restore();
        if (IMGS.neutrals && IMGS.neutrals.complete) {
          drawSpriteCell(IMGS.neutrals, nf, n.row, n.x, n.y - 6, 82, 82, false, n.flashTimer > 0 ? 0.65 : 1);
        }
        renderUnitStatuses(n, n.x, n.y - 4, 64);
        drawHpBar(n.x, n.y - 52, 58, 6, n.hp / n.maxHp, "#fbbf24");
        ctx.font = "800 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a";
        ctx.fillText(n.name[lang] || n.name.en, n.x, n.y - 57);
      }});
    });

    // Render Discoverable Secret Shrines & Treasure Chests (CUSTOM_18 Rows 0-2)
    S.secrets.forEach(sc => {
      if (sc.claimed) return;
      drawList.push({ y: sc.y, fn: () => {
        const dmgRatio = 1 - Math.max(0, sc.hp) / sc.maxHp;
        const sFrame = sc.discovered ? Math.min(3, Math.floor(dmgRatio * 3.5) + (dmgRatio > 0.05 ? 1 : 0)) : 0;
        drawShadow(sc.x, sc.y + 16, 36, 15);
        ctx.save();
        const pulse = 0.55 + Math.sin(S.time * 3.5) * 0.25;
        ctx.beginPath(); ctx.arc(sc.x, sc.y + 6, 46, 0, Math.PI * 2);
        ctx.strokeStyle = sc.discovered ? `rgba(253, 224, 71, ${pulse})` : `rgba(148, 163, 184, ${pulse * 0.6})`;
        ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
        if (IMGS.secrets && IMGS.secrets.complete) {
          drawSpriteCell(IMGS.secrets, sFrame, sc.row, sc.x, sc.y - 8, 92, 92, false, sc.discovered ? (sc.flashTimer > 0 ? 0.65 : 1) : 0.72);
        }
        if (sc.discovered) {
          drawHpBar(sc.x, sc.y - 60, 68, 6, sc.hp / sc.maxHp, "#fde047");
          ctx.font = "800 10.5px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a";
          ctx.fillText(`★ ${sc.name[lang] || sc.name.en}`, sc.x, sc.y - 66);
        } else {
          ctx.font = "900 14px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fde047";
          ctx.fillText("✦ ? ✦", sc.x, sc.y - 54);
        }
      }});
    });

    // Render Bouncing Collectible Treasure Pickups (CUSTOM_18 Row 3)
    S.pickups.forEach(pk => {
      drawList.push({ y: pk.y, fn: () => {
        const bob = Math.sin(S.time * 6 + pk.x) * 4;
        drawShadow(pk.x, pk.y + 12, 14, 6);
        if (IMGS.secrets && IMGS.secrets.complete) {
          drawSpriteCell(IMGS.secrets, pk.col, 3, pk.x, pk.y - 6 + bob, 42, 42);
        }
      }});
    });

    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach(item => item.fn());

    // Z=4.8: Golden Petal & Void Dash Afterimages + Animated Cleanse Bursts
    S.afterimages.forEach(ai => {
      const a = Math.max(0, (ai.life / ai.maxLife) * 0.45);
      if (ai.kind === "kai") drawSpriteCell(IMGS.kai, 1, 1, ai.x, ai.y - 6, 76, 76, ai.facing < 0, a);
      else if (ai.kind === "parallel" && IMGS[ai.imgKey]) drawSpriteCell(IMGS[ai.imgKey], 2, 2, ai.x, ai.y - 8, 92, 92, ai.facing < 0, a);
      else drawSpriteCell(IMGS.bugKing, 1, 0, ai.x, ai.y - 8, 92, 92, ai.facing > 0, a);
    });
    S.statusBursts.forEach(sb => {
      if (IMGS.statusVfx && IMGS.statusVfx.complete) {
        const frame = Math.min(3, Math.floor((1 - sb.life / sb.maxLife) * 4));
        drawSpriteCell(IMGS.statusVfx, frame, sb.row, sb.x, sb.y - 6, sb.size, sb.size, false, Math.min(1, sb.life / sb.maxLife * 1.4));
      }
    });

    // Z=5: Glowing 3-Hit Melee Crescent Purification Slashes
    S.slashes.forEach(sl => {
      if (COMBAT) { COMBAT.renderMeleeSlash(ctx, sl); return; }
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

    // Z=4.9: Bespoke Elemental Boss & Terrain VFX (CUSTOM_26_Elemental_Boss_VFX_4x4.webp)
    if (IMGS.elemVfx && IMGS.elemVfx.complete && IMGS.elemVfx.naturalWidth > 0) {
      S.elemBursts.forEach(vb => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.elemVfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=4.9: Bespoke Animated Bug King Void VFX (CUSTOM_20_BugKing_Void_VFX_4x4.webp, zero shadowBlur!)
    if (IMGS.voidVfx && IMGS.voidVfx.complete && IMGS.voidVfx.naturalWidth > 0) {
      S.voidBursts.forEach(vb => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.voidVfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=4.9: Bespoke Animated Skill VFX Bursts (CUSTOM_06_Purification_VFX_Z7_4x4.webp, zero shadowBlur!)
    if (IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
      S.vfxBursts.forEach(vb => {
        const prog = 1 - Math.max(0, vb.life) / vb.maxLife;
        const frame = vb.colOverride !== undefined ? vb.colOverride : Math.min(3, Math.floor(prog * 4));
        const alpha = Math.min(1, (vb.life / vb.maxLife) * 1.45);
        ctx.save();
        ctx.translate(vb.x, vb.y);
        if (vb.rot) ctx.rotate(vb.rot);
        drawSpriteCell(IMGS.vfx, frame, vb.row, 0, 0, vb.size, vb.size, false, alpha);
        ctx.restore();
      });
    }

    // Z=5..7: Bespoke S1 Golden Petal Comet + Optical Glow Projectiles
    S.projectiles.forEach(p => {
      if (p.skillSlot === "s1" && IMGS.vfx && IMGS.vfx.complete && IMGS.vfx.naturalWidth > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        const frame = Math.floor(S.time * 12) % 3; // Row 0 cols 0-2 streaking golden petal comet
        const drawSz = Math.round(p.r * 3.6);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.vfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.96);
        ctx.restore();
        return;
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
        const frame = Math.floor(S.time * 12) % 3;
        const drawSz = Math.round(p.r * 4.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        drawSpriteCell(IMGS.voidVfx, frame, 0, 0, 0, drawSz, drawSz, false, 0.95);
        ctx.restore();
        return;
      }
      ctx.save();
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r * 1.65);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, p.color);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.65, 0, Math.PI * 2); ctx.fill();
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

    if (!calmMode) {
      ambientMotes.forEach(m => {
        const mx = (m.x + S.time * m.spd) % WORLD.W;
        const my = m.y + Math.sin(S.time * 1.3 + m.phase) * 18;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = mx < WORLD.W * 0.58 ? "#fef08a" : "#d8b4fe";
        ctx.beginPath(); ctx.arc(mx, my, m.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    }

    S.particles.forEach(p => {
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    S.butterflies.forEach(b => {
      drawSpriteCell(IMGS.swarm, 3, 3, b.x, b.y, 32, 32, Math.sin(b.phase) < 0, Math.min(1, b.life));
    });
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    S.popups.forEach(pop => {
      ctx.save(); ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color; ctx.fillText(pop.text, pop.x, pop.y); ctx.restore();
    });
    if (COMBAT) {
      if (COMBAT.renderClashBeam) COMBAT.renderClashBeam(ctx, S, calmMode);
      if (COMBAT.renderComicCallouts) COMBAT.renderComicCallouts(ctx, S.comicCallouts);
    }

    ctx.restore();
    if (COMBAT && COMBAT.renderComicEdgeSpeedlines) {
      COMBAT.renderComicEdgeSpeedlines(ctx, vw, vh, S.comicEdgeFx, calmMode);
    }
    miniAcc += 1;
    if (miniAcc >= 5) { miniAcc = 0; renderMinimap(); }
  }

  function renderMinimap() {
    if (!miniCtx || !S) return;
    const mw = miniCanvas.width, mh = miniCanvas.height;
    const sx = mw / WORLD.W, sy = mh / WORLD.H;

    if (WORLD.tiles && WORLD.tiles.length) {
      const allReady = WORLD.tiles.every(tl => IMGS[tl.key] && IMGS[tl.key].complete && IMGS[tl.key].naturalWidth > 0);
      if (allReady) {
        if (!miniBgCache || miniBgCache.width !== mw || miniBgCache.height !== mh || miniBgCache._mapId !== selectedMapId) {
          miniBgCache = document.createElement("canvas");
          miniBgCache.width = mw; miniBgCache.height = mh;
          miniBgCache._mapId = selectedMapId;
          const mctx = miniBgCache.getContext("2d");
          WORLD.tiles.forEach(tl => mctx.drawImage(IMGS[tl.key], tl.x * sx, tl.y * sy, tl.w * sx, tl.h * sy));
          mctx.fillStyle = "rgba(8, 20, 14, 0.28)";
          mctx.fillRect(0, 0, mw, mh);
        }
        miniCtx.drawImage(miniBgCache, 0, 0);
      } else {
        miniCtx.fillStyle = "#10281c";
        miniCtx.fillRect(0, 0, mw, mh);
      }
    } else if (IMGS.backdrop && IMGS.backdrop.complete && IMGS.backdrop.naturalWidth > 0) {
      if (!miniBgCache || miniBgCache.width !== mw || miniBgCache.height !== mh || miniBgCache._mapId !== selectedMapId) {
        miniBgCache = document.createElement("canvas");
        miniBgCache.width = mw; miniBgCache.height = mh;
        miniBgCache._mapId = selectedMapId;
        const mctx = miniBgCache.getContext("2d");
        mctx.drawImage(IMGS.backdrop, 0, 0, mw, mh);
        mctx.fillStyle = "rgba(8, 20, 14, 0.32)";
        mctx.fillRect(0, 0, mw, mh);
      }
      miniCtx.drawImage(miniBgCache, 0, 0);
    } else {
      miniCtx.fillStyle = "#10281c";
      miniCtx.fillRect(0, 0, mw, mh);
    }

    S.towers.forEach(tw => {
      if (tw.hp <= 0) return;
      miniCtx.fillStyle = tw.team === "ally" ? "#34d399" : "#f43f5e";
      miniCtx.fillRect(tw.x * sx - 2.5, tw.y * sy - 2.5, 5, 5);
    });
    S.allies.forEach(a => {
      miniCtx.fillStyle = "#6ee7b7";
      miniCtx.beginPath(); miniCtx.arc(a.x * sx, a.y * sy, 2, 0, Math.PI * 2); miniCtx.fill();
    });
    S.enemies.forEach(e => {
      miniCtx.fillStyle = e.isColossus ? "#fbbf24" : "#f87171";
      miniCtx.beginPath(); miniCtx.arc(e.x * sx, e.y * sy, e.isColossus ? 4 : 2, 0, Math.PI * 2); miniCtx.fill();
    });
    if (S.rival.respawnTimer <= 0) {
      miniCtx.fillStyle = "#ec4899";
      miniCtx.beginPath(); miniCtx.arc(S.rival.x * sx, S.rival.y * sy, 4.2, 0, Math.PI * 2); miniCtx.fill();
    }
    (S.parallelRivals || [S.rival2, S.rival3]).forEach(rvx => {
      if (rvx && rvx.respawnTimer <= 0) {
        miniCtx.fillStyle = rvx.color || "#38bdf8";
        miniCtx.beginPath(); miniCtx.arc(rvx.x * sx, rvx.y * sy, 4.2, 0, Math.PI * 2); miniCtx.fill();
      }
    });
    (S.allyPartners || []).forEach(ap => {
      if (ap && ap.respawnTimer <= 0) {
        miniCtx.fillStyle = ap.color || "#2dd4bf";
        miniCtx.beginPath(); miniCtx.arc(ap.x * sx, ap.y * sy, 3.8, 0, Math.PI * 2); miniCtx.fill();
      }
    });
    S.neutrals.forEach(n => {
      if (n.respawnTimer > 0) return;
      miniCtx.fillStyle = "#2dd4bf";
      miniCtx.beginPath(); miniCtx.arc(n.x * sx, n.y * sy, 2.8, 0, Math.PI * 2); miniCtx.fill();
    });
    S.secrets.forEach(sc => {
      if (sc.claimed) return;
      miniCtx.fillStyle = sc.discovered ? "#fde047" : "rgba(253, 224, 71, 0.45)";
      miniCtx.fillRect(sc.x * sx - 2.5, sc.y * sy - 2.5, 5, 5);
    });
    if (TERRAIN) {
      TERRAIN.renderTerrainMinimap(miniCtx, S, sx, sy);
    }
    miniCtx.fillStyle = "#fbbf24";
    miniCtx.fillRect(WORLD.SHOP_ZONE.x * sx - 3, WORLD.SHOP_ZONE.y * sy - 3, 6, 6);
    miniCtx.fillStyle = "#ffffff";
    miniCtx.beginPath(); miniCtx.arc(S.kai.x * sx, S.kai.y * sy, 4, 0, Math.PI * 2); miniCtx.fill();
  }

  function syncHud() {
    if (!S) return;
    const k = S.kai;
    setHudText("hud-wave", `${t("scoreLabel")} ${S.kaiKills}-${S.rivalKills}`);
    setHudText("hud-purified", `${t("purified")} ${S.purifiedTotal}`);
    setHudText("hud-lasthits", `${t("lastHitsLabel")} ${S.lastHits}`);
    setHudText("hud-shards", `${k.shards}✨`);
    setHudText("hud-heart", `${t("rift")} ${Math.round((S.rift.hp / S.rift.maxHp) * 100)}%`);

    setHudText("vital-level-label", `Hero Kai · Lv.${k.level}${k.blessingTimer > 0 ? " ★" : ""}`);
    setHudWidth("bar-hp", `${Math.max(0, Math.round((k.hp / k.maxHp) * 1000) / 10)}%`);
    setHudWidth("bar-mp", `${Math.max(0, Math.round((k.mp / Math.max(1, k.maxMp)) * 1000) / 10)}%`);
    setHudWidth("bar-xp", `${k.level >= 15 ? 100 : Math.min(100, Math.round((k.xp / Math.max(1, k.nextXp)) * 1000) / 10)}%`);
    setHudWidth("bar-resonance", `${Math.round((k.overdriveTimer > 0 ? (k.overdriveTimer / 10) * 100 : k.resonance) * 10) / 10}%`);
    setHudText("vital-hp-text", `${Math.ceil(k.hp)} · ${Math.floor(k.mp)}MP`);

    // Show floating Enter Atelier FAB whenever Kai is inside Base Atelier zone
    const fab = document.getElementById("btn-enter-atelier");
    if (fab) {
      const showFab = S.running && !S.paused && !S.ended && isKaiAtBaseShop();
      fab.hidden = !showFab;
      fab.textContent = `${t("enterAtelierBtn")} (${k.shards}✨)`;
    }

    // Dim skill buttons when Mana is insufficient
    const mpMult = k.overdriveTimer > 0 ? 0.5 : 1.0;
    [["s1", "btn-s1"], ["s2", "btn-s2"], ["ult", "btn-ult"]].forEach(([slot, id]) => {
      const needMp = Math.round(MANA_COST[slot] * mpMult);
      const b = document.getElementById(id);
      if (b) b.classList.toggle("no-mana", k.mp < needMp);
      setHudText(`mp-${slot}`, String(needMp));
    });

    const odBtn = document.getElementById("btn-overdrive");
    if (odBtn) {
      const ready = k.resonance >= 100 && k.overdriveTimer <= 0;
      odBtn.classList.toggle("ready", ready || k.overdriveTimer > 0);
      if (k.overdriveTimer > 0) odBtn.textContent = `${t("overdriveActive")} ${Math.ceil(k.overdriveTimer)}s`;
      else if (ready) odBtn.textContent = t("overdriveReady");
      else odBtn.textContent = `${t("overdriveLabel")} ${Math.floor(k.resonance)}%`;
    }

    [["s1", "cd-s1"], ["s2", "cd-s2"], ["ult", "cd-ult"], ["spell", "cd-spell"], ["regen", "cd-regen"], ["recall", "cd-recall"]].forEach(([key, id]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const v = k.cds[key];
      if (v > 0.05) { el.textContent = Math.ceil(v); el.classList.add("active"); }
      else { el.classList.remove("active"); }
    });

    const wrap = document.getElementById("boss-bar-wrap");
    const colossus = S.enemies.find(e => e.isColossus && Math.hypot(e.x - k.x, e.y - k.y) < 390);
    if (colossus && wrap) {
      wrap.classList.add("active");
      document.getElementById("boss-bar-name").textContent = t("colossusName");
      document.getElementById("boss-bar-hp").textContent = `${Math.ceil(colossus.hp)}/${Math.ceil(colossus.maxHp)}`;
      document.getElementById("boss-bar-fill").style.width = `${Math.max(0, (colossus.hp / colossus.maxHp) * 100)}%`;
    } else if (S.rival.respawnTimer <= 0 && wrap) {
      wrap.classList.add("active");
      const rBadge = S.rival.relics.length ? ` · ◆${S.rival.relics.length}` : "";
      const rRec = S.rival.recallTimer > 0 ? " ↺" : "";
      document.getElementById("boss-bar-name").textContent = `${t("bugKingName")} (Lv.${S.rival.level}${rBadge}${rRec})`;
      document.getElementById("boss-bar-hp").textContent = `${Math.ceil(S.rival.hp)}HP · ${Math.floor(S.rival.mp)}MP`;
      document.getElementById("boss-bar-fill").style.width = `${Math.max(0, (S.rival.hp / S.rival.maxHp) * 100)}%`;
      const bMp = document.getElementById("boss-mp-fill");
      if (bMp) bMp.style.width = `${Math.max(0, (S.rival.mp / Math.max(1, S.rival.maxMp)) * 100)}%`;
      const bXp = document.getElementById("boss-xp-fill");
      if (bXp) bXp.style.width = `${S.rival.level >= 15 ? 100 : Math.min(100, (S.rival.xp / Math.max(1, S.rival.nextXp)) * 100)}%`;
    } else if (wrap) {
      wrap.classList.remove("active");
    }

    const wrap2 = document.getElementById("boss2-bar-wrap");
    if (wrap2) {
      if (S.rival2 && S.rival2.respawnTimer <= 0) {
        const pk = PARALLEL_KINGS[S.rival2.variantKey];
        wrap2.classList.add("active");
        wrap2.style.borderColor = S.rival2.color;
        setHudText("boss2-bar-name", `${pk.name[lang]} (Lv.${S.rival2.level})`);
        setHudText("boss2-bar-hp", `${Math.ceil(S.rival2.hp)}HP`);
        const f2 = document.getElementById("boss2-bar-fill");
        if (f2) {
          f2.style.width = `${Math.max(0, (S.rival2.hp / Math.max(1, S.rival2.maxHp)) * 100)}%`;
          f2.style.background = S.rival2.color;
        }
      } else {
        wrap2.classList.remove("active");
      }
    }
    const wrap3 = document.getElementById("boss3-bar-wrap");
    if (wrap3) {
      if (S.rival3 && S.rival3.respawnTimer <= 0) {
        const pk3 = PARALLEL_KINGS[S.rival3.variantKey];
        wrap3.classList.add("active");
        wrap3.style.borderColor = S.rival3.color;
        setHudText("boss3-bar-name", `${pk3.name[lang]} (Lv.${S.rival3.level})`);
        setHudText("boss3-bar-hp", `${Math.ceil(S.rival3.hp)}HP`);
        const f3 = document.getElementById("boss3-bar-fill");
        if (f3) {
          f3.style.width = `${Math.max(0, (S.rival3.hp / Math.max(1, S.rival3.maxHp)) * 100)}%`;
          f3.style.background = S.rival3.color;
        }
      } else {
        wrap3.classList.remove("active");
      }
    }
    const eHeroesAll = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes : [S.rival];
    const isSquadStrip = eHeroesAll.length >= 4;
    const stripEl = document.getElementById("enemy-squad-strip");
    if (stripEl) {
      stripEl.hidden = !isSquadStrip;
      stripEl.classList.toggle("is-7boss", eHeroesAll.length >= 6);
      if (isSquadStrip) {
        const html = eHeroesAll.map(rv => {
          const vk = rv.variantKey || "void";
          const pKey = (BANNERS && BANNERS.BOSS_PORTRAIT_MAP && BANNERS.BOSS_PORTRAIT_MAP[vk]) || "portraitVoid";
          const col = rv.color || "#ec4899";
          const pct = rv.respawnTimer > 0 ? 0 : Math.max(0, Math.min(100, Math.round((rv.hp / Math.max(1, rv.maxHp)) * 100)));
          const koHtml = rv.respawnTimer > 0 ? `<span class="squad-ko-tag">${Math.ceil(rv.respawnTimer)}s</span>` : "";
          return `<div class="squad-chip${rv.respawnTimer > 0 ? " is-ko" : ""}" style="border-color:${col}"><div class="squad-chip-portrait" style="background-image:url('${ASSETS[pKey]}')"></div><div class="squad-chip-meta"><span>L${rv.level}</span><span>${pct}%</span></div><div class="squad-chip-bar"><div class="squad-chip-fill" style="width:${pct}%;background:${col}"></div></div>${koHtml}</div>`;
        }).join("");
        if (_hudCache._squadHtml !== html) { _hudCache._squadHtml = html; stripEl.innerHTML = html; }
      }
    }

    const pList = S.allyPartners || (S.allyPartner ? [S.allyPartner] : []);
    const pCard = document.getElementById("partner-hud-card");
    const pListEl = document.getElementById("partner-hud-list");
    if (pCard && pListEl) {
      pCard.hidden = pList.length === 0;
      if (pList.length > 0) {
        const html = pList.map(p => {
          const pImg = ASSETS[p.portraitKey] || ASSETS.portraitSage;
          const pName = (p.name && (p.name[lang] || p.name.en)) || t("partnerName");
          const hpPct = p.respawnTimer > 0 ? 0 : Math.max(0, Math.round((p.hp / Math.max(1, p.maxHp)) * 100));
          const mpPct = Math.max(0, Math.round((p.mp / Math.max(1, p.maxMp)) * 100));
          const ultReady = p.respawnTimer <= 0 && p.cds.ult <= 0 && p.mp >= 75;
          const pCol = p.color || "#2dd4bf";
          return `<div class="partner-hud-head${p.respawnTimer > 0 ? " is-ko" : ""}"><span class="partner-hud-portrait" style="background-image:url('${pImg}');border-color:${pCol}" aria-hidden="true"></span><div class="partner-hud-info"><div class="partner-hud-title-row"><span style="color:${pCol}">${pName} · L${p.level}</span><span class="partner-ult-dot${ultReady ? " ready" : ""}" title="Ult Ready"></span></div><div class="partner-bar-track"><div class="partner-hp-fill" style="width:${hpPct}%;background:${pCol}"></div></div><div class="partner-bar-track partner-mp-track"><div class="partner-mp-fill" style="width:${mpPct}%"></div></div></div></div>`;
        }).join("");
        if (_hudCache._pListHtml !== html) { _hudCache._pListHtml = html; pListEl.innerHTML = html; }
        const curStance = pList[0].stance || "guard";
        [["guard", "btn-stance-guard", "stanceGuard"], ["push", "btn-stance-push", "stancePush"], ["hunt", "btn-stance-hunt", "stanceHunt"]].forEach(([st, id, key]) => {
          const btn = document.getElementById(id);
          if (btn) {
            btn.setAttribute("aria-pressed", String(curStance === st));
            setHudText(id, t(key));
          }
        });
      }
    }

    const shell = document.getElementById("game-shell");
    if (shell) {
      shell.classList.toggle("has-multi-allies", pList.length >= 2);
      const b2On = !isSquadStrip && Boolean(S.rival2 && S.rival2.respawnTimer <= 0);
      const b3On = !isSquadStrip && Boolean(S.rival3 && S.rival3.respawnTimer <= 0);
      shell.classList.toggle("hud-boss-2", b2On && !b3On);
      shell.classList.toggle("hud-boss-3", b3On);
    }
    if (isSquadStrip) {
      if (wrap) wrap.classList.remove("active");
      if (wrap2) wrap2.classList.remove("active");
      if (wrap3) wrap3.classList.remove("active");
    }
    const tBadge = document.getElementById("terrain-badge");
    if (tBadge && TERRAIN) {
      let label = "";
      let cls = "";
      if (k.breezeTimer > 0) {
        label = t("terrainBreeze"); cls = "zone-breeze";
      } else if (k.riverTideTimer > 0) {
        label = t("terrainTide"); cls = "zone-tide";
      } else if (k.inBush && k.stealthRevealT <= 0 && k.ambushReady > 0) {
        label = t("terrainAmbush"); cls = "zone-ambush";
      } else if (TERRAIN.isWaterZone(k.terrainZone)) {
        label = (k.terrainZone === "rapids_n" || k.terrainZone === "rapids_s") ? `${t("terrainWet")} · ${t("terrainRapids")}` : t("terrainWet");
        cls = "zone-water";
      } else if (k.terrainZone === "void") {
        label = t("terrainVoid"); cls = "zone-void";
      } else if ((k.terrainZone === "road" || k.terrainZone === "bridge") && (k.combatTimer || 0) <= 0) {
        label = t("terrainRoad"); cls = "zone-road";
      }
      if (label) {
        tBadge.hidden = false;
        tBadge.className = `terrain-badge ${cls}`;
        setHudText("terrain-badge", label);
      } else {
        tBadge.hidden = true;
      }
    }
    // v6.0 Clash Break Prompt, Live Player Status Tray & Silence/Freeze Button Lock
    const clashPill = document.getElementById("clash-prompt-pill");
    if (clashPill) {
      const cOn = Boolean(S.clashState && S.clashState.active);
      clashPill.hidden = !cOn;
      if (cOn) setHudText("clash-prompt-pill", t("clashTapHint"));
    }
    const kLocked = Boolean(k.statuses && (k.statuses.freeze || k.statuses.silence));
    ["btn-s1", "btn-s2", "btn-ult", "btn-spell"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("status-locked", kLocked);
    });
    const stTray = document.getElementById("kai-status-tray");
    if (stTray) {
      const pills = [];
      const st = k.statuses || {};
      const map = [
        ["freeze", "🧊", "statusFreeze", "is-freeze"],
        ["silence", "🔇", "statusSilence", "is-silence"],
        ["chill", "❄", "statusChill", "is-freeze"],
        ["chrono", "⏳", "statusChrono", "is-chrono"],
        ["burn", "🔥", "statusBurn", "is-debuff"],
        ["poison", "☠", "statusPoison", "is-debuff"],
        ["bleed", "🩸", "statusBleed", "is-debuff"],
        ["shred", "🛡", "statusShred", "is-debuff"],
        ["blind", "💨", "statusBlind", "is-freeze"]
      ];
      map.forEach(([key, ico, lblKey, cls]) => {
        if (!st[key]) return;
        const stk = st[key].stacks > 1 ? `×${st[key].stacks}` : "";
        pills.push(`<span class="status-pill ${cls}">${ico} ${t(lblKey)}${stk} ${Math.ceil(st[key].t)}s</span>`);
      });
      if (k.overdriveTimer > 0) pills.push(`<span class="status-pill is-buff">✨ ${Math.ceil(k.overdriveTimer)}s</span>`);
      if (k.breezeTimer > 0) pills.push(`<span class="status-pill is-buff">🍃 ${Math.ceil(k.breezeTimer)}s</span>`);
      if (k.hasteTimer > 0) pills.push(`<span class="status-pill is-buff">⚡ ${Math.ceil(k.hasteTimer)}s</span>`);
      if (k.blessingTimer > 0) pills.push(`<span class="status-pill is-buff">🪷 ${Math.ceil(k.blessingTimer)}s</span>`);
      const stHtml = pills.join("");
      stTray.hidden = !stHtml;
      if (_hudCache._statusHtml !== stHtml) { _hudCache._statusHtml = stHtml; stTray.innerHTML = stHtml; }
    }
  }

  function applyLanguage() {
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
    document.getElementById("start-pill").textContent = t("pill");
    document.getElementById("start-title").textContent = t("title");
    document.getElementById("start-sub").textContent = t("sub");
    document.getElementById("start-pick-label").textContent = t("pickSpell");
    document.getElementById("start-controls").textContent = t("controls");
    document.getElementById("btn-start-game").textContent = t("enterBtn");
    document.getElementById("minimap-badge").textContent = (WORLD.minimapLabel && WORLD.minimapLabel[lang]) || t("minimapLabel");
    document.getElementById("shop-btn-label").textContent = t("shopBtn");
    document.getElementById("shop-title").textContent = t("shopTitle");
    document.getElementById("tab-relics").textContent = t("shopTabRelics");
    const tabCons = document.getElementById("tab-consumables"); if (tabCons) tabCons.textContent = t("tabConsumables");
    const tabCraft = document.getElementById("tab-craft"); if (tabCraft) tabCraft.textContent = t("tabCraft");
    document.getElementById("tab-skills").textContent = t("shopTabSkills");
    document.getElementById("tab-boosts").textContent = t("shopTabBoosts");
    document.getElementById("btn-close-shop").textContent = t("closeBtn");
    document.getElementById("cancel-cast-zone").textContent = t("cancelCast");
    document.getElementById("btn-joy-mode").textContent = joyFloating ? t("joyFloat") : t("joyFixed");
    document.getElementById("btn-calm").textContent = calmMode ? t("calmOn") : t("calmOff");
    document.getElementById("btn-sfx").textContent = AUDIO.isMuted() ? t("soundOff") : t("soundOn");
    const bgmBtn = document.getElementById("btn-bgm");
    if (bgmBtn) { bgmBtn.textContent = AUDIO.isBgmEnabled() ? t("musicOn") : t("musicOff"); bgmBtn.setAttribute("aria-pressed", String(AUDIO.isBgmEnabled())); }
    const bgmQuick = document.getElementById("btn-bgm-quick");
    if (bgmQuick) bgmQuick.setAttribute("aria-pressed", String(AUDIO.isBgmEnabled()));
    const trkIdx = typeof AUDIO.getBgmTrack === "function" ? AUDIO.getBgmTrack() : 1;
    const trkLabel = trkIdx === 1 ? t("trackBattle") : t("trackCalm");
    const trkQuick = document.getElementById("btn-track-quick");
    if (trkQuick) { trkQuick.textContent = trkIdx === 1 ? "♫2" : "♫1"; trkQuick.setAttribute("aria-label", trkLabel); trkQuick.setAttribute("aria-pressed", String(trkIdx === 1)); }
    const trkPause = document.getElementById("btn-track-pause");
    if (trkPause) { trkPause.textContent = trkLabel; trkPause.setAttribute("aria-label", trkLabel); trkPause.setAttribute("aria-pressed", String(trkIdx === 1)); }
    const calmBtn = document.getElementById("btn-calm");
    if (calmBtn) calmBtn.setAttribute("aria-pressed", String(calmMode));
    document.getElementById("btn-pause").textContent = t("pause");
    document.getElementById("btn-lore").textContent = t("lore");
    try { localStorage.setItem("kai_mlbb_lang", lang); } catch (_) {}
    document.getElementById("btn-lang").textContent = lang === "en" ? "語言：繁體中文" : "Language: EN";
    const quickLang = document.getElementById("btn-lang-quick");
    if (quickLang) quickLang.textContent = lang === "en" ? "繁" : "EN";
    const skillsBtn = document.getElementById("btn-skills-guide");
    if (skillsBtn) skillsBtn.textContent = t("skillsBtn");
    const skillsTitle = document.getElementById("skills-title");
    if (skillsTitle) skillsTitle.textContent = t("skillsTitle");
    const skillsSub = document.getElementById("skills-sub");
    if (skillsSub) skillsSub.textContent = t("skillsSub");
    const skillsClose = document.getElementById("btn-close-skills");
    if (skillsClose) skillsClose.textContent = t("skillsClose");
    document.querySelectorAll("[data-tag-key]").forEach(el => {
      const k = el.getAttribute("data-tag-key");
      if (k && t(k)) el.textContent = t(k);
    });
    const oAuto = document.getElementById("orient-auto");
    const oPort = document.getElementById("orient-portrait");
    const oLand = document.getElementById("orient-landscape");
    if (oAuto) oAuto.textContent = t("orientAutoShort");
    if (oPort) oPort.textContent = t("orientPortraitShort");
    if (oLand) oLand.textContent = t("orientLandscapeShort");
    const toastTag = document.querySelector("#aphorism-toast .toast-tag");
    if (toastTag) toastTag.textContent = t("toastTag");
    const skillsDlg = document.getElementById("skills-dialog");
    if (skillsDlg && skillsDlg.open && typeof renderSkillsGuideRef === "function") renderSkillsGuideRef();
    const endDlg = document.getElementById("end-dialog");
    if (endDlg && endDlg.open && S) {
      document.getElementById("end-title").textContent = S.lastVictory ? t("victoryTitle") : t("defeatTitle");
      document.getElementById("end-sub").textContent = S.lastVictory ? t("victorySub") : t("defeatSub");
      document.getElementById("end-stats").textContent =
        `${t("scoreLabel")}: ${S.kaiKills} - ${S.rivalKills} · Lv.${S.kai.level} · ${t("purified")}: ${S.purifiedTotal}`;
      renderMvpScorecard(S.lastVictory);
    }
    document.getElementById("pause-title").textContent = t("pauseTitle");
    document.getElementById("pause-sub").textContent = t("pauseSub");
    document.getElementById("btn-resume").textContent = t("resumeBtn");
    document.getElementById("btn-restart").textContent = t("restartSameBtn");
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt("sec-map-label", t("secMap"));
    setTxt("sec-mode-label", t("secMode"));
    setTxt("sec-diffview-label", t("secDiffView"));
    setTxt("start-pick-label", t("secSpell"));
    setTxt("sec-audiocam-label", t("secAudioCam"));
    setTxt("sec-controls-label", t("secControlsDisp"));
    setTxt("btn-change-setup", t("changeSetupBtn"));
    setTxt("btn-end-change-setup", t("changeSetupBtn"));
    setTxt("btn-resume-from-start", t("resumeMatchBtn"));
    setTxt("pause-battle-tag", t("currentBattleTag"));
    document.getElementById("lore-title").textContent = t("loreTitle");
    document.getElementById("lore-sub").textContent = t("loreSub");
    document.getElementById("btn-close-lore").textContent = t("closeBtn");
    document.getElementById("btn-play-again").textContent = t("playAgain");
    updatePauseMatchCard();
    renderDiffPicker();
    renderMapPicker();
    renderModePicker();
    renderSpellPicker();
    updateZoomButtons();
    updateShopUI();
    const shopDlgOpen = document.getElementById("shop-dialog");
    if (shopDlgOpen && shopDlgOpen.open) renderShopDialog();
    syncHud();
  }

  function renderDiffPicker() {
    const row = document.getElementById("diff-row");
    if (!row) return;
    row.innerHTML = "";
    DIFFICULTIES.forEach(d => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = d.label[lang];
      btn.setAttribute("aria-pressed", String(d.id === selectedDiffId));
      btn.addEventListener("click", () => { selectedDiffId = d.id; renderDiffPicker(); });
      row.appendChild(btn);
    });
  }


  function renderMapPicker() {
    const row = document.getElementById("map-row");
    if (!row || !MAPS) return;
    row.innerHTML = "";
    Object.values(MAPS).forEach(mp => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = mp.label[lang] || mp.label.en;
      btn.setAttribute("aria-pressed", String(mp.id === selectedMapId));
      btn.addEventListener("click", () => { selectMap(mp.id); renderMapPicker(); });
      row.appendChild(btn);
    });
  }

  function renderModePicker() {
    const row = document.getElementById("mode-row");
    if (!row) return;
    row.innerHTML = "";
    MATCH_MODES.forEach(m => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = m.label[lang];
      btn.setAttribute("aria-pressed", String(m.id === selectedMatchMode));
      btn.addEventListener("click", () => {
        selectedMatchMode = m.id;
        if (m.id === "3v5_vanguard" || m.id === "4v5_sanctuary" || m.id === "2v7_swarm" || m.id === "4v7_omega") {
          selectMap("sanctuary_valley");
          renderMapPicker();
        }
        renderModePicker();
      });
      row.appendChild(btn);
    });
  }

  function renderSpellPicker() {
    const grid = document.getElementById("spell-grid");
    if (!grid) return;
    grid.innerHTML = "";
    BATTLE_SPELLS.forEach(sp => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sp.id === selectedSpellId));
      card.innerHTML = `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(sp.col, sp.row)}"></span><span><strong>${sp.name[lang]}</strong><span>${sp.desc[lang]}</span></span>`;
      card.addEventListener("click", () => { selectedSpellId = sp.id; renderSpellPicker(); updateBattleSpellIcon(); });
      grid.appendChild(card);
    });
  }

  function updateBattleSpellIcon() {
    const sp = BATTLE_SPELLS.find(s => s.id === selectedSpellId) || BATTLE_SPELLS[0];
    const el = document.getElementById("icon-spell");
    if (el) {
      el.style.backgroundImage = `url('${ASSETS.skills}')`;
      el.style.backgroundPosition = iconBgPos(sp.col, sp.row);
    }
  }

  function updatePauseMatchCard() {
    if (!S) return;
    const sumEl = document.getElementById("pause-match-summary");
    const scEl = document.getElementById("pause-match-score");
    const mapLabel = (MAPS && MAPS[selectedMapId] && (MAPS[selectedMapId].label[lang] || MAPS[selectedMapId].label.en)) || selectedMapId;
    const modeEntry = MATCH_MODES.find(m => m.id === selectedMatchMode);
    const modeLabel = modeEntry ? (modeEntry.label[lang] || modeEntry.label.en) : selectedMatchMode;
    const diffEntry = getDiff();
    const diffLabel = diffEntry ? (diffEntry.label[lang] || diffEntry.label.en) : selectedDiffId;
    if (sumEl) sumEl.textContent = `${mapLabel} · ${modeLabel} · ${diffLabel}`;
    const eCount = (S.enemyHeroes && S.enemyHeroes.length) ? S.enemyHeroes.length : 1;
    if (scEl) scEl.textContent = `${t("scoreLabel")} ${S.kaiKills}-${S.rivalKills} · Lv.${S.kai.level} · ${eCount} Boss${eCount > 1 ? "es" : ""}`;
  }

  let _setupSnapshot = null;

  function openBattleSetupFromPause() {
    const startDlg = document.getElementById("start-dialog");
    const pauseDlg = document.getElementById("pause-dialog");
    const endDlg = document.getElementById("end-dialog");
    if (S && S.running && !S.ended) {
      S.paused = true; clearInputs(); AUDIO.suspend();
      _setupSnapshot = { mapId: selectedMapId, modeId: selectedMatchMode, diffId: selectedDiffId, spellId: selectedSpellId, zoom: baseZoom };
    } else {
      _setupSnapshot = null;
    }
    const resBtn = document.getElementById("btn-resume-from-start");
    if (resBtn) resBtn.hidden = !(S && S.running && !S.ended);
    renderMapPicker();
    renderModePicker();
    renderDiffPicker();
    renderSpellPicker();
    if (startDlg && !startDlg.open) {
      startDlg.showModal();
      startDlg.scrollTop = 0;
      requestAnimationFrame(() => { startDlg.scrollTop = 0; });
    }
    if (pauseDlg && pauseDlg.open) pauseDlg.close();
    if (endDlg && endDlg.open) endDlg.close();
  }

  function restoreSetupSnapshot() {
    if (!_setupSnapshot) return;
    const snap = _setupSnapshot;
    _setupSnapshot = null;
    if (snap.mapId !== selectedMapId) selectMap(snap.mapId);
    selectedMatchMode = snap.modeId;
    selectedDiffId = snap.diffId;
    selectedSpellId = snap.spellId;
    baseZoom = snap.zoom;
    updateZoomButtons();
    updateBattleSpellIcon();
  }

  function openPauseDialog() {
    if (!S || !S.running || S.ended) return;
    S.paused = true; clearInputs(); AUDIO.suspend();
    updatePauseMatchCard();
    const dlg = document.getElementById("pause-dialog");
    if (dlg && !dlg.open) dlg.showModal();
  }

  function resumeFromPause() {
    if (!S || S.ended) return;
    const dlg = document.getElementById("pause-dialog");
    if (dlg && dlg.open) dlg.close();
    S.paused = false; lastTs = performance.now(); AUDIO.resume();
  }

  function openLoreDialog() {
    if (S && S.running && !S.ended) { S.paused = true; clearInputs(); }
    AUDIO.setModalDucked(true);
    const list = document.getElementById("aphorism-list");
    if (list) {
      list.innerHTML = "";
      APHORISMS.forEach(a => {
        const unlocked = S && S.unlockedAphorisms.includes(a.key);
        const card = document.createElement("div");
        card.className = "aphorism-card";
        card.innerHTML = `<span class="zh">${unlocked ? "★ " : "○ "}${a.zh}</span><span class="en">${a.en}</span>`;
        list.appendChild(card);
      });
    }
    const dlg = document.getElementById("lore-dialog");
    if (dlg && !dlg.open) dlg.showModal();
  }

  function startNewMatch() {
    _setupSnapshot = null;
    clearInputs();
    AUDIO.arm();
    AUDIO.resume();
    AUDIO.setBgmIntensity(0);
    S = createInitialState();
    S.running = true;
    announcerTimer = 0;
    toastTimer = 0;
    targetLock = "auto";
    document.getElementById("announcer-ribbon")?.classList.remove("show");
    document.getElementById("aphorism-toast")?.classList.remove("show");
    const tip = document.getElementById("skill-tooltip");
    if (tip) tip.hidden = true;
    if (BANNERS) BANNERS.resetBanners();
    spawnMinionWave(false);
    if (S.parallelRivals && S.parallelRivals.length) {
      AUDIO.sfx(`${S.parallelRivals[0].variantKey}_arrive`);
      S.parallelRivals.forEach(rv => showBossIntroBanner(rv.variantKey));
    }
    ["start-dialog", "pause-dialog", "shop-dialog", "end-dialog", "lore-dialog", "skills-dialog"].forEach(id => {
      const d = document.getElementById(id);
      if (d && d.open) d.close();
    });
    lastTs = performance.now();
    updateBattleSpellIcon();
    updateShopUI();
    renderEquippedStrip();
    syncHud();
  }

  function isForcedLandscape() {
    const shell = document.getElementById("game-shell");
    return Boolean(shell && shell.classList.contains("force-landscape"));
  }

  function clientToLocal(el, clientX, clientY) {
    const rect = el.getBoundingClientRect();
    if (!isForcedLandscape()) {
      return { x: clientX - rect.left, y: clientY - rect.top, w: rect.width, h: rect.height };
    }
    // Shell rotated +90deg clockwise: screen +Y -> local +X, screen -X -> local +Y
    return { x: clientY - rect.top, y: rect.right - clientX, w: rect.height, h: rect.width };
  }

  function applyOrientationMode(mode) {
    if (mode) orientationMode = mode;
    const shell = document.getElementById("game-shell");
    if (!shell) return;
    const isPortraitViewport = window.innerHeight > window.innerWidth;
    const forceLand = (orientationMode === "landscape" && isPortraitViewport);
    shell.classList.toggle("force-landscape", forceLand);
    try {
      if (orientationMode === "landscape" && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("landscape").catch(() => {});
      } else if (orientationMode === "portrait" && screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("portrait").catch(() => {});
      } else if (orientationMode === "auto" && screen.orientation && screen.orientation.unlock) {
        screen.orientation.unlock();
      }
    } catch (_) {}
    document.querySelectorAll("#orient-row .seg-btn").forEach(b => {
      b.setAttribute("aria-pressed", String(b.dataset.orient === orientationMode));
    });
    const pBtn = document.getElementById("btn-orient-pause");
    if (pBtn) {
      pBtn.textContent = orientationMode === "landscape" ? t("orientLandscape") : (orientationMode === "portrait" ? t("orientPortrait") : t("orientAuto"));
    }
    setTimeout(resize, 40);
  }

  function bindControls() {
    [
      ["icon-attack", 0, 0], ["icon-s1", 1, 0], ["icon-s2", 2, 0], ["icon-ult", 3, 0],
      ["icon-recall", 0, 2], ["icon-regen", 1, 2]
    ].forEach(([id, c, r]) => {
      const el = document.getElementById(id);
      if (el) {
        el.style.backgroundImage = `url('${ASSETS.skills}')`;
        el.style.backgroundPosition = iconBgPos(c, r);
      }
    });

    const jz = document.getElementById("joystick-zone");
    const base = document.getElementById("joy-base");
    const knob = document.getElementById("joy-knob");
    jz.addEventListener("pointerdown", e => {
      AUDIO.arm(); try { jz.setPointerCapture(e.pointerId); } catch (_) {}
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      joy.active = true; joy.pointerId = e.pointerId;
      joy.originX = joyFloating ? loc.x : loc.w / 2;
      joy.originY = joyFloating ? loc.y : loc.h / 2;
      if (joyFloating) { base.style.left = `${joy.originX - 60}px`; base.style.top = `${joy.originY - 60}px`; }
      updateJoy(loc.x, loc.y);
    });
    jz.addEventListener("pointermove", e => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      updateJoy(loc.x, loc.y);
    });
    const endJoy = e => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      joy.active = false; joy.pointerId = null; joy.coyote = 0.12;
      knob.style.left = `${joy.originX - 25}px`; knob.style.top = `${joy.originY - 25}px`;
    };
    jz.addEventListener("pointerup", endJoy);
    jz.addEventListener("pointercancel", endJoy);
    jz.addEventListener("lostpointercapture", endJoy);

    function updateJoy(lx, ly) {
      const dx = lx - joy.originX, dy = ly - joy.originY, maxR = 46;
      const d = Math.hypot(dx, dy), clamped = Math.min(d, maxR), ang = Math.atan2(dy, dx);
      joy.vx = d > 6 ? (Math.cos(ang) * clamped) / maxR : 0;
      joy.vy = d > 6 ? (Math.sin(ang) * clamped) / maxR : 0;
      knob.style.left = `${joy.originX + Math.cos(ang) * clamped - 25}px`;
      knob.style.top = `${joy.originY + Math.sin(ang) * clamped - 25}px`;
    }

    const cz = document.getElementById("cancel-cast-zone");
    ["s1", "s2", "ult"].forEach(slot => {
      const btn = document.getElementById(`btn-${slot}`);
      btn.addEventListener("pointerdown", e => {
        AUDIO.arm(); try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        aim.active = true; aim.pointerId = e.pointerId; aim.skill = slot;
        aim.dx = 0; aim.dy = 0; aim.canceled = false;
        cz.classList.add("visible");
      });
      btn.addEventListener("pointermove", e => {
        if (!aim.active || e.pointerId !== aim.pointerId) return;
        const loc = clientToLocal(btn, e.clientX, e.clientY);
        const dx = loc.x - loc.w / 2, dy = loc.y - loc.h / 2;
        const d = Math.hypot(dx, dy) || 1;
        aim.dx = dx / d; aim.dy = dy / d;
        const czr = cz.getBoundingClientRect();
        const overCancel = e.clientX >= czr.left - 16 && e.clientX <= czr.right + 16 && e.clientY >= czr.top - 16 && e.clientY <= czr.bottom + 16;
        aim.canceled = overCancel;
        cz.classList.toggle("armed", overCancel);
      });
      const finishAim = e => {
        if (!aim.active || e.pointerId !== aim.pointerId) return;
        if (!aim.canceled) castSkill(aim.skill, aim.dx, aim.dy);
        aim.active = false; aim.pointerId = null; aim.skill = null;
        cz.classList.remove("visible", "armed");
      };
      btn.addEventListener("pointerup", finishAim);
      btn.addEventListener("pointercancel", finishAim);
      btn.addEventListener("lostpointercapture", finishAim);
    });

    document.getElementById("btn-attack").addEventListener("pointerdown", () => { AUDIO.arm(); castBasicAttack(); });
    document.getElementById("btn-spell").addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("spell", 0, 0); });
    document.getElementById("btn-regen").addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("regen", 0, 0); });
    document.getElementById("btn-recall").addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("recall", 0, 0); });
    document.getElementById("btn-overdrive").addEventListener("click", () => { AUDIO.arm(); triggerOverdrive(); });
    document.querySelectorAll("#orient-row .seg-btn").forEach(b => {
      b.addEventListener("click", () => applyOrientationMode(b.dataset.orient));
    });
    const quickOrient = document.getElementById("btn-orient-quick");
    if (quickOrient) quickOrient.addEventListener("click", () => {
      const next = orientationMode === "landscape" ? "portrait" : "landscape";
      applyOrientationMode(next);
    });
    const pauseOrient = document.getElementById("btn-orient-pause");
    if (pauseOrient) pauseOrient.addEventListener("click", () => {
      const order = ["auto", "portrait", "landscape"];
      applyOrientationMode(order[(order.indexOf(orientationMode) + 1) % 3]);
    });

    // Shop dialog bindings
    document.getElementById("btn-shop").addEventListener("click", openShopDialog);
    document.getElementById("btn-close-shop").addEventListener("click", closeShopDialog);
    const fabBtn = document.getElementById("btn-enter-atelier");
    if (fabBtn) fabBtn.addEventListener("click", openShopDialog);
    const pauseLoreBtn = document.getElementById("btn-pause-lore");
    if (pauseLoreBtn) {
      pauseLoreBtn.addEventListener("click", () => {
        const pd = document.getElementById("pause-dialog");
        if (pd && pd.open) pd.close();
        openLoreDialog();
      });
    }
    // Unified canvas pointerdown: force-landscape-safe Atelier Pavilion tap OR desktop mouse basic attack
    canvas.addEventListener("pointerdown", (ev) => {
      if (!S || !S.running || S.paused || S.ended) return;
      AUDIO.arm();
      const loc = clientToLocal(canvas, ev.clientX, ev.clientY);
      const wx = loc.x + S.camera.x;
      const wy = loc.y + S.camera.y;
      if (Math.hypot(wx - WORLD.SHOP_ZONE.x, wy - (WORLD.SHOP_ZONE.y - 20)) <= 135) {
        openShopDialog();
        return;
      }
      if (ev.pointerType === "mouse") castBasicAttack();
    });
    const shopRecallBtn = document.getElementById("btn-shop-recall");
    if (shopRecallBtn) {
      shopRecallBtn.addEventListener("click", () => {
        closeShopDialog();
        castSkill("recall", 0, 0);
      });
    }
    ["relics", "consumables", "craft", "skills", "boosts"].forEach(tab => {
      document.getElementById(`tab-${tab}`).addEventListener("click", () => {
        activeShopTab = tab;
        renderShopDialog();
      });
    });

    // Settings inside Pause Menu
    const toggleLang = () => { lang = lang === "en" ? "zh" : "en"; applyLanguage(); };
    document.getElementById("btn-lang").addEventListener("click", toggleLang);
    document.getElementById("btn-lang-quick")?.addEventListener("click", toggleLang);
    document.getElementById("btn-joy-mode").addEventListener("click", () => {
      joyFloating = !joyFloating; releaseJoystick();
      document.getElementById("btn-joy-mode").setAttribute("aria-pressed", String(joyFloating));
      applyLanguage();
    });
    document.getElementById("btn-calm").addEventListener("click", () => {
      calmMode = !calmMode;
      document.documentElement.setAttribute("data-calm-mode", String(calmMode));
      document.getElementById("btn-calm").setAttribute("aria-pressed", String(calmMode));
      applyLanguage();
    });
    document.getElementById("btn-sfx").addEventListener("click", () => {
      const m = AUDIO.setMuted(!AUDIO.isMuted());
      document.getElementById("btn-sfx").setAttribute("aria-pressed", String(!m));
      applyLanguage();
    });
    const toggleBgm = () => {
      AUDIO.arm();
      AUDIO.setBgmEnabled(!AUDIO.isBgmEnabled());
      applyLanguage();
    };
    document.getElementById("btn-bgm")?.addEventListener("click", toggleBgm);
    document.getElementById("btn-bgm-quick")?.addEventListener("click", toggleBgm);
    const cycleTrack = () => {
      if (typeof AUDIO.cycleBgmTrack === "function") AUDIO.cycleBgmTrack();
      applyLanguage();
      if (S && S.running) showAnnouncer(AUDIO.getBgmTrack() === 1 ? t("trackBattle") : t("trackCalm"));
    };
    document.getElementById("btn-track-quick")?.addEventListener("click", cycleTrack);
    document.getElementById("btn-track-pause")?.addEventListener("click", cycleTrack);
    document.getElementById("btn-pause").addEventListener("click", openPauseDialog);
    function renderSkillsGuide() {
      const list = document.getElementById("skills-guide-list");
      if (!list || !SKILL_GUIDE) return;
      list.innerHTML = SKILL_GUIDE.map(item => `
        <div class="skill-guide-card">
          <div class="skill-guide-head">
            <span class="skill-guide-title">${item.name[lang] || item.name.en}</span>
            <span class="skill-guide-meta">${item.key} · ${item.cost}</span>
          </div>
          <p class="skill-guide-desc">${item.desc[lang] || item.desc.en}</p>
        </div>
      `).join("");
    }
    renderSkillsGuideRef = renderSkillsGuide;
    const resumeIfNoModal = () => {
      if (!document.querySelector("dialog[open]")) AUDIO.setModalDucked(false);
      if (S && S.running && !S.ended && !document.querySelector("dialog[open]")) {
        S.paused = false;
        lastTs = performance.now();
        AUDIO.resume();
      }
    };
    ["shop-dialog", "skills-dialog", "lore-dialog", "pause-dialog"].forEach(id => {
      document.getElementById(id)?.addEventListener("close", resumeIfNoModal);
    });
    document.getElementById("btn-skills-guide")?.addEventListener("click", () => {
      renderSkillsGuide();
      const d = document.getElementById("skills-dialog");
      if (d && !d.open) {
        if (S && S.running && !S.ended) { S.paused = true; clearInputs(); AUDIO.suspend(); }
        d.showModal();
      }
    });
    document.getElementById("btn-close-skills")?.addEventListener("click", () => {
      const d = document.getElementById("skills-dialog");
      if (d && d.open) d.close();
    });
    const tipEl = document.getElementById("skill-tooltip");
    const canHoverFine = () => Boolean(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    if (tipEl && SKILL_GUIDE) {
      document.querySelectorAll("[data-skill-tip]").forEach(btn => {
        const id = btn.getAttribute("data-skill-tip");
        const entry = SKILL_GUIDE.find(x => x.id === id);
        if (!entry) return;
        btn.addEventListener("mouseenter", () => {
          if (!canHoverFine()) return;
          tipEl.textContent = `${entry.name[lang] || entry.name.en} (${entry.cost}) — ${entry.desc[lang] || entry.desc.en}`;
          tipEl.hidden = false;
        });
        btn.addEventListener("mouseleave", () => { tipEl.hidden = true; });
      });
    }
    document.getElementById("btn-zoom-quick")?.addEventListener("click", toggleCameraZoom);
    document.getElementById("btn-zoom-pause")?.addEventListener("click", toggleCameraZoom);
    document.getElementById("btn-lore").addEventListener("click", openLoreDialog);
    document.getElementById("btn-start-game").addEventListener("click", startNewMatch);
    document.getElementById("btn-resume-from-start")?.addEventListener("click", () => {
      restoreSetupSnapshot();
      const sd = document.getElementById("start-dialog");
      if (sd && sd.open) sd.close();
      resumeIfNoModal();
    });
    document.getElementById("start-dialog")?.addEventListener("cancel", (ev) => {
      if (!S || !S.running || S.ended) { ev.preventDefault(); return; }
      restoreSetupSnapshot();
      setTimeout(resumeIfNoModal, 0);
    });
    document.getElementById("btn-change-setup")?.addEventListener("click", openBattleSetupFromPause);
    document.getElementById("btn-end-change-setup")?.addEventListener("click", openBattleSetupFromPause);
    document.getElementById("btn-resume").addEventListener("click", resumeFromPause);
    document.getElementById("btn-restart").addEventListener("click", startNewMatch);
    document.getElementById("btn-play-again").addEventListener("click", startNewMatch);
    document.getElementById("btn-close-lore").addEventListener("click", () => {
      const dlg = document.getElementById("lore-dialog");
      if (dlg && dlg.open) dlg.close();
      AUDIO.setModalDucked(false);
      if (S && S.running && !S.ended) { S.paused = false; lastTs = performance.now(); }
    });

    /* Mouse basic attack merged into unified canvas pointerdown above */

    window.addEventListener("keydown", e => {
      if (e.isComposing || e.keyCode === 229) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const shopDlg = document.getElementById("shop-dialog");
      const pauseDlg = document.getElementById("pause-dialog");
      const anyModalOpen = Boolean(document.querySelector("dialog[open]"));

      if (e.code === "Escape" || e.code === "KeyM") {
        if (shopDlg && shopDlg.open) { closeShopDialog(); return; }
        const skillsDlg = document.getElementById("skills-dialog");
        if (skillsDlg && skillsDlg.open) { skillsDlg.close(); return; }
        const loreDlg = document.getElementById("lore-dialog");
        if (loreDlg && loreDlg.open) { loreDlg.close(); return; }
        if (S && S.running && !S.ended && !anyModalOpen) openPauseDialog();
        else if (pauseDlg && pauseDlg.open) resumeFromPause();
        return;
      }
      if (e.code === "KeyB") {
        if (shopDlg && shopDlg.open) closeShopDialog();
        else if (!anyModalOpen) openShopDialog();
        return;
      }
      if (anyModalOpen || !S || !S.running || S.paused) return;
      AUDIO.arm();
      KEYS.add(e.code);
      if (e.code === "Digit7" || e.code === "Numpad7" || e.code === "Space") { e.preventDefault(); castBasicAttack(); }
      else if (e.code === "Digit1" || e.code === "Numpad1") castSkill("recall", 0, 0);
      else if (e.code === "Digit2" || e.code === "Numpad2") castSkill("regen", 0, 0);
      else if (e.code === "Digit3" || e.code === "Numpad3") castSkill("spell", 0, 0);
      else if (e.code === "Digit8" || e.code === "Numpad8") castSkill("s1", 0, 0);
      else if (e.code === "Digit9" || e.code === "Numpad9") castSkill("s2", 0, 0);
      else if (e.code === "Digit0" || e.code === "Numpad0") castSkill("ult", 0, 0);
      else if (e.code === "KeyQ") triggerOverdrive();
      else if (e.code === "KeyX") toggleCameraZoom();
      else if (e.code === "KeyZ") setPartnerStance("guard");
      else if (e.code === "KeyC") setPartnerStance("push");
      else if (e.code === "KeyV") setPartnerStance("hunt");
      else if (e.code === "F9") {
        e.preventDefault();
        if (S && S.terrain) {
          S.terrain.debug = !S.terrain.debug;
          addPopup(S.kai.x, S.kai.y - 54, S.terrain.debug ? "Terrain Debug ON" : "Terrain Debug OFF", "#38bdf8");
        }
      }
      else if (/^F[1-6]$/.test(e.code)) { e.preventDefault(); useInventorySlot(parseInt(e.code.slice(1), 10) - 1); }
    });
    window.addEventListener("keyup", e => KEYS.delete(e.code));

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && S && S.running && !S.paused && !S.ended) openPauseDialog();
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        if (entries[0] && !entries[0].isIntersecting && S && S.running && !S.paused && !S.ended) openPauseDialog();
      }, { threshold: 0.05 });
      io.observe(canvas);
    }
  }

  function resize() {
    if (!canvas) return;
    const shell = document.getElementById("game-shell");
    if (shell) shell.classList.toggle("force-landscape", orientationMode === "landscape" && window.innerHeight > window.innerWidth);
    const isMobileViewport = Math.min(window.innerWidth, window.innerHeight) < 620;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.75 : 2);
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function init() {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
    miniCanvas = document.getElementById("minimap-canvas");
    miniCtx = miniCanvas.getContext("2d");

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      calmMode = true;
      document.documentElement.setAttribute("data-calm-mode", "true");
    }

    loadImages();
    S = createInitialState();
    resize();
    window.addEventListener("resize", resize);
    bindControls();
    [["btn-stance-guard", "guard"], ["btn-stance-push", "push"], ["btn-stance-hunt", "hunt"]].forEach(([id, st]) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => setPartnerStance(st));
    });
    applyLanguage();
    updateBattleSpellIcon();
    renderEquippedStrip();

    const startDlg = document.getElementById("start-dialog");
    if (startDlg && !startDlg.open) {
      startDlg.showModal();
      startDlg.scrollTop = 0;
      requestAnimationFrame(() => { startDlg.scrollTop = 0; });
    }

    lastTs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function toggleTerrainDebug() {
    if (!S || !S.terrain) return false;
    S.terrain.debug = !S.terrain.debug;
    return S.terrain.debug;
  }
  function getState() { return S; }
  function castUltDebug(key = "kai") {
    if (key === "kai") castSkill("ult", 1, 0);
    else showUltComicBanner(key);
  }
  function setPartnerStance(stance) {
    if (!S) return;
    const list = S.allyPartners || (S.allyPartner ? [S.allyPartner] : []);
    if (!list.length) return;
    if (stance === "guard" || stance === "push" || stance === "hunt") {
      list.forEach(ap => { if (ap) ap.stance = stance; });
      if (S.allyPartner) addPopup(S.allyPartner.x, S.allyPartner.y - 68, stance.toUpperCase(), "#5eead4");
      syncHud();
    }
  }
  function triggerClashDebug() {
    showUltComicBanner("kai");
    setTimeout(() => showUltComicBanner("void"), 120);
  }

  window.addEventListener("load", init);
  return { init, startNewMatch, openShopDialog, closeShopDialog, openPauseDialog, openBattleSetupFromPause, resumeFromPause, toggleTerrainDebug, getState, castUltDebug, triggerClashDebug, tryDetonateLotusMark, setPartnerStance, selectMap, toggleCameraZoom };
})();
