/**
 * Regression Tests for v8.62.0:
 * - Guided 4-Step Battle Setup Wizard + Faction Palette + Solo/Companion Filter
 * - 15 Bespoke Painted Skill Icons (256x256 WebP) across Tier 1, Tier 2, Tier 3 & Status Hex
 * - Duplicate `6` Chain Lightning HUD/Keybind Removal + Option A Default Keybinds & Persistence
 * - 3-Layer iOS Safari Anti-Zoom Fix (Multi-Touch + Rapid-Tap Skill + CSS touch-action)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ASSETS } from "../src/data/assets";
import { BATTLE_SPELLS, STATUS_SKILLS } from "../src/data/itemsAndSkills";
import { S1_LOADOUT_SKILLS, S2_LOADOUT_SKILLS } from "../src/modules/skills/skillCatalog";
import { DEFAULT_KEYBINDS, KEYBIND_STORAGE_KEY } from "../src/modules/keybinds";

const EXPECTED_SKILL_ICONS = [
  "SKILL_T1_Chain_Lightning.webp",
  "SKILL_T1_Impale_Spikes.webp",
  "SKILL_T1_Shadow_Zigzag.webp",
  "SKILL_T2_Bladestorm.webp",
  "SKILL_T2_Crystal_Fissure.webp",
  "SKILL_T2_Tranquility.webp",
  "SKILL_T2_Void_Meteor.webp",
  "SKILL_T3_Petal_Flicker.webp",
  "SKILL_T3_Sanctuary_Aegis.webp",
  "SKILL_T3_Dewdrop_Revitalize.webp",
  "SKILL_T3_Radiant_Push.webp",
  "SKILL_T3_Portal_Recall.webp",
  "SKILL_HEX_Frost_Slow.webp",
  "SKILL_HEX_Venom_Poison.webp",
  "SKILL_HEX_Thorn_Bleed.webp",
] as const;

test("v8.62.0: all 15 bespoke painted skill WebP icons exist on disk and are registered in ASSETS", () => {
  const assetValues = new Set(Object.values(ASSETS));
  for (const filename of EXPECTED_SKILL_ICONS) {
    const diskPath = path.resolve("public/assets/webp", filename);
    assert.ok(fs.existsSync(diskPath), `Missing generated icon on disk: ${filename}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 2000, `Icon file unexpectedly tiny (${stat.size}B): ${filename}`);
    assert.ok(assetValues.has(`assets/webp/${filename}`), `Icon not registered in ASSETS: ${filename}`);
  }
});

test("v8.62.0: Tier 1, Tier 2, Tier 3 Battle Spells, and Status Hexes wire bespoke iconUrl", () => {
  const s1Custom = S1_LOADOUT_SKILLS.filter((s) => s.id !== "default");
  assert.equal(s1Custom.length, 3);
  for (const s of s1Custom) {
    assert.ok(s.iconUrl && s.iconUrl.includes("SKILL_T1_"), `S1 ${s.id} missing bespoke T1 iconUrl`);
  }

  const s2Custom = S2_LOADOUT_SKILLS.filter((s) => s.id !== "default");
  assert.equal(s2Custom.length, 3);
  for (const s of s2Custom) {
    assert.ok(s.iconUrl && s.iconUrl.includes("SKILL_T2_"), `S2 ${s.id} missing bespoke T2 iconUrl`);
  }
  const tranquility = S2_LOADOUT_SKILLS.find((s) => s.id === "tranquility_meteor");
  assert.ok(tranquility?.voidIconUrl?.includes("SKILL_T2_Void_Meteor.webp"), "tranquility_meteor missing voidIconUrl");

  assert.equal(BATTLE_SPELLS.length, 5);
  for (const sp of BATTLE_SPELLS) {
    assert.ok(sp.iconUrl && sp.iconUrl.includes("SKILL_T3_"), `Battle spell ${sp.id} missing bespoke T3 iconUrl`);
  }

  assert.equal(STATUS_SKILLS.length, 3);
  for (const st of STATUS_SKILLS) {
    assert.ok(st.iconUrl && st.iconUrl.includes("SKILL_HEX_"), `Status hex ${st.id} missing bespoke HEX iconUrl`);
  }
});

test("v8.62.0: duplicate #btn-chain-lightning and Digit6 shortcut are removed from HUD and engine", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const engine = fs.readFileSync(path.resolve("src/legacy/engine.ts"), "utf8");
  const hudSync = fs.readFileSync(path.resolve("src/modules/hudSync.ts"), "utf8");

  assert.ok(!html.includes("btn-chain-lightning"), "index.html must not contain duplicate #btn-chain-lightning");
  assert.ok(!engine.includes("btn-chain-lightning"), "engine.ts must not reference #btn-chain-lightning");
  assert.ok(!engine.includes('e.code === "Digit6"'), "engine.ts must not bind Digit6 to Chain Lightning");
  assert.ok(!hudSync.includes("btn-chain-lightning"), "hudSync.ts must not sync removed #btn-chain-lightning");
});

test("v8.62.0: Guided 4-Step Battle Setup Wizard markup and sticky launch button exist in index.html", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  assert.ok(html.includes('id="lobby-stepper"'));
  assert.ok(html.includes('data-step="1"'));
  assert.ok(html.includes('data-step="2"'));
  assert.ok(html.includes('data-step="3"'));
  assert.ok(html.includes('data-step="4"'));
  assert.ok(html.includes('id="squad-style-toggle"'));
  assert.ok(html.includes('id="champion-ult-preview"'));
  assert.ok(html.includes('id="skill-tier-tabs"'));
  assert.ok(html.includes('id="lobby-loadout-dock"'));
  assert.ok(html.includes('class="advanced-rules-drawer"'));
  assert.ok(html.includes('id="btn-start-game"'));
});

test("v8.62.0: Option A default keyboard bindings preserved and battle spell persistence wired", () => {
  assert.equal(DEFAULT_KEYBINDS.moveUp, "KeyW");
  assert.equal(DEFAULT_KEYBINDS.moveDown, "KeyS");
  assert.equal(DEFAULT_KEYBINDS.moveLeft, "KeyA");
  assert.equal(DEFAULT_KEYBINDS.moveRight, "KeyD");
  assert.equal(DEFAULT_KEYBINDS.attack, "Digit7");
  assert.equal(DEFAULT_KEYBINDS.s1, "Digit8");
  assert.equal(DEFAULT_KEYBINDS.s2, "Digit9");
  assert.equal(DEFAULT_KEYBINDS.ult, "Digit0");
  assert.equal(DEFAULT_KEYBINDS.recall, "Digit1");
  assert.equal(DEFAULT_KEYBINDS.regen, "Digit2");
  assert.equal(DEFAULT_KEYBINDS.spell, "Digit3");
  assert.equal(DEFAULT_KEYBINDS.overdrive, "KeyQ");
  assert.equal(DEFAULT_KEYBINDS.duoCombo, "KeyF");
  assert.equal(KEYBIND_STORAGE_KEY, "kai_mlbb_keybinds_v1");

  const pickers = fs.readFileSync(path.resolve("src/modules/lobbyPickers.ts"), "utf8");
  const engine = fs.readFileSync(path.resolve("src/legacy/engine.ts"), "utf8");
  assert.ok(pickers.includes("kai_mlbb_battle_spell"), "lobbyPickers.ts should persist selected battle spell");
  assert.ok(engine.includes("kai_mlbb_battle_spell"), "engine.ts should restore saved battle spell");
});

test("v8.62.0: iOS Safari anti-zoom multi-touch and rapid-tap guards are wired in JS and CSS", () => {
  const inputSrc = fs.readFileSync(path.resolve("src/modules/inputControls.ts"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve("src/css/partials/05_faction_lobby_and_modern_hud.css"), "utf8");

  assert.ok(inputSrc.includes("ev.touches.length >= 2"), "inputControls.ts must block multi-touch pinch-zoom");
  assert.ok(inputSrc.includes("gesturestart"), "inputControls.ts must block Safari gesturestart zoom");
  assert.ok(inputSrc.includes(".skill-btn, .util-btn, #joystick-zone"), "inputControls.ts must guard rapid-tap touchend on combat controls");
  assert.ok(cssSrc.includes("touch-action: none !important"), "CSS must enforce touch-action: none on combat controls");
  assert.ok(cssSrc.includes("-webkit-touch-callout: none"), "CSS must disable Safari long-press callout on combat controls");
});
