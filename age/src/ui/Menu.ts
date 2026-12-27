import { rgb, type Color } from '../graphics/color.ts';
import { GLYPH_HEIGHT } from '../graphics/font.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { drawTextCentered, measureText } from '../graphics/text.ts';
import { drawTextWave, type TextWave } from '../graphics/textWave.ts';
import { Button, type Input } from '../input/InputState.ts';
import { wrap } from '../math/wrap.ts';

export interface MenuItem {
  readonly label: string;
  readonly onSelect?: () => void;
}

export interface MenuStyle {
  readonly textColor: Color;
  readonly selectedTextColor: Color;
  readonly barColor: Color;
  readonly itemSpacing: number;
  readonly barWidth: number | 'auto';
  readonly barPaddingX: number;
  readonly barPaddingY: number;
  /** Волна по буквам выбранного пункта; null — текст неподвижен. */
  readonly selectedWave: Partial<TextWave> | null;
}

export const DEFAULT_MENU_STYLE: MenuStyle = {
  textColor: rgb(255, 255, 255),
  selectedTextColor: rgb(0, 0, 0),
  barColor: rgb(255, 200, 64),
  itemSpacing: 16,
  barWidth: 'auto',
  barPaddingX: 8,
  barPaddingY: 2,
  selectedWave: null,
};

export class Menu {
  readonly items: readonly MenuItem[];
  readonly style: MenuStyle;
  private selectedIndex = 0;
  private ticks = 0;

  constructor(items: readonly MenuItem[], style: Partial<MenuStyle> = {}) {
    if (items.length === 0) throw new Error('Menu: нужен хотя бы один пункт');
    this.items = items;
    this.style = { ...DEFAULT_MENU_STYLE, ...style };
  }

  get selected(): number {
    return this.selectedIndex;
  }

  set selected(index: number) {
    this.selectedIndex = wrap(index, this.items.length);
  }

  get selectedItem(): MenuItem {
    return this.items[this.selectedIndex]!;
  }

  update(input: Input): void {
    this.ticks++;
    if (input.isRepeated(Button.Down)) this.selected++;
    if (input.isRepeated(Button.Up)) this.selected--;
    if (input.isPressed(Button.A) || input.isPressed(Button.Start)) this.selectedItem.onSelect?.();
  }

  draw(screen: FrameBuffer, top: number): void {
    const { textColor, selectedTextColor, barColor, itemSpacing, barPaddingY, selectedWave } = this.style;
    const barWidth = this.resolveBarWidth();
    const barX = Math.floor((screen.width - barWidth) / 2);

    this.items.forEach((item, i) => {
      const y = top + i * itemSpacing;
      const isSelected = i === this.selectedIndex;
      if (isSelected) {
        screen.fillRect(barX, y - barPaddingY, barWidth, GLYPH_HEIGHT + barPaddingY * 2, barColor);
      }
      if (isSelected && selectedWave) {
        const x = Math.floor((screen.width - measureText(item.label).width) / 2);
        drawTextWave(screen, x, y, item.label, selectedTextColor, this.ticks, selectedWave);
      } else {
        drawTextCentered(screen, y, item.label, isSelected ? selectedTextColor : textColor);
      }
    });
  }

  private resolveBarWidth(): number {
    const { barWidth, barPaddingX } = this.style;
    if (barWidth !== 'auto') return barWidth;
    const widest = Math.max(...this.items.map((item) => measureText(item.label).width));
    return widest + barPaddingX * 2;
  }
}
