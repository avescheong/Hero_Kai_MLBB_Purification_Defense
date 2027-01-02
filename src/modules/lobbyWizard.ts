/**
 * Guided 4-Step Battle Setup Wizard & Skill Loadout Workbench (v8.62.0)
 * Keeps all legacy DOM IDs intact while guiding players cleanly:
 *   Step 1: Grand Faction Stage (Sanctuary Heroes vs Void Bug Kings)
 *   Step 2: Champion, Solo/Companion Squad Toggle & Locked Signature Ult Preview
 *   Step 3: Tiered Skill Loadout (Tier 1 S1 · Tier 2 S2 · Tier 3 Spell & Status Hex) + Live Dock
 *   Step 4: Arena Map, Difficulty & Collapsible Advanced Rules Drawer
 */
import { isVoidFactionHero } from "./worldFactory";
import { getS1LoadoutMeta, getS2LoadoutMeta } from "./loadoutSkills";

export interface LobbyWizardDeps {
  ASSETS: Record<string, string>;
  PLAYABLE_HEROES: Record<string, any>;
  STATUS_SKILLS: any[];
  BATTLE_SPELLS: any[];
  getLang: () => string;
  getSelectedHeroKey: () => string;
  getSelectedMatchMode: () => string;
  setSelectedMatchMode: (id: string) => void;
  getSelectedS1SkillId: () => string;
  getSelectedS2SkillId: () => string;
  getSelectedStatusSkillId: () => string;
  getSelectedSpellId: () => string;
  renderModePicker: () => void;
  renderHeroPartnerPickers: () => void;
  escapeHtml: (s: string) => string;
}

export type WizardStep = 1 | 2 | 3 | 4;
export type SkillTierTab = "t1" | "t2" | "t3";

const HERO_ULT_SIGNATURE_INFO: Record<string, { en: { name: string; desc: string }; zh: { name: string; desc: string } }> = {
  kai: {
    en: { name: "Kind Heart Sanctuary", desc: "Massive golden lotus purification shockwave that heals allies and shatters dark shields." },
    zh: { name: "慈心聖境", desc: "釋放巨型金蓮淨化衝擊波，治療友軍並擊碎虛空護盾。" },
  },
  sage: {
    en: { name: "Celestial Lotus Cascade", desc: "Calls down radiant lotus pillars that cleanse debuffs, restore HP, and root nearby foes." },
    zh: { name: "天蓮淨華陣", desc: "召喚聖光蓮柱淨化負面狀態、回復生命並定身敵軍。" },
  },
  ironwood: {
    en: { name: "Tectonic Bastion Slam", desc: "Leaps and shatters the earth into jagged bastion plates, knocking up and stunning enemies." },
    zh: { name: "磐石裂地猛擊", desc: "躍起震裂大地形成堡壘岩板，擊飛並暈眩周圍敵軍。" },
  },
  sunpetal: {
    en: { name: "Grand Crimson Arrow-Rain", desc: "Unleashes a sweeping crimson solar volley with red thunder strikes across the lane." },
    zh: { name: "赤陽箭雨天雷", desc: "降下覆蓋戰線的赤陽箭雨與紅雷轟擊，貫穿敵陣。" },
  },
  bug_king: {
    en: { name: "Abyssal Swarm Cataclysm", desc: "Leaps into a devastating 6-limb void slam that fractures the ground with abyssal energy." },
    zh: { name: "深淵蟲潮天劫", desc: "六肢蟲王高躍重擊大地，引爆深淵裂隙重創敵陣。" },
  },
  frost: {
    en: { name: "Permafrost Crown Shatter", desc: "Freezes the arena in glacial crystals and detonates a high-damage frost nova." },
    zh: { name: "永凍王冠碎冰", desc: "以極寒冰晶凍結戰場並引爆高傷冰霜新星。" },
  },
  clockwork: {
    en: { name: "Chrono-Gear Overclock", desc: "Warps time around the battlefield, slowing enemies while accelerating void volleys." },
    zh: { name: "時輪超頻領域", desc: "扭曲戰場時間流速，遲緩敵軍並加速虛空齊射。" },
  },
  venom: {
    en: { name: "Blight Spore Dominion", desc: "Blankets the lane in corrosive venom clouds that melt armor and suppress healing." },
    zh: { name: "腐毒孢子領域", desc: "以腐蝕毒霧籠罩戰線，融解護甲並壓制敵方回復。" },
  },
  storm: {
    en: { name: "Tempest Spire Overdrive", desc: "Summons cascading violet-gold storm bolts that chain across every nearby sanctuary unit." },
    zh: { name: "雷暴尖塔超載", desc: "召喚連鎖紫金天雷，橫掃周圍所有聖殿單位。" },
  },
  solar: {
    en: { name: "Eclipse Flare Supernova", desc: "Detonates a scorching dark-sun flare that burns enemies and ignites the lane." },
    zh: { name: "蝕日耀斑超新星", desc: "引爆炙熱黑日耀斑，灼燒敵軍並點燃整條戰線。" },
  },
  phantom: {
    en: { name: "Mirage Veil Execution", desc: "Phases through shadows to unleash rapid phantom strikes with lethal bleed." },
    zh: { name: "幻影帷幕處決", desc: "穿梭暗影發動高速幻影連斬，附加致命流血。" },
  },
};

