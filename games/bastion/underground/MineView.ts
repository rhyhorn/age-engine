import { FrameBuffer, Random, Sprite } from 'age';
import { CEILING_HEIGHT, createCeilingEdge } from '../defense/ground.ts';
import type { View } from '../defense/View.ts';
import { DARKNESS, GROUND_DEEP, LADDER_HIGHLIGHT, PLINTH, ROCK_RIMS, TUNNEL, TUNNEL_SHADE } from '../palette.ts';
import type { Resources } from '../resources.ts';
import type { ResourceKind } from './Inventory.ts';
import { ARTIFACT_SIZE, BEDROCK_SIZE, MINE_COLUMNS, MINE_LEFT, MINE_ROWS, MINE_TOP, SHAFT, TILE_SIZE } from './layout.ts';
import type { Cell, Mine } from './Mine.ts';
import { SHAFT_MARGIN, createShaft, type Shaft } from './shaft.ts';

const SEED = 3;
/**
 * Как часто встречается каждый рисунок земли, в порядке кадров dirt.png:
 * простые — фон, приметные — изредка, иначе рябит.
 */
const DIRT_WEIGHTS = [6, 5, 4, 4, 3, 1, 1, 0.4];

/**
 * Куб темнеет вглубь земли ступеньками: он рисуется блоками такого размера,
 * каждый — своей яркости по расстоянию до ближайшего прохода.
 */
const LIGHT_BLOCK = 4;
const BLOCKS_PER_SIDE = TILE_SIZE / LIGHT_BLOCK;

/** Жила вспыхивает раз в столько тиков, у каждого куба — в своё время. */
const GLINT_PERIOD_TICKS = 100;
const GLINT_FRAME_TICKS = 6;
/** Кадры блеска по порядку: разгорается и гаснет. */
const GLINT_FRAMES = [0, 1, 1, 0];

/** Высота тени под потолком прохода. */
const CEILING_SHADOW = 3;
/** То же под неровным краем грунта. */
const CEILING_EDGE_SHADOW = 2;

// Картинка — сетка кубов вместе с каймой из камня по бокам и снизу.
const IMAGE_COLUMNS = MINE_COLUMNS + BEDROCK_SIZE * 2;
const IMAGE_ROWS = MINE_ROWS + BEDROCK_SIZE;
const TILE_COUNT = IMAGE_COLUMNS * IMAGE_ROWS;

/** Картинка шахты. Кубы меняются редко, поэтому они собраны в буфер, и после удара перерисовываются только изменённые. */
export class MineView {
  private readonly mine: Mine;
  private readonly resources: Resources;
  private readonly image = new FrameBuffer(IMAGE_COLUMNS * TILE_SIZE, IMAGE_ROWS * TILE_SIZE);
  /** Неровный нижний край грунта над шахтой, по столбцам картинки. */
  private readonly ceilingEdge = createCeilingEdge(this.image.width);
  /** Полоса между краем грунта и сеткой кубов, по кускам шириной в куб: каждый зависит от куба под ним. */
  private readonly ceiling: Sprite[] = [];
  private readonly shaft = createShaft(PLINTH);
  private readonly litShaft = createShaft(LADDER_HIGHLIGHT);
  /** Какой рисунок земли у каждого куба. */
  private readonly variants: readonly number[];
  /** Блоки кубов, нарезанные заранее: `blocks[порода][яркость][рисунок][блок по строкам]`. */
  private readonly blocks: readonly (readonly (readonly (readonly Sprite[])[])[])[];
  /** Так же нарезанные жилы: `oreBlocks[ресурс][яркость][блок]`. */
  private readonly oreBlocks: Record<ResourceKind, readonly (readonly Sprite[])[]>;
  /** Обломки артефакта в его нераскопанных кубах: `artifactBlocks[яркость][блок]`. */
  private readonly artifactBlocks: readonly (readonly Sprite[])[];
  /** Номера видимых кубов с жилой: блеск рисуется поверх картинки на каждом кадре. */
  private readonly visibleOres = new Set<number>();
  private drawnVersion: number;

  constructor(mine: Mine, resources: Resources) {
    this.mine = mine;
    this.resources = resources;
    this.blocks = resources.dirt.map((rock) => rock.map((level) => level.map(cutBlocks)));
    this.oreBlocks = { gold: resources.ores.gold.map(cutBlocks) };
    this.artifactBlocks = resources.artifact.shards.map(cutBlocks);
    const random = new Random(SEED);
    this.variants = Array.from({ length: TILE_COUNT }, () => pickVariant(random));

    this.image.fillRect(0, 0, this.image.width, this.image.height, DARKNESS);
    for (let column = -BEDROCK_SIZE; column < MINE_COLUMNS + BEDROCK_SIZE; column++) this.updateCeiling(column);
    this.redrawAround(openCells(mine));
    this.drawnVersion = mine.version;
  }

