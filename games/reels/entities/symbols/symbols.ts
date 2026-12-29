import { obol } from './catalog/obol.ts';
import { moth } from './catalog/moth.ts';
import { lily } from './catalog/lily.ts';
import { digger } from './catalog/digger.ts';
import { raven } from './catalog/raven.ts';
import { drowned } from './catalog/drowned.ts';
import { oar } from './catalog/oar.ts';
import { whirlpool } from './catalog/whirlpool.ts';
import { candle, candle1, candle2, candle3, candle4 } from './catalog/candle.ts';
import { moon } from './catalog/moon.ts';
import { reaper } from './catalog/reaper.ts';
import { scales } from './catalog/scales.ts';
import { hound } from './catalog/hound.ts';
import { grave } from './catalog/grave.ts';
import { ghost } from './catalog/ghost.ts';
import { mourner } from './catalog/mourner.ts';
import { urn } from './catalog/urn.ts';
import { scribe } from './catalog/scribe.ts';
import type { SymbolDefinition, SymbolId, SymbolInfo, SymbolRules, SymbolTag } from './definition.ts';

/** Все символы. Правила здесь без артефактов; в партии действуют `Run.rules`. */
export const SYMBOLS: Readonly<Record<SymbolId, SymbolDefinition>> = {
  obol,
  moth,
  lily,
  digger,
  raven,
  drowned,
  oar,
  whirlpool,
  candle,
  candle4,
  candle3,
  candle2,
  candle1,
  moon,
  reaper,
  scales,
  hound,
  grave,
  ghost,
  mourner,
  urn,
  scribe,
};

/** Сколько нижних рядов под водой: те, где платит утопленник (с приливом их больше). */
export function waterRows({ drowned }: SymbolRules): number {
  return drowned.bonus?.kind === 'bottomRow' ? (drowned.bonus.rows ?? 1) : 0;
}

/** Вода и небо следуют из прибавки, поэтому новый символ с такой прибавкой получит тег сам. */
export function symbolTags({ isLiving, bonus }: SymbolInfo): SymbolTag[] {
  const tags: SymbolTag[] = [];
  if (isLiving) tags.push('living');
  if (bonus?.kind === 'bottomRow' || bonus?.kind === 'bottomRowShifts') tags.push('water');
  const isBetterInSky = bonus?.kind === 'perOnField' && bonus.topRowAmount !== undefined;
  if (bonus?.kind === 'topRow' || isBetterInSky) tags.push('sky');
  return tags;
}
