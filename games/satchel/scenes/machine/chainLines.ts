import type { FrameBuffer } from 'age';
import type { StretchedChain } from '../../rules/SlotMachine.ts';
import { OUTLINE, REEL_BORDER } from '../../palette.ts';
import { cellCenter } from '../../ui/layout.ts';

const LINK_PITCH = 8;
const LINK_LENGTH = 6;

/** Натянутые цепи: от звена к звену, позади символов, которые она считает. */
export function drawChainLines(screen: FrameBuffer, chains: readonly StretchedChain[]): void {
  for (const { row, from, to } of chains) {
    const { x: left, y } = cellCenter(from, row);
    const right = cellCenter(to, row).x;
    screen.fillRect(left, y - 2, right - left, 4, OUTLINE);
    for (let x = left; x < right; x += LINK_PITCH) screen.fillRect(x, y - 1, LINK_LENGTH, 2, REEL_BORDER);
  }
}
