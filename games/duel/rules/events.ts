import type { Fighter } from '../entities/fighters/fighter.ts';

/** Чем нанесён удар: клинок — разрез по клеткам, стрела — летит от стрелка к цели. */
export type Weapon = 'blade' | 'arrow';

/**
 * Что произошло в бою. Battle меняет состояние сразу до конечного и
 * возвращает события по порядку — сцена проигрывает их как анимации.
 */
export type BattleEvent =
  | { readonly type: 'moved'; readonly fighter: Fighter; readonly from: number; readonly to: number }
  | { readonly type: 'turned'; readonly fighter: Fighter }
  | { readonly type: 'attacked'; readonly fighter: Fighter; readonly weapon: Weapon; readonly cells: readonly number[] }
  | { readonly type: 'damaged'; readonly fighter: Fighter; readonly amount: number; readonly blocked: number }
  | { readonly type: 'guarded'; readonly fighter: Fighter; readonly amount: number }
  | { readonly type: 'died'; readonly fighter: Fighter }
  | { readonly type: 'turnEnded'; readonly turn: number }
  | { readonly type: 'waveStarted'; readonly wave: number; readonly waveCount: number }
  | { readonly type: 'spawned'; readonly fighter: Fighter };
