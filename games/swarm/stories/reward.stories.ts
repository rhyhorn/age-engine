import { stories } from 'age';
import { loadResources } from '../resources.ts';
import { RewardScene } from '../reward/RewardScene.ts';
import { newRun } from '../run/run.ts';

export default stories('Reward', loadResources, {
  'choice': (res) => new RewardScene(res, newRun(), 1),
});
