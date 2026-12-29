export type PickupType = 'apple' | 'chest';

/** Что предмет даёт герою, когда тот входит в клетку. */
export type PickupEffect =
  | { readonly kind: 'heal'; readonly amount: number }
  /** Случайное количество золота от `min` до `max` включительно. */
  | { readonly kind: 'gold'; readonly min: number; readonly max: number };

export const PICKUP_EFFECTS: Record<PickupType, PickupEffect> = {
  apple: { kind: 'heal', amount: 1 },
  chest: { kind: 'gold', min: 3, max: 6 },
};

/** Предметами заполняются все клетки, где нет опасностей. */
export const PICKUP_SPAWN: readonly { type: PickupType; weight: number }[] = [
  { type: 'apple', weight: 3 },
  { type: 'chest', weight: 1 },
];
