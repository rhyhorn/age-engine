import {
  Button,
  drawPanel,
  drawText,
  drawTextCentered,
  easeInOutQuad,
  lerp,
  measureText,
  Tween,
  type Color,
  type FrameBuffer,
  type PanelStyle,
  type Scene,
  type SceneContext,
} from 'age';
import { MODIFIER_ICONS } from '../hud/book.ts';
import type { Point } from 'age';
import { drawDottedFrame } from '../ui/frames.ts';
import { HeroCounters } from '../hud/heroCounters.ts';
import { BOARD_WIDTH, BOARD_X } from '../ui/layout.ts';
import { drawLeftSidebar } from '../hud/leftSidebar.ts';
import type { Modifier } from './modifiers.ts';
import { mouthSlotCenter } from '../hud/mouthPanel.ts';
import {
  BACKGROUND,
  CARD_BORDER,
  CARD_FILL,
  DEBUFF_RED,
  PREVIEW_TEXT,
  ROW_CURSOR,
  ROW_CURSOR_SHADOW,
  SHOP_GOLD,
  SIDEBAR_EDGE,
  TEXT_DIM,
  TEXT_LIGHT,
} from '../palette.ts';
import type { Resources } from '../resources.ts';
import { goToNextRoom } from '../run/rooms.ts';
import type { Run } from '../run/run.ts';
import { drawRightSidebar } from '../hud/rightSidebar.ts';
import {
  addTooth,
  createToothOffers,
  isHelpful,
  isModifierProperty,
  TOOTH_OFFER_COUNT,
  type Tooth,
  type ToothProperty,
  type ToothSlot,
} from './teeth.ts';

const CARD_WIDTH = 40;
const CARD_HEIGHT = 44;
const CARD_GAP = (BOARD_WIDTH - CARD_WIDTH * TOOTH_OFFER_COUNT) / (TOOTH_OFFER_COUNT - 1);
const CARD_Y = 40;
/** Карточка под курсором приподнимается. */
const CARD_RAISE = 3;
const NAME_Y = CARD_Y + CARD_HEIGHT + 4;
const PREVIEW_Y = NAME_Y + 14;
const LINE_HEIGHT = 12;
const FRAME_PADDING = 5;
const FRAME_GAP = 4;
const FLIGHT_TICKS = 36;
const GLOW_TICKS = 30;

const CARD: PanelStyle = { borders: [SIDEBAR_EDGE, CARD_BORDER], fill: CARD_FILL };
const CARD_FOCUSED: PanelStyle = { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: CARD_FILL };

/** Как свойство называется в описании зуба. */
const MODIFIER_LABELS: Record<Modifier, string> = {
  attackChance: 'PHYSICAL FOES',
  magicChance: 'MAGIC FOES',
  appleChance: 'APPLES',
  chestChance: 'CHESTS',
  spikesChance: 'SPIKES',
};

/** Рамки описания: золотая — усиления, красная — ослабления, как в прототипе. */
const PREVIEW_FRAMES = [
  { helpful: true, color: SHOP_GOLD },
  { helpful: false, color: DEBUFF_RED },
] as const;

type Focus = { readonly kind: 'offer'; readonly index: number } | { readonly kind: 'door' };

/** Взятый зуб летит из карточки в свой слот рта; там пока видно, что было раньше. */
interface Flight {
  readonly slot: number;
  readonly previous: ToothSlot;
  readonly from: Point;
  readonly progress: Tween;
}

function cardX(index: number): number {
  return BOARD_X + index * (CARD_WIDTH + CARD_GAP);
}

/**
 * Комната зубов, как в прототипе: четыре разных зуба из пула. Под выбранным — усиления в золотой
 * рамке и ослабления в красной. A берёт зуб: он летит в случайный пустой слот рта (если рот полон —
 * на место случайного зуба), книга модификаторов меняется, когда он сядет. Взять можно один зуб,
 * после этого открывается дверь и курсор переходит на неё.
 */
export class ToothScene implements Scene {
  private readonly offers: readonly Tooth[];
  private focus: Focus = { kind: 'offer', index: 0 };
  private chosen: number | null = null;
  private flight: Flight | null = null;
  private glow: { slot: number; ticks: number } | null = null;
  private doorOpeningTicks = 0;
  private ticks = 0;
  private readonly counters: HeroCounters;

  constructor(
    private readonly resources: Resources,
    private readonly run: Run,
  ) {
    this.offers = createToothOffers(run.random);
    this.counters = new HeroCounters(run.hero);
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (this.doorOpeningTicks > 0) this.doorOpeningTicks--;
    if (this.glow && this.glow.ticks > 0) this.glow.ticks--;
    this.counters.update();
    if (this.flight) {
      this.flight.progress.update();
      if (this.flight.progress.isDone) {
        this.glow = { slot: this.flight.slot, ticks: GLOW_TICKS };
        this.flight = null;
      }
    }

    const { focus } = this;
    if (focus.kind === 'offer') {
      if (input.isRepeated(Button.Left) && focus.index > 0) this.focus = { kind: 'offer', index: focus.index - 1 };
      if (input.isRepeated(Button.Right)) {
        if (focus.index < TOOTH_OFFER_COUNT - 1) this.focus = { kind: 'offer', index: focus.index + 1 };
        else if (this.chosen !== null) this.focus = { kind: 'door' };
      }
      if (input.isPressed(Button.A)) this.choose(focus.index);
      return;
    }

    if (input.isPressed(Button.Left)) this.focus = { kind: 'offer', index: TOOTH_OFFER_COUNT - 1 };
    else if (input.isPressed(Button.A) && this.flight === null) goToNextRoom(scenes, this.resources, this.run);
  }

