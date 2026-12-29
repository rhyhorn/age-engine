import { stories } from 'age';
import { loadResources } from '../resources.ts';
import { battleOn } from './battles.ts';

/** Попав в среднего, пуля делится и достаёт обоих соседей; четвёртый остаётся, чтобы бой не кончился. */
const THREE_IN_A_ROW = [
  'B......',
  '.......',
  '.G.B.B.',
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  '...S...',
];

const GUNNER_ABOVE_MECH = [
  '.......',
  'B....B.',
  '...G...',
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  '...S...',
];

/** Левому стрелку мешает жук, правый стреляет — видно разницу. */
const GUNNER_BEHIND_BUG = [
  '.......',
  '.G...G.',
  '.B.....',
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  '...S...',
];

const FREE_DIAGONAL = [
  '...G...',
  '.B.....',
  '..B.B..',
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  'S......',
];

const TWO_IN_DANGER = [
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  '...B...',
  '.B...G.',
  '.......',
  '...S...',
];

/** Мех закрывает путь среднему жуку, и тот сдвигает соседа. */
const MECH_IN_THE_WAY = [
  '.......',
  '.......',
  '...B...',
  '..BBB.G',
  '...S...',
  '.......',
  '.......',
  '.......',
  '.......',
];

const LAST_BUG = [
  '.......',
  '.......',
  '.......',
  '.......',
  '...B...',
  '.......',
  '.......',
  '.......',
  '...S...',
];

const LAST_FEAR = [
  '.......',
  '.......',
  '.......',
  '.......',
  '.......',
  '....B..',
  '.B.....',
  '.......',
  '...S...',
];

export default stories('Battle', loadResources, {
  // A, A — выстрел.
  'split/three hits': (res) => battleOn(res, { field: THREE_IN_A_ROW, firstCard: 'split' }),
  // Удерживать Y — конец хода.
  'gunner/hits mech': (res) => battleOn(res, { field: GUNNER_ABOVE_MECH }),
  'gunner/blocked': (res) => battleOn(res, { field: GUNNER_BEHIND_BUG }),
  // A, увести курсор вверх до упора, A.
  'slant/long jump': (res) => battleOn(res, { field: FREE_DIAGONAL, firstCard: 'slant' }),
  'danger/fear': (res) => battleOn(res, { field: TWO_IN_DANGER, fear: 1 }),
  'swarm/sidestep': (res) => battleOn(res, { field: MECH_IN_THE_WAY }),
  'result/last kill': (res) => battleOn(res, { field: LAST_BUG, fear: 1, firstCard: 'fire' }),
  'result/one fear left': (res) => battleOn(res, { field: LAST_FEAR, fear: 4 }),
});
