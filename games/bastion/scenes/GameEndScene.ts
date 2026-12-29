import {
  Button, SCREEN_WIDTH, drawPanel, drawTextCentered, type Color, type FrameBuffer, type RichText, type Scene, type SceneContext,
} from 'age';
import { ARTIFACT_LIGHT, HEALTH_FILL, TEXT, TEXT_DIM } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { Backdrop } from '../ui/Backdrop.ts';
import { PANEL } from '../ui/panel.ts';

const PANEL_WIDTH = 160;
const PANEL_X = (SCREEN_WIDTH - PANEL_WIDTH) / 2;
const PANEL_Y = 60;
const PADDING = 10;
const LINE_STEP = 17;

// Игрок в бою жмёт A постоянно: без паузы экран закрылся бы раньше, чем его заметят.
const INPUT_DELAY_TICKS = 45;

interface GameEnd {
  readonly title: string;
  readonly color: Color;
  readonly lines: readonly string[];
  readonly hint: RichText;
}

/** База разрушена. */
export function defeat({ hints }: Resources, nightsSurvived: number): GameEnd {
  return { title: 'BASE DESTROYED', color: HEALTH_FILL, lines: [nightsLine(nightsSurvived)], hint: hints.tryAgain };
}

/** Ядро артефакта доставлено на базу. */
export function victory({ hints }: Resources, nightsSurvived: number): GameEnd {
  return {
    title: 'VICTORY!',
    color: ARTIFACT_LIGHT,
    lines: ['ARTIFACT CORE RECOVERED', nightsLine(nightsSurvived)],
    hint: hints.playAgain,
  };
}

function nightsLine(count: number): string {
  return `NIGHTS SURVIVED: ${count}`;
}

/** Конец игры: итог поверх замершего боя и новая игра по A. */
export class GameEndScene implements Scene {
  private readonly backdrop: Backdrop;
  private readonly end: GameEnd;
  private readonly createNewGame: () => Scene;
  private startTick = 0;

  constructor(battle: Scene, end: GameEnd, createNewGame: () => Scene) {
    this.backdrop = new Backdrop(battle);
    this.end = end;
    this.createNewGame = createNewGame;
  }

  enter({ tick }: SceneContext): void {
    this.startTick = tick;
  }

  update({ input, scenes, tick }: SceneContext): void {
    if (this.isInputReady(tick) && input.isPressed(Button.A)) scenes.switchTo(this.createNewGame());
  }

  draw(screen: FrameBuffer, ctx: SceneContext): void {
    const { title, color, lines, hint } = this.end;
    this.backdrop.draw(screen, ctx);
    const hintY = PANEL_Y + PADDING + (lines.length + 1) * LINE_STEP;
    drawPanel(screen, PANEL_X, PANEL_Y, PANEL_WIDTH, hintY + LINE_STEP + 3 - PANEL_Y, PANEL);
    drawTextCentered(screen, PANEL_Y + PADDING, title, color);
    lines.forEach((line, i) => drawTextCentered(screen, PANEL_Y + PADDING + (i + 1) * LINE_STEP, line, TEXT));
    if (this.isInputReady(ctx.tick)) drawTextCentered(screen, hintY, hint, TEXT_DIM);
  }

  private isInputReady(tick: number): boolean {
    return tick - this.startTick >= INPUT_DELAY_TICKS;
  }
}
