import { DPAD, wrap, type Random } from 'age';
import type { MachineState } from './savedGame.ts';
import { waterRows, type SymbolId, type SymbolRules } from '../entities/symbols/symbols.ts';

export const REEL_COUNT = 5;
export const ROW_COUNT = 4;

/** Соседние клетки по часовой стрелке, начиная сверху. */
const CLOCKWISE = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }];
const DIAGONALS = [-1, 1].flatMap((dx) => [-1, 1].map((dy) => ({ dx, dy })));

/** С какой прибавки символ стоит выгодно (`wellPlaced`). */
const GOOD_BONUS = 5;

/** Клетка барабана: символ или пусто. */
export type Cell = SymbolId | null;

/** Видимые клетки поля: по барабану, сверху вниз. */
export type Field = readonly (readonly Cell[])[];

export interface ReelStop {
  /** Лента барабана, замкнутая в кольцо. */
  readonly strip: readonly Cell[];
  /** Какая клетка полосы остановилась в верхнем ряду. */
  readonly position: number;
}

export interface CellPosition {
  readonly reel: number;
  readonly row: number;
}

export interface Payout extends CellPosition {
  /** Монеты символа вместе с прибавкой. */
  readonly amount: number;
  /** Сдвиги барабанов, которые принёс символ. */
  readonly shifts: number;
  /** Символ получил прибавку — за другие символы или за место. */
  readonly hasBonus: boolean;
  /** Символы, за которые дана прибавка: соседи или стоящие где угодно на поле. */
  readonly bonusFrom: readonly CellPosition[];
  /** Соседи, которых символ забрал: после подсчёта их нет ни на поле, ни на ленте. Могилы (`digs`) тоже здесь. */
  readonly taken: readonly CellPosition[];
  /** Могилы, которые символ раскапывает; входят в `taken`. Что в них, решается при подсчёте. */
  readonly digs: readonly CellPosition[];
  /** Что нашлось в раскопанных могилах; до подсчёта пусто. */
  readonly finds: readonly Find[];
  /** Куда символ положил новый (`SymbolInfo.places`); клетка входит в `bonusFrom`. */
  readonly placed: PlacedSymbol | null;
  /** Соседи, которых символ превратил, и в кого (`SymbolConverts`); клетки входят в `bonusFrom`. */
  readonly converted: readonly PlacedSymbol[];
}

/** Символ, который перед подсчётом опустится в ряд `to`; `causes` — соседи, которые его тянут. */
export interface SinkingSymbol extends CellPosition {
  readonly to: number;
  readonly causes: readonly CellPosition[];
}

export interface PlacedSymbol extends CellPosition {
  readonly symbol: SymbolId;
}

/** Символ, который при подсчёте уберёт или превратит сосед; `into` — в кого превратит, null — исчезнет. */
export interface Victim extends CellPosition {
  readonly into: SymbolId | null;
}

/** Символ, который стоит выгодно; `gain` — что он принесёт сверх обычного. */
export interface WellPlacedSymbol extends CellPosition {
  readonly gain: 'coins' | 'shifts';
}

/** Цепь, натянутая в ряду между барабанами `from` и `to`. */
export interface StretchedChain {
  readonly row: number;
  readonly from: number;
  readonly to: number;
}

/** Находка в могиле: монеты (они уже входят в `Payout.amount`) или символ на её месте. */
export interface Find extends CellPosition {
  readonly coins: number;
  readonly symbol: SymbolId | null;
}

/** Клетка полосы на `offset` ниже верхнего ряда остановившегося барабана. */
export function cellAt({ strip, position }: ReelStop, offset: number): Cell {
  return strip[(position + offset) % strip.length]!;
}

/** Соседи по горизонтали и вертикали (порядок — `CLOCKWISE`), в том числе за краем поля. */
function adjacentCells({ reel, row }: CellPosition): CellPosition[] {
  return CLOCKWISE.map(({ dx, dy }) => ({ reel: reel + dx, row: row + dy }));
}

/**
 * Правила автомата без графики: ленты барабанов, пуски и подсчёт. Пуск и подсчёт
 * разделены: между ними барабаны можно проворачивать (`shift`), выплата — за то, что вышло.
 */
