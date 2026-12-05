import type { Random } from 'age';
import type { Card } from './card.ts';

/** Сколько карт добирается в руку. */
export const HAND_SIZE = 5;
/** Сколько карт может лежать в руке: под столько мест рассчитана полоса руки. */
export const HAND_LIMIT = 8;

/** Колода игрока: добор, рука и сброс. */
export class Deck {
  private readonly drawPile: Card[];
  private readonly handCards: Card[] = [];
  private readonly discardPile: Card[] = [];
  private readonly random: Random;

  constructor(cards: readonly Card[], random: Random) {
    this.random = random;
    this.drawPile = random.shuffle([...cards]);
  }

  get hand(): readonly Card[] {
    return this.handCards;
  }

  /** Карты добора в порядке добора: последняя придёт в руку первой. */
  get drawCards(): readonly Card[] {
    return this.drawPile;
  }

  /** Карты сброса в порядке, в котором они туда ушли. */
  get discardCards(): readonly Card[] {
    return this.discardPile;
  }

  get drawCount(): number {
    return this.drawPile.length;
  }

  get discardCount(): number {
    return this.discardPile.length;
  }

  /** Добрать руку до `HAND_SIZE`. Когда добор кончается, в него замешивается сброс. */
  drawHand(): void {
    while (this.handCards.length < HAND_SIZE) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) return;
        this.drawPile.push(...this.random.shuffle(this.discardPile.splice(0)));
      }
      this.handCards.push(this.drawPile.pop()!);
    }
  }

  /** Конец хода: все карты из руки уходят в сброс. */
  discardHand(): void {
    this.discardPile.push(...this.handCards.splice(0));
  }

  /** Сыграть карту из руки: она уходит в сброс. */
  play(index: number): Card {
    const [card] = this.handCards.splice(index, 1);
    if (!card) throw new Error(`В руке нет карты ${index}`);
    this.discardPile.push(card);
    return card;
  }
}
