interface LocalizedText {
  en: string;
  zh: string;
  [lang: string]: string;
}

interface UltComicProfile {
  side: "left" | "right";
  imgKey: string;
  fallbackImgKey: string;
  color: string;
  accent: string;
  tag: LocalizedText;
  title: LocalizedText;
  actor: LocalizedText;
}

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.BANNERS = (function () {
  const ULT_COMIC_PROFILES: Record<string, UltComicProfile> = {
    kai: {
      side: "left",
      imgKey: "portraitKai",
      fallbackImgKey: "kai",
      color: "#10b981",
      accent: "#fde047",
      tag: { en: "ULTIMATE · KIND HEART", zh: "終極奧義 · 善心淨化" },
      title: { en: "Lotus Sanctuary Bloom!", zh: "蓮華淨土綻放！" },
      actor: { en: "Hero Kai", zh: "英雄凱 Hero Kai" }
    },
    void: {
      side: "right",
      imgKey: "portraitVoid",
      fallbackImgKey: "bugKing",
      color: "#a855f7",
      accent: "#e9d5ff",
      tag: { en: "VOID ULTIMATE", zh: "虛空終極奧義" },
      title: { en: "Abyssal Obsidian Slam!", zh: "黑曜深淵裂地斬！" },
      actor: { en: "6-Limb Void Bug King", zh: "六肢虛空蟲王" }
    },
    frost: {
      side: "right",
      imgKey: "portraitFrost",
      fallbackImgKey: "frostKing",
      color: "#38bdf8",
      accent: "#bae6fd",
      tag: { en: "GLACIAL ULTIMATE", zh: "冰霜終極奧義" },
      title: { en: "Cryo-Crystal Shatter!", zh: "冰晶碎裂斬！" },
      actor: { en: "Frost-Crystal Mantis King", zh: "冰晶螳螂王" }
    },
    clockwork: {
      side: "right",
      imgKey: "portraitClockwork",
      fallbackImgKey: "clockworkKing",
      color: "#10b981",
      accent: "#fbbf24",
      tag: { en: "BRASS ULTIMATE", zh: "黃銅終極奧義" },
      title: { en: "Chrono-Barrage Volley!", zh: "黃銅時鐘齊射！" },
      actor: { en: "Clockwork Brass Emperor", zh: "黃銅發條帝王" }
    },
    solar: {
      side: "right",
      imgKey: "portraitSolar",
      fallbackImgKey: "solarKing",
      color: "#f97316",
      accent: "#fde047",
      tag: { en: "SOLAR ULTIMATE", zh: "烈陽終極奧義" },
      title: { en: "Solar Flare Nova!", zh: "熾焰日珥爆！" },
      actor: { en: "Solar Ember Sovereign", zh: "烈陽熾焰霸主" }
    },
    sage: {
      side: "left",
      imgKey: "portraitSage",
      fallbackImgKey: "lotusSage",
      color: "#14b8a6",
      accent: "#fde047",
      tag: { en: "GUARDIAN ULTIMATE", zh: "守護終極奧義" },
      title: { en: "Grand Bodhi Sanctuary!", zh: "大菩提蓮竹結界！" },
      actor: { en: "Lotus Sage Lin", zh: "蓮竹行者·林" }
    },
    phantom: {
      side: "right",
      imgKey: "portraitPhantom",
      fallbackImgKey: "bugKingCaped",
      color: "#d946ef",
      accent: "#f5d0fe",
      tag: { en: "PHANTOM ULTIMATE", zh: "幻影終極奧義" },
      title: { en: "Amethyst Mire Nova!", zh: "紫晶幻境新星！" },
      actor: { en: "Abyssal Phantom Lord", zh: "紫晶幻影王" }
    },
    ironwood: {
      side: "left",
      imgKey: "portraitIronwood",
      fallbackImgKey: "ironwoodTank",
      color: "#d97706",
      accent: "#fde047",
      tag: { en: "VANGUARD ULTIMATE", zh: "先鋒終極奧義" },
      title: { en: "Ancient World-Tree Bastion!", zh: "古木巨樹壁壘！" },
      actor: { en: "Ironwood Vanguard", zh: "鐵木先鋒" }
    },
    sunpetal: {
      side: "left",
      imgKey: "portraitSunpetal",
      fallbackImgKey: "sunpetalArcher",
      color: "#f43f5e",
      accent: "#fde047",
      tag: { en: "RANGER ULTIMATE", zh: "射手終極奧義" },
      title: { en: "Dawnstar Arrow Rain!", zh: "晨星金箭雨！" },
      actor: { en: "Sunpetal Archer", zh: "日瓣射手" }
    },
    venom: {
      side: "right",
      imgKey: "portraitVenom",
      fallbackImgKey: "venomKing",
      color: "#84cc16",
      accent: "#ecfccb",
      tag: { en: "VENOM ULTIMATE", zh: "毒荊終極奧義" },
      title: { en: "Blightspore Maelstrom!", zh: "毒荊孢子風暴！" },
      actor: { en: "Venomthorn Stag Lord", zh: "毒荊鍬形王" }
    },
    storm: {
      side: "right",
      imgKey: "portraitStorm",
      fallbackImgKey: "stormKing",
      color: "#eab308",
      accent: "#fef08a",
      tag: { en: "TEMPEST ULTIMATE", zh: "雷翼終極奧義" },
      title: { en: "Tempest Volt Judgement!", zh: "雷翼天雷裁決！" },
      actor: { en: "Thunderwing Tempest King", zh: "雷翼風暴皇" }
    }
  };

  const BOSS_PORTRAIT_MAP: Record<string, string> = {
    frost: "portraitFrost",
    clockwork: "portraitClockwork",
    solar: "portraitSolar",
    void: "portraitVoid",
    phantom: "portraitPhantom",
    venom: "portraitVenom",
    storm: "portraitStorm",
    kai: "portraitKai",
    sage: "portraitSage",
    ironwood: "portraitIronwood",
    sunpetal: "portraitSunpetal"
  };

  function getEffectiveBannerSide(prof: UltComicProfile, ctx: any): "left" | "right" {
    const isVoidPlayer = Boolean(ctx && ctx.S && ctx.S.playerFaction === "void");
    if (!isVoidPlayer) return prof.side;
    return prof.side === "left" ? "right" : "left";
  }

  const bossBannerQueue: string[] = [];
  let bossBannerActive = false;
  let bossBannerTimer: ReturnType<typeof setTimeout> | null = null;

  const ultBannerQueue: string[] = [];
  let ultBannerActive = false;
  let ultActiveSide: "left" | "right" | null = null;
  let ultActiveKey: string | null = null;
  let ultBannerStartMs = 0;
  let ultBannerTimer: ReturnType<typeof setTimeout> | null = null;
  let clashBannerActive = false;
  let clashBannerTimer: ReturnType<typeof setTimeout> | null = null;
  let multiKillBannerTimer: ReturnType<typeof setTimeout> | null = null;
  const isCompactMobileViewport = () => typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) <= 500;
  function restartCssAnimation(el: HTMLElement): void {
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }

  function applyProfileToBanner(el: HTMLElement | null, porEl: HTMLElement | null, tagEl: HTMLElement | null, titleEl: HTMLElement | null, actorEl: HTMLElement | null, prof: UltComicProfile | undefined, sideClass: string, ASSETS: Record<string, string> | undefined, lang: string) {
    if (!el || !prof) return;
    const src = (ASSETS && (ASSETS[prof.imgKey] || ASSETS[prof.fallbackImgKey])) || "";
    if (porEl && src) porEl.style.backgroundImage = `url('${src}')`;
    if (tagEl) tagEl.textContent = prof.tag[lang] || prof.tag.en;
    if (titleEl) titleEl.textContent = prof.title[lang] || prof.title.en;
    if (actorEl) actorEl.textContent = prof.actor[lang] || prof.actor.en;
    el.classList.remove("from-left", "from-right");
    el.classList.add(sideClass);
    el.style.setProperty("--ult-color", prof.color);
    el.style.setProperty("--ult-accent", prof.accent);
    el.hidden = false;
    restartCssAnimation(el);
  }

  function hideClash() {
    const clashEl = document.getElementById("ult-comic-clash");
    const vsEl = document.getElementById("ult-vs-badge");
    if (clashEl) clashEl.hidden = true;
    if (vsEl) { vsEl.hidden = true; vsEl.classList.remove("is-coop"); }
    clashBannerActive = false;
    if (clashBannerTimer !== null) { clearTimeout(clashBannerTimer); clashBannerTimer = null; }
  }

  function flushBossIntroBanner(ctx: any) {
    const el = document.getElementById("boss-intro-banner");
    if (!el || bossBannerQueue.length === 0) {
      bossBannerActive = false;
      if (el) el.hidden = true;
      return;
    }
    const { PARALLEL_KINGS, ASSETS, lang } = ctx;
    const variantKey = bossBannerQueue.shift() || "";
    const pk = PARALLEL_KINGS && PARALLEL_KINGS[variantKey];
    if (!pk) { flushBossIntroBanner(ctx); return; }
    bossBannerActive = true;
    const por = document.getElementById("boss-intro-portrait");
    const realm = document.getElementById("boss-intro-realm");
    const name = document.getElementById("boss-intro-name");
    const pKey = BOSS_PORTRAIT_MAP[variantKey] || pk.imgKey;
    const src = (ASSETS && (ASSETS[pKey] || ASSETS[pk.imgKey])) || "";
    if (por && src) por.style.backgroundImage = `url('${src}')`;
    if (realm) realm.textContent = pk.universe[lang] || pk.universe.en;
    if (name) name.textContent = pk.name[lang] || pk.name.en;
    el.style.borderColor = pk.color;
    el.style.boxShadow = `0 12px 30px rgba(0,0,0,0.52), 0 0 22px ${pk.aura}`;
    el.hidden = false;
    restartCssAnimation(el);
    if (bossBannerTimer !== null) { clearTimeout(bossBannerTimer); bossBannerTimer = null; }
    bossBannerTimer = setTimeout(() => { flushBossIntroBanner(ctx); }, isCompactMobileViewport() ? 1200 : 1950);
  }

  function showBossIntroBanner(variantKey: string, ctx: any) {
    if (!ctx.PARALLEL_KINGS || !ctx.PARALLEL_KINGS[variantKey]) return;
    if (bossBannerQueue.length >= 2) bossBannerQueue.shift();
  bossBannerQueue.push(variantKey);
    if (!bossBannerActive) flushBossIntroBanner(ctx);
  }

  function triggerClashVisual(key: string, ctx: any, mode = "vs") {
    const prof = ULT_COMIC_PROFILES[key];
    const clashEl = document.getElementById("ult-comic-clash");
    const vsEl = document.getElementById("ult-vs-badge");
    if (!prof || !clashEl) return false;
    const isCoop = mode === "coop";
    const effSide = getEffectiveBannerSide(prof, ctx);
    const sideClass = isCoop ? "from-right" : (effSide === "left" ? "from-left" : "from-right");
    applyProfileToBanner(
      clashEl,
      document.getElementById("ult-clash-portrait"),
      document.getElementById("ult-clash-tag"),
      document.getElementById("ult-clash-title"),
      document.getElementById("ult-clash-actor"),
      prof,
      sideClass,
      ctx.ASSETS,
      ctx.lang
    );
    clashEl.classList.add("is-clash");
    const mainEl = document.getElementById("ult-comic-banner");
    if (mainEl) mainEl.classList.add("is-clash");
    if (vsEl) {
      vsEl.hidden = false;
      vsEl.classList.toggle("is-coop", isCoop);
      vsEl.textContent = isCoop ? ((ctx.t && ctx.t("coopBadge")) || "CO-OP!") : "VS";
      restartCssAnimation(vsEl);
    }
    clashBannerActive = true;
    if (ctx.AUDIO) ctx.AUDIO.sfx(isCoop ? "twin_ult" : "ult_clash");
    if (ctx.onClash) ctx.onClash(mode, key);
    const clashMs = 1850;
    if (clashBannerTimer !== null) { clearTimeout(clashBannerTimer); clashBannerTimer = null; }
    if (ultBannerTimer !== null) { clearTimeout(ultBannerTimer); ultBannerTimer = null; }
    clashBannerTimer = setTimeout(() => {
      hideClash();
      if (mainEl) mainEl.classList.remove("is-clash");
    }, clashMs);
    ultBannerTimer = setTimeout(() => {
      hideClash();
      flushUltComicBanner(ctx);
    }, clashMs + 60);
    return true;
  }

  function flushUltComicBanner(ctx: any) {
    const el = document.getElementById("ult-comic-banner");
    if (!el || ultBannerQueue.length === 0) {
      ultBannerActive = false;
      ultActiveSide = null;
      ultActiveKey = null;
      if (clashBannerActive) hideClash();
      if (el) { el.hidden = true; el.classList.remove("is-clash"); }
      return;
    }
    const key = ultBannerQueue.shift() || "";
    const prof = ULT_COMIC_PROFILES[key];
    if (!prof) { flushUltComicBanner(ctx); return; }
    const effSide = getEffectiveBannerSide(prof, ctx);
    ultBannerActive = true;
    ultActiveSide = effSide;
    ultActiveKey = key;
    ultBannerStartMs = Date.now();
    applyProfileToBanner(
      el,
      document.getElementById("ult-comic-portrait"),
      document.getElementById("ult-comic-tag"),
      document.getElementById("ult-comic-title"),
      document.getElementById("ult-comic-actor"),
      prof,
      effSide === "left" ? "from-left" : "from-right",
      ctx.ASSETS,
      ctx.lang
    );
    if (ctx.AUDIO) ctx.AUDIO.sfx("ult_cutin");
    if (ctx.onUltStart) ctx.onUltStart(key, prof);
    if (ultBannerTimer !== null) { clearTimeout(ultBannerTimer); ultBannerTimer = null; }
    ultBannerTimer = setTimeout(() => { flushUltComicBanner(ctx); }, 2000);
  }

  const PLAYABLE_ULT_ALIAS: Record<string, string> = {
    bug_king: "void",
    frost_king: "frost",
    clockwork_king: "clockwork",
    solar_king: "solar",
    phantom_king: "phantom",
    venom_king: "venom",
    storm_king: "storm"
  };

  function showUltComicBanner(profileKey: string, ctx: any) {
    const resolvedKey = PLAYABLE_ULT_ALIAS[profileKey] || profileKey;
    const prof = ULT_COMIC_PROFILES[resolvedKey];
    if (!prof) return;
    profileKey = resolvedKey;
    const effSide = getEffectiveBannerSide(prof, ctx);
    const elapsed = Date.now() - ultBannerStartMs;
    if (ultBannerActive && ultActiveSide && !clashBannerActive && elapsed < 1750) {
      if (effSide !== ultActiveSide) {
        if (triggerClashVisual(profileKey, ctx, "vs")) return;
      } else if (effSide === "left" && ultActiveSide === "left" && profileKey !== ultActiveKey) {
        if (triggerClashVisual(profileKey, ctx, "coop")) return;
      }
    }
    if (isCompactMobileViewport() && ultBannerQueue.length >= 1) {
      ultBannerQueue.splice(0, ultBannerQueue.length);
    } else if (ultBannerQueue.length >= 2) {
      ultBannerQueue.shift();
    }
    ultBannerQueue.push(profileKey);
    if (!ultBannerActive) flushUltComicBanner(ctx);
  }

  function triggerMultiKillFx(count: number, fxX: number, fxY: number, ctx: any, bonusXp?: number) {
    if (count < 2) return;
    const { S, lang, calmMode, AUDIO, addShockwave, spawnParticles, spawnButterfly } = ctx;
    const tier = Math.min(5, count);
    const el = document.getElementById("multikill-banner");
    const badge = document.getElementById("multikill-badge");
    const title = document.getElementById("multikill-title");
    const sub = document.getElementById("multikill-sub");
    const isVoidMk = Boolean(S && S.playerFaction === "void");
    const labels: Record<number, { badge: string; en: string; zh: string; subEn: string; subZh: string; col: string }> = isVoidMk
      ? {
          2: { badge: "2×", en: "DOUBLE CONQUEST!", zh: "雙重吞噬！", subEn: "Abyssal Swarm Surge", subZh: "深淵蟲潮連擊", col: "#c084fc" },
          3: { badge: "3×", en: "TRIPLE CONQUEST!", zh: "三重吞噬！", subEn: "Void Sovereign Tempest", subZh: "虛空霸主風暴", col: "#f43f5e" },
          4: { badge: "4×", en: "QUADRA CONQUEST!", zh: "四重吞噬！", subEn: "Eclipse Dominion Strike", subZh: "蝕月主宰降臨", col: "#e879f9" },
          5: { badge: `${count}×`, en: "PENTA VOID SOVEREIGN!", zh: "五連虛空皇者！", subEn: "Unstoppable Abyssal Reign", subZh: "無雙深淵統治", col: "#fbbf24" }
        }
      : {
          2: { badge: "2×", en: "DOUBLE PURIFICATION!", zh: "雙重淨化！", subEn: "Kind Heart Chain Surge", subZh: "善心連擊共鳴", col: "#34d399" },
          3: { badge: "3×", en: "TRIPLE PURIFICATION!", zh: "三重淨化！", subEn: "Sanctuary Lotus Tempest", subZh: "淨土蓮華風暴", col: "#fbbf24" },
          4: { badge: "4×", en: "QUADRA PURIFICATION!", zh: "四重淨化！", subEn: "Radiant Fourfold Bloom", subZh: "四方蓮華綻放", col: "#f472b6" },
          5: { badge: `${count}×`, en: "PENTA SANCTUARY LEGEND!", zh: "五連淨土傳奇！", subEn: "Unstoppable Compassionate Radiance", subZh: "無雙慈悲光輝", col: "#fde047" }
        };
    const meta = labels[tier];
    if (el) {
      el.classList.remove("tier-2", "tier-3", "tier-4", "tier-5");
      el.classList.add(`tier-${tier}`);
      if (badge) badge.textContent = meta.badge;
      if (title) title.textContent = lang === "zh" ? meta.zh : meta.en;
      if (sub) {
        const baseSub = lang === "zh" ? meta.subZh : meta.subEn;
        sub.textContent = (typeof bonusXp === "number" && bonusXp > 0) ? `${baseSub} · +${bonusXp} XP` : baseSub;
      }
      el.hidden = false;
      restartCssAnimation(el);
      if (multiKillBannerTimer !== null) { clearTimeout(multiKillBannerTimer); multiKillBannerTimer = null; }
      multiKillBannerTimer = setTimeout(() => { el.hidden = true; }, 2400);
    }
    if (AUDIO) AUDIO.sfx(`multikill_${tier}`);
    for (let r = 0; r < tier; r++) {
      if (addShockwave) addShockwave(fxX, fxY, 170 + r * 68, r % 2 === 0 ? meta.col : "#fde047");
    }
    if (spawnParticles) {
      spawnParticles(fxX, fxY, meta.col, 16 + tier * 9);
      spawnParticles(fxX, fxY, "#fde047", 12 + tier * 6);
    }
    if (spawnButterfly) {
      for (let b = 0; b < 4 + tier * 3; b++) spawnButterfly(fxX, fxY);
    }
    if (!calmMode && S && S.camera) {
      S.camera.shake = Math.max(S.camera.shake || 0, 5 + tier * 2.4);
      S.multiKillFlash = Math.min(0.72, 0.25 + tier * 0.10);
      S.multiKillFlashCol = meta.col;
    }
  }

  function resetBanners() {
    bossBannerQueue.length = 0;
    ultBannerQueue.length = 0;
    bossBannerActive = false;
    ultBannerActive = false;
    ultActiveSide = null;
    ultActiveKey = null;
    ultBannerStartMs = 0;
    if (bossBannerTimer !== null) { clearTimeout(bossBannerTimer); bossBannerTimer = null; }
    if (ultBannerTimer !== null) { clearTimeout(ultBannerTimer); ultBannerTimer = null; }
    if (multiKillBannerTimer !== null) { clearTimeout(multiKillBannerTimer); multiKillBannerTimer = null; }
    hideClash();
    ["boss-intro-banner", "ult-comic-banner", "ult-comic-clash", "ult-vs-badge", "multikill-banner"].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.hidden = true; el.classList.remove("is-clash"); }
    });
  }

  return {
    ULT_COMIC_PROFILES,
    BOSS_PORTRAIT_MAP,
    showBossIntroBanner,
    showUltComicBanner,
    triggerMultiKillFx,
    resetBanners
  };
})();

export {};
