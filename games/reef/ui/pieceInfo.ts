import type { Kind } from '../entities/piece.ts';

export const PIECE_NAME: Readonly<Record<Kind, string>> = {
  pearl: 'PEARL',
  crab: 'CRAB',
  dart: 'DART',
  urchin: 'URCHIN',
  eel: 'EEL',
};

export const PIECE_RULE: Readonly<Record<Kind, string>> = {
  pearl: 'moves 1 space, keep it safe',
  crab: 'moves 1 space, climbs on tiles',
  dart: 'jumps straight over a row',
  urchin: 'crawls exactly 3 spaces',
  eel: 'swims any distance around',
};
