/**
 * Backwards-compatible window.KaiMLBB.DATA facade (v8.58.0).
 * All canonical definitions now live in modular registries under src/data/:
 *   - src/data/assets.ts        (WebP asset manifest)
 *   - src/data/heroes.ts        (Playable heroes, companions, parallel kings, duo combos)
 *   - src/data/mapsAndModes.ts  (Maps, world defaults, match modes, difficulties)
 *   - src/data/itemsAndSkills.ts (Mana, status skills, Kindness Spells, relics, upgrades)
 *   - src/data/i18n.ts          (EN/ZH_TW UI strings, aphorisms, skill guide)
 */
import {
  ASSETS,
  PLAYABLE_HEROES,
  DUO_COMBOS,
  MAPS,
  ALLY_ARCHETYPES,
  WORLD,
  MANA_COST,
  RIVAL_MANA_COST,
  RIVAL_COUNTER_RELICS,
  MATCH_MODES,
  PARALLEL_KINGS,
  DIFFICULTIES,
  STATUS_SKILLS,
  BATTLE_SPELLS,
  RELICS,
  MYTHIC_RELICS,
  CONSUMABLES,
  SKILL_UPGRADES,
  KINGDOM_BOOSTS,
  APHORISMS,
  SKILL_GUIDE,
  UI,
} from "../data";

window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.DATA = {
  ASSETS,
  PLAYABLE_HEROES,
  DUO_COMBOS,
  MAPS,
  ALLY_ARCHETYPES,
  WORLD,
  MANA_COST,
  RIVAL_MANA_COST,
  RIVAL_COUNTER_RELICS,
  MATCH_MODES,
  PARALLEL_KINGS,
  DIFFICULTIES,
  STATUS_SKILLS,
  BATTLE_SPELLS,
  RELICS,
  MYTHIC_RELICS,
  CONSUMABLES,
  SKILL_UPGRADES,
  KINGDOM_BOOSTS,
  APHORISMS,
  SKILL_GUIDE,
  UI,
};

export {};
