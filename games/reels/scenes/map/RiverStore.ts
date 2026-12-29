import type { Sprite } from 'age';
import type { RunMap } from '../../rules/RunMap.ts';
import { River } from './River.ts';

/**
 * Река текущей партии. На приставке она рисуется почти полсекунды, а карта за партию не
 * меняется, поэтому одна река служит всем возвратам на карту.
 */
export class RiverStore {
  private readonly decor: readonly Sprite[];
  private map: RunMap | null = null;
  private river: River | null = null;

  /** `decor` — что стоит на берегах; повтор в списке — чаще встречается. */
  constructor(decor: readonly Sprite[]) {
    this.decor = decor;
  }

  /** Река карты `map`: рисуется при первом обращении с новой картой. */
  of(map: RunMap): River {
    if (!this.river || this.map !== map) {
      this.map = map;
      this.river = new River(map, this.decor);
    }
    return this.river;
  }
}
