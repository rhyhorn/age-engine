import {
  arc,
  clamp,
  easeInOutQuad,
  easeInQuad,
  FrameBuffer,
  lerp,
  lerpPoint,
  Sprite,
  type Color,
  type Point,
} from 'age';
import type { CellPosition } from '../../rules/SlotMachine.ts';
import { CURSOR, GHOST, LAND_LIGHT, REEL_BORDER, SHORE, WATER_LIGHT } from '../../palette.ts';
import { cellCenter } from '../../ui/layout.ts';
import { Vanish, type VanishStyle } from './Vanish.ts';

/**
 * Отчего символ пропал: зарублен жнецом, сожжён свечой, затянут водоворотом, раскопан могильщиком,
 * сменён оболом плакальщицы или догорел сам.
 */
export type RemovalCause = 'slain' | 'burnt' | 'drowned' | 'dug' | 'replaced' | 'burntOut';

/** Виновник сначала тянется к жертве, и только потом с ней что-то происходит. */
const WINDUP_TICKS = 12;
const VANISH_TICKS = 30;
const APPEAR_TICKS = 18;
/** Рывок виновника: туда за `WINDUP_TICKS` и столько же обратно. */
const LUNGE_TICKS = WINDUP_TICKS * 2;
const LUNGE_DISTANCE = 14;

const SLASH_TICKS = 14;
const SLASH_REACH = 17;
/** Водоворот подтаскивает жертву на эту долю пути к себе. */
const DRAG_SHARE = 0.7;
const DRAG_TURN = 540;
const RISE = 10;

const PARTICLE_COUNT = 7;
const PARTICLE_TRAVEL = 20;

interface CauseStyle {
  readonly vanish: VanishStyle;
  /** Виновник бросается к жертве. */
  readonly lunges?: boolean;
  /** Искры вверх (дым) или комья вниз. */
  readonly particles?: { readonly color: Color; readonly direction: 1 | -1 };
}

const STYLES: Readonly<Record<RemovalCause, CauseStyle>> = {
  slain: { vanish: { from: 'everywhere', edge: GHOST, split: 6 }, lunges: true },
  burnt: { vanish: { from: 'bottom', edge: GHOST, fade: LAND_LIGHT }, particles: { color: GHOST, direction: -1 } },
  drowned: { vanish: { from: 'everywhere', edge: WATER_LIGHT } },
  dug: { vanish: { from: 'top', edge: LAND_LIGHT }, lunges: true, particles: { color: SHORE, direction: 1 } },
  replaced: { vanish: { from: 'top', edge: SHORE, fade: LAND_LIGHT } },
  burntOut: { vanish: { from: 'top', edge: GHOST }, particles: { color: REEL_BORDER, direction: -1 } },
};

export interface Removal {
  readonly cause: RemovalCause;
  readonly cell: CellPosition;
  /** Кто пропадает; null — клетка была пуста, в ней только появляется `next`. */
  readonly victim: Sprite | null;
  /** Кто встаёт на это место. */
  readonly next: Sprite | null;
  /** Кто виноват; null — символ пропал сам. */
  readonly culprit: { readonly cell: CellPosition; readonly sprite: Sprite } | null;
}

interface PlayingRemoval extends Removal {
  readonly vanish: Vanish | null;
  readonly appear: Vanish | null;
  readonly duration: number;
  ticks: number;
}

/** Клетки, которые рисует `Removals`, поле рисует этим спрайтом: пустая метка под исчезающим не нужна. */
export const BLANK = createBlank();

/** Исчезновение символов при подсчёте: по движению видно, кто кого убрал и что встало на его место. */
export class Removals {
  private playing: PlayingRemoval[] = [];

  get isPlaying(): boolean {
    return this.playing.length > 0;
  }

  launch(removal: Removal): void {
    const { cause, victim, next } = removal;
    const vanishTicks = WINDUP_TICKS + VANISH_TICKS;
    this.playing.push({
      ...removal,
      vanish: victim && new Vanish(victim, STYLES[cause].vanish),
      appear: next && new Vanish(next, { from: 'top', edge: GHOST }),
      duration: next ? vanishTicks + APPEAR_TICKS : vanishTicks,
      ticks: 0,
    });
  }

  update(): void {
    for (const removal of this.playing) removal.ticks++;
    this.playing = this.playing.filter(({ ticks, duration }) => ticks < duration);
  }

  /** Рисует ли эту клетку анимация — вместо поля. */
  covers(cell: CellPosition): boolean {
    return this.playing.some((removal) => isSame(removal.cell, cell) || isLunging(removal, cell));
  }

  /** Рисуется поверх поля, но под корпусом. */
  draw(screen: FrameBuffer): void {
    for (const removal of this.playing) drawVictim(screen, removal);
    for (const removal of this.playing) drawCulprit(screen, removal);
    for (const removal of this.playing) drawNext(screen, removal);
  }
}

function isSame(a: CellPosition, b: CellPosition): boolean {
  return a.reel === b.reel && a.row === b.row;
}

