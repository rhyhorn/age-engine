import { rgb, type CornersStyle, type GaugeStyle, type PanelStyle } from 'age';

const OUTLINE = rgb(21, 19, 31);

export const INK = OUTLINE;
export const SHADOW = rgb(32, 24, 32);

export const TRAY: PanelStyle = { borders: [OUTLINE, rgb(138, 106, 72)], fill: rgb(35, 66, 66) };
/** Плашки атаки и здоровья на картах. */
export const BADGE: PanelStyle = { borders: [OUTLINE], fill: rgb(240, 232, 208) };
/** Остаток в слоте, который принимает любые кубики. */
export const SLOT_NUMBER = rgb(226, 214, 190);
/** Плашка заряженной способности. */
export const ABILITY_READY: PanelStyle = { borders: [OUTLINE], fill: rgb(248, 206, 96) };
/** Знак на плашке способности, которую нельзя применить: не заряжена или её ещё нет. */
export const STUB = rgb(150, 136, 116);
export const SLOT: PanelStyle = { borders: [rgb(24, 46, 50)], fill: rgb(29, 55, 58) };

/** Шкала удержания кнопки. */
export const GAUGE: GaugeStyle = {
  borders: [OUTLINE, rgb(138, 106, 72)],
  fill: rgb(35, 42, 52),
  bar: rgb(248, 206, 96),
};

export const DAMAGE = rgb(200, 48, 48);
/** Всплывающие «-N» и «+N»: ярче чисел на плашках, потому что лежат на портрете и на досках. */
export const DAMAGE_LABEL = rgb(236, 32, 40);
export const GAIN_LABEL = rgb(96, 226, 120);
/** Хорошее для игрока: лечение, ослабленная атака врага. */
export const GAIN = rgb(32, 124, 64);
export const DEFEAT_PANEL: PanelStyle = {
  borders: [OUTLINE, rgb(138, 106, 72), OUTLINE],
  fill: rgb(35, 42, 52),
};
export const DEFEAT_TITLE = rgb(232, 104, 92);

export const HINT = rgb(226, 214, 190);
export const HINT_ICON = { fill: HINT, letter: OUTLINE };

export const COIN_TEXT = rgb(248, 220, 140);
export const COIN_FLASH = rgb(255, 250, 220);

export const CURSOR: CornersStyle = { color: rgb(255, 214, 92), length: 6, thickness: 2 };
/** Слот, куда подходит выбранный кубик. Цвет читается и на тёмных слотах, и на светлых плашках. */
export const MATCH: CornersStyle = { color: rgb(64, 204, 104), length: 5 };
