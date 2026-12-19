import { Button, blink, clamp, type FrameBuffer, type Input, type Point } from 'age';
import type { View } from '../defense/View.ts';
import type { Resources } from '../resources.ts';
import { ENTRY, MINE_LEFT, MINE_TOP, SHAFT, TILE_SIZE } from './layout.ts';
import type { Upgrades } from '../upgrades/Upgrades.ts';
import type { Artifact } from './Artifact.ts';
import type { Cargo } from './Cargo.ts';
import type { Drops } from './Drops.ts';
import type { Mine } from './Mine.ts';

const SPEED = 1.5;
/** Множитель скорости по каждой оси при движении наискосок: 1/√2. */
const DIAGONAL = 0.7071;
// Меньше куба, чтобы свободно проходить в ход шириной в один куб.
const HALF_WIDTH = 5;
const HALF_HEIGHT = 6;

/** Тиков между ударами без улучшений. */
const DIG_TICKS = 10;
const DIG_DAMAGE = 1;

/** На таком расстоянии от входа груз уходит на базу, а лестница мигает. */
const ENTRY_DISTANCE = 18;
/** Шахта с лестницей — клетка над сеткой кубов. Поднявшись по ней доверху, игрок попадает за пушку. */
const SHAFT_TILE = { column: Math.floor(ENTRY.x / TILE_SIZE), row: -1 };
/** Здесь голова игрока уже за стеной цоколя; выше она вылезла бы поверх неё. */
const SHAFT_TOP_Y = SHAFT.top - MINE_TOP + HALF_HEIGHT + 2;
const FLAME_TICKS = 5;
const ICON_GAP = 5;
const LADDER_BLINK_TICKS = 12;

interface Tile {
  readonly column: number;
  readonly row: number;
}

/** Игрок вне пушки: летает на ранце под куполом и прокапывает ходы в земле, тянет за собой груз. */
export class Player {
  private readonly mine: Mine;
  private readonly drops: Drops;
  private readonly cargo: Cargo;
  private readonly upgrades: Upgrades;
  private readonly artifact: Artifact;
  // Координаты — внутри сетки кубов: (0, 0) — её левый верхний угол.
  private x = ENTRY.x;
  private y = ENTRY.y;
  private facesLeft = false;
  /** Куб, в который игрок упирается, и накопленное с последнего удара время; улучшение копит его быстрее. */
  private digging: Tile | null = null;
  private digProgress = 0;

  constructor(mine: Mine, drops: Drops, cargo: Cargo, upgrades: Upgrades, artifact: Artifact) {
    this.mine = mine;
    this.drops = drops;
    this.cargo = cargo;
    this.upgrades = upgrades;
    this.artifact = artifact;
  }

  /** Глубина от верха сетки кубов, в пикселях. */
  get depth(): number {
    return this.y;
  }

  /** Поднялся ли игрок по лестнице обратно за пушку. */
  get hasLeft(): boolean {
    return this.y <= SHAFT_TOP_Y;
  }

  /** Горит ли сейчас лестница: у входа она мигает. */
  isLadderLit(tick: number): boolean {
    return this.isAtEntry && blink(tick, LADDER_BLINK_TICKS);
  }

  private get position(): Point {
    return { x: this.x, y: this.y };
  }

  /** Достаточно ли близко ко входу на базу. */
  private get isAtEntry(): boolean {
    const dx = this.x - ENTRY.x;
    const dy = this.y - ENTRY.y;
    return dx * dx + dy * dy <= ENTRY_DISTANCE * ENTRY_DISTANCE;
  }

  update(input: Input): void {
    const dy = Number(input.isDown(Button.Down)) - Number(input.isDown(Button.Up));
    // В шахте игрок, зажавший вверх и вбок, цеплялся бы за её стенку.
    const climbsShaft = dy < 0 && this.y < HALF_HEIGHT;
    const dx = climbsShaft ? 0 : Number(input.isDown(Button.Right)) - Number(input.isDown(Button.Left));
    const speed = SPEED * this.upgrades.factor('playerSpeed') * this.cargo.speedFactor;
    const step = dx !== 0 && dy !== 0 ? speed * DIAGONAL : speed;
    if (dx !== 0) this.facesLeft = dx < 0;

    const sideTile = dx === 0 ? null : this.moveX(dx, step);
    const verticalTile = dy === 0 ? null : this.moveY(dy, step);
    // Наискосок копается один куб, а не два сразу.
    this.dig(sideTile ?? verticalTile);

    this.cargo.follow(this.position);
    if (input.isPressed(Button.A)) this.takeItems();
    if (input.isPressed(Button.B)) this.dropFirstItem();
    if (this.isAtEntry) this.cargo.deliver();
  }

