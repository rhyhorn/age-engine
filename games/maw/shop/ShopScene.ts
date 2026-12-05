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
import type { Point } from 'age';
import { drawDottedFrame } from '../ui/frames.ts';
import { HeroCounters } from '../hud/heroCounters.ts';
import { slotCenter } from '../hud/inventoryPanel.ts';
import { ITEMS, type ItemType } from '../items/items.ts';
import { BOARD_WIDTH, BOARD_X } from '../ui/layout.ts';
import { drawLeftSidebar } from '../hud/leftSidebar.ts';
import {
  BACKGROUND,
  CARD_BORDER,
  CARD_FILL,
  GOLD_TEXT,
  NOTE_TEXT,
  PREVIEW_TEXT,
  ROW_CURSOR,
  ROW_CURSOR_SHADOW,
  SHOP_GOLD,
  SIDEBAR_EDGE,
  SLOT_DISABLED,
  TEXT_DIM,
  TEXT_LIGHT,
} from '../palette.ts';
import type { Resources } from '../resources.ts';
import { goToNextRoom } from '../run/rooms.ts';
import type { Run } from '../run/run.ts';
import { SHOP_OFFER_COUNT, Shop, type OfferStatus } from './shop.ts';
import { drawRightSidebar } from '../hud/rightSidebar.ts';

const CARD_WIDTH = 34;
const CARD_HEIGHT = 50;
const CARD_GAP = (BOARD_WIDTH - CARD_WIDTH * SHOP_OFFER_COUNT) / (SHOP_OFFER_COUNT - 1);
const CARD_Y = 44;
/** Карточка под курсором приподнимается. */
const CARD_RAISE = 3;
const ITEM_SIZE = 16;
const PREVIEW_Y = CARD_Y + CARD_HEIGHT + 14;
const PREVIEW_HEIGHT = 58;
const FLIGHT_TICKS = 30;

const CARD: PanelStyle = { borders: [SIDEBAR_EDGE, CARD_BORDER], fill: CARD_FILL };
const CARD_FOCUSED: PanelStyle = { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: CARD_FILL };
/** Купить нельзя: не хватает золота или некуда положить. Фон — как у бесполезного слота. */
const CARD_DISABLED: PanelStyle = { borders: [SIDEBAR_EDGE, CARD_BORDER], fill: SLOT_DISABLED };
const CARD_DISABLED_FOCUSED: PanelStyle = { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: SLOT_DISABLED };

/** Почему предложение нельзя купить — под описанием. */
const STATUS_NOTES: Record<OfferStatus, string | null> = {
  available: null,
  sold: 'SOLD',
  tooExpensive: 'NOT ENOUGH GOLD',
  noRoom: 'INVENTORY IS FULL',
};

type Focus = { readonly kind: 'offer'; readonly index: number } | { readonly kind: 'door' };

/** Купленный предмет летит из карточки в свой слот инвентаря. */
interface Delivery {
  readonly item: ItemType;
  readonly slot: number;
  readonly from: Point;
  readonly progress: Tween;
}

function cardX(index: number): number {
  return BOARD_X + index * (CARD_WIDTH + CARD_GAP);
}

/**
 * Магазин, как в прототипе: ряд из пяти предметов с ценами, под выбранным — что он делает.
 * A покупает: цена уходит из копилки, предмет летит в свободный слот инвентаря. Дверь открыта
 * сразу — уйти можно и без покупок.
 */
export class ShopScene implements Scene {
  private readonly shop: Shop;
  private focus: Focus = { kind: 'offer', index: 0 };
  private deliveries: Delivery[] = [];
  private ticks = 0;
  private readonly counters: HeroCounters;

  constructor(
    private readonly resources: Resources,
    private readonly run: Run,
  ) {
    this.shop = new Shop(run.random);
    this.counters = new HeroCounters(run.hero);
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    this.counters.update();
    for (const delivery of this.deliveries) delivery.progress.update();
    this.deliveries = this.deliveries.filter((delivery) => !delivery.progress.isDone);

    const { focus } = this;
    if (focus.kind === 'offer') {
      if (input.isRepeated(Button.Left) && focus.index > 0) this.focus = { kind: 'offer', index: focus.index - 1 };
      if (input.isRepeated(Button.Right)) {
        this.focus =
          focus.index < SHOP_OFFER_COUNT - 1 ? { kind: 'offer', index: focus.index + 1 } : { kind: 'door' };
      }
      if (input.isPressed(Button.A)) this.buy(focus.index);
      return;
    }

    if (input.isPressed(Button.Left)) this.focus = { kind: 'offer', index: SHOP_OFFER_COUNT - 1 };
    else if (input.isPressed(Button.A) && this.deliveries.length === 0) {
      goToNextRoom(scenes, this.resources, this.run);
    }
  }