export function createLobbyWizard(deps: LobbyWizardDeps) {
  let currentStep: WizardStep = 1;
  let currentSkillTab: SkillTierTab = "t1";

  function getSquadStyle(): "solo" | "companion" {
    return deps.getSelectedMatchMode().startsWith("1v") ? "solo" : "companion";
  }

  function syncFactionTheme() {
    const dlg = document.getElementById("start-dialog");
    if (!dlg) return;
    const isVoid = isVoidFactionHero(deps.getSelectedHeroKey());
    dlg.setAttribute("data-faction", isVoid ? "void" : "hero");
  }

  function syncStepPanels() {
    const dlg = document.getElementById("start-dialog");
    if (dlg) dlg.setAttribute("data-wizard-step", String(currentStep));

    document.querySelectorAll<HTMLElement>(".wizard-step-panel").forEach((panel) => {
      const stepNum = Number(panel.dataset.step || "1");
      panel.hidden = stepNum !== currentStep;
    });

    document.querySelectorAll<HTMLButtonElement>("#lobby-stepper .wizard-step-btn").forEach((btn) => {
      const stepNum = Number(btn.dataset.step || "1");
      const active = stepNum === currentStep;
      btn.setAttribute("aria-selected", String(active));
      btn.setAttribute("aria-current", active ? "step" : "false");
      btn.classList.toggle("is-active", active);
      btn.classList.toggle("is-done", stepNum < currentStep);
      const lblEl = btn.querySelector(".step-lbl");
      if (lblEl) {
        const stepLabels: Record<number, { en: string; zh: string }> = {
          1: { en: "Faction", zh: "陣營" },
          2: { en: "Champion", zh: "英雄" },
          3: { en: "Skills", zh: "技能" },
          4: { en: "Arena", zh: "戰場" },
        };
        const sl = stepLabels[stepNum];
        if (sl) lblEl.textContent = deps.getLang() === "zh" ? sl.zh : sl.en;
      }
    });

    const prevBtn = document.getElementById("btn-wizard-prev") as HTMLButtonElement | null;
    const nextBtn = document.getElementById("btn-wizard-next") as HTMLButtonElement | null;
    const startBtn = document.getElementById("btn-start-game") as HTMLButtonElement | null;
    const lang = deps.getLang();
    if (startBtn) {
      startBtn.hidden = currentStep !== 4;
    }
    if (prevBtn) {
      prevBtn.hidden = currentStep === 1;
      prevBtn.textContent = lang === "zh" ? "← 上一步" : "← Back";
    }
    if (nextBtn) {
      nextBtn.hidden = currentStep === 4;
      const nextLabels: Record<WizardStep, { en: string; zh: string }> = {
        1: { en: "Next: Champion →", zh: "下一步：選擇英雄 →" },
        2: { en: "Next: Skills →", zh: "下一步：技能配置 →" },
        3: { en: "Next: Arena →", zh: "下一步：戰場規則 →" },
        4: { en: "Next →", zh: "下一步 →" },
      };
      nextBtn.textContent = nextLabels[currentStep][lang === "zh" ? "zh" : "en"];
    }
  }

  function syncSkillTierTabs() {
    document.querySelectorAll<HTMLButtonElement>("#skill-tier-tabs .skill-tier-tab").forEach((btn) => {
      const tab = (btn.dataset.tierTab || "t1") as SkillTierTab;
      const active = tab === currentSkillTab;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("is-active", active);
      const tabLabels: Record<SkillTierTab, { en: string; zh: string }> = {
        t1: { en: "Tier 1 · Active (8)", zh: "一階 · 主動技 (8)" },
        t2: { en: "Tier 2 · Core (9)", zh: "二階 · 核心技 (9)" },
        t3: { en: "Tier 3 · Spell & Hex (3 / 1)", zh: "三階 · 戰技與狀態 (3 / 1)" },
      };
      if (tabLabels[tab]) btn.textContent = deps.getLang() === "zh" ? tabLabels[tab].zh : tabLabels[tab].en;
    });
    document.querySelectorAll<HTMLElement>(".skill-tier-pane").forEach((pane) => {
      pane.hidden = pane.dataset.tierPane !== currentSkillTab;
    });
  }

  function syncSquadStyleUI() {
    const style = getSquadStyle();
    const isSolo = style === "solo";
    const lang = deps.getLang();

    document.querySelectorAll<HTMLButtonElement>("#squad-style-toggle .squad-style-btn").forEach((btn) => {
      const val = btn.dataset.squadStyle;
      btn.setAttribute("aria-pressed", String(val === style));
    });

    const partnerCol = document.getElementById("partner-col-wrap");
    if (partnerCol) {
      partnerCol.hidden = isSolo;
    }

    const soloBtn = document.querySelector<HTMLButtonElement>('#squad-style-toggle [data-squad-style="solo"]');
    const compBtn = document.querySelector<HTMLButtonElement>('#squad-style-toggle [data-squad-style="companion"]');
    if (soloBtn) soloBtn.textContent = lang === "zh" ? "單人出戰 (Solo)" : "Solo Champion";
    if (compBtn) compBtn.textContent = lang === "zh" ? "攜手夥伴 (With Companion)" : "With Companion";

    // Filter mode buttons cleanly to match Solo vs Companion
    document.querySelectorAll<HTMLButtonElement>("#mode-row .seg-btn").forEach((btn) => {
      const modeId = btn.dataset.modeId || "";
      if (!modeId) return;
      const modeIsSolo = modeId.startsWith("1v");
      btn.hidden = isSolo ? !modeIsSolo : modeIsSolo;
    });
  }

  function renderChampionUltPreview() {
    const box = document.getElementById("champion-ult-preview");
    if (!box) return;
    const lang = deps.getLang() === "zh" ? "zh" : "en";
    const heroKey = deps.getSelectedHeroKey();
    const hero = deps.PLAYABLE_HEROES[heroKey] || deps.PLAYABLE_HEROES.kai;
    const ultKey = heroKey === "bug_king" ? "bug_king" : heroKey.replace(/_king$/, "");
    const ult = HERO_ULT_SIGNATURE_INFO[heroKey] || HERO_ULT_SIGNATURE_INFO[ultKey] || HERO_ULT_SIGNATURE_INFO.kai;
    const portrait = (hero && deps.ASSETS[hero.portraitKey]) || deps.ASSETS.portraitKai || "";
    const heroName = (hero && hero.name && (hero.name[lang] || hero.name.en)) || "Hero Kai";
    const heroRole = (hero && hero.role && (hero.role[lang] || hero.role.en)) || "";
    const sigLabel = lang === "zh" ? "英雄專屬終極技 · 鍵位 0 · 100 魔力" : "Locked Signature Ultimate · Key 0 · 100 MP";

    box.innerHTML =
      `<span class="ult-preview-portrait" style="background-image:url('${deps.escapeHtml(portrait)}')" aria-hidden="true"></span>` +
      `<div class="ult-preview-copy">` +
        `<div class="ult-preview-meta">${deps.escapeHtml(heroName)}${heroRole ? ` · ${deps.escapeHtml(heroRole)}` : ""}</div>` +
        `<div class="ult-preview-title">${deps.escapeHtml(ult[lang].name)}</div>` +
        `<div class="ult-preview-sub">${deps.escapeHtml(sigLabel)} — ${deps.escapeHtml(ult[lang].desc)}</div>` +
      `</div>`;
  }

  function resolveHeroPortraitUrl(): string {
    const heroKey = deps.getSelectedHeroKey();
    const hero = deps.PLAYABLE_HEROES[heroKey] || deps.PLAYABLE_HEROES.kai;
    return (hero && deps.ASSETS[hero.portraitKey]) || deps.ASSETS.portraitKai || "";
  }

  function renderLoadoutDock() {
    const dock = document.getElementById("lobby-loadout-dock");
    if (!dock) return;
    const lang = deps.getLang() === "zh" ? "zh" : "en";
    const isVoid = isVoidFactionHero(deps.getSelectedHeroKey());
    const heroPortrait = resolveHeroPortraitUrl();

    const s1 = getS1LoadoutMeta(deps.getSelectedS1SkillId());
    const s2 = getS2LoadoutMeta(deps.getSelectedS2SkillId());
    const st = deps.STATUS_SKILLS.find((x: any) => x.id === deps.getSelectedStatusSkillId()) || deps.STATUS_SKILLS[0];
    const sp = deps.BATTLE_SPELLS.find((x: any) => x.id === deps.getSelectedSpellId()) || deps.BATTLE_SPELLS[0];

    const s1Icon = s1.id === "default" ? heroPortrait : (s1.iconUrl || heroPortrait);
    const s2Icon = s2.id === "default"
      ? heroPortrait
      : (isVoid && (s2 as any).voidIconUrl ? (s2 as any).voidIconUrl : (s2.iconUrl || heroPortrait));
    const stIcon = (st && st.iconUrl) || "";
    const spIcon = (sp && sp.iconUrl) || "";

    const slots: { tab: SkillTierTab; key: string; tier: string; name: string; icon: string }[] = [
      { tab: "t1", key: "8", tier: lang === "zh" ? "一階" : "Tier 1", name: s1.name[lang] || s1.name.en, icon: s1Icon },
      { tab: "t2", key: "9", tier: lang === "zh" ? "二階" : "Tier 2", name: s2.name[lang] || s2.name.en, icon: s2Icon },
      { tab: "t3", key: "3", tier: lang === "zh" ? "三階戰技" : "Spell", name: sp.name[lang] || sp.name.en, icon: spIcon },
      { tab: "t3", key: "1", tier: lang === "zh" ? "狀態技" : "Hex", name: st.name[lang] || st.name.en, icon: stIcon },
    ];

    dock.innerHTML = slots
      .map(
        (sl) =>
          `<button type="button" class="dock-slot-btn${sl.tab === currentSkillTab ? " is-active" : ""}" data-dock-tab="${sl.tab}">` +
            `<span class="dock-slot-icon" style="background-image:url('${deps.escapeHtml(sl.icon)}')">` +
              `<span class="dock-slot-key">${sl.key}</span>` +
            `</span>` +
            `<span class="dock-slot-meta">` +
              `<span class="dock-slot-tier">${deps.escapeHtml(sl.tier)}</span>` +
              `<strong class="dock-slot-name">${deps.escapeHtml(sl.name)}</strong>` +
            `</span>` +
          `</button>`
      )
      .join("");

    dock.querySelectorAll<HTMLButtonElement>(".dock-slot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = (btn.dataset.dockTab || "t1") as SkillTierTab;
        setSkillTab(tab);
      });
    });
  }

  function setStep(step: WizardStep) {
    currentStep = step;
    syncFactionTheme();
    syncStepPanels();
    if (step === 2) {
      syncSquadStyleUI();
      renderChampionUltPreview();
    } else if (step === 3) {
      syncSkillTierTabs();
      renderLoadoutDock();
    }
    const dlg = document.getElementById("start-dialog");
    if (dlg) dlg.scrollTop = 0;
  }

  function setSkillTab(tab: SkillTierTab) {
    currentSkillTab = tab;
    syncSkillTierTabs();
    renderLoadoutDock();
  }

  function syncAll() {
    syncFactionTheme();
    syncStepPanels();
    syncSquadStyleUI();
    renderChampionUltPreview();
    syncSkillTierTabs();
    renderLoadoutDock();
  }

  function bindEvents() {
    document.querySelectorAll<HTMLButtonElement>("#lobby-stepper .wizard-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Number(btn.dataset.step || "1") as WizardStep;
        if (n >= 1 && n <= 4) setStep(n);
      });
    });

    const prevBtn = document.getElementById("btn-wizard-prev");
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (currentStep > 1) setStep((currentStep - 1) as WizardStep);
      });
    }
    const nextBtn = document.getElementById("btn-wizard-next");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (currentStep < 4) setStep((currentStep + 1) as WizardStep);
      });
    }

    document.querySelectorAll<HTMLButtonElement>("#squad-style-toggle .squad-style-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const style = btn.dataset.squadStyle;
        const curMode = deps.getSelectedMatchMode();
        if (style === "solo" && !curMode.startsWith("1v")) {
          deps.setSelectedMatchMode("1v1");
          deps.renderModePicker();
        } else if (style === "companion" && curMode.startsWith("1v")) {
          deps.setSelectedMatchMode("2v4_squad");
          deps.renderModePicker();
        }
        syncSquadStyleUI();
      });
    });

    document.querySelectorAll<HTMLButtonElement>("#skill-tier-tabs .skill-tier-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = (btn.dataset.tierTab || "t1") as SkillTierTab;
        setSkillTab(tab);
      });
    });
  }

  return {
    bindEvents,
    setStep,
    setSkillTab,
    getStep: () => currentStep,
    getSkillTab: () => currentSkillTab,
    syncAll,
    syncFactionTheme,
    syncSquadStyleUI,
    renderChampionUltPreview,
    renderLoadoutDock,
  };
}