export class SlotMachine {
  /** Ленты барабанов в этой точке: за пуски из них пропадают и в них появляются символы, рюкзак при этом прежний. */
  private strips: Cell[][];
  /** Какая клетка каждой ленты остановилась в верхнем ряду. */
  private positions: number[];
  /** Монеты, набранные за пуски этой точки карты. */
  coins: number;
  /** Сколько раз уже крутили. */
  spins: number;
  /** Пуск остановился, а выплата ещё не посчитана: можно проворачивать барабаны. */
  isArranging: boolean;
  /** Видимые клетки без учёта `offsets`: как барабаны остановились, а после подсчёта — как посчитаны. */
  private stopped: Field;
  /** На сколько клеток провёрнут каждый барабан после остановки; больше нуля — вниз. */
  private readonly offsets: number[] = Array<number>(REEL_COUNT).fill(0);
  /** Выплаты за поле как оно стоит: прогноз нужен на каждом кадре, а меняется только от проворота. */
  private forecastCache: readonly Payout[] | null = null;
  private readonly random: Random;
  private readonly rules: SymbolRules;
  /** Сколько пусков сделано в прошлых точках партии. */
  private readonly spinsBefore: number;

  constructor(random: Random, state: MachineState, rules: SymbolRules, spinsBefore: number) {
    this.random = random;
    this.rules = rules;
    this.spinsBefore = spinsBefore;
    this.coins = state.coins;
    this.spins = state.spins;
    this.strips = state.strips.map((strip) => [...strip]);
    this.positions = [...state.positions];
    this.isArranging = state.isArranging;
    this.stopped = this.visibleCells();
  }

  /**
   * Что сохранять, чтобы продолжить с этого места. Барабаны непосчитанного пуска сохраняются как
   * остановились: выход из игры его не перекрутит, а сдвиги до подсчёта ничего не стоят.
   */
  get state(): MachineState {
    const { coins, spins, strips, positions, isArranging } = this;
    return { coins, spins, strips, positions, isArranging };
  }

  /** Символы, которые сейчас на лентах. */
  get symbols(): SymbolId[] {
    return this.strips.flat().filter((cell) => cell !== null);
  }

  /** Видимые клетки вместе со сдвигами. */
  get field(): Field {
    return this.stopped.map((cells, reel) =>
      cells.map((_, row) => cells[wrap(row - this.offsets[reel]!, ROW_COUNT)]!),
    );
  }

  /**
   * Из какого ряда придёт символ на каждое место, когда поле будут считать: тонущие (`sinksBeside`) — на дно
   * барабана, остальные — вверх на освободившиеся места. Тех, кто уже лежит на дне, тонущий не вытесняет.
   */
  get sunkRows(): readonly (readonly number[])[] {
    const { field } = this;
    return field.map((cells, reel) => {
      const light: number[] = [];
      const heavy: number[] = [];
      for (let row = ROW_COUNT - 1; row >= 0; row--) {
        const symbol = cells[row];
        const canSink = symbol != null && this.rules[symbol].sinksBeside !== undefined;
        const isOnBottom = light.length === 0;
        if (canSink && (isOnBottom || this.sinkCauses(field, reel, row).length > 0)) heavy.unshift(row);
        else light.unshift(row);
      }
      return [...light, ...heavy];
    });
  }

  /** Кто утонет, если посчитать поле сейчас. */
  get sinking(): SinkingSymbol[] {
    const { field } = this;
    return this.sunkRows.flatMap((rows, reel) =>
      rows.flatMap((row, to) => (to > row ? [{ reel, row, to, causes: this.sinkCauses(field, reel, row) }] : [])),
    );
  }

  /** Кого уберут или превратят соседи, если посчитать поле сейчас. Клетки — до погружения, как их видит игрок. */
  get victims(): Victim[] {
    const { sunkRows, sunkField } = this;
    return this.forecast.flatMap(({ taken, placed, converted }) => {
      const isReplacing = placed !== null && sunkField[placed.reel]![placed.row] !== null;
      const removed = isReplacing ? [...taken, placed] : taken;
      return [
        ...removed.map(({ reel, row }) => ({ reel, row: sunkRows[reel]![row]!, into: null })),
        ...converted.map(({ reel, row, symbol }) => ({ reel, row: sunkRows[reel]![row]!, into: symbol })),
      ];
    });
  }

  /** Кто стоит выгодно, если посчитать поле сейчас. Клетки — до погружения, как их видит игрок. */
  get wellPlaced(): WellPlacedSymbol[] {
    const { sunkRows, sunkField } = this;
    return this.forecast.flatMap(({ reel, row, amount, shifts, digs }): WellPlacedSymbol[] => {
      const bonus = amount - this.rules[sunkField[reel]![row]!].payout;
      const cell = { reel, row: sunkRows[reel]![row]! };
      if (shifts > 0) return [{ ...cell, gain: 'shifts' }];
      // Что в могиле, неизвестно, но и золото, и призрак стоят того.
      return bonus >= GOOD_BONUS || digs.length > 0 ? [{ ...cell, gain: 'coins' }] : [];
    });
  }

