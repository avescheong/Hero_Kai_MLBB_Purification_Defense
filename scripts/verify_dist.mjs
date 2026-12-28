import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve("dist");
const indexPath = path.join(distDir, "index.html");
if (!fs.existsSync(indexPath)) throw new Error("dist/index.html missing");

const cdnRe = /(https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|esm\.sh|ajax\.googleapis\.com))/i;
function scanDir(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) scanDir(full);
    else if (/\.(html|js|css)$/i.test(ent.name)) {
      const txt = fs.readFileSync(full, "utf8");
      if (cdnRe.test(txt)) throw new Error(`External CDN link found in ${full}`);
    }
  }
}
scanDir(distDir);

const html = fs.readFileSync(indexPath, "utf8");
if (!html.includes("./bundle/") || !html.includes("./assets/")) {
  throw new Error("Expected relative ./bundle/ and ./assets/ paths in dist/index.html");
}
const webpDir = path.join(distDir, "assets", "webp");
const audioDir = path.join(distDir, "assets", "audio");
const webps = fs.readdirSync(webpDir).filter(f => f.endsWith(".webp"));
const mp3s = fs.readdirSync(audioDir).filter(f => f.endsWith(".mp3"));
if (webps.length < 300 || mp3s.length < 2) {
  throw new Error(`Unexpected asset count: ${webps.length} WebP, ${mp3s.length} MP3`);
}
console.log(`DIST VERIFY PASS: ${webps.length} WebP + ${mp3s.length} MP3, relative ./ paths confirmed, 0 CDN links across HTML/JS/CSS.`);
