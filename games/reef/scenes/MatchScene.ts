import {
  Button,
  DPAD,
  Menu,
  Random,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  blink,
  drawPanel,
  drawText,
  drawTextCentered,
  slideRight,
  type FrameBuffer,
  type Input,
  type MenuItem,
  type PanelStyle,
  type RichText,
  type Scene,
  type SceneContext,
} from 'age';
import { chooseAction, type Difficulty } from '../ai/bot.ts';
import { ACCENT, ALERT, PANEL_BG, PANEL_BORDER, PANEL_LIGHT, TEXT, TEXT_DIM } from '../palette.ts';
import type { Resources } from '../resources.ts';
import {
  EAST,
  NORTH_EAST,
  NORTH_WEST,
  ORIGIN,
  SOUTH_EAST,
  SOUTH_WEST,
  WEST,
  hexDistance,
  neighbor,
  type Cell,
} from '../rules/hex.ts';
import { Match, type Action, type Outcome } from '../rules/Match.ts';
import { bridgeCells, movePath } from '../rules/moves.ts';
import { DARK, LIGHT, otherSide, type Kind, type Side } from '../rules/piece.ts';
import { BoardCamera } from '../view/BoardCamera.ts';
import { TileFlight } from '../view/TileFlight.ts';
import { drawBoard, drawHex, drawMarker, drawPiece, tileCenter } from '../view/boardView.ts';
import { BOTTOM_BAR_HEIGHT, TOP_BAR_HEIGHT, cellCenter } from '../view/layout.ts';
import { PIECE_NAME, PIECE_RULE } from '../view/pieceInfo.ts';
import { drawTray } from '../view/trayView.ts';
import { TitleScene } from './TitleScene.ts';

export interface MatchOptions {
  /** Сила бота за тёмных; `null` — за тёмных играет второй человек. */
  readonly difficulty: Difficulty | null;
  readonly firstSide?: Side;
}

/** Выбор клетки: куда поставить новую фишку или куда пойти. */
type TargetingMode =
  | { readonly type: 'place'; readonly kind: Kind; readonly targets: readonly Cell[] }
  | { readonly type: 'move'; readonly from: Cell; readonly targets: readonly Cell[] };

/** Что делает игрок в свой ход. */
type Mode = { readonly type: 'browse' } | { readonly type: 'tray'; readonly kind: Kind } | TargetingMode;

const BROWSE: Mode = { type: 'browse' };
const BOT_SIDE = DARK;
// Перебор растянут по кадрам, чтобы на слабом устройстве не падала частота.
const BOT_POSITIONS_PER_TICK = 5;
/** Чтобы ход бота не появлялся мгновенно. */
const BOT_MIN_TICKS = 24;
const RESULT_DELAY = 70;
const NOTICE_TICKS = 110;
/** Дальше от рифа курсор не уходит. */
const CURSOR_RANGE = 2;
const HELD_LIFT = 5;

const PANEL_WIDTH = 150;
const PANEL_STYLE: PanelStyle = { borders: [PANEL_BG, PANEL_BORDER], fill: PANEL_BG, highlight: PANEL_LIGHT };
const MENU_SPACING = 16;
const TEXT_LEFT = 6;

export class MatchScene implements Scene {
  private readonly resources: Resources;
  private readonly options: MatchOptions;
  private readonly match: Match;
  private readonly random = new Random(Math.floor(Math.random() * 2 ** 32));
  private readonly camera = new BoardCamera();

  private mode: Mode = BROWSE;
  private cursor: Cell = ORIGIN;
  // Соседние ряды сдвинуты на полклетки: идя по вертикали, курсор
  // держится этого столбца, а не уползает вбок.
  private cursorColumnX = 0;

  private flight: TileFlight | null = null;
  private thinking: Generator<void, Action> | null = null;
  private botAction: Action | null = null;
  private botTicks = 0;

  private mustPass = false;
  private outcome: Outcome | null = null;
  private resultTicks = 0;
  private notice = '';
  private noticeTicks = 0;
  private menu: Menu | null = null;
  private menuTitle = '';

  constructor(resources: Resources, options: MatchOptions) {
    this.resources = resources;
    this.options = options;
    this.match = new Match(options.firstSide ?? LIGHT);
    this.startTurn();
  }

