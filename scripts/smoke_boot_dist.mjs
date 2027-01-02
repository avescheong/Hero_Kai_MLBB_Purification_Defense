import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "..", "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

const REQUIRED_KAI_KEYS = [
  "ANTI_HANG",
  "AUDIO",
  "BANNERS",
  "COMBAT",
  "DATA",
  "ENGINE",
  "ASSET_PIPELINE",
  "SQUAD",
  "TERRAIN",
];

async function loadPlaywright() {
  for (const pkg of ["playwright-core", "playwright"]) {
    try {
      return await import(pkg);
    } catch {
      // try next package name
    }
  }
  throw new Error(
    "Neither 'playwright-core' nor 'playwright' is installed. Run: npm install --no-save playwright-core"
  );
}

function resolveChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, rel);
      if (!filePath.startsWith(rootDir + path.sep) && filePath !== rootDir) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          if (rel === "favicon.ico") {
            res.writeHead(204);
            res.end();
            return;
          }
          res.writeHead(404);
          res.end(`Not Found: ${rel}`);
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind static smoke server"));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function smokeCheckMainGame(browser, baseUrl) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pageErrors = [];
  const consoleErrors = [];
  const badResponses = [];

  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(`${baseUrl}/index.html`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForFunction(
    () => Boolean(window.KaiMLBB && window.KaiMLBB.ENGINE),
    null,
    { timeout: 15000 }
  );
  await page.waitForTimeout(800);

  const bootState = await page.evaluate(() => {
    const km = window.KaiMLBB || {};
    const overlay = document.getElementById("start-dialog");
    const btn = document.getElementById("btn-start-game");
    return {
      keys: Object.keys(km).sort(),
      overlayVisible: Boolean(
        overlay &&
          getComputedStyle(overlay).display !== "none" &&
          getComputedStyle(overlay).visibility !== "hidden"
      ),
      hasStartBtn: Boolean(btn),
      startBtnHiddenOnStep1: Boolean(btn && (btn.hidden || getComputedStyle(btn).display === "none")),
    };
  });

  for (const key of REQUIRED_KAI_KEYS) {
    if (!bootState.keys.includes(key)) {
      throw new Error(`Missing window.KaiMLBB.${key} after boot (loaded: ${bootState.keys.join(", ")})`);
    }
  }
  if (!bootState.overlayVisible) {
    throw new Error("#start-dialog did not become visible on boot");
  }
  if (!bootState.hasStartBtn) {
    throw new Error("#btn-start-game missing from #start-dialog");
  }
  if (!bootState.startBtnHiddenOnStep1) {
    throw new Error("#btn-start-game should be hidden on Step 1 of the lobby wizard (v8.62.1 final-step gate)");
  }

  // Advance to Step 4 (Skills & Launch) before clicking Enter Sanctuary
  await page.click('#lobby-stepper .wizard-step-btn[data-step="4"]');
  await page.waitForSelector("#btn-start-game:not([hidden])", { state: "visible", timeout: 3000 });
  await page.click("#btn-start-game");
  await page.waitForFunction(
    () => {
      const tel = window.KaiMLBB?.ENGINE?.getTilemapTelemetry?.();
      return Boolean(tel && tel.bakedComplete === true);
    },
    null,
    { timeout: 6000 }
  ).catch(() => {});
  await page.waitForTimeout(400);

  const matchState = await page.evaluate(() => {
    const canvas = document.getElementById("game-canvas") || document.querySelector("canvas");
    const overlay = document.getElementById("start-dialog");
    const tel = window.KaiMLBB?.ENGINE?.getTilemapTelemetry?.() || {};
    const stats = window.KaiMLBB?.ENGINE?.getAssetPipelineStats?.() || {};
    const brokenImgs = Array.from(document.querySelectorAll("img"))
      .filter((im) => im.complete && im.naturalWidth === 0 && im.getAttribute("src"))
      .length;
    return {
      canvasW: canvas ? canvas.width : 0,
      canvasH: canvas ? canvas.height : 0,
      overlayOpen: Boolean(
        overlay && (overlay.classList.contains("open") || getComputedStyle(overlay).display !== "none")
      ),
      bakedComplete: Boolean(tel.bakedComplete),
      tier1Loaded: Number(stats.tier1?.loaded || 0),
      tier2Loaded: Number(stats.tier2?.loaded || 0),
      brokenImgs,
    };
  });

  await page.close();

  if (pageErrors.length > 0) throw new Error(`dist/index.html pageerror: ${pageErrors.join(" | ")}`);
  if (consoleErrors.length > 0) throw new Error(`dist/index.html console.error: ${consoleErrors.join(" | ")}`);
  if (badResponses.length > 0) throw new Error(`dist/index.html HTTP >=400: ${badResponses.join(" | ")}`);
  if (matchState.overlayOpen) throw new Error("#start-dialog stayed open after clicking #btn-start-game");
  if (matchState.canvasW <= 0 || matchState.canvasH <= 0) {
    throw new Error(`Game canvas failed to size (${matchState.canvasW}x${matchState.canvasH})`);
  }
  if (!matchState.bakedComplete) {
    throw new Error("dist/index.html tilemap bakedComplete remained false after 6s");
  }
  if (matchState.tier1Loaded <= 0) {
    throw new Error(`dist/index.html tier1Loaded expected >0, got ${matchState.tier1Loaded}`);
  }
  if (matchState.brokenImgs > 0) {
    throw new Error(`dist/index.html has ${matchState.brokenImgs} broken DOM <img> elements`);
  }

  console.log(
    `SMOKE PASS [dist/index.html]: ${bootState.keys.length} KaiMLBB modules loaded, start-dialog opened & launched ${matchState.canvasW}x${matchState.canvasH} canvas, bakedComplete=true, tier1Loaded=${matchState.tier1Loaded}, brokenImgs=0, 0 errors.`
  );
}

