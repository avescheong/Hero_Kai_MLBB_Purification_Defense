/**
 * Hero Kai: Sanctuary of the Kind Heart — Versioned Asset Cache Service Worker
 * Caches T1 Critical Boot Pack on install and caches T2/T3 WebP & MP3 assets
 * on first fetch so repeat visits load near-instantly from browser storage.
 */
const CACHE_NAME = "hero-kai-mlbb-assets-v8.62.2";

const T1_PRECACHE_URLS = [
  "./assets/webp/PORTRAIT_01_Kai_Ult.webp",
  "./assets/webp/PORTRAIT_02_VoidKing_Ult.webp",
  "./assets/webp/PORTRAIT_03_FrostKing_Ult.webp",
  "./assets/webp/PORTRAIT_04_ClockworkKing_Ult.webp",
  "./assets/webp/PORTRAIT_05_SolarKing_Ult.webp",
  "./assets/webp/PORTRAIT_06_LotusSage_Ult.webp",
  "./assets/webp/PORTRAIT_07_PhantomKing_Ult.webp",
  "./assets/webp/PORTRAIT_08_IronwoodTank_Ult.webp",
  "./assets/webp/PORTRAIT_09_SunpetalArcher_Ult.webp",
  "./assets/webp/PORTRAIT_10_VenomKing_Ult.webp",
  "./assets/webp/PORTRAIT_11_StormKing_Ult.webp",
  "./assets/webp/CUSTOM_07_Botanical_Skill_Icons_4x4.webp",
  "./assets/webp/CUSTOM_08_Plant_Relic_Icons_4x4.webp",
  "./assets/webp/STATUS_EFFECT_CARDS_ATLAS.webp",
  "./assets/webp/SKILL_LAB_ICONS_ATLAS.webp",
  "./assets/webp/CUSTOM_24_WC3_Consumables_4x4.webp",
  "./assets/webp/CUSTOM_10_Botanical_Atelier_Pavilion.webp",
  "./assets/webp/CUSTOM_11_Sanctuary_Lotus_Tower.webp",
  "./assets/webp/CUSTOM_12_Obsidian_Rift_Spire.webp",
  "./assets/webp/CUSTOM_02_Lotus_Towers_Crystal_Rift_4x4.webp",
  "./assets/webp/CUSTOM_01_Magical_Kingdom_Terrain_4x4.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          T1_PRECACHE_URLS.map((url) =>
            cache.add(new Request(url)).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith("hero-kai-mlbb-assets-") && n !== CACHE_NAME)
            .map((n) => caches.delete(n))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback for HTML navigation so offline repeat visits work
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy).catch(() => undefined));
          }
          return res;
        })
        .catch(() => caches.open(CACHE_NAME).then((c) => c.match(req)).then((m) => m || Response.error()))
    );
    return;
  }

  // Bypass Range requests and streaming MP3 audio so 206 Partial Content seeks never break
  if (req.headers.has("range") || /(?:^|\/)assets\/audio\//.test(url.pathname)) return;

  // Cache-first for immutable WebP sprites and hashed JS/CSS bundles
  const isCacheableAsset =
    /(?:^|\/)assets\/webp\//.test(url.pathname) ||
    /(?:^|\/)bundle\//.test(url.pathname);

  if (!isCacheableAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            cache.put(req, res.clone()).catch(() => undefined);
          }
          return res;
        });
      })
    )
  );
});
