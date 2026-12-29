import { Random, randomSeed, type Scene } from 'age';
import { Run } from '../rules/Run.ts';
import type { Resources } from '../resources.ts';
import { MachineScene } from './machine/MachineScene.ts';
import { MapScene } from './map/MapScene.ts';
import { PackScene } from './pack/PackScene.ts';

/** Экран, на котором сейчас партия: автомат в точке, укладка рюкзака или карта. */
export function sceneFor(resources: Resources, run: Run): Scene {
  if (run.stage) return new MachineScene(resources, run);
  return run.loot ? new PackScene(resources, run) : new MapScene(resources, run);
}

/** Новая партия: прежнее сохранение уже стёрто или его не было. */
export function newRunScene(resources: Resources): Scene {
  return sceneFor(resources, new Run(new Random(randomSeed()), null));
}