async function smokeCheckDojo(browser, baseUrl, fileName) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pageErrors = [];
  const consoleErrors = [];
  const badResponses = [];

  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(`${baseUrl}/${fileName}`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(600);

  const canvasCount = await page.evaluate(() => document.querySelectorAll("canvas").length);
  await page.close();

  if (pageErrors.length > 0) throw new Error(`dist/${fileName} pageerror: ${pageErrors.join(" | ")}`);
  if (consoleErrors.length > 0) throw new Error(`dist/${fileName} console.error: ${consoleErrors.join(" | ")}`);
  if (badResponses.length > 0) throw new Error(`dist/${fileName} HTTP >=400: ${badResponses.join(" | ")}`);
  if (canvasCount < 1) throw new Error(`dist/${fileName} rendered 0 canvases`);

  console.log(`SMOKE PASS [dist/${fileName}]: ${canvasCount} canvas(es) active, 0 errors.`);
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    throw new Error("dist/index.html not found. Run `npm run build` before smoke testing.");
  }

  const pw = await loadPlaywright();
  const executablePath = resolveChromeExecutable();
  const { server, baseUrl } = await startStaticServer(DIST_DIR);

  let browser;
  try {
    browser = await pw.chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: ["--no-sandbox", "--disable-gpu-sandbox"],
    });
    await smokeCheckMainGame(browser, baseUrl);
    await smokeCheckDojo(browser, baseUrl, "kai_animation_dojo.html");
    await smokeCheckDojo(browser, baseUrl, "companion_animation_dojo.html");
    await smokeCheckDojo(browser, baseUrl, "skill_lab_dojo.html");
    console.log("PRODUCTION BOOT SMOKE QA: ALL 4 PAGES PASS (0 pageerrors, 0 console errors, 0 404s).");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("PRODUCTION BOOT SMOKE QA FAILED:", err);
  process.exit(1);
});
