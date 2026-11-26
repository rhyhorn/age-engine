import type { Fighter } from './fighter.ts';

/**
 * Что произошло в бою. Battle меняет состояние сразу до конечного и
 * возвращает события по порядку — сцена проигрывает их как анимации.
 */
export type BattleEvent =
  | { readonly type: 'moved'; readonly fighter: Fighter; readonly from: number; readonly to: number }
  | { readonly type: 'turned'; readonly fighter: Fighter }
  | { readonly type: 'attacked'; readonly fighter: Fighter; readonly cells: readonly number[] }
  | { readonly type: 'damaged'; readonly fighter: Fighter; readonly amount: number; readonly blocked: number }
  | { readonly type: 'guarded'; readonly fighter: Fighter; readonly amount: number }
  | { readonly type: 'died'; readonly fighter: Fighter }
  | { readonly type: 'turnEnded'; readonly turn: number };
