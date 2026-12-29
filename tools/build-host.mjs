// Сборка нативного хоста через zig cc: npm run host:build [windows|miyoo]
// Результат — dist/host/<цель>/ (age.exe + SDL2.dll для windows, age и age-audio для miyoo).
// Зависимости — npm run native:deps.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const HOST = r("age/platforms/native/host");
const QUICKJS = r("age/platforms/native/vendor/quickjs");
const SDL2 = r("age/platforms/native/vendor/sdl2/SDL2-2.32.10/x86_64-w64-mingw32");

const TARGETS = {
  windows: {
    triple: "x86_64-windows-gnu",
    arch: [],
    exe: "age.exe",
    sources: ["main.c", "js_host.c", "raster.c", "cart.c", "files.c", "backend_sdl.c"],
    cflags: [`-I${SDL2}/include/SDL2`],
    // Импорт-библиотека явно: по -lSDL2 линкер берёт статическую libSDL2.a,
    // которой нужна ещё дюжина системных библиотек Windows.
    ldflags: [`${SDL2}/lib/libSDL2.dll.a`],
    files: [`${SDL2}/bin/SDL2.dll`],
  },
  miyoo: {
    // Статически с musl: от устройства не нужно ничего, даже его версии glibc.
    triple: "arm-linux-musleabihf",
    arch: ["-mcpu=cortex_a7"],
    exe: "age",
    sources: ["main.c", "js_host.c", "raster.c", "cart.c", "files.c", "backend_miyoo.c"],
    cflags: [],
    // -s — без отладочной информации: бинарник лежит на SD-карте.
    ldflags: ["-static", "-s"],
    files: [],
    // Проигрывателю звука, наоборот, нужна libc прошивки: через неё Onion
    // подставляет libpadsp.so. 2.28 — версия glibc на Miyoo.
    player: { triple: "arm-linux-gnueabihf.2.28", source: "miyoo_audio.c", exe: "age-audio" },
  },
};

const ZIG = process.env.ZIG ?? "zig";
const name = process.argv[2] ?? "windows";
const target = TARGETS[name];
if (!target) {
  console.error(`Неизвестная цель "${name}". Есть: ${Object.keys(TARGETS).join(", ")}`);
  process.exit(1);
}
if (!existsSync(QUICKJS)) {
  console.error("Нет зависимостей: сначала npm run native:deps");
  process.exit(1);
}

const out = r(`dist/host/${name}`);
mkdirSync(out, { recursive: true });
const zig = (args, triple = target.triple) =>
  execFileSync(ZIG, ["cc", "-target", triple, ...target.arch, ...args], { stdio: "inherit" });

// QuickJS — 90 тысяч строк чужого кода: собирается отдельно, без наших
// предупреждений, и только когда исходник новее объектного файла.
const quickjsSource = `${QUICKJS}/quickjs-amalgam.c`;
const quickjsObject = `${out}/quickjs.o`;
if (!existsSync(quickjsObject) || statSync(quickjsObject).mtimeMs < statSync(quickjsSource).mtimeMs) {
  console.log("quickjs-amalgam.c");
  zig(["-std=gnu11", "-O2", "-w", "-c", quickjsSource, "-o", quickjsObject]);
}

zig([
  "-std=c11",
  "-O2",
  "-Wall",
  "-Wextra",
  `-I${QUICKJS}`,
  ...target.cflags,
  ...target.sources.map((s) => `${HOST}/${s}`),
  quickjsObject,
  ...target.ldflags,
  "-o",
  `${out}/${target.exe}`,
]);
if (target.player) {
  const { triple, source, exe } = target.player;
  zig(["-std=gnu11", "-O2", "-Wall", "-Wextra", "-s", `${HOST}/${source}`, "-o", `${out}/${exe}`], triple);
  console.log(`dist/host/${name}/${exe}`);
}
for (const file of target.files) copyFileSync(file, `${out}/${file.split("/").at(-1)}`);
console.log(`dist/host/${name}/${target.exe}`);
