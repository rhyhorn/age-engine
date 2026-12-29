import {
  Button,
  CHAR_ADVANCE,
  DPAD,
  drawText,
  drawTextRight,
  easeInOutQuad,
  easeOutQuad,
  FrameBuffer,
  linear,
  REPEAT_INTERVAL,
  Tween,
  type Easing,
  type Input,
  type Scene,
  type SceneContext,
  type Sprite,
  SpriteAnimator,
  slideLeft,
  slideRight,
} from 'age';
import type { Direction } from '../../entities/grid.ts';
import { Board, type Move } from '../../rules/board.ts';
import { FIELD_COLUMNS, FIELD_ROWS, GRID_COLUMNS, HUD_TOP, TILE_SIZE } from '../../entities/grid.ts';
import { parseLevel, type Level, type Point } from '../../rules/level.ts';
import { LEVELS } from '../../entities/levels.ts';
import { HUD_BG, HUD_LABEL, HUD_VALUE, PANEL_BG } from '../../palette.ts';
import { PanelMenu } from './PanelMenu.ts';
import { facingOf, type Facing, type Pose } from '../../entities/player.ts';
import type { Resources } from '../../resources.ts';
import { TitleScene } from '../TitleScene.ts';

const HUD_TEXT_Y = HUD_TOP + 4;

// Пауза перед экраном победы, чтобы игрок увидел, как последний ящик встал на место.
const WIN_PANEL_DELAY = 30;

// Насколько темнеет уровень под меню паузы, от 0 до 1.
const PAUSE_SHADE = 0.6;

// Длительность шага на одну клетку, в тиках, когда игрок уже идёт.
const WALK_DURATION = 8;
// Первый шаг с места длиннее: это окно, за которое можно отпустить стрелку и
// пройти ровно одну клетку. Чтобы не было паузы, решение «идти дальше»
// принимается ровно в конце этого шага (HOLD_DELAY).
const START_DURATION = 14;
// С ящиком игрок идёт в полтора раза медленнее и с разгоном и торможением на
// каждой клетке — так чувствуется вес ящика.
const PUSH_DURATION = 12;
// Отмена хода (B) быстрее обычного шага: равна интервалу автоповтора кнопок,
// чтобы при зажатой B ходы отматывались подряд без остановок.
const UNDO_DURATION = REPEAT_INTERVAL;
// Сколько тиков нужно держать стрелку, чтобы игрок пошёл дальше сам.
const HOLD_DELAY = START_DURATION;

// Разгон с места: скорость растёт равномерно и к концу клетки становится
// скоростью ходьбы, поэтому переход в следующий шаг идёт без рывка.
// Производная в конце равна START_DURATION / WALK_DURATION; нужно
// START_DURATION <= 2 * WALK_DURATION, иначе в начале шага будет откат назад.
const START_ACCELERATION = START_DURATION / WALK_DURATION - 1;
const startFromRest: Easing = (t) => START_ACCELERATION * t * t + (1 - START_ACCELERATION) * t;

interface MoveAnimation {
  readonly move: Move;
  // Сколько клетки ещё осталось пройти: от 1 в начале шага до 0 в конце.
  readonly remaining: Tween;
  // Отмена хода: игрок пятится назад, не разворачиваясь.
  readonly isUndo: boolean;
}

type Mode = 'playing' | 'paused' | 'won';

export class LevelScene implements Scene {
  private readonly resources: Resources;
  private readonly levelIndex: number;
  private readonly level: Level;
  private readonly offsetColumn: number;
  private readonly offsetRow: number;
  private readonly playerSprite: SpriteAnimator;
  // Пункты меню переключают сцены, а SceneManager доступен только из контекста.
  private pauseMenu!: PanelMenu;
  private winMenu!: PanelMenu;
  // Затемнённый уровень под меню паузы: он стоит, поэтому готовится один раз.
  private pauseBackdrop: FrameBuffer | null = null;
  private facing: Facing = 'down';
  private board: Board;
  private moves = 0;
  private mode: Mode = 'playing';
  private wonAtTick = 0;
  private animation: MoveAnimation | null = null;
  // Направление, нажатое во время анимации шага: выполнится сразу после неё,
  // чтобы быстрые нажатия не терялись.
  private queuedStep: Direction | null = null;

  constructor(resources: Resources, levelIndex = 0) {
    this.resources = resources;
    this.levelIndex = levelIndex;
    this.level = parseLevel(LEVELS[levelIndex]!);
    // Сдвиг целым числом тайлов, чтобы уровень совпадал с сеткой фона.
    this.offsetColumn = Math.floor((FIELD_COLUMNS - this.level.width) / 2);
    this.offsetRow = Math.floor((FIELD_ROWS - this.level.height) / 2);
    this.playerSprite = new SpriteAnimator(resources.player.down.idle);
    this.board = new Board(this.level);
  }

