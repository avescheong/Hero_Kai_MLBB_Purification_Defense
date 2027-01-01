/**
 * Start-Menu Lobby Pickers & HUD Loadout/Spell Icon Sync (v8.61.0)
 * Extracted from src/legacy/engine.ts for cleaner UI modularity.
 */
import {
  S1_LOADOUT_SKILLS,
  S2_LOADOUT_SKILLS,
  getS1LoadoutMeta,
  getS2LoadoutMeta,
} from "./loadoutSkills";
import { isVoidFactionHero } from "./worldFactory";

export interface LobbyPickersDeps {
  ASSETS: Record<string, string>;
  MAPS: Record<string, any>;
  DIFFICULTIES: any[];
  MATCH_MODES: any[];
  STATUS_SKILLS: any[];
  BATTLE_SPELLS: any[];
  getWorld: () => any;
  getLang: () => string;
  t: (key: string) => string;
  escapeHtml: (s: string) => string;
  iconBgPos: (col: number, row: number) => string;
  getSelectedHeroKey: () => string;
  getSelectedDiffId: () => string;
  setSelectedDiffId: (id: string) => void;
  getSelectedMapId: () => string;
  selectMap: (id: string) => void;
  getSelectedMatchMode: () => string;
  setSelectedMatchMode: (id: string) => void;
  getSelectedStatusSkillId: () => string;
  setSelectedStatusSkillId: (id: string) => void;
  getSelectedS1SkillId: () => string;
  setSelectedS1SkillId: (id: string) => void;
  getSelectedS2SkillId: () => string;
  setSelectedS2SkillId: (id: string) => void;
  getSelectedSpellId: () => string;
  setSelectedSpellId: (id: string) => void;
  PLAYABLE_HEROES?: Record<string, any>;
  onLoadoutChanged?: () => void;
}

export function atlas3x2BgPos(col: number, row: number): string {
  const xPct = col === 0 ? "0%" : (col === 1 ? "50%" : "100%");
  const yPct = row === 0 ? "0%" : "100%";
  return `${xPct} ${yPct}`;
}

