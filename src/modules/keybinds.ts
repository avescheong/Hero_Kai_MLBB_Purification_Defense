import type { LangCode, LocalizedText } from "./engineTypes";

export type KeybindAction =
  | "moveUp"
  | "moveDown"
  | "moveLeft"
  | "moveRight"
  | "attack"
  | "s1"
  | "s2"
  | "ult"
  | "recall"
  | "regen"
  | "spell"
  | "overdrive"
  | "duoCombo"
  | "shop"
  | "zoom"
  | "pause"
  | "stanceGuard"
  | "stancePush"
  | "stanceHunt"
  | "inv1"
  | "inv2"
  | "inv3"
  | "inv4"
  | "inv5"
  | "inv6";

export type KeybindMap = Record<KeybindAction, string>;

export interface KeybindActionMeta {
  id: KeybindAction;
  label: LocalizedText;
}

export interface KeybindGroupMeta {
  id: string;
  title: LocalizedText;
  actions: KeybindActionMeta[];
}

export const KEYBIND_STORAGE_KEY = "kai_mlbb_keybinds_v1";

export const DEFAULT_KEYBINDS: KeybindMap = {
  moveUp: "KeyW",
  moveDown: "KeyS",
  moveLeft: "KeyA",
  moveRight: "KeyD",
  attack: "Digit7",
  s1: "Digit8",
  s2: "Digit9",
  ult: "Digit0",
  recall: "Digit1",
  regen: "Digit2",
  spell: "Digit3",
  overdrive: "KeyQ",
  duoCombo: "KeyF",
  shop: "KeyB",
  zoom: "KeyX",
  pause: "KeyM",
  stanceGuard: "KeyZ",
  stancePush: "KeyC",
  stanceHunt: "KeyV",
  inv1: "F1",
  inv2: "F2",
  inv3: "F3",
  inv4: "F4",
  inv5: "F5",
  inv6: "F6",
};

export const KEYBIND_GROUPS: KeybindGroupMeta[] = [
  {
    id: "movement",
    title: { en: "Movement", zh: "移動操控" },
    actions: [
      { id: "moveUp", label: { en: "Move Up", zh: "向上移動" } },
      { id: "moveDown", label: { en: "Move Down", zh: "向下移動" } },
      { id: "moveLeft", label: { en: "Move Left", zh: "向左移動" } },
      { id: "moveRight", label: { en: "Move Right", zh: "向右移動" } },
    ],
  },
  {
    id: "combat",
    title: { en: "Combat & Skills", zh: "戰鬥與技能" },
    actions: [
      { id: "attack", label: { en: "Basic Attack", zh: "普通淨化攻擊" } },
      { id: "s1", label: { en: "S1 · Wave", zh: "一技能 · 蓮波" } },
      { id: "s2", label: { en: "S2 · Dash", zh: "二技能 · 露閃" } },
      { id: "ult", label: { en: "Ult · Sanctuary", zh: "大招 · 聖域" } },
      { id: "recall", label: { en: "Status Skill (Slow/Poison/Bleed)", zh: "狀態技能（緩速/劇毒/流血）" } },
      { id: "regen", label: { en: "Dew Regen", zh: "晨露回復" } },
      { id: "spell", label: { en: "Battle Spell", zh: "祝福技能" } },
      { id: "overdrive", label: { en: "Bloom Overdrive", zh: "綻放覺醒" } },
      { id: "duoCombo", label: { en: "Partner Duo Combo", zh: "夥伴合擊" } },
    ],
  },
  {
    id: "utility",
    title: { en: "Utility, Partner & Inventory", zh: "功能、夥伴與道具" },
    actions: [
      { id: "shop", label: { en: "Atelier Shop", zh: "開啟法寶閣" } },
      { id: "zoom", label: { en: "Camera Zoom", zh: "鏡頭縮放" } },
      { id: "pause", label: { en: "Menu / Pause", zh: "選單 / 暫停" } },
      { id: "stanceGuard", label: { en: "Partner: Guard", zh: "夥伴：護衛" } },
      { id: "stancePush", label: { en: "Partner: Push", zh: "夥伴：推進" } },
      { id: "stanceHunt", label: { en: "Partner: Hunt", zh: "夥伴：野區" } },
      { id: "inv1", label: { en: "Inventory Slot 1", zh: "道具欄 1" } },
      { id: "inv2", label: { en: "Inventory Slot 2", zh: "道具欄 2" } },
      { id: "inv3", label: { en: "Inventory Slot 3", zh: "道具欄 3" } },
      { id: "inv4", label: { en: "Inventory Slot 4", zh: "道具欄 4" } },
      { id: "inv5", label: { en: "Inventory Slot 5", zh: "道具欄 5" } },
      { id: "inv6", label: { en: "Inventory Slot 6", zh: "道具欄 6" } },
    ],
  },
];

