import { Button, clamp, drawPanel, drawText, drawTextCentered, measureText, type FrameBuffer, type Input } from 'age';
import {
  BUTTON,
  BUTTON_DISABLED,
  BUTTON_SELECTED,
  BUTTON_TEXT,
  BUTTON_TEXT_DISABLED,
  BUTTON_TEXT_SELECTED,
  DIM,
} from '../palette.ts';
import type { Action, Table } from '../table/table.ts';
import { ACTION_BAR, HINT_Y } from './layout.ts';

type Choice = 'fold' | 'call' | 'raise' | 'allIn';
const CHOICES: readonly Choice[] = ['fold', 'call', 'raise', 'allIn'];
// Каждое новое решение начинается с колла/чека — самого безопасного хода.
const DEFAULT_CHOICE = 1;

interface ChoiceView {
  readonly label: string;
  readonly enabled: boolean;
}

/** Кнопки решения игрока: ←/→ выбор, ↑/↓ сумма рейза, L — минимум, R — банк, A — сделать ход. */
export class ActionBar {
  private selected = DEFAULT_CHOICE;
  private raiseTo = 0;

  /** Новое решение: выбор и сумма рейза — по умолчанию. */
  reset(table: Table): void {
    this.selected = DEFAULT_CHOICE;
    this.raiseTo = table.options().minRaiseTo;
  }

  /** Обработать ввод; вернуть ход, если игрок его сделал. */
  update(input: Input, table: Table): Action | null {
    const options = table.options();
    const views = this.views(table);
    if (input.isRepeated(Button.Left)) this.move(-1, views);
    if (input.isRepeated(Button.Right)) this.move(1, views);

    if (views[CHOICES.indexOf('raise')]!.enabled) {
      const { big } = table.blinds;
      let target = this.raiseTo;
      if (input.isRepeated(Button.Up)) target += big;
      if (input.isRepeated(Button.Down)) target -= big;
      if (input.isPressed(Button.L)) target = options.minRaiseTo;
      // Рейз в размер банка: сначала колл, потом весь банк сверху.
      if (input.isPressed(Button.R)) target = table.currentBet + table.totalPot + options.toCall;
      if (target !== this.raiseTo) {
        this.raiseTo = clamp(target, options.minRaiseTo, options.maxRaiseTo);
        this.selected = CHOICES.indexOf('raise');
      }
    }

    if (!input.isPressed(Button.A)) return null;
    const choice = CHOICES[this.selected]!;
    if (!views[this.selected]!.enabled) return null;
    switch (choice) {
      case 'fold':
        return { kind: 'fold' };
      case 'call':
        return { kind: 'call' };
      case 'raise':
        return { kind: 'raise', to: this.raiseTo };
      case 'allIn':
        return options.canRaise ? { kind: 'raise', to: options.maxRaiseTo } : { kind: 'call' };
    }
  }

  draw(screen: FrameBuffer, table: Table): void {
    const views = this.views(table);
    views.forEach((view, i) => {
      const x = 2 + i * (ACTION_BAR.buttonWidth + ACTION_BAR.gap);
      const isSelected = i === this.selected;
      const style = !view.enabled ? BUTTON_DISABLED : isSelected ? BUTTON_SELECTED : BUTTON;
      drawPanel(screen, x, ACTION_BAR.y, ACTION_BAR.buttonWidth, ACTION_BAR.height, style);
      const color = !view.enabled ? BUTTON_TEXT_DISABLED : isSelected ? BUTTON_TEXT_SELECTED : BUTTON_TEXT;
      const textX = x + Math.floor((ACTION_BAR.buttonWidth - measureText(view.label).width) / 2);
      drawText(screen, textX, ACTION_BAR.y + 4, view.label, color);
    });
    drawTextCentered(screen, HINT_Y, 'A - GO   UP/DOWN - AMOUNT   L - MIN   R - POT', DIM);
  }

  private move(step: number, views: readonly ChoiceView[]): void {
    for (let i = 1; i < CHOICES.length; i++) {
      const index = (this.selected + step * i + CHOICES.length) % CHOICES.length;
      if (views[index]!.enabled) {
        this.selected = index;
        return;
      }
    }
  }

  private views(table: Table): ChoiceView[] {
    const options = table.options();
    const player = table.players[table.current]!;
    const isAllInCall = options.toCall > 0 && options.toCall >= player.stack;
    const callLabel = options.toCall === 0 ? 'CHECK' : isAllInCall ? 'CALL ALL' : `CALL ${options.toCall}`;
    // Рейз меньше минимального невозможен: тогда остаётся только олл-ин.
    const canRaiseAmount = options.canRaise && options.minRaiseTo < options.maxRaiseTo;
    const raiseWord = table.currentBet === 0 ? 'BET' : 'RAISE';
    return [
      { label: 'FOLD', enabled: true },
      { label: callLabel, enabled: true },
      { label: `${raiseWord} ${clamp(this.raiseTo, options.minRaiseTo, options.maxRaiseTo)}`, enabled: canRaiseAmount },
      { label: 'ALL IN', enabled: options.canRaise || isAllInCall },
    ];
  }
}
