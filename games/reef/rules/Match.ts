import { Board } from './Board.ts';
import type { Cell } from './hex.ts';
import { bridgeCells, moveTargets, placementTargets } from './moves.ts';
import { KINDS, LIGHT, otherSide, type Kind, type Side } from '../entities/piece.ts';

export type Action =
  | { readonly type: 'place'; readonly kind: Kind; readonly to: Cell }
  | { readonly type: 'move'; readonly from: Cell; readonly to: Cell }
  | { readonly type: 'pass' };

export type Outcome = Side | 'draw';

const PASS: Action = { type: 'pass' };
/** К этому своему ходу жемчужина должна быть на поле. */
const PEARL_DEADLINE = 4;
const REPETITIONS_FOR_DRAW = 3;

/** Партия: позиция, очередь хода и история. */
export class Match {
  readonly board = new Board();
  readonly firstSide: Side;
  private readonly actions: Action[] = [];

  constructor(firstSide: Side = LIGHT) {
    this.firstSide = firstSide;
  }

  get history(): readonly Action[] {
    return this.actions;
  }

  get sideToMove(): Side {
    return this.sideAt(this.actions.length);
  }

  /** Чей ход был или будет под номером `index` (с нуля). */
  sideAt(index: number): Side {
    return index % 2 === 0 ? this.firstSide : otherSide(this.firstSide);
  }

  get isPearlPlaced(): boolean {
    return this.board.pearlCell(this.sideToMove) !== null;
  }

  /** Этим ходом можно выставить только жемчужину. */
  get mustPlacePearl(): boolean {
    const ownTurn = Math.floor(this.actions.length / 2) + 1;
    return !this.isPearlPlaced && ownTurn >= PEARL_DEADLINE;
  }

  /** Виды фишек, которые сейчас можно выставить (если есть куда). */
  placeableKinds(): Kind[] {
    if (this.mustPlacePearl) return ['pearl'];
    return KINDS.filter((kind) => this.board.reserve(this.sideToMove, kind) > 0);
  }

  placementTargets(): Cell[] {
    return placementTargets(this.board, this.sideToMove);
  }

  moveTargets(from: Cell): Cell[] {
    if (!this.isPearlPlaced || this.board.top(from)?.side !== this.sideToMove) return [];
    return moveTargets(this.board, from, bridgeCells(this.board));
  }

  legalActions(): Action[] {
    const actions: Action[] = [];
    const kinds = this.placeableKinds();
    if (kinds.length > 0) {
      for (const to of this.placementTargets()) {
        for (const kind of kinds) actions.push({ type: 'place', kind, to });
      }
    }
    if (this.isPearlPlaced) {
      const bridges = bridgeCells(this.board);
      // Копия: moveTargets снимает и возвращает фишки, меняя перебираемую Map.
      for (const from of [...this.board.occupied]) {
        if (this.board.top(from)!.side !== this.sideToMove) continue;
        for (const to of moveTargets(this.board, from, bridges)) actions.push({ type: 'move', from, to });
      }
    }
    return actions.length > 0 ? actions : [PASS];
  }

  /** Выполнить ход. Законность не проверяется: ходы берутся из методов выше. */
  apply(action: Action): void {
    const side = this.sideToMove;
    if (action.type === 'place') {
      this.board.changeReserve(side, action.kind, -1);
      this.board.put(action.to, { side, kind: action.kind });
    } else if (action.type === 'move') {
      this.board.put(action.to, this.board.take(action.from));
    }
    this.actions.push(action);
  }

  undo(): void {
    const action = this.actions.pop();
    if (!action) return;
    if (action.type === 'place') {
      const { side, kind } = this.board.take(action.to);
      this.board.changeReserve(side, kind, 1);
    } else if (action.type === 'move') {
      this.board.put(action.from, this.board.take(action.to));
    }
  }

  clone(): Match {
    const copy = new Match(this.firstSide);
    for (const action of this.actions) copy.apply(action);
    return copy;
  }

  /** Итог партии или `null`. Дорогая из-за повторов — вызывать раз за ход, не в переборе. */
  outcome(): Outcome | null {
    return this.board.surroundResult() ?? (this.isRepeated() ? 'draw' : null);
  }

  private isRepeated(): boolean {
    const current = this.board.signature();
    const replay = new Match(this.firstSide);
    let count = 0;
    for (const action of this.actions) {
      replay.apply(action);
      if (replay.sideToMove === this.sideToMove && replay.board.signature() === current) count++;
    }
    return count >= REPETITIONS_FOR_DRAW;
  }
}
