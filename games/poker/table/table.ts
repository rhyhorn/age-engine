import type { Random } from 'age';
import { newDeck, type Card } from '../cards/card.ts';
import { bestHand, compareHands, describeHand, type HandValue } from '../cards/handRank.ts';
import { buildPots } from './pots.ts';

export interface Player {
  readonly name: string;
  readonly isHuman: boolean;
  stack: number;
  hole: Card[];
  /** Ставка на текущей улице, ещё не собранная в банк. */
  bet: number;
  /** Всё, что игрок вложил в раздачу, включая `bet`. */
  contributed: number;
  folded: boolean;
  allIn: boolean;
  /** Ходил ли на этой улице после последнего полного рейза. */
  acted: boolean;
  /** Последнее действие для экрана: FOLD, CALL, RAISE… */
  lastAction: string | null;
  /** Вылетел из игры: фишки кончились. */
  out: boolean;
  /** Карты открыты на вскрытии или при олл-ине. */
  revealed: boolean;
}

export type Street = 'preflop' | 'flop' | 'turn' | 'river';

/**
 * Чего ждёт стол:
 * - `betting` — хода игрока `current`;
 * - `street` — круг ставок закончен, пора открыть следующую улицу (`dealNext`);
 * - `showdown` — пора вскрываться (`showdown`);
 * - `handOver` — раздача сыграна, итог в `results`; дальше `startHand`.
 */
export type Phase = 'betting' | 'street' | 'showdown' | 'handOver';

export type Action =
  | { readonly kind: 'fold' }
  | { readonly kind: 'check' }
  | { readonly kind: 'call' }
  /** Рейз (или бет, если ставок ещё нет) до суммы `to` — всей ставки игрока на улице. */
  | { readonly kind: 'raise'; readonly to: number };

/** Что может игрок, чей ход. */
export interface ActionOptions {
  /** Сколько доставить до колла; 0 — можно чекнуть. */
  readonly toCall: number;
  readonly canRaise: boolean;
  /** Минимальный рейз до (если фишек меньше — только олл-ин, он равен `maxRaiseTo`). */
  readonly minRaiseTo: number;
  /** Олл-ин: вся ставка игрока на улице вместе со стеком. */
  readonly maxRaiseTo: number;
}

export interface PotResult {
  readonly amount: number;
  readonly winners: readonly number[];
  /** Комбинация победителя; null — все остальные сбросили, вскрытия не было. */
  readonly hand: HandValue | null;
}

export interface Blinds {
  readonly small: number;
  readonly big: number;
}

const BLIND_LEVELS: readonly Blinds[] = [
  { small: 10, big: 20 },
  { small: 15, big: 30 },
  { small: 25, big: 50 },
  { small: 50, big: 100 },
  { small: 75, big: 150 },
  { small: 100, big: 200 },
  { small: 150, big: 300 },
  { small: 200, big: 400 },
  { small: 300, big: 600 },
  { small: 500, big: 1000 },
];
// Игрок за столом зовётся YOU: глагол для него — без окончания третьего лица.
const HUMAN_VERBS: Record<string, string> = {
  FOLDS: 'FOLD',
  CHECKS: 'CHECK',
  CALLS: 'CALL',
  BETS: 'BET',
  'RAISES TO': 'RAISE TO',
  'IS ALL IN': 'ARE ALL IN',
  WINS: 'WIN',
};

function verb(player: Player, word: string): string {
  return player.isHuman ? (HUMAN_VERBS[word] ?? word) : word;
}

/** Через сколько раздач растут блайнды. */
export const HANDS_PER_LEVEL = 8;

/**
 * Стол безлимитного холдема: правила раздачи без графики и ввода. Каждый
 * вызов сразу доводит состояние до следующей точки ожидания (`phase`); паузы
 * и анимации между ними — забота сцены.
 */
export class Table {
  readonly players: Player[];
  readonly board: Card[] = [];
  phase: Phase = 'handOver';
  street: Street = 'preflop';
  /** Место, чей ход (в фазе `betting`). */
  current = 0;
  dealer: number;
  /** Самая большая ставка на улице. */
  currentBet = 0;
  /** Последнее полное повышение: следующий рейз — не меньше. */
  lastRaiseSize = 0;
  /** Рейзов на текущей улице — ботам, чтобы не рейзить друг друга бесконечно. */
  raisesThisStreet = 0;
  handNumber = 0;
  results: PotResult[] = [];
  /** Последнее событие одной строкой для экрана. */
  message = '';
  private deck: Card[] = [];
  private readonly random: Random;

