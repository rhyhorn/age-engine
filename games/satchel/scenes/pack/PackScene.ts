import {
  blink,
  Button,
  ButtonHold,
  clamp,
  DPAD,
  drawCorners,
  drawText,
  drawTextCentered,
  drawTextRight,
  LINE_HEIGHT,
  measureText,
  slideLeft,
  type Color,
  type CornersStyle,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { pressButton } from '../../audio/pressButton.ts';
import { BAG_COLUMNS, BAG_ROWS, packedCells, shapeOf, turn, type PackedItem, type TurnedItem } from '../../rules/Bag.ts';
import { ITEMS } from '../../entities/items.ts';
import type { Run } from '../../rules/Run.ts';
import type { LootItem } from '../../rules/savedGame.ts';
import { ROW_COUNT } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/symbols.ts';
import {
  BUTTON_OFF_TEXT,
  CABINET,
  COINS,
  COINS_LOSS,
  CURSOR,
  EMPTY_MARK,
  GHOST,
  HINT,
  REEL,
  REEL_BORDER,
  REEL_SLOT,
  SIGN_TEXT_LOCKED,
  TEXT_RARE,
} from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { drawItem, TILE_HEIGHT, TILE_WIDTH } from './itemTiles.ts';
import { markup } from '../../ui/markup.ts';
import { MenuShade } from '../../ui/MenuShade.ts';
import { PauseMenu } from '../../ui/PauseMenu.ts';
import { drawTagBadges } from '../../ui/tagBadge.ts';
import { describeSymbol, type SymbolDescription } from '../../ui/tooltip.ts';
import { newRunScene } from '../sceneFor.ts';
import { MapScene } from '../map/MapScene.ts';

const TITLE_Y = 8;
const BAG_X = 34;
const BAG_Y = 22;
const BAG_WIDTH = BAG_COLUMNS * TILE_WIDTH;
const BAG_HEIGHT = BAG_ROWS * TILE_HEIGHT;
const COUNTS_Y = BAG_Y + BAG_HEIGHT + 4;

const LOOT_X = 196;
const LOOT_COLUMNS = 3;
const LOOT_WIDTH = LOOT_COLUMNS * TILE_WIDTH;
/** Место под предмет в два ряда. Повёрнутый предмет перед тем, как лечь в добычу, разворачивается обратно. */
const SLOT_PITCH = 2 * TILE_HEIGHT;
const VISIBLE_SLOTS = 3;

const INFO_X = BAG_X;
const INFO_Y = 163;
const HINT_Y = 223;
const HOLD_BAR_Y = 236;
const HINT_GAP = 14;
const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 5, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;
const TURN_VOLUME = 0.6;

/** Предмет, который игрок взял и ещё не положил. */
interface Hand {
  item: PackedItem;
  readonly isNew: boolean;
  /** Откуда взят из рюкзака; null — вернётся в добычу. */
  readonly origin: PackedItem | null;
}

/**
 * Укладка рюкзака: слева рюкзак, где столбец — лента барабана, справа добыча. Что не положено в рюкзак, при выходе
 * пропадает. Партия меняется, только когда рука пуста, поэтому сохранять предмет в руке не нужно.
 */
export class PackScene implements Scene {
  private readonly resources: Resources;
  private readonly run: Run;
  private hand: Hand | null = null;
  /** Курсор над добычей, а не над рюкзаком. */
  private isOverLoot: boolean;
  /** Клетка рюкзака под курсором; с предметом в руке — его левый верхний угол. */
  private column = 0;
  private row = 0;
  /** Предмет добычи под курсором и клетка в нём. */
  private slot = 0;
  private slotCell = 0;
  private firstSlot = 0;
  private readonly leaving = new ButtonHold(Button.X);
  private pause: PauseMenu | null = null;
  private readonly shade = new MenuShade();
  private readonly descriptions = new Map<SymbolId, SymbolDescription>();

  constructor(resources: Resources, run: Run) {
    this.resources = resources;
    this.run = run;
    this.isOverLoot = this.loot.length > 0;
  }

  private get loot(): LootItem[] {
    return this.run.loot ?? [];
  }

  update(ctx: SceneContext): void {
    const { input } = ctx;
    if (this.pause) {
      this.pause.update(input);
      return;
    }
    if (input.isPressed(Button.Start)) {
      this.pause = new PauseMenu(this.run, {
        onContinue: () => {
          this.pause = null;
        },
        onNewGame: () => {
          ctx.save.clear();
          ctx.scenes.switchTo(newRunScene(this.resources), slideLeft());
        },
      });
      return;
    }
    for (const { button, dx, dy } of DPAD) {
      if (input.isRepeated(button)) this.move(dx, dy);
    }
    if (this.hand) this.updateHand(ctx, this.hand);
    else this.updateEmptyHand(ctx);
  }

  private updateHand(ctx: SceneContext, hand: Hand): void {
    const { input, audio } = ctx;
    const step = Number(input.isPressed(Button.R)) - Number(input.isPressed(Button.L));
    if (step !== 0) {
      hand.item = turn(hand.item, step === 1 ? 1 : -1);
      this.clampToBag();
      audio.play(this.resources.sounds.reelClick, { volume: TURN_VOLUME });
    }
    if (input.isPressed(Button.B)) {
      this.putBack(hand);
      ctx.save.write(this.run.state);
    } else if (pressButton(ctx, this.resources.sounds)) {
      if (this.isOverLoot) this.putToLoot(hand);
      else this.place();
      if (!this.hand) ctx.save.write(this.run.state);
    }
  }

  private updateEmptyHand(ctx: SceneContext): void {
    const { input, save, audio } = ctx;
    // Пропадать нечему — ждать удержания незачем.
    if (this.leaving.update(input) || (this.loot.length === 0 && input.isPressed(Button.X))) {
      this.run.closeBag();
      save.write(this.run.state);
      ctx.scenes.switchTo(new MapScene(this.resources, this.run), slideLeft());
    } else if (input.isPressed(Button.Y) && this.run.canReroll) {
      this.run.reroll();
      this.slot = 0;
      this.slotCell = 0;
      audio.play(this.resources.sounds.reelStop);
      save.write(this.run.state);
    } else if (this.pointed && pressButton(ctx, this.resources.sounds)) {
      this.take();
    }
  }

  private move(dx: number, dy: number): void {
    if (this.isOverLoot) this.moveOverLoot(dx, dy);
    else this.moveOverBag(dx, dy);
  }

  private moveOverLoot(dx: number, dy: number): void {
    if (this.hand) {
      if (dx < 0) this.isOverLoot = false;
      return;
    }
    const cells = this.pointedLootCells;
    if (dx < 0 && this.slotCell === 0) {
      this.isOverLoot = false;
      this.column = BAG_COLUMNS - 1;
      return;
    }
    this.slotCell = clamp(this.slotCell + dx, 0, Math.max(0, cells.length - 1));
    if (dy !== 0) this.pointAtSlot(this.slot + dy);
  }

  private moveOverBag(dx: number, dy: number): void {
    const { width, height } = this.hand ? shapeOf(this.hand.item) : { width: 1, height: 1 };
    const canGoRight = this.column + dx <= BAG_COLUMNS - width;
    if (!canGoRight && (this.hand || this.loot.length > 0)) {
      this.isOverLoot = true;
      if (!this.hand) this.pointAtSlot(this.firstSlot);
      return;
    }
    this.column = clamp(this.column + dx, 0, BAG_COLUMNS - width);
    this.row = clamp(this.row + dy, 0, BAG_ROWS - height);
  }

  private pointAtSlot(slot: number): void {
    this.slot = clamp(slot, 0, Math.max(0, this.loot.length - 1));
    this.slotCell = 0;
    const lastFirst = Math.max(0, this.loot.length - VISIBLE_SLOTS);
    this.firstSlot = clamp(clamp(this.firstSlot, this.slot - VISIBLE_SLOTS + 1, this.slot), 0, lastFirst);
  }

  /** Повёрнутый предмет не должен вылезать за край рюкзака. */
  private clampToBag(): void {
    if (!this.hand) return;
    const { width, height } = shapeOf(this.hand.item);
    this.column = clamp(this.column, 0, BAG_COLUMNS - width);
    this.row = clamp(this.row, 0, BAG_ROWS - height);
  }

  private get pointedLootCells(): ReturnType<typeof shapeOf>['cells'] {
    const item = this.loot[this.slot];
    return item ? shapeOf(item).cells : [];
  }

  /** Предмет и символ под курсором, пока рука пуста. */
  private get pointed(): { readonly item: TurnedItem; readonly symbol: SymbolId } | null {
    if (this.isOverLoot) {
      const item = this.loot[this.slot];
      return item ? { item, symbol: this.pointedLootCells[this.slotCell]!.symbol } : null;
    }
    const item = this.run.bag.itemAt(this.column, this.row);
    const cell = item && packedCells(item).find(({ x, y }) => x === this.column && y === this.row);
    return item && cell ? { item, symbol: cell.symbol } : null;
  }

  private take(): void {
    if (this.isOverLoot) {
      const [taken] = this.loot.splice(this.slot, 1);
      this.isOverLoot = false;
      this.column = 0;
      this.row = 0;
      this.hold({ item: { id: taken!.id, turns: taken!.turns, x: 0, y: 0 }, isNew: taken!.isNew, origin: null });
      this.pointAtFreePlace();
      return;
    }
    const item = this.run.bag.itemAt(this.column, this.row)!;
    this.run.bag.remove(item);
    this.column = item.x;
    this.row = item.y;
    this.hold({ item, isNew: false, origin: item });
  }

  private hold(hand: Hand): void {
    this.hand = hand;
    this.clampToBag();
  }

  /** Начать с первого места, куда предмет ложится без поворота: до него не придётся вести курсор. */
  private pointAtFreePlace(): void {
    const { item } = this.hand!;
    for (let y = 0; y < BAG_ROWS; y++) {
      for (let x = 0; x < BAG_COLUMNS; x++) {
        if (this.run.bag.blockers({ ...item, x, y })?.length !== 0) continue;
        this.column = x;
        this.row = y;
        return;
      }
    }
  }

  /** Предмет в руке там, куда он ляжет. */
  private get aimed(): PackedItem {
    return { ...this.hand!.item, x: this.column, y: this.row };
  }

  /** Положить предмет в рюкзак; если под ним ровно один другой, тот окажется в руке. */
  private place(): void {
    const item = this.aimed;
    const blockers = this.run.bag.blockers(item);
    if (!blockers || blockers.length > 1) return;
    const [swapped] = blockers;
    if (swapped) this.run.bag.remove(swapped);
    this.run.bag.add(item);
    this.hand = null;
    // Прежнее место вытесненного уже занято, поэтому вернуть его можно только в добычу.
    if (swapped) this.hold({ item: swapped, isNew: false, origin: null });
    else this.pointAtSlot(this.slot);
  }

  private putBack(hand: Hand): void {
    if (!hand.origin) {
      this.putToLoot(hand);
      return;
    }
    this.run.bag.add(hand.origin);
    this.hand = null;
  }

  private putToLoot({ item, isNew }: Hand): void {
    this.loot.push({ id: item.id, turns: 0, isNew });
    this.hand = null;
    this.isOverLoot = true;
    this.pointAtSlot(this.loot.length - 1);
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    if (this.pause) {
      this.shade.draw(screen, this.resources, (image) => this.drawPacking(image, tick));
      this.pause.draw(screen, this.resources, tick);
      return;
    }
    this.shade.clear();
    this.drawPacking(screen, tick);
  }

  private drawPacking(screen: FrameBuffer, tick: number): void {
    screen.clear(CABINET);
    drawText(screen, BAG_X, TITLE_Y, 'SATCHEL', COINS);
    drawText(screen, LOOT_X, TITLE_Y, 'LOOT', COINS);
    this.drawBag(screen);
    this.drawLoot(screen);
    this.drawCursor(screen, tick);
    this.drawInfo(screen);
    this.drawHints(screen);
  }

  private drawBag(screen: FrameBuffer): void {
    screen.strokeRect(BAG_X - 2, BAG_Y - 2, BAG_WIDTH + 4, BAG_HEIGHT + 4, REEL_BORDER);
    // Просвет между столбцами: каждый — отдельный барабан.
    for (let column = 0; column < BAG_COLUMNS; column++) {
      screen.fillRect(BAG_X + column * TILE_WIDTH, BAG_Y, TILE_WIDTH - 1, BAG_HEIGHT, REEL);
      for (let row = 0; row < BAG_ROWS; row++) {
        const x = BAG_X + column * TILE_WIDTH + TILE_WIDTH / 2 - 2;
        screen.fillRect(x, BAG_Y + row * TILE_HEIGHT + Math.floor(TILE_HEIGHT / 2), 3, 1, EMPTY_MARK);
      }
    }
    for (const item of this.run.bag.items) this.drawPacked(screen, item, borderOf(item));
    this.drawColumnCounts(screen);
  }

  private drawPacked(screen: FrameBuffer, item: PackedItem, border: Color): void {
    drawItem(screen, packedCells(item), BAG_X, BAG_Y, this.resources.miniSymbols, border);
  }

  /** Сколько символов на каждой ленте: пока их не больше, чем рядов на поле, выпадают все. */
  private drawColumnCounts(screen: FrameBuffer): void {
    this.run.bag.strips.forEach((strip, column) => {
      const count = strip.filter((cell) => cell !== null).length;
      const x = BAG_X + column * TILE_WIDTH;
      drawTextCentered(screen, COUNTS_Y, String(count), count <= ROW_COUNT ? GHOST : HINT, x, TILE_WIDTH);
    });
  }

  private drawLoot(screen: FrameBuffer): void {
    const isTarget = this.hand !== null && this.isOverLoot;
    screen.strokeRect(LOOT_X - 2, BAG_Y - 2, LOOT_WIDTH + 4, BAG_HEIGHT + 4, isTarget ? CURSOR : REEL_SLOT);
    const { loot } = this;
    if (loot.length === 0 && !isTarget) {
      drawTextCentered(screen, BAG_Y + BAG_HEIGHT / 2 - 4, 'Empty', SIGN_TEXT_LOCKED, LOOT_X, LOOT_WIDTH);
    }
    loot.slice(this.firstSlot, this.firstSlot + VISIBLE_SLOTS).forEach((item, index) => {
      drawItem(screen, shapeOf(item).cells, LOOT_X, BAG_Y + index * SLOT_PITCH, this.resources.miniSymbols, borderOf(item));
    });
    const hidden = loot.length - VISIBLE_SLOTS;
    if (hidden > 0) drawTextCentered(screen, COUNTS_Y, `${this.slot + 1}/${loot.length}`, HINT, LOOT_X, LOOT_WIDTH);
  }

  private drawCursor(screen: FrameBuffer, tick: number): void {
    if (this.hand) {
      this.drawHand(screen, this.hand);
      return;
    }
    const offset = blink(tick, CURSOR_PULSE_TICKS) ? 0 : 1;
    const frame = (x: number, y: number): void =>
      drawCorners(screen, x - offset, y - offset, TILE_WIDTH + offset * 2, TILE_HEIGHT + offset * 2, CURSOR_STYLE);
    if (!this.isOverLoot) {
      frame(BAG_X + this.column * TILE_WIDTH, BAG_Y + this.row * TILE_HEIGHT);
      return;
    }
    const cell = this.pointedLootCells[this.slotCell];
    if (!cell) return;
    frame(LOOT_X + cell.x * TILE_WIDTH, BAG_Y + (this.slot - this.firstSlot) * SLOT_PITCH + cell.y * TILE_HEIGHT);
  }

  /** Предмет в руке: зелёный контур — ляжет, белый — поменяется местами с другим, красный — не ляжет. */
  private drawHand(screen: FrameBuffer, { item }: Hand): void {
    if (this.isOverLoot) {
      const { height, cells } = shapeOf(item);
      const y = BAG_Y + Math.floor((BAG_HEIGHT - height * TILE_HEIGHT) / 2);
      drawItem(screen, cells, LOOT_X, y, this.resources.miniSymbols, CURSOR);
      return;
    }
    const count = this.run.bag.blockers(this.aimed)?.length ?? Infinity;
    this.drawPacked(screen, this.aimed, count === 0 ? GHOST : count === 1 ? CURSOR : COINS_LOSS);
  }

  /** Название предмета и описание символа под курсором. */
  private drawInfo(screen: FrameBuffer): void {
    if (this.hand) {
      const { id } = this.hand.item;
      drawText(screen, INFO_X, INFO_Y, ITEMS[id].name, nameColor(this.hand.item));
      const note = this.isOverLoot ? '{loss:Left here, it will be lost}' : 'Each column is a reel, shuffled each spin';
      drawText(screen, INFO_X, INFO_Y + LINE_HEIGHT + 2, markup(note), HINT);
      return;
    }
    const { pointed } = this;
    if (!pointed) return;
    drawTextRight(screen, LOOT_X + LOOT_WIDTH, INFO_Y, ITEMS[pointed.item.id].name, nameColor(pointed.item));
    const { lines, tags } = this.describe(pointed.symbol);
    lines.forEach((line, index) => drawText(screen, INFO_X, INFO_Y + index * LINE_HEIGHT, line, HINT));
    if (tags.length > 0) drawTagBadges(screen, INFO_X + measureText(lines[0]!).width + 6, INFO_Y - 2, tags);
  }

  private describe(symbol: SymbolId): SymbolDescription {
    let description = this.descriptions.get(symbol);
    if (!description) {
      description = describeSymbol(symbol, this.run.rules);
      this.descriptions.set(symbol, description);
    }
    return description;
  }

  private drawHints(screen: FrameBuffer): void {
    const { hints, shiftIcon } = this.resources;
    const right = LOOT_X + LOOT_WIDTH;
    const { shifts } = this.run;
    drawTextRight(screen, right, TITLE_Y, String(shifts), COINS);
    const iconX = right - measureText(String(shifts)).width - shiftIcon.normal.width - 4;
    screen.drawSprite(shifts > 0 ? shiftIcon.normal : shiftIcon.empty, iconX, TITLE_Y - 3);

    if (this.hand) {
      let x = INFO_X;
      for (const hint of [hints.put, hints.turn, hints.back]) {
        drawText(screen, x, HINT_Y, hint, HINT);
        x += measureText(hint).width + HINT_GAP;
      }
      return;
    }
    drawText(screen, INFO_X, HINT_Y, hints.grab, this.pointed ? HINT : BUTTON_OFF_TEXT);
    const { canReroll } = this.run;
    const reroll = canReroll ? hints.reroll : hints.rerollOff;
    drawText(screen, INFO_X + measureText(hints.grab).width + HINT_GAP, HINT_Y - 1, reroll, canReroll ? HINT : BUTTON_OFF_TEXT);
    const done = this.loot.length > 0 ? hints.holdDone : hints.done;
    drawTextRight(screen, right, HINT_Y, done, HINT);
    if (!this.leaving.isHolding) return;
    const { width } = measureText(done);
    screen.fillRect(right - width, HOLD_BAR_Y, width, 2, REEL_SLOT);
    screen.fillRect(right - width, HOLD_BAR_Y, Math.round(width * this.leaving.progress), 2, GHOST);
  }
}

function borderOf({ id }: TurnedItem): Color {
  return ITEMS[id].rarity === 'rare' ? TEXT_RARE : REEL_BORDER;
}

function nameColor({ id }: TurnedItem): Color {
  return ITEMS[id].rarity === 'rare' ? TEXT_RARE : COINS;
}
