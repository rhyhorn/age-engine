import { rgb } from 'age';

/** Компоненты цвета — для цветов, которые смешиваются в игре (исчезновение строк). */
export type Rgb = readonly [r: number, g: number, b: number];

export const WELL_BG_RGB: Rgb = [24, 28, 44];
export const FLASH_RGB: Rgb = [255, 255, 255];

export const BG = rgb(14, 16, 28);
export const WELL_BG = rgb(...WELL_BG_RGB);
export const GRID = rgb(32, 37, 56);
export const FRAME = rgb(90, 100, 140);
export const FG = rgb(240, 240, 250);
export const DIM = rgb(120, 130, 165);
export const ACCENT = rgb(255, 200, 64);
export const BLOCK_LIGHT = rgb(235, 235, 245);
export const BLOCK_SHADOW = rgb(10, 10, 18);

/** Цвет фигуры по её номеру (порядок — как в pieces.ts). */
export const PIECE_RGB: readonly Rgb[] = [
  [64, 196, 220], // I
  [232, 200, 64], // O
  [170, 96, 220], // T
  [96, 200, 96], // S
  [224, 84, 84], // Z
  [80, 120, 230], // J
  [236, 146, 56], // L
];

export const PIECE_COLORS = PIECE_RGB.map((color) => rgb(...color));
