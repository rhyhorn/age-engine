import {
  blink,
  Button,
  clamp,
  drawCorners,
  drawPanel,
  drawText,
  drawTextCentered,
  drawTextRight,
  easeInOutQuad,
  Random,
  randomSeed,
  slideLeft,
  Tween,
  type CornersStyle,
  type FrameBuffer,
  type PanelStyle,
  type Scene,
  type SceneContext,
} from 'age';
import { pressButton } from '../../audio/pressButton.ts';
import { REWARD_SHIFTS, Run } from '../../rules/Run.ts';
import type { MapNode, Reward } from '../../rules/RunMap.ts';
import { STAGE_SPINS } from '../../rules/savedGame.ts';
import {
  CABINET,
  COINS,
  COINS_GAIN,
  CURSOR,
  GHOST,
  HINT,
  OUTLINE,
  SIGN,
  SIGN_LOCKED,
  SIGN_TEXT_LOCKED,
  WATER_LIGHT,
} from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { drawMachineButton } from '../../ui/cabinet.ts';
import { InventoryPanel } from '../../ui/InventoryPanel.ts';
import { HEADER_TEXT_Y, HINT_RIGHT, HINT_Y, MENU_HINT_Y } from '../../ui/layout.ts';
import { markup } from '../../ui/markup.ts';
import { MenuShade } from '../../ui/MenuShade.ts';
import { PauseMenu } from '../../ui/PauseMenu.ts';
import { drawResult } from '../../ui/ResultPanel.ts';
import { pointAlong, type Channel, type River } from './River.ts';
import { ShiftCounter } from '../../ui/ShiftCounter.ts';
import { MachineScene } from '../machine/MachineScene.ts';

const SIGN_WIDTH = 25;
const SIGN_HEIGHT = 13;
/** Верх таблички и низ фонаря относительно точки на воде. */
const SIGN_TOP = 9;
const LANTERN_BOTTOM = -5;
const INFO_Y = 186;
const TITLE_X = 42;
/** Середина значка награды — между фонарём и табличкой. */
const REWARD_Y = 2;

const REWARD_TEXT: Readonly<Record<Reward, string>> = {
  remove: ' to {gain:remove a symbol}',
  rare: ' for {gain:a rare symbol}',
  shifts: ` for {gain:+${REWARD_SHIFTS} shifts}`,
};

const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 5, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;

const OPEN: PanelStyle = { borders: [OUTLINE, GHOST], fill: SIGN };
const LOCKED: PanelStyle = { borders: [OUTLINE], fill: SIGN_LOCKED };
const FINAL: PanelStyle = { borders: [OUTLINE, COINS_GAIN], fill: SIGN_LOCKED };

const SAIL_TICKS = 80;
const STROKE_TICKS = 7;
const BOB_TICKS = 40;
/** Лодка рисуется чуть выше точки на воде, чтобы днищем стоять посреди русла. */
const BOAT_LIFT = 10;
/** Дорожка из точек по рукаву: каждая третья точка русла, бегут вперёд. */
const TRAIL_STEP = 3;
const TRAIL_TICKS = 8;

/** Карта партии — река мёртвых: игрок выбирает рукав, и Харон везёт его к точке следующего ряда. */
export class MapScene implements Scene {
  private readonly resources: Resources;
  private readonly run: Run;
  private readonly choices: number[];
  private readonly river: River;
  private readonly shiftCounter: ShiftCounter;
  private selected = 0;
  /** Путь лодки к выбранной точке; null — стоит на месте. */
  private sailing: Tween | null = null;
  private inventory: InventoryPanel | null = null;
  private pause: PauseMenu | null = null;
  private readonly shade = new MenuShade();

  constructor(resources: Resources, run: Run) {
    this.resources = resources;
    this.run = run;
    const row = run.map[run.path.length] ?? [];
    this.choices = run.choices.sort((a, b) => row[a]!.lane - row[b]!.lane);
    this.river = resources.river.store.of(run.map);
    this.shiftCounter = new ShiftCounter(resources.shiftIcon, run.shifts);
  }

  /** Новая партия: прежнее сохранение уже стёрто или его не было. */
  static newRun(resources: Resources): MapScene {
    return new MapScene(resources, new Run(new Random(randomSeed()), null));
  }

  update(ctx: SceneContext): void {
    const { input, scenes, save } = ctx;
    if (this.sailing) {
      this.sailing.update();
      if (this.sailing.isDone) scenes.switchTo(new MachineScene(this.resources, this.run), slideLeft());
      return;
    }
    if (this.pause) {
      this.pause.update(input);
      return;
    }
    if (this.inventory) {
      if (input.isPressed(Button.B) || input.isPressed(Button.X)) this.inventory = null;
      else this.inventory.update(input);
      return;
    }
    if (input.isPressed(Button.X)) {
      this.inventory = new InventoryPanel(this.run);
      return;
    }
    if (input.isPressed(Button.Start)) {
      this.pause = new PauseMenu(this.run, {
        onContinue: () => {
          this.pause = null;
        },
        onNewGame: () => this.startNewRun(ctx),
      });
      return;
    }
    if (this.run.isWon) {
      if (pressButton(ctx, this.resources.sounds)) this.startNewRun(ctx);
      return;
    }
    const step = Number(input.isRepeated(Button.Down)) - Number(input.isRepeated(Button.Up));
    this.selected = clamp(this.selected + step, 0, this.choices.length - 1);
    if (pressButton(ctx, this.resources.sounds)) {
      this.run.enter(this.choices[this.selected]!);
      save.write(this.run.state);
      this.sailing = new Tween(0, 1, SAIL_TICKS, easeInOutQuad);
    }
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    const menu = this.pause ?? this.inventory;
    if (menu) {
      this.shade.draw(screen, this.resources, (image) => this.drawMap(image, tick));
      menu.draw(screen, this.resources, tick);
      return;
    }
    this.shade.clear();
    this.drawMap(screen, tick);
    if (this.run.isWon) {
      drawResult(screen, { title: 'YOU WIN', note: `All ${this.run.map.length} stops cleared` });
      return;
    }
    const { target, reward } = this.selectedNode;
    const goal = `Need {coins:${target} coins} in {spins:${STAGE_SPINS} spins}`;
    drawTextCentered(screen, INFO_Y, markup(reward ? goal + REWARD_TEXT[reward] : goal), HINT);
  }

