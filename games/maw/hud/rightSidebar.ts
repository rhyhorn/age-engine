import { blink, drawPanel, drawText, measureText, SCREEN_HEIGHT, type Color, type FrameBuffer, type PanelStyle, type Sprite } from 'age';
import type { CounterChange, CounterEffect } from 'age';
import type { HeroCounters } from './heroCounters.ts';
import type { Hero } from '../hero/hero.ts';
import { DOOR_HEIGHT, DOOR_WIDTH, RIGHT_SIDEBAR_X, SIDEBAR_WIDTH } from '../ui/layout.ts';
import {
  ATTACK_GAIN,
  ATTACK_TEXT,
  GOLD_FLASH,
  GOLD_TEXT,
  HEALTH_GAIN,
  HEALTH_LOSS,
  HEALTH_TEXT,
  MAGIC_GAIN,
  MAGIC_TEXT,
  PORTRAIT_FILL,
  ROW_CURSOR,
  ROW_CURSOR_SHADOW,
  TEXT_DIM,
  TEXT_LIGHT,
  SIDEBAR_EDGE,
  SIDEBAR_FILL,
  SIDEBAR_HIGHLIGHT,
  SIDEBAR_TRIM,
} from '../palette.ts';
import { type Resources } from '../resources.ts';
import { FINAL_LEVEL } from '../run/run.ts';

export const SIDEBAR: PanelStyle = {
  borders: [SIDEBAR_EDGE, SIDEBAR_TRIM, SIDEBAR_EDGE],
  fill: SIDEBAR_FILL,
  highlight: SIDEBAR_HIGHLIGHT,
};

const PORTRAIT: PanelStyle = { borders: [SIDEBAR_EDGE, SIDEBAR_TRIM], fill: PORTRAIT_FILL };
/** Рамка портрета вспыхивает вместе со счётчиком здоровья. */
const PORTRAIT_FLASH: Record<CounterChange, PanelStyle> = {
  gain: { borders: [SIDEBAR_EDGE, HEALTH_GAIN], fill: PORTRAIT_FILL },
  loss: { borders: [SIDEBAR_EDGE, HEALTH_LOSS], fill: PORTRAIT_FILL },
};
const PORTRAIT_SIZE = 36;
const PORTRAIT_X = RIGHT_SIDEBAR_X + (SIDEBAR_WIDTH - PORTRAIT_SIZE) / 2;
const PORTRAIT_Y = 8;
const STATS_X = RIGHT_SIDEBAR_X + 12;
const HEALTH_Y = 52;
const ATTACK_Y = 66;
const MAGIC_Y = 80;
const GOLD_Y = SCREEN_HEIGHT - 20;
const STAT_ICON_SIZE = 7;

/** Центр иконки счётчика в строке `y`: сюда прилетают иконки. */
function iconCenter(y: number) {
  return { x: STATS_X + STAT_ICON_SIZE / 2, y: y + 1 + STAT_ICON_SIZE / 2 };
}

const DOOR_BOX_X = RIGHT_SIDEBAR_X + 10;
const DOOR_BOX_Y = 112;
const DOOR_BOX_WIDTH = SIDEBAR_WIDTH - 20;
const DOOR_BOX_HEIGHT = 62;
const DOOR_X = DOOR_BOX_X + (DOOR_BOX_WIDTH - DOOR_WIDTH) / 2;
const DOOR_Y = DOOR_BOX_Y + 6;
const DOOR_BOX: PanelStyle = { borders: [SIDEBAR_EDGE, SIDEBAR_TRIM], fill: PORTRAIT_FILL };
/** Открытая дверь ждёт игрока: рамка золотистая. */
const DOOR_BOX_OPEN: PanelStyle = { borders: [SIDEBAR_EDGE, ROW_CURSOR_SHADOW], fill: PORTRAIT_FILL };
/** Дверь под курсором: рамка как у выбранного ряда. */
const DOOR_BOX_SELECTED: PanelStyle = { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: PORTRAIT_FILL };

/** Куда встаёт центр героя, уходя с уровня: ногами чуть выше порога. */
export const DOOR_CENTER = { x: DOOR_X + DOOR_WIDTH / 2, y: DOOR_Y + DOOR_HEIGHT - 12 };

export interface DoorView {
  readonly level: number;
  readonly moves: number;
  readonly requiredMoves: number;
  readonly isOpen: boolean;
  readonly isSelected: boolean;
  /** Тиков осталось трясти только что открывшуюся дверь. */
  readonly openingTicks: number;
  readonly tick: number;
}

export const HEALTH_TARGET = iconCenter(HEALTH_Y);
export const ATTACK_TARGET = iconCenter(ATTACK_Y);
export const MAGIC_TARGET = iconCenter(MAGIC_Y);
export const GOLD_TARGET = iconCenter(GOLD_Y);

interface CounterColors {
  readonly normal: Color;
  readonly gain: Color;
  readonly loss: Color;
}

const HEALTH_COLORS: CounterColors = { normal: HEALTH_TEXT, gain: HEALTH_GAIN, loss: HEALTH_LOSS };
const ATTACK_COLORS: CounterColors = { normal: ATTACK_TEXT, gain: ATTACK_GAIN, loss: HEALTH_LOSS };
const MAGIC_COLORS: CounterColors = { normal: MAGIC_TEXT, gain: MAGIC_GAIN, loss: HEALTH_LOSS };
const GOLD_COLORS: CounterColors = { normal: GOLD_TEXT, gain: GOLD_FLASH, loss: HEALTH_LOSS };

