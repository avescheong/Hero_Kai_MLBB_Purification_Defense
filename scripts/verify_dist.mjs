import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve("dist");
const publicDir = path.resolve("public");
const indexPath = path.join(distDir, "index.html");
if (!fs.existsSync(indexPath)) throw new Error("dist/index.html missing");

const cdnRe = /(https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|esm\.sh|ajax\.googleapis\.com))/i;
const externalAttrRe = /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;

function scanDir(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) scanDir(full);
    else if (/\.(html|js|css)$/i.test(ent.name)) {
      const txt = fs.readFileSync(full, "utf8");
      if (cdnRe.test(txt)) throw new Error(`External CDN link found in ${full}`);
      if (ent.name.endsWith(".html") && externalAttrRe.test(txt)) {
        throw new Error(`External or protocol-relative src/href found in ${full}`);
      }
      if (/desynchronized\s*:\s*true/i.test(txt)) throw new Error(`Forbidden desynchronized: true found in ${full}`);
      if (/["']\/(assets|bundle)\//.test(txt)) throw new Error(`Root-relative /assets/ or /bundle/ path found in ${full}`);
    }
  }
}
scanDir(distDir);

const html = fs.readFileSync(indexPath, "utf8");
if (!html.includes("./bundle/") || !html.includes("./assets/")) {
  throw new Error("Expected relative ./bundle/ and ./assets/ paths in dist/index.html");
}

// Verify every ./assets/... and ./bundle/... reference in dist/index.html resolves on disk
const relRefRe = /["'](\.\/(?:assets|bundle)\/[^"'?#)]+)["']/g;
let m;
let checkedRefs = 0;
while ((m = relRefRe.exec(html)) !== null) {
  const target = path.resolve(distDir, m[1]);
  if (!fs.existsSync(target)) {
    throw new Error(`Broken relative reference in dist/index.html: ${m[1]}`);
  }
  checkedRefs++;
}
if (checkedRefs === 0) throw new Error("No ./assets/ or ./bundle/ references found in dist/index.html");

const webpDir = path.join(distDir, "assets", "webp");
const audioDir = path.join(distDir, "assets", "audio");
const webps = fs.readdirSync(webpDir).filter((f) => f.endsWith(".webp"));
const mp3s = fs.readdirSync(audioDir).filter((f) => f.endsWith(".mp3"));
if (webps.length < 347 || mp3s.length < 2) {
  throw new Error(`Unexpected asset count: ${webps.length} WebP, ${mp3s.length} MP3`);
}
for (const reqMp3 of ["bgm_sanctuary.mp3", "bgm_battle.mp3"]) {
  if (!fs.existsSync(path.join(audioDir, reqMp3))) {
    throw new Error(`Missing required audio asset: ${reqMp3}`);
  }
}

function readWebpDims(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error(`Invalid WebP header: ${filePath}`);
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { w, h };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 ") {
    return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  }
  throw new Error(`Unsupported WebP chunk ${chunk} in ${filePath}`);
}

// Validate header integrity for ALL WebPs in dist/assets/webp
for (const fn of webps) {
  const { w, h } = readWebpDims(path.join(webpDir, fn));
  if (w <= 0 || h <= 0) throw new Error(`Zero-dimension WebP: ${fn}`);
}