  /** Цепи, которые принесут монеты, если посчитать поле сейчас. Концы, которые погружение ещё сведёт в один ряд, не показаны. */
  get chains(): StretchedChain[] {
    const { sunkRows, sunkField } = this;
    return this.forecast.flatMap(({ reel, row, bonusFrom }) => {
      if (this.rules[sunkField[reel]![row]!].bonus?.kind !== 'perBetween') return [];
      const to = bonusFrom.at(-1)!.reel;
      const visibleRow = sunkRows[reel]![row]!;
      return sunkRows[to]![row] === visibleRow ? [{ row: visibleRow, from: reel, to }] : [];
    });
  }

  private get forecast(): readonly Payout[] {
    return (this.forecastCache ??= this.countPayouts());
  }

  /** Поле, каким его посчитают: после погружения. */
  get sunkField(): Field {
    const { field } = this;
    return this.sunkRows.map((rows, reel) => rows.map((row) => field[reel]![row]!));
  }

  private sinkCauses(field: Field, reel: number, row: number): CellPosition[] {
    const symbol = field[reel]![row];
    const puller = symbol && this.rules[symbol].sinksBeside;
    if (!puller) return [];
    return adjacentCells({ reel, row }).filter((cell) => field[cell.reel]?.[cell.row] === puller);
  }

  /** Сколько барабанов сейчас стоит не так, как остановились. */
  get shiftedReels(): number {
    return this.offsets.filter((offset) => offset !== 0).length;
  }

  isShifted(reel: number): boolean {
    return this.offsets[reel] !== 0;
  }

  /**
   * Новые остановки. Каждая лента заново перемешивается: будь порядок постоянным, соседей по вертикали можно было бы
   * подобрать в рюкзаке и знать доход заранее. Выплата — потом, в `count`.
   */
  spin(): void {
    this.forecastCache = null;
    this.strips = this.strips.map((strip) => this.random.shuffle(closeStrip(strip)));
    this.positions = this.strips.map((strip) => this.random.int(0, strip.length - 1));
    this.spins++;
    this.offsets.fill(0);
    this.stopped = this.visibleCells();
    this.isArranging = true;
  }

  /** Провернуть остановившийся барабан на клетку: символы по кругу внутри видимых четырёх. */
  shift(reel: number, step: 1 | -1): void {
    this.forecastCache = null;
    this.offsets[reel] = wrap(this.offsets[reel]! + step, ROW_COUNT);
  }

  /** Посчитать пуск как он стоит сейчас: монеты за поле и перемены на лентах. */
  count(): Payout[] {
    this.forecastCache = null;
    const field = this.sunkField;
    const payouts = this.countPayouts().map((payout) => this.dig(field, payout));
    for (const { amount } of payouts) this.coins += amount;
    // Поле остаётся таким, каким его посчитали, но уже с тем, что подсчёт изменил: без забранных символов, с положенными и с подгоревшими свечами.
    const counted = this.burn(this.applyChanges(field, payouts));
    // Лента не запоминает ни проворота, ни погружения: каждый символ возвращается на своё место в ней.
    const indices = counted.map((cells, reel) => cells.map((_, row) => this.stripIndex(reel, row)));
    counted.forEach((cells, reel) => cells.forEach((cell, row) => (this.strips[reel]![indices[reel]![row]!] = cell)));
    this.stopped = counted;
    this.offsets.fill(0);
    this.isArranging = false;
    return payouts;
  }

  /** Сколько принесёт поле, если посчитать его сейчас; без находок в могилах — они неизвестны (`digsPreview`). */
  get preview(): number {
    return this.forecast.reduce((sum, { amount }) => sum + amount, 0);
  }

  /** Сколько сдвигов принесёт поле, если посчитать его сейчас. */
  get shiftsPreview(): number {
    return this.forecast.reduce((sum, { shifts }) => sum + shifts, 0);
  }

  /** Сколько могил будет раскопано, если посчитать поле сейчас. */
  get digsPreview(): number {
    return this.forecast.reduce((sum, { digs }) => sum + digs.length, 0);
  }

