import type { AttackKind } from '../entities/enemies.ts';
import { STARTING_INVENTORY_SIZE, STARTING_ITEMS, type ItemType } from '../entities/items.ts';

/** Герой забега: здоровье, две атаки, золото и инвентарь. */
export class Hero {
  maxHealth = 5;
  health = this.maxHealth;
  /** Физическая атака. */
  attack = 2;
  /** Магическая атака. */
  magic = 1;
  gold = 0;
  /** Каждый доход золота умножается на него плюс бонус зубов; 1 — как есть. */
  goldMultiplier = 1;
  /** Сколько слотов инвентаря доступно, до `MAX_INVENTORY_SIZE`. */
  inventorySize = STARTING_INVENTORY_SIZE;
  /**
   * Предметы по слотам, null — пустой слот. Использованный предмет оставляет слот пустым,
   * остальные не сдвигаются.
   */
  readonly inventory: (ItemType | null)[] = [...STARTING_ITEMS];

  get isDead(): boolean {
    return this.health === 0;
  }

  /** Предмет в слоте или null, если слот пуст или за пределами инвентаря. */
  itemAt(slot: number): ItemType | null {
    return this.inventory[slot] ?? null;
  }

  /** Первый пустой слот среди доступных, или undefined, если все заняты. */
  freeSlot(): number | undefined {
    for (let slot = 0; slot < this.inventorySize; slot++) {
      if (this.itemAt(slot) === null) return slot;
    }
    return undefined;
  }

  /** Положить предмет в первый пустой слот. Возвращает слот или undefined, если места нет. */
  addItem(item: ItemType): number | undefined {
    const slot = this.freeSlot();
    if (slot === undefined) return undefined;
    while (this.inventory.length <= slot) this.inventory.push(null);
    this.inventory[slot] = item;
    return slot;
  }

  /** Потратить золото. Если его не хватает, ничего не происходит. */
  spendGold(amount: number): void {
    if (amount > 0 && amount <= this.gold) this.gold -= amount;
  }

  removeItem(slot: number): void {
    if (slot < this.inventory.length) this.inventory[slot] = null;
  }

  /** Поднять физическую или магическую атаку на `amount`. */
  raiseAttack(kind: AttackKind, amount: number): void {
    if (amount > 0) this[kind] += amount;
  }

  /** Здоровье не опускается ниже 0. */
  takeDamage(amount: number): void {
    if (amount > 0) this.health = Math.max(0, this.health - amount);
  }

  /** Здоровье не поднимается выше `maxHealth`. */
  heal(amount: number): void {
    if (amount > 0) this.health = Math.min(this.maxHealth, this.health + amount);
  }

  /** Прибавить `amount` × (`goldMultiplier` + `multiplierBonus`) золота. */
  addGold(amount: number, multiplierBonus = 0): void {
    if (amount > 0) this.gold += amount * Math.max(0, this.goldMultiplier + multiplierBonus);
  }
}
