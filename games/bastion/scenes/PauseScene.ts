import { Button, Menu, SCREEN_WIDTH, drawPanel, drawTextCentered, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { PANEL_FILL, TEXT, TEXT_DIM, UPGRADE_OPEN } from '../palette.ts';
import { Backdrop } from '../ui/Backdrop.ts';
import { PANEL } from '../ui/panel.ts';

const PANEL_WIDTH = 120;
const PANEL_HEIGHT = 68;
const PANEL_X = (SCREEN_WIDTH - PANEL_WIDTH) / 2;
const PANEL_Y = 76;

/** Меню паузы поверх остановленной игры `paused`. */
export class PauseScene implements Scene {
  private readonly paused: Scene;
  private readonly backdrop: Backdrop;
  private readonly createNewGame: () => Scene;
  private menu!: Menu;

  constructor(paused: Scene, createNewGame: () => Scene) {
    this.paused = paused;
    this.backdrop = new Backdrop(paused);
    this.createNewGame = createNewGame;
  }

  enter({ scenes }: SceneContext): void {
    this.menu = new Menu(
      [
        { label: 'RESUME', onSelect: () => scenes.switchTo(this.paused) },
        { label: 'RESTART', onSelect: () => scenes.switchTo(this.createNewGame()) },
      ],
      { textColor: TEXT_DIM, selectedTextColor: PANEL_FILL, barColor: UPGRADE_OPEN, barWidth: 80 },
    );
  }

  update({ input, scenes }: SceneContext): void {
    // До меню: в нём Start выбирает пункт, а здесь он всегда снимает с паузы.
    if (input.isPressed(Button.Start) || input.isPressed(Button.B)) {
      scenes.switchTo(this.paused);
      return;
    }
    this.menu.update(input);
  }

  draw(screen: FrameBuffer, ctx: SceneContext): void {
    this.backdrop.draw(screen, ctx);
    drawPanel(screen, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, PANEL);
    drawTextCentered(screen, PANEL_Y + 9, 'PAUSED', TEXT);
    this.menu.draw(screen, PANEL_Y + 30);
  }
}