const ALL_ACTIONS = Object.keys(DEFAULT_KEYBINDS) as KeybindAction[];

const BLOCKED_CODES = new Set([
  "",
  "Escape",
  "MetaLeft",
  "MetaRight",
  "OSLeft",
  "OSRight",
  "ContextMenu",
  "Unidentified",
]);

const SPECIAL_KEY_LABELS: Record<string, string> = {
  Space: "SPC",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ShiftLeft: "LShift",
  ShiftRight: "RShift",
  ControlLeft: "LCtrl",
  ControlRight: "RCtrl",
  AltLeft: "LAlt",
  AltRight: "RAlt",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Tab: "Tab",
  Enter: "Enter",
  Backspace: "Bksp",
};

const ARROW_FALLBACKS: Record<"moveUp" | "moveDown" | "moveLeft" | "moveRight", string> = {
  moveUp: "ArrowUp",
  moveDown: "ArrowDown",
  moveLeft: "ArrowLeft",
  moveRight: "ArrowRight",
};

export function isValidBindCode(code: string): boolean {
  return typeof code === "string" && !BLOCKED_CODES.has(code);
}

export function loadKeybinds(): KeybindMap {
  const out: KeybindMap = { ...DEFAULT_KEYBINDS };
  try {
    const raw = localStorage.getItem(KEYBIND_STORAGE_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    if (!parsed || typeof parsed !== "object") return out;
    const used = new Set<string>();
    for (const act of ALL_ACTIONS) {
      const candidate = parsed[act];
      if (typeof candidate === "string" && isValidBindCode(candidate) && !used.has(candidate)) {
        out[act] = candidate;
        used.add(candidate);
      }
    }
    // Repair any collisions created if an earlier slot took another slot's default
    const FALLBACK_POOL = [
      "KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "KeyR", "KeyT", "KeyG", "KeyB", "KeyV",
      "KeyC", "KeyX", "KeyZ", "KeyN", "KeyM", "KeyH", "KeyJ", "KeyK", "KeyL", "KeyU", "KeyI",
      "KeyO", "KeyP", "KeyY", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6",
      "Digit7", "Digit8", "Digit9", "Digit0", "Space", "ShiftLeft", "Tab",
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    ];
    const seen = new Set<string>();
    for (const act of ALL_ACTIONS) {
      if (seen.has(out[act])) {
        const def = DEFAULT_KEYBINDS[act];
        if (!seen.has(def)) {
          out[act] = def;
        } else {
          const spare = FALLBACK_POOL.find((code) => !seen.has(code) && isValidBindCode(code));
          if (spare) out[act] = spare;
        }
      }
      seen.add(out[act]);
    }
  } catch {
    return { ...DEFAULT_KEYBINDS };
  }
  return out;
}

export function saveKeybinds(kb: KeybindMap): void {
  try {
    localStorage.setItem(KEYBIND_STORAGE_KEY, JSON.stringify(kb));
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function resetKeybinds(): KeybindMap {
  const next: KeybindMap = { ...DEFAULT_KEYBINDS };
  saveKeybinds(next);
  return next;
}

export function formatKeyCode(code: string, _lang?: LangCode): string {
  if (/^Key([A-Z])$/.test(code)) return code.slice(3);
  if (/^Digit([0-9])$/.test(code)) return code.slice(5);
  if (/^Numpad([0-9])$/.test(code)) return `N${code.slice(6)}`;
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  return SPECIAL_KEY_LABELS[code] || code;
}

export function rebindAction(
  kb: KeybindMap,
  action: KeybindAction,
  newCode: string
): { map: KeybindMap; swappedWith: KeybindAction | null } {
  const next: KeybindMap = { ...kb };
  let swappedWith: KeybindAction | null = null;
  for (const other of ALL_ACTIONS) {
    if (other !== action && kb[other] === newCode) {
      next[other] = kb[action];
      swappedWith = other;
      break;
    }
  }
  next[action] = newCode;
  return { map: next, swappedWith };
}

export function getActionLabel(action: KeybindAction, lang: LangCode): string {
  for (const grp of KEYBIND_GROUPS) {
    const found = grp.actions.find((a) => a.id === action);
    if (found) return found.label[lang] || found.label.en;
  }
  return action;
}

export function resolveActionForEventCode(kb: KeybindMap, code: string): KeybindAction | null {
  for (const act of ALL_ACTIONS) {
    if (kb[act] === code) return act;
  }
  if (code === "Space" && kb.attack === "Digit7") return "attack";
  const numMatch = /^Numpad([0-9])$/.exec(code);
  if (numMatch) {
    const digitCode = `Digit${numMatch[1]}`;
    for (const act of ALL_ACTIONS) {
      if (kb[act] === digitCode) return act;
    }
  }
  return null;
}

export function isMovementPressed(
  kb: KeybindMap,
  keys: Set<string>,
  dir: "moveUp" | "moveDown" | "moveLeft" | "moveRight"
): boolean {
  if (keys.has(kb[dir])) return true;
  const arrowCode = ARROW_FALLBACKS[dir];
  if (!keys.has(arrowCode)) return false;
  for (const act of ALL_ACTIONS) {
    if (kb[act] === arrowCode) return false;
  }
  return true;
}

export function buildControlsHint(kb: KeybindMap, lang: LangCode): string {
  const f = (a: KeybindAction) => formatKeyCode(kb[a], lang);
  const move = `${f("moveUp")}${f("moveLeft")}${f("moveDown")}${f("moveRight")}`;
  const atk = kb.attack === "Digit7" ? `${f("attack")} / Space` : f("attack");
  const skills = `${f("s1")}/${f("s2")}/${f("ult")}`;
  if (lang === "zh") {
    return `觸控：左側搖桿 · 拖曳瞄準。滑鼠：右鍵移動/鎖敵普攻/取消瞄準 · 左鍵預瞄施放技能。鍵盤：${move} · ${atk} 普攻 · ${skills} 技能 · ${f("duoCombo")} 合擊 · ${f("recall")} 狀態 · ${f("regen")} 回血 · ${f("spell")} 祝福 · ${f("shop")} 商店 · ${f("overdrive")} 綻放 · ${f("zoom")} 鏡頭 · ${f("pause")}/Esc 選單（暫停可切換 AI 標籤）。`;
  }
  return `Touch: Left Joystick · Drag-to-Aim. Mouse: Right-Click Move/Attack-Chase/Cancel · Left-Click Arm & Cast S1/S2. Keys: ${move} · ${atk} Attack · ${skills} Skills · ${f("duoCombo")} Duo · ${f("recall")} Status · ${f("regen")} Regen · ${f("spell")} Spell · ${f("shop")} Shop · ${f("overdrive")} Bloom · ${f("zoom")} Zoom · ${f("pause")}/Esc Menu (AI Badges toggle).`;
}
