import { deploySpyWard } from "./fogAndWards";
import { getPreBattleSecondsLeft, isPreBattleActive, shouldShowRecommendedOpener } from "./preBattle";
import type {
  ConsumableDef,
  GameState,
  HeroKai,
  InventorySlot,
  KingdomBoostDef,
  LangCode,
  MythicRelicDef,
  RelicDef,
  RivalHero,
  SkillUpgradeDef,
} from "./engineTypes";
import { escapeHtml, iconBgPos } from "./hudHelpers";
import { SPECIAL_BOSS_RELIC } from "./neutralBoss";
import {
  formatKeyCode,
  isValidBindCode,
  rebindAction,
  saveKeybinds,
  type KeybindAction,
  type KeybindMap,
} from "./keybinds";

export interface EnemyTargetHit {
  type: string;
  ref: any;
  dist: number;
}

export interface AtelierShopDeps {
  getState: () => GameState | null;
  getWorld?: () => any;
  getLang: () => LangCode;
  getActiveShopTab: () => string;
  getKeybinds: () => KeybindMap;
  setKeybinds: (kb: KeybindMap) => void;
  syncKeybindUi: () => void;
  openKeybindsFromShop: () => void;
  castSkill?: (slot: string, aimX: number, aimY: number) => void;
  t: (key: string) => string;
  ASSETS: { relics: string; consumables: string; skills: string; [k: string]: string };
  RELICS: RelicDef[];
  MYTHIC_RELICS: (MythicRelicDef & { activeCd?: number })[];
  CONSUMABLES: ConsumableDef[];
  SKILL_UPGRADES: SkillUpgradeDef[];
  KINGDOM_BOOSTS: KingdomBoostDef[];
  AUDIO: Record<string, any>;
  isKaiAtBaseShop: () => boolean;
  clearInputs: () => void;
  resetLastTs: () => void;
  addPopup: (x: number, y: number, text: string, color: string) => void;
  addShockwave: (x: number, y: number, r: number, color: string) => void;
  spawnParticles: (x: number, y: number, color: string, count: number) => void;
  showAnnouncer: (text: string) => void;
  addResonance: (amount: number) => void;
  cleanseStatuses: (unit: HeroKai) => void;
  getEnemyTargetsInRange: (x: number, y: number, r: number) => EnemyTargetHit[];
  damageTarget: (target: EnemyTargetHit, amount: number, isSkill?: boolean, src?: string) => void;
  spawnMinionWave: (boosted?: boolean) => void;
}