  draw(screen: FrameBuffer, view: View, tick: number, isLadderLit: boolean): void {
    if (this.drawnVersion !== this.mine.version) {
      this.redrawAround(this.mine.changedSince(this.drawnVersion));
      this.drawnVersion = this.mine.version;
    }
    const { x, y } = view.camera.toScreen({ x: MINE_LEFT - BEDROCK_SIZE * TILE_SIZE, y: MINE_TOP });
    screen.blit(this.image, x, y);
    for (const index of this.visibleOres) this.drawGlint(screen, x, y, index, tick);
    const shaft = view.camera.toScreen({ x: SHAFT.left, y: SHAFT.top });
    screen.drawSprite(this.shaftImage(isLadderLit).back, shaft.x - SHAFT_MARGIN, shaft.y);
    // После проёма: закрывает низ его кромок, торчащий из-под грунта.
    this.ceiling.forEach((piece, i) => screen.drawSprite(piece, x + i * TILE_SIZE, y - CEILING_HEIGHT));
  }

  /** Часть цоколя, за которой скрываются игрок и груз: рисуется после них. */
  drawFront(screen: FrameBuffer, view: View, isLadderLit: boolean): void {
    const { x, y } = view.camera.toScreen({ x: SHAFT.left, y: SHAFT.top });
    screen.drawSprite(this.shaftImage(isLadderLit).front, x - SHAFT_MARGIN, y);
  }

  private shaftImage(isLadderLit: boolean): Shaft {
    return isLadderLit ? this.litShaft : this.shaft;
  }

  /** Блеск жилы куба `index`; (x, y) — левый верхний угол картинки на экране. */
  private drawGlint(screen: FrameBuffer, x: number, y: number, index: number, tick: number): void {
    const column = columnOf(index);
    const row = rowOf(index);
    const ore = this.mine.oreAt(column, row);
    const time = (tick + column * 37 + row * 23) % GLINT_PERIOD_TICKS;
    const frame = GLINT_FRAMES[Math.floor(time / GLINT_FRAME_TICKS)];
    if (ore === null || frame === undefined) return;
    screen.drawSprite(this.resources.oreGlints[ore][frame]!, x + imageX(column), y + row * TILE_SIZE);
  }

  /** Перерисовать клетки и их соседей: у тех могла появиться кромка, или они вышли из темноты. */
  private redrawAround(cells: readonly Cell[]): void {
    const outdated = new Set<number>();
    for (const { column, row } of cells) {
      for (let y = Math.max(0, row - 1); y <= Math.min(IMAGE_ROWS - 1, row + 1); y++) {
        for (let x = Math.max(-BEDROCK_SIZE, column - 1); x <= Math.min(MINE_COLUMNS, column + 1); x++) {
          outdated.add(indexOf(x, y));
        }
      }
    }
    for (const index of outdated) {
      const column = columnOf(index);
      const row = rowOf(index);
      this.drawTile(column, row);
      if (row === 0) this.updateCeiling(column);
      if (this.mine.oreAt(column, row) !== null && this.mine.isRevealed(column, row)) this.visibleOres.add(index);
      else this.visibleOres.delete(index);
    }
  }

  /** Куб верхнего ряда продолжается до края грунта своим отражением, тёмный и открытый — своим цветом. */
  private updateCeiling(column: number): void {
    const piece = new FrameBuffer(TILE_SIZE, CEILING_HEIGHT);
    const left = imageX(column);
    for (let x = 0; x < TILE_SIZE; x++) {
      const worldX = MINE_LEFT + column * TILE_SIZE + x;
      if (worldX >= SHAFT.left && worldX < SHAFT.right) continue;
      const edge = this.ceilingEdge[left + x]!;
      for (let y = edge; y < CEILING_HEIGHT; y++) {
        const mirrored = (CEILING_HEIGHT - 1 - y) * this.image.width + left + x;
        piece.setPixel(x, y, this.image.pixels[mirrored]!);
      }
      piece.fillRect(x, edge - 1, 1, 1, GROUND_DEEP);
      piece.fillRect(x, edge, 1, CEILING_EDGE_SHADOW, TUNNEL_SHADE);
    }
    this.ceiling[column + BEDROCK_SIZE] = new Sprite(piece);
  }

  private drawDirt(column: number, row: number): void {
    const left = imageX(column);
    const top = row * TILE_SIZE;
    const inclusion = this.inclusionBlocks(column, row);
    const variant = this.variants[indexOf(column, row)]!;
    const blocks = this.blocks[this.mine.rockAt(column, row)]!;
    for (let i = 0; i < BLOCKS_PER_SIDE * BLOCKS_PER_SIDE; i++) {
      const x = (i % BLOCKS_PER_SIDE) * LIGHT_BLOCK;
      const y = Math.floor(i / BLOCKS_PER_SIDE) * LIGHT_BLOCK;
      const distance = this.distanceToOpen(column, row, x + LIGHT_BLOCK / 2, y + LIGHT_BLOCK / 2);
      const level = Math.min(Math.floor(distance / LIGHT_BLOCK), blocks.length - 1);
      this.image.drawSprite(blocks[level]![variant]![i]!, left + x, top + y);
      if (inclusion) this.image.drawSprite(inclusion[level]![i]!, left + x, top + y);
    }
  }

