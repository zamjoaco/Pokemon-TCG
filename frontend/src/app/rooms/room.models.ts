/** Shapes of the room part of the match contract (docs/match-contract.md, section 2). */

/** Answer of creating or joining a room. The only time the server sends the key. */
export interface Admission {
  code: string;
  matchId: string;
  playerId: string;
  /** Secret. Travels only in the X-Player-Key header, never in a URL or a log. */
  key: string;
}

/** Server error codes of the `game` module. */
export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'INVALID_KEY'
  | 'MATCH_NOT_STARTED'
  | 'MALFORMED_MESSAGE';

/** Body of an `ERROR` answer. */
export interface ServerError {
  type: 'ERROR';
  code: RoomErrorCode;
  details?: Record<string, unknown>;
}

/** Why a room call failed: a contract code, no answer at all, or anything else. */
export type RoomFailure = RoomErrorCode | 'NETWORK' | 'UNEXPECTED';

/** Every error a RoomApi observable emits. */
export class RoomError extends Error {
  constructor(
    readonly failure: RoomFailure,
    readonly status: number,
  ) {
    super(`Room call failed: ${failure} (HTTP ${status})`);
    this.name = 'RoomError';
  }
}

/** Whether the second player has joined. */
export type MatchState = 'WAITING' | 'STARTED';

/** Codes have 6 characters and no 0/O or 1/I/L. */
export const ROOM_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/;

/** What people type: any case, spaces anywhere. */
export function normalizeRoomCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}
