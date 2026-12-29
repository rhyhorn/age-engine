import {
  drawPanel, drawText, drawTextCentered, type CounterEffect, type FrameBuffer, type Point, type Rect, type Sprite,
} from 'age';
import type { DiceSlots } from '../../rules/DiceSlots.ts';
import type { Enemy } from '../../rules/Enemy.ts';
import type { AllyCard, Card, CardSlot } from '../../entities/card.ts';
import {
  ABILITY_READY, BADGE, DAMAGE, DAMAGE_LABEL, GAIN, GAIN_LABEL, INK, SLOT, SLOT_NUMBER, STUB,
} from '../../palette.ts';
import { dieSprite, type Resources } from '../../resources.ts';
import { badgeRect, cardSlotRect, center } from './layout.ts';
import { drawSlot } from './slot.ts';

const NAME_Y = 4;
const PORTRAIT: Point = { x: 3, y: 13 };
/** «+N» всплывает над картой, а не сразу над плашкой здоровья: там имя. «-N» опускается из-под плашки. */
const DELTA_Y = { gain: -7, loss: 27 };
const DELTA_COLORS = { gain: GAIN_LABEL, loss: DAMAGE_LABEL };

/** Размах дрожания карты при ударе, пикселей. */
const HIT_SHAKE = 2;

const CHANGE_COLORS = { gain: GAIN, loss: DAMAGE };

const DECK_LAYERS = 3;
const DECK_LAYER_OFFSET = 2;

/** Куда на карте подходит выбранный кубик. */
export interface CardMatch {
  /** Слоты под портретом. */
  readonly slots: readonly number[];
  /** Плашка: здоровье героя и помощника, атака врага. */
  readonly badge: boolean;
  /** Подсветка этих мест, см. `drawSlot`. */
  readonly cornersAt: number;
}

/** Способность на карте: её слоты и заряжена ли она. */
export interface AbilityView {
  readonly slots: DiceSlots;
  readonly extraDice: number;
  readonly isReady: boolean;
}

/**
 * Карта героя или помощника: плашки здоровья и способности под именем, слоты способности под портретом. При ударе карта дрожит и вниз
 * уплывает «-N», при лечении вверх — «+N».
 */
export function drawAllyCard(
  screen: FrameBuffer, place: Point, card: AllyCard, health: CounterEffect, ability: AbilityView | null,
  match: CardMatch, resources: Resources,
): void {
  const at = { x: place.x + health.shakeX * HIT_SHAKE, y: place.y };
  drawCardBase(screen, at, card, resources);
  const color = health.flash ? CHANGE_COLORS[health.flash] : INK;
  const badge = badgeRect(at, 'left');
  drawBadge(screen, badge, health.shown, color, resources.healthIcon, match.badge ? match.cornersAt : null);
  const abilityBadge = badgeRect(at, 'right');
  if (ability) {
    drawAbilityBadge(screen, abilityBadge, ability, resources);
    drawCardSlots(screen, at, ability.slots, match, resources);
  } else {
    drawAbilityStub(screen, abilityBadge);
  }
  const delta = health.deltaLabel;
  if (!delta) return;
  const y = at.y + DELTA_Y[delta.kind] + delta.offsetY;
  drawTextCentered(screen, y, delta.text, DELTA_COLORS[delta.kind], badge.x, badge.width);
}

/** Способность «ещё кубики»: тусклая, пока не заряжена. */
function drawAbilityBadge(
  screen: FrameBuffer, { x, y, width, height }: Rect, { extraDice, isReady }: AbilityView, { diceIcon }: Resources,
): void {
  drawPanel(screen, x, y, width, height, isReady ? ABILITY_READY : BADGE);
  drawTextCentered(screen, y + 2, `+${extraDice}`, isReady ? INK : STUB, x, width);
  screen.drawSprite(diceIcon, x + Math.floor((width - diceIcon.width) / 2), y + 10);
}

/** Место под значок способности, которой у карты пока нет. */
function drawAbilityStub(screen: FrameBuffer, { x, y, width, height }: Rect): void {
  drawPanel(screen, x, y, width, height, BADGE);
  drawTextCentered(screen, y + 5, '?', STUB, x, width);
}

