/**
 * Self-restoring global shims for headless Node unit tests.
 * Always restores prior globalThis descriptors in `finally` so tests never leak state.
 */

export interface MockStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, val: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  key: (index: number) => string | null;
  readonly length: number;
}

export function createMockStorage(initial: Record<string, string> = {}): MockStorage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(k: string) { return store.has(k) ? store.get(k)! : null; },
    setItem(k: string, v: string) { store.set(k, String(v)); },
    removeItem(k: string) { store.delete(k); },
    clear() { store.clear(); },
    key(i: number) { return Array.from(store.keys())[i] ?? null; },
    get length() { return store.size; },
  };
}

export async function withGlobalOverrides<T>(
  overrides: Record<string, unknown>,
  fn: () => T | Promise<T>
): Promise<T> {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const g = globalThis as Record<string, unknown>;
  for (const key of Object.keys(overrides)) {
    saved.set(key, Object.getOwnPropertyDescriptor(g, key));
    Object.defineProperty(g, key, {
      value: overrides[key],
      configurable: true,
      writable: true,
    });
  }
  try {
    return await fn();
  } finally {
    for (const [key, desc] of saved.entries()) {
      if (desc === undefined) {
        delete g[key];
      } else {
        Object.defineProperty(g, key, desc);
      }
    }
  }
}

export interface FakeDomElement {
  id: string;
  textContent: string;
  innerHTML: string;
  className: string;
  style: Record<string, string>;
  dataset: Record<string, string>;
  disabled: boolean;
  children: FakeDomElement[];
  listeners: Record<string, Array<(ev?: unknown) => void>>;
  classList: {
    _set: Set<string>;
    add: (...c: string[]) => void;
    remove: (...c: string[]) => void;
    toggle: (c: string, force?: boolean) => boolean;
    contains: (c: string) => boolean;
  };
  appendChild: (child: FakeDomElement) => FakeDomElement;
  addEventListener: (ev: string, fn: (e?: unknown) => void) => void;
  querySelector: (sel: string) => FakeDomElement | null;
  querySelectorAll: (sel: string) => FakeDomElement[];
  click: () => void;
}

export function createFakeElement(id = ""): FakeDomElement {
  const cls = new Set<string>();
  let _innerHtml = "";
  const el: FakeDomElement = {
    id,
    textContent: "",
    get innerHTML() { return _innerHtml; },
    set innerHTML(v: string) { _innerHtml = String(v); if (_innerHtml === "") el.children = []; },
    className: "",
    style: {},
    dataset: {},
    disabled: false,
    children: [],
    listeners: {},
    classList: {
      _set: cls,
      add(...names: string[]) { names.forEach((n) => cls.add(n)); },
      remove(...names: string[]) { names.forEach((n) => cls.delete(n)); },
      toggle(name: string, force?: boolean) {
        if (force === true) { cls.add(name); return true; }
        if (force === false) { cls.delete(name); return false; }
        if (cls.has(name)) { cls.delete(name); return false; }
        cls.add(name); return true;
      },
      contains(name: string) { return cls.has(name); },
    },
    appendChild(child: FakeDomElement) { el.children.push(child); return child; },
    addEventListener(ev: string, fn: (e?: unknown) => void) {
      if (!el.listeners[ev]) el.listeners[ev] = [];
      el.listeners[ev].push(fn);
    },
    querySelector() { return createFakeElement(); },
    querySelectorAll() { return []; },
    click() { (el.listeners["click"] || []).forEach((fn) => fn()); },
  };
  return el;
}

export function createFakeDocument(elementsById: Record<string, FakeDomElement> = {}) {
  return {
    getElementById(id: string) { return elementsById[id] ?? null; },
    createElement(_tag: string) { return createFakeElement(); },
    querySelector(_sel: string) { return null; },
    querySelectorAll(_sel: string) { return []; },
    addEventListener(_ev: string, _fn: unknown) {},
    removeEventListener(_ev: string, _fn: unknown) {},
    readyState: "complete",
  };
}
