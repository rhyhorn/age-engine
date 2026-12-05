import {
  Button,
  drawText,
  drawTextCentered,
  measureText,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import type { Point } from 'age';
import type { AttackKind } from '../dungeon/enemies.ts';
import { HeroCounters } from '../hud/heroCounters.ts';
import { ALTAR_WIDTH, RIGHT_SIDEBAR_X, SIDEBAR_WIDTH } from '../ui/layout.ts';
import { drawLeftSidebar } from '../hud/leftSidebar.ts';
import { ATTACK_TEXT, BACKGROUND, MAGIC_TEXT, TEXT_DIM, TEXT_LIGHT } from '../palette.ts';
import { type Resources } from '../resources.ts';
import { goToNextRoom } from '../run/rooms.ts';
import type { Run } from '../run/run.ts';
import { drawRightSidebar } from '../hud/rightSidebar.ts';

/** На сколько растёт выбранная атака. */
const UPGRADE_AMOUNT = 1;
/** Сколько трясётся только что открывшаяся дверь. */
const DOOR_OPENING_TICKS = 36;

/** Алтари слева направо: физическая атака, потом магия. */
const OPTIONS: readonly { kind: AttackKind; name: string; color: number }[] = [
  { kind: 'attack', name: 'ATTACK', color: ATTACK_TEXT },
  { kind: 'magic', name: 'MAGIC', color: MAGIC_TEXT },
];

const ALTAR_GAP = 20;
const ROOM_X = SIDEBAR_WIDTH;
const ROOM_WIDTH = RIGHT_SIDEBAR_X - SIDEBAR_WIDTH;
const ALTARS_X = ROOM_X + (ROOM_WIDTH - (ALTAR_WIDTH * 2 + ALTAR_GAP)) / 2;
const ALTAR_Y = 48;
const GIFT_SIZE = 16;
const GIFT_Y = ALTAR_Y + 40;
const TITLE_Y = 22;

function altarX(index: number): number {
  return ALTARS_X + index * (ALTAR_WIDTH + ALTAR_GAP);
}

/** Центр дара на алтаре: отсюда иконка летит к счётчику атаки. */
function giftCenter(index: number): Point {
  return { x: altarX(index) + ALTAR_WIDTH / 2, y: GIFT_Y + GIFT_SIZE / 2 };
}

type Focus = { readonly kind: 'altar'; readonly index: number } | { readonly kind: 'door' };

/**
 * Комната улучшения, как в прототипе: два алтаря — +1 к физической атаке или к магии. Выбрать
 * можно один раз; после выбора открывается дверь (счётчик 0/1), курсор сам переходит на неё.
 */
export class UpgradeScene implements Scene {
  private focus: Focus = { kind: 'altar', index: 0 };
  private chosen: AttackKind | null = null;
  private doorOpeningTicks = 0;
  private ticks = 0;
  private readonly counters: HeroCounters;

  constructor(
    private readonly resources: Resources,
    private readonly run: Run,
  ) {
    this.counters = new HeroCounters(run.hero);
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (this.doorOpeningTicks > 0) this.doorOpeningTicks--;
    this.counters.update();

    const { focus } = this;
    if (focus.kind === 'altar') {
      if (input.isPressed(Button.Left) && focus.index > 0) this.focus = { kind: 'altar', index: focus.index - 1 };
      if (input.isPressed(Button.Right)) {
        if (focus.index < OPTIONS.length - 1) this.focus = { kind: 'altar', index: focus.index + 1 };
        else if (this.chosen !== null) this.focus = { kind: 'door' };
      }
      if (input.isPressed(Button.A)) this.choose(focus.index);
      return;
    }

    if (input.isPressed(Button.Left)) this.focus = { kind: 'altar', index: OPTIONS.length - 1 };
    else if (input.isPressed(Button.A)) goToNextRoom(scenes, this.resources, this.run);
  }

  /** Поднять атаку алтаря и открыть дверь. Считается только первый выбор. */
  private choose(index: number): void {
    if (this.chosen !== null) return;
    const { kind } = OPTIONS[index]!;
    this.run.hero.raiseAttack(kind, UPGRADE_AMOUNT);
    this.counters[kind].launch(giftCenter(index), UPGRADE_AMOUNT);
    this.chosen = kind;
    this.doorOpeningTicks = DOOR_OPENING_TICKS;
    this.focus = { kind: 'door' };
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    drawLeftSidebar(
      screen,
      this.run,
      { focusedSlot: null, aimingSlot: null, hiddenSlots: new Set(), canUse: () => true },
      this.resources,
    );
    const isOpen = this.chosen !== null;
    drawRightSidebar(
      screen,
      this.run.hero,
      this.counters,
      {
        level: this.run.level,
        moves: isOpen ? 1 : 0,
        requiredMoves: 1,
        isOpen,
        isSelected: this.focus.kind === 'door',
        openingTicks: this.doorOpeningTicks,
        tick: this.ticks,
      },
      this.resources,
    );

    drawTextCentered(screen, TITLE_Y, isOpen ? 'THE DOOR IS OPEN' : 'CHOOSE A GIFT', TEXT_LIGHT);
    OPTIONS.forEach((option, index) => this.drawAltar(screen, index, option));
    this.counters.drawFlying(screen, this.resources);
  }

  /**
   * Алтарь светится под курсором, пока выбор не сделан, и навсегда — выбранный. Невыбранный
   * после выбора гаснет: его надписи тускнеют, а дара на нём уже нет.
   */
  private drawAltar(screen: FrameBuffer, index: number, option: (typeof OPTIONS)[number]): void {
    const { altars, gifts } = this.resources;
    const isFocused = this.chosen === null && this.focus.kind === 'altar' && this.focus.index === index;
    const isChosen = this.chosen === option.kind;
    const isPassed = this.chosen !== null && !isChosen;
    const x = altarX(index);
    screen.drawSprite(isFocused || isChosen ? altars[option.kind].lit : altars[option.kind].normal, x, ALTAR_Y);

    // Выбранный дар улетел к счётчику — на алтаре остаётся только надпись.
    if (this.chosen === null) screen.drawSprite(gifts[option.kind], x + (ALTAR_WIDTH - GIFT_SIZE) / 2, GIFT_Y);
    const center = x + ALTAR_WIDTH / 2;
    const amount = `+${UPGRADE_AMOUNT}`;
    drawText(screen, center - Math.floor(measureText(amount).width / 2), GIFT_Y + 26, amount, isPassed ? TEXT_DIM : option.color);
    drawText(screen, center - Math.floor(measureText(option.name).width / 2), GIFT_Y + 40, option.name, isPassed ? TEXT_DIM : TEXT_LIGHT);
  }
}

