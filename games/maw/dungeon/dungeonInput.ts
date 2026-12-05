import { Button, type ButtonMask, type Input } from 'age';
import { INVENTORY_COLUMNS } from '../hud/inventoryPanel.ts';
import { PER_JAW } from '../hud/mouthPanel.ts';
import { getItemAim, MAX_INVENTORY_SIZE } from '../items/items.ts';
import { BOARD_SIZE, colOf, rowOf } from './board.ts';
import type { Dungeon } from './dungeon.ts';

/**
 * Где курсор: на рядах поля, на открытой двери, на слоте инвентаря или рта, в прицеле предмета —
 * на ряду (вихрь) или на враге (стрела).
 */
export type Focus =
  | { readonly kind: 'board' }
  | { readonly kind: 'door' }
  | { readonly kind: 'inventory'; readonly slot: number }
  | { readonly kind: 'mouth'; readonly slot: number }
  | { readonly kind: 'aimRow'; readonly slot: number; readonly row: number }
  | { readonly kind: 'aimEnemy'; readonly slot: number; readonly cell: number };

/** Что курсор просит сделать сцену: сам он только выбирает, анимации и модель — её забота. */
export interface CursorActions {
  /** Войти в ряд: клетка выпадет случайно. */
  enterRow(row: number): void;
  /** Уйти в открытую дверь. */
  leaveThroughDoor(): void;
  /** Использовать предмет сразу — без цели или на ряду (вихрь). */
  applyItem(slot: number, target?: number): void;
  /** Бросить предмет в клетку врага (копьё, стрела): сработает, когда долетит. */
  throwItem(slot: number, target: number): void;
}

const AIM_DIRECTIONS: readonly (readonly [ButtonMask, number, number])[] = [
  [Button.Up, 0, -1],
  [Button.Down, 0, 1],
  [Button.Left, -1, 0],
  [Button.Right, 1, 0],
];

/**
 * Курсор боя: где он стоит и как ходит крестовиной между полем, дверью, инвентарём, ртом и
 * прицелом предмета. Модель только читает, действия передаёт сцене через `CursorActions`.
 */
export class DungeonCursor {
  focus: Focus = { kind: 'board' };
  /** Ряд под курсором поля: в него игрок войдёт по A. */
  selectedRow = BOARD_SIZE - 1;
  /**
   * Клетка ряда, отмеченная уголками: её описывает подсказка. На ход не влияет — A ведёт в
   * случайную клетку ряда, как в прототипе.
   */
  selectedColumn = 0;
  /** Слот, на который курсор встанет, когда снова перейдёт в инвентарь. */
  private lastSlot = 0;

  constructor(
    private readonly dungeon: Dungeon,
    private readonly actions: CursorActions,
  ) {}

  get selectedCell(): number {
    return this.selectedRow * BOARD_SIZE + this.selectedColumn;
  }

  /** Слот, предметом из которого сейчас целятся, или null. */
  get aimingSlot(): number | null {
    const { focus } = this;
    return focus.kind === 'aimRow' || focus.kind === 'aimEnemy' ? focus.slot : null;
  }

  handle(input: Input): void {
    const { focus } = this;
    switch (focus.kind) {
      case 'board':
        this.handleBoard(input);
        return;
      case 'door':
        if (input.isPressed(Button.Left) || input.isPressed(Button.Up) || input.isPressed(Button.Down)) {
          this.focus = { kind: 'board' };
        } else if (input.isPressed(Button.A)) this.actions.leaveThroughDoor();
        return;
      case 'inventory':
        this.handleInventory(input, focus.slot);
        return;
      case 'mouth':
        this.handleMouth(input, focus.slot);
        return;
      case 'aimRow':
        this.handleAimRow(input, focus.slot, focus.row);
        return;
      case 'aimEnemy':
        this.handleAimEnemy(input, focus.slot, focus.cell);
        return;
    }
  }

