/**
 * Виды врагов — всё, чем они различаются. Новый враг: строка здесь, сколько их в бою — в
 * `encounter.ts`, картинки — `ENEMY_ART` в art/generate.mjs (листы `<вид>.png` и
 * `<вид>Death.png` подхватываются сами).
 */
export interface EnemyType {
  /** Заголовок в блоке описания. */
  readonly name: string;
  readonly health: number;
  /** Сколько страха добавляет, пережив ход игрока в опасной зоне. */
  readonly fear: number;
  /** Перед ходом врагов стреляет вниз по своему столбцу; попадание кладёт в сброс DAMAGE. */
  readonly shoots: boolean;
}

export const ENEMY_TYPES = {
  /** Только спускается. */
  bug: { name: 'BUG', health: 1, fear: 1, shoots: false },
  gunner: { name: 'GUNNER', health: 1, fear: 1, shoots: true },
} as const satisfies Record<string, EnemyType>;

export type EnemyKind = keyof typeof ENEMY_TYPES;

export const ENEMY_KINDS = Object.keys(ENEMY_TYPES) as EnemyKind[];