  /**
   * Выплаты за символы на поле, кроме нулевых, в порядке подсчёта: по рядам сверху вниз, но те, кто забирает
   * соседей, — позже, чтобы соседи успели принести своё, а кто получает за исчезнувших — последними.
   */
  countPayouts(): Payout[] {
    const payouts: Payout[] = [];
    const consumers: Payout[] = [];
    const converters: Payout[] = [];
    const paidLast: Payout[] = [];
    const field = this.sunkField;
    // Забранный сосед достаётся только одному: из этой копии он пропадает.
    const remaining = field.map((cells) => [...cells]);
    // А здесь появляются положенные символы, чтобы двое не выбрали одну пустую клетку.
    const filled = field.map((cells) => [...cells]);
    for (let row = 0; row < ROW_COUNT; row++) {
      field.forEach((cells, reel) => {
        const symbol = cells[row];
        if (!symbol) return;
        const { bonus, converts } = this.rules[symbol];
        if (converts) {
          converters.push(this.payoutAt(field, symbol, reel, row));
          return;
        }
        if (bonus?.kind === 'perRemoved') {
          paidLast.push(this.payoutAt(field, symbol, reel, row));
          return;
        }
        const isConsumer = bonus?.kind === 'perNeighbour' && bonus.consumes;
        let payout = this.payoutAt(isConsumer ? remaining : field, symbol, reel, row);
        payout = this.burnNeighbours(remaining, symbol, payout);
        payout = this.placeNearby(filled, symbol, payout);
        for (const cell of payout.taken) remaining[cell.reel]![cell.row] = null;
        const changesNeighbours = payout.taken.length > 0 || payout.placed !== null;
        (changesNeighbours ? consumers : payouts).push(payout);
      });
    }
    // Превращают уже после тех, кто забирает: живой сперва получает своё и делает своё дело.
    const converted = converters.map((payout) => this.convertNeighbours(field, remaining, payout));
    const isPaid = ({ amount, shifts, converted }: Payout): boolean => amount > 0 || shifts > 0 || converted.length > 0;
    const counted = [...payouts, ...consumers, ...converted].filter(isPaid);
    const removed = this.removedCells(field, counted);
    const forRemoved = paidLast.map((payout) => this.payForRemoved(field, payout, removed));
    return [...counted, ...forRemoved.filter(isPaid)];
  }

  /** Превратить живых соседей; `remaining` — поле без уже забранных и превращённых, оно при этом меняется. */
  private convertNeighbours(field: Field, remaining: Cell[][], payout: Payout): Payout {
    const { converts } = this.rules[field[payout.reel]![payout.row]!];
    if (!converts) return payout;
    const firstRow = converts.onlyInWater ? ROW_COUNT - waterRows(this.rules) : 0;
    const victims = adjacentCells(payout)
      .filter(({ reel, row }) => {
        const symbol = remaining[reel]?.[row];
        return symbol != null && this.rules[symbol].isLiving === true && row >= firstRow;
      })
      .slice(0, converts.limit);
    if (victims.length === 0) return payout;
    for (const { reel, row } of victims) remaining[reel]![row] = null;
    return {
      ...payout,
      amount: payout.amount + victims.length * converts.amount,
      hasBonus: true,
      bonusFrom: [...payout.bonusFrom, ...victims],
      converted: victims.map((cell) => ({ ...cell, symbol: converts.into })),
    };
  }

  /** Клетки, символы которых после подсчёта навсегда уйдут с лент. */
  private removedCells(field: Field, payouts: readonly Payout[]): CellPosition[] {
    const changed = payouts.flatMap((payout) => {
      const { taken, placed, converted } = payout;
      const isLeaving = this.rules[field[payout.reel]![payout.row]!].leaves;
      const isReplacing = placed !== null && field[placed.reel]![placed.row] !== null;
      return [...taken, ...converted, ...(isReplacing ? [placed] : []), ...(isLeaving ? [payout] : [])];
    });
    const burntOut = field.flatMap((cells, reel) =>
      cells.flatMap((symbol, row) => (symbol && this.afterBurning(symbol) === null ? [{ reel, row }] : [])),
    );
    return [...changed, ...burntOut].map(({ reel, row }) => ({ reel, row }));
  }

  private payForRemoved(field: Field, payout: Payout, removed: readonly CellPosition[]): Payout {
    const { bonus } = this.rules[field[payout.reel]![payout.row]!];
    if (bonus?.kind !== 'perRemoved' || removed.length === 0) return payout;
    return { ...payout, amount: payout.amount + removed.length * bonus.amount, hasBonus: true, bonusFrom: removed };
  }

