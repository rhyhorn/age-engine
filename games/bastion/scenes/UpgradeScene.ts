import {
  Button, DPAD, SCREEN_WIDTH, blink, clamp, drawCorners, drawPanel, drawText, drawTextCentered, drawTextRight, measureText,
  type Color, type FrameBuffer, type RichText, type Scene, type SceneContext,
} from 'age';
import type { BaseHealth } from '../defense/BaseHealth.ts';
import { drawBaseHealth, drawRepairPreview, drawResourcePanel } from '../defense/hud.ts';
import {
  TEXT, TEXT_DIM, TEXT_WARNING, UPGRADE_AVAILABLE, UPGRADE_FILL, UPGRADE_LOCKED, UPGRADE_OPEN,
} from '../palette.ts';
import type { Resources } from '../resources.ts';
import type { Inventory } from '../underground/Inventory.ts';
import { REPAIR_AMOUNT, REPAIR_COST, buyRepair } from '../upgrades/repair.ts';
import {
  UPGRADE_BONUSES, UPGRADE_COSTS, type UpgradeKind, type UpgradeStatus, type Upgrades,
} from '../upgrades/Upgrades.ts';
import { Backdrop } from './Backdrop.ts';
import { PANEL } from './panel.ts';

const PANEL_WIDTH = 200;
const PANEL_HEIGHT = 204;
const PANEL_X = (SCREEN_WIDTH - PANEL_WIDTH) / 2;
const PANEL_Y = 17;
const PADDING = 12;

interface Row {
  readonly kind: UpgradeKind | 'repair';
  /** Подпись слева от ячеек, в две строки. */
  readonly label: string;
}

const ROWS: readonly Row[] = [
  { kind: 'cannonSpeed', label: 'CANNON\nSPEED' },
  { kind: 'laserDamage', label: 'LASER\nDAMAGE' },
  { kind: 'playerSpeed', label: 'PLAYER\nSPEED' },
  { kind: 'digSpeed', label: 'DIG\nSPEED' },
  { kind: 'repair', label: 'REPAIR\nBASE' },
];
const TITLE_Y = PANEL_Y + 5;
const FIRST_ROW_Y = PANEL_Y + 18;
const ROW_HEIGHT = 34;
const LABEL_X = PANEL_X + PADDING;

const CELL_SIZE = 28;
const CELL_GAP = 20;
const CELLS_X = LABEL_X + 48;
const NOTE_CENTER_Y = PANEL_Y + PANEL_HEIGHT - 10;
const CURSOR_MARGIN = 3;
const PREVIEW_BLINK_TICKS = 16;

const STATUS_COLORS: Record<UpgradeStatus, Color> = {
  open: UPGRADE_OPEN,
  available: UPGRADE_AVAILABLE,
  locked: UPGRADE_LOCKED,
};

/** Экран улучшений поверх остановленной игры `paused`; по закрытии она продолжается. */
export class UpgradeScene implements Scene {
  private readonly paused: Scene;
  private readonly backdrop: Backdrop;
  private readonly upgrades: Upgrades;
  private readonly inventory: Inventory;
  private readonly base: BaseHealth;
  private readonly resources: Resources;
  private row = 0;
  private step = 0;

