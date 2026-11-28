// Сборка картриджей для нативного хоста: npm run build:carts [имя...]
// Без имён собираются все игры. Результат — dist/carts/<игра>/ (game.js +
// assets/, для разработки) и тот же картридж одним файлом dist/carts/<игра>.age.
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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
  writeFileSync(r(`dist/carts/${name}.age`), packCart(outDir));
  console.log(`dist/carts/${name}/, dist/carts/${name}.age`);
}

// Формат .age (числа little-endian; описан в age/platforms/native/README.md):
//   "AGECART1", u32 число файлов,
//   по файлу: u16 длина имени, имя (UTF-8, через "/"), u32 смещение, u32 размер,
//   затем данные файлов.
function packCart(dir) {
  const files = listFiles(dir).map((name) => ({ name, data: readFileSync(`${dir}/${name}`) }));
  const names = files.map((file) => Buffer.from(file.name, "utf8"));
  const indexSize = 8 + 4 + names.reduce((sum, name) => sum + 2 + name.length + 8, 0);

  const header = Buffer.alloc(indexSize);
  header.write("AGECART1", 0, "latin1");
  header.writeUInt32LE(files.length, 8);
  let at = 12;
  let offset = indexSize;
  files.forEach((file, i) => {
    header.writeUInt16LE(names[i].length, at);
    names[i].copy(header, at + 2);
    at += 2 + names[i].length;
    header.writeUInt32LE(offset, at);
    header.writeUInt32LE(file.data.length, at + 4);
    at += 8;
    offset += file.data.length;
  });
  return Buffer.concat([header, ...files.map((file) => file.data)]);
}

function listFiles(dir, prefix = "") {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? listFiles(`${dir}/${entry.name}`, `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    );
}