  enter({ scenes }: SceneContext): void {
    this.pauseMenu = new PanelMenu({
      title: 'PAUSED',
      hints: this.resources.hints,
      items: [
        { label: 'CONTINUE', onSelect: () => (this.mode = 'playing') },
        { label: 'RESTART', onSelect: () => this.restart() },
        { label: 'MAIN MENU', onSelect: () => scenes.switchTo(new TitleScene(this.resources), slideRight()) },
      ],
      onBack: () => (this.mode = 'playing'),
    });

    const isLast = this.levelIndex === LEVELS.length - 1;
    const nextIndex = isLast ? 0 : this.levelIndex + 1;
    this.winMenu = new PanelMenu({
      title: isLast ? 'ALL LEVELS CLEAR!' : 'LEVEL CLEAR!',
      hints: this.resources.hints,
      items: [
        {
          label: isLast ? 'START OVER' : 'NEXT LEVEL',
          onSelect: () => scenes.switchTo(new LevelScene(this.resources, nextIndex), slideLeft()),
        },
        { label: 'REPLAY', onSelect: () => this.restart() },
      ],
    });
  }

  update({ input, tick }: SceneContext): void {
    if (this.mode === 'paused') {
      this.pauseMenu.update(input);
      return;
    }

    this.animation?.remaining.update();
    if (this.mode === 'won' && this.isWinPanelVisible(tick)) this.winMenu.update(input);
    if (this.mode === 'playing') this.updatePlaying(input, tick);
    this.updatePlayerSprite(input);
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    if (this.mode === 'paused') {
      this.pauseBackdrop ??= this.createPauseBackdrop();
      screen.blit(this.pauseBackdrop, 0, 0);
      this.pauseMenu.draw(screen);
      return;
    }
    this.drawLevel(screen);
    if (this.mode === 'won' && this.isWinPanelVisible(tick)) this.winMenu.draw(screen);
  }

  private drawLevel(screen: FrameBuffer): void {
    this.drawField(screen);
    this.drawHud(screen);
  }

  private createPauseBackdrop(): FrameBuffer {
    const backdrop = new FrameBuffer();
    this.drawLevel(backdrop);
    backdrop.darken(PANEL_BG, PAUSE_SHADE);
    return backdrop;
  }

  private updatePlaying(input: Input, tick: number): void {
    if (input.isPressed(Button.Start)) {
      this.mode = 'paused';
      this.pauseBackdrop = null;
      this.pauseMenu.open();
      return;
    }
    if (input.isRepeated(Button.B)) {
      this.undo();
      return;
    }
    // При нескольких направлениях сразу берётся первое по списку.
    const pressed = DPAD.find(({ button }) => input.isPressed(button));
    if (pressed) this.queuedStep = pressed;
    if (this.isAnimating()) return;

    // Шаги разной длины (с ящиком и без), поэтому вместо автоповтора с
    // фиксированным интервалом: шаг закончился, а кнопку держат дольше
    // HOLD_DELAY — сразу следующий шаг, без остановки между клетками.
    const held = DPAD.find(({ button }) => input.heldTicks(button) >= HOLD_DELAY);
    const step = this.queuedStep ?? held;
    // Продолжение ходьбы без остановки: шаг по удержанию сразу после шага без
    // ящика. Во всех остальных случаях игрок трогается с места.
    const keepsWalking =
      this.queuedStep === null && this.animation?.move.pushedBox === null && !this.animation.isUndo;
    this.queuedStep = null;
    if (!step) return;

    // Поворачивается и при упоре в стену — видно, куда игрок пытался пойти.
    this.facing = facingOf(step);
    const move = this.board.tryMove(step);
    if (!move) return;

    this.animation = { move, remaining: this.stepTween(move, keepsWalking), isUndo: false };
    this.moves++;
    if (this.board.isSolved()) {
      this.mode = 'won';
      this.wonAtTick = tick;
      this.winMenu.open(`MOVES ${this.moves}`);
    }
  }

  // Поле возвращается в состояние до последнего хода сразу, а на экране игрок
  // (и ящик, если ход его сдвигал) отъезжает назад.
  private undo(): void {
    const move = this.board.undo();
    if (!move) return;

    const { dx, dy } = move.direction;
    this.facing = facingOf(move.direction);
    this.queuedStep = null;
    this.moves--;
    this.animation = {
      move: { direction: { dx: -dx, dy: -dy }, pushedBox: move.pushedBox },
      remaining: new Tween(1, 0, UNDO_DURATION, easeOutQuad),
      isUndo: true,
    };
  }