  /** Купить: золото уходит со счётчика сразу, предмет появится в слоте, когда долетит. */
  private buy(offer: number): void {
    const { hero } = this.run;
    const goldBefore = hero.gold;
    const slot = this.shop.buy(offer, hero);
    if (slot === undefined) return;
    this.counters.gold.change(hero.gold - goldBefore);
    this.deliveries.push({
      item: this.shop.offers[offer]!,
      slot,
      from: { x: cardX(offer) + CARD_WIDTH / 2, y: CARD_Y + 6 + ITEM_SIZE / 2 },
      progress: new Tween(0, 1, FLIGHT_TICKS, easeInOutQuad),
    });
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    const flying = new Set(this.deliveries.map((delivery) => delivery.slot));
    drawLeftSidebar(
      screen,
      this.run,
      { focusedSlot: null, aimingSlot: null, hiddenSlots: flying, canUse: () => true },
      this.resources,
    );
    drawRightSidebar(
      screen,
      this.run.hero,
      this.counters,
      {
        level: this.run.level,
        moves: 1,
        requiredMoves: 1,
        isOpen: true,
        isSelected: this.focus.kind === 'door',
        openingTicks: 0,
        tick: this.ticks,
      },
      this.resources,
    );

    drawTextCentered(screen, 22, 'SHOP', TEXT_LIGHT);
    for (let index = 0; index < SHOP_OFFER_COUNT; index++) this.drawCard(screen, index);
    if (this.focus.kind === 'offer') this.drawPreview(screen, this.focus.index);
    this.drawDeliveries(screen);
    this.counters.drawFlying(screen, this.resources);
  }

  /** Карточка: предмет и цена. Проданная пуста, недоступная — на тёмно-красном фоне. */
  private drawCard(screen: FrameBuffer, index: number): void {
    const status = this.shop.status(index, this.run.hero);
    const isFocused = this.focus.kind === 'offer' && this.focus.index === index;
    const isDisabled = status === 'tooExpensive' || status === 'noRoom';
    let style = isFocused ? CARD_FOCUSED : CARD;
    if (isDisabled) style = isFocused ? CARD_DISABLED_FOCUSED : CARD_DISABLED;
    const x = cardX(index);
    const y = CARD_Y - (isFocused ? CARD_RAISE : 0);
    drawPanel(screen, x, y, CARD_WIDTH, CARD_HEIGHT, style);

    if (status === 'sold') {
      this.drawCentered(screen, x + CARD_WIDTH / 2, y + 21, 'SOLD', TEXT_DIM);
      return;
    }
    const item = this.shop.offers[index]!;
    screen.drawSprite(this.resources.items[item], x + (CARD_WIDTH - ITEM_SIZE) / 2, y + 6);

    const { coin } = this.resources.icons;
    const price = String(ITEMS[item].price);
    const width = coin.width + 2 + measureText(price).width;
    const priceX = x + Math.floor((CARD_WIDTH - width) / 2);
    screen.drawSprite(coin, priceX, y + 33);
    drawText(screen, priceX + coin.width + 2, y + 32, price, status === 'tooExpensive' ? NOTE_TEXT : GOLD_TEXT);
  }

  /** Описание предмета под курсором — в рамке из золотых точек, ниже — почему его не купить. */
  private drawPreview(screen: FrameBuffer, index: number): void {
    const status = this.shop.status(index, this.run.hero);
    const item = this.shop.offers[index]!;
    drawDottedFrame(screen, BOARD_X, PREVIEW_Y, BOARD_WIDTH, PREVIEW_HEIGHT, SHOP_GOLD);
    const center = BOARD_X + BOARD_WIDTH / 2;
    this.drawCentered(screen, center, PREVIEW_Y + 10, ITEMS[item].name, SHOP_GOLD);
    this.drawCentered(screen, center, PREVIEW_Y + 24, ITEMS[item].description, PREVIEW_TEXT);
    const note = STATUS_NOTES[status];
    if (note !== null) this.drawCentered(screen, center, PREVIEW_Y + 40, note, NOTE_TEXT);
  }

  private drawDeliveries(screen: FrameBuffer): void {
    for (const { item, slot, from, progress } of this.deliveries) {
      const to = slotCenter(slot);
      const x = lerp(from.x, to.x, progress.value);
      const y = lerp(from.y, to.y, progress.value);
      screen.drawSprite(this.resources.items[item], Math.round(x - ITEM_SIZE / 2), Math.round(y - ITEM_SIZE / 2));
    }
  }

  private drawCentered(screen: FrameBuffer, centerX: number, y: number, text: string, color: Color): void {
    drawText(screen, Math.round(centerX - measureText(text).width / 2), y, text, color);
  }
}
