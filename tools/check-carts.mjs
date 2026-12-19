// Проверка картриджей без устройства: npm run check:carts [имя...]
// Крутит каждый картридж несколько секунд кадров в пустом контексте JS с
// поддельным ageHost (tools/cart-runner.mjs). Ловит обращения к API, которых
// нет на нативном хосте, и падения при старте.
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runCart } from "./cart-runner.mjs";

const FRAMES = 600;

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const built = existsSync(r("dist/carts"))
  ? readdirSync(r("dist/carts"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];
const names = process.argv.length > 2 ? process.argv.slice(2) : built;
if (names.length === 0) {
  console.error("Нет собранных картриджей: сначала npm run build:carts");
  process.exit(1);
}

let failed = false;
for (const name of names) {
  try {
    const lastFrame = await runCart(name, { frames: FRAMES });
    const lit = lastFrame.filter((c) => (c & 0xffffff) !== 0).length;
    console.log(`${name}: ok — ${FRAMES} кадров, непустых пикселей ${lit}`);
  } catch (e) {
    failed = true;
    console.error(`${name}: ОШИБКА\n${e instanceof Error ? e.stack : e}`);
  }
}
process.exit(failed ? 1 : 0);
