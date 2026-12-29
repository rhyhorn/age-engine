import { SCREEN_WIDTH, blink, drawPanel, drawText, drawTextCentered, measureText, type Color, type FrameBuffer, type Point, type Sprite } from 'age';
import { sameCard, type Card } from '../../entities/card.ts';
import { bestHand, describeHand, describePartial } from '../../rules/handRank.ts';
import { DIM, GOLD, RED, SEAT_PANEL, SEAT_PANEL_TURN, SLOT, TEXT, WIN_FRAME } from '../../palette.ts';
import { cardSprite, type CardSprites, type Resources } from '../../resources.ts';
import type { Player, Table } from '../../rules/table.ts';
import type { CardFlights } from './flights.ts';
import type { StackCounters } from './stacks.ts';
import {
  BOARD,
  BOT_SEATS,
  HUMAN,
  HUMAN_SEAT,
  MESSAGE_Y,
  PANEL_ACTION,
  PANEL_CARDS,
  PANEL_DEALER,
  PANEL_HEIGHT,
  PANEL_NAME,
  PANEL_WIDTH,
  POT_Y,
  type BetSpot,
} from './layout.ts';

const TURN_BLINK = 15;
const CHIP_GAP = 2;

export function boardCardKey(index: number): string {
  return `board:${index}`;
}

export function holeCardKey(seat: number, index: number): string {
  return `hole:${seat}:${index}`;
}

export function boardCardPosition(index: number, large: CardSprites): Point {
  const width = BOARD.slots * large.width + (BOARD.slots - 1) * BOARD.gap;
  const left = Math.floor((SCREEN_WIDTH - width) / 2);
  return { x: left + index * (large.width + BOARD.gap), y: BOARD.y };
}

export function holeCardPosition(seat: number, index: number, resources: Resources): Point {
  if (seat === HUMAN_SEAT) {
    const { width } = resources.large;
    const left = Math.floor((SCREEN_WIDTH - (width * 2 + HUMAN.cardGap)) / 2);
    return { x: left + index * (width + HUMAN.cardGap), y: HUMAN.cardsY };
  }
  const { panel } = BOT_SEATS[seat]!;
  return { x: panel.x + PANEL_CARDS.x + index * (resources.small.width + PANEL_CARDS.gap), y: panel.y + PANEL_CARDS.y };
}

/** Карты, которые надо обвести: комбинация победителя основного банка. */
function winningCards(table: Table): readonly Card[] {
  if (table.phase !== 'handOver') return [];
  return table.results[0]?.hand?.cards ?? [];
}

function drawCard(screen: FrameBuffer, sprite: Sprite, at: Point, isHighlighted: boolean): void {
  if (isHighlighted) screen.strokeRect(at.x - 1, at.y - 1, sprite.width + 2, sprite.height + 2, WIN_FRAME);
  screen.drawSprite(sprite, at.x, at.y);
}

function drawBet(screen: FrameBuffer, resources: Resources, amount: number, spot: BetSpot): void {
  const text = String(amount);
  const width = resources.chip.width + CHIP_GAP + measureText(text).width;
  const left = spot.align === 'left' ? spot.x : spot.align === 'right' ? spot.x - width : spot.x - Math.floor(width / 2);
  screen.drawSprite(resources.chip, left, spot.y - 1);
  drawText(screen, left + resources.chip.width + CHIP_GAP, spot.y, text, GOLD);
}

function actionColor(label: string): Color {
  if (label === 'FOLD') return DIM;
  if (label === 'ALL IN') return RED;
  return TEXT;
}

export class TableView {
  private readonly resources: Resources;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  draw(screen: FrameBuffer, table: Table, flights: CardFlights, stacks: StackCounters, tick: number): void {
    const { blinds } = table;
    screen.blit(this.resources.table, 0, 0);
    drawText(screen, 4, 4, `BLINDS ${blinds.small}/${blinds.big}`, DIM);
    drawText(screen, 4, 14, `HAND ${table.handNumber}`, DIM);

    const highlight = winningCards(table);
    const isHighlighted = (card: Card) => highlight.some((other) => sameCard(card, other));

    this.drawBoard(screen, table, flights, isHighlighted);
    if (table.phase !== 'handOver' && table.pot > 0) {
      drawBet(screen, this.resources, table.pot, { x: SCREEN_WIDTH / 2, y: POT_Y, align: 'center' });
    }
    for (const seat of Object.keys(BOT_SEATS).map(Number)) {
      this.drawBotSeat(screen, table, seat, flights, stacks, tick, isHighlighted);
    }
    this.drawHuman(screen, table, flights, stacks, tick, isHighlighted);
    drawTextCentered(screen, MESSAGE_Y, table.message, table.phase === 'handOver' ? GOLD : TEXT);
    flights.draw(screen);
    stacks.drawFlying(screen, this.resources.chip);
  }