/** Погибший помощник: карта перевёрнута рубашкой вверх. */
export function drawFallenAlly(screen: FrameBuffer, at: Point, { cardBack }: Resources): void {
  screen.drawSprite(cardBack, at.x, at.y);
}

/** Карта врага: атака в углу сверху (ослабленная — зелёная), слоты здоровья снизу. */
export function drawEnemyCard(
  screen: FrameBuffer, at: Point, enemy: Enemy, match: CardMatch | null, resources: Resources,
): void {
  const { card } = enemy;
  const badge = badgeRect(at, 'right');
  drawCardBase(screen, at, card, resources);
  const color = enemy.attack < card.attack ? GAIN : INK;
  drawBadge(screen, badge, enemy.attack, color, resources.attackIcon, match?.badge ? match.cornersAt : null);
  drawCardSlots(screen, at, enemy.health, match, resources);
}

/** Ряд слотов под портретом: в закрытом — кубик, в свободном — условие. */
function drawCardSlots(
  screen: FrameBuffer, card: Point, slots: DiceSlots, match: CardMatch | null, resources: Resources,
): void {
  for (let index = 0; index < slots.count; index++) {
    const slot = cardSlotRect(card, index, slots.count);
    drawSlot(screen, slot, SLOT, match?.slots.includes(index) ? match.cornersAt : null);
    const die = slots.dieAt(index);
    if (die) {
      const { x, y } = center(slot);
      screen.drawSpriteCentered(dieSprite(resources.smallDice, die), x, y);
    } else {
      drawSlotCondition(screen, slot, slots.kindAt(index), slots.remainingAt(index), resources);
    }
  }
}

/** Что нужно слоту: точная грань точками, остаток числом или число со стрелкой — «не меньше» и «не больше». */
function drawSlotCondition(
  screen: FrameBuffer, slot: Rect, kind: CardSlot['kind'], value: number, { smallDice, slotArrows }: Resources,
): void {
  const textY = slot.y + 3;
  switch (kind) {
    case 'exact': {
      const { x, y } = center(slot);
      screen.drawSpriteCentered(smallDice.ghosts[value - 1]!, x, y);
      break;
    }
    case 'sum':
      drawTextCentered(screen, textY, String(value), SLOT_NUMBER, slot.x, slot.width);
      break;
    case 'atLeast':
    case 'atMost':
      drawText(screen, slot.x + 2, textY, String(value), SLOT_NUMBER);
      screen.drawSprite(slotArrows[kind], slot.x + 8, textY);
      break;
  }
}

/** Плашка размером со слот: число и значок под ним. На неё тоже кладут кубики. */
function drawBadge(
  screen: FrameBuffer, badge: Rect, value: number, color: number, icon: Sprite, cornersAt: number | null,
): void {
  const { x, y, width } = badge;
  drawSlot(screen, badge, BADGE, cornersAt);
  drawTextCentered(screen, y + 2, String(value), color, x, width);
  screen.drawSprite(icon, x + Math.floor((width - icon.width) / 2), y + 10);
}

/** Стопка врагов рубашкой вверх. */
export function drawDeck(screen: FrameBuffer, at: Point, { cardBack }: Resources): void {
  for (let layer = DECK_LAYERS - 1; layer >= 0; layer--) {
    const offset = layer * DECK_LAYER_OFFSET;
    screen.drawSprite(cardBack, at.x + offset, at.y + offset);
  }
}

function drawCardBase(screen: FrameBuffer, at: Point, card: Card, resources: Resources): void {
  const { cardFace, portraits, smallFont } = resources;
  screen.drawSprite(cardFace, at.x, at.y);
  const nameX = at.x + Math.floor((cardFace.width - smallFont.measure(card.name)) / 2);
  smallFont.draw(screen, nameX, at.y + NAME_Y, card.name, 'ink');
  screen.drawSprite(portraits[card.portrait], at.x + PORTRAIT.x, at.y + PORTRAIT.y);
}
