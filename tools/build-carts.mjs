// Сборка картриджей для нативного хоста: npm run build:carts [имя...]
// Без имён собираются все игры. Результат — dist/carts/<игра>/game.js + assets/.
import { cpSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const ENTRY_ID = "\0age-cart-entry";

const all = readdirSync(r("games"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(r(`games/${d.name}/main.ts`)))
  .map((d) => d.name);
const names = process.argv.length > 2 ? process.argv.slice(2) : all;

for (const name of names) {
  if (!all.includes(name)) {
    console.error(`Игра "${name}" не найдена: нет файла games/${name}/main.ts`);
    process.exit(1);
  }
}

// Модуль-вход генерируется: он связывает игру с точкой входа нативной
// платформы, а сами игры о платформе ничего не знают.
const cartEntry = (name) => ({
  name: "age-cart-entry",
  resolveId: (id) => (id === ENTRY_ID ? id : null),
  load: (id) =>
    id === ENTRY_ID
      ? [
          `import createGame from ${JSON.stringify(r(`games/${name}/main.ts`))};`,
          `import { bootCartridge } from ${JSON.stringify(r("age/platforms/native/main.ts"))};`,
          `bootCartridge(createGame);`,
        ].join("\n")
      : null,
});

for (const name of names) {
  const outDir = r(`dist/carts/${name}`);
  await build({
    configFile: false,
    root: r("."),
    publicDir: false,
    logLevel: "warn",
    plugins: [cartEntry(name)],
    resolve: { alias: { age: r("age/src/index.ts") } },
    build: {
      outDir,
      emptyOutDir: true,
      target: "es2022",
      // Без минификации: стек ошибки в QuickJS должен быть читаемым.
      minify: false,
      rollupOptions: {
        input: ENTRY_ID,
        output: { format: "iife", entryFileNames: "game.js" },
      },
    },
  });

  const assets = r(`games/${name}/assets`);
  if (existsSync(assets)) {
    cpSync(assets, `${outDir}/assets`, {
      recursive: true,
      filter: (src) => !src.endsWith(".gitkeep"),
    });
  }
  console.log(`dist/carts/${name}/`);
}
