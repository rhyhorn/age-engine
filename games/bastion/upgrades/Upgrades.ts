import { clamp } from 'age';
import type { Inventory } from '../underground/Inventory.ts';

export type UpgradeKind = 'cannonSpeed' | 'laserDamage' | 'playerSpeed' | 'digSpeed';
export type UpgradeStatus = 'open' | 'available' | 'locked';

/** Прибавка на каждой ступени, в процентах от исходного значения. */
export const UPGRADE_BONUSES: Record<UpgradeKind, readonly number[]> = {
  cannonSpeed: [25, 50, 75],
  laserDamage: [25, 50, 75],
  playerSpeed: [25, 50, 75],
  digSpeed: [25, 50, 75],
};

/** Цена каждой ступени в золоте, одинаковая для всех видов. */
export const UPGRADE_COSTS: readonly number[] = [1, 3, 5];

/** Открытые улучшения. Ступени каждого вида открываются строго по порядку. */
export class Upgrades {
  /** Сколько ступеней каждого вида открыто. */
  private readonly levels: Record<UpgradeKind, number> = { cannonSpeed: 0, laserDamage: 0, playerSpeed: 0, digSpeed: 0 };

  /** Во сколько раз улучшено исходное значение. */
  factor(kind: UpgradeKind): number {
    const bonus = UPGRADE_BONUSES[kind][this.levels[kind] - 1] ?? 0;
    return 1 + bonus / 100;
  }

  /** Ступень, которую можно открыть сейчас; если открыты все — последняя. */
  nextStep(kind: UpgradeKind): number {
    return clamp(this.levels[kind], 0, UPGRADE_BONUSES[kind].length - 1);
  }

  status(kind: UpgradeKind, step: number): UpgradeStatus {
    if (step < this.levels[kind]) return 'open';
    return step === this.levels[kind] ? 'available' : 'locked';
  }

  /** Купить ступень; если она недоступна, уже открыта или не хватает золота, ничего не происходит. */
  buy(kind: UpgradeKind, step: number, inventory: Inventory): void {
    if (this.status(kind, step) !== 'available') return;
    if (inventory.spend('gold', UPGRADE_COSTS[step]!)) this.levels[kind]++;
  }
}
