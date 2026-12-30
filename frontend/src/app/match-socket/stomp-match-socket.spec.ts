import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  IFrame,
  IMessage,
  IRxStompPublishParams,
  RxStompConfig,
  RxStompState,
} from '@stomp/rx-stomp';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomApi } from '../rooms/room-api';
import { HttpRoomApi } from '../rooms/http-room-api';
import { Command, MatchUpdate } from './match.models';
import { MatchStompClientFactory, StompClient, StompMatchSocket } from './stomp-match-socket';

class FakeStompClient implements StompClient {
  readonly connected$ = new Subject<unknown>();
  readonly connectionState$ = new BehaviorSubject<RxStompState>(RxStompState.CLOSED);
  readonly stompErrors$ = new Subject<IFrame>();
  readonly matchFrames = new Subject<IMessage>();
  readonly errorFrames = new Subject<IMessage>();
  readonly subscribedDestinations: string[] = [];
  config?: RxStompConfig;
  publishParams: IRxStompPublishParams[] = [];
  activated = false;
  deactivated = false;
  throwOnPublish = false;

  configure(config: RxStompConfig): void {
    this.config = config;
  }

  activate(): void {
    this.activated = true;
    this.connectionState$.next(RxStompState.CONNECTING);
  }

  async deactivate(): Promise<void> {
    this.deactivated = true;
    this.connectionState$.next(RxStompState.CLOSED);
  }

  watch(destination: string): Observable<IMessage> {
    const source = destination === '/user/queue/match' ? this.matchFrames : this.errorFrames;
    return new Observable((subscriber) => {
      this.subscribedDestinations.push(destination);
      return source.subscribe(subscriber);
    });
  }

  publish(params: IRxStompPublishParams): void {
    if (this.throwOnPublish) throw new Error('not connected');
    this.publishParams.push(params);
  }

  connect(): void {
    this.connectionState$.next(RxStompState.OPEN);
    this.connected$.next(undefined);
  }
}

class FakeStompFactory extends MatchStompClientFactory {
  readonly clients: FakeStompClient[] = [];

  override create(): StompClient {
    const client = new FakeStompClient();
    this.clients.push(client);
    return client;
  }
}

function update(version: number, ...seqs: number[]): MatchUpdate {
  return {
    type: 'MATCH_UPDATE',
    view: { version } as MatchUpdate['view'],
    actions: [],
    events: seqs.map((seq) => ({
      seq,
      turn: 1,
      actor: 'p1',
      type: 'TURN_STARTED',
      visibility: 'PUBLIC',
      payload: {},
    })),
  };
}

function frame(body: unknown): IMessage {
  return { body: JSON.stringify(body) } as IMessage;
}

function serverError(code: string): object {
  return { type: 'ERROR', code, details: {} };
}