function isLunging({ cause, culprit, ticks }: PlayingRemoval, cell: CellPosition): boolean {
  return STYLES[cause].lunges === true && culprit !== null && ticks < LUNGE_TICKS && isSame(culprit.cell, cell);
}

function drawVictim(screen: FrameBuffer, removal: PlayingRemoval): void {
  const { cause, cell, vanish, culprit, ticks } = removal;
  const progress = clamp((ticks - WINDUP_TICKS) / VANISH_TICKS, 0, 1);
  if (!vanish || progress === 1) return;
  const at = cellCenter(cell.reel, cell.row);
  if (cause === 'drowned' && culprit) {
    const pull = easeInQuad(progress);
    const { x, y } = lerpPoint(at, cellCenter(culprit.cell.reel, culprit.cell.row), pull * DRAG_SHARE);
    // Рассыпается уже у самого водоворота, а до того видно, кого он тащит.
    const transform = { angle: pull * DRAG_TURN, anchorX: 0.5, anchorY: 0.5 };
    screen.drawSpriteTransformed(vanish.frame(progress * 2 - 1), x, y, transform);
    return;
  }
  screen.drawSpriteCentered(vanish.frame(progress), at.x, at.y);
  if (progress > 0) drawParticles(screen, cause, cell, at, progress);
}

function drawParticles(screen: FrameBuffer, cause: RemovalCause, cell: CellPosition, at: Point, progress: number): void {
  const { particles } = STYLES[cause];
  if (!particles) return;
  for (let index = 0; index < PARTICLE_COUNT; index++) {
    // Вылетают по очереди и вразнобой, но одинаково при каждом показе.
    const start = index / (PARTICLE_COUNT * 2);
    const flight = (progress - start) * 2;
    if (flight <= 0 || flight >= 1) continue;
    const spread = ((index * 5 + cell.reel + cell.row) % PARTICLE_COUNT) - (PARTICLE_COUNT - 1) / 2;
    const x = at.x + spread * (3 + flight * 2);
    const y = at.y + particles.direction * flight * PARTICLE_TRAVEL;
    const size = flight < 0.5 ? 2 : 1;
    screen.fillRect(x, y, size, size, particles.color);
  }
}

function drawCulprit(screen: FrameBuffer, removal: PlayingRemoval): void {
  const { cause, cell, culprit, ticks } = removal;
  if (!culprit) return;
  const from = cellCenter(culprit.cell.reel, culprit.cell.row);
  const to = cellCenter(cell.reel, cell.row);
  if (isLunging(removal, culprit.cell)) {
    const reach = arc(ticks / LUNGE_TICKS) * LUNGE_DISTANCE;
    const x = from.x + Math.sign(to.x - from.x) * reach;
    const y = from.y + Math.sign(to.y - from.y) * reach;
    screen.drawSpriteCentered(culprit.sprite, x, y);
  }
  if (cause === 'slain') drawSlash(screen, to, (ticks - WINDUP_TICKS) / SLASH_TICKS);
  if (cause === 'burnt' && ticks < WINDUP_TICKS) {
    // Огонёк перескакивает со свечи на жертву.
    const t = ticks / WINDUP_TICKS;
    const { x, y } = lerpPoint(from, to, t);
    screen.fillCircle(x, y - arc(t) * RISE, 3, GHOST);
    screen.fillCircle(x, y - arc(t) * RISE, 1, CURSOR);
  }
}

/** Взмах косы наискось: след пробегает по клетке, и хвост догоняет остриё. */
function drawSlash(screen: FrameBuffer, { x, y }: Point, t: number): void {
  if (t < 0 || t >= 1) return;
  const head = lerp(SLASH_REACH, -SLASH_REACH, clamp(t * 2, 0, 1));
  const tail = lerp(SLASH_REACH, -SLASH_REACH, clamp(t * 2 - 1, 0, 1));
  screen.drawLine(x + tail, y - tail, x + head, y - head, 3, GHOST);
  screen.drawLine(x + tail, y - tail, x + head, y - head, 1, CURSOR);
}

function drawNext(screen: FrameBuffer, { cause, cell, appear, culprit, ticks }: PlayingRemoval): void {
  if (!appear) return;
  const at = cellCenter(cell.reel, cell.row);
  if (cause === 'replaced' && culprit) {
    // Обол перелетает от плакальщицы и ложится, когда прежний символ уже завял.
    const t = clamp((ticks - VANISH_TICKS) / (WINDUP_TICKS + APPEAR_TICKS), 0, 1);
    if (t === 0) return;
    const { x, y } = lerpPoint(cellCenter(culprit.cell.reel, culprit.cell.row), at, easeInOutQuad(t));
    screen.drawSpriteCentered(appear.frame(0), x, y - arc(t) * RISE);
    return;
  }
  const t = clamp((ticks - WINDUP_TICKS - VANISH_TICKS) / APPEAR_TICKS, 0, 1);
  if (t > 0) screen.drawSpriteCentered(appear.frame(1 - t), at.x, at.y + (1 - t) * RISE);
}

function createBlank(): Sprite {
  const image = new FrameBuffer(1, 1);
  image.pixels.fill(0);
  return new Sprite(image);
}
