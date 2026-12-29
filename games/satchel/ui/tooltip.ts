import {
  blink,
  clamp,
  drawCorners,
  drawPanel,
  drawText,
  LINE_HEIGHT,
  measureText,
  type CornersStyle,
  type FrameBuffer,
  type PanelStyle,
  type RichText,
} from 'age';
import { SYMBOL_RARITY } from '../entities/symbols/rarity.ts';
import { SYMBOL_IDS, SYMBOLS, symbolTags, type SymbolBonus, type SymbolId, type SymbolInfo, type SymbolRules, type SymbolTag } from '../entities/symbols/symbols.ts';
import { CURSOR, HINT, OUTLINE, REEL_BORDER, TOOLTIP } from '../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { markup } from './markup.ts';
import { BADGE_HEIGHT, badgesWidth, drawTagBadges } from './tagBadge.ts';

const PADDING = 6;
const GAP = 2;
/** Отступ подсказки от боков поля: справа там полоса прокрутки инвентаря. */
const SIDE_MARGIN = 6;
const TOOLTIP_STYLE: PanelStyle = { borders: [OUTLINE, REEL_BORDER], fill: TOOLTIP };
const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 7, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;
/** Отступ плашки тега от описания. */
const BADGE_GAP = 1;

export interface SymbolDescription {
  readonly lines: readonly RichText[];
  readonly tags: readonly SymbolTag[];
}

/**
 * Курсор на клетке с символом и подсказка о нём (`describeSymbol`). (x, y) — левый верхний угол клетки.
 * Уголки курсора то прижаты к клетке, то отодвинуты на пиксель; сама клетка неподвижна.
 */
export function drawSelectedSymbol(
  screen: FrameBuffer,
  x: number,
  y: number,
  description: SymbolDescription,
  tick: number,
): void {
  const offset = blink(tick, CURSOR_PULSE_TICKS) ? 0 : 1;
  drawCorners(screen, x - offset, y - offset, CELL_WIDTH + offset * 2, CELL_HEIGHT + offset * 2, CURSOR_STYLE);
  drawTooltip(screen, x, y, description);
}

/** Название и строки о том, что приносит символ в этой партии. Готовится заранее, а не на каждом кадре. */
export function describeSymbol(symbol: SymbolId, rules: SymbolRules): SymbolDescription {
  const pulled = SYMBOL_IDS.filter((id) => rules[id].sinksBeside === symbol);
  const pulls = pulled.map((id) => `Pulls adjacent ${nameOf(id)} down`);
  const lines = [nameOf(symbol), ...describeEffects(rules[symbol]), ...pulls].map(markup);
  return { lines, tags: symbolTags(rules[symbol]) };
}

function nameOf(symbol: SymbolId): string {
  const color = SYMBOL_RARITY[symbol] === 'rare' ? 'rare' : 'symbol';
  return `{${color}:${SYMBOLS[symbol].name}}`;
}

function describeEffects({ payout, bonus, burning, buried, leaves, places, burnsNeighbour, sinksBeside, converts }: SymbolInfo): string[] {
  const lines = payout > 0 ? [`{coins:+${payout}} when counted`] : [];
  if (bonus) lines.push(...describeBonus(bonus));
  if (leaves) lines.push('Then {loss:leaves} until the next stop');
  if (sinksBeside) lines.push(`{gain:Sinks} there next to ${nameOf(sinksBeside)}`);
  if (places) {
    lines.push(`{gain:Adds} an adjacent ${nameOf(places.symbol)}`);
    lines.push(`over a ${nameOf(places.replaces)} or in an empty cell`);
  }
  if (converts) {
    const { into, amount, limit, onlyInWater } = converts;
    lines.push(`{loss:Turns} ${limit === 1 ? 'one ' : ''}adjacent {living:LIVING}${onlyInWater ? ' in water' : ''}`);
    lines.push(`into ${nameOf(into)}${amount > 0 ? ` for {coins:+${amount}}` : ''}`);
  }
  if (burnsNeighbour) {
    lines.push(`{loss:Burns} adjacent ${nameOf(burnsNeighbour.symbol)} for {coins:+${burnsNeighbour.amount}}`);
  }
  if (buried) {
    lines.push(`${nameOf('digger')} digs up`, `{coins:+${buried.coins}} or a ${nameOf(buried.symbol)}`);
  }
  if (burning) {
    const { spinsLeft, everySpins } = burning;
    if (everySpins) return [...lines, `{loss:Burns down} every {spins:${everySpins}nd spin}`];
    lines.push(`{loss:Burns out} after {spins:${spinsLeft} ${spinsLeft === 1 ? 'spin' : 'spins'}}`);
  }
  return lines;
}

