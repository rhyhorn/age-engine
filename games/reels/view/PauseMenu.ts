import { Button, drawTextCentered, Menu, type FrameBuffer, type Input, type MenuItem } from 'age';
import { COINS, REEL, TOOLTIP_TEXT } from '../palette.ts';
import { FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';

const TITLE_Y = FIELD_Y + 36;
const NOTE_Y = TITLE_Y + 16;
const MENU_Y = FIELD_Y + 84;

interface Page {
  readonly title: string;
  readonly note: string;
  readonly menu: Menu;
}

export interface PauseActions {
  readonly onContinue: () => void;
  readonly onNewGame: () => void;
}

/** Меню поверх поля. Новая игра стирает сохранение, поэтому её нужно подтвердить. */
export class PauseMenu {
  private readonly main: Page;
  private readonly confirm: Page;
  private readonly onContinue: () => void;
  private page: Page;

  constructor({ onContinue, onNewGame }: PauseActions) {
    this.onContinue = onContinue;
    this.main = createPage('PAUSE', '', [
      { label: 'CONTINUE', onSelect: onContinue },
      { label: 'NEW GAME', onSelect: () => this.open(this.confirm) },
    ]);
    this.confirm = createPage('NEW GAME?', 'Your progress will be lost', [
      { label: 'NO', onSelect: () => this.open(this.main) },
      { label: 'YES', onSelect: onNewGame },
    ]);
    this.page = this.main;
  }

  update(input: Input): void {
    if (!input.isPressed(Button.B)) {
      this.page.menu.update(input);
    } else if (this.page === this.confirm) {
      this.open(this.main);
    } else {
      this.onContinue();
    }
  }

  draw(screen: FrameBuffer): void {
    const { title, note, menu } = this.page;
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawTextCentered(screen, TITLE_Y, title, COINS);
    drawTextCentered(screen, NOTE_Y, note, TOOLTIP_TEXT);
    menu.draw(screen, MENU_Y);
  }

  private open(page: Page): void {
    page.menu.selected = 0;
    this.page = page;
  }
}

function createPage(title: string, note: string, items: readonly MenuItem[]): Page {
  return { title, note, menu: new Menu(items, { barWidth: 96 }) };
}
