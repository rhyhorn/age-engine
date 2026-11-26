import { Menu, SCREEN_HEIGHT, drawTextCentered, rgb, type Game } from 'age';

const BG = rgb(16, 24, 48);
const FG = rgb(255, 255, 255);
const ACCENT = rgb(255, 200, 64);
const DIM = rgb(120, 140, 180);

const menu = new Menu([{ label: 'START' }, { label: 'EXIT' }], {
  textColor: FG,
  selectedTextColor: BG,
  barColor: ACCENT,
  barWidth: 80,
});

const game: Game = {
  title: 'Hello',

  update({ input }) {
    menu.update(input);
  },

  draw(screen) {
    screen.clear(BG);

    drawTextCentered(screen, 70, 'HELLO, AGE!', ACCENT);
    drawTextCentered(screen, 84, 'Another Game Engine', DIM);

    menu.draw(screen, 130);

    drawTextCentered(screen, SCREEN_HEIGHT - 20, 'UP/DOWN - SELECT', DIM);
  },
};

export default game;
