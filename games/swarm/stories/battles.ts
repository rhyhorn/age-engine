import { Random } from 'age';
import { Battle } from '../rules/battle.ts';
import { BattleScene } from '../scenes/battle/BattleScene.ts';
import type { CardKind } from '../entities/card.ts';
import { Deck } from '../rules/deck.ts';
import { createEnemy, type Enemy } from '../rules/enemy.ts';
import type { EnemyKind } from '../entities/enemyTypes.ts';
import { COLUMNS, ROWS, type Cell } from '../rules/grid.ts';
import type { Resources } from '../resources.ts';
import { newRun } from '../rules/run.ts';

const SHIP = 'S';
const ENEMIES: Readonly<Record<string, EnemyKind>> = { B: 'bug', G: 'gunner' };

interface BattleOptions {
  /** Поле, как оно выглядит: строка на ряд. S — мех, B — жук, G — стрелок, '.' — пусто. */
  readonly field: readonly string[];
  readonly fear?: number;
  /** Какая карта первой лежит в руке, под курсором; не названа — любая. */
  readonly firstCard?: CardKind;
}

/** Настоящий бой со стартовой колодой, в котором враги и мех стоят так, как нарисовано. */
export function battleOn(resources: Resources, { field, fear = 0, firstCard }: BattleOptions): BattleScene {
  const { ship, enemies } = parseField(field);
  const battle = new Battle(new Random(1));
  battle.ship = ship;
  battle.enemies.splice(0, battle.enemies.length, ...enemies);
  battle.fear = fear;
  return new BattleScene(resources, newRun(), firstCard ? seedWithFirstCard(firstCard) : 1, battle);
}

function parseField(rows: readonly string[]): { readonly ship: Cell; readonly enemies: readonly Enemy[] } {
  if (rows.length !== ROWS || rows.some((row) => row.length !== COLUMNS)) throw new Error(`Поле должно быть ${COLUMNS}×${ROWS}`);
  let ship: Cell | null = null;
  const enemies: Enemy[] = [];
  rows.forEach((line, row) => {
    [...line].forEach((char, column) => {
      if (char === '.') return;
      const cell = { column, row };
      if (char === SHIP) {
        ship = cell;
        return;
      }
      const kind = ENEMIES[char];
      if (!kind) throw new Error(`Нет врага для '${char}'`);
      enemies.push(createEnemy(kind, cell));
    });
  });
  if (!ship) throw new Error('На поле нет меха');
  return { ship, enemies };
}

/** Руку раздаёт зерно боя, поэтому подбирается зерно, а не карты: рука остаётся возможной в игре. */
function seedWithFirstCard(kind: CardKind): number {
  const { deck } = newRun();
  for (let seed = 1; seed <= 1000; seed++) {
    const dealt = new Deck(deck, new Random(seed));
    dealt.drawHand();
    if (dealt.hand[0]?.kind === kind) return seed;
  }
  throw new Error(`Карта '${kind}' не приходит первой: её нет в стартовой колоде`);
}