describe('StompMatchSocket', () => {
  let socket: StompMatchSocket;
  let http: HttpTestingController;
  let factory: FakeStompFactory;

  beforeEach(() => {
    factory = new FakeStompFactory();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RoomApi, useClass: HttpRoomApi },
        { provide: MatchStompClientFactory, useValue: factory },
        StompMatchSocket,
      ],
    });
    socket = TestBed.inject(StompMatchSocket);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    socket.disconnect();
    http.verify();
    vi.useRealTimers();
  });

  /** What `updates$` emits, as [recovered or live, ...seqs]. */
  function deliveries(): (string | number)[][] {
    const received: (string | number)[][] = [];
    socket.updates$.subscribe(({ update: { events }, recovered }) =>
      received.push([recovered ? 'recovered' : 'live', ...events.map((event) => event.seq)]),
    );
    return received;
  }

  /** Connected, with versions 0 to 2 and events 0 to 5 already recovered. */
  function connected(): FakeStompClient {
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(update(2, 0, 1, 2, 3, 4, 5));
    return client;
  }

  it('delivers pushed updates in order without asking for a snapshot', () => {
    const received = deliveries();
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.matchFrames.next(frame(update(0, 0, 1)));
    client.matchFrames.next(frame(update(1, 2)));
    client.matchFrames.next(frame(update(1, 2)));
    client.matchFrames.next(frame(update(0, 0, 1)));
    expect(socket.update()?.view.version).toBe(1);
    expect(received).toEqual([['live', 0, 1], ['live', 2]]);
  });

  it('recovers the whole match on the first connection and ignores repeated events', () => {
    const received = deliveries();
    const client = connected();
    client.matchFrames.next(frame(update(2, 4, 5)));
    client.matchFrames.next(frame(update(3, 5, 6)));
    expect(received).toEqual([['recovered', 0, 1, 2, 3, 4, 5], ['live', 6]]);
  });

  it('recovers a version gap with one GET, then delivers the update that revealed it', () => {
    const received = deliveries();
    const client = connected();
    client.matchFrames.next(frame(update(5, 9, 10)));
    client.matchFrames.next(frame(update(7, 12)));
    expect(socket.update()?.view.version).toBe(7);
    expect(received).toHaveLength(1);

    http.expectOne('/api/matches/m1?afterSeq=5').flush(update(7, 12, 11, 10, 9, 8, 6));
    client.matchFrames.next(frame(update(8, 13)));
    expect(received.slice(1)).toEqual([
      ['recovered', 6, 8],
      ['live', 9, 10],
      ['recovered', 11],
      ['live', 12],
      ['live', 13],
    ]);
  });

  it('needs no recovery when the missing update was only late', () => {
    const received = deliveries();
    const client = connected();
    client.matchFrames.next(frame(update(4, 7)));
    const pending = http.expectOne('/api/matches/m1?afterSeq=5');
    client.matchFrames.next(frame(update(3, 6)));
    expect(pending.cancelled).toBe(true);
    client.matchFrames.next(frame(update(3, 6)));
    expect(socket.update()?.view.version).toBe(4);
    expect(received.slice(1)).toEqual([['live', 6], ['live', 7]]);
  });

  it('ignores a late update that the recovery already covered', () => {
    const received = deliveries();
    const client = connected();
    client.matchFrames.next(frame(update(4, 7)));
    http.expectOne('/api/matches/m1?afterSeq=5').flush(update(4, 6, 7));
    client.matchFrames.next(frame(update(3, 6)));
    expect(received.slice(1)).toEqual([['recovered', 6], ['live', 7]]);
  });

  it('retries a failed recovery without overlapping requests', async () => {
    vi.useFakeTimers();
    const received = deliveries();
    const client = connected();
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1?afterSeq=5').flush(update(2));

    client.matchFrames.next(frame(update(4, 7)));
    http
      .expectOne('/api/matches/m1?afterSeq=5')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    client.matchFrames.next(frame(update(6, 9)));
    http.expectNone('/api/matches/m1?afterSeq=5');
    await vi.advanceTimersByTimeAsync(2_000);
    // Older than the last pushed update: what it covers is delivered and the rest is asked again.
    http.expectOne('/api/matches/m1?afterSeq=5').flush(update(4, 6, 7));
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1?afterSeq=7').flush(update(6, 8, 9));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(received.slice(1)).toEqual([
      ['recovered', 6],
      ['live', 7],
      ['recovered', 8],
      ['live', 9],
    ]);
  });

  it('asks for the events after the last one when it reconnects', () => {
    const received = deliveries();
    const client = connected();
    client.matchFrames.next(frame(update(3, 6)));
    client.connectionState$.next(RxStompState.CLOSED);
    client.connect();
    http.expectOne('/api/matches/m1?afterSeq=6').flush(update(5, 7, 8));
    client.matchFrames.next(frame(update(6, 9)));
    expect(received.slice(1)).toEqual([['live', 6], ['recovered', 7, 8], ['live', 9]]);
  });

  it('starts another match from its first event', () => {
    connected();
    socket.connect('m2', 'secret');
    factory.clients[1]!.connect();
    const received = deliveries();
    http.expectOne('/api/matches/m2').flush(update(0, 0));
    expect(received).toEqual([['recovered', 0]]);
  });

  it('routes REJECTED and ERROR application messages', () => {
    const received: unknown[] = [];
    socket.messages$.subscribe((message) => received.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.errorFrames.next(
      frame({
        type: 'REJECTED',
        code: 'STALE_VERSION',
        details: {},
        command: { type: 'EndTurn', expectedVersion: 3 },
      }),
    );
    client.errorFrames.next(frame(serverError('INVALID_KEY')));
    expect(received).toHaveLength(2);
  });

  it('publishes commands to the raw match destination and reports send status', () => {
    socket.connect('m/1', 'secret');
    const client = factory.clients[0]!;
    const command: Command = { type: 'PlaceBasic', expectedVersion: 2, card: 'p1-21' };
    expect(socket.send(command)).toBe(false);
    client.connect();
    http.expectOne('/api/matches/m%2F1').flush(update(1));
    expect(socket.send(command)).toBe(true);
    expect(client.publishParams).toEqual([
      {
        destination: '/app/matches/m/1/commands',
        body: JSON.stringify(command),
        retryIfDisconnected: false,
      },
    ]);
    client.connectionState$.next(RxStompState.CLOSED);
    expect(socket.send(command)).toBe(false);
    expect(client.publishParams).toHaveLength(1);
  });

  it('sets CONNECT authentication and subscribes before requesting the snapshot', () => {
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    expect(client.config?.connectHeaders).toEqual({ playerKey: 'secret' });
    expect(client.config?.brokerURL).toMatch(/^wss?:\/\/[^/]+\/ws$/);
    client.connect();
    const request = http.expectOne('/api/matches/m1');
    expect(client.subscribedDestinations).toEqual(['/user/queue/match', '/user/queue/errors']);
    expect(request.request.headers.get('X-Player-Key')).toBe('secret');
    request.flush(update(1));
  });

  it('runs an extra snapshot GET two seconds after every connection', async () => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(update(1));
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(2));
    client.connect();
    http.expectOne('/api/matches/m1').flush(update(3));
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(4));
    expect(socket.update()?.view.version).toBe(4);
  });

  it('ignores a later snapshot older than the current socket update', async () => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(update(7));
    client.matchFrames.next(frame(update(8)));
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(7));
    expect(socket.update()?.view.version).toBe(8);
  });

  it('retries MATCH_NOT_STARTED every two seconds and does not emit each 409', async () => {
    vi.useFakeTimers();
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    expect(socket.notStarted()).toBe(false);
    http.expectOne('/api/matches/m1').flush(serverError('MATCH_NOT_STARTED'), {
      status: 409,
      statusText: 'Conflict',
    });
    expect(messages).toEqual([]);
    expect(socket.notStarted()).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(serverError('MATCH_NOT_STARTED'), {
      status: 409,
      statusText: 'Conflict',
    });
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(1));
    expect(socket.update()?.view.version).toBe(1);
  });

  it('cancels the retry timer and pending GET when an update arrives', async () => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(serverError('MATCH_NOT_STARTED'), {
      status: 409,
      statusText: 'Conflict',
    });
    await vi.advanceTimersByTimeAsync(2_000);
    const pending = http.expectOne('/api/matches/m1');
    client.matchFrames.next(frame(update(0)));
    expect(pending.cancelled).toBe(true);
    await vi.advanceTimersByTimeAsync(4_000);
    http.expectNone('/api/matches/m1');
    expect(socket.update()?.view.version).toBe(0);
  });

  it('retries network and 5xx failures, reporting each transient failure only once', async () => {
    vi.useFakeTimers();
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    factory.clients[0]!.connect();
    http.expectOne('/api/matches/m1').flush({}, { status: 503, statusText: 'Unavailable' });
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').error(new ProgressEvent('error'));
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(3));
    expect(socket.update()?.view.version).toBe(3);
    expect(messages).toEqual([{ type: 'ERROR', code: 'CONNECTION_LOST', details: {} }]);
  });

  it('reports a second outage after a MATCH_NOT_STARTED answer', async () => {
    vi.useFakeTimers();
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    const lost = { type: 'ERROR', code: 'CONNECTION_LOST', details: {} };
    socket.connect('m1', 'secret');
    factory.clients[0]!.connect();
    http.expectOne('/api/matches/m1').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(messages).toEqual([lost]);
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(serverError('MATCH_NOT_STARTED'), {
      status: 409,
      statusText: 'Conflict',
    });
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(messages).toEqual([lost, lost]);
  });

  it.each([408, 429])('retries snapshot HTTP %s responses', async (status) => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    factory.clients[0]!.connect();
    http.expectOne('/api/matches/m1').flush({}, { status, statusText: 'Transient' });
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(1));
    expect(socket.update()?.view.version).toBe(1);
  });

  it('retries a timed out snapshot request', async () => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    factory.clients[0]!.connect();
    const first = http.expectOne('/api/matches/m1');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(first.cancelled).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(1));
    expect(socket.update()?.view.version).toBe(1);
  });

  it('retries a transient GET failure after reconnect even when a view already exists', async () => {
    vi.useFakeTimers();
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(update(3));
    client.connectionState$.next(RxStompState.CLOSED);
    client.connect();
    http.expectOne('/api/matches/m1').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(socket.update()?.view.version).toBe(3);
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(update(4));
    expect(socket.update()?.view.version).toBe(4);
  });

  it('does not retry a 404 snapshot error', async () => {
    vi.useFakeTimers();
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(serverError('ROOM_NOT_FOUND'), {
      status: 404,
      statusText: 'Not Found',
    });
    await vi.advanceTimersByTimeAsync(4_000);
    http.expectNone('/api/matches/m1');
    expect(client.deactivated).toBe(true);
    expect(messages).toEqual([{ type: 'ERROR', code: 'ROOM_NOT_FOUND', details: {} }]);
  });

  it('treats GET 401 as a fatal invalid key and cancels active retry work', async () => {
    vi.useFakeTimers();
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.connect();
    http.expectOne('/api/matches/m1').flush(serverError('MATCH_NOT_STARTED'), {
      status: 409,
      statusText: 'Conflict',
    });
    await vi.advanceTimersByTimeAsync(2_000);
    http.expectOne('/api/matches/m1').flush(serverError('INVALID_KEY'), {
      status: 401,
      statusText: 'Unauthorized',
    });
    expect(client.deactivated).toBe(true);
    expect(socket.connectionState()).toBe('invalid key');
    await vi.advanceTimersByTimeAsync(4_000);
    http.expectNone('/api/matches/m1');
    expect(messages).toEqual([{ type: 'ERROR', code: 'INVALID_KEY', details: {} }]);
  });

  it('deactivates on STOMP INVALID_KEY and emits only once', () => {
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    const invalidFrame = { headers: { message: 'INVALID_KEY' } } as unknown as IFrame;
    client.stompErrors$.next(invalidFrame);
    client.stompErrors$.next(invalidFrame);
    expect(client.deactivated).toBe(true);
    expect(messages).toEqual([{ type: 'ERROR', code: 'INVALID_KEY', details: {} }]);
  });

  it('reports a non-INVALID_KEY STOMP error and allows reconnecting', () => {
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.stompErrors$.next({ headers: { message: 'BROKER_MISMATCH' } } as unknown as IFrame);
    expect(client.deactivated).toBe(false);
    expect(client.config?.reconnectDelay).toBeGreaterThan(0);
    client.stompErrors$.next({ headers: { message: 'Session closed.' } } as unknown as IFrame);
    expect(messages).toEqual([{ type: 'ERROR', code: 'CONNECTION_LOST', details: {} }]);
  });

  it('surfaces malformed frames once without throwing', () => {
    const messages: unknown[] = [];
    socket.messages$.subscribe((message) => messages.push(message));
    socket.connect('m1', 'secret');
    const client = factory.clients[0]!;
    client.matchFrames.next({ body: '{broken' } as IMessage);
    client.errorFrames.next(frame({ type: 'UNKNOWN' }));
    expect(messages).toEqual([{ type: 'ERROR', code: 'MALFORMED_MESSAGE', details: {} }]);
  });

  it('disconnects cleanly and creates fresh subscriptions on a second connect', () => {
    socket.connect('m1', 'secret');
    const first = factory.clients[0]!;
    first.connect();
    const pending = http.expectOne('/api/matches/m1');
    first.matchFrames.next(frame(update(2)));
    expect(socket.update()?.view.version).toBe(2);
    socket.connect('m2', 'new-secret');
    const second = factory.clients[1]!;
    expect(pending.cancelled).toBe(true);
    expect(socket.update()).toBeNull();
    expect(socket.connectionState()).toBe('connecting');
    expect(first.matchFrames.observed).toBe(false);
    expect(second.activated).toBe(true);
    expect(second.config?.connectHeaders).toEqual({ playerKey: 'new-secret' });
    socket.disconnect();
    expect(second.deactivated).toBe(true);
    expect(socket.connectionState()).toBe('disconnected');
    expect(socket.update()).toBeNull();
  });
});