function describeBonus(bonus: SymbolBonus): string[] {
  const gain = `{coins:+${bonus.amount}}`;
  switch (bonus.kind) {
    case 'bottomRow':
      return [`${gain} ${describeRows(bonus.rows)}`];
    case 'topRow':
      return [`${gain} in the top row`];
    case 'bottomRowShifts':
      return [`{gain:+${bonus.amount} ${bonus.amount === 1 ? 'shift' : 'shifts'}} ${describeRows(bonus.rows)}`];
    case 'perShiftedReel':
      return [`${gain} per reel you turned`];
    case 'perRemoved':
      return [`${gain} per symbol removed`, 'in this count'];
    case 'perBetween':
      return [`${gain} per symbol between the ends`, `if another ${nameOf('chain')} is in the row`];
    case 'perKind':
      return [`${gain} per kind of symbol on reels`];
    case 'withoutLiving': {
      const line = `${gain} if no adjacent {living:LIVING}`;
      return bonus.ignoresOwnKind ? [line, `except ${nameOf('raven')}`] : [line];
    }
    case 'perOnField': {
      const names = bonus.symbols.map(nameOf);
      // Три названия в одну строку с остальным не помещаются.
      if (names.length > 2) return [`${gain} per ${names.slice(0, -1).join(', ')}`, `or ${names.at(-1)} on reels`];
      const lines = [`${gain} per ${names.join(' or ')} on reels`];
      if (bonus.topRowAmount !== undefined) lines.push(`{coins:+${bonus.topRowAmount}} each in the top row`);
      return lines;
    }
    case 'perNeighbour': {
      if (bonus.neighbour === 'any') return [`${gain} per adjacent symbol`];
      const name = nameOf(bonus.neighbour);
      const lines = [bonus.diagonal ? `${gain} per ${name} all around` : `${gain} per adjacent ${name}`];
      if (bonus.consumes) lines.push(`{loss:Buries} ${name}, digs up ${nameOf('grave')}`);
      return lines;
    }
  }
}

function describeRows(rows = 1): string {
  return rows === 1 ? 'in the bottom row' : `in ${rows} bottom rows`;
}

/** Подсказка под клеткой, а если снизу не помещается в поле — над ней. */
function drawTooltip(screen: FrameBuffer, x: number, y: number, { lines, tags }: SymbolDescription): void {
  const textHeight = LINE_HEIGHT * lines.length;
  const hasTags = tags.length > 0;
  const width = Math.max(...lines.map((line) => measureText(line).width), badgesWidth(tags)) + PADDING * 2;
  const height = textHeight + (hasTags ? BADGE_GAP + BADGE_HEIGHT : 0) + PADDING * 2;

  const below = y + CELL_HEIGHT + GAP;
  const fitsBelow = below + height <= FIELD_Y + FIELD_HEIGHT;
  const top = fitsBelow ? below : y - GAP - height;
  const centered = Math.floor(x + (CELL_WIDTH - width) / 2);
  const left = clamp(centered, FIELD_X + SIDE_MARGIN, FIELD_X + FIELD_WIDTH - width - SIDE_MARGIN);

  drawPanel(screen, left, top, width, height, TOOLTIP_STYLE);
  lines.forEach((line, index) => {
    drawText(screen, left + PADDING, top + PADDING + LINE_HEIGHT * index, line, HINT);
  });
  if (hasTags) drawTagBadges(screen, left + PADDING, top + PADDING + textHeight + BADGE_GAP, tags);
}
