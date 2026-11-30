import { SCREEN_WIDTH, clamp, drawText, easeInQuad, lerp, rgb, type Color, type FrameBuffer } from 'age';
import { pieceCells, pieceSize } from './pieces.ts';
import {
  BG,
  BLOCK_LIGHT,
  BLOCK_SHADOW,
  DIM,
  FG,
  FLASH_RGB,
  FRAME,
  GRID,
  PIECE_COLORS,
  PIECE_RGB,
  WELL_BG,
  WELL_BG_RGB,
  type Rgb,
} from './palette.ts';
import type { Hints } from './resources.ts';
import { WELL_HEIGHT, WELL_WIDTH, type Well } from './well.ts';

const CELL = 11;
const WELL_X = Math.floor((SCREEN_WIDTH - WELL_WIDTH * CELL) / 2);
const WELL_Y = 10;
const LEFT_X = 12;
const RIGHT_X = WELL_X + WELL_WIDTH * CELL + 14;

function drawBlock(screen: FrameBuffer, x: number, y: number, kind: number): void {
  const size = CELL - 1;
  screen.fillRect(x, y, size, size, PIECE_COLORS[kind]!);
  screen.fillRect(x, y, size, 1, BLOCK_LIGHT);
  screen.fillRect(x, y, 1, size, BLOCK_LIGHT);
  screen.fillRect(x, y + size - 1, size, 1, BLOCK_SHADOW);
  screen.fillRect(x + size - 1, y, 1, size, BLOCK_SHADOW);
}

/** Часть исчезновения, за которую клетки вспыхивают белым; дальше они сжимаются и гаснут. */
const FLASH_PART = 0.3;
/** Насколько крайние столбцы отстают от средних: строка тает от центра к краям. */
const WAVE_LAG = 0.4;

function mixColor(from: Rgb, to: Rgb, t: number): Color {
  return rgb(
    Math.round(lerp(from[0], to[0], t)),
    Math.round(lerp(from[1], to[1], t)),
    Math.round(lerp(from[2], to[2], t)),
  );
}

function drawVanishingBlock(screen: FrameBuffer, column: number, px: number, py: number, kind: number, progress: number): void {
  const half = WELL_WIDTH / 2;
  const lag = (Math.abs(column + 0.5 - half) / half) * WAVE_LAG;
  const t = clamp((progress - lag) / (1 - WAVE_LAG), 0, 1);
  if (t === 0) {
    drawBlock(screen, px, py, kind);
    return;
  }
  const full = CELL - 1;
  if (t < FLASH_PART) {
    screen.fillRect(px, py, full, full, mixColor(PIECE_RGB[kind]!, FLASH_RGB, t / FLASH_PART));
    return;
  }
  const fade = easeInQuad((t - FLASH_PART) / (1 - FLASH_PART));
  const size = Math.round(full * (1 - fade));
  const inset = Math.floor((full - size) / 2);
  screen.fillRect(px + inset, py + inset, size, size, mixColor(FLASH_RGB, WELL_BG_RGB, fade));
}

function drawLabel(screen: FrameBuffer, y: number, label: string, value: number): void {
  drawText(screen, LEFT_X, y, label, DIM);
  drawText(screen, LEFT_X, y + 11, String(value), FG);
}

/** Стакан, фигура с тенью и боковые панели. */
export function drawGame(screen: FrameBuffer, well: Well, hints: Hints): void {
  screen.clear(BG);

  screen.strokeRect(WELL_X - 2, WELL_Y - 2, WELL_WIDTH * CELL + 3, WELL_HEIGHT * CELL + 3, FRAME);
  screen.fillRect(WELL_X - 1, WELL_Y - 1, WELL_WIDTH * CELL + 1, WELL_HEIGHT * CELL + 1, WELL_BG);
  const clearing = well.isClearing;
  for (let y = 0; y < WELL_HEIGHT; y++) {
    for (let x = 0; x < WELL_WIDTH; x++) {
      const px = WELL_X + x * CELL;
      const py = WELL_Y + y * CELL;
      const value = well.cell(x, y);
      if (value === 0) screen.setPixel(px + 4, py + 4, GRID);
      else if (clearing && well.clearingRows.includes(y)) drawVanishingBlock(screen, x, px, py, value - 1, well.clearProgress);
      else drawBlock(screen, px, py, value - 1);
    }
  }

  drawPiece(screen, well);
  drawSidePanels(screen, well, hints);
}

/** Падающая фигура и её тень. Пока строки исчезают, фигура уже лежит в стакане. */
function drawPiece(screen: FrameBuffer, well: Well): void {
  if (well.isClearing) return;
  const { kind, rotation, x, y } = well.piece;
  const cells = pieceCells(kind, rotation);
  if (!well.isOver) {
    const ghostY = well.dropY();
    for (const [cx, cy] of cells) {
      if (ghostY + cy < 0) continue;
      screen.strokeRect(WELL_X + (x + cx) * CELL, WELL_Y + (ghostY + cy) * CELL, CELL - 1, CELL - 1, PIECE_COLORS[kind]!);
    }
  }
  for (const [cx, cy] of cells) {
    if (y + cy < 0) continue;
    drawBlock(screen, WELL_X + (x + cx) * CELL, WELL_Y + (y + cy) * CELL, kind);
  }
}

function drawSidePanels(screen: FrameBuffer, well: Well, hints: Hints): void {
  drawLabel(screen, WELL_Y, 'SCORE', well.score);
  drawLabel(screen, WELL_Y + 32, 'LINES', well.lines);
  drawLabel(screen, WELL_Y + 64, 'LEVEL', well.level + 1);

  drawText(screen, RIGHT_X, WELL_Y, 'NEXT', DIM);
  const nextSize = pieceSize(well.next);
  const nextLeft = RIGHT_X + Math.floor(((4 - nextSize) * CELL) / 2);
  for (const [cx, cy] of pieceCells(well.next, 0)) {
    drawBlock(screen, nextLeft + cx * CELL, WELL_Y + 14 + cy * CELL, well.next);
  }

  drawText(screen, RIGHT_X, 150, hints.controls, DIM);
}
