import { GLYPH_HEIGHT, GridLayout, SCREEN_HEIGHT, SCREEN_WIDTH, drawPanel, drawText, drawTextCentered, measureText, type FrameBuffer, type PanelStyle } from 'age';
import { cardValue } from '../cards/effects.ts';
import type { CardInstance } from '../cards/types.ts';
import { CARD_NAME, CARD_SELECTION, CARD_VALUE, PANEL_BORDER, PANEL_FILL, PANEL_HIGHLIGHT, PANEL_TRIM } from '../palette.ts';
import type { Resources } from '../resources.ts';

const CARD_GAP = 4;
const PANEL_PADDING = 6;
const BOTTOM_MARGIN = 6;
const ICON_TOP = 6;
// Плашка под число в card.png — строки 27..35.
const VALUE_TOP = 28;
const SELECTED_LIFT = 4;
// Имя выбранной карты — над панелью, в щели между сердечками бойцов и панелью.
const NAME_GAP = 1;

const PANEL: PanelStyle = { borders: [PANEL_BORDER, PANEL_TRIM], fill: PANEL_FILL, highlight: PANEL_HIGHLIGHT };

/** Панель с картами руки внизу экрана и имя выбранной карты над ней. selected — индекс выбранной карты или null, если выбора нет. */
export function drawHand(
  screen: FrameBuffer,
  resources: Resources,
  cards: readonly CardInstance[],
  selected: number | null,
): void {
  if (cards.length === 0) return;
  const { card: frame, cardIcons } = resources;
  const row = new GridLayout({ count: cards.length, cellWidth: frame.width, cellHeight: frame.height, gap: CARD_GAP });
  const panelWidth = row.width + PANEL_PADDING * 2;
  const panelHeight = frame.height + PANEL_PADDING * 2;
  const panelX = Math.floor((SCREEN_WIDTH - panelWidth) / 2);
  const panelY = SCREEN_HEIGHT - BOTTOM_MARGIN - panelHeight;

  drawPanel(screen, panelX, panelY, panelWidth, panelHeight, PANEL);
  if (selected !== null) drawTextCentered(screen, panelY - NAME_GAP - GLYPH_HEIGHT, cards[selected]!.def.name, CARD_NAME);

  cards.forEach((card, i) => {
    const x = panelX + PANEL_PADDING + row.x(i);
    const isSelected = i === selected;
    const y = panelY + PANEL_PADDING - (isSelected ? SELECTED_LIFT : 0);
    if (isSelected) screen.strokeRect(x - 2, y - 2, frame.width + 4, frame.height + 4, CARD_SELECTION);
    screen.drawSprite(frame, x, y);
    const icon = cardIcons[card.def.icon];
    screen.drawSprite(icon, x + Math.floor((frame.width - icon.width) / 2), y + ICON_TOP);
    const value = cardValue(card.def);
    if (value === null) return;
    const text = String(value);
    drawText(screen, x + Math.floor((frame.width - measureText(text).width) / 2), y + VALUE_TOP, text, CARD_VALUE);
  });
}
