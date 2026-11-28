// Сборка игр под Miyoo Mini (Plus) с OnionOS: npm run build:miyoo [имя...]
// AGE становится отдельной «консолью» в разделе Games, как PICO-8 или TIC-80:
//   dist/miyoo/Emu/AGE/   — config.json, launch.sh, хост age, иконка
//   dist/miyoo/Roms/AGE/  — картриджи <Игра>.age
// Содержимое dist/miyoo скопировать в корень SD-карты.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { CHAR_ADVANCE, GLYPH_COLUMNS, GLYPH_HEIGHT, GLYPH_WIDTH, glyphOffset } from "../age/src/graphics/font.ts";

const SYSTEM = "AGE";
const SD = "/mnt/SDCARD";
const CPUFREQ = "/sys/devices/system/cpu/cpu0/cpufreq";

// Только \n: sh на устройстве не понимает \r\n. Onion передаёт путь к
// картриджу первым аргументом. Вывод хоста — в log.txt рядом.
// Onion держит процессор на губернаторе ondemand: игра работает часть кадра
// и спит до следующего, поэтому частота может не подниматься до максимума.
// performance — полная частота на время игры; после выхода Onion сам
// возвращает ondemand (runtime.sh, launch_game_postprocess).
const LAUNCH_SH = [
  "#!/bin/sh",
  'cd "$(dirname "$0")"',
  `echo performance > ${CPUFREQ}/scaling_governor`,
  `echo "картридж: $1" > log.txt`,
  `echo "процессор: $(cat ${CPUFREQ}/scaling_governor), $(cat ${CPUFREQ}/scaling_cur_freq) кГц" >> log.txt`,
  './age "$1" --stats >> log.txt 2>&1',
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

cpSync(r("dist/host/miyoo/age"), `${emu}/age`);
writeFileSync(`${emu}/launch.sh`, LAUNCH_SH);
writeFileSync(`${emu}/config.json`, `${JSON.stringify(CONFIG, null, 2)}\n`);
writeFileSync(`${emu}/icon.png`, encodePng(drawIcon()));
console.log(`dist/miyoo/Emu/${SYSTEM}/`);

// Имя файла Onion показывает как название игры.
for (const name of built) {
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  cpSync(r(`dist/carts/${name}.age`), `${roms}/${label}.age`);
  console.log(`dist/miyoo/Roms/${SYSTEM}/${label}.age`);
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
