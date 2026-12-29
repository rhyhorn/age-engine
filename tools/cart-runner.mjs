// Прогон собранного картриджа без устройства: dist/carts/<игра>/game.js
// исполняется в пустом контексте JS (как в QuickJS: нет DOM, console,
// таймеров) с поддельным ageHost. Общий для check-carts.mjs и
// package-miyoo.mjs (превью игр для Onion).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export const SCREEN_WIDTH = 320;
export const SCREEN_HEIGHT = 240;
const FRAME_MS = 1000 / 60;
// Нажимаем Start (бит 6) на несколько кадров каждые 2 с, чтобы пройти титульные экраны.
const START = 1 << 6;
export const pressStartPeriodically = (frame) => (frame % 120 >= 60 && frame % 120 < 64 ? START : 0);

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

/**
 * Прокрутить `frames` кадров. `buttons(frame)` — маска кнопок на кадр. Возвращает
 * последний показанный кадр: 320×240, RGBA по байтам (Uint32 в little-endian).
 * `onAudio(samples, frame)` — сэмплы, которые отдал картридж; без вызова — тишина.
 * `storage.save` — сохранение игры: строка или null; запись картриджа остаётся в нём же.
 */
export async function runCart(name, { frames, buttons = pressStartPeriodically, storage = { save: null }, onAudio }) {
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
    buttons: () => buttons(frame),
    debugToggled: () => false,
    submitAudio: (samples) => {
      const copy = Float32Array.from(samples);
      if (!copy.every((sample) => Math.abs(sample) <= 1)) throw new Error(`кадр ${frame}: сэмплы вне [-1, 1]`);
      onAudio?.(copy, frame);
    },
    readFile: (path) => {
      const bytes = readFileSync(`${dir}/${path}`);
      const buffer = vm.runInContext(`new ArrayBuffer(${bytes.length})`, context);
      new Uint8Array(buffer).set(bytes);
      return buffer;
    },
    readSave: () => storage.save,
    writeSave: (data) => {
      storage.save = data;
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

  for (; frame < frames; frame++) {
    time += FRAME_MS;
    step();
    await drainJobs();
    if (fatal) throw new Error(`кадр ${frame}: ${fatal}`);
  }
  if (!lastFrame) throw new Error("картридж ни разу не вызвал present");
  return lastFrame;
}

// Хост на C после каждого вызова в JS выполняет все отложенные задачи
// (JS_ExecutePendingJob); здесь то же делает очередь микрозадач Node.
function drainJobs() {
  return new Promise((resolve) => setImmediate(resolve));
}
