#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const jsFiles = ["js/data.js", "js/audio.js", "js/terrain.js", "js/banners.js", "js/combat.js", "js/squad.js", "js/engine.js"];
const jsSources = jsFiles.map(rel => fs.readFileSync(path.join(root, rel), "utf8"));

const htmlBytes = Buffer.byteLength(html, "utf8");
if (htmlBytes > 500 * 1024) throw new Error(`index.html exceeds 500 KB: ${htmlBytes}`);
if (/https?:\/\/cdn\.|tailwindcss\.com|unpkg\.com|jsdelivr\.net/i.test(html)) {
  throw new Error("External CDN link detected in index.html!");
}
const allMatches = [html, ...jsSources].flatMap(src => src.match(/assets\/[\w./-]+/g) || []);
const refs = [...new Set(allMatches)];
for (const rel of refs) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) throw new Error(`Missing referenced asset: ${rel}`);
}
console.log(`PASS: index.html=${(htmlBytes/1024).toFixed(1)} KB, ${jsFiles.length} JS modules, ${refs.length} referenced assets verified, 0 CDN links.`);