  draw(screen: FrameBuffer, view: View, { player, buttons }: Resources, tick: number): void {
    const { x, y } = view.camera.toScreen({ x: MINE_LEFT + this.x, y: MINE_TOP + this.y });
    const frame = player[Math.floor(tick / FLAME_TICKS) % player.length]!;
    screen.drawSpriteTransformed(frame, Math.round(x), Math.round(y), {
      flipX: this.facesLeft,
      anchorX: 0.5,
      anchorY: 0.5,
    });
    // Над головой: сбоку значок закрыл бы сам предмет.
    if (this.drops.hasNear(this.position) || this.artifact.isCoreNear(this.position)) {
      const { a } = buttons;
      screen.drawSprite(a, Math.round(x - a.width / 2), Math.round(y) - HALF_HEIGHT - ICON_GAP - a.height);
    }
  }

  private dropFirstItem(): void {
    const item = this.cargo.releaseFirst();
    if (item) this.drops.putBack(item);
  }

  private takeItems(): void {
    if (this.artifact.isCoreNear(this.position)) this.cargo.attach(this.artifact.takeCore(), this.position);
    for (const drop of this.drops.takeNear(this.position)) this.cargo.attach(drop, this.position);
  }

  /** Сдвиг по горизонтали. Возвращает куб, в который игрок упёрся серединой. */
  private moveX(direction: number, step: number): Tile | null {
    const target = this.x + direction * step;
    if (this.isFree(target, this.y)) {
      this.x = target;
      return null;
    }

    const column = tileBeyond(target + direction * HALF_WIDTH, direction);
    this.x = (direction > 0 ? column : column + 1) * TILE_SIZE - direction * HALF_WIDTH;
    const row = Math.floor(this.y / TILE_SIZE);
    if (this.isSolid(column, row)) return { column, row };
    // Мешает только угол соседнего куба: подровнять игрока к середине хода.
    this.y += clamp((row + 0.5) * TILE_SIZE - this.y, -step, step);
    return null;
  }

  /** То же по вертикали. */
  private moveY(direction: number, step: number): Tile | null {
    const target = this.y + direction * step;
    if (this.isFree(this.x, target)) {
      this.y = target;
      return null;
    }

    const row = tileBeyond(target + direction * HALF_HEIGHT, direction);
    this.y = (direction > 0 ? row : row + 1) * TILE_SIZE - direction * HALF_HEIGHT;
    const column = Math.floor(this.x / TILE_SIZE);
    if (this.isSolid(column, row)) return { column, row };
    this.x += clamp((column + 0.5) * TILE_SIZE - this.x, -step, step);
    return null;
  }

  private dig(tile: Tile | null): void {
    const isSameTile = tile?.column === this.digging?.column && tile?.row === this.digging?.row;
    this.digging = tile;
    if (!tile || !isSameTile) {
      this.digProgress = 0;
      return;
    }
    this.digProgress += this.upgrades.factor('digSpeed');
    if (this.digProgress < DIG_TICKS) return;
    // Остаток не теряется, иначе округление до целых тиков съело бы часть улучшения.
    this.digProgress -= DIG_TICKS;
    const ore = this.mine.dig(tile.column, tile.row, DIG_DAMAGE);
    if (ore !== null) this.drops.add(ore, tile.column, tile.row);
  }

  private isSolid(column: number, row: number): boolean {
    const isShaft = column === SHAFT_TILE.column && row === SHAFT_TILE.row;
    return !isShaft && this.mine.isSolid(column, row);
  }

  /** Помещается ли игрок с центром в (x, y). */
  private isFree(x: number, y: number): boolean {
    for (let row = tileBeyond(y - HALF_HEIGHT, -1); row <= tileBeyond(y + HALF_HEIGHT, 1); row++) {
      for (let column = tileBeyond(x - HALF_WIDTH, -1); column <= tileBeyond(x + HALF_WIDTH, 1); column++) {
        if (this.isSolid(column, row)) return false;
      }
    }
    return true;
  }
}

/**
 * Номер клетки, в которую заходит край тела `edge`, смотрящий в сторону
 * `direction`. Край ровно на границе соседнюю клетку ещё не задевает.
 */
function tileBeyond(edge: number, direction: number): number {
  return direction > 0 ? Math.ceil(edge / TILE_SIZE) - 1 : Math.floor(edge / TILE_SIZE);
}
