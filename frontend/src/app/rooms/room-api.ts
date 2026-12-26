import { Observable } from 'rxjs';
import { Admission, MatchState } from './room.models';
import type { MatchUpdate } from '../match-socket/match.models';

/** REST calls of the room flow. Errors are always emitted as RoomError. */
export abstract class RoomApi {
  /** POST /api/rooms. */
  abstract createRoom(): Observable<Admission>;

  /** POST /api/rooms/{code}/join. Normalizes the code first. */
  abstract joinRoom(code: string): Observable<Admission>;

  /** GET /api/matches/{matchId} with the key: 200 is STARTED, 409 MATCH_NOT_STARTED is WAITING. */
  abstract matchState(matchId: string, key: string): Observable<MatchState>;

  /** GET /api/matches/{matchId} with the key and current player view. */
  abstract matchSnapshot(matchId: string, key: string): Observable<MatchUpdate>;
}
