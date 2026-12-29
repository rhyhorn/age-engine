// Сборка игр под Miyoo Mini (Plus) с OnionOS: npm run build:miyoo [имя...]
// AGE становится отдельной «консолью» в разделе Games, как PICO-8 или TIC-80:
//   dist/miyoo/Emu/AGE/   — config.json, launch.sh, хост age, проигрыватель звука age-audio, иконка
//   dist/miyoo/Roms/AGE/  — картриджи <Игра>.age
//   dist/miyoo/Roms/AGE/Imgs/ — превью <Игра>.png в списке игр: скриншот
//                            games/<игра>/screenshot.png
// Содержимое dist/miyoo скопировать в корень SD-карты.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { runCart, SCREEN_HEIGHT, SCREEN_WIDTH } from "./cart-runner.mjs";
import { decodePng } from "../age/src/assets/png.ts";
import { CHAR_ADVANCE, GLYPH_COLUMNS, GLYPH_HEIGHT, GLYPH_WIDTH, glyphOffset } from "../age/src/graphics/font.ts";

const SYSTEM = "AGE";
const SD = "/mnt/SDCARD";
const CPUFREQ = "/sys/devices/system/cpu/cpu0/cpufreq";
// Onion показывает превью в списке игр без масштабирования; ширина — до 250 px.
const PREVIEW_WIDTH = 250;
// Если у игры нет скриншота, превью — её кадр через 10 с без нажатий, то есть первый экран.
// Start не жмём: в blocks он ставит паузу.
const PREVIEW_FRAMES = 600;

// Только \n: sh на устройстве не понимает \r\n. Onion передаёт путь к
// картриджу первым аргументом. Вывод хоста — в log.txt рядом.
// Onion держит процессор на губернаторе ondemand: игра работает часть кадра
// и спит до следующего, поэтому частота может не подниматься до максимума.
// performance — полная частота на время игры; после выхода Onion сам
// возвращает ondemand (runtime.sh, launch_game_postprocess).
// Сохранения — отдельно от картриджей, чтобы обновление игр их не задевало.
// Заряд батареи — в battery.log, раз в минуту и при выходе из игры. Время от
// включения (/proc/uptime) пишется рядом с датой: часы приставки могут сбиться.
// Ответ axp_test (контроллер питания) сохраняется как есть. Цикл следит за
// процессом launch.sh ($$), чтобы не остаться в фоне, если игру убьют.
const LAUNCH_SH = [
  "#!/bin/sh",
  'cd "$(dirname "$0")"',
  `echo performance > ${CPUFREQ}/scaling_governor`,
  `echo "картридж: $1" > log.txt`,
  `echo "процессор: $(cat ${CPUFREQ}/scaling_governor), $(cat ${CPUFREQ}/scaling_cur_freq) кГц" >> log.txt`,
  `saves="${SD}/Saves/${SYSTEM}"`,
  'mkdir -p "$saves"',
  'game="$(basename "$1" .age)"',
  "log_battery() {",
  `  printf '%s\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$(cut -d ' ' -f 1 /proc/uptime)" "$game" "$(cat ${CPUFREQ}/scaling_governor)" "$(cat /tmp/percBat)" "$(/customer/app/axp_test | tr -d '\\n')" >> battery.log`,
  "}",
  "while kill -0 $$; do log_battery; sleep 60; done > /dev/null 2>&1 &",
  "battery_logger=$!",
  './age "$1" --save "$saves/$game.sav" --stats >> log.txt 2>&1',
  "kill $battery_logger",
  "log_battery 2> /dev/null",
  "",
].join("\n");

// Поля — как у консолей Onion (Emu/PICO/config.json). Пути абсолютные, как
// Onion сам переписывает их на карте.
const CONFIG = {
  label: SYSTEM,
  icon: `${SD}/Emu/${SYSTEM}/icon.png`,
  iconsel: `${SD}/Emu/${SYSTEM}/icon.png`,
  launch: "launch.sh",
  rompath: `../../Roms/${SYSTEM}`,
  imgpath: `../../Roms/${SYSTEM}/Imgs`,
  gamelist: `../../Roms/${SYSTEM}/miyoogamelist.xml`,
  useswap: 0,
  shortname: 0,
  hidebios: 0,
  extlist: "age",
};

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const node = (script, args) => execFileSync(process.execPath, [r(script), ...args], { stdio: "inherit" });

const names = process.argv.slice(2);
node("tools/build-carts.mjs", names);
if (!existsSync(r("age/platforms/native/vendor"))) node("tools/fetch-native-deps.mjs", []);
node("tools/build-host.mjs", ["miyoo"]);

const built =
  names.length > 0
    ? names
    : readdirSync(r("dist/carts"))
        .filter((file) => file.endsWith(".age"))
        .map((file) => file.slice(0, -".age".length));

rmSync(r("dist/miyoo"), { recursive: true, force: true });
const emu = r(`dist/miyoo/Emu/${SYSTEM}`);
const roms = r(`dist/miyoo/Roms/${SYSTEM}`);
mkdirSync(emu, { recursive: true });
mkdirSync(roms, { recursive: true });