  constructor(names: readonly string[], humanSeat: number, startingStack: number, random: Random) {
    this.players = names.map((name, seat) => ({
      name,
      isHuman: seat === humanSeat,
      stack: startingStack,
      hole: [],
      bet: 0,
      contributed: 0,
      folded: false,
      allIn: false,
      acted: false,
      lastAction: null,
      out: false,
      revealed: false,
    }));
    this.random = random;
    // Перед первой раздачей кнопка сдвинется на следующее место.
    this.dealer = random.int(0, names.length - 1);
  }

  get blinds(): Blinds {
    const level = Math.floor((this.handNumber - 1) / HANDS_PER_LEVEL);
    return BLIND_LEVELS[Math.min(Math.max(level, 0), BLIND_LEVELS.length - 1)]!;
  }

  /** Фишки, уже собранные в банк (без ставок текущей улицы). */
  get pot(): number {
    return this.players.reduce((sum, p) => sum + p.contributed - p.bet, 0);
  }

  get totalPot(): number {
    return this.players.reduce((sum, p) => sum + p.contributed, 0);
  }

  /** Игроки, ещё сидящие за столом. */
  get activeSeats(): number[] {
    return this.seatsFrom(this.dealer).filter((seat) => !this.players[seat]!.out);
  }

  isInHand(seat: number): boolean {
    const p = this.players[seat]!;
    return !p.out && !p.folded;
  }

  canAct(seat: number): boolean {
    const p = this.players[seat]!;
    return this.isInHand(seat) && !p.allIn;
  }

  startHand(): void {
    if (this.activeSeats.length < 2) throw new Error('Table.startHand: за столом меньше двух игроков');
    this.handNumber++;
    this.board.length = 0;
    this.results = [];
    for (const p of this.players) {
      p.hole = [];
      p.bet = 0;
      p.contributed = 0;
      p.folded = p.out;
      p.allIn = false;
      p.acted = false;
      p.lastAction = null;
      p.revealed = false;
    }
    this.dealer = this.nextSeat(this.dealer, (seat) => !this.players[seat]!.out);
    this.deck = this.random.shuffle(newDeck());

    const { small, big } = this.blinds;
    const seats = this.activeSeats;
    // Один на один кнопка ставит малый блайнд и ходит первой до флопа.
    const smallSeat = seats.length === 2 ? this.dealer : this.nextInHand(this.dealer);
    const bigSeat = this.nextInHand(smallSeat);
    this.street = 'preflop';
    this.raisesThisStreet = 0;
    this.post(smallSeat, small, 'SB');
    this.post(bigSeat, big, 'BB');
    // Даже если большой блайнд не хватило фишек, остальным коллировать полный.
    this.currentBet = big;
    this.lastRaiseSize = big;

    for (let round = 0; round < 2; round++) {
      for (const seat of this.dealOrder()) this.players[seat]!.hole.push(this.draw());
    }
    this.message = `HAND ${this.handNumber}. BLINDS ${small}/${big}`;
    this.current = bigSeat;
    this.phase = 'betting';
    this.moveTurn();
  }

  /** Места в порядке раздачи: с первого после кнопки. */
  dealOrder(): number[] {
    return this.seatsFrom(this.nextSeat(this.dealer, () => true)).filter((seat) => !this.players[seat]!.out);
  }

  options(): ActionOptions {
    const p = this.players[this.current]!;
    const toCall = Math.min(this.currentBet - p.bet, p.stack);
    const maxRaiseTo = p.bet + p.stack;
    const othersCanAct = this.seatsFrom(this.current).some((seat) => seat !== this.current && this.canAct(seat));
    return {
      toCall,
      // Уже ходил и столкнулся с неполным олл-ин рейзом — только колл или пас.
      canRaise: !p.acted && othersCanAct && p.stack > toCall,
      minRaiseTo: Math.min(this.currentBet + this.lastRaiseSize, maxRaiseTo),
      maxRaiseTo,
    };
  }

