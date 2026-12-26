import type { GameState, LangCode, WorldDef } from "./engineTypes";
import { iconBgPos } from "./hudHelpers";

export interface InputControlsDeps {
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getCanvas: () => HTMLCanvasElement | null;
  getLang: () => LangCode;
  setLang: (l: LangCode) => void;
  getBaseZoom: () => number;
  getCalmMode: () => boolean;
  setCalmMode: (v: boolean) => void;
  getOrientationMode: () => string;
  getTargetLock: () => string;
  setTargetLock: (v: string) => void;
  getActiveShopTab: () => string;
  setActiveShopTab: (tab: string) => void;
  getJoyFloating: () => boolean;
  setJoyFloating: (v: boolean) => void;
  setRenderSkillsGuideRef: (fn: () => void) => void;
  resetLastTs: () => void;
  SKILL_GUIDE: any[];
  showAnnouncer: (text: string) => void;
  clientToLocal: (el: HTMLElement, x: number, y: number) => { x: number; y: number; w: number; h: number };
  getJoy: () => { active: boolean; pointerId: number | null; originX: number; originY: number; vx: number; vy: number; coyote: number };
  getAim: () => { active: boolean; pointerId: number | null; skill: string | null; dx: number; dy: number; canceled: boolean };
  KEYS: Set<string>;
  ASSETS: Record<string, string>;
  AUDIO: Record<string, any>;
  t: (key: string) => string;
  releaseJoystick: () => void;
  clearInputs: () => void;
  castBasicAttack: () => void;
  castSkill: (slot: string, dx?: number, dy?: number) => void;
  triggerOverdrive: () => void;
  useInventorySlot: (idx: number) => void;
  openShopDialog: () => void;
  closeShopDialog: () => void;
  renderShopDialog: () => void;
  openPauseDialog: () => void;
  resumeFromPause: () => void;
  openBattleSetupFromPause: () => void;
  restoreSetupSnapshot: () => void;
  openLoreDialog: () => void;
  startNewMatch: () => void;
  applyLanguage: () => void;
  applyOrientationMode: (mode?: string) => void;
  toggleCameraZoom: () => void;
  setPartnerStance: (stance: string) => void;
  isForcedLandscape: () => boolean;
  addPopup: (x: number, y: number, text: string, color?: string) => void;
  syncHud: () => void;
}

