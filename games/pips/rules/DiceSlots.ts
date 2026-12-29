import type { CardSlot, CardSlots } from '../entities/card.ts';
import type { Die } from '../entities/dice.ts';

function accepts({ kind, value }: CardSlot, dieValue: number): boolean {
  switch (kind) {
    case 'exact':
      return dieValue === value;
    case 'atLeast':
      return dieValue >= value;
    case 'atMost':
      return dieValue <= value;
    case 'sum':
      return true;
  }
}

/** Слоты на карте в бою: какие закрыты кубиками и сколько осталось в остальных. */
export class DiceSlots {
  private readonly slots: CardSlots;
  private readonly covered = new Map<number, Die>();
  /** Сколько осталось в каждом слоте `sum`; у остальных значение не меняется. */
  private remaining: number[];

  constructor(slots: CardSlots) {
    this.slots = slots;
    this.remaining = slots.map(({ value }) => value);
  }

  get count(): number {
    return this.slots.length;
  }

  get isFull(): boolean {
    return this.covered.size === this.slots.length;
  }

  kindAt(slot: number): CardSlot['kind'] {
    return this.slots[slot]!.kind;
  }

  /** Кубик, закрывший слот; null — слот свободен. */
  dieAt(slot: number): Die | null {
    return this.covered.get(slot) ?? null;
  }

  remainingAt(slot: number): number {
    return this.remaining[slot]!;
  }

  /** Свободные слоты, которые принимают кубик с этим значением. */
  slotsFor(value: number): number[] {
    return this.slots.flatMap((slot, index) => (accepts(slot, value) && !this.covered.has(index) ? [index] : []));
  }

  /** Положить кубик в слот: он закрывает слот или, если на остаток `sum` его не хватает, уменьшает этот остаток. */
  put(slot: number, die: Die): void {
    if (this.covered.has(slot)) throw new Error(`DiceSlots: слот ${slot} уже закрыт`);
    if (this.kindAt(slot) === 'sum' && die.value < this.remainingAt(slot)) {
      this.remaining[slot] = this.remainingAt(slot) - die.value;
    } else {
      this.covered.set(slot, die);
    }
  }

  /** Освободить все слоты и вернуть им начальные значения. */
  clear(): void {
    this.covered.clear();
    this.remaining = this.slots.map(({ value }) => value);
  }
}
