#!/usr/bin/env node
/**
 * Zero-dependency TypeScript regression test runner for Hero Kai: MLBB Purification Defense.
 * Recursively compiles tests/ (.test.ts files) via Vite's bundled esbuild with inline sourcemaps
 * and executes them under Node's built-in `node:test` runner with strict rejection handling.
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

function collectTestFiles(dir, relPrefix = "") {
  const results = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...collectTestFiles(full, rel));
    } else if (ent.name.endsWith(".test.ts")) {
      results.push(rel);
    }
  }
  return results.sort();
}

const testFiles = collectTestFiles(TESTS_DIR);

if (testFiles.length === 0) {
  console.error("No tests/ (.test.ts files) files found.");
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kai-mlbb-tests-"));
const builtFiles = [];

try {
  for (const relFile of testFiles) {
    const entry = path.join(TESTS_DIR, relFile);
    const outFile = path.join(tmpDir, relFile.replace(/\.ts$/, ".mjs"));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await build({
      entryPoints: [entry],
      bundle: true,
      sourcemap: "inline",
      platform: "node",
      format: "esm",
      target: "node18",
      external: ["node:*"],
      outfile: outFile,
    });
    builtFiles.push(outFile);
  }

  execFileSync(
    process.execPath,
    ["--enable-source-maps", "--unhandled-rejections=strict", "--test", ...builtFiles],
    {
      cwd: REPO_ROOT,
      stdio: "inherit",
    }
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
