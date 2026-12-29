import type { Scene, SceneManager } from 'age';
import { BattleScene } from './battle/BattleScene.ts';
import type { Resources } from '../resources.ts';
import { RewardScene } from './reward/RewardScene.ts';
import { newRun, type Run } from '../rules/run.ts';

/**
 * Переходы между экранами забега — единственное место, которое знает все сцены. Зерно каждого
 * экрана даёт вызывающий: от момента нажатия, как при старте игры.
 */

export function battleScene(resources: Resources, run: Run, seed: number): Scene {
  return new BattleScene(resources, run, seed);
}

/** Бой выигран: выбор награды. */
export function goToReward(scenes: SceneManager, resources: Resources, run: Run, seed: number): void {
  scenes.switchTo(new RewardScene(resources, run, seed));
}

/** Награда взята или бой начинается: следующий бой забега. */
export function goToBattle(scenes: SceneManager, resources: Resources, run: Run, seed: number): void {
  scenes.switchTo(battleScene(resources, run, seed));
}

/** Бой проигран: забег заново со стартовой колодой. */
export function restartRun(scenes: SceneManager, resources: Resources, seed: number): void {
  goToBattle(scenes, resources, newRun(), seed);
}
