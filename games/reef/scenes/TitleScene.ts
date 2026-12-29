import { Menu, SCREEN_HEIGHT, drawTextCentered, slideLeft, type FrameBuffer, type Scene, type SceneContext } from 'age';
import type { Difficulty } from '../rules/bot.ts';
import { ACCENT, PANEL_BG, TEXT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { DARK, KINDS, LIGHT, otherSide } from '../entities/piece.ts';
import { HEX_WIDTH, ROW_PITCH } from '../ui/layout.ts';
import { MatchScene } from './match/MatchScene.ts';
import { RulesScene } from './RulesScene.ts';

const DECOR_TOP = 70;

export class TitleScene implements Scene {
  private readonly resources: Resources;
  // Пункты меню переключают сцены, а SceneManager доступен только из контекста.
  private menu!: Menu;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  enter({ scenes }: SceneContext): void {
    const play = (difficulty: Difficulty | null) => () =>
      scenes.switchTo(new MatchScene(this.resources, { difficulty }), slideLeft());
    this.menu = new Menu(
      [
        { label: 'EASY BOT', onSelect: play('easy') },
        { label: 'NORMAL BOT', onSelect: play('normal') },
        { label: 'HARD BOT', onSelect: play('hard') },
        { label: 'TWO PLAYERS', onSelect: play(null) },
        { label: 'HOW TO PLAY', onSelect: () => scenes.switchTo(new RulesScene(this.resources), slideLeft()) },
      ],
      { textColor: TEXT, selectedTextColor: PANEL_BG, barColor: ACCENT, barWidth: 96 },
    );
  }

  update({ input }: SceneContext): void {
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    const { seabed, hints } = this.resources;
    screen.blit(seabed, 0, 0);
    drawTextCentered(screen, 34, 'R E E F', ACCENT);
    drawTextCentered(screen, 48, 'surround the rival pearl', TEXT);
    this.drawDecor(screen);
    this.menu.draw(screen, 132);
    drawTextCentered(screen, SCREEN_HEIGHT - 18, hints.confirm, TEXT);
  }

  /** Два ряда фишек, сдвинутых на полклетки — как на поле. */
  private drawDecor(screen: FrameBuffer): void {
    const { tiles } = this.resources;
    const left = (screen.width - KINDS.length * HEX_WIDTH) / 2;
    KINDS.forEach((kind, i) => {
      const side = i % 2 === 0 ? LIGHT : DARK;
      screen.drawSprite(tiles[side][kind], left + i * HEX_WIDTH, DECOR_TOP);
    });
    KINDS.slice(1).forEach((kind, i) => {
      const side = otherSide(i % 2 === 0 ? LIGHT : DARK);
      screen.drawSprite(tiles[side][kind], left + (i + 0.5) * HEX_WIDTH, DECOR_TOP + ROW_PITCH);
    });
  }
}
