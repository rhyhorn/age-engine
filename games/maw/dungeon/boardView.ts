import { blink, lerp, type FrameBuffer } from 'age';
import type { Point } from 'age';
import type { ItemType } from '../items/items.ts';
import {
  AIM_BRIGHT,
  AIM_DIM,
  BADGE_DARK,
  BADGE_DEATH,
  BADGE_LIGHT,
  CELL_CORNER,
  CHANCE_PLATE,
  CHANCE_TEXT,
  ROW_PULSE,
  TEXT_DARK,
  TEXT_LIGHT,
} from '../palette.ts';
import type { IconName, Resources } from '../resources.ts';
import { badgeWidth, BADGE_HEIGHT, drawBadge, type BadgeStyle } from '../ui/badge.ts';
import { BOARD_WIDTH, BOARD_X, cellX, cellY, rowY, TILE_HEIGHT, TILE_WIDTH } from '../ui/layout.ts';
import { CELL_COUNT, getRowCells, rowOf } from './board.ts';
import type { CellOutcome, Dungeon } from './dungeon.ts';
import { getActiveAttack } from './enemies.ts';
import { PICKUP_EFFECTS } from './pickups.ts';
import { TRAP_DAMAGE } from './traps.ts';

/** Сколько над клеткой убитого врага всплывает череп. */
export const KILL_POP_TICKS = 36;
const KILL_POP_RISE = 10;
const BLINK_PERIOD = 4;
/** Сдвиг фазы анимации фигур между соседними клетками, в тиках. */
const FIGURE_PHASE_STEP = 37;
/** Сколько тиков держится каждая ступень пульсации рамки ряда: полный цикл — 10 ступеней. */
const ROW_PULSE_STEP_TICKS = 5;
const FIGURE_SIZE = 16;
const FIGURE_TOP = 17;
const BADGE_INSET = 3;

const DANGER_BADGE: BadgeStyle = { fill: BADGE_DARK, text: TEXT_LIGHT };
const PICKUP_BADGE: BadgeStyle = { fill: BADGE_LIGHT, text: TEXT_DARK };
const CHANCE_BADGE: BadgeStyle = { fill: CHANCE_PLATE, text: CHANCE_TEXT };

const OUTCOME_VIEW: Record<CellOutcome['kind'], { icon: IconName; style: BadgeStyle }> = {
  safe: { icon: 'heart', style: PICKUP_BADGE },
  damage: { icon: 'brokenHeart', style: PICKUP_BADGE },
  death: { icon: 'skull', style: { fill: BADGE_DEATH, text: TEXT_LIGHT } },
};

export function cellCenter(index: number): Point {
  return { x: cellX(index) + TILE_WIDTH / 2, y: cellY(index) + TILE_HEIGHT / 2 };
}

/** Череп над клеткой убитого предметом врага и сколько тиков ему осталось. */
export interface KillPop {
  readonly cell: number;
  ticks: number;
}

/** Всё, что нужно, чтобы нарисовать поле: модель и то, что сейчас происходит в сцене. */
export interface BoardViewState {
  readonly dungeon: Dungeon;
  readonly ticks: number;
  /** Ряд и отмеченная клетка, пока игрок выбирает ряд; иначе null. */
  readonly choosing: { readonly row: number; readonly cell: number } | null;
  /** Прицел предмета: ряд вихря или враг стрелы. */
  readonly aim: { readonly kind: 'row'; readonly row: number } | { readonly kind: 'enemy'; readonly cell: number } | null;
  /** Центр героя (стоит или идёт) и виден ли он сейчас — после удара он мигает. */
  readonly hero: { readonly center: Point; readonly isVisible: boolean } | null;
  readonly killPops: readonly KillPop[];
  /** Летящий предмет: копьё или стрела. */
  readonly flight: { readonly item: ItemType; readonly from: Point; readonly to: Point; readonly progress: number } | null;
}

/**
 * Поле боя: плитки, фигуры и значки клеток, курсор ряда с исходами и шансами, прицел, герой,
 * черепа убитых и летящий предмет. Только рисует — ничего не меняет.
 */
export function drawBoard(screen: FrameBuffer, state: BoardViewState, resources: Resources): void {
  for (let index = 0; index < CELL_COUNT; index++) drawCell(screen, state, index, resources);
  const { choosing } = state;
  if (choosing) {
    drawPulsingRowFrame(screen, choosing.row, state.ticks);
    for (const index of getRowCells(choosing.row)) drawChoice(screen, state.dungeon, index, resources);
    drawCellCorners(screen, choosing.cell);
  }
  drawAim(screen, state);
  drawHero(screen, state, resources);
  drawKillPops(screen, state.killPops, resources);
  drawFlight(screen, state, resources);
}

