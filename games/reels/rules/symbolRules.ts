import type { ArtifactId } from '../entities/artifacts/artifacts.ts';
import { SYMBOL_IDS, type SymbolBonus, type SymbolId, type SymbolInfo, type SymbolRules } from '../entities/symbols/definition.ts';
import { SYMBOLS } from '../entities/symbols/symbols.ts';

/** Правила символов с поправкой на артефакты партии. `charonHand` меняет не символы, а цену сдвигов — см. `Run`. */
export function symbolRules(artifacts: readonly ArtifactId[]): SymbolRules {
  const rules: Record<SymbolId, SymbolInfo> = { ...SYMBOLS };
  for (const symbol of SYMBOL_IDS) {
    const { bonus, burning, buried } = SYMBOLS[symbol];
    rules[symbol] = {
      ...SYMBOLS[symbol],
      ...(bonus && { bonus: changeBonus(symbol, bonus, artifacts) }),
      ...(burning && artifacts.includes('longWick') && { burning: { ...burning, everySpins: 2 } }),
      ...(buried && artifacts.includes('kindSpade') && { buried: { ...buried, coins: buried.coins * 2 } }),
    };
  }
  return rules;
}

function changeBonus(symbol: SymbolId, bonus: SymbolBonus, artifacts: readonly ArtifactId[]): SymbolBonus {
  switch (bonus.kind) {
    case 'bottomRow':
    case 'bottomRowShifts':
      return artifacts.includes('tide') ? { ...bonus, rows: 2 } : bonus;
    case 'withoutLiving':
      return symbol === 'raven' && artifacts.includes('scarecrow') ? { ...bonus, ignoresOwnKind: true } : bonus;
    case 'perNeighbour':
      if (symbol === 'moth' && artifacts.includes('fullMoon')) return { ...bonus, diagonal: true };
      if (symbol === 'digger' && artifacts.includes('kindSpade')) return { ...bonus, amount: bonus.amount * 2 };
      return bonus;
    default:
      return bonus;
  }
}
