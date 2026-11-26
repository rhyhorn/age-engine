import { SCREEN_HEIGHT, SCREEN_WIDTH, drawText, measureText, type FrameBuffer } from 'age';
import { cardValue } from '../cards/effects.ts';
import type { CardInstance } from '../cards/types.ts';
import { CARD_SELECTION, CARD_VALUE, PANEL_BORDER, PANEL_FILL, PANEL_HIGHLIGHT, PANEL_TRIM } from '../palette.ts';
import type { Resources } from '../resources.ts';

const CARD_GAP = 4;
const PANEL_PADDING = 6;
const BOTTOM_MARGIN = 6;
const ICON_TOP = 6;
// Плашка под число в card.png — строки 27..35.
const VALUE_TOP = 28;
const SELECTED_LIFT = 4;

function drawSelection(screen: FrameBuffer, x: number, y: number, w: number, h: number): void {
  screen.fillRect(x, y, w, 1, CARD_SELECTION);
  screen.fillRect(x, y + h - 1, w, 1, CARD_SELECTION);
  screen.fillRect(x, y, 1, h, CARD_SELECTION);
  screen.fillRect(x + w - 1, y, 1, h, CARD_SELECTION);
}

/** Панель с картами руки внизу экрана. selected — индекс выбранной карты или null, если выбора нет. */
export function drawHand(
  screen: FrameBuffer,
  resources: Resources,
  cards: readonly CardInstance[],
  selected: number | null,
): void {
  if (cards.length === 0) return;
  const { card: frame, cardIcons } = resources;
  const cardsWidth = cards.length * frame.width + Math.max(0, cards.length - 1) * CARD_GAP;
  const panelWidth = cardsWidth + PANEL_PADDING * 2;
  const panelHeight = frame.height + PANEL_PADDING * 2;
  const panelX = Math.floor((SCREEN_WIDTH - panelWidth) / 2);
  const panelY = SCREEN_HEIGHT - BOTTOM_MARGIN - panelHeight;

  screen.fillRect(panelX, panelY, panelWidth, panelHeight, PANEL_BORDER);
  screen.fillRect(panelX + 1, panelY + 1, panelWidth - 2, panelHeight - 2, PANEL_TRIM);
  screen.fillRect(panelX + 2, panelY + 2, panelWidth - 4, panelHeight - 4, PANEL_FILL);
  screen.fillRect(panelX + 2, panelY + 2, panelWidth - 4, 1, PANEL_HIGHLIGHT);

  cards.forEach((card, i) => {
    const x = panelX + PANEL_PADDING + i * (frame.width + CARD_GAP);
    const isSelected = i === selected;
    const y = panelY + PANEL_PADDING - (isSelected ? SELECTED_LIFT : 0);
    if (isSelected) drawSelection(screen, x - 2, y - 2, frame.width + 4, frame.height + 4);
    screen.drawSprite(frame, x, y);
    const icon = cardIcons[card.def.icon];
    screen.drawSprite(icon, x + Math.floor((frame.width - icon.width) / 2), y + ICON_TOP);
    const value = cardValue(card.def);
    if (value === null) return;
    const text = String(value);
    drawText(screen, x + Math.floor((frame.width - measureText(text).width) / 2), y + VALUE_TOP, text, CARD_VALUE);
  });
}