  act(action: Action): void {
    if (this.phase !== 'betting') throw new Error(`Table.act: сейчас фаза ${this.phase}`);
    const seat = this.current;
    const p = this.players[seat]!;
    const options = this.options();
    p.acted = true;

    if (action.kind === 'fold') {
      p.folded = true;
      p.lastAction = 'FOLD';
      this.message = `${p.name} ${verb(p, 'FOLDS')}`;
    } else if (action.kind === 'check' || (action.kind === 'call' && options.toCall === 0)) {
      if (options.toCall > 0) throw new Error('Table.act: чек, когда есть ставка');
      p.lastAction = 'CHECK';
      this.message = `${p.name} ${verb(p, 'CHECKS')}`;
    } else if (action.kind === 'call' || !options.canRaise) {
      this.pay(seat, options.toCall);
      p.lastAction = p.allIn ? 'ALL IN' : 'CALL';
      this.message = `${p.name} ${verb(p, p.allIn ? 'IS ALL IN' : 'CALLS')} ${p.bet}`;
    } else {
      const to = Math.min(Math.max(action.to, options.minRaiseTo), options.maxRaiseTo);
      const raiseSize = to - this.currentBet;
      const isBet = this.currentBet === 0;
      this.pay(seat, to - p.bet);
      if (raiseSize >= this.lastRaiseSize) {
        // Полный рейз заново открывает торговлю для всех.
        this.lastRaiseSize = raiseSize;
        for (const other of this.players) if (other !== p) other.acted = false;
      }
      this.currentBet = Math.max(this.currentBet, to);
      this.raisesThisStreet++;
      const word = isBet ? 'BET' : 'RAISE';
      p.lastAction = p.allIn ? 'ALL IN' : word;
      this.message = `${p.name} ${verb(p, p.allIn ? 'IS ALL IN' : isBet ? 'BETS' : 'RAISES TO')} ${to}`;
    }

    if (this.inHandCount() === 1) {
      this.collectBets();
      this.awardUncontested();
      return;
    }
    this.moveTurn();
  }

  /** Открыть следующую улицу (флоп — три карты, тёрн и ривер — по одной). */
  dealNext(): Card[] {
    if (this.phase !== 'street') throw new Error(`Table.dealNext: сейчас фаза ${this.phase}`);
    this.draw(); // сжигается
    const count = this.board.length === 0 ? 3 : 1;
    const dealt = Array.from({ length: count }, () => this.draw());
    this.board.push(...dealt);
    this.street = this.board.length === 3 ? 'flop' : this.board.length === 4 ? 'turn' : 'river';
    for (const p of this.players) {
      p.acted = false;
      if (!p.folded && !p.allIn) p.lastAction = null;
    }
    this.currentBet = 0;
    this.lastRaiseSize = this.blinds.big;
    this.raisesThisStreet = 0;
    this.message = this.street.toUpperCase();
    this.current = this.dealer;
    this.phase = 'betting';
    this.moveTurn();
    return dealt;
  }

  showdown(): void {
    if (this.phase !== 'showdown') throw new Error(`Table.showdown: сейчас фаза ${this.phase}`);
    const hands = new Map<number, HandValue>();
    for (const seat of this.seatsFrom(this.dealer)) {
      if (!this.isInHand(seat)) continue;
      this.players[seat]!.revealed = true;
      hands.set(seat, bestHand([...this.players[seat]!.hole, ...this.board]));
    }
    const pots = buildPots(
      this.players.map((p) => p.contributed),
      this.players.map((p) => p.folded || p.out),
    );
    this.results = pots.map((pot) => {
      let best: HandValue | null = null;
      let winners: number[] = [];
      for (const seat of pot.eligible) {
        const hand = hands.get(seat)!;
        const diff = best === null ? 1 : compareHands(hand, best);
        if (diff > 0) {
          best = hand;
          winners = [seat];
        } else if (diff === 0) {
          winners.push(seat);
        }
      }
      this.split(pot.amount, winners);
      return { amount: pot.amount, winners, hand: best };
    });
    const main = this.results[0]!;
    const winners = main.winners.map((seat) => this.players[seat]!);
    const names = winners.map((p) => p.name).join(' AND ');
    const word = winners.length > 1 ? 'SPLIT' : verb(winners[0]!, 'WINS');
    this.message = `${names} ${word} - ${describeHand(main.hand!)}`;
    this.finishHand();
  }

