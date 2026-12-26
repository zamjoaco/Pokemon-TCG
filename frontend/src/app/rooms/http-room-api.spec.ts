import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { HttpRoomApi } from './http-room-api';

describe('HttpRoomApi', () => {
  let api: HttpRoomApi;
  let http: HttpTestingController;
  const admission = { code: 'K7M2QX', matchId: 'm1', playerId: 'p1', key: 'secret' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), HttpRoomApi],
    });
    api = TestBed.inject(HttpRoomApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('creates a room', async () => {
    const result = firstValueFrom(api.createRoom());
    const req = http.expectOne('/api/rooms');
    expect(req.request.method).toBe('POST');
    req.flush(admission);
    expect(await result).toEqual(admission);
  });
  it('normalizes and encodes the join code', async () => {
    const result = firstValueFrom(api.joinRoom(' k7m2qx '));
    const req = http.expectOne('/api/rooms/K7M2QX/join');
    req.flush(admission);
    expect(await result).toEqual(admission);
  });
  it('maps a 200 match state to STARTED and sends the key only in its header', async () => {
    const result = firstValueFrom(api.matchState('m1', 'secret'));
    const req = http.expectOne('/api/matches/m1');
    expect(req.request.headers.get('X-Player-Key')).toBe('secret');
    expect(req.request.urlWithParams).not.toContain('secret');
    req.flush({});
    expect(await result).toBe('STARTED');
  });
  it('maps MATCH_NOT_STARTED to WAITING', async () => {
    const result = firstValueFrom(api.matchState('m1', 'secret'));
    http
      .expectOne('/api/matches/m1')
      .flush({ type: 'ERROR', code: 'MATCH_NOT_STARTED' }, { status: 409, statusText: 'Conflict' });
    expect(await result).toBe('WAITING');
  });
  it('loads a match snapshot with the player key header', async () => {
    const result = firstValueFrom(api.matchSnapshot('m1', 'secret'));
    const req = http.expectOne('/api/matches/m1');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('X-Player-Key')).toBe('secret');
    const snapshot = {
      type: 'MATCH_UPDATE',
      view: { version: 3 },
      actions: [],
      events: [],
    };
    req.flush(snapshot);
    expect(await result).toEqual(snapshot);
  });
  it('preserves a validated server error on match snapshot failure', async () => {
    const result = firstValueFrom(api.matchSnapshot('m1', 'secret'));
    http
      .expectOne('/api/matches/m1')
      .flush({ type: 'ERROR', code: 'INVALID_KEY', details: { reason: 'expired' } }, {
        status: 401,
        statusText: 'Unauthorized',
      });
    await expect(result).rejects.toMatchObject({
      failure: 'INVALID_KEY',
      status: 401,
      serverError: { type: 'ERROR', code: 'INVALID_KEY', details: { reason: 'expired' } },
    });
  });
  it.each([
    ['INVALID_KEY', 401],
    ['ROOM_NOT_FOUND', 404],
    ['ROOM_FULL', 409],
  ] as const)('maps %s', async (code, status) => {
    const result = firstValueFrom(api.joinRoom('K7M2QX'));
    http
      .expectOne('/api/rooms/K7M2QX/join')
      .flush({ type: 'ERROR', code }, { status, statusText: 'Error' });
    await expect(result).rejects.toMatchObject({ failure: code, status });
  });
  it('maps a bodyless server failure to UNEXPECTED', async () => {
    const result = firstValueFrom(api.createRoom());
    http.expectOne('/api/rooms').flush(null, { status: 500, statusText: 'Server Error' });
    await expect(result).rejects.toMatchObject({ failure: 'UNEXPECTED', status: 500 });
  });
  it('maps status zero to NETWORK', async () => {
    const result = firstValueFrom(api.createRoom());
    http.expectOne('/api/rooms').error(new ProgressEvent('error'));
    await expect(result).rejects.toMatchObject({ failure: 'NETWORK', status: 0 });
  });
});