  /** Решить, что лежит в раскопанных могилах. */
  private dig(field: Field, payout: Payout): Payout {
    const finds = payout.digs.map(({ reel, row }): Find => {
      const { coins, symbol } = this.rules[field[reel]![row]!].buried!;
      return this.random.int(0, 1) === 0 ? { reel, row, coins, symbol: null } : { reel, row, coins: 0, symbol };
    });
    return { ...payout, amount: finds.reduce((sum, { coins }) => sum + coins, payout.amount), finds };
  }

  /** Прибавка за соседей, которых символ сжигает; `remaining` — поле без уже забранных. */
  private burnNeighbours(remaining: Field, symbol: SymbolId, payout: Payout): Payout {
    const { burnsNeighbour } = this.rules[symbol];
    if (!burnsNeighbour) return payout;
    const burnt = adjacentCells(payout).filter(({ reel, row }) => remaining[reel]?.[row] === burnsNeighbour.symbol);
    return { ...payout, amount: payout.amount + burnt.length * burnsNeighbour.amount, taken: [...payout.taken, ...burnt] };
  }

  /** Положить символ рядом, если он это умеет и место есть (`SymbolPlaces`); `filled` при этом меняется. */
  private placeNearby(filled: Cell[][], symbol: SymbolId, payout: Payout): Payout {
    const { places } = this.rules[symbol];
    if (!places) return payout;
    const cells = adjacentCells(payout);
    // За краем поля клетки нет вовсе (undefined), а пустая — null.
    const cell =
      cells.find(({ reel, row }) => filled[reel]?.[row] === places.replaces) ??
      cells.find(({ reel, row }) => filled[reel]?.[row] === null);
    if (!cell) return payout;
    filled[cell.reel]![cell.row] = places.symbol;
    return { ...payout, hasBonus: true, bonusFrom: [cell], placed: { ...cell, symbol: places.symbol } };
  }

  /** Выплата символа в клетке поля вместе с прибавкой. */
  private payoutAt(field: Field, symbol: SymbolId, reel: number, row: number): Payout {
    const { payout, bonus } = this.rules[symbol];
    const plain: Payout = {
      reel,
      row,
      amount: payout,
      shifts: 0,
      hasBonus: false,
      bonusFrom: [],
      taken: [],
      digs: [],
      finds: [],
      placed: null,
      converted: [],
    };
    if (!bonus) return plain;
    // За краями поля пусто: соседи ищутся только среди видимых клеток.
    const hasDiagonals = bonus.kind === 'perNeighbour' && bonus.diagonal;
    const neighbours = [...DPAD, ...(hasDiagonals ? DIAGONALS : [])].map(({ dx, dy }) => ({ reel: reel + dx, row: row + dy }));
    const symbolAt = (cell: CellPosition): Cell => field[cell.reel]?.[cell.row] ?? null;
    const perSymbol = (bonusFrom: readonly CellPosition[], each = bonus.amount): Payout => ({
      ...plain,
      amount: payout + bonusFrom.length * each,
      hasBonus: bonusFrom.length > 0,
      bonusFrom,
    });

    if (bonus.kind === 'perNeighbour') {
      const bonusFrom = neighbours.filter((cell) => {
        const neighbour = symbolAt(cell);
        return neighbour !== null && (bonus.neighbour === 'any' || neighbour === bonus.neighbour);
      });
      if (!bonus.consumes) return perSymbol(bonusFrom);
      const digs = neighbours.filter((cell) => {
        const neighbour = symbolAt(cell);
        return neighbour !== null && this.rules[neighbour].buried !== undefined;
      });
      const taken = [...bonusFrom, ...digs];
      return { ...perSymbol(bonusFrom), hasBonus: taken.length > 0, bonusFrom: taken, taken, digs };
    }
    if (bonus.kind === 'perOnField') {
      const cells = field.flatMap((column, x) => column.map((_, y) => ({ reel: x, row: y })));
      const counted = cells.filter((cell) => bonus.symbols.some((id) => id === symbolAt(cell)));
      return perSymbol(counted, row === 0 ? bonus.topRowAmount : undefined);
    }
    const isInBottomRows = (rows = 1): boolean => row >= ROW_COUNT - rows;
    if (bonus.kind === 'bottomRowShifts') return isInBottomRows(bonus.rows) ? { ...plain, shifts: bonus.amount, hasBonus: true } : plain;
    if (bonus.kind === 'perShiftedReel') {
      return { ...plain, amount: payout + this.shiftedReels * bonus.amount, hasBonus: this.shiftedReels > 0 };
    }
    if (bonus.kind === 'perBetween') {
      const cells = field.map((_, x) => ({ reel: x, row }));
      const ends = cells.filter((cell) => symbolAt(cell) === symbol);
      const last = ends.at(-1)!;
      if (ends[0]!.reel !== reel) return plain;
      const between = cells.filter((cell) => cell.reel > reel && cell.reel < last.reel && symbolAt(cell) !== null);
      if (between.length === 0) return plain;
      return { ...plain, amount: payout + between.length * bonus.amount, hasBonus: true, bonusFrom: [...between, last] };
    }
    if (bonus.kind === 'perKind') {
      const cells = field.flatMap((column, x) => column.map((_, y) => ({ reel: x, row: y })));
      const seen = new Set<SymbolId>();
      return perSymbol(
        cells.filter((cell) => {
          const other = symbolAt(cell);
          if (other === null || seen.has(other)) return false;
          seen.add(other);
          return true;
        }),
      );
    }
    // Сколько исчезнет, станет известно, когда посчитаны остальные.
    if (bonus.kind === 'perRemoved') return plain;
    if (bonus.kind === 'topRow') return row === 0 ? { ...plain, amount: payout + bonus.amount, hasBonus: true } : plain;
    const isEarned =
      bonus.kind === 'bottomRow'
        ? isInBottomRows(bonus.rows)
        : !neighbours.some((cell) => {
            const neighbour = symbolAt(cell);
            if (neighbour === null || (bonus.ignoresOwnKind && neighbour === symbol)) return false;
            return this.rules[neighbour].isLiving === true;
          });
    return isEarned ? { ...plain, amount: payout + bonus.amount, hasBonus: true } : plain;
  }