export function createLobbyPickers(deps: LobbyPickersDeps) {
  const {
    ASSETS,
    MAPS,
    DIFFICULTIES,
    MATCH_MODES,
    STATUS_SKILLS,
    BATTLE_SPELLS,
    t,
    escapeHtml,
    iconBgPos,
    selectMap,
  } = deps;

  function renderDiffPicker() {
    const row = document.getElementById("diff-row");
    if (!row) return;
    const lang = deps.getLang();
    const selectedDiffId = deps.getSelectedDiffId();
    row.innerHTML = "";
    DIFFICULTIES.forEach((d: any) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.textContent = d.label[lang];
      btn.setAttribute("aria-pressed", String(d.id === selectedDiffId));
      btn.addEventListener("click", () => {
        deps.setSelectedDiffId(d.id);
        renderDiffPicker();
      });
      row.appendChild(btn);
    });
  }

  function syncStartButtonLabel() {
    const startBtn = document.getElementById("btn-start-game");
    if (!startBtn) return;
    const lang = deps.getLang();
    const selectedMapId = deps.getSelectedMapId();
    const WORLD = deps.getWorld();
    const isVoidPick = isVoidFactionHero(deps.getSelectedHeroKey());
    const mapDef = (MAPS && MAPS[selectedMapId]) || WORLD;
    const rawLabel = String((mapDef && mapDef.label && (mapDef.label[lang] || mapDef.label.en)) || "");
    const shortName = rawLabel.split("·")[0].trim() || rawLabel || (lang === "zh" ? "皇家大道" : "Royal Causeway");
    if (isVoidPick) {
      startBtn.textContent = lang === "zh" ? `統領虛空裂隙 · ${shortName}` : `Command Void Rift · ${shortName}`;
      return;
    }
    if (selectedMapId === "royal_causeway_modular" || !WORLD || !WORLD.label) {
      startBtn.textContent = t("enterBtn");
      return;
    }
    startBtn.textContent = lang === "zh" ? `進入${shortName}` : `Enter ${shortName}`;
  }

  function renderMapPicker() {
    const row = document.getElementById("map-row");
    if (!row || !MAPS) return;
    const lang = deps.getLang();
    const selectedMapId = deps.getSelectedMapId();
    row.innerHTML = "";
    const themeMap: Record<string, string> = {
      royal_causeway_modular: "royal",
      sanctuary_valley_modular: "sylvan",
      luminous_mire_modular: "mire",
      sakura_shrine_modular: "sakura",
    };
    (Object.values(MAPS) as any[]).forEach((mp) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn map-card-btn";
      btn.dataset.mapTheme = themeMap[mp.id] || "royal";
      const fullLabel = String(mp.label[lang] || mp.label.en || "");
      const parts = fullLabel.split("·").map((s) => s.trim());
      const titleHtml = `<span class="map-card-title">${escapeHtml(parts[0] || fullLabel)}</span>` +
        (parts[1] ? `<span class="map-card-sub">${escapeHtml(parts[1])}</span>` : "");
      let tagsHtml = "";
      if (mp.modularBadge) {
        tagsHtml += `<span class="map-badge">${escapeHtml(mp.modularBadge[lang] || mp.modularBadge.en)}</span>`;
      }
      if (mp.aiAdvantage && mp.aiAdvantage.enabled && mp.aiAdvantage.badge) {
        tagsHtml += `<span class="map-badge map-badge--adv">${escapeHtml(mp.aiAdvantage.badge[lang] || mp.aiAdvantage.badge.en)}</span>`;
      }
      btn.innerHTML = `<span class="map-card-copy">${titleHtml}</span>${tagsHtml ? `<span class="map-card-tags">${tagsHtml}</span>` : ""}`;
      btn.setAttribute("aria-pressed", String(mp.id === selectedMapId));
      btn.addEventListener("click", () => {
        selectMap(mp.id);
        renderMapPicker();
      });
      row.appendChild(btn);
    });
  }

  function renderModePicker() {
    const row = document.getElementById("mode-row");
    if (!row) return;
    const lang = deps.getLang();
    const selectedMatchMode = deps.getSelectedMatchMode();
    row.innerHTML = "";
    MATCH_MODES.forEach((m: any) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn";
      btn.dataset.modeId = m.id;
      btn.textContent = m.label[lang];
      btn.setAttribute("aria-pressed", String(m.id === selectedMatchMode));
      btn.addEventListener("click", () => {
        deps.setSelectedMatchMode(m.id);
        if (m.id === "3v5_vanguard" || m.id === "4v5_sanctuary" || m.id === "2v7_swarm" || m.id === "4v7_omega") {
          selectMap("sanctuary_valley_modular");
          renderMapPicker();
        }
        renderModePicker();
        deps.onLoadoutChanged?.();
      });
      row.appendChild(btn);
    });
  }

  function renderStatusSkillPicker() {
    const grid = document.getElementById("status-skill-grid");
    if (!grid || !STATUS_SKILLS) return;
    const lang = deps.getLang();
    const selectedStatusSkillId = deps.getSelectedStatusSkillId();
    grid.innerHTML = "";
    STATUS_SKILLS.forEach((sk: any) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedStatusSkillId));
      const stIconStyle = sk.iconUrl
        ? `background-image:url('${escapeHtml(sk.iconUrl)}');background-size:cover;background-position:center`
        : `background-image:url('${ASSETS.skills}');background-position:${iconBgPos(sk.col, sk.row)}`;
      card.innerHTML = `<span class="s-icon s-icon--art" style="${stIconStyle}"></span><span class="spell-card-body"><span class="spell-card-head"><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span class="spell-meta-pill">0 MP · ${sk.cd}s</span></span><span class="spell-card-desc">${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        deps.setSelectedStatusSkillId(sk.id);
        try { localStorage.setItem("kai_mlbb_status_skill", sk.id); } catch (_) {}
        renderStatusSkillPicker();
        updateStatusSkillIcon();
        deps.onLoadoutChanged?.();
      });
      grid.appendChild(card);
    });
  }

  function updateStatusSkillIcon() {
    if (!STATUS_SKILLS || !STATUS_SKILLS.length) return;
    const lang = deps.getLang();
    const selectedStatusSkillId = deps.getSelectedStatusSkillId();
    const sk = STATUS_SKILLS.find((s: any) => s.id === selectedStatusSkillId) || STATUS_SKILLS[0];
    const el = document.getElementById("icon-recall");
    if (el) {
      if (sk.iconUrl) {
        el.style.backgroundImage = `url('${sk.iconUrl}')`;
        el.style.backgroundSize = "cover";
        el.style.backgroundPosition = "center";
      } else {
        el.style.backgroundImage = `url('${ASSETS.skills}')`;
        el.style.backgroundSize = "";
        el.style.backgroundPosition = iconBgPos(sk.col, sk.row);
      }
    }
    const btn = document.getElementById("btn-recall");
    if (btn) {
      const tag = btn.querySelector(".btn-tag");
      if (tag) tag.textContent = sk.tag[lang] || sk.tag.en;
      const lbl = `${sk.name[lang] || sk.name.en} (0 MP · ${sk.cd}s CD)`;
      btn.setAttribute("aria-label", lbl);
      btn.setAttribute("title", lbl);
    }
  }

  function renderS1LoadoutPicker() {
    const grid = document.getElementById("s1-loadout-grid");
    if (!grid) return;
    const lang = deps.getLang();
    const selectedS1SkillId = deps.getSelectedS1SkillId();
    grid.innerHTML = "";
    S1_LOADOUT_SKILLS.forEach((sk) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedS1SkillId));
      const heroObj = deps.PLAYABLE_HEROES?.[deps.getSelectedHeroKey()];
      const heroPortrait = (heroObj && ASSETS[heroObj.portraitKey]) || ASSETS.portraitKai;
      const iconHtml = sk.id === "default" && heroPortrait
        ? `<span class="s-icon s-icon--art s-icon--native" style="background-image:url('${escapeHtml(heroPortrait)}');background-size:cover;background-position:center"></span>`
        : sk.iconUrl
          ? `<span class="s-icon s-icon--art" style="background-image:url('${escapeHtml(sk.iconUrl)}');background-size:cover;background-position:center"></span>`
          : typeof sk.atlasCol === "number" && typeof sk.atlasRow === "number"
            ? `<span class="s-icon loadout-icon-3x2" style="background-image:url('${ASSETS.skillLabIconsAtlas}');background-position:${atlas3x2BgPos(sk.atlasCol, sk.atlasRow)}"></span>`
            : `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(0, 0)}"></span>`;
      card.innerHTML = `${iconHtml}<span class="spell-card-body"><span class="spell-card-head"><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span class="spell-meta-pill">${sk.mpCost} MP · ${sk.cd}s</span></span><span class="spell-card-desc">${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        deps.setSelectedS1SkillId(sk.id);
        try { localStorage.setItem("kai_mlbb_s1_loadout", sk.id); } catch (_) {}
        renderS1LoadoutPicker();
        updateLoadoutSkillIcons();
        deps.onLoadoutChanged?.();
      });
      grid.appendChild(card);
    });
  }

  function renderS2LoadoutPicker() {
    const grid = document.getElementById("s2-loadout-grid");
    if (!grid) return;
    const lang = deps.getLang();
    const selectedS2SkillId = deps.getSelectedS2SkillId();
    grid.innerHTML = "";
    S2_LOADOUT_SKILLS.forEach((sk) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sk.id === selectedS2SkillId));
      const isVoidPick = isVoidFactionHero(deps.getSelectedHeroKey());
      const heroObj = deps.PLAYABLE_HEROES?.[deps.getSelectedHeroKey()];
      const heroPortrait = (heroObj && ASSETS[heroObj.portraitKey]) || ASSETS.portraitKai;
      const resolvedIcon = isVoidPick && sk.voidIconUrl ? sk.voidIconUrl : sk.iconUrl;
      const iconHtml = sk.id === "default" && heroPortrait
        ? `<span class="s-icon s-icon--art s-icon--native" style="background-image:url('${escapeHtml(heroPortrait)}');background-size:cover;background-position:center"></span>`
        : resolvedIcon
          ? `<span class="s-icon s-icon--art" style="background-image:url('${escapeHtml(resolvedIcon)}');background-size:cover;background-position:center"></span>`
          : typeof sk.atlasCol === "number" && typeof sk.atlasRow === "number"
            ? `<span class="s-icon loadout-icon-3x2" style="background-image:url('${ASSETS.skillLabIconsAtlas}');background-position:${atlas3x2BgPos(sk.atlasCol, sk.atlasRow)}"></span>`
            : `<span class="s-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(1, 0)}"></span>`;
      card.innerHTML = `${iconHtml}<span class="spell-card-body"><span class="spell-card-head"><strong>${escapeHtml(sk.name[lang] || sk.name.en)}</strong><span class="spell-meta-pill">${sk.mpCost} MP · ${sk.cd}s</span></span><span class="spell-card-desc">${escapeHtml(sk.desc[lang] || sk.desc.en)}</span></span>`;
      card.addEventListener("click", () => {
        deps.setSelectedS2SkillId(sk.id);
        try { localStorage.setItem("kai_mlbb_s2_loadout", sk.id); } catch (_) {}
        renderS2LoadoutPicker();
        updateLoadoutSkillIcons();
        deps.onLoadoutChanged?.();
      });
      grid.appendChild(card);
    });
  }

  function updateLoadoutSkillIcons() {
    const lang = deps.getLang();
    const s1 = getS1LoadoutMeta(deps.getSelectedS1SkillId());
    const s1Icon = document.getElementById("icon-s1");
    const s1Btn = document.getElementById("btn-s1");
    if (s1Icon) {
      if (s1.id !== "default" && s1.iconUrl) {
        s1Icon.classList.remove("loadout-icon-3x2");
        s1Icon.style.backgroundImage = `url('${s1.iconUrl}')`;
        s1Icon.style.backgroundSize = "cover";
        s1Icon.style.backgroundPosition = "center";
      } else if (s1.id !== "default" && typeof s1.atlasCol === "number" && typeof s1.atlasRow === "number") {
        s1Icon.classList.add("loadout-icon-3x2");
        s1Icon.style.backgroundImage = `url('${ASSETS.skillLabIconsAtlas}')`;
        s1Icon.style.backgroundSize = "";
        s1Icon.style.backgroundPosition = atlas3x2BgPos(s1.atlasCol, s1.atlasRow);
      } else {
        s1Icon.classList.remove("loadout-icon-3x2");
        s1Icon.style.backgroundImage = `url('${ASSETS.skills}')`;
        s1Icon.style.backgroundSize = "";
        s1Icon.style.backgroundPosition = iconBgPos(0, 0);
      }
    }
    if (s1Btn) {
      const tag = s1Btn.querySelector(".btn-tag");
      if (tag) tag.textContent = s1.id !== "default" ? (s1.tag[lang] || s1.tag.en) : deps.t("tagS1");
      const mpEl = document.getElementById("mp-s1");
      if (mpEl) mpEl.textContent = String(s1.mpCost);
      s1Btn.setAttribute("aria-label", `${s1.name[lang] || s1.name.en} (${s1.mpCost} MP)`);
    }

    const s2 = getS2LoadoutMeta(deps.getSelectedS2SkillId());
    const s2Icon = document.getElementById("icon-s2");
    const s2Btn = document.getElementById("btn-s2");
    if (s2Icon) {
      const s2HudIcon = isVoidFactionHero(deps.getSelectedHeroKey()) && s2.voidIconUrl ? s2.voidIconUrl : s2.iconUrl;
      if (s2.id !== "default" && s2HudIcon) {
        s2Icon.classList.remove("loadout-icon-3x2");
        s2Icon.style.backgroundImage = `url('${s2HudIcon}')`;
        s2Icon.style.backgroundSize = "cover";
        s2Icon.style.backgroundPosition = "center";
      } else if (s2.id !== "default" && typeof s2.atlasCol === "number" && typeof s2.atlasRow === "number") {
        s2Icon.classList.add("loadout-icon-3x2");
        s2Icon.style.backgroundImage = `url('${ASSETS.skillLabIconsAtlas}')`;
        s2Icon.style.backgroundSize = "";
        s2Icon.style.backgroundPosition = atlas3x2BgPos(s2.atlasCol, s2.atlasRow);
      } else {
        s2Icon.classList.remove("loadout-icon-3x2");
        s2Icon.style.backgroundImage = `url('${ASSETS.skills}')`;
        s2Icon.style.backgroundSize = "";
        s2Icon.style.backgroundPosition = iconBgPos(1, 0);
      }
    }
    if (s2Btn) {
      const tag = s2Btn.querySelector(".btn-tag");
      if (tag) tag.textContent = s2.id !== "default" ? (s2.tag[lang] || s2.tag.en) : deps.t("tagS2");
      const mpEl = document.getElementById("mp-s2");
      if (mpEl) mpEl.textContent = String(s2.mpCost);
      s2Btn.setAttribute("aria-label", `${s2.name[lang] || s2.name.en} (${s2.mpCost} MP)`);
    }
  }

  function renderSpellPicker() {
    const grid = document.getElementById("spell-grid");
    if (!grid) return;
    const lang = deps.getLang();
    const selectedSpellId = deps.getSelectedSpellId();
    grid.innerHTML = "";
    BATTLE_SPELLS.forEach((sp: any) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "spell-card";
      card.setAttribute("aria-pressed", String(sp.id === selectedSpellId));
      const spIconStyle = sp.iconUrl
        ? `background-image:url('${escapeHtml(sp.iconUrl)}');background-size:cover;background-position:center`
        : `background-image:url('${ASSETS.skills}');background-position:${iconBgPos(sp.col, sp.row)}`;
      card.innerHTML = `<span class="s-icon s-icon--art" style="${spIconStyle}"></span><span class="spell-card-body"><span class="spell-card-head"><strong>${escapeHtml(sp.name[lang])}</strong><span class="spell-meta-pill">${sp.mpCost || 35} MP · ${sp.cd}s</span></span><span class="spell-card-desc">${escapeHtml(sp.desc[lang])}</span></span>`;
      card.addEventListener("click", () => {
        deps.setSelectedSpellId(sp.id);
        try { localStorage.setItem("kai_mlbb_battle_spell", sp.id); } catch (_) {}
        renderSpellPicker();
        updateBattleSpellIcon();
        deps.onLoadoutChanged?.();
      });
      grid.appendChild(card);
    });
  }

  function updateBattleSpellIcon() {
    const lang = deps.getLang();
    const selectedSpellId = deps.getSelectedSpellId();
    const sp = BATTLE_SPELLS.find((s: any) => s.id === selectedSpellId) || BATTLE_SPELLS[0];
    const el = document.getElementById("icon-spell");
    if (el) {
      if (sp.iconUrl) {
        el.style.backgroundImage = `url('${sp.iconUrl}')`;
        el.style.backgroundSize = "cover";
        el.style.backgroundPosition = "center";
      } else {
        el.style.backgroundImage = `url('${ASSETS.skills}')`;
        el.style.backgroundSize = "";
        el.style.backgroundPosition = iconBgPos(sp.col, sp.row);
      }
    }
    const mpEl = document.getElementById("mp-spell");
    if (mpEl) mpEl.textContent = String(typeof sp.mpCost === "number" ? sp.mpCost : 35);
    const btn = document.getElementById("btn-spell");
    if (btn) {
      const tag = btn.querySelector(".btn-tag");
      if (tag) tag.textContent = sp.id === "portal_recall" ? (lang === "zh" ? "傳送" : "Portal") : t("tagSpell");
      btn.setAttribute("aria-label", `${sp.name[lang] || sp.name.en} (${sp.mpCost || 35} MP)`);
    }
  }

  return {
    renderDiffPicker,
    syncStartButtonLabel,
    renderMapPicker,
    renderModePicker,
    renderStatusSkillPicker,
    updateStatusSkillIcon,
    renderS1LoadoutPicker,
    renderS2LoadoutPicker,
    updateLoadoutSkillIcons,
    renderSpellPicker,
    updateBattleSpellIcon,
  };
}