  /** Что видно в толще куба, по яркостям: жила или обломки артефакта. */
  private inclusionBlocks(column: number, row: number): readonly (readonly Sprite[])[] | null {
    if (this.mine.hasArtifact(column, row)) return this.artifactBlocks;
    const ore = this.mine.oreAt(column, row);
    return ore === null ? null : this.oreBlocks[ore];
  }

  /** Расстояние от точки (x, y) внутри куба до ближайшей открытой клетки вокруг него. */
  private distanceToOpen(column: number, row: number, x: number, y: number): number {
    let nearest = Infinity;
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) {
        if (this.mine.isSolid(c, r)) continue;
        const dx = Math.max((c - column) * TILE_SIZE - x, 0, x - (c - column + 1) * TILE_SIZE);
        const dy = Math.max((r - row) * TILE_SIZE - y, 0, y - (r - row + 1) * TILE_SIZE);
        nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy));
      }
    }
    return nearest;
  }

  private drawTile(column: number, row: number): void {
    const { cracks } = this.resources;
    const x = imageX(column);
    const y = row * TILE_SIZE;
    const isOpen = !this.mine.isSolid(column, row);
    if (isOpen || !this.mine.isRevealed(column, row)) {
      this.image.fillRect(x, y, TILE_SIZE, TILE_SIZE, isOpen ? TUNNEL : DARKNESS);
      if (isOpen && this.mine.hasArtifact(column, row)) {
        const { artifact } = this.mine;
        const part = (row - artifact.row) * ARTIFACT_SIZE + column - artifact.column;
        this.image.drawSprite(this.resources.artifact.dormant[part]!, x, y);
      }
      // У верхнего ряда потолок — грунт, он рисуется со своей тенью.
      if (isOpen && row > 0 && this.mine.isSolid(column, row - 1)) {
        this.image.fillRect(x, y, TILE_SIZE, CEILING_SHADOW, TUNNEL_SHADE);
      }
      return;
    }
    this.drawDirt(column, row);

    const damage = this.mine.damageAt(column, row);
    if (damage > 0) {
      const stage = Math.ceil(damage * cracks.length) - 1;
      this.image.drawSprite(cracks[stage]!, x, y);
    }

    // Светлая кромка со стороны прокопанных клеток, чтобы ходы читались.
    const end = TILE_SIZE - 1;
    const rim = ROCK_RIMS[this.mine.rockAt(column, row)]!;
    if (!this.mine.isSolid(column - 1, row)) this.image.fillRect(x, y, 1, TILE_SIZE, rim);
    if (!this.mine.isSolid(column + 1, row)) this.image.fillRect(x + end, y, 1, TILE_SIZE, rim);
    if (!this.mine.isSolid(column, row - 1)) this.image.fillRect(x, y, TILE_SIZE, 1, rim);
    if (!this.mine.isSolid(column, row + 1)) this.image.fillRect(x, y + end, TILE_SIZE, 1, rim);
  }
}

function openCells(mine: Mine): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < MINE_ROWS; row++) {
    for (let column = 0; column < MINE_COLUMNS; column++) {
      if (!mine.isSolid(column, row)) cells.push({ column, row });
    }
  }
  return cells;
}

function indexOf(column: number, row: number): number {
  return row * IMAGE_COLUMNS + column + BEDROCK_SIZE;
}

function columnOf(index: number): number {
  return (index % IMAGE_COLUMNS) - BEDROCK_SIZE;
}

function rowOf(index: number): number {
  return Math.floor(index / IMAGE_COLUMNS);
}

function imageX(column: number): number {
  return (column + BEDROCK_SIZE) * TILE_SIZE;
}

function cutBlocks(tile: Sprite): Sprite[] {
  return Array.from({ length: BLOCKS_PER_SIDE * BLOCKS_PER_SIDE }, (_, i) =>
    tile.crop((i % BLOCKS_PER_SIDE) * LIGHT_BLOCK, Math.floor(i / BLOCKS_PER_SIDE) * LIGHT_BLOCK, LIGHT_BLOCK, LIGHT_BLOCK),
  );
}

function pickVariant(random: Random): number {
  const total = DIRT_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  let rest = random.next() * total;
  for (const [variant, weight] of DIRT_WEIGHTS.entries()) {
    rest -= weight;
    if (rest < 0) return variant;
  }
  return 0;
}
