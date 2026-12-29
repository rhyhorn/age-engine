export type TrapType = 'spikes';

/**
 * Урон ловушки — одинаковый при любой атаке героя. Ловушки не исчезают: уйдя с них, игрок может
 * попасть на них снова.
 */
export const TRAP_DAMAGE: Record<TrapType, number> = {
  spikes: 1,
};

/** Ловушки в одном пуле с врагами (`ENEMY_SPAWN`): веса — относительно весов врагов. */
export const TRAP_SPAWN: readonly { type: TrapType; weight: number }[] = [
  { type: 'spikes', weight: 1 },
];
