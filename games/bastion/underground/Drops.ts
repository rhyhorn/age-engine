import type { FrameBuffer, Point } from 'age';
import type { View } from '../defense/View.ts';
import type { Resources } from '../resources.ts';
import { fall, type FallingBody } from './falling.ts';
import type { ItemKind, ResourceKind } from './Inventory.ts';
import { MINE_LEFT, MINE_TOP, TILE_SIZE } from './layout.ts';
import type { Mine } from './Mine.ts';

/** С такого расстояния между серединами игрок дотягивается до предмета. */
const REACH = 16;

export interface Drop extends FallingBody {
  readonly kind: ItemKind;
}

/** Выпавшие из кубов ресурсы: падают на дно хода и лежат, пока их не подцепят. */
export class Drops {
  private items: Drop[] = [];

  /** Ресурс выпадает из середины куба. */
  add(kind: ResourceKind, column: number, row: number): void {
    this.items.push({ kind, x: (column + 0.5) * TILE_SIZE, y: (row + 0.5) * TILE_SIZE, fallSpeed: 0 });
  }

  /** Вернуть отцепленный предмет: он упадёт на дно хода там, где его бросили. */
  putBack(item: Drop): void {
    this.items.push(item);
  }

  update(mine: Mine): void {
    for (const item of this.items) fall(item, mine);
  }

  /** Есть ли что взять из точки. */
  hasNear(point: Point): boolean {
    return this.items.some((item) => isInReach(item, point));
  }

  /** Забрать всё, до чего можно дотянуться из точки. */
  takeNear(point: Point): Drop[] {
    const taken = this.items.filter((item) => isInReach(item, point));
    this.items = this.items.filter((item) => !taken.includes(item));
    return taken;
  }

  draw(screen: FrameBuffer, view: View, { itemIcons }: Resources): void {
    for (const { kind, x, y } of this.items) {
      const position = view.camera.toScreen({ x: MINE_LEFT + x, y: MINE_TOP + y });
      screen.drawSpriteCentered(itemIcons[kind], position.x, position.y);
    }
  }
}

/** Дотягивается ли игрок из точки до предмета. */
export function isInReach(item: Point, { x, y }: Point): boolean {
  const dx = item.x - x;
  const dy = item.y - y;
  return dx * dx + dy * dy <= REACH * REACH;
}
