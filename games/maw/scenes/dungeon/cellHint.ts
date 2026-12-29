import { wrapText } from 'age';
import type { Dungeon } from '../../rules/dungeon.ts';
import { ENEMY_TYPES, getActiveAttack, type EnemyType } from '../../entities/enemies.ts';
import type { HintLine } from '../../ui/hintPanel.ts';
import { PICKUP_EFFECTS, type PickupType } from '../../entities/pickups.ts';
import { TRAP_DAMAGE, type TrapType } from '../../entities/traps.ts';

/** Строка подсказки вмещает 13 символов мелкого шрифта. */
const MAX_CHARS = 13;

const ENEMY_NAMES: Record<EnemyType, string> = {
  rat: 'RAT',
  shifter: 'SHIFTER',
  brute: 'BRUTE',
  shark: 'SHARK',
  lizard: 'LIZARD',
};

/** Особенности врагов — то, чего не видно по значку на клетке. */
const BEHAVIOR_TEXT: Record<string, string> = {
  switchAttackEachTurn: 'SWAPS ATTACK EACH TURN',
};

const PICKUP_NAMES: Record<PickupType, string> = { apple: 'APPLE', chest: 'CHEST' };
const TRAP_NAMES: Record<TrapType, string> = { spikes: 'SPIKES' };

/**
 * Подсказка клетки поля: что в ней и чем это обернётся для героя. Клетка героя описывает его
 * самого, пустая — ничего (null).
 */
export function cellHint(dungeon: Dungeon, index: number): HintLine[] | null {
  const { hero } = dungeon;
  if (dungeon.board.playerIndex === index) {
    return [
      { left: 'YOU', color: 'gold' },
      { left: 'PHYSICAL', right: String(hero.attack), color: 'light' },
      { left: 'MAGIC', right: String(hero.magic), color: 'light' },
    ];
  }

  const enemy = dungeon.enemies.get(index);
  if (enemy) {
    const { kind, value } = getActiveAttack(enemy);
    const outcome = dungeon.cellOutcome(index);
    const lines: HintLine[] = [
      { left: ENEMY_NAMES[enemy.type], color: 'light' },
      { left: kind === 'attack' ? 'PHYSICAL' : 'MAGIC', right: String(value), color: 'light' },
    ];
    if (outcome.kind === 'death') lines.push({ left: 'KILLS YOU', color: 'red' });
    else if (outcome.kind === 'damage') lines.push({ left: 'DAMAGE', right: `-${outcome.damage}`, color: 'red' });
    else lines.push({ left: 'NO DAMAGE', color: 'gold' });
    for (const behavior of ENEMY_TYPES[enemy.type].behaviors) {
      for (const line of wrapText(BEHAVIOR_TEXT[behavior] ?? '', MAX_CHARS)) lines.push({ left: line, color: 'dim' });
    }
    return lines;
  }

  const pickup = dungeon.pickups.get(index);
  if (pickup) {
    const effect = PICKUP_EFFECTS[pickup];
    const detail: HintLine =
      effect.kind === 'heal'
        ? { left: 'HEALS', right: `+${effect.amount}`, color: 'gold' }
        : { left: 'GOLD', right: `${effect.min}-${effect.max} X${dungeon.goldMultiplier}`, color: 'gold' };
    return [{ left: PICKUP_NAMES[pickup], color: 'light' }, detail];
  }

  const trap = dungeon.traps.get(index);
  if (trap) {
    return [
      { left: TRAP_NAMES[trap], color: 'light' },
      { left: 'DAMAGE', right: `-${TRAP_DAMAGE[trap]}`, color: 'red' },
      { left: 'NEVER GO AWAY', color: 'dim' },
    ];
  }
  return null;
}