  /** После хода ряд под курсором мог заполниться — курсор уходит на ближайший свободный. */
  keepOnFreeRow(): void {
    const { board } = this.dungeon;
    if (board.availableCells(this.selectedRow).length > 0) return;
    for (let distance = 1; distance < BOARD_SIZE; distance++) {
      for (const row of [this.selectedRow - distance, this.selectedRow + distance]) {
        if (row >= 0 && row < BOARD_SIZE && board.availableCells(row).length > 0) {
          this.selectedRow = row;
          return;
        }
      }
    }
  }

  /**
   * ↑/↓ — ряд, ←/→ — клетка ряда для подсказки, A — войти в ряд. ← с левой клетки — в
   * инвентарь, → с правой — на открытую дверь.
   */
  private handleBoard(input: Input): void {
    if (input.isRepeated(Button.Up)) this.moveRow(-1);
    if (input.isRepeated(Button.Down)) this.moveRow(1);
    if (input.isRepeated(Button.Left)) {
      if (this.selectedColumn > 0) this.selectedColumn--;
      else if (input.isPressed(Button.Left)) this.focus = { kind: 'inventory', slot: this.lastSlot };
    } else if (input.isRepeated(Button.Right)) {
      if (this.selectedColumn < BOARD_SIZE - 1) this.selectedColumn++;
      else if (input.isPressed(Button.Right) && this.dungeon.board.isExitOpen) this.focus = { kind: 'door' };
    } else if (input.isPressed(Button.A)) this.actions.enterRow(this.selectedRow);
  }

  /** Курсор перескакивает через ряды, где свободных клеток не осталось. */
  private moveRow(step: number): void {
    for (let row = this.selectedRow + step; row >= 0 && row < BOARD_SIZE; row += step) {
      if (this.dungeon.board.availableCells(row).length > 0) {
        this.selectedRow = row;
        return;
      }
    }
  }

  /**
   * Крестовина ходит по сетке 2×3, ↑ из верхнего ряда — в нижнюю челюсть рта, → из правого
   * столбца или B — обратно на поле, A — предмет.
   */
  private handleInventory(input: Input, slot: number): void {
    const column = slot % INVENTORY_COLUMNS;
    let next = slot;
    if (input.isRepeated(Button.Up)) {
      if (slot - INVENTORY_COLUMNS >= 0) next -= INVENTORY_COLUMNS;
      else {
        // Левый столбец инвентаря — под левой половиной челюсти, правый — под правой.
        this.focus = { kind: 'mouth', slot: PER_JAW + (column === 0 ? 1 : PER_JAW - 2) };
        return;
      }
    }
    if (input.isRepeated(Button.Down) && slot + INVENTORY_COLUMNS < MAX_INVENTORY_SIZE) {
      next += INVENTORY_COLUMNS;
    }
    if (input.isPressed(Button.Left) && column > 0) next -= 1;
    if (input.isPressed(Button.Right)) {
      if (column < INVENTORY_COLUMNS - 1) next += 1;
      else {
        this.focus = { kind: 'board' };
        return;
      }
    }
    if (input.isPressed(Button.B)) {
      this.focus = { kind: 'board' };
      return;
    }
    this.lastSlot = next;
    this.focus = { kind: 'inventory', slot: next };
    if (input.isPressed(Button.A)) this.useSlot(next);
  }

  /**
   * Рот: крестовина ходит по двум челюстям, ↓ из нижней — в инвентарь, → с правого края или B —
   * обратно на поле. В подсказке — свойства зуба под курсором.
   */
  private handleMouth(input: Input, slot: number): void {
    const column = slot % PER_JAW;
    const isUpperJaw = slot < PER_JAW;
    if (input.isPressed(Button.B) || (input.isPressed(Button.Right) && column === PER_JAW - 1)) {
      this.focus = { kind: 'board' };
      return;
    }
    if (input.isRepeated(Button.Down) && !isUpperJaw) {
      this.lastSlot = column < PER_JAW / 2 ? 0 : 1;
      this.focus = { kind: 'inventory', slot: this.lastSlot };
      return;
    }
    let next = slot;
    if (input.isRepeated(Button.Left) && column > 0) next -= 1;
    if (input.isRepeated(Button.Right) && column < PER_JAW - 1) next += 1;
    if (input.isRepeated(Button.Up) && !isUpperJaw) next -= PER_JAW;
    if (input.isRepeated(Button.Down) && isUpperJaw) next += PER_JAW;
    this.focus = { kind: 'mouth', slot: next };
  }

