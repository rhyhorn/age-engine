import { Random, clamp } from 'age';
import type { ResourceKind } from '../Inventory.ts';
import { ARTIFACT_SIZE, BEDROCK_SPREAD, CLEARING, MINE_COLUMNS, MINE_ROWS } from './layout.ts';

/** Прочность целого куба каждой породы, от верхней к глубокой. */
const ROCK_HEALTH = [4, 8, 12];
/** Номер породы у непробиваемого камня по краям — после всех обычных. */
const BEDROCK = ROCK_HEALTH.length;
const ROWS_PER_ROCK = MINE_ROWS / ROCK_HEALTH.length;
/** На сколько рядов порода может зайти за свою границу, чтобы та не была ровной линией. */
const ROCK_BORDER_SPREAD = 1;

const SEED = 11;
const ROCK_SEED = 23;
const BEDROCK_SEED = 31;
/** Доля кубов с золотом. */
const GOLD_CHANCE = 0.08;
/** В каких рядах может быть верх артефакта: не у самого входа и целиком в верхней породе. */
const ARTIFACT_ROWS = { first: 5, last: 10 };

export interface Cell {
  readonly column: number;
  readonly row: number;
}

/** Сетка кубов земли под куполом. */
export class Mine {
  /** Номера пород по строкам. */
  private readonly rocks: readonly number[] = createRocks();
  /** Прочность кубов по строкам; 0 — куба нет или это камень. */
  private readonly health: number[] = this.rocks.map((rock) => ROCK_HEALTH[rock] ?? 0);
  /** Ресурсы внутри кубов по строкам. */
  private readonly ores: readonly (ResourceKind | null)[];
  /** Левый верхний куб артефакта. */
  readonly artifact: Cell;
  /** Клетки всех ударов по порядку. */
  private readonly changes: Cell[] = [];

  /** От `seed` зависит место артефакта. */
  constructor(seed: number) {
    const artifactRandom = new Random(seed);
    this.artifact = {
      column: artifactRandom.int(BEDROCK_SPREAD, MINE_COLUMNS - BEDROCK_SPREAD - ARTIFACT_SIZE),
      row: artifactRandom.int(ARTIFACT_ROWS.first, ARTIFACT_ROWS.last),
    };
    for (let column = CLEARING.firstColumn; column <= CLEARING.lastColumn; column++) {
      this.health[indexOf(column, CLEARING.row)] = 0;
    }
    const random = new Random(SEED);
    this.ores = this.health.map((_, index) => {
      const hasGold = random.next() < GOLD_CHANCE;
      return hasGold && !this.hasArtifact(index % MINE_COLUMNS, Math.floor(index / MINE_COLUMNS)) ? 'gold' : null;
    });
  }

  /** Растёт при каждом изменении: по нему видно, что картинку пора перерисовать. */
  get version(): number {
    return this.changes.length;
  }

  /** Клетки, которые изменились с версии `version`. */
  changedSince(version: number): readonly Cell[] {
    return this.changes.slice(version);
  }

  healthAt(column: number, row: number): number {
    return isInside(column, row) ? this.health[indexOf(column, row)]! : 0;
  }

  /** Порода клетки: 0 — верхняя, самая мягкая; последняя — непробиваемый камень. */
  rockAt(column: number, row: number): number {
    return isInside(column, row) ? this.rocks[indexOf(column, row)]! : BEDROCK;
  }

  /** Какая доля прочности куба сбита: от 0 до 1. */
  damageAt(column: number, row: number): number {
    if (this.isBedrock(column, row)) return 0;
    return 1 - this.healthAt(column, row) / ROCK_HEALTH[this.rockAt(column, row)]!;
  }

  /** Ресурс внутри целого куба. */
  oreAt(column: number, row: number): ResourceKind | null {
    return this.healthAt(column, row) > 0 ? this.ores[indexOf(column, row)]! : null;
  }

  /** Лежит ли в клетке часть артефакта, раскопанная или нет. */
  hasArtifact(column: number, row: number): boolean {
    const x = column - this.artifact.column;
    const y = row - this.artifact.row;
    return x >= 0 && x < ARTIFACT_SIZE && y >= 0 && y < ARTIFACT_SIZE;
  }

  /** Раскопаны ли все кубы артефакта. */
  get isArtifactUncovered(): boolean {
    for (let y = 0; y < ARTIFACT_SIZE; y++) {
      for (let x = 0; x < ARTIFACT_SIZE; x++) {
        if (this.isSolid(this.artifact.column + x, this.artifact.row + y)) return false;
      }
    }
    return true;
  }

  /** Нельзя ли войти в клетку: там земля или непробиваемый камень. */
  isSolid(column: number, row: number): boolean {
    return this.isBedrock(column, row) || this.healthAt(column, row) > 0;
  }

  private isBedrock(column: number, row: number): boolean {
    return this.rockAt(column, row) === BEDROCK;
  }

  /** Видна ли клетка: она открыта или хотя бы углом касается открытой. */
  isRevealed(column: number, row: number): boolean {
    for (let y = row - 1; y <= row + 1; y++) {
      for (let x = column - 1; x <= column + 1; x++) {
        if (!this.isSolid(x, y)) return true;
      }
    }
    return false;
  }

  /**
   * Ударить куб; когда прочность кончилась, он исчезает. Возвращает ресурс,
   * который из него выпал. Камень неразрушим.
   */
  dig(column: number, row: number, damage: number): ResourceKind | null {
    const health = this.healthAt(column, row);
    if (health === 0) return null;
    const ore = this.oreAt(column, row);
    this.health[indexOf(column, row)] = Math.max(0, health - damage);
    this.changes.push({ column, row });
    return health <= damage ? ore : null;
  }
}

/** Породы слоями по глубине, с неровными границами, а по краям сетки — камень, местами толще, местами тоньше. */
function createRocks(): number[] {
  const random = new Random(ROCK_SEED);
  const bedrockRandom = new Random(BEDROCK_SEED);
  const left = createBedrockEdge(bedrockRandom, MINE_ROWS);
  const right = createBedrockEdge(bedrockRandom, MINE_ROWS);
  const bottom = createBedrockEdge(bedrockRandom, MINE_COLUMNS);
  return Array.from({ length: MINE_COLUMNS * MINE_ROWS }, (_, index) => {
    const column = index % MINE_COLUMNS;
    const row = Math.floor(index / MINE_COLUMNS);
    const isInsideEdges =
      column >= left[row]! && column < MINE_COLUMNS - right[row]! && row < MINE_ROWS - bottom[column]!;
    if (!isInsideEdges) return BEDROCK;
    const shiftedRow = row + random.int(-ROCK_BORDER_SPREAD, ROCK_BORDER_SPREAD);
    return clamp(Math.floor(shiftedRow / ROWS_PER_ROCK), 0, ROCK_HEALTH.length - 1);
  });
}

/** На сколько кубов камень заходит в сетку в каждом ряду (или столбце). */
function createBedrockEdge(random: Random, length: number): number[] {
  return Array.from({ length }, () => random.int(0, BEDROCK_SPREAD));
}

function isInside(column: number, row: number): boolean {
  return column >= 0 && column < MINE_COLUMNS && row >= 0 && row < MINE_ROWS;
}

function indexOf(column: number, row: number): number {
  return row * MINE_COLUMNS + column;
}
