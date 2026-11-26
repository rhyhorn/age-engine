import {
  Button,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  TICKS_PER_SECOND,
  drawText,
  measureText,
  rgb,
  type Game,
} from 'age';

const BG = rgb(16, 24, 48);
const FG = rgb(255, 255, 255);
const ACCENT = rgb(255, 200, 64);
const DIM = rgb(120, 140, 180);

const TITLE = 'HELLO, AGE!';
const SUBTITLE = 'Another Game Engine';

let accent = true;

const game: Game = {
  title: 'Hello',

  update({ input }) {
    if (input.isPressed(Button.Start)) accent = !accent;
  },

  draw(screen, { tick }) {
    screen.clear(BG);

    const t = measureText(TITLE);
    drawText(screen, Math.floor((SCREEN_WIDTH - t.width) / 2), 100, TITLE, accent ? ACCENT : FG);

    const s = measureText(SUBTITLE);
    drawText(screen, Math.floor((SCREEN_WIDTH - s.width) / 2), 114, SUBTITLE, DIM);

    // Мигающая подсказка — видно, что цикл работает.
    if (Math.floor(tick / (TICKS_PER_SECOND / 2)) % 2 === 0) {
      const hint = 'PRESS ENTER';
      const h = measureText(hint);
      drawText(screen, Math.floor((SCREEN_WIDTH - h.width) / 2), 150, hint, FG);
    }

    drawText(screen, 2, SCREEN_HEIGHT - 10, `tick ${tick}`, DIM);
  },
};

export default game;
