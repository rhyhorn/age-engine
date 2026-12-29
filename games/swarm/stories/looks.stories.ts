import { animationFrame, drawText, drawTextCentered, stories, type FrameBuffer, type Sprite, type SpriteAnimation, type Story } from 'age';
import { ACTIONS_PER_TURN } from '../rules/battle.ts';
import { drawField, type DyingView, type EnemyView } from '../scenes/battle/field.ts';
import { drawHand } from '../scenes/battle/hand.ts';
import { CELL_SIZE, cellX, cellY, HAND_Y } from '../scenes/battle/layout.ts';
import { CARD_NAMES, MAX_COST, type Card } from '../entities/card.ts';
import { damageCard, rewardPool } from '../rules/pools.ts';
import { ENEMY_KINDS, ENEMY_TYPES } from '../entities/enemyTypes.ts';
import { ROWS } from '../rules/grid.ts';
import { BACKGROUND, DANGER_FILL, TEXT_DIM, TEXT_LIGHT } from '../palette.ts';
import { loadResources, type Resources } from '../resources.ts';
import { newRun } from '../rules/run.ts';
import { CARD_LIFT, CARD_WIDTH, drawCard, type CardLook } from '../ui/cardView.ts';

const LABEL_X = 6;
/** Высота символа встроенного шрифта 5×8. */
const TEXT_HEIGHT = 8;

/** Раз в столько тиков гибель проигрывается снова; между ними клетка пуста. */
const DEATH_PERIOD = 60;

const IDLE_ROW = 1;
const DEATH_ROW = 3;
/** Верхний ряд опасной зоны: глубже враги не заходят. */
const DANGER_ROW = 6;
const MECH_CELL = { column: 3, row: ROWS - 1 };

/** Все виды врагов на настоящем поле: столбец на вид, ряд на состояние. */
function enemiesStory(resources: Resources): Story {
  return {
    draw(screen, { tick }) {
      const enemies: EnemyView[] = [];
      const dying: DyingView[] = [];
      ENEMY_KINDS.forEach((kind, i) => {
        const x = cellX(enemyColumn(i));
        const { idle, death } = resources.enemies[kind];
        const frame = animationFrame(idle, tick);
        enemies.push({ x, y: cellY(IDLE_ROW), frame, fear: null });
        enemies.push({ x, y: cellY(DANGER_ROW), frame, fear: ENEMY_TYPES[kind].fear });
        const deathFrame = repeatedFrame(death, tick);
        if (deathFrame) dying.push({ x, y: cellY(DEATH_ROW), frame: deathFrame });
      });
      screen.clear(BACKGROUND);
      drawField(screen, {
        ship: { x: cellX(MECH_CELL.column), y: cellY(MECH_CELL.row) },
        shipFrame: animationFrame(resources.mechIdle, tick),
        enemies, dying, threat: null, highlight: null, cursor: null, bullets: [],
      });
      drawRowLabel(screen, IDLE_ROW, 'IDLE');
      drawRowLabel(screen, DEATH_ROW, 'DEATH');
      drawRowLabel(screen, DANGER_ROW, 'IN RED ZONE');
      ENEMY_KINDS.forEach((kind, i) => {
        drawTextCentered(screen, HAND_Y, ENEMY_TYPES[kind].name, TEXT_LIGHT, cellX(enemyColumn(i)), CELL_SIZE);
      });
    },
  };
}

function enemyColumn(index: number): number {
  return 1 + index * 2;
}

function drawRowLabel(screen: FrameBuffer, row: number, text: string): void {
  drawText(screen, LABEL_X, cellY(row) + Math.floor((CELL_SIZE - TEXT_HEIGHT) / 2), text, TEXT_DIM);
}

/** Кадр анимации без повтора, которая начинается заново каждые `DEATH_PERIOD` тиков; `null` — уже кончилась. */
function repeatedFrame(animation: SpriteAnimation, tick: number): Sprite | null {
  const time = tick % DEATH_PERIOD;
  return time < animation.frames.length * animation.frameDuration ? animationFrame(animation, time) : null;
}

const MECH_Y = 100;
const MECH_GAP = 40;

function mechStory({ mechIdle, mechHit }: Resources): Story {
  return {
    draw(screen, { tick }) {
      screen.clear(BACKGROUND);
      const left = Math.floor((screen.width - CELL_SIZE * 2 - MECH_GAP) / 2);
      drawMech(screen, left, animationFrame(mechIdle, tick), 'IDLE');
      drawMech(screen, left + CELL_SIZE + MECH_GAP, mechHit, 'HIT');
    },
  };
}

function drawMech(screen: FrameBuffer, x: number, frame: Sprite, label: string): void {
  screen.fillRect(x, MECH_Y, CELL_SIZE, CELL_SIZE, DANGER_FILL);
  const inset = Math.floor((CELL_SIZE - frame.width) / 2);
  screen.drawSprite(frame, x + inset, MECH_Y + inset);
  drawTextCentered(screen, MECH_Y + CELL_SIZE + 6, label, TEXT_DIM, x, CELL_SIZE);
}

const CARD_LOOKS: readonly { readonly label: string; readonly look: CardLook }[] = [
  { label: 'NORMAL', look: { selected: false, armed: false, playable: true } },
  { label: 'SELECTED', look: { selected: true, armed: false, playable: true } },
  { label: 'PLAYING', look: { selected: true, armed: true, playable: true } },
  { label: 'NO MOVES', look: { selected: false, armed: false, playable: false } },
];
const CARDS_X = 70;
const CARDS_Y = 14;
const CARD_STEP_X = CARD_WIDTH + 10;
const CARD_STEP_Y = 41;

/** Все виды карт: столбец на вид, ряд на состояние. Последний столбец — самая дорогая карта. */
function cardsStory(resources: Resources): Story {
  const kinds: Card[] = [...rewardPool(), damageCard()];
  const columns = [
    ...kinds.map((card) => ({ card, name: CARD_NAMES[card.kind] })),
    { card: { ...kinds[0]!, cost: MAX_COST }, name: `COST ${MAX_COST}` },
  ];
  return {
    draw(screen) {
      screen.clear(BACKGROUND);
      columns.forEach(({ card, name }, i) => {
        const x = CARDS_X + i * CARD_STEP_X;
        drawTextCentered(screen, 2, name, TEXT_LIGHT, x, CARD_WIDTH);
        CARD_LOOKS.forEach(({ look }, row) => {
          const y = CARDS_Y + row * CARD_STEP_Y;
          drawCard(screen, resources, card, x, look.selected ? y - CARD_LIFT : y, look);
        });
      });
      CARD_LOOKS.forEach(({ label }, row) => drawText(screen, LABEL_X, CARDS_Y + row * CARD_STEP_Y + 15, label, TEXT_DIM));
    },
  };
}

/** Ход врагов: рука уже ушла в сброс, новая ещё не пришла. Добор кончился — был пересброс. */
function emptyHandStory(resources: Resources): Story {
  return {
    draw(screen) {
      screen.clear(BACKGROUND);
      drawHand(screen, resources, { cards: [], selected: null, armed: false, actionsLeft: ACTIONS_PER_TURN, drawCount: 0, discardCount: newRun().deck.length });
      drawTextCentered(screen, HAND_Y - TEXT_HEIGHT - 6, 'EMPTY HAND AND DRAW PILE', TEXT_DIM);
    },
  };
}

export default stories('Looks', loadResources, {
  'enemies': enemiesStory,
  'mech': mechStory,
  'cards/look': cardsStory,
  'cards/empty hand': emptyHandStory,
});