  update({ input, scenes }: SceneContext): void {
    if (this.menu) {
      const canClose = this.outcome === null;
      if (canClose && (input.isPressed(Button.B) || input.isPressed(Button.Start))) this.menu = null;
      else this.menu.update(input);
      return;
    }

    this.camera.update(this.match.board, this.cursor);
    if (this.noticeTicks > 0) this.noticeTicks--;

    if (this.outcome === null && input.isPressed(Button.Start)) this.openMenu(scenes);
    else if (this.flight) this.updateFlight(this.flight);
    else if (this.outcome !== null) this.updateResult(scenes);
    else if (this.isBotTurn) this.updateBot();
    else this.updatePlayer(input);
  }

  // --- ходы ---

  private get isBotTurn(): boolean {
    return this.options.difficulty !== null && this.match.sideToMove === BOT_SIDE;
  }

  private startTurn(): void {
    this.mode = BROWSE;
    this.thinking = null;
    this.botAction = null;
    this.botTicks = 0;
    this.mustPass = this.match.legalActions()[0]!.type === 'pass';
    // Пока жемчужины нет, фишки не ходят: выбирать можно только из запаса.
    if (!this.isBotTurn && !this.mustPass && !this.match.isPearlPlaced) this.openTray();
  }

  private perform(action: Action): void {
    if (action.type === 'pass') {
      this.showNotice(`${this.sideName(this.match.sideToMove)}: NO MOVES, PASS`);
    } else {
      this.flight = this.createFlight(action);
      this.setCursor(action.to);
    }
    this.match.apply(action);
    this.outcome = this.match.outcome();
    this.resultTicks = 0;
    if (this.outcome === null) this.startTurn();
  }

  /** Вызывать до хода: маршрут считается по позиции, где фишка ещё на месте. */
  private createFlight(action: Exclude<Action, { type: 'pass' }>): TileFlight {
    const { board, sideToMove: side } = this.match;
    if (action.type === 'place') {
      const { x, y } = cellCenter(action.to);
      // Прилетает со стороны своего запаса.
      const fromX = x + (side === LIGHT ? -SCREEN_WIDTH / 2 : SCREEN_WIDTH / 2);
      return new TileFlight({ side, kind: action.kind }, [{ x: fromX, y }, { x, y }]);
    }
    const start = tileCenter(action.from, board.height(action.from) - 1);
    const path = movePath(board, action.from, action.to).slice(1);
    return new TileFlight(board.top(action.from)!, [start, ...path.map((cell) => tileCenter(cell, board.height(cell)))]);
  }

  private updateFlight(flight: TileFlight): void {
    flight.update();
    if (flight.isDone) this.flight = null;
  }

  private updateResult(scenes: SceneContext['scenes']): void {
    this.resultTicks++;
    if (this.resultTicks >= RESULT_DELAY) this.openMenu(scenes);
  }

  private updateBot(): void {
    // Перебор делает и отменяет ходы, а поле в это время рисуется, —
    // поэтому бот думает на копии партии.
    this.thinking ??= chooseAction(this.match.clone(), this.options.difficulty!, this.random);
    this.botTicks++;
    for (let i = 0; i < BOT_POSITIONS_PER_TICK && !this.botAction; i++) {
      const step = this.thinking.next();
      if (step.done) this.botAction = step.value;
    }
    if (this.botAction && this.botTicks >= BOT_MIN_TICKS) this.perform(this.botAction);
  }

  // --- управление ---

  private updatePlayer(input: Input): void {
    if (this.mustPass) {
      if (input.isPressed(Button.A)) this.perform({ type: 'pass' });
      return;
    }
    switch (this.mode.type) {
      case 'browse':
        this.updateBrowse(input);
        break;
      case 'tray':
        this.updateTray(input, this.mode.kind);
        break;
      case 'place':
      case 'move':
        this.updateTargeting(input, this.mode);
        break;
    }
  }

  private updateBrowse(input: Input): void {
    this.moveCursor(input);
    this.cycleCursor(input, () => this.movableCells());
    if (input.isPressed(Button.X)) this.openTray();
    else if (input.isPressed(Button.A)) this.pickUp();
  }