export function createInputControls(deps: InputControlsDeps) {
  const {
    KEYS,
    ASSETS,
    AUDIO,
    t,
    releaseJoystick,
    clearInputs,
    castBasicAttack,
    castSkill,
    triggerOverdrive,
    useInventorySlot,
    openShopDialog,
    closeShopDialog,
    renderShopDialog,
    openPauseDialog,
    resumeFromPause,
    openBattleSetupFromPause,
    restoreSetupSnapshot,
    openLoreDialog,
    startNewMatch,
    applyLanguage,
    applyOrientationMode,
    toggleCameraZoom,
    setPartnerStance,
    addPopup,
    SKILL_GUIDE,
    showAnnouncer,
    clientToLocal,
  } = deps;

  const joy = deps.getJoy();
  const aim = deps.getAim();

  function bindControls() {
    ([
      ["icon-attack", 0, 0], ["icon-s1", 1, 0], ["icon-s2", 2, 0], ["icon-ult", 3, 0],
      ["icon-recall", 0, 2], ["icon-regen", 1, 2]
    ] as [string, number, number][]).forEach(([id, c, r]) => {
      const el = document.getElementById(id);
      if (el) {
        el.style.backgroundImage = `url('${ASSETS.skills}')`;
        el.style.backgroundPosition = iconBgPos(c, r);
      }
    });

    const jz = document.getElementById("joystick-zone")!;
    const base = document.getElementById("joy-base")!;
    const knob = document.getElementById("joy-knob")!;
    jz.addEventListener("pointerdown", e => {
      AUDIO.arm(); try { jz.setPointerCapture(e.pointerId); } catch (_) {}
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      joy.active = true; joy.pointerId = e.pointerId;
      joy.originX = deps.getJoyFloating() ? loc.x : loc.w / 2;
      joy.originY = deps.getJoyFloating() ? loc.y : loc.h / 2;
      if (deps.getJoyFloating()) { base.style.left = `${joy.originX - 60}px`; base.style.top = `${joy.originY - 60}px`; }
      updateJoy(loc.x, loc.y);
    });
    jz.addEventListener("pointermove", e => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      updateJoy(loc.x, loc.y);
    });
    const endJoy = (e: any) => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      joy.active = false; joy.pointerId = null; joy.coyote = 0.12;
      knob.style.left = `${joy.originX - 25}px`; knob.style.top = `${joy.originY - 25}px`;
    };
    jz.addEventListener("pointerup", endJoy);
    jz.addEventListener("pointercancel", endJoy);
    jz.addEventListener("lostpointercapture", endJoy);

    function updateJoy(lx: number, ly: number) {
      const dx = lx - joy.originX, dy = ly - joy.originY, maxR = 46;
      const d = Math.hypot(dx, dy), clamped = Math.min(d, maxR), ang = Math.atan2(dy, dx);
      joy.vx = d > 6 ? (Math.cos(ang) * clamped) / maxR : 0;
      joy.vy = d > 6 ? (Math.sin(ang) * clamped) / maxR : 0;
      knob.style.left = `${joy.originX + Math.cos(ang) * clamped - 25}px`;
      knob.style.top = `${joy.originY + Math.sin(ang) * clamped - 25}px`;
    }

    const cz = document.getElementById("cancel-cast-zone")!;
    ["s1", "s2", "ult"].forEach(slot => {
      const btn = document.getElementById(`btn-${slot}`)!;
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
      const finishAim = (e: any) => {
        if (!aim.active || e.pointerId !== aim.pointerId) return;
        if (!aim.canceled && aim.skill) castSkill(aim.skill, aim.dx, aim.dy);
        aim.active = false; aim.pointerId = null; aim.skill = null;
        cz.classList.remove("visible", "armed");
      };
      btn.addEventListener("pointerup", finishAim);
      btn.addEventListener("pointercancel", finishAim);
      btn.addEventListener("lostpointercapture", finishAim);
    });

    document.getElementById("btn-attack")!.addEventListener("pointerdown", () => { AUDIO.arm(); castBasicAttack(); });
    document.getElementById("btn-spell")!.addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("spell", 0, 0); });
    document.getElementById("btn-regen")!.addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("regen", 0, 0); });
    document.getElementById("btn-recall")!.addEventListener("pointerdown", () => { AUDIO.arm(); castSkill("recall", 0, 0); });
    document.getElementById("btn-overdrive")!.addEventListener("click", () => { AUDIO.arm(); triggerOverdrive(); });
    document.querySelectorAll<HTMLElement>("#orient-row .seg-btn").forEach(b => {
      b.addEventListener("click", () => applyOrientationMode(b.dataset.orient || "auto"));
    });
    const quickOrient = document.getElementById("btn-orient-quick");
    if (quickOrient) quickOrient.addEventListener("click", () => {
      const next = deps.getOrientationMode() === "landscape" ? "portrait" : "landscape";
      applyOrientationMode(next);
    });
    const pauseOrient = document.getElementById("btn-orient-pause");
    if (pauseOrient) pauseOrient.addEventListener("click", () => {
      const order = ["auto", "portrait", "landscape"];
      applyOrientationMode(order[(order.indexOf(deps.getOrientationMode()) + 1) % 3]);
    });

    // Shop dialog bindings
    document.getElementById("btn-shop")!.addEventListener("click", openShopDialog);
    document.getElementById("btn-close-shop")!.addEventListener("click", closeShopDialog);
    const fabBtn = document.getElementById("btn-enter-atelier");
    if (fabBtn) fabBtn.addEventListener("click", openShopDialog);
    const pauseLoreBtn = document.getElementById("btn-pause-lore");
    if (pauseLoreBtn) {
      pauseLoreBtn.addEventListener("click", () => {
        const pd = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
        if (pd && pd.open) pd.close();
        openLoreDialog();
      });
    }
    // Unified deps.getCanvas()! pointerdown: force-landscape-safe Atelier Pavilion tap OR desktop mouse basic attack
    deps.getCanvas()!.addEventListener("pointerdown", (ev) => {
      if (!deps.getState() || !deps.getState()!.running || deps.getState()!.paused || deps.getState()!.ended) return;
      AUDIO.arm();
      const loc = clientToLocal(deps.getCanvas()!, ev.clientX, ev.clientY);
      const effZ = Math.max(0.5, (deps.getState()!.camera.zoom || 1) * (typeof deps.getBaseZoom() === "number" ? deps.getBaseZoom() : 1));
      const wx = loc.x / effZ + deps.getState()!.camera.x;
      const wy = loc.y / effZ + deps.getState()!.camera.y;
      if (Math.hypot(wx - deps.getWorld().SHOP_ZONE.x, wy - (deps.getWorld().SHOP_ZONE.y - 20)) <= 135) {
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
      document.getElementById(`tab-${tab}`)!.addEventListener("click", () => {
        deps.setActiveShopTab(tab);
        renderShopDialog();
      });
    });

    // Settings inside Pause Menu
    const toggleLang = () => { deps.setLang(deps.getLang() === "en" ? "zh" : "en"); applyLanguage(); };
    document.getElementById("btn-lang")!.addEventListener("click", toggleLang);
    document.getElementById("btn-lang-quick")?.addEventListener("click", toggleLang);
    document.getElementById("btn-joy-mode")!.addEventListener("click", () => {
      deps.setJoyFloating(!deps.getJoyFloating()); releaseJoystick();
      document.getElementById("btn-joy-mode")!.setAttribute("aria-pressed", String(deps.getJoyFloating()));
      applyLanguage();
    });
    document.getElementById("btn-calm")!.addEventListener("click", () => {
      deps.setCalmMode(!deps.getCalmMode());
      document.documentElement.setAttribute("data-calm-mode", String(deps.getCalmMode()));
      document.getElementById("btn-calm")!.setAttribute("aria-pressed", String(deps.getCalmMode()));
      applyLanguage();
    });
    document.getElementById("btn-sfx")!.addEventListener("click", () => {
      const m = AUDIO.setMuted(!AUDIO.isMuted());
      document.getElementById("btn-sfx")!.setAttribute("aria-pressed", String(!m));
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
      if (deps.getState()! && deps.getState()!.running) showAnnouncer(AUDIO.getBgmTrack() === 1 ? t("trackBattle") : t("trackCalm"));
    };
    document.getElementById("btn-track-quick")?.addEventListener("click", cycleTrack);
    document.getElementById("btn-track-pause")?.addEventListener("click", cycleTrack);
    document.getElementById("btn-pause")!.addEventListener("click", openPauseDialog);
    function renderSkillsGuide() {
      const list = document.getElementById("skills-guide-list");
      if (!list || !SKILL_GUIDE) return;
      list.innerHTML = SKILL_GUIDE.map((item: any) => `
        <div class="skill-guide-card">
          <div class="skill-guide-head">
            <span class="skill-guide-title">${item.name[deps.getLang()] || item.name.en}</span>
            <span class="skill-guide-meta">${item.key} · ${item.cost}</span>
          </div>
          <p class="skill-guide-desc">${item.desc[deps.getLang()] || item.desc.en}</p>
        </div>
      `).join("");
    }
    deps.setRenderSkillsGuideRef(renderSkillsGuide);
    const resumeIfNoModal = () => {
      if (!document.querySelector("dialog[open]")) AUDIO.setModalDucked(false);
      if (deps.getState()! && deps.getState()!.running && !deps.getState()!.ended && !document.querySelector("dialog[open]")) {
        deps.getState()!.paused = false;
        deps.resetLastTs();
        AUDIO.resume();
      }
    };
    ["shop-dialog", "skills-dialog", "lore-dialog", "pause-dialog"].forEach(id => {
      document.getElementById(id)?.addEventListener("close", resumeIfNoModal);
    });
    document.getElementById("btn-skills-guide")?.addEventListener("click", () => {
      renderSkillsGuide();
      const d = (document.getElementById("skills-dialog") as HTMLDialogElement | null);
      if (d && !d.open) {
        if (deps.getState()! && deps.getState()!.running && !deps.getState()!.ended) { deps.getState()!.paused = true; clearInputs(); AUDIO.suspend(); }
        d.showModal();
      }
    });
    document.getElementById("btn-close-skills")?.addEventListener("click", () => {
      const d = (document.getElementById("skills-dialog") as HTMLDialogElement | null);
      if (d && d.open) d.close();
    });
    const tipEl = document.getElementById("skill-tooltip");
    const canHoverFine = () => Boolean(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    if (tipEl && SKILL_GUIDE) {
      document.querySelectorAll<HTMLElement>("[data-skill-tip]").forEach(btn => {
        const id = btn.getAttribute("data-skill-tip");
        const entry = SKILL_GUIDE.find((x: any) => x.id === id);
        if (!entry) return;
        btn.addEventListener("mouseenter", () => {
          if (!canHoverFine()) return;
          tipEl.textContent = `${entry.name[deps.getLang()] || entry.name.en} (${entry.cost}) — ${entry.desc[deps.getLang()] || entry.desc.en}`;
          tipEl.hidden = false;
        });
        btn.addEventListener("mouseleave", () => { tipEl.hidden = true; });
      });
    }
    document.getElementById("btn-zoom-quick")?.addEventListener("click", toggleCameraZoom);
    document.getElementById("btn-zoom-pause")?.addEventListener("click", toggleCameraZoom);
    document.getElementById("btn-lore")!.addEventListener("click", openLoreDialog);
    document.getElementById("btn-start-game")!.addEventListener("click", startNewMatch);
    document.getElementById("btn-resume-from-start")?.addEventListener("click", () => {
      restoreSetupSnapshot();
      const sd = (document.getElementById("start-dialog") as HTMLDialogElement | null);
      if (sd && sd.open) sd.close();
      resumeIfNoModal();
    });
    let startCancelTimer: ReturnType<typeof setTimeout> | null = null;
    const closeModalAndResume = (dlgId: string) => {
      const dlg = (document.getElementById(dlgId) as HTMLDialogElement | null);
      if (dlg && dlg.open) dlg.close();
      AUDIO.setModalDucked(false);
      const st = deps.getState();
      if (st && st.running && !st.ended) { st.paused = false; deps.resetLastTs(); }
    };
    (document.getElementById("start-dialog") as HTMLDialogElement | null)?.addEventListener("cancel", (ev) => {
      if (!deps.getState() || !deps.getState()!.running || deps.getState()!.ended) { ev.preventDefault(); return; }
      restoreSetupSnapshot();
      if (startCancelTimer !== null) clearTimeout(startCancelTimer);
      startCancelTimer = setTimeout(() => { startCancelTimer = null; resumeIfNoModal(); }, 0);
    });
    (document.getElementById("skills-dialog") as HTMLDialogElement | null)?.addEventListener("cancel", (ev) => {
      ev.preventDefault();
      closeModalAndResume("skills-dialog");
    });
    (document.getElementById("lore-dialog") as HTMLDialogElement | null)?.addEventListener("cancel", (ev) => {
      ev.preventDefault();
      closeModalAndResume("lore-dialog");
    });
    (document.getElementById("shop-dialog") as HTMLDialogElement | null)?.addEventListener("cancel", (ev) => {
      ev.preventDefault();
      closeShopDialog();
    });
    document.getElementById("btn-change-setup")?.addEventListener("click", openBattleSetupFromPause);
    document.getElementById("btn-end-change-setup")?.addEventListener("click", openBattleSetupFromPause);
    document.getElementById("btn-resume")!.addEventListener("click", resumeFromPause);
    document.getElementById("btn-restart")!.addEventListener("click", startNewMatch);
    document.getElementById("btn-play-again")!.addEventListener("click", startNewMatch);
    document.getElementById("btn-close-lore")!.addEventListener("click", () => closeModalAndResume("lore-dialog"));

    /* Mouse basic attack merged into unified deps.getCanvas()! pointerdown above */

    window.addEventListener("keydown", e => {
      if (e.isComposing || e.keyCode === 229) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const shopDlg = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
      const pauseDlg = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
      const anyModalOpen = Boolean(document.querySelector("dialog[open]"));

      if (e.code === "Escape" || e.code === "KeyM") {
        if (shopDlg && shopDlg.open) { closeShopDialog(); return; }
        const skillsDlg = (document.getElementById("skills-dialog") as HTMLDialogElement | null);
        if (skillsDlg && skillsDlg.open) { closeModalAndResume("skills-dialog"); return; }
        const loreDlg = (document.getElementById("lore-dialog") as HTMLDialogElement | null);
        if (loreDlg && loreDlg.open) { closeModalAndResume("lore-dialog"); return; }
        if (deps.getState()! && deps.getState()!.running && !deps.getState()!.ended && !anyModalOpen) openPauseDialog();
        else if (pauseDlg && pauseDlg.open) resumeFromPause();
        return;
      }
      if (e.code === "KeyB") {
        if (shopDlg && shopDlg.open) closeShopDialog();
        else if (!anyModalOpen) openShopDialog();
        return;
      }
      if (anyModalOpen || !deps.getState() || !deps.getState()!.running || deps.getState()!.paused) return;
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
        if (deps.getState()! && deps.getState()!.terrain) {
          deps.getState()!.terrain.debug = !deps.getState()!.terrain.debug;
          const dbgLbl = deps.getLang() === "zh" ? (deps.getState()!.terrain.debug ? "地形除錯 開啟" : "地形除錯 關閉") : (deps.getState()!.terrain.debug ? "Terrain Debug ON" : "Terrain Debug OFF");
          addPopup(deps.getState()!.kai.x, deps.getState()!.kai.y - 54, dbgLbl, "#38bdf8");
        }
      }
      else if (/^F[1-6]$/.test(e.code)) { e.preventDefault(); useInventorySlot(parseInt(e.code.slice(1), 10) - 1); }
    });
    window.addEventListener("keyup", e => KEYS.delete(e.code));
    window.addEventListener("blur", clearInputs);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && deps.getState()! && deps.getState()!.running && !deps.getState()!.paused && !deps.getState()!.ended) openPauseDialog();
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        if (entries[0] && !entries[0].isIntersecting && deps.getState()! && deps.getState()!.running && !deps.getState()!.paused && !deps.getState()!.ended) openPauseDialog();
      }, { threshold: 0.05 });
      io.observe(deps.getCanvas()!);
    }
  }


  return {
    bindControls,
  };
}
