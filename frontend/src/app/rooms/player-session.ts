import { Admission } from './room.models';

/** Keeps the admission of this tab, so two tabs can be the two players. */
export abstract class PlayerSession {
  abstract save(admission: Admission): void;

  /** The admission for that match, or null. */
  abstract find(matchId: string): Admission | null;

  abstract clear(matchId: string): void;
}
