import type { Random } from 'age';

/** Физическая (`attack`) или магическая (`magic`) атака. */
export type AttackKind = 'attack' | 'magic';

export type EnemyType = 'rat' | 'shifter' | 'brute' | 'shark' | 'lizard';

/** Поведение врага после каждого хода игрока. */
type EnemyBehavior = 'switchAttackEachTurn';

export interface Enemy {
  readonly type: EnemyType;
  readonly attack: number;
  readonly magic: number;
  /** Атака, которой враг бьёт сейчас. Может меняться по ходу игры. */
  activeAttack: AttackKind;
}

interface EnemyTypeConfig {
  readonly attack: number;
  readonly magic: number;
  /** `random` — каждый враг этого типа начинает со случайной атаки. */
  readonly startAttack: AttackKind | 'random';
  /** Применяются по порядку после каждого хода игрока. */
  readonly behaviors: readonly EnemyBehavior[];
}

export const ENEMY_TYPES: Record<EnemyType, EnemyTypeConfig> = {
  rat: { attack: 3, magic: 0, startAttack: 'attack', behaviors: [] },
  /** Каждый ход меняет атаку: физическая ⇄ магическая. */
  shifter: { attack: 3, magic: 1, startAttack: 'random', behaviors: ['switchAttackEachTurn'] },
  /** Сильный, но встречается реже. */
  brute: { attack: 4, magic: 0, startAttack: 'attack', behaviors: [] },
  /** Свежего героя убивает с одного удара, встречается редко. */
  shark: { attack: 7, magic: 0, startAttack: 'attack', behaviors: [] },
  /** Не переживёт никто, но встречается очень редко. */
  lizard: { attack: 20, magic: 0, startAttack: 'attack', behaviors: [] },
};

/**
 * Сколько опасностей (врагов и ловушек) в каждом ряду нового уровня и как часто какой тип.
 * Веса общие с ловушками (`TRAP_SPAWN_WEIGHTS`).
 */
export const ENEMY_SPAWN = {
  perRow: { min: 1, max: 3 },
  types: [
    { type: 'rat', weight: 2 },
    { type: 'shifter', weight: 2 },
    { type: 'brute', weight: 1 },
    { type: 'shark', weight: 1 },
    { type: 'lizard', weight: 0.5 },
  ],
} as const satisfies {
  perRow: { min: number; max: number };
  types: readonly { type: EnemyType; weight: number }[];
};

export function createEnemy(type: EnemyType, random: Random): Enemy {
  const { attack, magic, startAttack } = ENEMY_TYPES[type];
  const activeAttack =
    startAttack === 'random' ? (random.next() < 0.5 ? 'attack' : 'magic') : startAttack;
  return { type, attack, magic, activeAttack };
}

/** Атака, которой враг бьёт сейчас, и её сила. */
export function getActiveAttack(enemy: Enemy): { kind: AttackKind; value: number } {
  return { kind: enemy.activeAttack, value: enemy[enemy.activeAttack] };
}

/** Враг реагирует на ход игрока. */
export function advanceEnemy(enemy: Enemy): void {
  for (const behavior of ENEMY_TYPES[enemy.type].behaviors) {
    if (behavior === 'switchAttackEachTurn') {
      enemy.activeAttack = enemy.activeAttack === 'attack' ? 'magic' : 'attack';
    }
  }
}
