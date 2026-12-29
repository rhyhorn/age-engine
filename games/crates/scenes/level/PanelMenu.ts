import {
  Button,
  Menu,
  SCREEN_WIDTH,
  drawPanel,
  drawTextCentered,
  type FrameBuffer,
  type Input,
  type MenuItem,
  type PanelStyle,
} from 'age';
import { HUD_TOP } from '../../entities/grid.ts';
import { ACCENT, HUD_LABEL, HUD_VALUE, PANEL_BG, PANEL_BORDER } from '../../palette.ts';
import type { Hints } from '../../resources.ts';

const PANEL_WIDTH = 160;
const PADDING = 8;
const LINE_GAP = 12;
const MENU_GAP = 20;
const MENU_ITEM_SPACING = 16;
const MENU_BAR_HEIGHT = 10;
// Рамка в 2 px — два слоя одного цвета.
const PANEL: PanelStyle = { borders: [PANEL_BORDER, PANEL_BORDER], fill: PANEL_BG };

export interface PanelMenuOptions {
  readonly title: string;
  readonly items: readonly MenuItem[];
  readonly hints: Hints;
  // Без onBack кнопка B ничего не делает: из панели можно выйти только пунктом меню.
  readonly onBack?: () => void;
}

export class PanelMenu {
  private readonly title: string;
  private readonly menu: Menu;
  private readonly hints: Hints;
  private readonly onBack: (() => void) | undefined;
  private subtitle = '';

  constructor({ title, items, hints, onBack }: PanelMenuOptions) {
    this.hints = hints;
    this.title = title;
    this.onBack = onBack;
    this.menu = new Menu(items, {
      textColor: HUD_VALUE,
      selectedTextColor: PANEL_BG,
      barColor: ACCENT,
      barWidth: 112,
      itemSpacing: MENU_ITEM_SPACING,
    });
  }

  open(subtitle = ''): void {
    this.subtitle = subtitle;
    this.menu.selected = 0;
  }

  update(input: Input): void {
    if (this.onBack && input.isPressed(Button.B)) {
      this.onBack();
      return;
    }
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    const titleY = PADDING;
    const subtitleY = titleY + LINE_GAP;
    const menuY = (this.subtitle ? subtitleY : titleY) + MENU_GAP;
    const menuBottom = menuY + (this.menu.items.length - 1) * MENU_ITEM_SPACING + MENU_BAR_HEIGHT;
    const hintY = menuBottom + PADDING;
    const height = hintY + PADDING * 2;

    const x = Math.floor((SCREEN_WIDTH - PANEL_WIDTH) / 2);
    const y = Math.floor((HUD_TOP - height) / 2);

    drawPanel(screen, x, y, PANEL_WIDTH, height, PANEL);
    drawTextCentered(screen, y + titleY, this.title, ACCENT);
    if (this.subtitle) drawTextCentered(screen, y + subtitleY, this.subtitle, HUD_VALUE);
    this.menu.draw(screen, y + menuY);
    const hint = this.onBack ? this.hints.confirmOrBack : this.hints.confirm;
    drawTextCentered(screen, y + hintY, hint, HUD_LABEL);
  }
}
