import type { Random } from 'age';
import { cellsInRange, COLUMNS, DANGER_ROWS, isInside, ROWS, sameCell, type Cell } from './field.ts';

export interface Enemy {
  cell: Cell;
  health: number;
  /** Сколько страха добавляет, пережив ход игрока в опасной зоне. */
  readonly fear: number;
}

/** Ход врага после конца хода игрока: откуда он пришёл (сейчас он уже в `enemy.cell`). */
export interface EnemyStep {
  readonly enemy: Enemy;
  readonly from: Cell;
}

/** Сколько врагов-мишеней на старте и в скольких верхних рядах они стоят. */
const ENEMY_COUNT = 6;
const ENEMY_ROWS = 3;
const ENEMY_HEALTH = 1;
const ENEMY_FEAR = 1;
/** Страх, при котором игрок проигрывает. */
export const FEAR_LIMIT = 5;
/** Очки действия на ход: каждая карта тратит свою стоимость. */
export const ACTIONS_PER_TURN = 3;

/** Состояние боя: корабль и враги. */
export class Battle {
  /** Корабль сам не ходит: сдвинуть его может только карта движения. */
  ship: Cell = { column: Math.floor(COLUMNS / 2), row: ROWS - 1 };
  readonly enemies: Enemy[] = [];
  /** Сколько очков действия осталось в этом ходу. */
  actionsLeft = ACTIONS_PER_TURN;
  /** Сколько страха накоплено; при `FEAR_LIMIT` — поражение. */
  fear = 0;
  private readonly random: Random;

  constructor(random: Random) {
    this.random = random;
    const spots: Cell[] = [];
    for (let row = 0; row < ENEMY_ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) spots.push({ column, row });
    }
    for (const cell of random.shuffle(spots).slice(0, ENEMY_COUNT)) {
      this.enemies.push({ cell, health: ENEMY_HEALTH, fear: ENEMY_FEAR });
    }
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

  startTurn(): void {
    this.actionsLeft = ACTIONS_PER_TURN;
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
   * исчезает. Страх не больше предела.
   */
  applyFear(): void {
    const scared = this.enemies.filter(isInDanger);
    const added = scared.reduce((sum, enemy) => sum + enemy.fear, 0);
    this.fear = Math.min(this.fear + added, FEAR_LIMIT);
    for (const enemy of scared) this.enemies.splice(this.enemies.indexOf(enemy), 1);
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

  /** Куда можно пойти картой движения: клетки в досягаемости, не занятые врагами. */
  moveTargets(range: number): Cell[] {
    return cellsInRange(this.ship, range).filter((cell) => !this.enemyAt(cell));
  }

  /** Клетки перед кораблём вверх по столбцу — до первого врага включительно или до края поля. */
  lineOfFire(): Cell[] {
    const cells: Cell[] = [];
    for (let row = this.ship.row - 1; row >= 0; row--) {
      const cell = { column: this.ship.column, row };
      cells.push(cell);
      if (this.enemyAt(cell)) break;
    }
    return cells;
  }

  /** Попадание по клетке: враг теряет здоровье и при нуле исчезает. */
  hit(cell: Cell, damage: number): void {
    const enemy = this.enemyAt(cell);
    if (!enemy) return;
    enemy.health -= damage;
    if (enemy.health <= 0) this.enemies.splice(this.enemies.indexOf(enemy), 1);
  }
}

/** Враг в опасной зоне — нижних `DANGER_ROWS` рядах. */
export function isInDanger(enemy: Enemy): boolean {
  return enemy.cell.row >= ROWS - DANGER_ROWS;
}

/** Подробное описание врага для блока описания. */
export function enemyDescription(enemy: Enemy): string {
  const fear = isInDanger(enemy)
    ? `IN THE RED ZONE. ADDS ${enemy.fear} FEAR IF IT SURVIVES YOUR TURN.`
    : `STEPS 1 CELL DOWN EACH TURN. ADDS ${enemy.fear} FEAR FROM THE RED ZONE.`;
  return `HEALTH ${enemy.health}. ${fear}`;
}
