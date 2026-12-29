import { Menu, SCREEN_HEIGHT, SCREEN_WIDTH, drawTextCentered, slideLeft, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { ACE, JACK, KING, QUEEN, type Card } from '../entities/card.ts';
import { BUTTON_TEXT_SELECTED, DIM, GOLD, ROOM, TEXT } from '../palette.ts';
import { cardSprite, type Resources } from '../resources.ts';
import { TableScene } from './table/TableScene.ts';

// Веер из стрита-флеша — заставка: проверка поворота спрайтов на картах.
const FAN: readonly Card[] = [
  { rank: 10, suit: 'spades' },
  { rank: JACK, suit: 'spades' },
  { rank: QUEEN, suit: 'spades' },
  { rank: KING, suit: 'spades' },
  { rank: ACE, suit: 'spades' },
];
const FAN_STEP_DEGREES = 12;
const FAN_PIVOT_Y = 110;

export class TitleScene implements Scene {
  private readonly resources: Resources;
  private menu!: Menu;
  private seed = 0;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  enter({ scenes }: SceneContext): void {
    this.menu = new Menu(
      [
        {
          label: 'PLAY',
          // Зерно — момент нажатия: каждая игра своя, но воспроизводима по зерну.
          onSelect: () => scenes.switchTo(new TableScene(this.resources, this.seed), slideLeft()),
        },
      ],
      { textColor: TEXT, selectedTextColor: BUTTON_TEXT_SELECTED, barColor: GOLD, barWidth: 80 },
    );
  }

  update({ input, tick }: SceneContext): void {
    this.seed = tick;
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    screen.clear(ROOM);
    const { large } = this.resources;
    FAN.forEach((card, i) => {
      const angle = (i - (FAN.length - 1) / 2) * FAN_STEP_DEGREES;
      screen.drawSpriteTransformed(cardSprite(large, card), SCREEN_WIDTH / 2, FAN_PIVOT_Y, {
        angle,
        pivotX: Math.floor(large.width / 2),
        pivotY: large.height + 20,
      });
    });
    drawTextCentered(screen, 130, "TEXAS HOLD'EM POKER", GOLD);
    drawTextCentered(screen, 142, 'NO LIMIT. YOU VS 3 BOTS', DIM);
    this.menu.draw(screen, 170);
    drawTextCentered(screen, SCREEN_HEIGHT - 16, this.resources.hints.select, DIM);
  }
}
