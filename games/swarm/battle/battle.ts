import type { Random } from 'age';
import { spawnEnemies } from '../enemies/encounter.ts';
import { enemyType, isInDanger, type Enemy } from '../enemies/enemy.ts';
import { cellsInRange, COLUMNS, diagonalCells, isInside, ROWS, sameCell, type Cell } from '../field/grid.ts';

/** Ход врага после конца хода игрока: откуда он пришёл (сейчас он уже в `enemy.cell`). */
export interface EnemyStep {
  readonly enemy: Enemy;
  readonly from: Cell;
}

/** Страх, при котором игрок проигрывает. */
export const FEAR_LIMIT = 5;
/** Очки действия на ход: каждая карта тратит свою стоимость. */
export const ACTIONS_PER_TURN = 3;
/** Пересбросов руки на ход. */
export const REDRAWS_PER_TURN = 3;

/** Куда летит пуля: вверх от корабля, вбок — осколки разделившегося выстрела, вниз — выстрел стрелка. */
export type ShotDirection = 'up' | 'down' | 'left' | 'right';

const SHOT_STEPS: Record<ShotDirection, Cell> = {
  up: { column: 0, row: -1 },
  down: { column: 0, row: 1 },
  left: { column: -1, row: 0 },
  right: { column: 1, row: 0 },
};

/** Состояние боя: корабль и враги. */
export class Battle {
  /** Корабль сам не ходит: сдвинуть его может только карта движения. */
  ship: Cell = { column: Math.floor(COLUMNS / 2), row: ROWS - 1 };
  readonly enemies: Enemy[];
  /** Сколько очков действия осталось в этом ходу. */
  actionsLeft = ACTIONS_PER_TURN;
  /** Сколько страха накоплено; при `FEAR_LIMIT` — поражение. */
  fear = 0;
  /** Сколько пересбросов руки осталось в этом ходу. */
  redrawsLeft = REDRAWS_PER_TURN;
  private readonly random: Random;

  constructor(random: Random) {
    this.random = random;
    this.enemies = spawnEnemies(random);
  }

  /** Хватит ли очков действия на карту такой стоимости. */
  canAfford(cost: number): boolean {
    return cost <= this.actionsLeft;
  }

  /** Карта разыграна: её стоимость списывается до конца хода. */
  spendActions(cost: number): void {
    if (!this.canAfford(cost)) throw new Error(`Не хватает очков действия: нужно ${cost}, есть ${this.actionsLeft}`);
    this.actionsLeft -= cost;
  }

  /** Пересброс руки потрачен. */
  spendRedraw(): void {
    if (this.redrawsLeft === 0) throw new Error('Пересбросов не осталось');
    this.redrawsLeft--;
  }

  startTurn(): void {
    this.actionsLeft = ACTIONS_PER_TURN;
    this.redrawsLeft = REDRAWS_PER_TURN;
  }

  /** Врагов не осталось, а страх не дошёл до предела. */
  get isWon(): boolean {
    return this.enemies.length === 0 && !this.isLost;
  }

  get isLost(): boolean {
    return this.fear >= FEAR_LIMIT;
  }

  /**
   * Конец хода игрока: каждый враг, переживший ход в опасной зоне, добавляет свой страх и
   * исчезает. Страх не больше предела. Возвращает исчезнувших.
   */
  applyFear(): Enemy[] {
    this.fear += this.threatenedFear;
    const scared = this.enemies.filter(isInDanger);
    for (const enemy of scared) this.enemies.splice(this.enemies.indexOf(enemy), 1);
    return scared;
  }

  /** Сколько страха добавится в конце этого хода, если враги в опасной зоне выживут; не выше предела. */
  get threatenedFear(): number {
    const added = this.enemies.filter(isInDanger).reduce((sum, enemy) => sum + enemyType(enemy).fear, 0);
    return Math.min(added, FEAR_LIMIT - this.fear);
  }

