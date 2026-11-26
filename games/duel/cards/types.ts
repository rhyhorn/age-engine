/** Порядок совпадает с кадрами в assets/sprites/card_icons.png. */
export const CARD_ICONS = ['sword', 'dash', 'guard', 'bow'] as const;

export type CardIcon = (typeof CARD_ICONS)[number];

/**
 * Элементарное действие карты. Новая карта — комбинация существующих
 * эффектов в catalog.ts; новая механика — новый вид здесь и ветка в effects.ts.
 */
export type Effect =
  /** Удар по клеткам; offsets — смещения от бойца по направлению взгляда (1 — соседняя впереди). */
  | { readonly kind: 'hit'; readonly offsets: readonly number[]; readonly damage: number }
  /** Выстрел в первого бойца впереди на любой дистанции. */
  | { readonly kind: 'shot'; readonly damage: number }
  /** Сдвиг по взгляду (отрицательный — назад), до первой занятой клетки. */
  | { readonly kind: 'move'; readonly cells: number }
  | { readonly kind: 'turn' }
  | { readonly kind: 'guard'; readonly amount: number };

/** Описание карты — общее для всех её копий. */
export interface CardDef {
  readonly id: string;
  readonly name: string;
  readonly icon: CardIcon;
  /** Эффекты применяются по порядку. */
  readonly effects: readonly Effect[];
}

/** Конкретная карта в колоде. Две копии одной карты — разные экземпляры. */
export interface CardInstance {
  readonly uid: number;
  readonly def: CardDef;
}
