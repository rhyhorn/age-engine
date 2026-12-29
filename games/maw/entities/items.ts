export type ItemType = 'potion' | 'spear' | 'bomb' | 'whirlwind' | 'arrow';

/** Что делает предмет. Использованный предмет пропадает из инвентаря. */
export type ItemEffect =
  /** Лечит на `amount`, но только раненого героя. */
  | { readonly kind: 'heal'; readonly amount: number }
  /** Убивает случайного врага на поле; если врагов нет, просто тратится. */
  | { readonly kind: 'killRandomEnemy' }
  /** Убивает по случайному врагу в каждом ряду, где они есть. Засчитывается одним ходом. */
  | { readonly kind: 'killEnemyPerRow' }
  /** Убивает всех врагов в ряду, который выберет игрок. Засчитывается одним ходом. */
  | { readonly kind: 'killRowEnemies' }
  /** Убивает врага, которого выберет игрок, при любой его атаке. */
  | { readonly kind: 'killChosenEnemy' };

export interface ItemConfig {
  /** Название под инвентарём — не длиннее 9 символов, шире панель не вмещает. */
  readonly name: string;
  /**
   * Что делает предмет — в магазине одной строкой (до 31 символа), в подсказке — до 4 строк по
   * 9 символов с переносом по словам.
   */
  readonly description: string;
  readonly effect: ItemEffect;
  /** Цена в магазине. */
  readonly price: number;
}

export const ITEMS: Record<ItemType, ItemConfig> = {
  potion: {
    name: 'POTION',
    description: 'HEALS 1 HEALTH',
    effect: { kind: 'heal', amount: 1 },
    price: 3,
  },
  spear: {
    name: 'SPEAR',
    description: 'KILLS A RANDOM ENEMY',
    effect: { kind: 'killRandomEnemy' },
    price: 5,
  },
  bomb: {
    name: 'BOMB',
    description: 'KILLS ONE ENEMY IN EACH ROW',
    effect: { kind: 'killEnemyPerRow' },
    price: 7,
  },
  whirlwind: {
    name: 'WHIRLWIND',
    description: 'SWEEPS A ROW OF ENEMIES',
    effect: { kind: 'killRowEnemies' },
    price: 6,
  },
  arrow: {
    name: 'ARROW',
    description: 'KILLS THE ENEMY YOU CHOOSE',
    effect: { kind: 'killChosenEnemy' },
    price: 4,
  },
};

/** Во что игрок целится предметом: в ряд с врагами (вихрь) или во врага (стрела). */
export type ItemAim = 'row' | 'enemy';

/** Во что предмет нужно нацелить, или null, если он срабатывает сразу. */
export function getItemAim(item: ItemType): ItemAim | null {
  const { kind } = ITEMS[item].effect;
  if (kind === 'killRowEnemies') return 'row';
  if (kind === 'killChosenEnemy') return 'enemy';
  return null;
}

/** Больше слотов инвентаря у героя не бывает. */
export const MAX_INVENTORY_SIZE = 6;
export const STARTING_INVENTORY_SIZE = 4;
/** Стартовые предметы, как в прототипе: зелье, копьё и, чтобы попробовать прицел, вихрь и стрела. */
export const STARTING_ITEMS: readonly ItemType[] = ['potion', 'spear', 'whirlwind', 'arrow'];
