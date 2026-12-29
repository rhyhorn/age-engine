import type { Random } from 'age';
import type { SymbolId } from './symbols/symbols.ts';

export type ItemRarity = 'common' | 'rare';

export interface ItemInfo {
  readonly name: string;
  readonly rarity: ItemRarity;
  /** Фигура по рядам сверху вниз; null — клетки нет. Не шире трёх клеток и не выше двух: иначе не поместится в добычу. */
  readonly shape: readonly (readonly (SymbolId | null)[])[];
}

const COMMON = {
  purse: { name: 'PURSE', shape: [['obol', 'obol', 'obol'], ['obol', 'obol', null]] },
  jar: { name: 'MOTH JAR', shape: [['moth', 'moth'], ['moth', null]] },
  bouquet: { name: 'BOUQUET', shape: [['lily', 'lily', 'lily']] },
  nightGarden: { name: 'NIGHT GARDEN', shape: [['moth', 'lily', 'moth']] },
  wreath: { name: 'WREATH', shape: [['lily', 'moth'], ['moth', 'lily']] },
  toll: { name: 'TOLL', shape: [['obol', 'digger', 'obol']] },
  shovel: { name: 'OLD SHOVEL', shape: [['grave', 'digger', 'grave']] },
  plot: { name: 'BURIAL PLOT', shape: [['grave', 'grave']] },
  feather: { name: 'FEATHER', shape: [['raven']] },
  nest: { name: 'NEST', shape: [['raven', 'raven', null], [null, 'raven', null]] },
  wreck: { name: 'WRECK', shape: [['oar', 'drowned', 'oar']] },
  net: { name: 'FISHING NET', shape: [['drowned', 'drowned']] },
  maelstrom: { name: 'MAELSTROM', shape: [['drowned', 'whirlpool', 'drowned']] },
  oars: { name: 'SPARE OARS', shape: [['oar', 'oar']] },
  lantern: { name: 'LANTERN', shape: [['moth', 'candle2', 'moth']] },
  altar: { name: 'ALTAR', shape: [['candle2', 'candle2'], ['lily', 'lily']] },
  chain: { name: 'CHAIN', shape: [['chain', 'obol', 'chain']] },
  shackle: { name: 'SHACKLE', shape: [['chain', 'lily']] },
  veil: { name: 'VEIL', shape: [['lily', 'mourner', 'lily']] },
} as const satisfies Record<string, Omit<ItemInfo, 'rarity'>>;

const RARE = {
  moonPond: { name: 'MOON POND', shape: [['lily', 'moon', 'lily']] },
  scythe: { name: 'SCYTHE', shape: [['reaper', 'moth'], ['moth', null]] },
  scales: { name: 'SCALES', shape: [['obol', 'scales', 'obol']] },
  collar: { name: 'COLLAR', shape: [['hound']] },
  ashes: { name: 'ASHES', shape: [['urn', 'candle2']] },
  ledger: { name: 'LEDGER', shape: [['scribe', 'raven']] },
} as const satisfies Record<string, Omit<ItemInfo, 'rarity'>>;

export type ItemId = keyof typeof COMMON | keyof typeof RARE;

const COMMON_IDS = Object.keys(COMMON) as ItemId[];
const RARE_IDS = Object.keys(RARE) as ItemId[];
export const ITEM_IDS: readonly ItemId[] = [...COMMON_IDS, ...RARE_IDS];

/** Предмет — несколько символов, сложенных фигурой. */
export const ITEMS = Object.fromEntries([
  ...Object.entries(COMMON).map(([id, item]) => [id, { ...item, rarity: 'common' }]),
  ...Object.entries(RARE).map(([id, item]) => [id, { ...item, rarity: 'rare' }]),
]) as Readonly<Record<ItemId, ItemInfo>>;

/** С каким шансом (в процентах) каждое место в добыче займёт редкий предмет. */
const RARE_CHANCE = 20;

/** Разные предметы в добычу; `excluded` не предлагаются. */
export function rollItems(random: Random, count: number, excluded: readonly ItemId[] = []): ItemId[] {
  const items: ItemId[] = [];
  while (items.length < count) {
    const pool = random.int(1, 100) <= RARE_CHANCE ? RARE_IDS : COMMON_IDS;
    const available = pool.filter((id) => !items.includes(id) && !excluded.includes(id));
    items.push(available[random.int(0, available.length - 1)]!);
  }
  return items;
}