for (const program of ["age", "age-audio"]) cpSync(r(`dist/host/miyoo/${program}`), `${emu}/${program}`);
writeFileSync(`${emu}/launch.sh`, LAUNCH_SH);
writeFileSync(`${emu}/config.json`, `${JSON.stringify(CONFIG, null, 2)}\n`);
writeFileSync(`${emu}/icon.png`, encodePng(drawIcon()));
console.log(`dist/miyoo/Emu/${SYSTEM}/`);

// Имя файла Onion показывает как название игры; превью — с тем же именем в Imgs.
mkdirSync(`${roms}/Imgs`, { recursive: true });
for (const name of built) {
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  cpSync(r(`dist/carts/${name}.age`), `${roms}/${label}.age`);
  console.log(`dist/miyoo/Roms/${SYSTEM}/${label}.age`);
  writeFileSync(`${roms}/Imgs/${label}.png`, encodePng(downscale(await previewFrame(name), PREVIEW_WIDTH)));
  console.log(`dist/miyoo/Roms/${SYSTEM}/Imgs/${label}.png`);
}

// ---- иконка консоли: картридж с надписью AGE, 120×130 как у консолей Onion ----

function drawIcon() {
  const width = 120;
  const height = 130;
  const pixels = new Uint32Array(width * height);
  const color = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const fill = (x, y, w, h, c) => {
    for (let yy = y; yy < y + h; yy++) pixels.fill(c, yy * width + x, yy * width + x + w);
  };
  const BODY = color(43, 45, 66);
  const EDGE = color(141, 153, 174);
  const LABEL = color(237, 242, 244);
  const TEXT = color(217, 4, 41);

  // Корпус со скошенными верхними углами и выемкой сверху.
  fill(18, 14, 84, 104, EDGE);
  fill(22, 18, 76, 96, BODY);
  for (let i = 0; i < 6; i++) {
    fill(18 + i, 14 + 5 - i, 1, i + 1, 0);
    fill(101 - i, 14 + 5 - i, 1, i + 1, 0);
  }
  fill(48, 14, 24, 6, 0);
  fill(48, 20, 24, 2, EDGE);
  // Наклейка и надпись встроенным шрифтом движка.
  fill(28, 34, 64, 44, LABEL);
  const scale = 3;
  const text = "AGE";
  const textWidth = (text.length * CHAR_ADVANCE - 1) * scale;
  let x = 60 - Math.floor(textWidth / 2);
  const y = 56 - Math.floor((GLYPH_HEIGHT * scale) / 2);
  for (const char of text) {
    const offset = glyphOffset(char.charCodeAt(0));
    for (let col = 0; col < GLYPH_WIDTH; col++) {
      for (let row = 0; row < GLYPH_HEIGHT; row++) {
        if (GLYPH_COLUMNS[offset + col] & (1 << row)) fill(x + col * scale, y + row * scale, scale, scale, TEXT);
      }
    }
    x += CHAR_ADVANCE * scale;
  }
  // Рёбра под наклейкой.
  for (let i = 0; i < 4; i++) fill(34 + i * 14, 88, 8, 18, EDGE);
  return { width, height, pixels };
}

// ---- превью: кадр 320×240, уменьшенный до ширины Onion ----

async function previewFrame(name) {
  const screenshot = r(`games/${name}/screenshot.png`);
  if (existsSync(screenshot)) return decodePng(readFileSync(screenshot));
  const pixels = await runCart(name, { frames: PREVIEW_FRAMES, buttons: () => 0 });
  return { width: SCREEN_WIDTH, height: SCREEN_HEIGHT, pixels };
}

/**
 * Уменьшение с усреднением: каждый пиксель превью — среднее цветов исходных пикселей под
 * ним, с долей площади для пикселей на границе. Масштаб дробный (320 → 250), поэтому
 * без усреднения часть строк и столбцов пиксель-арта просто пропала бы.
 */
function downscale({ width, height, pixels }, targetWidth) {
  const scale = width / targetWidth;
  const targetHeight = Math.round(height / scale);
  const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  const out = new Uint32Array(targetWidth * targetHeight);
  const outBytes = new Uint8Array(out.buffer);
  // Какие исходные пиксели и с какой долей попадают в пиксель превью i.
  const spans = (count, size) =>
    Array.from({ length: count }, (_, i) => {
      const from = i * scale;
      const to = Math.min((i + 1) * scale, size);
      const parts = [];
      for (let p = Math.floor(from); p < to; p++) parts.push([p, Math.min(p + 1, to) - Math.max(p, from)]);
      return parts;
    });
  const columns = spans(targetWidth, width);
  const rows = spans(targetHeight, height);
  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const sum = [0, 0, 0];
      let area = 0;
      for (const [sy, wy] of rows[y]) {
        for (const [sx, wx] of columns[x]) {
          const at = (sy * width + sx) * 4;
          const w = wx * wy;
          for (let c = 0; c < 3; c++) sum[c] += bytes[at + c] * w;
          area += w;
        }
      }
      const at = (y * targetWidth + x) * 4;
      for (let c = 0; c < 3; c++) outBytes[at + c] = Math.round(sum[c] / area);
      outBytes[at + 3] = 255;
    }
  }
  return { width: targetWidth, height: targetHeight, pixels: out };
}

function encodePng({ width, height, pixels }) {
  const bytes = new Uint8Array(pixels.buffer);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw.set(bytes.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // бит на канал
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
