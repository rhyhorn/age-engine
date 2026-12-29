// Проверка структуры игр: npm run check:structure [имя...]
// Слои и правила — age/docs/game-structure.md. Проверяются папки верхнего
// уровня, направление импортов и то, что rules/ не зависит от экрана.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix as path } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = "age/docs/game-structure.md";

/** Снизу вверх: слой импортирует только себя и те, что раньше в списке. */
const LAYERS = ["entities", "rules", "ui", "scenes"];
/** Слои, внутри которых соседние папки не знают друг о друге. */
const ISOLATED_LAYERS = ["entities", "scenes"];
const OTHER_FOLDERS = ["art", "assets", "audio", "stories"];
const ROOT_FILES = ["main.ts", "palette.ts", "resources.ts"];

/** Модули движка, которые правилам доступны целиком: чистые вычисления. */
const RULES_MODULES = ["./math/", "./animation/easing.ts"];
/** Что ещё правилам можно брать из движка: таблицы, числа и чистые функции. */
const RULES_API = [
  "DIAGONAL", "DPAD", "DpadDirection", "DpadEntry", "SCREEN_HEIGHT", "SCREEN_WIDTH", "TICKS_PER_SECOND", "lerp", "lerpPoint",
];

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

/** Файлы .ts в папке и глубже; пути — от этой папки. */
function sourceFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => path.relative(dir.replaceAll("\\", "/"), path.join(entry.parentPath.replaceAll("\\", "/"), entry.name)));
}

/** Импорты и реэкспорты файла: откуда и какие имена. */
function importsOf(file) {
  const code = readFileSync(file, "utf8");
  const statements = code.matchAll(/^(?:import|export)\s+(?:type\s+)?([\w*{][^;'"]*?)\s+from\s+['"]([^'"]+)['"]/gm);
  const sideEffects = code.matchAll(/(?:^import\s+|\bimport\(\s*)['"]([^'"]+)['"]/gm);
  return [
    ...[...statements].map(([, names, from]) => ({ from, names: importedNames(names) })),
    ...[...sideEffects].map(([, from]) => ({ from, names: [] })),
  ];
}

function importedNames(clause) {
  const list = clause.match(/\{([^}]*)\}/);
  if (!list) return [clause];
  return list[1]
    .split(",")
    .map((name) => name.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0])
    .filter((name) => name !== "");
}

function engineRulesApi() {
  const modules = importsOf(r("age/src/index.ts")).filter(({ from }) => RULES_MODULES.some((module) => from.startsWith(module)));
  return new Set([...RULES_API, ...modules.flatMap(({ names }) => names)]);
}

function checkGame(name, rulesApi) {
  const root = r(`games/${name}`);
  const problems = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const isKnownFolder = [...LAYERS, ...OTHER_FOLDERS].includes(entry.name);
    // Папка без кода (заметки, черновики) структуре не мешает.
    if (entry.isDirectory() && !isKnownFolder && sourceFiles(`${root}/${entry.name}`).length > 0) {
      problems.push(`${entry.name}/ — такой папки в структуре нет: слои — ${[...LAYERS].reverse().join(", ")}`);
    }
    if (entry.isFile() && entry.name.endsWith(".ts") && !ROOT_FILES.includes(entry.name)) {
      problems.push(`${entry.name} — в корне игры только ${ROOT_FILES.join(", ")}; остальной код — в слоях`);
    }
  }

  const files = new Map(sourceFiles(root).map((file) => [file, importsOf(`${root}/${file}`)]));
  const targetOf = (file, from) => path.join(path.dirname(file), from);
  for (const [file, imports] of files) {
    for (const { from } of imports) {
      if (!from.startsWith(".")) continue;
      const problem = importProblem(file, targetOf(file, from));
      if (problem) problems.push(`${file} → ${targetOf(file, from)}: ${problem}`);
    }
  }
  return [...problems, ...rulesProblems(files, targetOf, rulesApi)];
}

function importProblem(file, target) {
  const [layer] = file.split("/");
  const [targetLayer] = target.split("/");
  if (target.startsWith("..")) return "игра не импортирует код за пределами своей папки";
  if (layer === "audio" && LAYERS.includes(targetLayer)) return "audio/ не зависит от слоёв";
  if (!LAYERS.includes(layer)) return null;
  if (target === "main.ts" || targetLayer === "stories") return `${targetLayer} не импортируют из слоёв`;
  if (LAYERS.indexOf(targetLayer) > LAYERS.indexOf(layer)) return `${layer}/ не импортирует ${targetLayer}/ — слой выше`;

  if (layer !== targetLayer || !ISOLATED_LAYERS.includes(layer)) return null;
  // Файл прямо в слое, а не в его папке, — общий для всего слоя.
  const [folder, targetFolder] = [folderInLayer(file), folderInLayer(target)];
  if (folder === null || targetFolder === null || folder === targetFolder) return null;
  // Сцены переключаются друг на друга, поэтому саму соседнюю сцену импортировать можно.
  if (layer === "scenes" && target.endsWith("Scene.ts")) return null;
  const remedy = layer === "entities" ? "связь сущностей — в rules/" : "общее для сцен — в ui/";
  return `соседние папки ${layer}/ не импортируют друг друга, ${remedy}`;
}

/** `entities/enemies/Bat.ts` → `enemies`; у файла прямо в слое — null. */
function folderInLayer(file) {
  const parts = file.split("/");
  return parts.length > 2 ? parts[1] : null;
}

/** Всё, до чего rules/ дотягивается по импортам, должно работать без экрана. */
function rulesProblems(files, targetOf, rulesApi) {
  const problems = [];
  const queue = [...files.keys()].filter((file) => file.startsWith("rules/")).map((file) => ({ file, chain: file }));
  const seen = new Set(queue.map(({ file }) => file));
  for (const { file, chain } of queue) {
    for (const { from, names } of files.get(file) ?? []) {
      if (from === "age") {
        const extra = names.filter((name) => !rulesApi.has(name));
        if (extra.length > 0) problems.push(`${chain}: правилам нельзя брать из движка ${extra.join(", ")}`);
        continue;
      }
      const target = targetOf(file, from);
      if (!from.startsWith(".") || seen.has(target)) continue;
      seen.add(target);
      queue.push({ file: target, chain: `${chain} → ${target}` });
    }
  }
  return problems;
}

const games = readdirSync(r("games"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(r(`games/${entry.name}/main.ts`)))
  .map((entry) => entry.name);
const requested = process.argv.slice(2);
const unknown = requested.filter((name) => !games.includes(name));
if (unknown.length > 0) {
  console.error(`Нет такой игры: ${unknown.join(", ")}`);
  process.exit(1);
}

const rulesApi = engineRulesApi();
const names = requested.length > 0 ? requested : games;
let failed = false;
for (const name of names) {
  const problems = checkGame(name, rulesApi);
  if (problems.length === 0) {
    console.log(`${name}: структура ok`);
    continue;
  }
  failed = true;
  console.error(`${name}: структура нарушена (${DOCS})\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
}
process.exit(failed ? 1 : 0);
