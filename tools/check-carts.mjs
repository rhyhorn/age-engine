// Проверка картриджей без устройства: npm run check:carts [имя...]
// Исполняет dist/carts/<игра>/game.js в пустом контексте JS (как в QuickJS:
// нет DOM, console, таймеров) с поддельным ageHost и крутит несколько секунд кадров.
// Ловит обращения к API, которых нет на нативном хосте, и падения при старте.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const FRAMES = 600;
const FRAME_MS = 1000 / 60;
// Нажимаем Start (бит 6) на несколько кадров, чтобы пройти титульные экраны.
const START = 1 << 6;
const pressedAt = (frame) => (frame % 120 >= 60 && frame % 120 < 64 ? START : 0);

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
    const result = await check(name);
    console.log(`${name}: ok — ${result.frames} кадров, непустых пикселей ${result.lit}`);
  } catch (e) {
    failed = true;
    console.error(`${name}: ОШИБКА\n${e instanceof Error ? e.stack : e}`);
  }
}
process.exit(failed ? 1 : 0);

async function check(name) {
  const dir = r(`dist/carts/${name}`);
  const code = readFileSync(`${dir}/game.js`, "utf8");
  const context = vm.createContext({});
  let time = 0;
  let frame = 0;
  let step = null;
  let fatal = null;
  let lastFrame = null;

  context.ageHost = {
    debug: false,
    present: (pixels) => {
      lastFrame = Uint32Array.from(pixels);
    },
    buttons: () => pressedAt(frame),
    debugToggled: () => false,
    readFile: (path) => {
      const bytes = readFileSync(`${dir}/${path}`);
      const buffer = vm.runInContext(`new ArrayBuffer(${bytes.length})`, context);
      new Uint8Array(buffer).set(bytes);
      return buffer;
    },
    now: () => time,
    memoryUsage: () => 0,
    run: (fn) => {
      step = fn;
    },
    fatal: (message) => {
      fatal = message;
    },
  };

  vm.runInContext(code, context, { filename: `${name}/game.js` });
  await drainJobs();
  if (fatal) throw new Error(fatal);
  if (!step) throw new Error("картридж не вызвал ageHost.run");

  for (; frame < FRAMES; frame++) {
    time += FRAME_MS;
    step();
    await drainJobs();
    if (fatal) throw new Error(`кадр ${frame}: ${fatal}`);
  }
  if (!lastFrame) throw new Error("картридж ни разу не вызвал present");
  return { frames: FRAMES, lit: lastFrame.filter((c) => (c & 0xffffff) !== 0).length };
}

// Хост на C после каждого вызова в JS выполняет все отложенные задачи
// (JS_ExecutePendingJob); здесь то же делает очередь микрозадач Node.
function drainJobs() {
  return new Promise((resolve) => setImmediate(resolve));
}
