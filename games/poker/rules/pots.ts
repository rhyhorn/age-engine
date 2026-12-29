/** Банк и места, которые могут его выиграть. Основной банк — первый, дальше побочные. */
export interface Pot {
  readonly amount: number;
  readonly eligible: readonly number[];
}

/**
 * Разбить вложения раздачи на основной и побочные банки. Уровни — вложения
 * не сбросивших игроков: олл-ин на меньшую сумму претендует только на ту
 * часть каждого вложения, что не больше его собственного.
 */
export function buildPots(contributions: readonly number[], folded: readonly boolean[]): Pot[] {
  const contenders = contributions.map((_, seat) => seat).filter((seat) => !folded[seat] && contributions[seat]! > 0);
  const levels = [...new Set(contenders.map((seat) => contributions[seat]!))].sort((a, b) => a - b);
  const pots: Pot[] = [];
  let previous = 0;
  levels.forEach((level, i) => {
    // Вложения выше последнего уровня (сбросившего, который поставил больше всех оставшихся) — в последний банк.
    const cap = i === levels.length - 1 ? Infinity : level;
    const amount = contributions.reduce((sum, paid) => sum + Math.max(0, Math.min(paid, cap) - previous), 0);
    const eligible = contenders.filter((seat) => contributions[seat]! >= level);
    const last = pots.at(-1);
    // Соседние банки с теми же претендентами — один банк.
    if (last && last.eligible.length === eligible.length) {
      pots[pots.length - 1] = { amount: last.amount + amount, eligible };
    } else {
      pots.push({ amount, eligible });
    }
    previous = level;
  });
  return pots;
}
