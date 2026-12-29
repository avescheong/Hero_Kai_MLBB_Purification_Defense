import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: "public",
  build: {
    outDir: "dist",
    assetsDir: "bundle",
    sourcemap: false,
    target: "es2022",
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/pixi.js") || id.includes("node_modules/@pixi")) {
            return "pixi";
          }
          if (
            id.includes("/src/modules/tilemapEngine") ||
            id.includes("/src/modules/sakuraEleganceBlueprint") ||
            id.includes("/src/modules/mapProps")
          ) {
            return "tilemaps";
          }
          if (
            id.includes("/src/modules/simTick") ||
            id.includes("/src/modules/combatActions") ||
            id.includes("/src/modules/neutralBoss") ||
            id.includes("/src/modules/rivalAi") ||
            id.includes("/src/modules/statusSystem")
          ) {
            return "gameplay";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