  private updateTray(input: Input, kind: Kind): void {
    const kinds = this.match.placeableKinds();
    const step = (input.isRepeated(Button.Down) ? 1 : 0) - (input.isRepeated(Button.Up) ? 1 : 0);
    if (step !== 0) {
      const next = (kinds.indexOf(kind) + step + kinds.length) % kinds.length;
      this.mode = { type: 'tray', kind: kinds[next]! };
    } else if (input.isPressed(Button.A)) {
      const targets = this.match.placementTargets();
      this.mode = { type: 'place', kind, targets };
      this.setCursor(this.nearest(targets));
    } else if (input.isPressed(Button.B) || input.isPressed(Button.X)) {
      this.mode = BROWSE;
    }
  }

  private updateTargeting(input: Input, mode: TargetingMode): void {
    this.moveCursor(input);
    this.cycleCursor(input, () => mode.targets);
    if (input.isPressed(Button.B)) this.cancelTargeting(mode);
    else if (input.isPressed(Button.A)) this.confirmTarget(mode);
  }

  private cancelTargeting(mode: TargetingMode): void {
    if (mode.type === 'place') {
      this.mode = { type: 'tray', kind: mode.kind };
    } else {
      this.mode = BROWSE;
      this.setCursor(mode.from);
    }
  }

  private confirmTarget(mode: TargetingMode): void {
    const to = this.cursor;
    if (mode.targets.includes(to)) {
      this.perform(
        mode.type === 'place' ? { type: 'place', kind: mode.kind, to } : { type: 'move', from: mode.from, to },
      );
    } else if (mode.type === 'move' && to === mode.from) {
      this.cancelTargeting(mode);
    } else {
      this.showNotice('PICK A MARKED SPACE');
    }
  }

  private openTray(): void {
    const kind = this.match.placeableKinds()[0];
    if (kind === undefined) this.showNotice('NO TILES LEFT TO ADD');
    else if (this.match.placementTargets().length === 0) this.showNotice('NO SPACE FOR A NEW TILE');
    else this.mode = { type: 'tray', kind };
  }

  private pickUp(): void {
    const { board, sideToMove, isPearlPlaced } = this.match;
    const top = board.top(this.cursor);
    if (!top) {
      this.openTray();
      return;
    }
    const targets = this.match.moveTargets(this.cursor);
    if (targets.length > 0) {
      this.mode = { type: 'move', from: this.cursor, targets };
    } else if (top.side !== sideToMove) {
      this.showNotice('NOT YOUR TILE');
    } else if (!isPearlPlaced) {
      this.showNotice('ADD YOUR PEARL FIRST');
    } else if (board.height(this.cursor) === 1 && bridgeCells(board).has(this.cursor)) {
      this.showNotice('STUCK: THE REEF WOULD SPLIT');
    } else {
      this.showNotice('STUCK: NO WAY OUT');
    }
  }

  private movableCells(): Cell[] {
    // Копия: moveTargets снимает и возвращает фишки, меняя перебираемую Map.
    return [...this.match.board.occupied].filter((cell) => this.match.moveTargets(cell).length > 0);
  }

  private setCursor(cell: Cell): void {
    this.cursor = cell;
    this.cursorColumnX = cellCenter(cell).x;
  }

  private moveCursor(input: Input): void {
    for (const { button, direction } of DPAD) {
      if (!input.isRepeated(button)) continue;
      if (direction === 'left' || direction === 'right') {
        const next = neighbor(this.cursor, direction === 'left' ? WEST : EAST);
        if (this.isNearReef(next)) this.setCursor(next);
      } else {
        const [left, right] = direction === 'up' ? [NORTH_WEST, NORTH_EAST] : [SOUTH_WEST, SOUTH_EAST];
        const isRightOfColumn = cellCenter(this.cursor).x > this.cursorColumnX;
        const preferred = isRightOfColumn ? [left, right] : [right, left];
        const next = preferred.map((side) => neighbor(this.cursor, side)).find((cell) => this.isNearReef(cell));
        if (next !== undefined) this.cursor = next;
      }
    }
  }

  private isNearReef(cell: Cell): boolean {
    const { board } = this.match;
    if (board.size === 0) return cell === ORIGIN;
    return [...board.occupied].some((occupied) => hexDistance(cell, occupied) <= CURSOR_RANGE);
  }

