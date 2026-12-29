import type { Battle } from './Battle.ts';
import type { BattleEvent } from './events.ts';
import type { Fighter } from '../entities/fighters/fighter.ts';
import type { Lane } from './lane.ts';
import type { CardDef, Effect } from '../entities/cards/types.ts';

/** Разыграть карту от имени source. Работает одинаково для героя и врагов. */
export function playCard(battle: Battle, source: Fighter, card: CardDef): BattleEvent[] {
  return card.effects.flatMap((effect) => resolveEffect(battle, source, effect));
}

function resolveEffect(battle: Battle, source: Fighter, effect: Effect): BattleEvent[] {
  switch (effect.kind) {
    case 'hit':
      return battle.attack(source, targetCells(battle.lane, source, effect), effect.damage, 'blade');
    case 'shot':
      return battle.attack(source, targetCells(battle.lane, source, effect), effect.damage, 'arrow');
    case 'move':
      return battle.moveBy(source, effect.cells);
    case 'turn':
      return battle.turn(source);
    case 'guard':
      return battle.guard(source, effect.amount);
  }
}

/**
 * Клетки, которые заденет эффект, если разыграть его сейчас. Считается без
 * изменения боя — пригодится для подсветки клеток и намерений врага.
 */
export function targetCells(lane: Lane, source: Fighter, effect: Effect): number[] {
  switch (effect.kind) {
    case 'hit':
      return effect.offsets.map((offset) => source.cell + offset * source.facing).filter((cell) => lane.contains(cell));
    case 'shot':
      for (let cell = source.cell + source.facing; lane.contains(cell); cell += source.facing) {
        if (lane.fighterAt(cell)) return [cell];
      }
      return [];
    case 'move':
    case 'turn':
    case 'guard':
      return [];
  }
}

/** Число на карте: сила главного эффекта. null — у карты нет числа. */
export function cardValue(card: CardDef): number | null {
  const [effect] = card.effects;
  switch (effect?.kind) {
    case 'hit':
    case 'shot':
      return effect.damage;
    case 'move':
      return Math.abs(effect.cells);
    case 'guard':
      return effect.amount;
    default:
      return null;
  }
}
