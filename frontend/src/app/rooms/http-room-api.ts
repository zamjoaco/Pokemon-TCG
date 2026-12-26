import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { Admission, MatchState, RoomError, RoomErrorCode, normalizeRoomCode } from './room.models';
import { RoomApi } from './room-api';

const ROOM_ERROR_CODES: readonly RoomErrorCode[] = [
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'INVALID_KEY',
  'MATCH_NOT_STARTED',
  'MALFORMED_MESSAGE',
];

function toRoomError(error: unknown): RoomError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return new RoomError('NETWORK', 0);
    const body: unknown = error.error;
    if (
      typeof body === 'object' &&
      body !== null &&
      'type' in body &&
      body.type === 'ERROR' &&
      'code' in body &&
      typeof body.code === 'string' &&
      ROOM_ERROR_CODES.includes(body.code as RoomErrorCode)
    ) {
      return new RoomError(body.code as RoomErrorCode, error.status);
    }
    return new RoomError('UNEXPECTED', error.status);
  }
  return new RoomError('UNEXPECTED', 0);
}

@Injectable()
export class HttpRoomApi extends RoomApi {
  private readonly http = inject(HttpClient);

  override createRoom(): Observable<Admission> {
    return this.http
      .post<Admission>('/api/rooms', null)
      .pipe(catchError((error: unknown) => throwError(() => toRoomError(error))));
  }

  override joinRoom(code: string): Observable<Admission> {
    const normalized = encodeURIComponent(normalizeRoomCode(code));
    return this.http
      .post<Admission>(`/api/rooms/${normalized}/join`, null)
      .pipe(catchError((error: unknown) => throwError(() => toRoomError(error))));
  }

  override matchState(matchId: string, key: string): Observable<MatchState> {
    const headers = new HttpHeaders({ 'X-Player-Key': key });
    return this.http.get<unknown>(`/api/matches/${encodeURIComponent(matchId)}`, { headers }).pipe(
      map(() => 'STARTED' as const),
      catchError((error: unknown) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 409 &&
          typeof error.error === 'object' &&
          error.error !== null &&
          'type' in error.error &&
          error.error.type === 'ERROR' &&
          'code' in error.error &&
          error.error.code === 'MATCH_NOT_STARTED'
        ) {
          return ['WAITING' as const];
        }
        return throwError(() => toRoomError(error));
      }),
    );
  }
}
