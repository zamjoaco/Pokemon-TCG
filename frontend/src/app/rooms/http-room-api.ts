import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { Admission, RoomError, normalizeRoomCode, parseServerError } from './room.models';
import { RoomApi } from './room-api';
import type { MatchUpdate } from '../match-socket/match.models';

function toRoomError(error: unknown): RoomError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return new RoomError('NETWORK', 0);
    const serverError = parseServerError(error.error);
    if (serverError) return new RoomError(serverError.code, error.status, serverError);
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

  override matchSnapshot(matchId: string, key: string, afterSeq?: number): Observable<MatchUpdate> {
    const headers = new HttpHeaders({ 'X-Player-Key': key });
    const params = afterSeq === undefined ? undefined : { afterSeq };
    return this.http
      .get<MatchUpdate>(`/api/matches/${encodeURIComponent(matchId)}`, { headers, params })
      .pipe(catchError((error: unknown) => throwError(() => toRoomError(error))));
  }
}