  /** L и R перебирают клетки рядами: сверху вниз, слева направо. */
  private cycleCursor(input: Input, cells: () => readonly Cell[]): void {
    const step = (input.isRepeated(Button.R) ? 1 : 0) - (input.isRepeated(Button.L) ? 1 : 0);
    if (step === 0) return;
    const ordered = [...cells()].sort((a, b) => {
      const first = cellCenter(a);
      const second = cellCenter(b);
      return first.y - second.y || first.x - second.x;
    });
    if (ordered.length === 0) return;
    const current = ordered.indexOf(this.cursor);
    // Курсор не на одной из клеток: R начинает с первой, L — с последней.
    const next = current === -1 ? (step > 0 ? 0 : ordered.length - 1) : current + step;
    this.setCursor(ordered[(next + ordered.length) % ordered.length]!);
  }

  private nearest(cells: readonly Cell[]): Cell {
    return cells.reduce((best, cell) =>
      hexDistance(cell, this.cursor) < hexDistance(best, this.cursor) ? cell : best,
    );
  }

  private showNotice(text: string): void {
    this.notice = text;
    this.noticeTicks = NOTICE_TICKS;
  }

  // --- меню ---

  private openMenu(scenes: SceneContext['scenes']): void {
    const { firstSide } = this.match;
    const restart = (side: Side) => () =>
      scenes.switchTo(new MatchScene(this.resources, { ...this.options, firstSide: side }));
    const undo: MenuItem = { label: 'UNDO TURN', onSelect: () => this.undoTurn() };
    const exit: MenuItem = {
      label: 'MAIN MENU',
      onSelect: () => scenes.switchTo(new TitleScene(this.resources), slideRight()),
    };
    const isOver = this.outcome !== null;
    const items: MenuItem[] = isOver
      ? [{ label: 'PLAY AGAIN', onSelect: restart(otherSide(firstSide)) }, undo, exit]
      : [
          { label: 'CONTINUE', onSelect: () => (this.menu = null) },
          undo,
          { label: 'RESTART', onSelect: restart(firstSide) },
          exit,
        ];
    this.menuTitle = isOver ? this.resultText() : 'PAUSE';
    this.menu = new Menu(items, {
      textColor: TEXT,
      selectedTextColor: PANEL_BG,
      barColor: ACCENT,
      barWidth: 100,
      itemSpacing: MENU_SPACING,
    });
  }

  /** Вернуться к последнему ходу человека; вынужденные пропуски не считаются. */
  private undoTurn(): void {
    this.menu = null;
    const { history } = this.match;
    const isPlayerAction = (index: number) =>
      history[index]!.type !== 'pass' &&
      (this.options.difficulty === null || this.match.sideAt(index) !== BOT_SIDE);
    let target = history.length - 1;
    while (target >= 0 && !isPlayerAction(target)) target--;
    if (target === -1) {
      this.showNotice('NOTHING TO UNDO');
      return;
    }
    while (history.length > target) this.match.undo();
    this.flight = null;
    this.outcome = null;
    this.noticeTicks = 0;
    if (!this.isNearReef(this.cursor)) this.setCursor(this.nearest([...this.match.board.occupied, ORIGIN]));
    this.startTurn();
  }

  private sideName(side: Side): string {
    if (this.options.difficulty !== null) return side === BOT_SIDE ? 'BOT' : 'YOU';
    return side === LIGHT ? 'LIGHT' : 'DARK';
  }

  private resultText(): string {
    if (this.outcome === null || this.outcome === 'draw') return 'DRAW';
    const name = this.sideName(this.outcome);
    return name === 'YOU' ? 'YOU WIN!' : `${name} WINS!`;
  }