  private choose(index: number): void {
    if (this.chosen !== null) return;
    const { slot, previous } = addTooth(this.run.mouth, this.offers[index]!, this.run.random);
    this.chosen = index;
    this.flight = {
      slot,
      previous,
      from: { x: cardX(index) + CARD_WIDTH / 2, y: CARD_Y + CARD_HEIGHT / 2 },
      progress: new Tween(0, 1, FLIGHT_TICKS, easeInOutQuad),
    };
    this.doorOpeningTicks = 36;
    this.focus = { kind: 'door' };
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    const { flight } = this;
    const slots = flight
      ? this.run.mouth.map((tooth, slot) => (slot === flight.slot ? flight.previous : tooth))
      : this.run.mouth;
    drawLeftSidebar(
      screen,
      this.run,
      { focusedSlot: null, aimingSlot: null, hiddenSlots: new Set(), canUse: () => true },
      this.resources,
      { slots, glow: this.glow },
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

    drawTextCentered(screen, 22, isOpen ? 'THE DOOR IS OPEN' : 'CHOOSE A TOOTH', TEXT_LIGHT);
    for (let index = 0; index < TOOTH_OFFER_COUNT; index++) this.drawCard(screen, index);
    const previewed = this.focus.kind === 'offer' ? this.focus.index : this.chosen;
    if (previewed !== null) this.drawPreview(screen, this.offers[previewed]!);
    this.drawFlight(screen);
  }

  /** Карточка с зубом. Взятый зуб улетел — от карточки остаётся пунктирный контур. */
  private drawCard(screen: FrameBuffer, index: number): void {
    const isFocused = this.focus.kind === 'offer' && this.focus.index === index;
    const isChosen = this.chosen === index;
    const x = cardX(index);
    const y = CARD_Y - (isFocused && !isChosen ? CARD_RAISE : 0);
    if (isChosen) {
      drawDottedFrame(screen, x, y, CARD_WIDTH, CARD_HEIGHT, SHOP_GOLD);
    } else {
      drawPanel(screen, x, y, CARD_WIDTH, CARD_HEIGHT, isFocused ? CARD_FOCUSED : CARD);
      const { bigTooth } = this.resources;
      screen.drawSprite(bigTooth, x + (CARD_WIDTH - bigTooth.width) / 2, y + (CARD_HEIGHT - bigTooth.height) / 2);
    }
    const { name } = this.offers[index]!;
    const isPassed = this.chosen !== null && !isChosen;
    this.drawCentered(screen, x + CARD_WIDTH / 2, NAME_Y, name, isPassed ? TEXT_DIM : TEXT_LIGHT);
  }

  /** Свойства зуба: усиления в золотой пунктирной рамке, ослабления — в красной. */
  private drawPreview(screen: FrameBuffer, tooth: Tooth): void {
    let y = PREVIEW_Y;
    for (const { helpful, color } of PREVIEW_FRAMES) {
      const properties = tooth.properties.filter((property) => isHelpful(property) === helpful);
      if (properties.length === 0) continue;
      const height = FRAME_PADDING * 2 + properties.length * LINE_HEIGHT - 3;
      drawDottedFrame(screen, BOARD_X, y, BOARD_WIDTH, height, color);
      properties.forEach((property, line) => this.drawProperty(screen, y + FRAME_PADDING + line * LINE_HEIGHT, property));
      y += height + FRAME_GAP;
    }
  }

  private drawProperty(screen: FrameBuffer, y: number, property: ToothProperty): void {
    const { icons } = this.resources;
    const [icon, label, value] = isModifierProperty(property)
      ? [icons[MODIFIER_ICONS[property.modifier]], MODIFIER_LABELS[property.modifier], formatPercent(property.value)]
      : [icons.coin, 'GOLD', `x${formatSigned(property.goldMultiplier)}`];
    const left = BOARD_X + 8;
    screen.drawSprite(icon, left, y + 1);
    drawText(screen, left + icon.width + 4, y, label, PREVIEW_TEXT);
    drawText(screen, BOARD_X + BOARD_WIDTH - 8 - measureText(value).width, y, value, TEXT_LIGHT);
  }

  /** Летящий зуб — маленький, как во рту; в нижнюю челюсть он прилетает перевёрнутым. */
  private drawFlight(screen: FrameBuffer): void {
    if (!this.flight) return;
    const { slot, from, progress } = this.flight;
    const to = mouthSlotCenter(slot);
    const { tooth } = this.resources;
    const x = Math.round(lerp(from.x, to.x, progress.value));
    const y = Math.round(lerp(from.y, to.y, progress.value));
    const angle = slot < this.run.mouth.length / 2 ? 0 : Math.round(180 * progress.value);
    screen.drawSpriteTransformed(tooth, x, y, { angle, pivotX: tooth.width / 2, pivotY: tooth.height / 2 });
  }

  private drawCentered(screen: FrameBuffer, centerX: number, y: number, text: string, color: Color): void {
    drawText(screen, Math.round(centerX - measureText(text).width / 2), y, text, color);
  }
}

function formatSigned(value: number): string {
  return `${value < 0 ? '' : '+'}${value}`;
}

/** Здесь место есть, поэтому со знаком процента — в отличие от книги. */
function formatPercent(value: number): string {
  return `${formatSigned(value)}%`;
}
