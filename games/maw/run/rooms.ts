import { slideLeft, type Scene, type SceneManager } from 'age';
import type { Resources } from '../resources.ts';
import type { Run } from './run.ts';
import { DungeonScene } from '../dungeon/DungeonScene.ts';
import { EndScene } from '../end/EndScene.ts';
import { ShopScene } from '../shop/ShopScene.ts';
import { ToothScene } from '../teeth/ToothScene.ts';
import { UpgradeScene } from '../upgrade/UpgradeScene.ts';

export type RoomKind = 'dungeon' | 'upgrade' | 'tooth' | 'shop';

/** Каждый такой по счёту уровень — комната улучшения, а не бой. */
const UPGRADE_ROOM_EVERY = 2;
/** Каждый такой по счёту уровень вместо улучшения — комната зубов. */
const TOOTH_ROOM_EVERY = 4;
/** Уровни-магазины. Пока второй, чтобы попробовать магазин пораньше. */
const SHOP_ROOM_LEVELS: readonly number[] = [2];

/**
 * Комната уровня, как в прототипе: уровни из `SHOP_ROOM_LEVELS` — магазины, каждый 4-й —
 * комната зубов, остальные чётные — улучшение, нечётные — бой.
 */
export function getRoomKind(level: number): RoomKind {
  if (SHOP_ROOM_LEVELS.includes(level)) return 'shop';
  if (level % TOOTH_ROOM_EVERY === 0) return 'tooth';
  return level % UPGRADE_ROOM_EVERY === 0 ? 'upgrade' : 'dungeon';
}

/** Сцена комнаты текущего уровня. */
export function createRoomScene(resources: Resources, run: Run): Scene {
  switch (getRoomKind(run.level)) {
    case 'upgrade':
      return new UpgradeScene(resources, run);
    case 'shop':
      return new ShopScene(resources, run);
    case 'tooth':
      return new ToothScene(resources, run);
    case 'dungeon':
      return new DungeonScene(resources, run);
  }
}

/** Забег проигран: экран поражения. */
export function goToDefeat(scenes: SceneManager, resources: Resources, run: Run): void {
  scenes.switchTo(new EndScene(resources, run, 'defeat'));
}

/** Уйти из комнаты: с последнего уровня — победа, иначе следующая комната въезжает справа. */
export function goToNextRoom(scenes: SceneManager, resources: Resources, run: Run): void {
  if (run.isFinalLevel) {
    scenes.switchTo(new EndScene(resources, run, 'victory'), slideLeft());
    return;
  }
  run.level++;
  scenes.switchTo(createRoomScene(resources, run), slideLeft());
}
