// Скачивает зависимости нативного хоста в age/platforms/native/vendor/ (в .gitignore):
//   npm run native:deps
// Версии и хеши закреплены; при обновлении менять здесь и пересчитывать sha256.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const VENDOR = fileURLToPath(new URL("../age/platforms/native/vendor/", import.meta.url));

const DEPS = [
  {
    // Амальгама — весь движок одним .c-файлом, без сборочной системы.
    dir: "quickjs",
    url: "https://github.com/quickjs-ng/quickjs/releases/download/v0.18.0/quickjs-amalgam.zip",
    sha256: "6c05066a6b62b483e2ba0f83d7a16688c6958182b214bfd693529434cef84a9e",
  },
  {
    // Готовые библиотеки под MinGW: zig собирает хост для Windows в ABI gnu.
    dir: "sdl2",
    url: "https://github.com/libsdl-org/SDL/releases/download/release-2.32.10/SDL2-devel-2.32.10-mingw.zip",
    sha256: "f15cff5fca62ec9381a016ef1d42a95c638cd72d2f226ba5781c76fe43dbd1ac",
  },
];

for (const dep of DEPS) {
  const target = `${VENDOR}${dep.dir}`;
  if (existsSync(target)) {
    console.log(`${dep.dir}: уже есть`);
    continue;
  }
  console.log(`${dep.dir}: ${dep.url}`);
  const res = await fetch(dep.url);
  if (!res.ok) throw new Error(`${dep.url}: HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (dep.sha256 && hash !== dep.sha256) {
    throw new Error(`${dep.dir}: sha256 ${hash}, ожидался ${dep.sha256}`);
  }
  if (!dep.sha256) console.log(`  sha256 ${hash} — закрепить в fetch-native-deps.mjs`);

  mkdirSync(target, { recursive: true });
  const archive = `${target}/download.zip`;
  writeFileSync(archive, bytes);
  try {
    execFileSync(bsdtar(), ["-xf", "download.zip"], { cwd: target, stdio: "inherit" });
  } catch (e) {
    rmSync(target, { recursive: true, force: true });
    throw e;
  }
  rmSync(archive);
}

// bsdtar распаковывает и zip. На Windows он системный (с Windows 10), но в PATH
// его может перекрыть GNU tar из Git Bash, который zip не понимает.
function bsdtar() {
  return process.platform === "win32" ? `${process.env.SystemRoot}\\System32\\tar.exe` : "tar";
}