  // --- рисование ---

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    screen.blit(this.resources.seabed, 0, 0);
    this.drawReef(screen, tick);
    this.drawTrays(screen);
    this.drawBars(screen);
    if (this.menu) this.drawMenu(screen, this.menu);
  }

  private drawReef(screen: FrameBuffer, tick: number): void {
    const { board, history } = this.match;
    const { markers } = this.resources;
    const { camera } = this.camera;
    const last = history.at(-1);
    const landing = last && last.type !== 'pass' ? last.to : null;

    drawBoard(screen, camera, this.resources, board, this.flight ? landing : null);
    if (this.flight) {
      drawPiece(screen, camera, this.resources, this.flight.piece, this.flight.position);
      return;
    }

    if (landing !== null) drawMarker(screen, camera, board, markers.lastMove, landing);
    if (last?.type === 'move') drawMarker(screen, camera, board, markers.lastMove, last.from);

    if (this.outcome !== null || this.isBotTurn || this.mode.type === 'tray') return;
    if (this.mode.type !== 'browse') {
      for (const target of this.mode.targets) drawMarker(screen, camera, board, markers.target, target);
      if (this.mode.targets.includes(this.cursor)) {
        this.drawHeld(screen, this.mode, tick);
        return;
      }
    }
    drawMarker(screen, camera, board, markers.cursor, this.cursor);
  }

  /** Выбранная фишка парит над клеткой, куда её можно поставить. */
  private drawHeld(screen: FrameBuffer, mode: TargetingMode, tick: number): void {
    const { board, sideToMove } = this.match;
    const { camera } = this.camera;
    const piece = mode.type === 'place' ? { side: sideToMove, kind: mode.kind } : board.top(mode.from)!;
    const { x, y } = tileCenter(this.cursor, board.height(this.cursor));
    const center = { x, y: y - (blink(tick, 20) ? HELD_LIFT : HELD_LIFT - 1) };
    drawPiece(screen, camera, this.resources, piece, center);
    drawHex(screen, camera, this.resources.markers.cursor, center);
  }

  private drawTrays(screen: FrameBuffer): void {
    const { board, sideToMove } = this.match;
    const isChoosing = !this.isBotTurn && (this.mode.type === 'tray' || this.mode.type === 'place');
    const selected = isChoosing && 'kind' in this.mode ? this.mode.kind : null;
    for (const side of [LIGHT, DARK]) {
      const isActive = this.outcome === null && side === sideToMove;
      drawTray(screen, this.resources, board, side, { isActive, selected: isActive ? selected : null });
    }
  }

  private drawBars(screen: FrameBuffer): void {
    const bottom = SCREEN_HEIGHT - BOTTOM_BAR_HEIGHT;
    screen.fillRect(0, 0, SCREEN_WIDTH, TOP_BAR_HEIGHT, PANEL_BG);
    screen.fillRect(0, bottom, SCREEN_WIDTH, BOTTOM_BAR_HEIGHT, PANEL_BG);

    if (this.noticeTicks > 0) drawTextCentered(screen, 3, this.notice, ALERT);
    else drawTextCentered(screen, 3, this.statusText(), this.outcome === null ? TEXT : ACCENT);

    const kind = this.describedKind();
    if (kind) {
      const text: RichText = [{ text: `${PIECE_NAME[kind]} `, color: ACCENT }, { text: PIECE_RULE[kind] }];
      drawText(screen, TEXT_LEFT, bottom + 3, text, TEXT);
    }
    const hint = this.hint();
    if (hint) drawText(screen, TEXT_LEFT, bottom + 13, hint, TEXT_DIM);
  }

  private statusText(): string {
    if (this.outcome !== null) return this.resultText();
    if (this.isBotTurn) return 'BOT IS THINKING...';
    const turn = this.options.difficulty === null ? `${this.sideName(this.match.sideToMove)} TO MOVE` : 'YOUR TURN';
    if (this.mustPass) return `${turn}: NO MOVES`;
    return this.match.mustPlacePearl ? `${turn}: ADD THE PEARL NOW` : turn;
  }

  /** О какой фишке рассказать внизу: о выбранной или о той, что под курсором. */
  private describedKind(): Kind | null {
    if (this.outcome !== null || this.isBotTurn) return null;
    const { board } = this.match;
    switch (this.mode.type) {
      case 'tray':
      case 'place':
        return this.mode.kind;
      case 'move':
        return board.top(this.mode.from)?.kind ?? null;
      case 'browse':
        return board.top(this.cursor)?.kind ?? null;
    }
  }

  private hint(): RichText | null {
    const { hints } = this.resources;
    if (this.outcome !== null || this.isBotTurn) return null;
    if (this.mustPass) return hints.pass;
    if (this.mode.type === 'browse') return hints.browse;
    return this.mode.type === 'tray' ? hints.tray : hints.target;
  }

  private drawMenu(screen: FrameBuffer, menu: Menu): void {
    const height = 34 + menu.items.length * MENU_SPACING;
    const x = (SCREEN_WIDTH - PANEL_WIDTH) / 2;
    const y = Math.floor((SCREEN_HEIGHT - height) / 2);
    drawPanel(screen, x, y, PANEL_WIDTH, height, PANEL_STYLE);
    drawTextCentered(screen, y + 10, this.menuTitle, ACCENT);
    menu.draw(screen, y + 30);
  }
}