/** Центр портрета: отсюда герой выходит на поле в первый ход. */
export const PORTRAIT_CENTER = {
  x: PORTRAIT_X + PORTRAIT_SIZE / 2,
  y: PORTRAIT_Y + PORTRAIT_SIZE / 2,
};

/**
 * Счётчик, как его показывает `counter`. При прибавке иконка подпрыгивает, при потере строка
 * дрожит; число горит цветом изменения, справа от него уплывает «+N» / «-N».
 */
function drawCounter(
  screen: FrameBuffer,
  y: number,
  icon: Sprite,
  counter: CounterEffect,
  text: string,
  colors: CounterColors,
): void {
  const { flash, shakeX } = counter;
  const bump = flash === 'gain' ? 1 : 0;
  screen.drawSprite(icon, STATS_X + shakeX, y + 1 - bump);
  const textX = STATS_X + icon.width + 3 + shakeX;
  drawText(screen, textX, y - bump, text, flash ? colors[flash] : colors.normal);
  const delta = counter.deltaLabel;
  if (delta) {
    const deltaX = STATS_X + icon.width + 3 + measureText(text).width + 3;
    drawText(screen, deltaX, y + delta.offsetY, delta.text, colors[delta.kind]);
  }
}

function drawCentered(screen: FrameBuffer, y: number, text: string, color: Color): void {
  const x = RIGHT_SIDEBAR_X + Math.floor((SIDEBAR_WIDTH - measureText(text).width) / 2);
  drawText(screen, x, y, text, color);
}

/**
 * Номер уровня и дверь выхода. Закрытая — с замком и счётчиком ходов; открытая — проём и EXIT,
 * сразу после открытия дверь трясётся.
 */
function drawDoor(screen: FrameBuffer, door: DoorView, { doorClosed, doorOpen, icons }: Resources): void {
  drawCentered(screen, DOOR_BOX_Y - 12, `LV ${door.level}/${FINAL_LEVEL}`, TEXT_DIM);

  let box = DOOR_BOX;
  if (door.isSelected) box = DOOR_BOX_SELECTED;
  else if (door.isOpen) box = DOOR_BOX_OPEN;
  drawPanel(screen, DOOR_BOX_X, DOOR_BOX_Y, DOOR_BOX_WIDTH, DOOR_BOX_HEIGHT, box);

  const shake = door.openingTicks > 0 ? (Math.floor(door.openingTicks / 3) % 2 === 0 ? 1 : -1) : 0;
  screen.drawSprite(door.isOpen ? doorOpen : doorClosed, DOOR_X + shake, DOOR_Y);

  const captionY = DOOR_Y + DOOR_HEIGHT + 6;
  if (door.isOpen) {
    if (door.isSelected || blink(door.tick, 30)) drawCentered(screen, captionY, 'EXIT', ROW_CURSOR);
    return;
  }
  const counter = `${door.moves}/${door.requiredMoves}`;
  const width = icons.lock.width + 2 + measureText(counter).width;
  const x = RIGHT_SIDEBAR_X + Math.floor((SIDEBAR_WIDTH - width) / 2);
  screen.drawSprite(icons.lock, x, captionY + 1);
  drawText(screen, x + icons.lock.width + 2, captionY, counter, TEXT_LIGHT);
}

/**
 * Счётчик золота на чистом фоне панели — поверх затемнения при зачистке комнаты, чтобы было видно,
 * как в него падают монеты награды.
 */
export function drawGoldCounterOnTop(screen: FrameBuffer, gold: CounterEffect, { icons }: Resources): void {
  screen.fillRect(RIGHT_SIDEBAR_X + 3, GOLD_Y - 8, SIDEBAR_WIDTH - 6, 20, SIDEBAR_FILL);
  drawCounter(screen, GOLD_Y, icons.coin, gold, String(gold.shown), GOLD_COLORS);
}

/**
 * Правая панель: портрет героя, здоровье, атаки, дверь выхода и золото. Числа — как их показывают
 * счётчики, а не как в модели.
 */
export function drawRightSidebar(
  screen: FrameBuffer,
  hero: Hero,
  counters: HeroCounters,
  door: DoorView,
  resources: Resources,
): void {
  const { health, attack, magic, gold } = counters;
  const { hero: heroSprite, icons } = resources;
  drawPanel(screen, RIGHT_SIDEBAR_X, 0, SIDEBAR_WIDTH, SCREEN_HEIGHT, SIDEBAR);

  const portrait = health.flash ? PORTRAIT_FLASH[health.flash] : PORTRAIT;
  drawPanel(screen, PORTRAIT_X, PORTRAIT_Y, PORTRAIT_SIZE, PORTRAIT_SIZE, portrait);
  screen.drawSprite(
    heroSprite,
    PORTRAIT_CENTER.x - heroSprite.width / 2,
    PORTRAIT_CENTER.y - heroSprite.height / 2,
  );

  const healthText = `${health.shown}/${hero.maxHealth}`;
  drawCounter(screen, HEALTH_Y, icons.heart, health, healthText, HEALTH_COLORS);
  drawCounter(screen, ATTACK_Y, icons.attack, attack, String(attack.shown), ATTACK_COLORS);
  drawCounter(screen, MAGIC_Y, icons.magic, magic, String(magic.shown), MAGIC_COLORS);
  drawDoor(screen, door, resources);
  drawCounter(screen, GOLD_Y, icons.coin, gold, String(gold.shown), GOLD_COLORS);
}
