import type { Random } from 'age';
import type { Hero } from '../hero/hero.ts';
import { ITEMS, type ItemType } from '../items/items.ts';

/** Сколько предметов предлагает магазин. Предметы могут повторяться. */
export const SHOP_OFFER_COUNT = 5;

const ITEM_TYPES = Object.keys(ITEMS) as ItemType[];

/** Можно ли купить предложение, а если нет — почему. */
export type OfferStatus = 'available' | 'sold' | 'tooExpensive' | 'noRoom';

/** Магазин одного визита: случайные предложения и что из них уже куплено. */
export class Shop {
  readonly offers: readonly ItemType[];
  private readonly sold = new Set<number>();

  constructor(random: Random) {
    this.offers = Array.from({ length: SHOP_OFFER_COUNT }, () => random.pick(ITEM_TYPES));
  }

  status(offer: number, hero: Hero): OfferStatus {
    const item = this.offers[offer];
    if (item === undefined || this.sold.has(offer)) return 'sold';
    if (hero.gold < ITEMS[item].price) return 'tooExpensive';
    if (hero.freeSlot() === undefined) return 'noRoom';
    return 'available';
  }

  /**
   * Купить предложение: цена уходит из копилки, предмет — в первый свободный слот инвентаря.
   * Возвращает этот слот или undefined, если купить нельзя.
   */
  buy(offer: number, hero: Hero): number | undefined {
    if (this.status(offer, hero) !== 'available') return undefined;
    const item = this.offers[offer]!;
    hero.spendGold(ITEMS[item].price);
    const slot = hero.addItem(item);
    this.sold.add(offer);
    return slot;
  }
}
