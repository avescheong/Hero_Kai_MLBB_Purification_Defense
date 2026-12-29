#!/usr/bin/env node
/**
 * Zero-dependency TypeScript regression test runner for Hero Kai: MLBB Purification Defense.
 * Uses Vite's bundled esbuild to compile tests/*.test.ts into a temp ESM bundle and executes
 * them with Node's built-in `node:test` runner. Works 100% offline with zero extra packages.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const TESTS_DIR = path.join(REPO_ROOT, "tests");

const testFiles = fs
  .readdirSync(TESTS_DIR)
  .filter((f) => f.endsWith(".test.ts"))
  .sort();

if (testFiles.length === 0) {
  console.error("No tests/*.test.ts files found.");
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kai-mlbb-tests-"));
const builtFiles = [];

try {
  for (const file of testFiles) {
    const entry = path.join(TESTS_DIR, file);
    const outFile = path.join(tmpDir, file.replace(/\.ts$/, ".mjs"));
    await build({
      entryPoints: [entry],
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node18",
      external: ["node:*"],
      outfile: outFile,
    });
    builtFiles.push(outFile);
  }

  execFileSync(process.execPath, ["--test", ...builtFiles], {
    cwd: REPO_ROOT,
    stdio: "inherit",
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
