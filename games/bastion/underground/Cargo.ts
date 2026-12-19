import type { FrameBuffer, Point } from 'age';
import type { View } from '../defense/View.ts';
import { ROPE } from '../palette.ts';
import type { Resources } from '../resources.ts';
import type { Drop } from './Drops.ts';
import { fall } from './falling.ts';
import type { Inventory, ItemKind } from './Inventory.ts';
import { ENTRY, MINE_LEFT, MINE_TOP, SHAFT, TILE_SIZE } from './layout.ts';
import type { Mine } from './Mine.ts';

/** Длина троса ближнего предмета; у каждого следующего он длиннее, чтобы предметы не слипались. */
const ROPE_LENGTH = 12;
const ROPE_LENGTH_STEP = 8;
/** Больше, чем скорость улучшенного игрока и TAUT_FALL_SPEED вместе, иначе трос растягивался бы. */
const PULL_SPEED = 4;
/** Быстрее груз на натянутом тросе не падает. */
const TAUT_FALL_SPEED = 1;
const DELIVERY_SPEED = 3;
/** Вес предмета в долях веса игрока: чем он больше, тем сильнее груз замедляет. */
const ITEM_WEIGHT = 0.15;
/** С таким шагом проверяется, не проходит ли трос через землю. */
const SIGHT_STEP = 2;

/** За стеной цоколя вверху шахты, в координатах сетки кубов: здесь груз попадает на базу. */
const BASE_HATCH: Point = { x: ENTRY.x, y: SHAFT.top - MINE_TOP + 4 };

interface TowedItem {
  readonly body: Drop;
  /** Точки, через которые идёт трос, от предмета к игроку: за углом он огибает землю. */
  path: Point[];
}

interface DeliveredItem {
  readonly body: Drop;
  readonly path: Point[];
}

/** Груз: предметы на тросах за игроком и те, что уже поднимаются на базу. */
export class Cargo {
  private readonly mine: Mine;
  private readonly inventory: Inventory;
  /** В том порядке, в каком их подцепили: первый — на самом коротком тросе. */
  private towed: TowedItem[] = [];
  private delivered: DeliveredItem[] = [];
  private isCoreStored = false;

  constructor(mine: Mine, inventory: Inventory) {
    this.mine = mine;
    this.inventory = inventory;
  }

  /** Доставлено ли на базу ядро артефакта. */
  get hasDeliveredCore(): boolean {
    return this.isCoreStored;
  }

  /** Во сколько раз груз замедляет игрока: 1 — груза нет. Каждый следующий предмет замедляет слабее, до нуля скорость не падает. */
  get speedFactor(): number {
    return 1 / (1 + this.towed.length * ITEM_WEIGHT);
  }

  /** Подцепить предмет к игроку, который сейчас в точке `player`. */
  attach(body: Drop, player: Point): void {
    this.towed.push({ body, path: [player] });
  }

  /** Игрок переместился в точку `player`: тросы тянутся за ним. */
  follow(player: Point): void {
    for (const item of this.towed) {
      const end = item.path[item.path.length - 1]!;
      if (end.x !== player.x || end.y !== player.y) item.path.push(player);
    }
  }

  /** Отцепить предмет, который взяли раньше всех; остальные подтягиваются на его место. null — груза нет. */
  releaseFirst(): Drop | null {
    return this.towed.shift()?.body ?? null;
  }

  /** Отправить весь груз на базу. Счёт пополнится, когда он долетит. */
  deliver(): void {
    for (const { body, path } of this.towed) this.delivered.push({ body, path: [...path, ENTRY, BASE_HATCH] });
    this.towed = [];
  }

  update(): void {
    for (const [index, item] of this.towed.entries()) {
      const ropeLength = ROPE_LENGTH + index * ROPE_LENGTH_STEP;
      this.sink(item);
      this.straighten(item);
      const excess = pathLength(item.body, item.path) - ropeLength;
      if (excess <= 0) continue;
      advance(item.body, item.path, Math.min(excess, PULL_SPEED));
      item.body.fallSpeed = Math.min(item.body.fallSpeed, TAUT_FALL_SPEED);
    }

    for (const { body, path } of this.delivered) {
      advance(body, path, DELIVERY_SPEED);
      if (path.length === 0) this.store(body.kind);
    }
    this.delivered = this.delivered.filter(({ path }) => path.length > 0);
  }

  draw(screen: FrameBuffer, view: View, { itemIcons }: Resources): void {
    for (const { body, path } of this.towed) {
      let from: Point = body;
      for (const to of path) {
        drawRope(screen, view, from, to);
        from = to;
      }
    }
    for (const { body } of [...this.towed, ...this.delivered]) {
      const { x, y } = toScreen(view, body);
      screen.drawSpriteCentered(itemIcons[body.kind], x, y);
    }
  }

  private store(kind: ItemKind): void {
    if (kind === 'core') this.isCoreStored = true;
    else this.inventory.add(kind);
  }

  /** Груз провисает, но не ниже угла, за который зацепился трос: иначе трос прошёл бы сквозь землю. */
  private sink({ body, path }: TowedItem): void {
    const { y } = body;
    fall(body, this.mine);
    if (this.isClear(body, path[0]!)) return;
    body.y = y;
    body.fallSpeed = 0;
  }

  /** Убрать изгибы троса, которые больше не нужны, чтобы обогнуть землю. */
  private straighten(item: TowedItem): void {
    const end = item.path[item.path.length - 1]!;
    if (this.isClear(item.body, end)) {
      item.path = [end];
      return;
    }
    while (item.path.length > 1 && this.isClear(item.body, item.path[1]!)) item.path.shift();
  }

  /** Нет ли земли на прямой между точками. */
  private isClear(from: Point, to: Point): boolean {
    const steps = Math.ceil(distance(from, to) / SIGHT_STEP);
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      if (this.mine.isSolid(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) return false;
    }
    return true;
  }
}

/** Продвинуть предмет по пути на `length`; пройденные точки из пути убираются. */
function advance(body: Drop, path: Point[], length: number): void {
  let rest = length;
  while (path.length > 0) {
    const next = path[0]!;
    const toNext = distance(body, next);
    if (toNext > rest) {
      body.x += ((next.x - body.x) * rest) / toNext;
      body.y += ((next.y - body.y) * rest) / toNext;
      return;
    }
    body.x = next.x;
    body.y = next.y;
    rest -= toNext;
    path.shift();
  }
}

function pathLength(start: Point, path: readonly Point[]): number {
  let length = 0;
  let from = start;
  for (const to of path) {
    length += distance(from, to);
    from = to;
  }
  return length;
}

function distance(a: Point, b: Point): number {
  return Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
}

function drawRope(screen: FrameBuffer, view: View, from: Point, to: Point): void {
  const start = toScreen(view, from);
  const end = toScreen(view, to);
  const steps = Math.ceil(Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y)));
  for (let i = 0; i < steps; i++) {
    const x = start.x + ((end.x - start.x) * i) / steps;
    const y = start.y + ((end.y - start.y) * i) / steps;
    screen.fillRect(Math.round(x), Math.round(y), 1, 1, ROPE);
  }
}

function toScreen(view: View, { x, y }: Point): Point {
  return view.camera.toScreen({ x: MINE_LEFT + x, y: MINE_TOP + y });
}
