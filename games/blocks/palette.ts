import { rgb } from 'age';

export const BG = rgb(14, 16, 28);
export const WELL_BG = rgb(24, 28, 44);
/** Вспышка исчезающей строки. */
export const FLASH = rgb(255, 255, 255);
export const GRID = rgb(32, 37, 56);
export const FRAME = rgb(90, 100, 140);
export const FG = rgb(240, 240, 250);
export const DIM = rgb(120, 130, 165);
export const ACCENT = rgb(255, 200, 64);
export const BLOCK_LIGHT = rgb(235, 235, 245);
export const BLOCK_SHADOW = rgb(10, 10, 18);

/** Цвет фигуры по её номеру (порядок — как в pieces.ts). */
export const PIECE_COLORS = [
  rgb(64, 196, 220), // I
  rgb(232, 200, 64), // O
  rgb(170, 96, 220), // T
  rgb(96, 200, 96), // S
  rgb(224, 84, 84), // Z
  rgb(80, 120, 230), // J
  rgb(236, 146, 56), // L
];