  private drawBoard(screen: FrameBuffer, table: Table, flights: CardFlights, isHighlighted: (card: Card) => boolean): void {
    const { large } = this.resources;
    for (let i = 0; i < BOARD.slots; i++) {
      const at = boardCardPosition(i, large);
      const card = table.board[i];
      if (card && !flights.isFlyingTo(boardCardKey(i))) {
        drawCard(screen, cardSprite(large, card), at, isHighlighted(card));
      } else {
        screen.strokeRect(at.x, at.y, large.width, large.height, SLOT);
      }
    }
  }

  private isTurn(table: Table, seat: number, tick: number): boolean {
    return table.phase === 'betting' && table.current === seat && blink(tick, TURN_BLINK);
  }

  private drawHoleCards(
    screen: FrameBuffer,
    seat: number,
    player: Player,
    sprites: CardSprites,
    faceUp: boolean,
    flights: CardFlights,
    isHighlighted: (card: Card) => boolean,
  ): void {
    if (player.folded) return;
    player.hole.forEach((card, i) => {
      if (flights.isFlyingTo(holeCardKey(seat, i))) return;
      const at = holeCardPosition(seat, i, this.resources);
      drawCard(screen, faceUp ? cardSprite(sprites, card) : sprites.back, at, faceUp && isHighlighted(card));
    });
  }

  private drawBotSeat(
    screen: FrameBuffer,
    table: Table,
    seat: number,
    flights: CardFlights,
    stacks: StackCounters,
    tick: number,
    isHighlighted: (card: Card) => boolean,
  ): void {
    const player = table.players[seat]!;
    const { panel, bet } = BOT_SEATS[seat]!;
    drawPanel(screen, panel.x, panel.y, PANEL_WIDTH, PANEL_HEIGHT, this.isTurn(table, seat, tick) ? SEAT_PANEL_TURN : SEAT_PANEL);
    drawText(screen, panel.x + PANEL_NAME.x, panel.y + PANEL_NAME.y, player.name, player.out || player.folded ? DIM : TEXT);
    if (player.out) {
      drawText(screen, panel.x + PANEL_NAME.x, panel.y + PANEL_NAME.y + 9, 'OUT', RED);
      return;
    }
    stacks.draw(screen, seat);
    if (table.dealer === seat) screen.drawSprite(this.resources.dealerButton, panel.x + PANEL_DEALER.x, panel.y + PANEL_DEALER.y);
    this.drawHoleCards(screen, seat, player, this.resources.small, player.revealed, flights, isHighlighted);
    if (player.lastAction) {
      drawText(screen, panel.x + PANEL_ACTION.x, panel.y + PANEL_ACTION.y, player.lastAction, actionColor(player.lastAction));
    }
    if (player.bet > 0) drawBet(screen, this.resources, player.bet, bet);
  }

  private drawHuman(
    screen: FrameBuffer,
    table: Table,
    flights: CardFlights,
    stacks: StackCounters,
    tick: number,
    isHighlighted: (card: Card) => boolean,
  ): void {
    const player = table.players[HUMAN_SEAT]!;
    const nameColor = this.isTurn(table, HUMAN_SEAT, tick) ? GOLD : TEXT;
    drawText(screen, HUMAN.nameX, HUMAN.nameY, 'YOU', nameColor);
    stacks.draw(screen, HUMAN_SEAT);
    if (table.dealer === HUMAN_SEAT) screen.drawSprite(this.resources.dealerButton, HUMAN.dealer.x, HUMAN.dealer.y);
    this.drawHoleCards(screen, HUMAN_SEAT, player, this.resources.large, true, flights, isHighlighted);
    if (player.lastAction) drawText(screen, HUMAN.actionX, HUMAN.actionY, player.lastAction, actionColor(player.lastAction));
    if (player.bet > 0) drawBet(screen, this.resources, player.bet, HUMAN.bet);

    const hand = this.describeOwnHand(table, player, flights);
    if (hand) drawTextCentered(screen, HUMAN.handY, hand, DIM);
  }

  private describeOwnHand(table: Table, player: Player, flights: CardFlights): string | null {
    if (player.folded || player.hole.length < 2) return null;
    if (player.hole.some((_, i) => flights.isFlyingTo(holeCardKey(HUMAN_SEAT, i)))) return null;
    const board = table.board.filter((_, i) => !flights.isFlyingTo(boardCardKey(i)));
    if (board.length < 3) return describePartial(player.hole);
    return describeHand(bestHand([...player.hole, ...board]));
  }
}