  constructor(paused: Scene, upgrades: Upgrades, inventory: Inventory, base: BaseHealth, resources: Resources) {
    this.paused = paused;
    this.backdrop = new Backdrop(paused);
    this.upgrades = upgrades;
    this.inventory = inventory;
    this.base = base;
    this.resources = resources;
    if (this.kind !== 'repair') this.step = upgrades.nextStep(this.kind);
  }

  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.L) || input.isPressed(Button.B)) {
      scenes.switchTo(this.paused);
      return;
    }
    for (const { button, dx, dy } of DPAD) {
      if (input.isPressed(button)) this.moveCursor(dx, dy);
    }
    if (input.isPressed(Button.A)) this.buy();
  }

  draw(screen: FrameBuffer, ctx: SceneContext): void {
    this.backdrop.draw(screen, ctx);
    // Золото и прочность здесь меняются и нужны для выбора, поэтому остаются яркими.
    drawResourcePanel(screen, this.resources, this.inventory);
    drawBaseHealth(screen, this.resources.heart, this.base.fraction);
    if (this.kind === 'repair' && blink(ctx.tick, PREVIEW_BLINK_TICKS)) {
      const { fraction } = this.base;
      drawRepairPreview(screen, this.resources.heart, fraction, this.base.fractionAfterRepair(REPAIR_AMOUNT));
    }
    drawPanel(screen, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, PANEL);
    drawText(screen, LABEL_X, TITLE_Y, 'UPGRADES', TEXT);
    // Строка с иконкой выше обычной: поднять её, чтобы буквы были на одной линии с заголовком.
    drawTextRight(screen, PANEL_X + PANEL_WIDTH - PADDING, TITLE_Y - 2, this.resources.hints.back, TEXT_DIM);
    ROWS.forEach((_, row) => this.drawRow(screen, row));
    drawCorners(
      screen,
      cellX(this.step) - CURSOR_MARGIN,
      cellY(this.row) - CURSOR_MARGIN,
      CELL_SIZE + CURSOR_MARGIN * 2,
      CELL_SIZE + CURSOR_MARGIN * 2,
      { color: TEXT, length: 6 },
    );
    // По середине строки: с иконкой кнопки она выше, а буквы не должны прыгать.
    const note = this.selectedNote;
    drawTextCentered(screen, NOTE_CENTER_Y - Math.ceil(measureText(note).height / 2), note, TEXT);
  }

  private get kind(): Row['kind'] {
    return ROWS[this.row]!.kind;
  }

  private buy(): void {
    if (this.kind === 'repair') {
      buyRepair(this.base, this.inventory);
      // На куполе стало меньше трещин.
      this.backdrop.refresh();
      return;
    }
    this.upgrades.buy(this.kind, this.step, this.inventory);
  }

  private moveCursor(dx: number, dy: number): void {
    this.row = clamp(this.row + dy, 0, ROWS.length - 1);
    this.step = clamp(this.step + dx, 0, stepCount(this.kind) - 1);
  }

  /** Что даёт выбранная ячейка, сколько стоит и можно ли её купить. */
  private get selectedNote(): RichText {
    if (this.kind === 'repair') {
      const effect = `+${REPAIR_AMOUNT} HEALTH`;
      if (this.base.isFull) return [{ text: `${effect}  ` }, { text: 'NO DAMAGE', color: TEXT_DIM }];
      return this.offer(effect, REPAIR_COST);
    }

    const effect = `+${UPGRADE_BONUSES[this.kind][this.step]}%`;
    const cost = UPGRADE_COSTS[this.step]!;
    switch (this.upgrades.status(this.kind, this.step)) {
      case 'open':
        return [{ text: `${effect}  ` }, { text: 'UNLOCKED', color: UPGRADE_OPEN }];
      case 'locked':
        return [...this.price(effect, cost), { text: 'BUY PREVIOUS FIRST', color: TEXT_DIM }];
      case 'available':
        return this.offer(effect, cost);
    }
  }

  /** То, что можно купить прямо сейчас, если хватает золота. */
  private offer(effect: string, cost: number): RichText {
    const canAfford = this.inventory.amount('gold') >= cost;
    const action: RichText = canAfford ? this.resources.hints.buy : [{ text: 'NOT ENOUGH GOLD', color: TEXT_WARNING }];
    return [...this.price(effect, cost), ...action];
  }

  private price(effect: string, cost: number): RichText {
    return [{ text: `${effect} ` }, { sprite: this.resources.itemIcons.gold }, { text: `${cost}  ` }];
  }

  private drawRow(screen: FrameBuffer, row: number): void {
    const { kind, label } = ROWS[row]!;
    const labelY = cellY(row) + Math.floor((CELL_SIZE - measureText(label).height) / 2);
    drawText(screen, LABEL_X, labelY, label, TEXT_DIM);
    for (let step = 0; step < stepCount(kind); step++) this.drawCell(screen, kind, step, cellY(row));
  }

  /** Ячейка ступени и линия к ней от предыдущей. */
  private drawCell(screen: FrameBuffer, kind: Row['kind'], step: number, y: number): void {
    const x = cellX(step);
    const status = this.status(kind, step);
    const color = STATUS_COLORS[status];
    if (step > 0) screen.fillRect(x - CELL_GAP, y + CELL_SIZE / 2 - 1, CELL_GAP, 2, color);
    drawPanel(screen, x, y, CELL_SIZE, CELL_SIZE, { borders: [color], fill: UPGRADE_FILL });
    const icon = this.resources.upgradeIcons[kind][status][step]!;
    screen.drawSpriteCentered(icon, x + CELL_SIZE / 2, y + CELL_SIZE / 2);
  }

  /** Ремонт не открывается насовсем: он либо доступен, либо базе нечего чинить. */
  private status(kind: Row['kind'], step: number): UpgradeStatus {
    if (kind === 'repair') return this.base.isFull ? 'locked' : 'available';
    return this.upgrades.status(kind, step);
  }
}

function stepCount(kind: Row['kind']): number {
  return kind === 'repair' ? 1 : UPGRADE_BONUSES[kind].length;
}

function cellX(step: number): number {
  return CELLS_X + step * (CELL_SIZE + CELL_GAP);
}

function cellY(row: number): number {
  return FIRST_ROW_Y + row * ROW_HEIGHT;
}