const expectedStrips = [
  "CUSTOM_09a_Ally_T2_Melee.webp", "CUSTOM_09b_Ally_T2_Ranged.webp",
  "CUSTOM_09c_Enemy_T2_Melee.webp", "CUSTOM_09d_Enemy_T2_Ranged.webp",
  "CUSTOM_09e_Enemy_T3_Melee.webp", "CUSTOM_09f_Enemy_T3_Ranged.webp",
  "CUSTOM_09g_Ally_T3_Melee.webp", "CUSTOM_09h_Ally_T3_Ranged.webp",
];
for (const fn of expectedStrips) {
  const { w, h } = readWebpDims(path.join(webpDir, fn));
  if (w !== h * 4) throw new Error(`Expected 4:1 walk strip for ${fn}, got ${w}x${h}`);
}
for (const fn of ["CUSTOM_19_Kai_Canonical_Walk_Action_4x4.webp", "CUSTOM_19B_Kai_T2_4x4.webp", "CUSTOM_19C_Kai_T3_4x4.webp"]) {
  const { w, h } = readWebpDims(path.join(webpDir, fn));
  if (w !== 768 || h !== 768) throw new Error(`Expected 768x768 4x4 sheet for ${fn}, got ${w}x${h}`);
}
const guardianSheets = [
  "CUSTOM_08a_Obsidian_Warden_4x4.webp",
  "CUSTOM_08c_Sylvan_Treant_4x4.webp",
  "CUSTOM_08d_Mire_Behemoth_4x4.webp",
  "CUSTOM_08e_Sakura_Komainu_4x4.webp",
  "CUSTOM_08f_Colossus_Jade_Sentinel_4x4.webp",
  "CUSTOM_08g_Colossus_Crystal_Hydra_4x4.webp",
  "CUSTOM_08h_Colossus_Angler_Leviathan_4x4.webp",
  "CUSTOM_08i_Colossus_Kitsune_Spirit_4x4.webp",
  "CUSTOM_08j_Biome_Lackeys_4x4.webp",
  "CUSTOM_17b_Biome_Habitat_Mobs_4x4.webp",
  "CUSTOM_19_Kai_T1_Attack16_4x4.webp",
  "CUSTOM_19B_Kai_T2_Attack16_4x4.webp",
  "CUSTOM_19C_Kai_T3_Attack16_4x4.webp",
  "CUSTOM_20_Guardian_HeavyFloor_VFX_2x2.webp",
  "CUSTOM_21_Kai_Tier3_ImpactVFX_2x2.webp",
  "CUSTOM_23_Kai_Painted_Slashes_2x2.webp",
  "CUSTOM_23_BugKing_Signature_VFX_2x2.webp",
  "CUSTOM_23B_BugKing_Projectiles_A_2x2.webp",
  "CUSTOM_23C_BugKing_Projectiles_B_2x2.webp",
  "CUSTOM_22_Companion_VFX_2x2.webp",
  "CUSTOM_22B_Companion_Projectiles_2x2.webp",
  "CUSTOM_28_Sage_Attack16_T1_4x4.webp",
  "CUSTOM_28B_Sage_Attack16_T2_4x4.webp",
  "CUSTOM_28C_Sage_Attack16_T3_4x4.webp",
  "CUSTOM_29_Ironwood_Attack16_T1_4x4.webp",
  "CUSTOM_29B_Ironwood_Attack16_T2_4x4.webp",
  "CUSTOM_29C_Ironwood_Attack16_T3_4x4.webp",
  "CUSTOM_30_Sunpetal_Attack16_T1_4x4.webp",
  "CUSTOM_30B_Sunpetal_Attack16_T2_4x4.webp",
  "CUSTOM_30C_Sunpetal_Attack16_T3_4x4.webp",
];
for (const gFn of guardianSheets) {
  const gPath = path.join(webpDir, gFn);
  if (!fs.existsSync(gPath)) throw new Error(`Missing Biome Guardian sheet: ${gFn}`);
  const { w, h } = readWebpDims(gPath);
  if (w !== 1024 || h !== 1024) throw new Error(`${gFn} must be 1024x1024, got ${w}x${h}`);
}

function sha256File(fp) {
  return crypto.createHash("sha256").update(fs.readFileSync(fp)).digest("hex");
}

// Standing Lock Guards: zero desynchronized: true, zero external URLs, both Dojos present & byte-identical to public/
for (const dojoFile of ["kai_animation_dojo.html", "companion_animation_dojo.html", "skill_lab_dojo.html"]) {
  const dp = path.join(distDir, dojoFile);
  const pp = path.join(publicDir, dojoFile);
  if (!fs.existsSync(dp)) {
    console.error(`FAIL: Missing standalone Dojo in dist/: ${dojoFile}`);
    process.exit(1);
  }
  const dsrc = fs.readFileSync(dp, "utf8");
  if (/desynchronized\s*:\s*true/i.test(dsrc) || /https?:\/\//i.test(dsrc)) {
    console.error(`FAIL: Forbidden pattern in dist/${dojoFile}`);
    process.exit(1);
  }
  if (fs.existsSync(pp) && sha256File(dp) !== sha256File(pp)) {
    console.error(`FAIL: dist/${dojoFile} drifted from public/${dojoFile}`);
    process.exit(1);
  }
}

if (!fs.existsSync(path.join(distDir, "sw.js"))) {
  throw new Error("Missing dist/sw.js Service Worker for browser asset caching");
}
const bundleDir = path.join(distDir, "bundle");
const bundleFiles = fs.existsSync(bundleDir) ? fs.readdirSync(bundleDir) : [];
const pixiBundle = bundleFiles.find((f) => /^pixi-/i.test(f));
if (pixiBundle) {
  throw new Error(`Unexpected PixiJS bundle found in Pure Canvas 2D build: ${pixiBundle}`);
}
if (!html.includes('id="boot-loader"') || !html.includes('id="match-loader"')) {
  throw new Error("Missing #boot-loader or #match-loader in dist/index.html");
}
console.log(`DIST VERIFY PASS: ${webps.length} WebP (all headers valid) + ${mp3s.length} MP3, ${checkedRefs} dist/index.html refs resolved, sw.js + loaders verified, Pure Canvas 2D (0 Pixi chunks), Dojo SHA-256 parity confirmed, 0 CDN links.`);