  /** Прицел вихря: ↑/↓ — ряд с врагами, A — смести, B — назад в инвентарь. */
  private handleAimRow(input: Input, slot: number, row: number): void {
    const targets = this.dungeon.rowItemTargets();
    const index = targets.indexOf(row);
    if (input.isRepeated(Button.Up) && index > 0) this.focus = { kind: 'aimRow', slot, row: targets[index - 1]! };
    if (input.isRepeated(Button.Down) && index < targets.length - 1) {
      this.focus = { kind: 'aimRow', slot, row: targets[index + 1]! };
    }
    if (input.isPressed(Button.B)) this.focus = { kind: 'inventory', slot };
    else if (input.isPressed(Button.A)) {
      this.focus = { kind: 'inventory', slot };
      this.actions.applyItem(slot, row);
    }
  }

  /** Прицел стрелы: крестовина — ближайший враг в эту сторону, A — выстрел, B — назад. */
  private handleAimEnemy(input: Input, slot: number, cell: number): void {
    let target = cell;
    for (const [button, dx, dy] of AIM_DIRECTIONS) {
      if (!input.isRepeated(button)) continue;
      target = this.nearestEnemy(target, dx, dy) ?? target;
    }
    this.focus = { kind: 'aimEnemy', slot, cell: target };
    if (input.isPressed(Button.B)) this.focus = { kind: 'inventory', slot };
    else if (input.isPressed(Button.A)) {
      this.focus = { kind: 'inventory', slot };
      this.actions.throwItem(slot, target);
    }
  }

  /**
   * Ближайший враг от клетки `from` в направлении (dx, dy): вперёд по направлению, с меньшим
   * сдвигом вбок. undefined — в ту сторону врагов нет.
   */
  private nearestEnemy(from: number, dx: number, dy: number): number | undefined {
    let best: number | undefined;
    let bestScore = Infinity;
    for (const cell of this.dungeon.enemyCells()) {
      const along = (colOf(cell) - colOf(from)) * dx + (rowOf(cell) - rowOf(from)) * dy;
      if (along <= 0) continue;
      const aside = Math.abs((colOf(cell) - colOf(from)) * dy + (rowOf(cell) - rowOf(from)) * dx);
      const score = along + aside * 2;
      if (score < bestScore) {
        best = cell;
        bestScore = score;
      }
    }
    return best;
  }

  /**
   * A на слоте. Зелье и бомба срабатывают сразу, копьё летит в случайного врага, вихрь и стрела
   * переводят курсор в прицел — на цель ближе всего к выбранному ряду. Бесполезный сейчас
   * предмет не реагирует.
   */
  private useSlot(slot: number): void {
    const { hero } = this.dungeon;
    const item = hero.itemAt(slot);
    if (item === null || slot >= hero.inventorySize || !this.dungeon.canUseItem(item)) return;

    const distance = (row: number) => Math.abs(row - this.selectedRow);
    const aim = getItemAim(item);
    if (aim === 'row') {
      const row = this.dungeon.rowItemTargets().reduce((best, target) => (distance(target) < distance(best) ? target : best));
      this.focus = { kind: 'aimRow', slot, row };
      return;
    }
    if (aim === 'enemy') {
      const cell = this.dungeon
        .enemyCells()
        .reduce((best, target) => (distance(rowOf(target)) < distance(rowOf(best)) ? target : best));
      this.focus = { kind: 'aimEnemy', slot, cell };
      return;
    }

    const target = this.dungeon.pickItemTarget(item);
    if (target === undefined) this.actions.applyItem(slot);
    else this.actions.throwItem(slot, target);
  }
}