  private stepTween(move: Move, keepsWalking: boolean): Tween {
    if (move.pushedBox !== null) return new Tween(1, 0, PUSH_DURATION, easeInOutQuad);
    if (keepsWalking) return new Tween(1, 0, WALK_DURATION, linear);
    return new Tween(1, 0, START_DURATION, startFromRest);
  }

  private updatePlayerSprite(input: Input): void {
    let pose: Pose = 'idle';
    if (this.isAnimating()) pose = this.animation!.move.pushedBox === null ? 'walk' : 'push';
    else if (this.isPushingAgainstObstacle(input)) pose = 'push';
    // play не перезапускает ту же анимацию, поэтому при ходьбе подряд цикл
    // кадров продолжается с клетки на клетку.
    this.playerSprite.play(this.resources.player[this.facing][pose]);
    this.playerSprite.update();
  }

  // Стрелка зажата в сторону стены или ящика, который некуда сдвинуть: игрок
  // упирается руками, хотя хода нет.
  private isPushingAgainstObstacle(input: Input): boolean {
    if (this.mode !== 'playing') return false;
    const entry = DPAD.find(({ direction }) => direction === this.facing);
    if (!entry || !input.isDown(entry.button)) return false;
    return !this.board.canMove(entry);
  }

  private isAnimating(): boolean {
    return this.animation !== null && !this.animation.remaining.isDone;
  }

  private isWinPanelVisible(tick: number): boolean {
    return tick - this.wonAtTick >= WIN_PANEL_DELAY;
  }

  private restart(): void {
    this.board = new Board(this.level);
    this.moves = 0;
    this.mode = 'playing';
    this.animation = null;
    this.queuedStep = null;
    this.facing = 'down';
    this.playerSprite.play(this.resources.player.down.idle);
  }

  private drawField(screen: FrameBuffer): void {
    const { board } = this;
    const { tiles } = this.resources;
    const { level } = board;

    for (let row = 0; row < FIELD_ROWS; row++) {
      for (let col = 0; col < FIELD_COLUMNS; col++) {
        screen.drawSprite(tiles.background, col * TILE_SIZE, row * TILE_SIZE);
      }
    }

    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        const i = y * level.width + x;
        const tile = level.tiles[i];
        if (tile === 'wall') this.drawCell(screen, tiles.wall, { x, y });
        if (tile === 'floor') this.drawCell(screen, level.targets[i] ? tiles.target : tiles.floor, { x, y });
      }
    }

    board.boxes.forEach((box, index) => {
      // Подсветка цели включается, только когда ящик доехал до неё.
      const sprite = board.isTarget(box) && !this.isMoving(index) ? tiles.boxOnTarget : tiles.box;
      this.drawCell(screen, sprite, this.animatedPosition(box, index));
    });

    this.drawCell(screen, this.playerSprite.frame, this.animatedPosition(board.player, null));
  }

  // boxIndex === null — игрок.
  private isMoving(boxIndex: number | null): boolean {
    if (!this.isAnimating()) return false;
    return boxIndex === null || this.animation!.move.pushedBox === boxIndex;
  }

  // Логическая позиция на поле уже конечная, поэтому во время шага объект
  // рисуется со сдвигом назад, против направления движения.
  private animatedPosition(cell: Point, boxIndex: number | null): Point {
    if (!this.isMoving(boxIndex)) return cell;
    const { move, remaining } = this.animation!;
    return {
      x: cell.x - move.direction.dx * remaining.value,
      y: cell.y - move.direction.dy * remaining.value,
    };
  }

  // Позиция — в клетках, может быть дробной во время анимации.
  private drawCell(screen: FrameBuffer, sprite: Sprite, { x, y }: Point): void {
    const left = Math.round((this.offsetColumn + x) * TILE_SIZE);
    const top = Math.round((this.offsetRow + y) * TILE_SIZE);
    screen.drawSprite(sprite, left, top);
  }

  private drawHud(screen: FrameBuffer): void {
    screen.fillRect(0, HUD_TOP, GRID_COLUMNS * TILE_SIZE, TILE_SIZE, HUD_BG);
    this.drawHudField(screen, 1, 'MOVES', this.moves);
    this.drawHudField(screen, 11, 'LEVEL', this.levelIndex + 1);
  }

  // column — в тайлах; подпись слева, значение выровнено по правому краю поля шириной 8 тайлов.
  private drawHudField(screen: FrameBuffer, column: number, label: string, value: number): void {
    const x = column * TILE_SIZE;
    drawText(screen, x, HUD_TEXT_Y, label, HUD_LABEL);
    const text = String(value);
    const right = x + 8 * TILE_SIZE - CHAR_ADVANCE;
    drawTextRight(screen, right, HUD_TEXT_Y, text, HUD_VALUE);
  }
}
