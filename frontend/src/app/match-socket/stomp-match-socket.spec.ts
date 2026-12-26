import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IFrame, IMessage, IPublishParams, RxStompConfig } from '@stomp/rx-stomp';
import { Subject } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Command, MatchUpdate } from './match.models';
import {
  MatchStompClientFactory,
  StompClient,
  StompMatchSocket,
} from './stomp-match-socket';

class FakeStompClient implements StompClient {
  readonly connected$ = new Subject<unknown>();
  readonly stompErrors$ = new Subject<IFrame>();
  readonly matchFrames = new Subject<IMessage>();
  readonly errorFrames = new Subject<IMessage>();
  config?: RxStompConfig;
  publishParams?: IPublishParams;
  activated = false;
  deactivated = false;

  configure(config: RxStompConfig): void {
    this.config = config;
  }

  activate(): void {
    this.activated = true;
  }

  async deactivate(): Promise<void> {
    this.deactivated = true;
  }

  watch(destination: string): Subject<IMessage> {
    return destination === '/user/queue/match' ? this.matchFrames : this.errorFrames;
  }

  async publish(params: IPublishParams): Promise<boolean> {
    this.publishParams = params;
    return true;
  }
}

class FakeStompFactory extends MatchStompClientFactory {
  readonly client = new FakeStompClient();

  override create(): StompClient {
    return this.client;
  }
}

function update(version: number): MatchUpdate {
  return {
    type: 'MATCH_UPDATE',
    view: { version } as MatchUpdate['view'],
    actions: [],
    events: [],
  };
}

function frame(body: unknown): IMessage {
  return { body: JSON.stringify(body) } as IMessage;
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
        { provide: MatchStompClientFactory, useValue: factory },
        StompMatchSocket,
      ],
    });
    socket = TestBed.inject(StompMatchSocket);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('accepts only strictly newer versions, including out-of-order delivery', () => {
    socket.connect('m1', 'secret');
    factory.client.matchFrames.next(frame(update(4)));
    expect(socket.update()?.view.version).toBe(4);
    factory.client.matchFrames.next(frame(update(3)));
    factory.client.matchFrames.next(frame(update(4)));
    expect(socket.update()?.view.version).toBe(4);
    factory.client.matchFrames.next(frame(update(6)));
    factory.client.matchFrames.next(frame(update(5)));
    expect(socket.update()?.view.version).toBe(6);
  });

  it('routes REJECTED and ERROR messages to the message stream', () => {
    const received: unknown[] = [];
    socket.messages$.subscribe((message) => received.push(message));
    socket.connect('m1', 'secret');
    factory.client.errorFrames.next(
      frame({
        type: 'REJECTED',
        code: 'STALE_VERSION',
        details: {},
        command: { type: 'EndTurn', expectedVersion: 3 },
      }),
    );
    factory.client.errorFrames.next(frame({ type: 'ERROR', code: 'INVALID_KEY', details: {} }));
    expect(received).toEqual([
      {
        type: 'REJECTED',
        code: 'STALE_VERSION',
        details: {},
        command: { type: 'EndTurn', expectedVersion: 3 },
      },
      { type: 'ERROR', code: 'INVALID_KEY', details: {} },
    ]);
  });

  it('publishes the command as JSON to the match command destination', () => {
    socket.connect('m/1', 'secret');
    const command: Command = { type: 'PlaceBasic', expectedVersion: 2, card: 'p1-21' };
    socket.send(command);
    expect(factory.client.publishParams).toEqual({
      destination: '/app/matches/m%2F1/commands',
      body: JSON.stringify(command),
    });
  });

  it('sends the key only as the STOMP playerKey CONNECT header', () => {
    socket.connect('m1', 'secret');
    expect(factory.client.config?.connectHeaders).toEqual({ playerKey: 'secret' });
    expect(factory.client.config?.brokerURL).toMatch(/^wss?:\/\/[^/]+\/ws$/);
    expect(factory.client.activated).toBe(true);
  });

  it('deactivates on INVALID_KEY and emits one normalized error', () => {
    const received: unknown[] = [];
    socket.messages$.subscribe((message) => received.push(message));
    socket.connect('m1', 'secret');
    const invalidKeyFrame = { headers: { message: 'INVALID_KEY' } } as unknown as IFrame;
    factory.client.stompErrors$.next(invalidKeyFrame);
    factory.client.stompErrors$.next(invalidKeyFrame);
    expect(factory.client.deactivated).toBe(true);
    expect(received).toEqual([{ type: 'ERROR', code: 'INVALID_KEY', details: {} }]);
  });

  it('reloads the authenticated snapshot after every connection', () => {
    socket.connect('m1', 'secret');
    factory.client.connected$.next(undefined);
    const first = http.expectOne('/api/matches/m1');
    expect(first.request.headers.get('X-Player-Key')).toBe('secret');
    first.flush(update(8));
    expect(socket.update()?.view.version).toBe(8);

    factory.client.connected$.next(undefined);
    const second = http.expectOne('/api/matches/m1');
    second.flush(update(9));
    expect(socket.update()?.view.version).toBe(9);
  });

  it('retries MATCH_NOT_STARTED snapshots every two seconds until the view is available', async () => {
    vi.useFakeTimers();
    try {
      socket.connect('m1', 'secret');
      factory.client.connected$.next(undefined);
      http.expectOne('/api/matches/m1').flush(
        { type: 'ERROR', code: 'MATCH_NOT_STARTED', details: {} },
        { status: 409, statusText: 'Conflict' },
      );

      await vi.advanceTimersByTimeAsync(2_000);
      expect(socket.update()).toBeNull();
      http.expectOne('/api/matches/m1').flush(
        { type: 'ERROR', code: 'MATCH_NOT_STARTED', details: {} },
        { status: 409, statusText: 'Conflict' },
      );

      await vi.advanceTimersByTimeAsync(2_000);
      http.expectOne('/api/matches/m1').flush(update(1));
      expect(socket.update()?.view.version).toBe(1);
      await vi.advanceTimersByTimeAsync(4_000);
      http.expectNone('/api/matches/m1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops retrying when a MATCH_UPDATE arrives before the snapshot', async () => {
    vi.useFakeTimers();
    try {
      socket.connect('m1', 'secret');
      factory.client.connected$.next(undefined);
      http.expectOne('/api/matches/m1').flush(
        { type: 'ERROR', code: 'MATCH_NOT_STARTED', details: {} },
        { status: 409, statusText: 'Conflict' },
      );

      factory.client.matchFrames.next(frame(update(2)));
      await vi.advanceTimersByTimeAsync(2_000);
      expect(socket.update()?.view.version).toBe(2);
      http.expectNone('/api/matches/m1');
    } finally {
      vi.useRealTimers();
    }
  });
});
