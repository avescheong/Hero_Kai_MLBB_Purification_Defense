export type LangCode = "en" | "zh";

export type RivalAiState = "HUNT" | "PUSH" | "OBJECTIVE" | "DEFEND" | "RETREAT";
export type AiProfileKey = "balanced" | "auto_hunt" | "siege" | "objective_first";

export interface LocalizedText {
  en: string;
  zh: string;
  [k: string]: string;
}

export interface InventorySlot {
  kind: "relic" | "mythic" | "consumable" | "boss_relic";
  id: string;
  qty: number;
  cd?: number;
}

export interface RelicDef {
  id: string;
  col: number;
  row: number;
  cost: number;
  name: LocalizedText;
  stat: LocalizedText;
  apply: (k: HeroKai) => void;
  unapply?: (k: HeroKai) => void;
}

export interface MythicRelicDef {
  id: string;
  col: number;
  row: number;
  cost: number;
  forgeFee: number;
  recipe: [string, string];
  name: LocalizedText;
  stat: LocalizedText;
  apply: (k: HeroKai) => void;
  unapply?: (k: HeroKai) => void;
  active?: {
    cd: number;
    kind: string;
    label?: LocalizedText;
  };
}

export interface ConsumableDef {
  id: string;
  col: number;
  row: number;
  cost: number;
  maxStack: number;
  cd: number;
  name: LocalizedText;
  stat: LocalizedText;
  kind?: string;
}

export interface SkillUpgradeDef {
  id: string;
  slot: "s1" | "s2" | "ult";
  col: number;
  row: number;
  cost: number;
  maxRank: number;
  name: LocalizedText;
  stat: LocalizedText;
}

export interface KingdomBoostDef {
  id: string;
  col: number;
  row: number;
  cost: number;
  name: LocalizedText;
  stat: LocalizedText;
}

export interface DifficultyDef {
  id: string;
  label?: LocalizedText;
  enemyHp: number;
  enemyDmg: number;
  rivalScale: number;
  xpMult: number;
  multHp: number;
  multAtk: number;
  cdMult: number;
  shardMult?: number;
  [k: string]: any;
}