  /**
   * Ход врагов: каждый вне опасной зоны спускается на клетку вниз; если там враг, корабль или край поля —
   * по диагонали вниз (из двух свободных — случайно); если и они заняты — стоит.
   * Порядок — снизу вверх, в ряду слева направо: нижние освобождают клетки тем, кто за
   * ними, а в ряду левый первым занимает спорную диагональ.
   */
  advanceEnemies(): EnemyStep[] {
    const steps: EnemyStep[] = [];
    const order = [...this.enemies].sort((a, b) => b.cell.row - a.cell.row || a.cell.column - b.cell.column);
    for (const enemy of order) {
      // Дошедший до опасной зоны враг стоит, пока не добавит страх.
      if (isInDanger(enemy)) continue;
      const to = this.enemyStep(enemy.cell);
      if (!to) continue;
      steps.push({ enemy, from: enemy.cell });
      enemy.cell = to;
    }
    return steps;
  }

  private enemyStep(from: Cell): Cell | null {
    const row = from.row + 1;
    const down = { column: from.column, row };
    if (this.isFree(down)) return down;
    const diagonals = [from.column - 1, from.column + 1]
      .map((column) => ({ column, row }))
      .filter((cell) => this.isFree(cell));
    return diagonals.length > 0 ? this.random.pick(diagonals) : null;
  }

  private isFree(cell: Cell): boolean {
    return isInside(cell) && !sameCell(cell, this.ship) && !this.enemyAt(cell);
  }

  enemyAt(cell: Cell): Enemy | undefined {
    return this.enemies.find((enemy) => sameCell(enemy.cell, cell));
  }

  /** Куда можно пойти картой движения: клетки в досягаемости, путь — только по клеткам без врагов. */
  moveTargets(range: number): Cell[] {
    return cellsInRange(this.ship, range, (cell) => this.enemyAt(cell) !== undefined);
  }

  /** Куда корабль может перейти по диагонали: до края поля или до первого врага — сквозь врага не пройти. */
  diagonalMoveTargets(): Cell[] {
    return diagonalCells(this.ship, (cell) => this.enemyAt(cell) !== undefined);
  }

  /** Клетки перед кораблём вверх по столбцу — до первого врага включительно или до края поля. */
  lineOfFire(): Cell[] {
    return this.line(this.ship, 'up');
  }

  /** Враги, которые выстрелят в конце хода (`EnemyType.shoots`), — все, что есть: выстрел идёт до их хода. */
  get shooters(): Enemy[] {
    return this.enemies.filter((enemy) => enemyType(enemy).shoots);
  }

  /**
   * Линия огня стреляющего врага вниз по его столбцу: клетки до корабля включительно или до края
   * поля. Пустая, если на пути враг: своих стрелок не задевает и не стреляет вовсе.
   */
  enemyFire(shooter: Enemy): Cell[] {
    const cells: Cell[] = [];
    for (let cell = below(shooter.cell); isInside(cell); cell = below(cell)) {
      if (this.enemyAt(cell)) return [];
      cells.push(cell);
      if (sameCell(cell, this.ship)) break;
    }
    return cells;
  }

  /**
   * Путь пули от клетки `from` (сама она не входит) в сторону `direction` — до первого врага
   * включительно или до края поля. Пустой, если `from` у края.
   */
  line(from: Cell, direction: ShotDirection): Cell[] {
    const { column: dc, row: dr } = SHOT_STEPS[direction];
    const cells: Cell[] = [];
    for (let cell = { column: from.column + dc, row: from.row + dr }; isInside(cell); cell = { column: cell.column + dc, row: cell.row + dr }) {
      cells.push(cell);
      if (this.enemyAt(cell)) break;
    }
    return cells;
  }

  /** Попадание по клетке: враг теряет здоровье и при нуле исчезает. Возвращает убитого. */
  hit(cell: Cell, damage: number): Enemy | null {
    const enemy = this.enemyAt(cell);
    if (!enemy) return null;
    enemy.health -= damage;
    if (enemy.health > 0) return null;
    this.enemies.splice(this.enemies.indexOf(enemy), 1);
    return enemy;
  }
}

function below(cell: Cell): Cell {
  return { column: cell.column, row: cell.row + 1 };
}
