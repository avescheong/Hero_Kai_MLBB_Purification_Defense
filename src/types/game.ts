export interface Vec2 {
  x: number;
  y: number;
}

export type Team = "ally" | "enemy" | "neutral";

export interface EntityBase {
  id: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  team?: Team;
}

export interface CombatEvent {
  kind: "damage" | "heal" | "status" | "proc";
  sourceId: number;
  targetRef: unknown;
  amount: number;
  sourceType: string;
  chainDepth: number;
}

export interface PooledProjectile {
  active: boolean;
  fromKai: boolean;
  fromRival: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  color: string;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PooledPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  amount: number;
}

export interface CameraBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AntiHangRuntime {
  loop: {
    FIXED_DT: number;
    MAX_FRAME_DT: number;
    MAX_SUBSTEPS: number;
    clampDt: (rawDt: number) => number;
  };
  eventQueue: {
    MAX_EVENTS_PER_TICK: number;
    MAX_CHAIN_DEPTH: number;
    beginTick: () => void;
    canEnterDamage: () => boolean;
    enterDamage: () => void;
    leaveDamage: () => void;
    getDroppedEvents: () => number;
  };
  spatialGrid: {
    clear: () => void;
    insert: (id: number, x: number, y: number, ref: unknown) => void;
    queryRadiusSq: <T>(x: number, y: number, radius: number, out?: T[]) => T[];
    shouldRunAiTick: (entityId: number, tick: number) => boolean;
  };
  caps: {
    MAX_PROJECTILES: number;
    MAX_PARTICLES: number;
    MAX_POPUPS: number;
    MAX_SHOCKWAVES: number;
    SFX_COOLDOWN_MS: number;
    MAX_AUDIO_VOICES: number;
  };
  hudBridge: {
    setText: (id: string, value: string) => void;
    setWidth: (id: string, pct: string) => void;
    setClass: (id: string, className: string, active: boolean) => void;
    reset?: () => void;
  };
  perf: {
    tickCount: number;
    droppedEventsTotal: number;
    cappedParticlesTotal: number;
    cappedProjectilesTotal: number;
    renderer: "canvas2d";
  };
}

declare global {
  interface Window {
    KaiMLBB: Record<string, unknown> & {
      ANTI_HANG?: AntiHangRuntime;
      ASSET_PIPELINE?: Record<string, any>;
    DATA?: Record<string, any>;
    AUDIO?: Record<string, any>;
    TERRAIN?: Record<string, any>;
    BANNERS?: Record<string, any>;
    COMBAT?: Record<string, any>;
    SQUAD?: Record<string, any>;
    ENGINE?: { init?: () => void; [k: string]: any };
    };
  }
}
