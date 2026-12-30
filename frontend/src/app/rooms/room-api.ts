import { Observable } from 'rxjs';
import { Admission } from './room.models';
import type { MatchUpdate } from '../match-socket/match.models';

/** REST calls of the room flow. Errors are always emitted as RoomError. */
export abstract class RoomApi {
  /** POST /api/rooms. */
  abstract createRoom(): Observable<Admission>;

  /** POST /api/rooms/{code}/join. Normalizes the code first. */
  abstract joinRoom(code: string): Observable<Admission>;

  /**
   * GET /api/matches/{matchId} with the key: the current view of the player and the events after
   * `afterSeq` (all of them without it), or 409 MATCH_NOT_STARTED.
   */
  abstract matchSnapshot(matchId: string, key: string, afterSeq?: number): Observable<MatchUpdate>;
}