export interface MapTileDef {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WorldDef {
  W: number;
  H: number;
  LANE_Y: number;
  KAI_SPAWN: { x: number; y: number };
  RIVAL_SPAWN?: { x: number; y: number };
  SANCTUARY_POS?: { x: number; y: number };
  RIFT_POS?: { x: number; y: number };
  SHOP_ZONE: { x: number; y: number; r: number };
  ALLIED_TOWERS: TowerUnit[];
  TOWERS: TowerUnit[];
  NEUTRAL_CAMPS?: NeutralCamp[];
  SECRET_SHRINES?: SecretShrine[];
  BUSHES: { x: number; y: number; r: number }[];
  LANE_MIN_Y: number;
  LANE_MAX_Y: number;
  tiles?: MapTileDef[];
  mapId?: string;
  [k: string]: any;
}

export interface StatusMap {
  [statusKey: string]: {
    dur?: number;
    t?: number;
    stacks?: number;
    [k: string]: unknown;
  };
}

export interface HeroKai {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  r: number;
  level: number;
  xp: number;
  nextXp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  deaths?: number;
  mpRegen: number;
  shield: number;
  atk: number;
  atkCd: number;
  atkCdMult: number;
  cdMult: number;
  speed: number;
  shards: number;
  relics: string[];
  itemCds: Record<string, number>;
  inventory: (InventorySlot | null)[];
  skillRanks: { s1: number; s2: number; ult: number; [k: string]: number };
  cds: { s1: number; s2: number; ult: number; spell: number; regen: number; recall: number; [k: string]: number };
  maxCds?: Record<string, number>;
  respawnTimer: number;
  recallTimer: number;
  regenTimer: number;
  overdriveGauge: number;
  overdriveTimer: number;
  ultActiveTimer: number;
  dashTimer: number;
  stealthTimer: number;
  hasteTimer: number;
  elixirTimer?: number;
  invulnTimer?: number;
  stunTimer?: number;
  slowTimer?: number;
  freezeImmuneTimer?: number;
  reactionCd?: number;
  flashTimer: number;
  animT: number;
  attackAnimT: number;
  castAnimT: number;
  ultAnimT: number;
  hitAnimT: number;
  walkPhase?: number;
  statuses?: StatusMap;
  bufferedAction?: { type: string; slot?: string; dx?: number; dy?: number } | null;
  bufferTimer: number;
  [k: string]: any;
}

export interface RivalHero {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  r: number;
  level: number;
  xp: number;
  nextXp: number;
  relicsOwned: number;
  relics: string[];
  shards: number;
  hp: number;
  maxHp: number;
  baseMaxHp?: number;
  deaths?: number;
  mp: number;
  maxMp: number;
  mpRegen: number;
  shield: number;
  atk: number;
  speed: number;
  cdMult: number;
  variantKey: string;
  laneId?: string;
  laneY?: number;
  spawnX?: number;
  spawnY?: number;
  atkCd: number;
  s1Cd: number;
  s2Cd: number;
  ultCd: number;
  respawnTimer: number;
  stunTimer: number;
  slowTimer: number;
  freezeImmuneTimer?: number;
  reactionCd?: number;
  flashTimer: number;
  animT: number;
  attackAnimT: number;
  castAnimT: number;
  ultAnimT: number;
  hitAnimT: number;
  stealthRevealT: number;
  aiState?: RivalAiState;
  aiStateTimer?: number;
  killStreak?: number;
  deathStreak?: number;
  aiTargetKind?: string;
  aiTimer?: number;
  statuses?: StatusMap;
  [k: string]: any;
}

export interface AllyPartner {
  id: number;
  key?: string;
  name?: LocalizedText;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  deaths?: number;
  shield: number;
  level: number;
  respawnTimer: number;
  ultCd?: number;
  [k: string]: any;
}

export interface TowerUnit {
  id: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  requires?: string;
  laneId?: string;
  atkCd?: number;
  [k: string]: any;
}

export interface MinionUnit {
  id: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  baseMaxHp?: number;
  isColossus?: boolean;
  isShadowClone?: boolean;
  isStealth?: boolean;
  laneId?: string;
  laneY?: number;
  [k: string]: any;
}

export interface NeutralCamp {
  id: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  buffKey?: string;
  [k: string]: any;
}

export interface SecretShrine {
  id: string;
  x: number;
  y: number;
  claimed?: boolean;
  [k: string]: any;
}

export interface StatusSkillDef {
  id: "frost_slow" | "venom_poison" | "thorn_bleed";
  col: number;
  row: number;
  cd: number;
  color: string;
  tag: LocalizedText;
  name: LocalizedText;
  desc: LocalizedText;
}

export interface TargetRef {
  kind: string;
  ref: any;
  dist?: number;
}

export interface GameState {
  aiProfile?: AiProfileKey;
  preBattleTimer?: number;
  time: number;
  ended: boolean;
  paused: boolean;
  mapId?: string;
  kai: HeroKai;
  rival: RivalHero;
  allyPartner: AllyPartner | null;
  allyPartners: AllyPartner[];
  allyHeroes: (HeroKai | AllyPartner)[];
  parallelRivals: RivalHero[];
  enemyHeroes: RivalHero[];
  sanctuary: { x: number; y: number; hp: number; maxHp: number; r: number; [k: string]: any };
  rift: { x: number; y: number; hp: number; maxHp: number; r: number; [k: string]: any };
  allyTowers: TowerUnit[];
  towers: TowerUnit[];
  allies: MinionUnit[];
  enemies: MinionUnit[];
  neutrals: NeutralCamp[];
  shrines?: SecretShrine[];
  projs: any[];
  particles: any[];
  popups: any[];
  shockwaves: any[];
  effects: any[];
  aoeZones: any[];
  hazards: any[];
  traps?: any[];
  purifiedCount: number;
  lastHitCount: number;
  kaiKills: number;
  rivalKills: number;
  aiMultiKillCount?: number;
  aiMultiKillTimer?: number;
  partnerKills: number;
  neutralsCleared: number;
  secretsClaimed: number;
  totalDamageDealt: number;
  totalHealingDone: number;
  bossPurifications: Record<string, number>;
  aiStateTime?: Record<RivalAiState, number>;
  squadPlan?: any;
  unlockedAphorisms: string[];
  kingdomBoosts: Record<string, number>;
  _appliedAiHpPct?: number;
  camera: { x: number; y: number; shake: number; zoom: number; zoomTarget: number; zoomTimer: number };
  [k: string]: any;
}