  /** Поле после подсчёта: без забранных и ушедших символов, с найденными на месте могил и с положенными. */
  private applyChanges(field: Field, payouts: readonly Payout[]): Field {
    const cells = field.map((reel) => [...reel]);
    for (const payout of payouts) {
      const { placed, converted } = payout;
      if (placed) cells[placed.reel]![placed.row] = placed.symbol;
      for (const { reel, row, symbol } of converted) cells[reel]![row] = symbol;
      if (this.rules[field[payout.reel]![payout.row]!].leaves) cells[payout.reel]![payout.row] = null;
      for (const { reel, row } of payout.taken) {
        const find = payout.finds.find((found) => found.reel === reel && found.row === row);
        cells[reel]![row] = find?.symbol ?? null;
      }
    }
    return cells;
  }

  /** Поле, на котором свечи стали короче. */
  private burn(field: Field): Field {
    return field.map((cells) => cells.map((symbol) => symbol && this.afterBurning(symbol)));
  }

  /** Какой клетке ленты принадлежит символ, которого посчитают в этом ряду: с учётом погружения и проворота. */
  private stripIndex(reel: number, row: number): number {
    const shifted = this.sunkRows[reel]![row]!;
    const stopped = wrap(shifted - this.offsets[reel]!, ROW_COUNT);
    return (this.positions[reel]! + stopped) % this.strips[reel]!.length;
  }

  /** Во что символ превратится после этого подсчёта; null — догорит и исчезнет. */
  private afterBurning(symbol: SymbolId): Cell {
    const { burning } = this.rules[symbol];
    const spin = this.spinsBefore + this.spins;
    return burning && spin % (burning.everySpins ?? 1) === 0 ? burning.next : symbol;
  }

  /** Клетки, на которых остановились барабаны. */
  private visibleCells(): Field {
    return this.reels.map((stop) => Array.from({ length: ROW_COUNT }, (_, row) => cellAt(stop, row)));
  }

  /** Лента с клетки, которая остановилась в верхнем ряду. */
  get reels(): ReelStop[] {
    return this.strips.map((strip, reel) => ({ strip, position: this.positions[reel]! }));
  }
}

/** Лента барабана: символы смыкаются, а пустые клетки остаются, только если символов меньше, чем рядов на поле. */
export function closeStrip(cells: readonly Cell[]): Cell[] {
  const strip = cells.filter((cell) => cell !== null);
  const blanks = Array<Cell>(Math.max(0, ROW_COUNT - strip.length)).fill(null);
  return [...strip, ...blanks];
}
