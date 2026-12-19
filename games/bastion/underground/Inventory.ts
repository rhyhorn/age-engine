/** Что можно добыть под землёй. */
export type ResourceKind = 'gold';

/** Что игрок может тянуть на базу: ресурсы и ядро артефакта. */
export type ItemKind = ResourceKind | 'core';

/** Собранные ресурсы. */
export class Inventory {
  private readonly amounts: Record<ResourceKind, number> = { gold: 0 };

  amount(kind: ResourceKind): number {
    return this.amounts[kind];
  }

  add(kind: ResourceKind): void {
    this.amounts[kind]++;
  }

  /** Потратить; если ресурса не хватает, ничего не списывается и ответ — false. */
  spend(kind: ResourceKind, amount: number): boolean {
    if (this.amounts[kind] < amount) return false;
    this.amounts[kind] -= amount;
    return true;
  }
}
