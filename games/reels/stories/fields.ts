import { Random } from 'age';
import { Run } from '../rules/Run.ts';
import { generateMap } from '../rules/RunMap.ts';
import type { Cell, Field } from '../rules/SlotMachine.ts';
import type { SymbolId } from '../entities/symbols/definition.ts';

/** Символы для рисунка поля; '.' — пусто. */
export type FieldLegend = Readonly<Record<string, SymbolId>>;

/**
 * Партия, в которой барабаны только что встали. `rows` — поле, как оно выглядит: строка на ряд.
 * Без сдвигов (`shifts: 0`) автомат считает выплату сразу.
 */
export function stoppedRun(rows: readonly string[], legend: FieldLegend, { shifts }: { readonly shifts: number }): Run {
  const random = new Random(1);
  const field = toField(rows, legend);
  return new Run(random, {
    inventory: field.flat().filter((cell) => cell !== null),
    artifacts: [],
    shifts,
    arrived: 0,
    map: generateMap(random),
    path: [],
    stage: { index: 0, coins: 0, spins: 1, offer: null, field, isRewarding: false, artifactOffer: null },
  });
}

/** Автомат хранит поле по барабанам, а рисунок удобнее читать по рядам. */
function toField(rows: readonly string[], legend: FieldLegend): Field {
  return [...rows[0]!].map((_, reel) => rows.map((row) => toCell(row[reel]!, legend)));
}

function toCell(char: string, legend: FieldLegend): Cell {
  if (char === '.') return null;
  const symbol = legend[char];
  if (!symbol) throw new Error(`Нет символа для '${char}'`);
  return symbol;
}
