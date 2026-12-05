import { drawPanel, type FrameBuffer, type PanelStyle } from 'age';
import { ITEMS, type ItemType } from '../items/items.ts';
import { SIDEBAR_WIDTH } from '../ui/layout.ts';
import type { Modifier } from '../teeth/modifiers.ts';
import { HINT_BORDER, HINT_FILL, SIDEBAR_EDGE, type HintColor } from '../palette.ts';
import { SMALL_CHAR_ADVANCE, SMALL_GLYPH_HEIGHT, type SmallFont } from '../ui/smallFont.ts';
import { isHelpful, isModifierProperty, type ToothProperty, type ToothSlot } from '../teeth/teeth.ts';

export type HintFont = SmallFont<HintColor>;

/**
 * Строка подсказки: по центру или, если есть `right`, — `left` по левому краю, `right` по
 * правому (название свойства и его значение).
 */
export interface HintLine {
  readonly left: string;
  readonly right?: string;
  readonly color: HintColor;
}

/** Рамка левой панели — 3 px: подсказка занимает всю ширину внутри неё. */
const SIDEBAR_BORDER = 3;
const PANEL_X = SIDEBAR_BORDER;
const PANEL_WIDTH = SIDEBAR_WIDTH - SIDEBAR_BORDER * 2;
/** Вверху левой панели, над ртом. */
const PANEL_Y = 5;
const PANEL_HEIGHT = 38;
const PADDING = 2;
const LINE_HEIGHT = SMALL_GLYPH_HEIGHT + 1;
const MAX_LINES = Math.floor((PANEL_HEIGHT - PADDING * 2 + 1) / LINE_HEIGHT);
/** Столько символов шрифта 3×5 помещается в строку. */
const MAX_CHARS = Math.floor((PANEL_WIDTH - PADDING * 2 + 1) / SMALL_CHAR_ADVANCE);

const PANEL: PanelStyle = { borders: [HINT_BORDER], fill: HINT_FILL };

/** Перенос по словам: строки не длиннее `maxChars`; слово длиннее строки остаётся целым. */
export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Предмет: название золотом, под ним описание. */
export function itemHint(item: ItemType): HintLine[] {
  const { name, description } = ITEMS[item];
  return [
    { left: name, color: 'gold' },
    ...wrapText(description, MAX_CHARS).map((left): HintLine => ({ left, color: 'light' })),
  ];
}

/** Как свойство зуба называется в подсказке — не длиннее 8 символов, чтобы рядом влезло `+100%`. */
const MODIFIER_NAMES: Record<Modifier, string> = {
  attackChance: 'PHYSICAL',
  magicChance: 'MAGIC',
  appleChance: 'APPLES',
  chestChance: 'CHESTS',
  spikesChance: 'SPIKES',
};

function propertyLine(property: ToothProperty): HintLine {
  const color: HintColor = isHelpful(property) ? 'gold' : 'red';
  if (!isModifierProperty(property)) {
    return { left: 'GOLD', right: `X${signed(property.goldMultiplier)}`, color };
  }
  return { left: MODIFIER_NAMES[property.modifier], right: `${signed(property.value)}%`, color };
}

function signed(value: number): string {
  return `${value < 0 ? '' : '+'}${value}`;
}

/**
 * Зуб: название, под ним свойства — шанс попасть на такие клетки или множитель золота.
 * Усиления золотом, ослабления красным, как в комнате зубов.
 */
export function toothHint(tooth: ToothSlot): HintLine[] {
  if (tooth === null) return [{ left: 'EMPTY SOCKET', color: 'dim' }];
  return [{ left: `${tooth.name} TOOTH`, color: 'light' }, ...tooth.properties.map(propertyLine)];
}

/**
 * Подсказка: тёмная рамка с золотой каймой, внутри — описание того, что под курсором, мелким
 * шрифтом, по вертикали по центру. Рамка видна всегда, текст — только когда есть что описать.
 */
export function drawHint(screen: FrameBuffer, lines: readonly HintLine[] | null, font: HintFont): void {
  screen.fillRect(PANEL_X, PANEL_Y - 1, PANEL_WIDTH, 1, SIDEBAR_EDGE);
  drawPanel(screen, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, PANEL);
  if (lines === null) return;

  const shown = lines.slice(0, MAX_LINES);
  const top = PANEL_Y + Math.floor((PANEL_HEIGHT - (shown.length * LINE_HEIGHT - 1)) / 2);
  const left = PANEL_X + PADDING + 1;
  const right = PANEL_X + PANEL_WIDTH - PADDING - 1;
  shown.forEach((line, index) => {
    const y = top + index * LINE_HEIGHT;
    if (line.right === undefined) {
      font.draw(screen, PANEL_X + Math.floor((PANEL_WIDTH - font.measure(line.left)) / 2), y, line.left, line.color);
      return;
    }
    font.draw(screen, left, y, line.left, line.color);
    font.draw(screen, right - font.measure(line.right), y, line.right, line.color);
  });
}
