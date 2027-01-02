import { getHeroSkillLabels } from "./hudHelpers";
import type { GameState, LangCode, WorldDef } from "./engineTypes";
import { isPreBattleActive } from "./preBattle";
import { isSkillUnlocked } from "./combatBalance";
import { cycleControlMode, isTouchJoystickEnabled, isWc3MouseEnabled, shouldArmSkillOnMouseClick, type ControlMode } from "./controlMode";
import { escapeHtml, iconBgPos } from "./hudHelpers";
import {
  ensureMouseControlState,
  getLockedStructureAtWorldPoint,
  isPointInAtelierClickZone,
  pickEnemyAtWorldPoint,
  resolveCanvasCursor,
  screenLocalToWorld,
  WC3_CURSORS,
} from "./mouseControls";
import {
  KEYBIND_GROUPS,
  formatKeyCode,
  getActionLabel,
  isValidBindCode,
  rebindAction,
  resetKeybinds,
  resolveActionForEventCode,
  isMovementPressed,
  saveKeybinds,
  type KeybindAction,
  type KeybindMap,
} from "./keybinds";

export interface InputControlsDeps {
  getState: () => GameState | null;
  getWorld: () => WorldDef;
  getCanvas: () => HTMLCanvasElement | null;
  getLang: () => LangCode;
  setLang: (l: LangCode) => void;
  getBaseZoom: () => number;
  getCalmMode: () => boolean;
  setCalmMode: (v: boolean) => void;
  getShowAiTelemetry?: () => boolean;
  setShowAiTelemetry?: (v: boolean) => void;
  getControlMode?: () => ControlMode;
  setControlMode?: (mode: ControlMode, announce?: boolean) => void;
  exportMatchTelemetry?: (triggerDownload?: boolean) => unknown;
  getOrientationMode: () => string;
  getTargetLock: () => string;
  setTargetLock: (v: string) => void;
  getActiveShopTab: () => string;
  setActiveShopTab: (tab: string) => void;
  getJoyFloating: () => boolean;
  setJoyFloating: (v: boolean) => void;
  getKeybinds: () => KeybindMap;
  setKeybinds: (kb: KeybindMap) => void;
  syncKeybindUi: () => void;
  getAiHpPct: () => number;
  setAiHpPct: (pct: number) => void;
  setAiProfile?: (profile: string) => void;
  syncAiHpUi: () => void;
  getSelectedStatusSkillId: () => string;
  getSelectedSpellId?: () => string;
  getSelectedMapId?: () => string;
  STATUS_SKILLS: any[];
  toggleFullscreen: () => void;
  isListeningInvKey: () => boolean;
  isHudInvEditMode: () => boolean;
  toggleHudInvEditMode: () => void;
  exitHudInvEditMode: () => void;
  bindInventoryControls: () => void;
  setOpenKeybindsRef: (fn: (returnTo: "pause" | "start" | "shop") => void) => void;
  setRenderSkillsGuideRef: (fn: () => void) => void;
  setRenderKeybindsRef: (fn: () => void) => void;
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
  triggerPartnerDuoCombo?: () => void;
  useInventorySlot: (idx: number, targetX?: number, targetY?: number) => void;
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
  isKaiAtBaseShop?: () => boolean;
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
  let controlsBound = false;
  let lastAppliedCursor = "";

  const applyCanvasCursor = (nextCursor: string) => {
    const cv = deps.getCanvas();
    if (!cv) return;
    if (nextCursor !== lastAppliedCursor) {
      lastAppliedCursor = nextCursor;
      cv.style.cursor = nextCursor;
    }
  };

  let lastLockedToastMs = 0;

  const syncArmedSkillUi = () => {
    const stNow = deps.getState();
    const armed = stNow?.mouseCtrl?.armedSkill || null;
    const armedSlot = stNow?.mouseCtrl?.armedInvSlot ?? null;
    (["s1", "s2"] as const).forEach(s => {
      const b = document.getElementById(`btn-${s}`);
      if (b) {
        const isArmed = armed === s;
        b.classList.toggle("is-armed", isArmed);
        b.setAttribute("aria-pressed", String(isArmed));
      }
    });
    const spellBtn = document.getElementById("btn-spell");
    if (spellBtn) {
      const spArmed = armed === "flicker";
      spellBtn.classList.toggle("is-armed", spArmed);
      spellBtn.setAttribute("aria-pressed", String(spArmed));
    }
    document.querySelectorAll<HTMLElement>(".eq-slot").forEach((el) => {
      const idx = Number(el.dataset.slotIdx ?? el.dataset.invSlot ?? -1);
      const isArmed = armed === "spy_ward" && idx === armedSlot;
      el.classList.toggle("is-armed", isArmed);
    });
    const curMode: ControlMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
    if (!isWc3MouseEnabled(curMode)) {
      applyCanvasCursor("");
    } else if (stNow?.mouseCtrl) {
      applyCanvasCursor(resolveCanvasCursor(stNow.mouseCtrl));
    } else {
      applyCanvasCursor(WC3_CURSORS.default);
    }
  };

