import { clamp } from 'age';
import type { EnemyCard } from '../entities/card.ts';
import { DiceSlots } from './DiceSlots.ts';

/** Слабее этого оранжевые кубики врага не сделают. */
const MIN_ATTACK = 1;

/** Враг в бою: карта, оставшаяся атака и слоты здоровья. */
export class Enemy {
  readonly card: EnemyCard;
  readonly health: DiceSlots;
  /** Атака с учётом ослабления; держится до гибели врага. */
  attack: number;

  constructor(card: EnemyCard) {
    this.card = card;
    this.health = new DiceSlots(card.health);
    this.attack = card.attack;
  }

  get canWeaken(): boolean {
    return this.attack > MIN_ATTACK;
  }

  weaken(amount: number): void {
    this.attack = clamp(this.attack - amount, MIN_ATTACK, this.attack);
  }

  /** Погибает, когда закрыты все слоты здоровья. */
  get isDefeated(): boolean {
    return this.health.isFull;
  }
}
