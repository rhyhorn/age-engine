import type { PanelStyle } from 'age';
import { PANEL_BORDER, PANEL_FILL, PANEL_TRIM, STACK_EMPTY } from '../../palette.ts';

/** Квадратная ячейка под иконку 16×16: стек ударов, панель предметов. */
export const SLOT_SIZE = 20;
export const SLOT_GAP = 2;

export const FILLED_SLOT: PanelStyle = { borders: [PANEL_BORDER, PANEL_TRIM], fill: PANEL_FILL };
export const EMPTY_SLOT: PanelStyle = { borders: [PANEL_BORDER, STACK_EMPTY], fill: PANEL_FILL };
