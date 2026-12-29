import { DANGER_ROWS, ROWS, type Cell } from './grid.ts';
import { ENEMY_TYPES, type EnemyKind, type EnemyType } from '../entities/enemyTypes.ts';

/** Враг на поле: вид и то, что меняется в бою. */
export interface Enemy {
  readonly kind: EnemyKind;
  cell: Cell;
  health: number;
}

export function createEnemy(kind: EnemyKind, cell: Cell): Enemy {
  return { kind, cell, health: ENEMY_TYPES[kind].health };
}

export function enemyType(enemy: Enemy): EnemyType {
  return ENEMY_TYPES[enemy.kind];
}

/** Враг в опасной зоне — нижних `DANGER_ROWS` рядах. */
export function isInDanger(enemy: Enemy): boolean {
  return enemy.cell.row >= ROWS - DANGER_ROWS;
}

/** Подробное описание врага для блока описания. */
export function enemyDescription(enemy: Enemy): string {
  const { fear, shoots } = enemyType(enemy);
  const zone = isInDanger(enemy)
    ? `IN THE RED ZONE. ADDS ${fear} FEAR IF IT SURVIVES YOUR TURN.`
    : `STEPS 1 CELL DOWN EACH TURN. ADDS ${fear} FEAR FROM THE RED ZONE.`;
  const shot = shoots ? ' SHOOTS DOWN BEFORE MOVING IF NO ENEMY IS IN THE WAY. A HIT ADDS A DAMAGE CARD.' : '';
  return `HEALTH ${enemy.health}. ${zone}${shot}`;
}