  function bindControls() {
    if (controlsBound) return;
    controlsBound = true;
    ([
      ["icon-attack", 0, 0], ["icon-s1", 1, 0], ["icon-s2", 2, 0], ["icon-ult", 3, 0],
      ["icon-recall", 0, 1], ["icon-regen", 1, 1]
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
      const curMode: ControlMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
      if (!isTouchJoystickEnabled(curMode)) return;
      e.preventDefault();
      if (joy.active && joy.pointerId !== e.pointerId) return;
      AUDIO.arm(); try { jz.setPointerCapture(e.pointerId); } catch (_) {}
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      joy.active = true; joy.pointerId = e.pointerId;
      joy.originX = deps.getJoyFloating() ? loc.x : loc.w / 2;
      joy.originY = deps.getJoyFloating() ? loc.y : loc.h / 2;
      if (deps.getJoyFloating()) {
        const halfBase = (base.offsetWidth || 120) / 2;
        base.style.left = `${joy.originX - halfBase}px`;
        base.style.top = `${joy.originY - halfBase}px`;
      }
      updateJoy(loc.x, loc.y);
    });
    jz.addEventListener("pointermove", e => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      e.preventDefault();
      const loc = clientToLocal(jz, e.clientX, e.clientY);
      updateJoy(loc.x, loc.y);
    });
    const endJoy = (e: any) => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      const isAbort = e.type === "pointercancel" || e.type === "lostpointercapture";
      joy.active = false; joy.pointerId = null;
      if (isAbort) {
        joy.vx = 0; joy.vy = 0; joy.coyote = 0;
      } else {
        joy.coyote = 0.12;
      }
      const halfKnob = (knob.offsetWidth || 50) / 2;
      knob.style.left = `${joy.originX - halfKnob}px`; knob.style.top = `${joy.originY - halfKnob}px`;
    };
    jz.addEventListener("pointerup", endJoy);
    jz.addEventListener("pointercancel", endJoy);
    jz.addEventListener("lostpointercapture", endJoy);

    function updateJoy(lx: number, ly: number) {
      const dx = lx - joy.originX, dy = ly - joy.originY;
      const maxR = Math.max(28, Math.round((jz.clientWidth || 120) * 0.36));
      const deadR = Math.max(5, Math.round(maxR * 0.14));
      const d = Math.hypot(dx, dy), clamped = Math.min(d, maxR), ang = Math.atan2(dy, dx);
      joy.vx = d > deadR ? (Math.cos(ang) * clamped) / maxR : 0;
      joy.vy = d > deadR ? (Math.sin(ang) * clamped) / maxR : 0;
      const halfKnob = (knob.offsetWidth || 50) / 2;
      knob.style.left = `${joy.originX + Math.cos(ang) * clamped - halfKnob}px`;
      knob.style.top = `${joy.originY + Math.sin(ang) * clamped - halfKnob}px`;
    }

    syncArmedSkillUi();

    const cz = document.getElementById("cancel-cast-zone")!;
    ["s1", "s2", "ult"].forEach(slot => {
      const btn = document.getElementById(`btn-${slot}`)!;
      let mouseDownX = 0, mouseDownY = 0, mouseDragged = false;
      btn.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        if (aim.active && aim.pointerId !== e.pointerId) return;
        AUDIO.arm(); try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        aim.active = true; aim.pointerId = e.pointerId; aim.skill = slot;
        aim.dx = 0; aim.dy = 0; aim.canceled = false;
        mouseDownX = e.clientX; mouseDownY = e.clientY; mouseDragged = false;
        if (e.pointerType !== "mouse") cz.classList.add("visible");
      });
      btn.addEventListener("pointermove", e => {
        if (!aim.active || e.pointerId !== aim.pointerId) return;
        e.preventDefault();
        if (e.pointerType === "mouse" && Math.hypot(e.clientX - mouseDownX, e.clientY - mouseDownY) >= 14) {
          mouseDragged = true;
          cz.classList.add("visible");
        }
        const loc = clientToLocal(btn, e.clientX, e.clientY);
        const dx = loc.x - loc.w / 2, dy = loc.y - loc.h / 2;
        const d = Math.hypot(dx, dy);
        if (d >= 6) { aim.dx = dx / d; aim.dy = dy / d; } else { aim.dx = 0; aim.dy = 0; }
        const czr = cz.getBoundingClientRect();
        const overCancel = e.clientX >= czr.left - 16 && e.clientX <= czr.right + 16 && e.clientY >= czr.top - 16 && e.clientY <= czr.bottom + 16;
        aim.canceled = overCancel;
        cz.classList.toggle("armed", overCancel);
      });
      const finishAim = (e: any) => {
        if (!aim.active || e.pointerId !== aim.pointerId) return;
        const isAbort = e.type === "pointercancel" || e.type === "lostpointercapture";
        const activeSlot = aim.skill;
        const wasCanceled = aim.canceled;
        const adx = aim.dx, ady = aim.dy;
        aim.active = false; aim.pointerId = null; aim.skill = null;
        cz.classList.remove("visible", "armed");
        if (isAbort || wasCanceled || !activeSlot) return;
        // WC3 Desktop Mouse Left-Click Skill Arming for directional skills (S1, S2):
        // Click once to arm targeting reticle -> Left-click map to cast toward cursor (Right-click cancels).
        // Clicking the same button a second time quick-casts immediately.
        const curMode: ControlMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
        if (e.pointerType === "mouse" && !mouseDragged && shouldArmSkillOnMouseClick(curMode) && (activeSlot === "s1" || activeSlot === "s2")) {
          const stNow = deps.getState();
          if (stNow && stNow.running && !stNow.paused && !stNow.ended) {
            const mc = ensureMouseControlState(stNow);
            mc.armedInvSlot = null;
            if (!isSkillUnlocked(activeSlot, stNow.kai?.level || 1)) {
              mc.armedSkill = null;
              syncArmedSkillUi();
              castSkill(activeSlot, 0, 0);
              return;
            }
            if (mc.armedSkill === activeSlot) {
              mc.armedSkill = null;
              syncArmedSkillUi();
              castSkill(activeSlot, 0, 0);
            } else {
              mc.armedSkill = activeSlot;
              syncArmedSkillUi();
            }
            return;
          }
        }
        castSkill(activeSlot, adx, ady);
      };
      btn.addEventListener("pointerup", finishAim);
      btn.addEventListener("pointercancel", finishAim);
      btn.addEventListener("lostpointercapture", finishAim);
    });

    document.getElementById("btn-attack")!.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button !== 0) return; e.preventDefault(); AUDIO.arm(); castBasicAttack(); });
    document.getElementById("btn-spell")!.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      AUDIO.arm();
      const stNow = deps.getState();
      const curMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
      if (e.pointerType === "mouse" && deps.getSelectedSpellId?.() === "flicker" && shouldArmSkillOnMouseClick(curMode) && stNow && stNow.running && !stNow.paused && !stNow.ended) {
        const mc = ensureMouseControlState(stNow);
        mc.armedInvSlot = null;
        if (!isSkillUnlocked("spell", stNow.kai?.level || 1)) {
          mc.armedSkill = null;
          syncArmedSkillUi();
          castSkill("spell", 0, 0);
          return;
        }
        if (mc.armedSkill === "flicker") {
          mc.armedSkill = null;
          syncArmedSkillUi();
          castSkill("spell", 0, 0);
        } else {
          mc.armedSkill = "flicker";
          syncArmedSkillUi();
        }
        return;
      }
      if (stNow) {
        const mc = ensureMouseControlState(stNow);
        if (mc.armedSkill) { mc.armedSkill = null; syncArmedSkillUi(); }
      }
      castSkill("spell", 0, 0);
    });
    document.getElementById("btn-regen")!.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button !== 0) return; e.preventDefault(); AUDIO.arm(); castSkill("regen", 0, 0); });
    document.getElementById("btn-recall")!.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button !== 0) return; e.preventDefault(); AUDIO.arm(); castSkill("status_hex", 0, 0); });

    // v6.9.1 Global Mobile Anti-Zoom Guard (blocks iOS Safari gesture pinch-zoom & rapid double-tap zoom while keeping dialogs scrollable)
    const gameShellEl = document.getElementById("game-shell");
    if (gameShellEl && !(gameShellEl as any).__antiZoomBound) {
      (gameShellEl as any).__antiZoomBound = true;
      const isInsideOpenDialog = (target: EventTarget | null) => {
        const el = target as HTMLElement | null;
        return Boolean(el && el.closest && el.closest("dialog.kai-dialog[open]"));
      };
      ["gesturestart", "gesturechange", "gestureend"].forEach(evName => {
        document.addEventListener(evName, (ev: Event) => { ev.preventDefault(); }, { passive: false });
      });
      gameShellEl.addEventListener("dblclick", (ev: Event) => {
        if (!isInsideOpenDialog(ev.target)) ev.preventDefault();
      }, { passive: false });
      // v8.62.0 iOS Safari Anti-Zoom Guard: block 2-finger pinch when holding joystick + tapping skills
      gameShellEl.addEventListener("touchstart", (ev: TouchEvent) => {
        if (isInsideOpenDialog(ev.target)) return;
        if (ev.touches && ev.touches.length >= 2) ev.preventDefault();
      }, { passive: false });
      gameShellEl.addEventListener("touchmove", (ev: TouchEvent) => {
        if (isInsideOpenDialog(ev.target)) return;
        if (ev.touches && ev.touches.length >= 2) ev.preventDefault();
      }, { passive: false });
      let lastTouchEndMs = 0;
      let lastTouchTarget: EventTarget | null = null;
      gameShellEl.addEventListener("touchend", (ev: TouchEvent) => {
        if (isInsideOpenDialog(ev.target)) return;
        const el = ev.target as HTMLElement | null;
        // Combat buttons fire via pointerdown (not click), so always block Safari 300ms double-tap zoom on them
        const isCombatControl = Boolean(el && el.closest && el.closest(".skill-btn, .util-btn, #joystick-zone"));
        if (isCombatControl) {
          ev.preventDefault();
          return;
        }
        const isInteractive = Boolean(el && el.closest && el.closest("button, a, input, select, [role='button']"));
        const now = performance.now();
        if (!isInteractive && ev.target === lastTouchTarget && now - lastTouchEndMs < 320) ev.preventDefault();
        lastTouchEndMs = now;
        lastTouchTarget = ev.target;
      }, { passive: false });
    }
    const overdriveBtnEl = document.getElementById("btn-overdrive");
    if (overdriveBtnEl) {
      let lastOdPtrMs = 0;
      overdriveBtnEl.addEventListener("pointerdown", (e: PointerEvent) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        lastOdPtrMs = performance.now();
        AUDIO.arm();
        triggerOverdrive();
      });
      overdriveBtnEl.addEventListener("click", () => {
        if (performance.now() - lastOdPtrMs < 400) return;
        AUDIO.arm();
        triggerOverdrive();
      });
    }
    document.getElementById("btn-fullscreen-quick")?.addEventListener("click", () => deps.toggleFullscreen());
    document.getElementById("btn-fullscreen-pause")?.addEventListener("click", () => deps.toggleFullscreen());
    document.getElementById("btn-hud-inv-keys")?.addEventListener("click", () => deps.toggleHudInvEditMode());
    deps.bindInventoryControls();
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
    const pbShopBtn = document.getElementById("btn-prebattle-shop");
    if (pbShopBtn) pbShopBtn.addEventListener("click", openShopDialog);
    const pauseLoreBtn = document.getElementById("btn-pause-lore");
    if (pauseLoreBtn) {
      pauseLoreBtn.addEventListener("click", () => {
        const pd = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
        if (pd && pd.open) pd.close();
        openLoreDialog();
      });
    }
    // v8.37.0 Warcraft III: The Frozen Throne Mouse Controls + Force-Landscape-Safe Atelier Pavilion Tap
    const canvasEl = deps.getCanvas()!;
    const toWorldCoords = (clientX: number, clientY: number) => {
      const stNow = deps.getState()!;
      const loc = clientToLocal(canvasEl, clientX, clientY);
      return screenLocalToWorld(
        loc.x,
        loc.y,
        loc.w || canvasEl.clientWidth || 1,
        loc.h || canvasEl.clientHeight || 1,
        stNow,
        deps.getWorld(),
        deps.getBaseZoom(),
        deps.getCalmMode()
      );
    };

    canvasEl.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
    });

    canvasEl.addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse") return;
      const curMode: ControlMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
      if (!isWc3MouseEnabled(curMode)) { applyCanvasCursor(""); return; }
      const stNow = deps.getState();
      if (!stNow || !stNow.running || stNow.paused || stNow.ended) return;
      const mc = ensureMouseControlState(stNow);
      const { x: wx, y: wy } = toWorldCoords(ev.clientX, ev.clientY);
      const movedMouse = Math.abs(wx - mc.worldX) > 1.5 || Math.abs(wy - mc.worldY) > 1.5;
      mc.worldX = wx;
      mc.worldY = wy;
      mc.hasCursor = true;
      if (movedMouse) mc.aimSource = "mouse";
      mc.hovered = pickEnemyAtWorldPoint(stNow, wx, wy, deps.getWorld());
      applyCanvasCursor(resolveCanvasCursor(mc));
      // Self-heal stuck rightHeld if mouse button 2 is no longer physically depressed
      if (mc.rightHeld && (ev.buttons & 2) === 0) {
        mc.rightHeld = false;
      }
      // Hold right-click on ground to steer smoothly like WC3 / classic MOBA
      if (mc.rightHeld && !mc.armedSkill && (!mc.order || mc.order.type === "move")) {
        mc.order = { type: "move", x: wx, y: wy };
      }
    });

    canvasEl.addEventListener("pointerleave", () => {
      const stNow = deps.getState();
      if (!stNow || !stNow.mouseCtrl) return;
      const mc = ensureMouseControlState(stNow);
      mc.hasCursor = false;
      mc.hovered = null;
      // v8.38.1 (M1): Keep mc.rightHeld active when dragging across HUD overlays (cleared on window pointerup/blur)
      applyCanvasCursor(WC3_CURSORS.default);
    });

    const releaseRightHeld = (ev: PointerEvent) => {
      if (ev.button === 2 || (ev.pointerType === "mouse" && (ev.buttons & 2) === 0)) {
        const stNow = deps.getState();
        if (stNow?.mouseCtrl) ensureMouseControlState(stNow).rightHeld = false;
      }
    };
    window.addEventListener("pointerup", releaseRightHeld);
    window.addEventListener("pointercancel", releaseRightHeld);

    // Escape cancel for armedSkill is handled at the top of the main keydown Escape branch below (v8.38.1 H3).

    canvasEl.addEventListener("pointerdown", (ev) => {
      const stNow = deps.getState();
      if (!stNow || !stNow.running || stNow.paused || stNow.ended) return;
      AUDIO.arm();
      const { x: wx, y: wy } = toWorldCoords(ev.clientX, ev.clientY);
      const mc = ensureMouseControlState(stNow);
      if (ev.pointerType === "mouse") {
        mc.worldX = wx;
        mc.worldY = wy;
        mc.hasCursor = true;
      }

      // RIGHT CLICK (button === 2): WC3 Move / Auto-Chase & Lock Target with 3-Hit Basic Attack / Cancel Armed Skill
      const curMode: ControlMode = deps.getControlMode ? deps.getControlMode() : "hybrid";
      if (ev.pointerType === "mouse" && ev.button === 2) {
        if (!isWc3MouseEnabled(curMode)) return;
        ev.preventDefault();
        if (mc.armedSkill) {
          mc.armedSkill = null;
          mc.armedInvSlot = null;
          syncArmedSkillUi();
          return;
        }
        if (isPreBattleActive(stNow)) return;
        const picked = pickEnemyAtWorldPoint(stNow, wx, wy, deps.getWorld());
        mc.hovered = picked;
        if (picked) {
          mc.order = { type: "chase", target: picked };
          mc.rightHeld = false;
          mc.ping = { x: picked.ref.x, y: picked.ref.y, kind: "attack", life: 0.44, maxLife: 0.44 };
        } else {
          const lockedStruct = getLockedStructureAtWorldPoint(stNow, wx, wy);
          if (lockedStruct) {
            const nowMs = performance.now();
            if (nowMs - lastLockedToastMs >= 900) {
              lastLockedToastMs = nowMs;
              const msg = lockedStruct.type === "rift" ? t("lockedRiftToast") : t("lockedTowerToast");
              addPopup(lockedStruct.ref.x, lockedStruct.ref.y - 68, msg, "#fbbf24");
              AUDIO.sfx("warn");
            }
          }
          mc.order = { type: "move", x: wx, y: wy };
          mc.rightHeld = true;
          mc.ping = { x: wx, y: wy, kind: "move", life: 0.46, maxLife: 0.46 };
        }
        applyCanvasCursor(resolveCanvasCursor(mc));
        return;
      }

      // LEFT CLICK (button === 0) or Touch Tap: Cast armed skill toward cursor OR open Atelier Pavilion shop
      if (ev.button === 0 || ev.pointerType !== "mouse") {
        if (ev.pointerType === "mouse" && isWc3MouseEnabled(curMode) && mc.armedSkill) {
          const slot = mc.armedSkill;
          const invIdx = mc.armedInvSlot ?? null;
          mc.armedSkill = null;
          mc.armedInvSlot = null;
          syncArmedSkillUi();
          if (!isPreBattleActive(stNow)) {
            if (slot === "flicker") {
              castSkill("spell", wx - stNow.kai.x, wy - stNow.kai.y);
            } else if (slot === "spy_ward" && invIdx !== null && invIdx >= 0) {
              useInventorySlot(invIdx, wx, wy);
            } else if (slot === "s1" || slot === "s2") {
              castSkill(slot, wx - stNow.kai.x, wy - stNow.kai.y);
            }
          }
          return;
        }
        const atBase = !deps.isKaiAtBaseShop || deps.isKaiAtBaseShop();
        if (
          atBase &&
          isPointInAtelierClickZone(wx, wy, deps.getWorld(), deps.getSelectedMapId?.()) &&
          !pickEnemyAtWorldPoint(stNow, wx, wy, deps.getWorld())
        ) {
          openShopDialog();
          return;
        }
      }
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
    document.getElementById("btn-ai-telemetry")?.addEventListener("click", () => {
      if (deps.getShowAiTelemetry && deps.setShowAiTelemetry) {
        const next = !deps.getShowAiTelemetry();
        deps.setShowAiTelemetry(next);
        document.getElementById("btn-ai-telemetry")?.setAttribute("aria-pressed", String(next));
        applyLanguage();
      }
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
    const hudMoreBtn = document.getElementById("btn-hud-more");
    const closeHudTools = () => {
      if (!hudMoreBtn) return;
      const row = hudMoreBtn.closest(".icon-btn-row");
      if (row && row.classList.contains("hud-tools-open")) {
        row.classList.remove("hud-tools-open");
        hudMoreBtn.setAttribute("aria-expanded", "false");
      }
    };
    if (hudMoreBtn) {
      hudMoreBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const row = hudMoreBtn.closest(".icon-btn-row");
        if (!row) return;
        const open = row.classList.toggle("hud-tools-open");
        hudMoreBtn.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("pointerdown", (ev) => {
        const row = hudMoreBtn.closest(".icon-btn-row");
        if (row && row.classList.contains("hud-tools-open") && !row.contains(ev.target as Node)) {
          closeHudTools();
        }
      });
    }
    document.getElementById("btn-pause")!.addEventListener("click", openPauseDialog);

    // AI Enemy HP sliders (70%–300%) & preset buttons on Start and Pause menus
    (["start-ai-hp-slider", "pause-ai-hp-slider"]).forEach((id) => {
      const slider = document.getElementById(id) as HTMLInputElement | null;
      if (!slider) return;
      const onChange = () => deps.setAiHpPct(Number(slider.value));
      slider.addEventListener("input", onChange);
      slider.addEventListener("change", onChange);
    });
    document.querySelectorAll<HTMLButtonElement>("[data-ai-hp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = Number(btn.dataset.aiHp);
        if (Number.isFinite(val)) deps.setAiHpPct(val);
      });
    });
    document.querySelectorAll<HTMLButtonElement>("[data-control-mode].control-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.controlMode as ControlMode | undefined;
        if (m && typeof deps.setControlMode === "function") deps.setControlMode(m, true);
      });
    });
    document.getElementById("btn-control-mode-badge")?.addEventListener("click", () => {
      if (deps.getControlMode && deps.setControlMode) {
        deps.setControlMode(cycleControlMode(deps.getControlMode()), true);
      }
    });
    document.querySelectorAll<HTMLButtonElement>("[data-ai-profile]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prof = btn.dataset.aiProfile;
        if (prof && typeof deps.setAiProfile === "function") deps.setAiProfile(prof);
      });
    });

    // Keyboard Shortcut Settings dialog (#keybinds-dialog)
    let listeningAction: KeybindAction | null = null;
    let keybindsReturnTo: "pause" | "start" | "shop" | null = null;
    let keybindsStatusText = "";
    let keybindsStatusWarn = false;

    const setKeybindsStatus = (msg: string, warn = false) => {
      keybindsStatusText = msg;
      keybindsStatusWarn = warn;
      const stEl = document.getElementById("keybinds-status");
      if (!stEl) return;
      stEl.hidden = !msg;
      stEl.classList.toggle("is-warn", warn);
      stEl.textContent = msg;
    };

    const renderKeybindsDialog = () => {
      const list = document.getElementById("keybinds-list");
      if (!list) return;
      const kb = deps.getKeybinds();
      const l = deps.getLang();
      list.innerHTML = KEYBIND_GROUPS.map((grp) => `
        <div class="keybinds-group">
          <div class="keybinds-group-title">${escapeHtml(grp.title[l] || grp.title.en)}</div>
          <div class="keybinds-grid">
            ${grp.actions.map((act) => {
              const isListening = listeningAction === act.id;
              const btnText = isListening ? t("keybindsPressKey") : formatKeyCode(kb[act.id], l);
              const actLabel = act.label[l] || act.label.en;
              return `<div class="keybind-row"><span class="keybind-label">${escapeHtml(actLabel)}</span><button type="button" class="keybind-btn${isListening ? " is-listening" : ""}" data-kb-action="${act.id}" aria-pressed="${String(isListening)}" aria-label="${escapeHtml(actLabel)}: ${escapeHtml(btnText)}">${escapeHtml(btnText)}</button></div>`;
            }).join("")}
          </div>
        </div>
      `).join("");
      list.querySelectorAll<HTMLButtonElement>("[data-kb-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const actId = btn.dataset.kbAction as KeybindAction | undefined;
          if (!actId) return;
          if (listeningAction === actId) {
            listeningAction = null;
            setKeybindsStatus(t("keybindsCancelled"), false);
          } else {
            listeningAction = actId;
            setKeybindsStatus(`${getActionLabel(actId, deps.getLang())} — ${t("keybindsPressKey")}`, true);
          }
          renderKeybindsDialog();
        });
      });
      setKeybindsStatus(keybindsStatusText, keybindsStatusWarn);
    };
    deps.setRenderKeybindsRef(renderKeybindsDialog);

    const openKeybindsDialog = (returnTo: "pause" | "start" | "shop") => {
      const kbDlg = document.getElementById("keybinds-dialog") as HTMLDialogElement | null;
      const srcId = returnTo === "pause" ? "pause-dialog" : (returnTo === "shop" ? "shop-dialog" : "start-dialog");
      const srcDlg = document.getElementById(srcId) as HTMLDialogElement | null;
      if (!kbDlg) return;
      keybindsReturnTo = returnTo;
      listeningAction = null;
      setKeybindsStatus("", false);
      renderKeybindsDialog();
      // Open target before closing source so dialog[open] never drops to null mid-game
      if (!kbDlg.open) {
        kbDlg.showModal();
        kbDlg.scrollTop = 0;
      }
      if (srcDlg && srcDlg.open) srcDlg.close();
    };
    deps.setOpenKeybindsRef(openKeybindsDialog);

    const closeKeybindsDialog = () => {
      const kbDlg = document.getElementById("keybinds-dialog") as HTMLDialogElement | null;
      const ret = keybindsReturnTo;
      listeningAction = null;
      keybindsReturnTo = null;
      setKeybindsStatus("", false);
      if (ret) {
        const retId = ret === "pause" ? "pause-dialog" : (ret === "shop" ? "shop-dialog" : "start-dialog");
        const retDlg = document.getElementById(retId) as HTMLDialogElement | null;
        // Open parent dialog before closing keybinds dialog to keep game paused cleanly
        if (retDlg && !retDlg.open) {
          if (ret === "shop") renderShopDialog();
          retDlg.showModal();
        }
      }
      if (kbDlg && kbDlg.open) kbDlg.close();
      if (!ret) resumeIfNoModal();
    };

    document.getElementById("btn-keybinds-pause")?.addEventListener("click", () => openKeybindsDialog("pause"));
    document.getElementById("btn-keybinds-start")?.addEventListener("click", () => openKeybindsDialog("start"));
    document.getElementById("btn-close-keybinds")?.addEventListener("click", closeKeybindsDialog);
    document.getElementById("btn-reset-keybinds")?.addEventListener("click", () => {
      listeningAction = null;
      const def = resetKeybinds();
      deps.setKeybinds(def);
      deps.syncKeybindUi();
      setKeybindsStatus(t("keybindsResetDone"), false);
      renderKeybindsDialog();
    });
    (document.getElementById("keybinds-dialog") as HTMLDialogElement | null)?.addEventListener("cancel", (ev) => {
      ev.preventDefault();
      if (listeningAction) {
        listeningAction = null;
        setKeybindsStatus(t("keybindsCancelled"), false);
        renderKeybindsDialog();
        return;
      }
      closeKeybindsDialog();
    });

    // Capture-phase listener so Escape cancels listening instead of closing #keybinds-dialog
    window.addEventListener("keydown", (e) => {
      if (!listeningAction) return;
      const kbDlg = document.getElementById("keybinds-dialog") as HTMLDialogElement | null;
      if (!kbDlg || !kbDlg.open) { listeningAction = null; return; }
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        listeningAction = null;
        setKeybindsStatus(t("keybindsCancelled"), false);
        renderKeybindsDialog();
        return;
      }
      if (!isValidBindCode(e.code)) {
        setKeybindsStatus(t("keybindsInvalid"), true);
        return;
      }
      const targetAct = listeningAction;
      const res = rebindAction(deps.getKeybinds(), targetAct, e.code);
      deps.setKeybinds(res.map);
      saveKeybinds(res.map);
      deps.syncKeybindUi();
      listeningAction = null;
      const l = deps.getLang();
      const keyLbl = formatKeyCode(e.code, l);
      const actLbl = getActionLabel(targetAct, l);
      if (res.swappedWith) {
        const swapLbl = getActionLabel(res.swappedWith, l);
        setKeybindsStatus(`${t("keybindsSaved")} ${actLbl} → ${keyLbl} (${t("keybindsSwapped")} ${swapLbl})`, true);
      } else {
        setKeybindsStatus(`${t("keybindsSaved")} ${actLbl} → ${keyLbl}`, false);
      }
      renderKeybindsDialog();
    }, true);

    function renderSkillsGuide() {
      const list = document.getElementById("skills-guide-list");
      if (!list || !SKILL_GUIDE) return;
      const kb = deps.getKeybinds();
      const l = deps.getLang();
      const boundKeySet: Record<string, string> = {
        attack: kb.attack === "Digit7" ? `${formatKeyCode(kb.attack, l)} / SPC` : formatKeyCode(kb.attack, l),
        s1: formatKeyCode(kb.s1, l),
        s2: formatKeyCode(kb.s2, l),
        ult: formatKeyCode(kb.ult, l),
        recall: formatKeyCode(kb.recall, l),
        regen: formatKeyCode(kb.regen, l),
        spell: formatKeyCode(kb.spell, l),
        overdrive: formatKeyCode(kb.overdrive, l),
      };
      list.innerHTML = SKILL_GUIDE.map((item: any) => {
        const dispKey = boundKeySet[item.id] || item.key;
        if (item.id === "recall" && deps.STATUS_SKILLS?.length) {
          const activeSt = deps.STATUS_SKILLS.find((s: any) => s.id === deps.getSelectedStatusSkillId()) || deps.STATUS_SKILLS[0];
          return `
        <div class="skill-guide-card">
          <div class="skill-guide-head">
            <span class="skill-guide-title">${escapeHtml(activeSt.name[l] || activeSt.name.en)}</span>
            <span class="skill-guide-meta">${escapeHtml(dispKey)} · 0 MP · ${activeSt.cd}s CD</span>
          </div>
          <p class="skill-guide-desc">${escapeHtml(activeSt.desc[l] || activeSt.desc.en)}</p>
        </div>
      `;
        }
        const hKeyGuide = deps.getState()?.kai?.heroKey || "kai";
        const heroMetaMap = getHeroSkillLabels(hKeyGuide, l);
        const hm = (item.id === "attack" || item.id === "s1" || item.id === "s2" || item.id === "ult") ? heroMetaMap[item.id as "attack" | "s1" | "s2" | "ult"] : null;
        const gTitle = hm ? hm.name : (item.name[l] || item.name.en);
        const gDesc = hm ? hm.desc : (item.desc[l] || item.desc.en);
        return `
        <div class="skill-guide-card">
          <div class="skill-guide-head">
            <span class="skill-guide-title">${escapeHtml(gTitle)}</span>
            <span class="skill-guide-meta">${escapeHtml(dispKey)} · ${item.cost}</span>
          </div>
          <p class="skill-guide-desc">${escapeHtml(gDesc)}</p>
        </div>
      `;
      }).join("");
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
    ["shop-dialog", "skills-dialog", "lore-dialog", "pause-dialog", "keybinds-dialog"].forEach(id => {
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
          if (id === "recall" && deps.STATUS_SKILLS?.length) {
            const activeSt = deps.STATUS_SKILLS.find((s: any) => s.id === deps.getSelectedStatusSkillId()) || deps.STATUS_SKILLS[0];
            tipEl.textContent = `${activeSt.name[deps.getLang()] || activeSt.name.en} (0 MP · ${activeSt.cd}s CD) — ${activeSt.desc[deps.getLang()] || activeSt.desc.en}`;
          } else {
            const hKeyTip = deps.getState()?.kai?.heroKey || "kai";
            const hmMap = getHeroSkillLabels(hKeyTip, deps.getLang());
            const hm = (id === "attack" || id === "s1" || id === "s2" || id === "ult") ? hmMap[id as "attack" | "s1" | "s2" | "ult"] : null;
            const tName = hm ? hm.name : (entry.name[deps.getLang()] || entry.name.en);
            const tDesc = hm ? hm.desc : (entry.desc[deps.getLang()] || entry.desc.en);
            tipEl.textContent = `${tName} (${entry.cost}) — ${tDesc}`;
          }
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
      if (document.querySelector("dialog[open]")) return;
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
    document.getElementById("btn-export-telemetry")?.addEventListener("click", () => {
      if (deps.exportMatchTelemetry) {
        deps.exportMatchTelemetry(true);
        const btn = document.getElementById("btn-export-telemetry");
        if (btn) {
          btn.textContent = t("exportMatchJsonDone");
          setTimeout(() => { btn.textContent = t("exportMatchJson"); }, 1800);
        }
      }
    });
    document.getElementById("btn-close-lore")!.addEventListener("click", () => closeModalAndResume("lore-dialog"));

    /* Mouse basic attack merged into unified deps.getCanvas()! pointerdown above */

    window.addEventListener("keydown", e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (deps.isListeningInvKey()) return;
      const kbDlg = (document.getElementById("keybinds-dialog") as HTMLDialogElement | null);
      if (kbDlg && kbDlg.open) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const shopDlg = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
      const pauseDlg = (document.getElementById("pause-dialog") as HTMLDialogElement | null);
      const anyModalOpen = Boolean(document.querySelector("dialog[open]"));
      const kb = deps.getKeybinds();
      const action = resolveActionForEventCode(kb, e.code);

      if (e.code === "Escape" && !anyModalOpen && deps.getState()?.mouseCtrl?.armedSkill) {
        e.preventDefault();
        const mcEsc = ensureMouseControlState(deps.getState()!);
        mcEsc.armedSkill = null;
        mcEsc.armedInvSlot = null;
        syncArmedSkillUi();
        return;
      }
      if (e.code === "Escape" && deps.isHudInvEditMode() && !anyModalOpen) {
        e.preventDefault();
        deps.exitHudInvEditMode();
        return;
      }
      if (e.code === "Escape" || action === "pause") {
        closeHudTools();
        if (shopDlg && shopDlg.open) { closeShopDialog(); return; }
        const skillsDlg = (document.getElementById("skills-dialog") as HTMLDialogElement | null);
        if (skillsDlg && skillsDlg.open) { closeModalAndResume("skills-dialog"); return; }
        const loreDlg = (document.getElementById("lore-dialog") as HTMLDialogElement | null);
        if (loreDlg && loreDlg.open) { closeModalAndResume("lore-dialog"); return; }
        const startDlg = (document.getElementById("start-dialog") as HTMLDialogElement | null);
        if (startDlg && startDlg.open && deps.getState()?.running && !deps.getState()?.ended) {
          restoreSetupSnapshot();
          startDlg.close();
          resumeIfNoModal();
          return;
        }
        if (deps.getState()! && deps.getState()!.running && !deps.getState()!.ended && !anyModalOpen) { e.preventDefault(); openPauseDialog(); }
        else if (pauseDlg && pauseDlg.open) resumeFromPause();
        return;
      }
      if (action === "shop") {
        if (shopDlg && shopDlg.open) closeShopDialog();
        else if (!anyModalOpen) openShopDialog();
        return;
      }
      if (anyModalOpen || !deps.getState() || !deps.getState()!.running || deps.getState()!.paused) return;
      AUDIO.arm();
      KEYS.add(e.code);
      if (e.code === "Space" || e.code === "Tab" || /^F([1-9]|1[0-2])$/.test(e.code) || e.code.startsWith("Arrow")) {
        e.preventDefault();
      }
      const clearArmedOnHotkey = () => {
        const stHk = deps.getState();
        if (stHk?.mouseCtrl?.armedSkill) {
          const mcHk = ensureMouseControlState(stHk);
          mcHk.armedSkill = null;
          mcHk.armedInvSlot = null;
          syncArmedSkillUi();
        }
      };
      const getKeyboardAimDir = (stHk: any): { ux: number; uy: number } => {
        let kx = 0, ky = 0;
        if (isMovementPressed(kb, KEYS, "moveUp")) ky -= 1;
        if (isMovementPressed(kb, KEYS, "moveDown")) ky += 1;
        if (isMovementPressed(kb, KEYS, "moveLeft")) kx -= 1;
        if (isMovementPressed(kb, KEYS, "moveRight")) kx += 1;
        const kLen = Math.hypot(kx, ky);
        if (kLen > 0.05) return { ux: kx / kLen, uy: ky / kLen };
        const vx = stHk?.kai?.vx || 0;
        const vy = stHk?.kai?.vy || 0;
        const vLen = Math.hypot(vx, vy);
        if (vLen > 14) return { ux: vx / vLen, uy: vy / vLen };
        const fDir = (stHk?.kai?.facing ?? 1) >= 0 ? 1 : -1;
        return { ux: fDir, uy: 0 };
      };
      const resolveArmedAimDelta = (stHk: any, mcHk: any, defaultDist: number): { dx: number; dy: number } => {
        if (mcHk.aimSource === "mouse" && mcHk.hasCursor && stHk?.kai) {
          const mdx = mcHk.worldX - stHk.kai.x;
          const mdy = mcHk.worldY - stHk.kai.y;
          if (Math.hypot(mdx, mdy) > 1) return { dx: mdx, dy: mdy };
        }
        const ux = Number.isFinite(mcHk.kbAimX) ? mcHk.kbAimX : ((stHk?.kai?.facing ?? 1) >= 0 ? 1 : -1);
        const uy = Number.isFinite(mcHk.kbAimY) ? mcHk.kbAimY : 0;
        const uLen = Math.hypot(ux, uy) || 1;
        return { dx: (ux / uLen) * defaultDist, dy: (uy / uLen) * defaultDist };
      };
      const toggleArmOrAimCast = (slot: "s1" | "s2" | "flicker", fireAimed: (dx: number, dy: number) => void, defaultDist: number) => {
        const stHk = deps.getState();
        if (!stHk) { clearArmedOnHotkey(); fireAimed(0, 0); return; }
        const lockSlot = slot === "flicker" ? "spell" : slot;
        if (!isSkillUnlocked(lockSlot, stHk.kai?.level || 1)) {
          clearArmedOnHotkey();
          fireAimed(0, 0);
          return;
        }
        const mcHk = ensureMouseControlState(stHk);
        if (mcHk.armedSkill === slot) {
          const { dx, dy } = resolveArmedAimDelta(stHk, mcHk, defaultDist);
          mcHk.armedSkill = null;
          mcHk.armedInvSlot = null;
          syncArmedSkillUi();
          fireAimed(dx, dy);
        } else {
          const initAim = getKeyboardAimDir(stHk);
          mcHk.armedSkill = slot;
          mcHk.armedInvSlot = null;
          mcHk.aimSource = "keyboard";
          mcHk.kbAimX = initAim.ux;
          mcHk.kbAimY = initAim.uy;
          syncArmedSkillUi();
        }
      };
      if (action === "attack") { if (!e.repeat) { clearArmedOnHotkey(); castBasicAttack(); } }
      else if (action === "recall") { if (!e.repeat) { clearArmedOnHotkey(); castSkill("status_hex", 0, 0); } }
      else if (action === "regen") { if (!e.repeat) { clearArmedOnHotkey(); castSkill("regen", 0, 0); } }
      else if (action === "spell") {
        if (!e.repeat) {
          const isFlicker = (deps.getSelectedSpellId?.() || "flicker") === "flicker";
          if (isFlicker) toggleArmOrAimCast("flicker", (dx, dy) => castSkill("spell", dx, dy), 235);
          else { clearArmedOnHotkey(); castSkill("spell", 0, 0); }
        }
      }
      else if (action === "s1") { if (!e.repeat) toggleArmOrAimCast("s1", (dx, dy) => castSkill("s1", dx, dy), 540); }
      else if (action === "s2") { if (!e.repeat) toggleArmOrAimCast("s2", (dx, dy) => castSkill("s2", dx, dy), 166); }
      else if (action === "ult") { if (!e.repeat) { clearArmedOnHotkey(); castSkill("ult", 0, 0); } }
      else if (action === "overdrive") { if (!e.repeat) { clearArmedOnHotkey(); triggerOverdrive(); } }
      else if (action === "duoCombo") { if (!e.repeat) { clearArmedOnHotkey(); deps.triggerPartnerDuoCombo?.(); } }
      else if (action === "zoom") { if (!e.repeat) toggleCameraZoom(); }
      else if (action === "stanceGuard") { if (!e.repeat) setPartnerStance("guard"); }
      else if (action === "stancePush") { if (!e.repeat) setPartnerStance("push"); }
      else if (action === "stanceHunt") { if (!e.repeat) setPartnerStance("hunt"); }
      else if (action && /^inv[1-6]$/.test(action)) {
        if (!e.repeat) {
          const idx = parseInt(action.slice(3), 10) - 1;
          const stHk = deps.getState();
          const sl = stHk?.kai?.inventory?.[idx];
          if (stHk && sl && sl.kind === "consumable" && sl.id === "spy_ward") {
            const mcHk = ensureMouseControlState(stHk);
            if (mcHk.armedSkill === "spy_ward" && mcHk.armedInvSlot === idx) {
              const { dx, dy } = resolveArmedAimDelta(stHk, mcHk, 220);
              mcHk.armedSkill = null;
              mcHk.armedInvSlot = null;
              syncArmedSkillUi();
              useInventorySlot(idx, stHk.kai.x + dx, stHk.kai.y + dy);
            } else {
              const initAim = getKeyboardAimDir(stHk);
              mcHk.armedSkill = "spy_ward";
              mcHk.armedInvSlot = idx;
              mcHk.aimSource = "keyboard";
              mcHk.kbAimX = initAim.ux;
              mcHk.kbAimY = initAim.uy;
              syncArmedSkillUi();
            }
          } else {
            clearArmedOnHotkey();
            useInventorySlot(idx);
          }
        }
      }
      else if (action === null && e.code === "F9") {
        if (e.repeat) return;
        if (deps.getState()! && deps.getState()!.terrain) {
          deps.getState()!.terrain.debug = !deps.getState()!.terrain.debug;
          const dbgLbl = deps.getLang() === "zh" ? (deps.getState()!.terrain.debug ? "地形除錯 開啟" : "地形除錯 關閉") : (deps.getState()!.terrain.debug ? "Terrain Debug ON" : "Terrain Debug OFF");
          addPopup(deps.getState()!.kai.x, deps.getState()!.kai.y - 54, dbgLbl, "#38bdf8");
        }
      }
    });
    window.addEventListener("keyup", e => {
      KEYS.delete(e.code);
      // macOS Cmd+Tab swallows letter keyup events; clear movement keys when Meta is released
      if (e.code === "MetaLeft" || e.code === "MetaRight") KEYS.clear();
    });
    window.addEventListener("blur", clearInputs);
    window.addEventListener("focus", clearInputs);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && deps.getState()! && deps.getState()!.running && !deps.getState()!.paused && !deps.getState()!.ended) openPauseDialog();
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        if (entries[0] && !entries[0].isIntersecting && deps.getState()! && deps.getState()!.running && !deps.getState()!.paused && !deps.getState()!.ended) openPauseDialog();
      }, { threshold: 0.05 });
      const cv = deps.getCanvas();
      if (cv) io.observe(cv);
    }
  }


  return {
    bindControls,
    syncArmedSkillUi,
  };
}
