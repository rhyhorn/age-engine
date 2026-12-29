import { drawPanel, type FrameBuffer } from 'age';
import type { DiceSet } from '../../rules/DiceSet.ts';
import { DIE_SIDES } from '../../entities/dice.ts';
import { SLOT, TRAY } from '../../palette.ts';
import { dieSprite, type Resources } from '../../resources.ts';
import { SET_COIN, SET_PANEL, setSlotCenter, setSlotRect } from './layout.ts';
import { drawSlot } from './slot.ts';

export interface SetPanelState {
  /** Значение слота, в который подходит выбранный кубик. */
  readonly match: number | null;
  /** Подсветка этого слота, см. `drawSlot`. */
  readonly cornersAt: number;
  /** Монета ещё на панели, а не летит в кошелёк. */
  readonly hasCoin: boolean;
}

export function drawSetPanel(screen: FrameBuffer, set: DiceSet, state: SetPanelState, resources: Resources): void {
  if (state.hasCoin) screen.drawSpriteCentered(resources.coin, SET_COIN.x, SET_COIN.y);
  drawPanel(screen, SET_PANEL.x, SET_PANEL.y, SET_PANEL.width, SET_PANEL.height, TRAY);
  for (let value = 1; value <= DIE_SIDES; value++) {
    const center = setSlotCenter(value);
    drawSlot(screen, setSlotRect(value), SLOT, value === state.match ? state.cornersAt : null);
    const die = set.dieAt(value);
    const sprite = die ? dieSprite(resources.dice, die) : resources.dice.ghosts[value - 1]!;
    screen.drawSpriteCentered(sprite, center.x, center.y);
  }
}