  /** Карта без меню и без строки о выбранной точке. */
  private drawMap(screen: FrameBuffer, tick: number): void {
    const { hints, buttonLabels } = this.resources;
    screen.clear(CABINET);
    // После победы карта не нужна: итог закрывает её почти целиком, а торчащие края путают.
    if (!this.run.isWon) {
      this.river.draw(screen, tick);
      this.river.drawMist(screen, this.resources.river.mist, tick);
      this.drawTrails(screen, tick);
      this.drawStops(screen);
      if (!this.sailing) this.drawCursor(screen, tick);
      this.drawBoat(screen, tick);
    }

    const isCovered = this.inventory !== null || this.pause !== null;
    drawText(screen, TITLE_X, HEADER_TEXT_Y, `STOP ${Math.min(this.run.path.length + 1, this.run.map.length)}/${this.run.map.length}`, HINT);
    if (!isCovered) {
      drawTextRight(screen, HINT_RIGHT, HINT_Y, hints.openInventory, HINT);
      drawTextRight(screen, HINT_RIGHT, MENU_HINT_Y, hints.menu, HINT);
    }
    this.shiftCounter.draw(screen);
    const isReady = !isCovered && !this.sailing;
    const enter = isReady ? buttonLabels.enter : buttonLabels.enterOff;
    drawMachineButton(screen, this.run.isWon ? buttonLabels.newGame : enter, isReady);
  }

  private get selectedNode(): MapNode {
    return this.run.map[this.run.path.length]![this.choices[this.selected]!]!;
  }

  private startNewRun({ save, scenes }: SceneContext): void {
    save.clear();
    scenes.switchTo(MapScene.newRun(this.resources), slideLeft());
  }

  /** Рукава, куда можно плыть: по выбранному бегут яркие точки, в остальных — тусклые и стоят. */
  private drawTrails(screen: FrameBuffer, tick: number): void {
    if (this.sailing) return;
    this.choices.forEach((index, choice) => {
      const isSelected = choice === this.selected;
      const first = isSelected ? Math.floor(tick / TRAIL_TICKS) % TRAIL_STEP : 0;
      this.route(index).forEach(({ x, y }, step) => {
        if (step % TRAIL_STEP !== first) return;
        const size = isSelected ? 3 : 2;
        screen.fillRect(x - 1, y - 1, size, size, isSelected ? GHOST : WATER_LIGHT);
      });
    });
  }

  private drawStops(screen: FrameBuffer): void {
    const { map, path } = this.run;
    const { gate, lantern: lanterns } = this.resources.river;
    map.forEach((row, rowIndex) => {
      // Ряды позади лодки пройдены: таблички там больше не нужны.
      if (rowIndex < path.length) return;
      row.forEach((node, index) => {
        const isOpen = rowIndex === path.length && this.choices.includes(index);
        const isFinal = rowIndex === map.length - 1;
        const { x, y } = this.river.stop(rowIndex, index);
        const mark = isFinal ? gate : isOpen ? lanterns.lit : lanterns.unlit;
        const bottom = y + (isFinal ? SIGN_TOP : LANTERN_BOTTOM);
        screen.drawSprite(mark, x - mark.width / 2, bottom - mark.height);
        if (node.reward) screen.drawSpriteCentered(this.resources.rewardIcons[node.reward], x, y + REWARD_Y);
        const left = x - Math.floor(SIGN_WIDTH / 2);
        drawPanel(screen, left, y + SIGN_TOP, SIGN_WIDTH, SIGN_HEIGHT, isOpen ? OPEN : isFinal ? FINAL : LOCKED);
        const color = isOpen ? COINS : SIGN_TEXT_LOCKED;
        drawTextCentered(screen, y + SIGN_TOP + 3, String(node.target), color, left, SIGN_WIDTH);
      });
    });
  }

  private drawBoat(screen: FrameBuffer, tick: number): void {
    const { boat } = this.resources.river;
    const { x, y } = this.sailing
      ? pointAlong(this.route(this.choices[this.selected]!), this.sailing.value)
      : this.river.mooring(this.run.path);
    const frame = this.sailing ? boat[Math.floor(tick / STROKE_TICKS) % boat.length]! : boat[0]!;
    const bob = blink(tick, BOB_TICKS) ? 0 : 1;
    screen.drawSpriteCentered(frame, x, y - BOAT_LIFT + bob);
  }

  private drawCursor(screen: FrameBuffer, tick: number): void {
    const offset = blink(tick, CURSOR_PULSE_TICKS) ? 1 : 2;
    const { x, y } = this.river.stop(this.run.path.length, this.choices[this.selected]!);
    const left = x - Math.floor(SIGN_WIDTH / 2) - offset;
    drawCorners(screen, left, y + SIGN_TOP - offset, SIGN_WIDTH + offset * 2, SIGN_HEIGHT + offset * 2, CURSOR_STYLE);
  }

  private route(index: number): Channel {
    return this.river.route(this.run.path, index);
  }
}