function drawCell(screen: FrameBuffer, state: BoardViewState, index: number, resources: Resources): void {
  const { board } = state.dungeon;
  const isHere = index === board.playerIndex;
  const isClosed = board.visited.has(index) && !isHere;
  const x = cellX(index);
  const y = cellY(index);
  let tile = resources.freeTile;
  if (isHere) tile = resources.heroTile;
  else if (isClosed) tile = resources.visitedTile;
  screen.drawSprite(tile, x, y);

  const figure = figureOf(state.dungeon, index);
  if (figure) {
    screen.drawSprite(figureFrame(figure, index, state.ticks, resources), x + (TILE_WIDTH - FIGURE_SIZE) / 2, y + FIGURE_TOP);
  }
  const isChoosing = state.choosing !== null && rowOf(index) === state.choosing.row && !board.visited.has(index);
  if (!isChoosing) drawContentBadge(screen, state.dungeon, index, resources);
}

function figureOf(dungeon: Dungeon, index: number) {
  return dungeon.enemies.get(index)?.type ?? dungeon.pickups.get(index) ?? dungeon.traps.get(index);
}

/**
 * Кадр фигуры: у анимированной — по счётчику тиков сцены, со сдвигом по номеру клетки, чтобы
 * одинаковые враги двигались не в такт. Состояния у анимации нет — кадр считается заново.
 */
function figureFrame(
  figure: NonNullable<ReturnType<typeof figureOf>>,
  index: number,
  ticks: number,
  resources: Resources,
) {
  const animation = resources.figureAnimations[figure];
  if (!animation) return resources.figures[figure];
  const step = Math.floor((ticks + index * FIGURE_PHASE_STEP) / animation.frameDuration);
  return animation.frames[step % animation.frames.length]!;
}

/** Что лежит в клетке: атака врага, что даст предмет, урон ловушки. */
function drawContentBadge(screen: FrameBuffer, dungeon: Dungeon, index: number, { icons }: Resources): void {
  const x = cellX(index) + BADGE_INSET;
  const y = cellY(index) + BADGE_INSET;

  const enemy = dungeon.enemies.get(index);
  if (enemy) {
    const { kind, value } = getActiveAttack(enemy);
    drawBadge(screen, x, y, icons[kind], String(value), DANGER_BADGE);
    return;
  }
  const pickup = dungeon.pickups.get(index);
  if (pickup) {
    const effect = PICKUP_EFFECTS[pickup];
    if (effect.kind === 'heal') drawBadge(screen, x, y, icons.heart, `+${effect.amount}`, PICKUP_BADGE);
    else drawBadge(screen, x, y, icons.coin, '?', PICKUP_BADGE);
    return;
  }
  const trap = dungeon.traps.get(index);
  if (trap) drawBadge(screen, x, y, icons.spikes, String(TRAP_DAMAGE[trap]), DANGER_BADGE);
}

/** На клетке ряда под курсором: исход хода слева вверху и шанс справа внизу. */
function drawChoice(screen: FrameBuffer, dungeon: Dungeon, index: number, { icons }: Resources): void {
  const chance = dungeon.cellChance(index);
  if (chance === 0) return;

  const outcome = dungeon.cellOutcome(index);
  const { icon, style } = OUTCOME_VIEW[outcome.kind];
  const label = outcome.kind === 'safe' ? 'OK' : `-${outcome.damage}`;
  drawBadge(screen, cellX(index) + BADGE_INSET, cellY(index) + BADGE_INSET, icons[icon], label, style);

  const chanceLabel = `${Math.round(chance * 100)}%`;
  drawBadge(
    screen,
    cellX(index) + TILE_WIDTH - badgeWidth(null, chanceLabel) - BADGE_INSET,
    cellY(index) + TILE_HEIGHT - BADGE_HEIGHT - BADGE_INSET,
    null,
    chanceLabel,
    CHANCE_BADGE,
  );
}

/**
 * Уголки по углам клетки, которую описывает подсказка. Именно уголки, а не рамка: рамка
 * выглядела бы как цель хода, а ход ведёт в случайную клетку ряда.
 */
function drawCellCorners(screen: FrameBuffer, index: number): void {
  // По самому краю плитки, толщиной 2 px: значки клетки начинаются с отступом 3 px и не задеваются.
  const length = 7;
  const thickness = 2;
  const left = cellX(index);
  const top = cellY(index);
  const right = left + TILE_WIDTH - thickness;
  const bottom = top + TILE_HEIGHT - thickness;
  for (const [x, y, alongX, alongY] of [
    [left, top, left, top],
    [right, top, right - length + thickness, top],
    [left, bottom, left, bottom - length + thickness],
    [right, bottom, right - length + thickness, bottom - length + thickness],
  ] as const) {
    screen.fillRect(alongX, y, length, thickness, CELL_CORNER);
    screen.fillRect(x, alongY, thickness, length, CELL_CORNER);
  }
}

