import {
  Button,
  CHAR_ADVANCE,
  drawText,
  measureText,
  type ButtonMask,
  type FrameBuffer,
  type Input,
  type Scene,
  type SceneContext,
  type Sprite,
  slideLeft,
  slideRight,
} from 'age';
import { TILES_IMAGE } from '../assetPaths.ts';
import { Board, type Direction } from '../board.ts';
import { FIELD_COLUMNS, FIELD_ROWS, GRID_COLUMNS, HUD_TOP, TILE_SIZE } from '../grid.ts';
import { parseLevel, type Level } from '../level.ts';
import { LEVELS } from '../levels.ts';
import { HUD_BG, HUD_LABEL, HUD_VALUE } from '../palette.ts';
import { PanelMenu } from '../PanelMenu.ts';
import { sliceTiles, type TileSprites } from '../tiles.ts';
import { TitleScene } from './TitleScene.ts';

const HUD_TEXT_Y = HUD_TOP + 4;

// Пауза перед экраном победы, чтобы игрок увидел, как последний ящик встал на место.
const WIN_PANEL_DELAY = 30;

type Mode = 'playing' | 'paused' | 'won';

const DIRECTIONS: readonly (readonly [ButtonMask, Direction])[] = [
  [Button.Up, { dx: 0, dy: -1 }],
  [Button.Down, { dx: 0, dy: 1 }],
  [Button.Left, { dx: -1, dy: 0 }],
  [Button.Right, { dx: 1, dy: 0 }],
];

export class LevelScene implements Scene {
  private readonly levelIndex: number;
  private pauseMenu!: PanelMenu;
  private winMenu!: PanelMenu;
  private tiles!: TileSprites;
  private level!: Level;
  private board!: Board;
  private offsetColumn = 0;
  private offsetRow = 0;
  private moves = 0;
  private mode: Mode = 'playing';
  private wonAtTick = 0;

  constructor(levelIndex = 0) {
    this.levelIndex = levelIndex;
  }

  enter({ assets, scenes }: SceneContext): void {
    this.tiles = sliceTiles(assets.image(TILES_IMAGE));
    this.level = parseLevel(LEVELS[this.levelIndex]!);
    // Сдвиг целым числом тайлов, чтобы уровень совпадал с сеткой фона.
    this.offsetColumn = Math.floor((FIELD_COLUMNS - this.level.width) / 2);
    this.offsetRow = Math.floor((FIELD_ROWS - this.level.height) / 2);

    this.pauseMenu = new PanelMenu({
      title: 'PAUSED',
      items: [
        { label: 'CONTINUE', onSelect: () => (this.mode = 'playing') },
        { label: 'RESTART', onSelect: () => this.restart() },
        { label: 'MAIN MENU', onSelect: () => scenes.switchTo(new TitleScene(), slideRight()) },
      ],
      onBack: () => (this.mode = 'playing'),
    });

    const isLast = this.levelIndex === LEVELS.length - 1;
    const nextIndex = isLast ? 0 : this.levelIndex + 1;
    this.winMenu = new PanelMenu({
      title: isLast ? 'ALL LEVELS CLEAR!' : 'LEVEL CLEAR!',
      items: [
        {
          label: isLast ? 'START OVER' : 'NEXT LEVEL',
          onSelect: () => scenes.switchTo(new LevelScene(nextIndex), slideLeft()),
        },
        { label: 'REPLAY', onSelect: () => this.restart() },
      ],
    });

    this.restart();
  }

  update({ input, tick }: SceneContext): void {
    switch (this.mode) {
      case 'paused':
        this.pauseMenu.update(input);
        return;
      case 'won':
        if (this.isWinPanelVisible(tick)) this.winMenu.update(input);
        return;
      case 'playing':
        this.updatePlaying(input, tick);
    }
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    this.drawField(screen);
    this.drawHud(screen);
    if (this.mode === 'paused') this.pauseMenu.draw(screen);
    if (this.mode === 'won' && this.isWinPanelVisible(tick)) this.winMenu.draw(screen);
  }

  private updatePlaying(input: Input, tick: number): void {
    if (input.isPressed(Button.Start)) {
      this.mode = 'paused';
      this.pauseMenu.open();
      return;
    }
    // Один шаг за тик: при нескольких зажатых направлениях берётся первое по списку.
    const step = DIRECTIONS.find(([button]) => input.isRepeated(button));
    if (!step || !this.board.tryMove(step[1])) return;

    this.moves++;
    if (this.board.isSolved()) {
      this.mode = 'won';
      this.wonAtTick = tick;
      this.winMenu.open(`MOVES ${this.moves}`);
    }
  }

  private isWinPanelVisible(tick: number): boolean {
    return tick - this.wonAtTick >= WIN_PANEL_DELAY;
  }

  private restart(): void {
    this.board = new Board(this.level);
    this.moves = 0;
    this.mode = 'playing';
  }

  private drawField(screen: FrameBuffer): void {
    const { tiles, board } = this;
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
        if (tile === 'wall') this.drawCell(screen, tiles.wall, x, y);
        if (tile === 'floor') this.drawCell(screen, level.targets[i] ? tiles.target : tiles.floor, x, y);
      }
    }

    for (const box of board.boxes) {
      this.drawCell(screen, board.isTarget(box) ? tiles.boxOnTarget : tiles.box, box.x, box.y);
    }

    this.drawCell(screen, tiles.player, board.player.x, board.player.y);
  }

  private drawCell(screen: FrameBuffer, sprite: Sprite, x: number, y: number): void {
    screen.drawSprite(sprite, (this.offsetColumn + x) * TILE_SIZE, (this.offsetRow + y) * TILE_SIZE);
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
    drawText(screen, right - measureText(text).width, HUD_TEXT_Y, text, HUD_VALUE);
  }
}