export function createAtelierShop(deps: AtelierShopDeps) {
  const {
    t,
    ASSETS,
    RELICS,
    MYTHIC_RELICS,
    CONSUMABLES,
    SKILL_UPGRADES,
    KINGDOM_BOOSTS,
    AUDIO,
    isKaiAtBaseShop,
    clearInputs,
    addPopup,
    addShockwave,
    spawnParticles,
    showAnnouncer,
    addResonance,
    cleanseStatuses,
    getEnemyTargetsInRange,
    damageTarget,
    spawnMinionWave,
  } = deps;

  function getItemMeta(slot: InventorySlot | null): RelicDef | MythicRelicDef | ConsumableDef | null {
    if (!slot) return null;
    if (slot.kind === "boss_relic") return SPECIAL_BOSS_RELIC as unknown as RelicDef;
    if (slot.kind === "relic") return RELICS.find((x) => x.id === slot.id) || null;
    if (slot.kind === "mythic") return MYTHIC_RELICS.find((x) => x.id === slot.id) || null;
    return CONSUMABLES.find((x) => x.id === slot.id) || null;
  }

  function craftMythicRelic(mythicId: string) {
    const k = deps.getState()!.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const m = MYTHIC_RELICS.find((x) => x.id === mythicId);
    if (!m || k.relics.includes(m.id) || k.shards < m.forgeFee) return;
    const idxA = k.inventory.findIndex((x) => x && x.kind === "relic" && x.id === m.recipe[0]);
    const idxB = k.inventory.findIndex((x, i) => i !== idxA && x && x.kind === "relic" && x.id === m.recipe[1]);
    if (idxA === -1 || idxB === -1) { addPopup(k.x, k.y - 44, t("needMats"), "#f87171"); AUDIO.sfx("warn"); return; }
    const rA = RELICS.find((x) => x.id === m.recipe[0]);
    const rB = RELICS.find((x) => x.id === m.recipe[1]);
    if (rA && typeof rA.unapply === "function") rA.unapply(k);
    if (rB && typeof rB.unapply === "function") rB.unapply(k);
    k.relics = k.relics.filter((id) => id !== m.recipe[0] && id !== m.recipe[1]);
    const prevCd = (k.itemCds && k.itemCds[m.id]) ? k.itemCds[m.id] : 0;
    k.inventory[idxA] = { kind: "mythic", id: m.id, qty: 1, cd: prevCd };
    k.inventory[idxB] = null;
    k.shards -= m.forgeFee;
    k.relics.push(m.id);
    m.apply(k);
    AUDIO.sfx("craft");
    addShockwave(k.x, k.y, 150, "#f59e0b");
    spawnParticles(k.x, k.y, "#fde047", 26);
    addPopup(k.x, k.y - 48, `${t("craftedTag")} ${m.name[deps.getLang()]}`, "#fde047");
    showAnnouncer(`${t("craftedTag")} ${m.name[deps.getLang()]}`);
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  let lastShopFocusEl: HTMLElement | null = null;
  let listeningInvSlot: number | null = null;
  let hudInvEditMode = false;
  let invKeyHintMsg = "";
  let suppressClickUntil = 0;
  let invKeyListenerBound = false;

  function setInvKeyHint(msg: string) {
    invKeyHintMsg = msg;
    const shopHint = document.getElementById("shop-inv-key-hint");
    if (shopHint) {
      shopHint.hidden = !msg;
      shopHint.textContent = msg;
    }
    const hudHint = document.getElementById("hud-keybind-prompt");
    if (hudHint) {
      const showHud = Boolean(msg) || hudInvEditMode;
      hudHint.hidden = !showHud;
      hudHint.textContent = msg || (hudInvEditMode ? t("hudInvEditOn") : "");
    }
  }

  function swapInventorySlots(fromIdx: number, toIdx: number) {
    const st = deps.getState();
    if (!st || !st.kai) return;
    if (fromIdx < 0 || fromIdx > 5 || toIdx < 0 || toIdx > 5 || fromIdx === toIdx) return;
    const inv = st.kai.inventory;
    const tmp = inv[fromIdx];
    inv[fromIdx] = inv[toIdx];
    inv[toIdx] = tmp;
    AUDIO.sfx("buy");
    renderEquippedStrip();
    const shopDlg = document.getElementById("shop-dialog") as HTMLDialogElement | null;
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function findSlotAtPoint(container: HTMLElement, selector: string, cx: number, cy: number): HTMLElement | null {
    const slots = Array.from(container.querySelectorAll<HTMLElement>(selector));
    for (const el of slots) {
      const r = el.getBoundingClientRect();
      if (cx >= r.left - 4 && cx <= r.right + 4 && cy >= r.top - 4 && cy <= r.bottom + 4) {
        return el;
      }
    }
    return null;
  }

  function wireInventoryDrag(container: HTMLElement, slotSelector: string) {
    if (container.dataset.dragBound === "1") return;
    container.dataset.dragBound = "1";
    container.addEventListener("pointerdown", (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      const target = ev.target as HTMLElement | null;
      if (!target || target.closest(".shop-sell-btn") || target.closest(".shop-inv-key-btn")) return;
      const srcEl = target.closest<HTMLElement>(slotSelector);
      if (!srcEl) return;
      const fromIdx = Number(srcEl.dataset.invSlot ?? srcEl.dataset.slotIdx);
      if (!Number.isInteger(fromIdx) || fromIdx < 0 || fromIdx > 5) return;
      const st = deps.getState();
      if (!st || !st.kai) return;
      if (hudInvEditMode && slotSelector === ".eq-slot") return;

      const startX = ev.clientX;
      const startY = ev.clientY;
      let dragging = false;
      let ghost: HTMLDivElement | null = null;
      let activeDropEl: HTMLElement | null = null;

      const clearHover = () => {
        if (activeDropEl) { activeDropEl.classList.remove("is-drop-target"); activeDropEl = null; }
      };

      const onMove = (mv: PointerEvent) => {
        if (mv.pointerId !== ev.pointerId) return;
        const dist = Math.hypot(mv.clientX - startX, mv.clientY - startY);
        if (!dragging && dist >= 10) {
          dragging = true;
          srcEl.classList.add("is-dragging");
          ghost = document.createElement("div");
          ghost.className = "inv-drag-ghost";
          const slotItem = st.kai.inventory[fromIdx];
          if (slotItem) {
            const meta = getItemMeta(slotItem);
            if (meta) {
              if ((meta as any).imgKey && ASSETS[(meta as any).imgKey]) {
                ghost.style.backgroundImage = `url('${ASSETS[(meta as any).imgKey]}')`;
                ghost.style.backgroundSize = "contain";
                ghost.style.backgroundPosition = "center";
              } else {
                const sheet = (slotItem.kind === "relic" || slotItem.kind === "mythic") ? ASSETS.relics : ASSETS.consumables;
                ghost.style.backgroundImage = `url('${sheet}')`;
                ghost.style.backgroundPosition = iconBgPos(meta.col, meta.row);
              }
            }
          } else {
            ghost.textContent = String(fromIdx + 1);
          }
          document.body.appendChild(ghost);
        }
        if (dragging && ghost) {
          ghost.style.left = `${mv.clientX}px`;
          ghost.style.top = `${mv.clientY}px`;
          const over = findSlotAtPoint(container, slotSelector, mv.clientX, mv.clientY);
          if (over !== activeDropEl) {
            clearHover();
            if (over && over !== srcEl) {
              over.classList.add("is-drop-target");
              activeDropEl = over;
            }
          }
        }
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", cleanup);
        srcEl.classList.remove("is-dragging");
        clearHover();
        if (ghost) { ghost.remove(); ghost = null; }
      };

      const onUp = (up: PointerEvent) => {
        if (up.pointerId !== ev.pointerId) return;
        const wasDragging = dragging;
        const dropEl = wasDragging ? findSlotAtPoint(container, slotSelector, up.clientX, up.clientY) : null;
        cleanup();
        if (wasDragging) {
          suppressClickUntil = performance.now() + 260;
          if (dropEl && dropEl !== srcEl) {
            const toIdx = Number(dropEl.dataset.invSlot ?? dropEl.dataset.slotIdx);
            if (Number.isInteger(toIdx) && toIdx >= 0 && toIdx <= 5 && toIdx !== fromIdx) {
              swapInventorySlots(fromIdx, toIdx);
            }
          }
        }
      };

      const onCancel = (cc: PointerEvent) => {
        if (cc.pointerId !== ev.pointerId) return;
        cleanup();
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", cleanup);
    });
  }

  function startInvKeyListen(slotIdx: number) {
    if (slotIdx < 0 || slotIdx > 5) return;
    listeningInvSlot = slotIdx;
    const kb = deps.getKeybinds();
    const curLbl = formatKeyCode(kb[`inv${slotIdx + 1}` as KeybindAction], deps.getLang());
    setInvKeyHint(`${t("invPressKeyPrefix")} ${slotIdx + 1} [${curLbl}] ${t("invEscCancel")}`);
    renderEquippedStrip();
    const shopDlg = document.getElementById("shop-dialog") as HTMLDialogElement | null;
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function cancelInvKeyListen() {
    if (listeningInvSlot === null) return;
    listeningInvSlot = null;
    setInvKeyHint("");
    renderEquippedStrip();
    const shopDlg = document.getElementById("shop-dialog") as HTMLDialogElement | null;
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function toggleHudInvEditMode() {
    hudInvEditMode = !hudInvEditMode;
    if (!hudInvEditMode) listeningInvSlot = null;
    const btn = document.getElementById("btn-hud-inv-keys");
    if (btn) btn.setAttribute("aria-pressed", String(hudInvEditMode));
    setInvKeyHint(hudInvEditMode ? t("hudInvEditOn") : "");
    renderEquippedStrip();
  }

  function exitHudInvEditMode() {
    if (!hudInvEditMode && listeningInvSlot === null) return;
    hudInvEditMode = false;
    listeningInvSlot = null;
    const btn = document.getElementById("btn-hud-inv-keys");
    if (btn) btn.setAttribute("aria-pressed", "false");
    setInvKeyHint("");
    renderEquippedStrip();
  }

  function bindInventoryControls() {
    if (invKeyListenerBound) return;
    invKeyListenerBound = true;
    document.getElementById("btn-shop-open-keybinds")?.addEventListener("click", () => {
      cancelInvKeyListen();
      deps.openKeybindsFromShop();
    });
    window.addEventListener("keydown", (e: KeyboardEvent) => {
      if (listeningInvSlot === null) return;
      const otherOpen = Array.from(document.querySelectorAll("dialog[open]")).some((d) => d.id !== "shop-dialog");
      if (otherOpen) {
        cancelInvKeyListen();
        return;
      }
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        cancelInvKeyListen();
        return;
      }
      if (!isValidBindCode(e.code)) {
        setInvKeyHint(t("keybindsInvalid"));
        return;
      }
      const slotIdx = listeningInvSlot;
      const act = `inv${slotIdx + 1}` as KeybindAction;
      const res = rebindAction(deps.getKeybinds(), act, e.code);
      deps.setKeybinds(res.map);
      saveKeybinds(res.map);
      listeningInvSlot = null;
      const msg = `${t("keybindsSaved")} #${slotIdx + 1} → ${formatKeyCode(e.code, deps.getLang())}`;
      setInvKeyHint(msg);
      deps.syncKeybindUi();
      const shopDlg = document.getElementById("shop-dialog") as HTMLDialogElement | null;
      if (shopDlg && shopDlg.open) renderShopDialog();
      setTimeout(() => {
        if (listeningInvSlot === null && invKeyHintMsg === msg) {
          setInvKeyHint(hudInvEditMode ? t("hudInvEditOn") : "");
        }
      }, 1800);
    }, true);
  }

  function isRelicCoveredByMythic(k: { relics: string[] }, relicId: string): boolean {
    return MYTHIC_RELICS.some((m) => k.relics.includes(m.id) && m.recipe.includes(relicId));
  }

  function buyRelic(relicId: string) {
    const k = deps.getState()!.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const r = RELICS.find((x) => x.id === relicId);
    if (!r) return;
    const coveredByMythic = isRelicCoveredByMythic(k, r.id);
    if (!r || k.relics.includes(r.id) || coveredByMythic || k.shards < r.cost) return;
    const emptyIdx = k.inventory.findIndex((x) => x === null);
    if (emptyIdx === -1) { addPopup(k.x, k.y - 44, t("invFull"), "#f87171"); AUDIO.sfx("warn"); return; }
    k.shards -= r.cost;
    k.relics.push(r.id);
    k.inventory[emptyIdx] = { kind: "relic", id: r.id, qty: 1 };
    r.apply(k);
    AUDIO.sfx("buy");
    addPopup(k.x, k.y - 36, r.name[deps.getLang()], "#fbbf24");
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function buyConsumable(itemId: string) {
    const k = deps.getState()!.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const c = CONSUMABLES.find((x) => x.id === itemId);
    if (!c || k.shards < c.cost) return;
    let slotIdx = k.inventory.findIndex((x) => x && x.kind === "consumable" && x.id === c.id && x.qty < c.maxStack);
    if (slotIdx === -1) slotIdx = k.inventory.findIndex((x) => x === null);
    if (slotIdx === -1) { addPopup(k.x, k.y - 44, t("invFull"), "#f87171"); AUDIO.sfx("warn"); return; }
    k.shards -= c.cost;
    const existing = k.inventory[slotIdx];
    if (existing) existing.qty += 1;
    else k.inventory[slotIdx] = { kind: "consumable", id: c.id, qty: 1 };
    AUDIO.sfx("buy");
    addPopup(k.x, k.y - 36, `+1 ${c.name[deps.getLang()]}`, "#34d399");
    updateShopUI();
    renderEquippedStrip();
    renderShopDialog();
  }

  function sellInventorySlot(slotIdx: number) {
    if (!deps.getState()) return;
    const k = deps.getState()!.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const slot = k.inventory[slotIdx];
    if (!slot) return;
    const meta = getItemMeta(slot);
    if (!meta) return;
    let refund = 0;
    if (slot.kind === "relic" || slot.kind === "mythic" || slot.kind === "boss_relic") {
      if ("unapply" in meta && typeof meta.unapply === "function") meta.unapply(k);
      k.relics = k.relics.filter((id) => id !== slot.id);
      if (slot.kind === "boss_relic") k.hasSpecialRelic = false;
      refund = Math.round((meta.cost || 0) * 0.7);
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

  function useInventorySlot(slotIdx: number, targetX?: number, targetY?: number) {
    const st = deps.getState();
    if (!st || !st.running || st.paused || st.ended) return;
    if (isPreBattleActive(st)) {
      const kLocked = st.kai;
      addPopup(kLocked.x, kLocked.y - 54, t("preBattleLocked").replace("{s}", String(getPreBattleSecondsLeft(st))), "#fde047");
      return;
    }
    const k = deps.getState()!.kai;
    if (k.respawnTimer > 0) return;
    const slot = k.inventory[slotIdx];
    if (!slot) return;
    if (slot.kind === "mythic") {
      const m = MYTHIC_RELICS.find((x) => x.id === slot.id);
      if (!m || (slot.cd || 0) > 0) return;
      AUDIO.arm();
      AUDIO.sfx("mythic_cast");
      if (m.id === "celestial_lotus_scepter") {
        addShockwave(k.x, k.y, 290, "#fde047");
        deps.getState()!.vfxBursts.push({ x: k.x, y: k.y, row: 2, rot: 0, size: 320, life: 0.45, maxLife: 0.45 });
        spawnParticles(k.x, k.y, "#fde047", 26);
        getEnemyTargetsInRange(k.x, k.y, 290).forEach(tObj => damageTarget(tObj, 210, true, "item"));
        k.mp = Math.min(k.maxMp, k.mp + 180);
        addPopup(k.x, k.y - 48, `${m.name[deps.getLang()]} · +180 MP`, "#fde047");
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
        deps.getState()!.vfxBursts.push({ x: k.x, y: k.y, row: 3, rot: 0, size: 320, life: 0.48, maxLife: 0.48 });
        spawnParticles(k.x, k.y, "#f59e0b", 28);
        getEnemyTargetsInRange(k.x, k.y, 270).forEach(tObj => {
          if (tObj.ref && (tObj.type === "rival" || tObj.type === "enemy")) {
            tObj.ref.stunTimer = Math.max(tObj.ref.stunTimer || 0, 2.0);
            addPopup(tObj.ref.x, tObj.ref.y - 52, t("stunnedTag"), "#fde047");
          }
          damageTarget(tObj, 240, true, "item");
        });
        addResonance(25);
        addPopup(k.x, k.y - 48, `${m.name[deps.getLang()]} · 2s STUN`, "#f59e0b");
      }
      slot.cd = m.activeCd ?? m.active?.cd ?? 30;
      if (k.itemCds) k.itemCds[m.id] = m.activeCd ?? m.active?.cd ?? 30;
      renderEquippedStrip();
      return;
    }
    if (slot.kind !== "consumable") return;
    const c = CONSUMABLES.find((x) => x.id === slot.id);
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
      addPopup(k.x, k.y - 44, c.name[deps.getLang()], "#fde047");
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
      const rivals = (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3]).filter((r): r is RivalHero => Boolean(r) && r.respawnTimer <= 0);
      rivals.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
      let hitTarget = null;
      if (rivals.length && Math.hypot(rivals[0].x - k.x, rivals[0].y - k.y) <= 560) {
        const rv = rivals[0];
        hitTarget = { type: "rival", ref: rv, dist: Math.hypot(rv.x - k.x, rv.y - k.y) };
      } else {
        const near = getEnemyTargetsInRange(k.x, k.y, 520).filter(tObj => tObj.type === "enemy" || tObj.type === "rival").sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0));
        if (near.length) hitTarget = near[0];
      }
      if (!hitTarget) { addPopup(k.x, k.y - 44, deps.getLang() === "zh" ? "範圍內無敵人" : "No target in range", "#fbbf24"); return; }
      hitTarget.ref.stunTimer = Math.max(hitTarget.ref.stunTimer || 0, 1.3);
      damageTarget(hitTarget, 185, true, "item");
      addShockwave(hitTarget.ref.x, hitTarget.ref.y, 110, "#fb923c");
      spawnParticles(hitTarget.ref.x, hitTarget.ref.y, "#fde047", 20);
      AUDIO.sfx("stun");
      addPopup(hitTarget.ref.x, hitTarget.ref.y - 54, `${t("stunnedTag")} -185`, "#fde047");
    } else if (c.id === "spy_ward") {
      const worldRef = deps.getWorld ? deps.getWorld() : { W: 3200, H: 1400 };
      let wx = k.x + (k.facing || 1) * 34;
      let wy = k.y;
      if (typeof targetX === "number" && typeof targetY === "number" && Number.isFinite(targetX) && Number.isFinite(targetY)) {
        const dx = targetX - k.x;
        const dy = targetY - k.y;
        const d = Math.hypot(dx, dy);
        const maxPlace = 360;
        if (d > maxPlace && d > 0) {
          wx = k.x + (dx / d) * maxPlace;
          wy = k.y + (dy / d) * maxPlace;
        } else {
          wx = targetX;
          wy = targetY;
        }
      }
      const ward = deploySpyWard(deps.getState()!, "ally", wx, wy, worldRef);
      addShockwave(ward.x, ward.y, 165, "#34d399");
      spawnParticles(ward.x, ward.y, "#fde047", 20);
      AUDIO.sfx("potion");
      addPopup(ward.x, ward.y - 46, deps.getLang() === "zh" ? "偵察明燈 · 5:00（90秒隱形）" : "SPY WARD · 5:00 (90s Stealth)", "#6ee7b7");
    } else if (c.id === "lantern_ward") {
      k.wardTimer = Math.max(k.wardTimer || 0, 8.0);
      (deps.getState()!.enemyHeroes || [deps.getState()!.rival, deps.getState()!.rival2, deps.getState()!.rival3]).forEach((rv) => { if (rv) rv.stealthRevealT = Math.max(rv.stealthRevealT || 0, 8.0); });
      const allyTowers = deps.getState()!.towers.filter((tw) => tw.team === "ally" && tw.hp > 0);
      if (allyTowers.length) {
        allyTowers.sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y));
        const tw = allyTowers[0];
        tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.14));
        addShockwave(tw.x, tw.y, 120, "#fde047");
        addPopup(tw.x, tw.y - 70, "+14% TOWER HP", "#fde047");
      }
      AUDIO.sfx("potion");
      addPopup(k.x, k.y - 44, deps.getLang() === "zh" ? "照亮全草叢 8s!" : "BUSHES REVEALED 8s!", "#fde047");
    }

    slot.qty -= 1;
    if (slot.qty <= 0) k.inventory[slotIdx] = null;
    renderEquippedStrip();
    updateShopUI();
    const shopDlg = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function buySkillUpgrade(upId: string, allowInLane = false) {
    const k = deps.getState()!.kai;
    if (!allowInLane && !isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const u = SKILL_UPGRADES.find((x) => x.id === upId);
    if (!u) return;
    const cur = k.skillRanks[u.slot];
    const price = u.cost * cur;
    if (cur >= u.maxRank || k.shards < price) return;
    k.shards -= price;
    k.skillRanks[u.slot]++;
    AUDIO.sfx("buy");
    addShockwave(k.x, k.y, 76, "#fde047");
    spawnParticles(k.x, k.y, "#fde047", 10);
    addPopup(k.x, k.y - 38, `▲ ${u.slot.toUpperCase()} Lv.${k.skillRanks[u.slot]}`, "#fde047");
    updateShopUI();
    const shopDlg = document.getElementById("shop-dialog") as HTMLDialogElement | null;
    if (shopDlg && shopDlg.open) renderShopDialog();
  }

  function getKingdomBoostAvailability(boostId: string): { ok: boolean; reasonZh: string; reasonEn: string; metaText?: string } {
    const st = deps.getState();
    if (!st) return { ok: false, reasonEn: "Unavailable", reasonZh: "暫不可用" };
    const k = st.kai;
    if (boostId === "boost_towers") {
      const needsTower = st.towers.some((tw) => tw.team === "ally" && tw.hp > 0 && tw.hp < tw.maxHp);
      const needsHeart = Boolean(st.heart && st.heart.hp < st.heart.maxHp);
      return (needsTower || needsHeart)
        ? { ok: true, reasonEn: "", reasonZh: "" }
        : { ok: false, reasonEn: "All Towers Full HP", reasonZh: "塔與聖心已滿血" };
    }
    if (boostId === "boost_wave") {
      const wAny = deps.getWorld?.() as any;
      const laneCount = (wAny && Array.isArray(wAny.lanes) && wAny.lanes.length) ? wAny.lanes.length : 1;
      const maxAllies = 18 * laneCount;
      const curAllies = (st.allies || []).length;
      const hasRoom = curAllies < maxAllies;
      return hasRoom
        ? { ok: true, reasonEn: "", reasonZh: "", metaText: `${curAllies}/${maxAllies}` }
        : { ok: false, reasonEn: `Vanguard Cap (${curAllies}/${maxAllies})`, reasonZh: `先鋒已達上限 (${curAllies}/${maxAllies})`, metaText: `${curAllies}/${maxAllies}` };
    }
    if (boostId === "boost_elixir") {
      const curRes = typeof st.resonance === "number" ? st.resonance : (k.resonance || 0);
      const needsElixir = k.hp < k.maxHp || k.mp < k.maxMp || curRes < 100;
      return needsElixir
        ? { ok: true, reasonEn: "", reasonZh: "" }
        : { ok: false, reasonEn: "HP/MP/Resonance Full", reasonZh: "狀態已全滿" };
    }
    return { ok: true, reasonEn: "", reasonZh: "" };
  }

  function buyKingdomBoost(boostId: string) {
    const st = deps.getState();
    if (!st) return;
    const k = st.kai;
    if (!isKaiAtBaseShop()) { addPopup(k.x, k.y - 44, t("shopAtBaseLock"), "#fbbf24"); return; }
    const b = KINGDOM_BOOSTS.find((x) => x.id === boostId);
    if (!b || k.shards < b.cost) return;
    const avail = getKingdomBoostAvailability(b.id);
    if (!avail.ok) {
      addPopup(k.x, k.y - 42, deps.getLang() === "zh" ? avail.reasonZh : avail.reasonEn, "#fbbf24");
      renderShopDialog();
      return;
    }
    if (b.id === "boost_wave") {
      const spawned = spawnMinionWave(true);
      if (typeof spawned === "number" && spawned <= 0) {
        addPopup(k.x, k.y - 42, deps.getLang() === "zh" ? "先鋒人數已滿，未扣除星塵" : "Vanguard Cap Full — No Shards Spent", "#fbbf24");
        renderShopDialog();
        return;
      }
    } else if (b.id === "boost_towers") {
      st.towers.forEach((tw) => {
        if (tw.team === "ally" && tw.hp > 0) tw.hp = Math.min(tw.maxHp, tw.hp + Math.round(tw.maxHp * 0.35));
      });
      st.heart.hp = Math.min(st.heart.maxHp, st.heart.hp + 260);
    } else if (b.id === "boost_elixir") {
      k.hp = Math.min(k.maxHp, k.hp + Math.round(k.maxHp * 0.5));
      k.mp = Math.min(k.maxMp, k.mp + Math.round(k.maxMp * 0.65));
      addResonance(45);
    }
    k.shards -= b.cost;
    AUDIO.sfx("colossus");
    addPopup(k.x, k.y - 38, b.name[deps.getLang()], "#fde047");
    updateShopUI();
    renderShopDialog();
  }

  function openShopDialog() {
    if (!deps.getState() || deps.getState()!.ended) return;
    lastShopFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (deps.getState()!.running) { deps.getState()!.paused = true; clearInputs(); }
    AUDIO.setModalDucked(true);
    renderShopDialog();
    const dlg = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
    if (dlg && !dlg.open) dlg.showModal();
  }

  function closeShopDialog() {
    listeningInvSlot = null;
    setInvKeyHint("");
    const dlg = (document.getElementById("shop-dialog") as HTMLDialogElement | null);
    if (dlg && dlg.open) dlg.close();
    AUDIO.setModalDucked(false);
    const st = deps.getState();
    if (st && st.running && !st.ended) { st.paused = false; deps.resetLastTs(); }
    if (lastShopFocusEl && lastShopFocusEl.isConnected) { lastShopFocusEl.focus(); lastShopFocusEl = null; }
  }

  function renderShopDialog() {
    const grid = document.getElementById("shop-grid");
    const bal = document.getElementById("shop-balance");
    const banner = document.getElementById("shop-location-banner");
    const locText = document.getElementById("shop-location-text");
    const recallBtn = document.getElementById("btn-shop-recall");
    if (!grid || !deps.getState()) return;
    const k = deps.getState()!.kai;
    const atBase = isKaiAtBaseShop();
    if (bal) bal.textContent = `${k.shards}✨`;
    if (banner) banner.classList.toggle("away", !atBase);
    if (locText) locText.textContent = atBase ? t("shopAtBaseOk") : t("shopNeedBase");
    const pbPill = document.getElementById("shop-prebattle-pill");
    if (pbPill) {
      const stShop = deps.getState();
      if (isPreBattleActive(stShop)) {
        const secs = getPreBattleSecondsLeft(stShop);
        pbPill.hidden = false;
        pbPill.classList.remove("is-ready");
        pbPill.textContent = `⏳ ${t("preBattleShopBanner").replace("{s}", String(secs))}`;
      } else {
        pbPill.hidden = true;
        pbPill.classList.remove("is-ready");
      }
    }
    if (recallBtn) {
      recallBtn.hidden = atBase;
      const rKey = formatKeyCode(deps.getKeybinds().recall, deps.getLang());
      recallBtn.textContent = `${deps.getLang() === "zh" ? "詠唱蓮華回城" : "Channel Lotus Recall"} (${rKey})`;
    }

    ["relics", "consumables", "craft", "skills", "boosts"].forEach(tab => {
      const btn = document.getElementById(`tab-${tab}`);
      if (btn) btn.setAttribute("aria-pressed", String(tab === deps.getActiveShopTab()));
    });

    // Render WC3 6-Slot Inventory Rack inside Shop with Drag-Drop, Inline Keybind & Sell (+70%) buttons
    const invTitle = document.getElementById("shop-inv-title");
    if (invTitle) invTitle.textContent = t("invDragHint");
    const keysLink = document.getElementById("btn-shop-open-keybinds");
    if (keysLink) keysLink.textContent = t("invKeysBtn");
    const invBar = document.getElementById("shop-inv-bar");
    if (invBar) {
      invBar.innerHTML = "";
      const kb = deps.getKeybinds();
      for (let i = 0; i < 6; i++) {
        const slot = k.inventory[i];
        const box = document.createElement("div");
        const isListening = listeningInvSlot === i;
        const keyLbl = isListening ? "…" : formatKeyCode(kb[`inv${i + 1}` as KeybindAction], deps.getLang());
        box.className = `shop-inv-box${slot ? " filled" : ""}`;
        box.dataset.invSlot = String(i);
        const keyBtnHtml = `<button type="button" class="shop-inv-key-btn${isListening ? " is-listening" : ""}" data-inv-key-slot="${i}" aria-pressed="${String(isListening)}" title="${escapeHtml(t("invPressKeyPrefix"))} ${i + 1}">${escapeHtml(keyLbl)}</button>`;
        if (slot) {
          const meta = getItemMeta(slot);
          if (meta) {
            const customUrl = (meta as any).imgKey ? ASSETS[(meta as any).imgKey] : "";
            const sheet = (slot.kind === "relic" || slot.kind === "mythic") ? ASSETS.relics : ASSETS.consumables;
            const icoStyle = customUrl
              ? `background-image:url('${customUrl}');background-size:contain;background-position:center`
              : `background-image:url('${sheet}');background-position:${iconBgPos(meta.col, meta.row)}`;
            const refund = Math.round((meta.cost || 0) * 0.7 * (slot.kind === "consumable" ? slot.qty : 1));
            const qtyBadge = slot.kind === "consumable" ? `<span class="eq-slot-qty">×${slot.qty}</span>` : "";
            const safeName = escapeHtml(meta.name[deps.getLang()]);
            const safeSell = escapeHtml(t("sellBtn"));
            box.innerHTML = `${keyBtnHtml}<span class="shop-inv-ico" style="${icoStyle}" title="${safeName}"></span>${qtyBadge}<button type="button" class="shop-sell-btn" ${!atBase ? "disabled" : ""} title="${safeName}" aria-label="${safeSell} ${safeName} +${refund}">${safeSell} +${refund}✨</button>`;
            box.querySelector(".shop-sell-btn")?.addEventListener("click", () => {
              if (performance.now() < suppressClickUntil) return;
              sellInventorySlot(i);
            });
          }
        } else {
          box.innerHTML = `${keyBtnHtml}<span class="shop-inv-empty">—</span>`;
        }
        box.querySelector(".shop-inv-key-btn")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (listeningInvSlot === i) cancelInvKeyListen();
          else startInvKeyListen(i);
        });
        invBar.appendChild(box);
      }
      wireInventoryDrag(invBar, ".shop-inv-box");
    }

    const hasFreeSlot = k.inventory.some((x) => x === null);
    grid.innerHTML = "";
    if (deps.getActiveShopTab() === "relics") {
      const stShop = deps.getState();
      RELICS.forEach((r) => {
        const owned = k.relics.includes(r.id) || isRelicCoveredByMythic(k, r.id);
        const isRecOpener = shouldShowRecommendedOpener(stShop, r.id, owned);
        const canBuy = atBase && !owned && hasFreeSlot && k.shards >= r.cost;
        const card = document.createElement("div");
        card.className = `shop-card${owned ? " owned" : ""}${isRecOpener ? " is-opener-rec" : ""}`;
        if (isRecOpener) card.dataset.recommendedOpener = "1";
        const label = owned ? t("owned") : (!atBase ? t("shopAtBaseLock") : (!hasFreeSlot ? t("invFull") : `${r.cost}✨`));
        const recBadgeHtml = isRecOpener
          ? `<span class="opener-rec-badge" aria-label="${escapeHtml(t("recommendedOpener"))}">★ ${escapeHtml(t("recommendedOpener"))}</span>`
          : "";
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(r.col, r.row)}"></span><div class="card-info"><div class="shop-card-title-row"><strong>${escapeHtml(r.name[deps.getLang()])}</strong>${recBadgeHtml}</div><small>${escapeHtml(r.stat[deps.getLang()])}</small></div><button type="button" class="buy-mini-btn${owned ? " owned-btn" : ""}" ${owned || !canBuy ? "disabled" : ""}>${escapeHtml(label)}</button>`;
        if (!owned) card.querySelector("button")?.addEventListener("click", () => buyRelic(r.id));
        grid.appendChild(card);
      });
    } else if (deps.getActiveShopTab() === "consumables") {
      CONSUMABLES.forEach((c) => {
        const stackableSlot = k.inventory.find((x) => x && x.kind === "consumable" && x.id === c.id && x.qty < c.maxStack);
        const canFit = Boolean(stackableSlot) || hasFreeSlot;
        const canBuy = atBase && canFit && k.shards >= c.cost;
        const card = document.createElement("div");
        card.className = "shop-card";
        const label = !atBase ? t("shopAtBaseLock") : (!canFit ? t("invFull") : `${c.cost}✨`);
        const cImgKey = (c as any).imgKey;
        const iconStyle = cImgKey && ASSETS[cImgKey]
          ? `background-image:url('${ASSETS[cImgKey]}');background-size:contain;background-position:center;background-repeat:no-repeat;`
          : `background-image:url('${ASSETS.consumables}');background-position:${iconBgPos(c.col, c.row)}`;
        card.innerHTML = `<span class="shop-icon" style="${iconStyle}"></span><div class="card-info"><strong>${escapeHtml(c.name[deps.getLang()])}</strong><small>${escapeHtml(c.stat[deps.getLang()])}</small></div><button type="button" class="buy-mini-btn" ${!canBuy ? "disabled" : ""}>${escapeHtml(label)}</button>`;
        card.querySelector("button")?.addEventListener("click", () => buyConsumable(c.id));
        grid.appendChild(card);
      });
    } else if (deps.getActiveShopTab() === "craft") {
      MYTHIC_RELICS.forEach((m) => {
        const owned = k.relics.includes(m.id);
        const rA = RELICS.find((x) => x.id === m.recipe[0]);
        const rB = RELICS.find((x) => x.id === m.recipe[1]);
        const hasA = k.inventory.some((x) => x && x.kind === "relic" && x.id === m.recipe[0]);
        const hasB = k.inventory.some((x) => x && x.kind === "relic" && x.id === m.recipe[1]);
        const canCraft = atBase && !owned && hasA && hasB && k.shards >= m.forgeFee;
        const card = document.createElement("div");
        card.className = `shop-card mythic-card${owned ? " owned" : ""}`;
        const label = owned ? t("owned") : (!atBase ? t("shopAtBaseLock") : (!(hasA && hasB) ? t("needMats") : `${t("craftBtn")} ${m.forgeFee}✨`));
        const recHtml = `<div class="recipe-row"><span class="recipe-chip${hasA ? " has" : ""}">${hasA ? "✓" : "○"} ${escapeHtml(rA ? rA.name[deps.getLang()] : "")}</span><span class="recipe-chip${hasB ? " has" : ""}">${hasB ? "✓" : "○"} ${escapeHtml(rB ? rB.name[deps.getLang()] : "")}</span></div>`;
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(m.col, m.row)}"></span><div class="card-info"><strong>${escapeHtml(m.name[deps.getLang()])}</strong><small>${escapeHtml(m.stat[deps.getLang()])}</small>${recHtml}</div><button type="button" class="buy-mini-btn${owned ? " owned-btn" : ""}" ${owned || !canCraft ? "disabled" : ""}>${escapeHtml(label)}</button>`;
        if (!owned) card.querySelector("button")?.addEventListener("click", () => craftMythicRelic(m.id));
        grid.appendChild(card);
      });
    } else if (deps.getActiveShopTab() === "skills") {
      SKILL_UPGRADES.forEach((u) => {
        const rank = k.skillRanks[u.slot];
        const maxed = rank >= u.maxRank;
        const price = u.cost * rank;
        const canBuy = atBase && !maxed && k.shards >= price;
        const card = document.createElement("div");
        card.className = `shop-card${maxed ? " owned" : ""}`;
        const label = maxed ? t("maxed") : (!atBase ? t("shopAtBaseLock") : `${price}✨`);
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.skills}');background-position:${iconBgPos(u.col, u.row)}"></span><div class="card-info"><strong>${escapeHtml(u.name[deps.getLang()])} (Lv.${rank}/${u.maxRank})</strong><small>${escapeHtml(u.stat[deps.getLang()])}</small></div><button type="button" class="buy-mini-btn${maxed ? " owned-btn" : ""}" ${maxed || !canBuy ? "disabled" : ""}>${escapeHtml(label)}</button>`;
        if (!maxed) card.querySelector("button")?.addEventListener("click", () => buySkillUpgrade(u.id));
        grid.appendChild(card);
      });
    } else {
      KINGDOM_BOOSTS.forEach((b) => {
        const avail = getKingdomBoostAvailability(b.id);
        const canBuy = atBase && avail.ok && k.shards >= b.cost;
        const card = document.createElement("div");
        card.className = `shop-card${!avail.ok ? " owned" : ""}`;
        const label = !atBase
          ? t("shopAtBaseLock")
          : (!avail.ok ? (deps.getLang() === "zh" ? "已滿" : "Full") : `${b.cost}✨`);
        const extraMeta = avail.metaText ? ` · ${avail.metaText}` : "";
        card.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(b.col, b.row)}"></span><div class="card-info"><strong>${escapeHtml(b.name[deps.getLang()])}</strong><small>${escapeHtml(b.stat[deps.getLang()])}${escapeHtml(extraMeta)}</small></div><button type="button" class="buy-mini-btn${!avail.ok ? " owned-btn" : ""}" ${!canBuy ? "disabled" : ""}>${escapeHtml(label)}</button>`;
        if (avail.ok) card.querySelector("button")?.addEventListener("click", () => buyKingdomBoost(b.id));
        grid.appendChild(card);
      });
    }
  }

  let _lastShopRailSig = "";
  let _lastShopShards = -1;
  function updateShopUI() {
    const rail = document.getElementById("shop-rail");
    const chip = document.getElementById("btn-shop");
    const chipShards = document.getElementById("shop-chip-shards");
    if (!deps.getState()) return;
    const k = deps.getState()!.kai;
    const atBase = isKaiAtBaseShop();
    if (chipShards && _lastShopShards !== k.shards) {
      _lastShopShards = k.shards;
      chipShards.textContent = `${k.shards}✨`;
    }
    const hasFreeSlot = k.inventory.some((x) => x === null);
    const craftableMythic = MYTHIC_RELICS.find((m) => !k.relics.includes(m.id) && m.recipe.every((rid) => k.relics.includes(rid)) && k.shards >= m.forgeFee) || null;
    const affordable = craftableMythic
      ? [{ ...craftableMythic, _isMythicCraft: true, _quickCost: craftableMythic.forgeFee }]
      : (hasFreeSlot ? RELICS.filter((r) => !k.relics.includes(r.id) && !isRelicCoveredByMythic(k, r.id) && k.shards >= r.cost).slice(0, 1).map((r) => ({ ...r, _isMythicCraft: false, _quickCost: r.cost })) : []);
    if (chip) {
      chip.classList.toggle("has-buy", atBase && (affordable.length > 0 || k.shards >= 210));
      chip.classList.toggle("at-base", atBase);
    }
    if (!rail) return;
    // Sync in-lane Skill-Up '+' buttons above S1 / S2 / Ult
    SKILL_UPGRADES.forEach((u) => {
      const upBtn = document.getElementById(`btn-up-${u.slot}`) as HTMLButtonElement | null;
      if (!upBtn) return;
      const cur = (k.skillRanks && k.skillRanks[u.slot]) || 1;
      const price = u.cost * cur;
      const canUp = cur < u.maxRank && k.shards >= price && k.respawnTimer <= 0;
      upBtn.hidden = !canUp;
      if (canUp) {
        upBtn.title = `${u.name[deps.getLang()]} (${price}✨)`;
        upBtn.textContent = `+`;
        if (!upBtn.dataset.boundUp) {
          upBtn.dataset.boundUp = "1";
          upBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            buySkillUpgrade(u.id, true);
          });
        }
      }
    });

    const sig = `${atBase ? 1 : 0}|${affordable[0]?.id || ""}|${deps.getLang()}`;
    if (sig === _lastShopRailSig) return;
    _lastShopRailSig = sig;
    rail.innerHTML = "";
    if (!affordable.length) return;
    affordable.forEach((r: any) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = atBase ? "shop-btn quick-buy-live" : "shop-btn quick-buy-lane";
      const qCost = r._quickCost ?? r.cost;
      const subTxt = atBase
        ? `${escapeHtml(r.stat[deps.getLang()])} · ${qCost}✨`
        : `${deps.getLang() === "zh" ? "點擊回城快購" : "Tap to Recall & Buy"} · ${qCost}✨`;
      btn.innerHTML = `<span class="shop-icon" style="background-image:url('${ASSETS.relics}');background-position:${iconBgPos(r.col, r.row)}"></span><span><strong>${atBase ? (r._isMythicCraft ? "✦ " : "⚡ ") : "↺ "}${escapeHtml(r.name[deps.getLang()])}</strong><br>${subTxt}</span>`;
      btn.addEventListener("click", () => {
        if (isKaiAtBaseShop()) {
          if (r._isMythicCraft) craftMythicRelic(r.id);
          else buyRelic(r.id);
        }
        else if (deps.castSkill) {
          deps.castSkill("recall", 0, 0);
        }
      });
      rail.appendChild(btn);
    });
  }

  function renderEquippedStrip() {
    const strip = document.getElementById("equipped-strip");
    if (!strip || !deps.getState()) return;
    strip.classList.toggle("key-edit-mode", hudInvEditMode);
    strip.innerHTML = "";
    const kb = deps.getKeybinds();
    for (let i = 0; i < 6; i++) {
      const item = deps.getState()!.kai.inventory[i];
      const slot = document.createElement("button");
      slot.type = "button";
      const isBossRelic = Boolean(item && item.kind === "boss_relic");
      const isUsableMythic = Boolean(item && item.kind === "mythic");
      const isMythic = isUsableMythic || isBossRelic;
      const isCons = Boolean(item && item.kind === "consumable");
      const isListening = listeningInvSlot === i;
      const cdLeft = (item && isMythic) ? Math.ceil(item.cd || 0) : 0;
      const invKey = `inv${i + 1}` as KeybindAction;
      const invBindLabel = formatKeyCode(kb[invKey], deps.getLang());
      slot.className = `eq-slot${isCons ? " usable" : ""}${isMythic ? " mythic" : ""}${cdLeft > 0 ? " on-cd" : ""}${isListening ? " is-listening" : ""}`;
      slot.setAttribute("data-slot-idx", String(i));
      slot.dataset.invSlot = String(i);
      const numEl = document.createElement("span");
      numEl.className = "eq-slot-num";
      numEl.textContent = isListening ? "…" : invBindLabel;
      slot.appendChild(numEl);
      if (item) {
        const meta = getItemMeta(item);
        if (meta) {
          const mImgKey = (meta as any).imgKey;
          if (mImgKey && ASSETS[mImgKey]) {
            slot.style.backgroundImage = `url('${ASSETS[mImgKey]}')`;
            slot.style.backgroundSize = "contain";
            slot.style.backgroundPosition = "center";
            slot.style.backgroundRepeat = "no-repeat";
          } else {
            const sheet = (item.kind === "relic" || isMythic) ? ASSETS.relics : ASSETS.consumables;
            slot.style.backgroundImage = `url('${sheet}')`;
            slot.style.backgroundSize = "";
            slot.style.backgroundPosition = iconBgPos(meta.col, meta.row);
          }
          slot.title = `${meta.name[deps.getLang()]} — ${meta.stat[deps.getLang()]} [${invBindLabel}]`;
          slot.setAttribute("aria-label", slot.title);
          if (isCons) {
            const qtyEl = document.createElement("span");
            qtyEl.className = "eq-slot-qty";
            qtyEl.textContent = `×${item.qty}`;
            slot.appendChild(qtyEl);
          } else if (isMythic && cdLeft > 0) {
            const cdEl = document.createElement("span");
            cdEl.className = "eq-slot-cd";
            cdEl.textContent = `${cdLeft}s`;
            slot.appendChild(cdEl);
          }
          slot.addEventListener("click", () => {
            if (performance.now() < suppressClickUntil) return;
            if (hudInvEditMode) { startInvKeyListen(i); return; }
            if (isCons || isUsableMythic) useInventorySlot(i);
            else openShopDialog();
          });
        }
      } else {
        slot.title = `${deps.getLang() === "zh" ? "道具欄" : "Inventory Slot"} ${i + 1} [${invBindLabel}]`;
        slot.setAttribute("aria-label", slot.title);
        slot.addEventListener("click", () => {
          if (performance.now() < suppressClickUntil) return;
          if (hudInvEditMode) { startInvKeyListen(i); return; }
          openShopDialog();
        });
      }
      slot.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        startInvKeyListen(i);
      });
      strip.appendChild(slot);
    }
    wireInventoryDrag(strip, ".eq-slot");
  }

  return {
    getItemMeta,
    craftMythicRelic,
    buyRelic,
    buyConsumable,
    sellInventorySlot,
    useInventorySlot,
    buySkillUpgrade,
    buyKingdomBoost,
    openShopDialog,
    closeShopDialog,
    renderShopDialog,
    updateShopUI,
    renderEquippedStrip,
    swapInventorySlots,
    isListeningInvKey: () => listeningInvSlot !== null,
    isHudInvEditMode: () => hudInvEditMode,
    cancelInvKeyListen,
    toggleHudInvEditMode,
    exitHudInvEditMode,
    bindInventoryControls,
  };
}
