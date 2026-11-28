// Проверка, что циклы рисования на C (ageHost.raster) совпадают с JS-путём
// движка до пикселя: npm run check:raster
// Собирает картридж-тест age/tests/raster-equivalence.ts и исполняет его в
// нативном хосте на ПК.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const exe = r("dist/host/windows/age.exe");
if (!existsSync(exe)) {
  console.error("Нет хоста: сначала npm run host:build");
  process.exit(1);
}

const outDir = r("dist/tests/raster");
await build({
  configFile: false,
  root: r("."),
  publicDir: false,
  logLevel: "warn",
  build: {
    outDir,
    emptyOutDir: true,
    target: "es2022",
    minify: false,
    rollupOptions: {
      input: r("age/tests/raster-equivalence.ts"),
      output: { format: "iife", entryFileNames: "game.js" },
    },
  },
});

// Тест сообщает итог через ageHost.fatal, поэтому хост всегда выходит с 1 —
// успех определяем по тексту.
const result = spawnSync(exe, [outDir], { encoding: "utf8" });
const output = `${result.stdout}${result.stderr}`.trim();
console.log(output);
process.exit(output.includes("OK:") ? 0 : 1);
