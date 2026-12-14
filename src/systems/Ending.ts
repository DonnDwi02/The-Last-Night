export type EndingId = 'none' | 'escape';

/** The GDD defines one MVP ending; completion is a one-way, idempotent state. */
export class EndingSystem {
  private ending: EndingId = 'none';

  get current(): EndingId {
    return this.ending;
  }

  completeEscape(fuseInstalled: boolean, masterKeyOwned: boolean): boolean {
    if (this.ending !== 'none' || !fuseInstalled || !masterKeyOwned) return false;
    this.ending = 'escape';
    return true;
  }

  restore(ending: EndingId): void {
    this.ending = ending;
  }
}
