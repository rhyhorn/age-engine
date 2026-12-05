import { rgb, type PanelStyle } from 'age';

export const ROOM = rgb(16, 20, 24);
export const TEXT = rgb(244, 240, 230);
export const DIM = rgb(130, 160, 140);
export const GOLD = rgb(242, 193, 78);
export const RED = rgb(224, 90, 90);
export const SUIT_RED = rgb(200, 48, 48);
export const SUIT_BLACK = rgb(26, 20, 32);
export const SLOT = rgb(23, 85, 55);
export const STACK_GAIN = rgb(130, 230, 120);
export const STACK_FLASH = rgb(255, 240, 170);
export const WIN_FRAME = rgb(255, 222, 110);

export const SEAT_PANEL: PanelStyle = {
  borders: [rgb(10, 16, 12), rgb(120, 92, 44)],
  fill: rgb(18, 38, 28),
  highlight: rgb(30, 58, 42),
};
export const SEAT_PANEL_TURN: PanelStyle = {
  borders: [rgb(10, 16, 12), GOLD],
  fill: rgb(18, 38, 28),
  highlight: rgb(30, 58, 42),
};

export const BUTTON: PanelStyle = { borders: [rgb(10, 16, 12)], fill: rgb(36, 64, 47), highlight: rgb(52, 86, 64) };
export const BUTTON_SELECTED: PanelStyle = { borders: [rgb(10, 16, 12)], fill: GOLD, highlight: rgb(255, 226, 140) };
export const BUTTON_DISABLED: PanelStyle = { borders: [rgb(10, 16, 12)], fill: rgb(28, 36, 32) };
export const BUTTON_TEXT = TEXT;
export const BUTTON_TEXT_SELECTED = rgb(26, 20, 32);
export const BUTTON_TEXT_DISABLED = rgb(70, 84, 76);

export const DIALOG: PanelStyle = {
  borders: [rgb(10, 16, 12), GOLD, rgb(10, 16, 12)],
  fill: rgb(18, 38, 28),
  highlight: rgb(30, 58, 42),
};
