import { Random } from 'age';
import { Hero } from '../hero/hero.ts';
import type { Modifiers } from '../teeth/modifiers.ts';
import { createStartingMouth, getTeethGoldMultiplier, getTeethModifiers, type ToothSlot } from '../teeth/teeth.ts';

export const FIRST_LEVEL = 1;
/** Выход с этого уровня — победа. */
export const FINAL_LEVEL = 10;

/** Забег: герой, его зубы, генератор случайных чисел и номер уровня. Переходит из комнаты в комнату. */
export class Run {
  readonly hero = new Hero();
  readonly random = new Random(Math.floor(Math.random() * 2 ** 32));
  /**
   * Рот героя: `TOOTH_SLOT_COUNT` слотов, верхняя челюсть первой. Из зубов складываются
   * модификаторы шансов и бонус к множителю золота.
   */
  readonly mouth: ToothSlot[] = createStartingMouth(this.random);
  level = FIRST_LEVEL;

  /** Модификаторы шансов от зубов во рту. */
  get modifiers(): Modifiers {
    return getTeethModifiers(this.mouth);
  }

  /** Сколько зубы прибавляют к множителю золота героя. */
  get goldMultiplierBonus(): number {
    return getTeethGoldMultiplier(this.mouth);
  }

  /** Множитель золота сейчас: базовый у героя плюс бонус зубов. */
  get goldMultiplier(): number {
    return this.hero.goldMultiplier + this.goldMultiplierBonus;
  }

  get isFinalLevel(): boolean {
    return this.level >= FINAL_LEVEL;
  }
}