  /** Сыгравшие раздачу в порядке от кнопки — для сравнения и вывода. */
  seatsFrom(start: number): number[] {
    const n = this.players.length;
    return Array.from({ length: n }, (_, i) => (start + i) % n);
  }

  private post(seat: number, amount: number, label: string): void {
    this.pay(seat, Math.min(amount, this.players[seat]!.stack));
    this.players[seat]!.lastAction = label;
  }

  private pay(seat: number, amount: number): void {
    const p = this.players[seat]!;
    p.stack -= amount;
    p.bet += amount;
    p.contributed += amount;
    if (p.stack === 0) p.allIn = true;
  }

  private draw(): Card {
    const card = this.deck.pop();
    if (!card) throw new Error('Table: колода кончилась');
    return card;
  }

  private nextSeat(from: number, accept: (seat: number) => boolean): number {
    const n = this.players.length;
    for (let i = 1; i <= n; i++) {
      const seat = (from + i) % n;
      if (accept(seat)) return seat;
    }
    throw new Error('Table: нет подходящего места');
  }

  private nextInHand(from: number): number {
    return this.nextSeat(from, (seat) => this.isInHand(seat));
  }

  private inHandCount(): number {
    return this.players.filter((_, seat) => this.isInHand(seat)).length;
  }

  private needsToAct(seat: number): boolean {
    const p = this.players[seat]!;
    return this.canAct(seat) && (!p.acted || p.bet < this.currentBet);
  }

  /** Передать ход следующему, кто должен ходить, или закончить круг ставок. */
  private moveTurn(): void {
    const actors = this.players.map((_, seat) => seat).filter((seat) => this.canAct(seat));
    // Остальные в олл-ине: единственному, кто может ходить, торговаться не с кем.
    const nobodyToBetAgainst = actors.length === 1 && this.players[actors[0]!]!.bet >= this.currentBet;
    if (!nobodyToBetAgainst && actors.some((seat) => this.needsToAct(seat))) {
      this.current = this.nextSeat(this.current, (seat) => this.needsToAct(seat));
      return;
    }
    this.endRound();
  }

  private endRound(): void {
    this.collectBets();
    const actors = this.players.filter((_, seat) => this.canAct(seat)).length;
    if (actors < 2) {
      // Торговли больше не будет: карты открываются, улицы докладываются без ставок.
      for (const [seat, p] of this.players.entries()) if (this.isInHand(seat)) p.revealed = true;
    }
    this.phase = this.street === 'river' ? 'showdown' : 'street';
  }

  /** Конец улицы: несколлированная часть ставки возвращается, остальное уходит в банк. */
  private collectBets(): void {
    const sorted = [...this.players].sort((a, b) => b.bet - a.bet);
    const [top, second] = sorted;
    if (top && second && top.bet > second.bet) {
      const refund = top.bet - second.bet;
      top.stack += refund;
      top.contributed -= refund;
      if (top.stack > 0) top.allIn = false;
    }
    for (const p of this.players) p.bet = 0;
  }

  private awardUncontested(): void {
    const winner = this.players.findIndex((_, seat) => this.isInHand(seat));
    const amount = this.totalPot;
    this.split(amount, [winner]);
    this.results = [{ amount, winners: [winner], hand: null }];
    this.message = `${this.players[winner]!.name} ${verb(this.players[winner]!, 'WINS')} ${amount}`;
    this.finishHand();
  }

  /** Поделить поровну; лишние фишки — первым победителям слева от кнопки. */
  private split(amount: number, winners: readonly number[]): void {
    const ordered = this.seatsFrom(this.nextSeat(this.dealer, () => true)).filter((seat) => winners.includes(seat));
    const share = Math.floor(amount / ordered.length);
    let remainder = amount - share * ordered.length;
    for (const seat of ordered) {
      this.players[seat]!.stack += share + (remainder > 0 ? 1 : 0);
      remainder--;
    }
  }

  private finishHand(): void {
    for (const p of this.players) if (p.stack === 0) p.out = true;
    this.phase = 'handOver';
  }
}
