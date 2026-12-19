import type { BaseHealth } from '../defense/BaseHealth.ts';
import type { Inventory } from '../underground/Inventory.ts';

/** Сколько прочности возвращает один ремонт. */
export const REPAIR_AMOUNT = 25;
/** Цена одного ремонта в золоте; она не растёт. */
export const REPAIR_COST = 2;

/** Купить ремонт; если база цела или не хватает золота, ничего не происходит. */
export function buyRepair(base: BaseHealth, inventory: Inventory): void {
  if (!base.isFull && inventory.spend('gold', REPAIR_COST)) base.repair(REPAIR_AMOUNT);
}
