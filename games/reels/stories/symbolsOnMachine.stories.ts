import { stories } from 'age';
import { loadResources } from '../resources.ts';
import { MachineScene } from '../scenes/machine/MachineScene.ts';
import { stoppedRun } from './fields.ts';

const LEGEND = { M: 'moth', L: 'lily', O: 'moon' } as const;

const MOTH_ALONE = ['.....', '.....', '..M..', '.....'];
const MOTH_ONE_LILY = ['.....', '.....', '..ML.', '.....'];
const MOTH_THREE_LILIES = ['.....', '..L..', '.LML.', '.....'];
const MOON_LOW = ['.....', '..O..', '.L.L.', '..L..'];
const MOON_IN_SKY = ['..O..', '.....', '.L.L.', '..L..'];

export default stories('Symbols', loadResources, {
  'moth/normal': (res) => new MachineScene(res, stoppedRun(MOTH_ALONE, LEGEND, { shifts: 3 })),
  'moth/small bonus': (res) => new MachineScene(res, stoppedRun(MOTH_ONE_LILY, LEGEND, { shifts: 3 })),
  'moth/pays more': (res) => new MachineScene(res, stoppedRun(MOTH_THREE_LILIES, LEGEND, { shifts: 3 })),
  'moth/payout': (res) => new MachineScene(res, stoppedRun(MOTH_THREE_LILIES, LEGEND, { shifts: 0 })),
  'moon/normal': (res) => new MachineScene(res, stoppedRun(MOON_LOW, LEGEND, { shifts: 3 })),
  'moon/pays more': (res) => new MachineScene(res, stoppedRun(MOON_IN_SKY, LEGEND, { shifts: 3 })),
});
