import type { CardDef, CardInstance } from '../entities/cards/types.ts';

/** Сколько карт помещается в стек ударов над героем. */
export const ATTACK_STACK_SIZE = 3;
/** Сколько карт помещается в стек ударов над врагом. */
export const ENEMY_STACK_SIZE = 1;

/** Карты бойца: рука и стек ударов. */
export class Deck {
  readonly hand: CardInstance[];
  readonly stack: CardInstance[] = [];
  readonly stackSize: number;

  constructor(cards: readonly CardDef[], stackSize = ATTACK_STACK_SIZE) {
    this.hand = cards.map((def, uid) => ({ uid, def }));
    this.stackSize = stackSize;
  }

  get isStackFull(): boolean {
    return this.stack.length >= this.stackSize;
  }

  /** Переложить карту из руки в конец стека. Возвращает false, если стек полон. */
  moveToStack(handIndex: number): boolean {
    if (this.isStackFull) return false;
    const [card] = this.hand.splice(handIndex, 1);
    if (!card) return false;
    this.stack.push(card);
    return true;
  }

  /** Вернуть все карты стека в конец руки. Возвращает false, если стек был пуст. */
  returnStackToHand(): boolean {
    if (this.stack.length === 0) return false;
    this.hand.push(...this.stack);
    this.stack.length = 0;
    return true;
  }
}