/**
 * Рамка выбранного ряда пульсирует: смешивания цветов нет, поэтому рамка проходит по ступеням
 * золота `ROW_PULSE` туда и обратно, внешнее кольцо — на ступень-две темнее. На самых ярких
 * ступенях вокруг появляется третье кольцо — свечение.
 */
function drawPulsingRowFrame(screen: FrameBuffer, row: number, ticks: number): void {
  const last = ROW_PULSE.length - 1;
  const phase = Math.floor(ticks / ROW_PULSE_STEP_TICKS) % (last * 2);
  const step = phase <= last ? phase : last * 2 - phase;
  drawRowFrame(screen, row, ROW_PULSE[step]!, ROW_PULSE[Math.max(0, step - 2)]!);
  if (step >= last - 1) {
    const y = rowY(row);
    screen.strokeRect(BOARD_X - 4, y - 4, BOARD_WIDTH + 8, TILE_HEIGHT + 8, ROW_PULSE[0]);
  }
}

/** Двойная рамка вокруг ряда в зазоре между рядами. */
function drawRowFrame(screen: FrameBuffer, row: number, inner: number, outer: number): void {
  const y = rowY(row);
  screen.strokeRect(BOARD_X - 3, y - 3, BOARD_WIDTH + 6, TILE_HEIGHT + 6, outer);
  screen.strokeRect(BOARD_X - 2, y - 2, BOARD_WIDTH + 4, TILE_HEIGHT + 4, inner);
}

/** Рамка на клетке: тусклая — враг может стать целью, яркая — цель сейчас. */
function drawCellFrame(screen: FrameBuffer, index: number, isTarget: boolean): void {
  const x = cellX(index);
  const y = cellY(index);
  screen.strokeRect(x, y, TILE_WIDTH, TILE_HEIGHT, isTarget ? AIM_BRIGHT : AIM_DIM);
  if (isTarget) screen.strokeRect(x + 1, y + 1, TILE_WIDTH - 2, TILE_HEIGHT - 2, AIM_BRIGHT);
}

/**
 * Прицел. Все враги, в которых можно попасть, — в тусклых красных рамках, цель сейчас — в
 * яркой; у вихря ещё и ряд в красной рамке.
 */
function drawAim(screen: FrameBuffer, { aim, dungeon }: BoardViewState): void {
  if (aim?.kind === 'row') {
    drawRowFrame(screen, aim.row, AIM_BRIGHT, AIM_DIM);
    for (const cell of dungeon.enemyCells()) drawCellFrame(screen, cell, rowOf(cell) === aim.row);
  } else if (aim?.kind === 'enemy') {
    for (const cell of dungeon.enemyCells()) drawCellFrame(screen, cell, cell === aim.cell);
  }
}

/** Герой по центру клетки, на месте фигур; шипы под ним видно по значку в углу. */
function drawHero(screen: FrameBuffer, { hero }: BoardViewState, resources: Resources): void {
  if (!hero?.isVisible) return;
  const sprite = resources.hero;
  screen.drawSprite(
    sprite,
    Math.round(hero.center.x - sprite.width / 2),
    Math.round(hero.center.y - sprite.height / 2),
  );
}

/** Череп поднимается над клеткой убитого врага и под конец мигает. */
function drawKillPops(screen: FrameBuffer, pops: readonly KillPop[], { icons }: Resources): void {
  for (const { cell, ticks } of pops) {
    if (ticks < KILL_POP_TICKS / 3 && !blink(ticks, BLINK_PERIOD)) continue;
    const rise = Math.round(KILL_POP_RISE * (1 - ticks / KILL_POP_TICKS));
    const { x, y } = cellCenter(cell);
    screen.drawSprite(icons.skull, x - icons.skull.width / 2, y - rise);
  }
}

/** Летящий предмет повёрнут остриём к цели: спрайты копья и стрелы смотрят вверх. */
function drawFlight(screen: FrameBuffer, { flight }: BoardViewState, resources: Resources): void {
  if (!flight) return;
  const { item, from, to, progress } = flight;
  const x = Math.round(lerp(from.x, to.x, progress));
  const y = Math.round(lerp(from.y, to.y, progress));
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;
  screen.drawSpriteTransformed(resources.items[item], x, y, { angle, pivotX: FIGURE_SIZE / 2, pivotY: FIGURE_SIZE / 2 });
}
