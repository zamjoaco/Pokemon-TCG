import { Injectable, Signal, inject, signal } from '@angular/core';
import {
  IFrame,
  IMessage,
  IRxStompPublishParams,
  RxStomp,
  RxStompConfig,
  RxStompState,
} from '@stomp/rx-stomp';
import { Observable, Subject, Subscription, timeout, timer } from 'rxjs';
import { RoomApi } from '../rooms/room-api';
import { parseServerError, RoomError, RoomErrorCode } from '../rooms/room.models';
import {
  Command,
  MatchSocketMessage,
  MatchUpdate,
  RejectedCode,
  RejectedMessage,
} from './match.models';
import { DeliveredUpdate, MatchSocket, MatchConnectionState } from './match-socket';

export interface StompClient {
  readonly connected$: Observable<unknown>;
  readonly connectionState$: Observable<RxStompState>;
  readonly stompErrors$: Observable<IFrame>;
  configure(config: RxStompConfig): void;
  activate(): void;
  deactivate(): Promise<void>;
  watch(destination: string): Observable<IMessage>;
  publish(params: IRxStompPublishParams): void;
}

export abstract class MatchStompClientFactory {
  abstract create(): StompClient;
}

@Injectable()
export class RxMatchStompClientFactory extends MatchStompClientFactory {
  override create(): StompClient {
    return new RxStomp();
  }
}

const HEARTBEAT_MS = 10_000;
const RECONNECT_DELAY_MS = 5_000;
const SNAPSHOT_RETRY_MS = 2_000;
const SNAPSHOT_TIMEOUT_MS = 5_000;
const REJECTED_CODES: readonly RejectedCode[] = [
  'NOT_YOUR_TURN',
  'WRONG_PHASE',
  'CHOICE_PENDING',
  'NOT_YOUR_CHOICE',
  'INVALID_SELECTION',
  'GAME_FINISHED',
  'STALE_VERSION',
  'OPENING_ALREADY_CHOSEN',
  'CARD_NOT_IN_HAND',
  'NOT_A_BASIC',
  'NOT_AN_ENERGY',
  'INVALID_TARGET',
  'ENERGY_ALREADY_ATTACHED',
  'BENCH_FULL',
  'ATTACK_ON_FIRST_TURN',
  'UNKNOWN_ATTACK',
  'INSUFFICIENT_ENERGY',
];

@Injectable()
export class StompMatchSocket extends MatchSocket {
  private readonly api = inject(RoomApi);
  private readonly factory = inject(MatchStompClientFactory);
  private readonly currentUpdate = signal<MatchUpdate | null>(null);
  private readonly connection = signal<MatchConnectionState>('disconnected');
  private readonly waitingForOpponent = signal(false);
  private readonly messageSubject = new Subject<MatchSocketMessage>();
  private readonly updateSubject = new Subject<DeliveredUpdate>();
  private subscriptions = new Subscription();
  private snapshotTimer: Subscription | null = null;
  private followupPending = false;
  private snapshotRequest: Subscription | null = null;
  private client: StompClient | null = null;
  private activeMatchId: string | null = null;
  private activeKey: string | null = null;
  private fatalErrorReported = false;
  private transientErrorReported = false;
  private malformedFrameReported = false;
  /** The last event delivered, or -1 before the first one. */
  private lastSeq = -1;
  /**
   * Every event up to this version was delivered. A match starts at version 0. Snapshots count too:
   * after one, the next push is not a gap.
   */
  private coveredVersion = -1;
  /** Pushed updates that arrived after a gap, by version. They wait for the missing events. */
  private heldUpdates: MatchUpdate[] = [];

  override readonly update: Signal<MatchUpdate | null> = this.currentUpdate.asReadonly();
  override readonly connectionState: Signal<MatchConnectionState> = this.connection.asReadonly();
  override readonly notStarted: Signal<boolean> = this.waitingForOpponent.asReadonly();
  override readonly messages$: Observable<MatchSocketMessage> = this.messageSubject.asObservable();
  override readonly updates$: Observable<DeliveredUpdate> = this.updateSubject.asObservable();

  override connect(matchId: string, key: string): void {
    this.disconnect();
    this.activeMatchId = matchId;
    this.activeKey = key;
    this.fatalErrorReported = false;
    this.transientErrorReported = false;
    this.malformedFrameReported = false;
    this.lastSeq = -1;
    this.coveredVersion = -1;
    this.heldUpdates = [];
    this.waitingForOpponent.set(false);
    this.connection.set('connecting');

    const client = this.factory.create();
    this.client = client;
    client.configure({
      brokerURL: `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`,
      connectHeaders: { playerKey: key },
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      reconnectDelay: RECONNECT_DELAY_MS,
    });

    this.subscriptions.add(
      client.watch('/user/queue/match').subscribe((frame) => this.receiveUpdate(frame)),
    );
    this.subscriptions.add(
      client.watch('/user/queue/errors').subscribe((frame) => this.receiveMessage(frame)),
    );
    this.subscriptions.add(client.connectionState$.subscribe((state) => this.setConnectionState(state)));
    this.subscriptions.add(client.connected$.subscribe(() => this.onConnected()));
    this.subscriptions.add(client.stompErrors$.subscribe((frame) => this.receiveStompError(frame)));
    client.activate();
  }

  override send(command: Command): boolean {
    if (!this.client || !this.activeMatchId || this.connection() !== 'connected') return false;
    try {
      this.client.publish({
        destination: `/app/matches/${this.activeMatchId}/commands`,
        body: JSON.stringify(command),
        retryIfDisconnected: false,
      });
      return true;
    } catch {
      return false;
    }
  }

  override disconnect(): void {
    this.stopSnapshotWork();
    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();
    const client = this.client;
    this.client = null;
    this.activeMatchId = null;
    this.activeKey = null;
    this.currentUpdate.set(null);
    this.connection.set('disconnected');
    if (client) void client.deactivate();
  }

  private onConnected(): void {
    this.connection.set('connected');
    this.stopSnapshotWork();
    this.followupPending = true;
    this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
    this.fetchSnapshot();
  }

  private fetchSnapshot(): void {
    const matchId = this.activeMatchId;
    const key = this.activeKey;
    if (!matchId || !key || this.snapshotRequest || this.fatalErrorReported) return;
    const afterSeq = this.lastSeq < 0 ? undefined : this.lastSeq;
    this.snapshotRequest = this.api.matchSnapshot(matchId, key, afterSeq).pipe(timeout(SNAPSHOT_TIMEOUT_MS)).subscribe({
      next: (update) => {
        this.snapshotRequest = null;
        this.transientErrorReported = false;
        if (!this.followupPending) this.cancelSnapshotTimer();
        if (this.isMatchUpdate(update)) this.acceptSnapshot(update);
        else this.reportFatal('MALFORMED_MESSAGE', {});
      },
      error: (error: unknown) => {
        this.snapshotRequest = null;
        this.handleSnapshotError(error);
      },
    });
    this.subscriptions.add(this.snapshotRequest);
  }

  private handleSnapshotError(error: unknown): void {
    if (!(error instanceof RoomError)) {
      this.reportTransientError();
      this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
      return;
    }
    if (error.failure === 'INVALID_KEY' || error.status === 401) {
      this.reportFatal('INVALID_KEY', error.serverError?.details ?? {}, true);
      return;
    }
    if (error.failure === 'MATCH_NOT_STARTED') {
      this.waitingForOpponent.set(true);
      // The server answered: a later outage is a new one and has to be reported again.
      this.transientErrorReported = false;
      if (!this.currentUpdate() || this.heldUpdates.length) this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
      return;
    }
    if (error.failure === 'NETWORK' || error.status >= 500 || error.status === 408 || error.status === 429) {
      this.reportTransientError();
      this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
      return;
    }
    const code: RoomErrorCode = error.failure === 'ROOM_NOT_FOUND' ? 'ROOM_NOT_FOUND' : 'MALFORMED_MESSAGE';
    this.reportFatal(code, error.serverError?.details ?? {});
  }

  private scheduleSnapshot(delay: number): void {
    if (this.snapshotTimer || this.fatalErrorReported) return;
    this.snapshotTimer = timer(delay).subscribe(() => {
      this.snapshotTimer = null;
      if (this.snapshotRequest) {
        this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
        return;
      }
      this.followupPending = false;
      this.fetchSnapshot();
    });
  }

  private cancelSnapshotTimer(): void {
    this.snapshotTimer?.unsubscribe();
    this.snapshotTimer = null;
  }

  private receiveUpdate(frame: IMessage): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(frame.body);
    } catch {
      this.reportMalformedFrame();
      return;
    }
    if (!this.isMatchUpdate(parsed)) {
      this.reportMalformedFrame();
      return;
    }
    this.acceptUpdate(parsed);
  }

  private receiveMessage(frame: IMessage): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(frame.body);
    } catch {
      this.reportMalformedFrame();
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || !('type' in parsed)) {
      this.reportMalformedFrame();
      return;
    }
    if (parsed.type === 'ERROR') {
      const serverError = parseServerError(parsed);
      if (!serverError) {
        this.reportMalformedFrame();
      } else if (serverError.code === 'INVALID_KEY') {
        this.reportFatal(serverError.code, serverError.details ?? {}, true);
      } else {
        this.messageSubject.next(serverError);
      }
      return;
    }
    if (this.isRejectedMessage(parsed)) this.messageSubject.next(parsed);
    else this.reportMalformedFrame();
  }

  private receiveStompError(frame: IFrame): void {
    const message = frame.headers['message'];
    if (message === 'INVALID_KEY') {
      this.reportFatal('INVALID_KEY', {}, true);
      return;
    }
    this.reportTransientError();
  }

  private reportFatal(code: RoomErrorCode, details: Record<string, unknown>, invalidKey = false): void {
    if (this.fatalErrorReported) return;
    this.fatalErrorReported = true;
    this.stopSnapshotWork();
    this.connection.set(invalidKey ? 'invalid key' : 'disconnected');
    const client = this.client;
    if (client) void client.deactivate();
    this.messageSubject.next({ type: 'ERROR', code, details });
  }

  private reportTransientError(): void {
    if (this.transientErrorReported) return;
    this.transientErrorReported = true;
    this.messageSubject.next({ type: 'ERROR', code: 'CONNECTION_LOST', details: {} });
  }

  private reportMalformedFrame(): void {
    if (this.malformedFrameReported) return;
    this.malformedFrameReported = true;
    this.messageSubject.next({ type: 'ERROR', code: 'MALFORMED_MESSAGE', details: {} });
  }

  private acceptUpdate(update: MatchUpdate): void {
    this.showView(update);
    const version = update.view.version;
    if (version > this.coveredVersion + 1) {
      const recovering = this.heldUpdates.length > 0;
      this.heldUpdates = [...this.heldUpdates, update].sort((a, b) => a.view.version - b.view.version);
      // A recovery that is already running, or waiting for its retry, serves this gap too.
      if (!recovering) this.fetchSnapshot();
      return;
    }
    const advances = version > this.coveredVersion;
    this.deliver(update, false);
    this.releaseHeld();
    if (!advances || this.heldUpdates.length) return;
    // Nothing is missing any more, so neither is the snapshot.
    if (!this.followupPending) this.cancelSnapshotTimer();
    this.snapshotRequest?.unsubscribe();
    this.snapshotRequest = null;
  }

  private acceptSnapshot(snapshot: MatchUpdate): void {
    this.showView(snapshot);
    // The snapshot repeats the events of the held updates it covers, but those arrived live.
    while (this.heldUpdates.length && this.heldUpdates[0]!.view.version <= snapshot.view.version) {
      const pushed = this.heldUpdates.shift()!;
      if (pushed.events.length) {
        const firstSeq = Math.min(...pushed.events.map((event) => event.seq));
        const missed = snapshot.events.filter((event) => event.seq < firstSeq);
        this.deliver({ ...snapshot, events: missed }, true);
      }
      this.deliver(pushed, false);
    }
    this.deliver(snapshot, true);
    this.releaseHeld();
    // The answer was older than the gap: ask again, without a tight loop.
    if (this.heldUpdates.length) this.scheduleSnapshot(SNAPSHOT_RETRY_MS);
  }

  /** The view only moves forward. */
  private showView(update: MatchUpdate): void {
    const currentVersion = this.currentUpdate()?.view.version ?? -1;
    if (update.view.version > currentVersion) this.currentUpdate.set(update);
  }

  /** Delivers the held updates that no longer have a gap before them. */
  private releaseHeld(): void {
    while (this.heldUpdates.length && this.heldUpdates[0]!.view.version <= this.coveredVersion + 1) {
      this.deliver(this.heldUpdates.shift()!, false);
    }
  }

  /** Emits the events that were not delivered yet. */
  private deliver(update: MatchUpdate, recovered: boolean): void {
    this.coveredVersion = Math.max(this.coveredVersion, update.view.version);
    const events = update.events
      .filter((event) => event.seq > this.lastSeq)
      .sort((a, b) => a.seq - b.seq);
    if (!events.length) return;
    this.lastSeq = events.at(-1)!.seq;
    this.updateSubject.next({ update: { ...update, events }, recovered });
  }

  private isMatchUpdate(value: unknown): value is MatchUpdate {
    return (
      typeof value === 'object' &&
      value !== null &&
      'type' in value &&
      value.type === 'MATCH_UPDATE' &&
      'view' in value &&
      typeof value.view === 'object' &&
      value.view !== null &&
      'version' in value.view &&
      typeof value.view.version === 'number' &&
      'actions' in value &&
      Array.isArray(value.actions) &&
      'events' in value &&
      Array.isArray(value.events)
    );
  }

  private isRejectedMessage(value: unknown): value is RejectedMessage {
    return (
      typeof value === 'object' &&
      value !== null &&
      'type' in value &&
      value.type === 'REJECTED' &&
      'command' in value &&
      typeof value.command === 'object' &&
      value.command !== null &&
      'type' in value.command &&
      typeof value.command.type === 'string' &&
      'code' in value &&
      typeof value.code === 'string' &&
      REJECTED_CODES.includes(value.code as RejectedCode) &&
      'details' in value
    );
  }

  private setConnectionState(state: RxStompState): void {
    if (this.fatalErrorReported) return;
    switch (state) {
      case RxStompState.CONNECTING:
        this.connection.set('connecting');
        break;
      case RxStompState.OPEN:
        this.connection.set('connected');
        break;
      case RxStompState.CLOSED:
      case RxStompState.CLOSING:
        this.connection.set('disconnected');
        break;
    }
  }

  private stopSnapshotWork(): void {
    this.cancelSnapshotTimer();
    this.followupPending = false;
    this.snapshotRequest?.unsubscribe();
    this.snapshotRequest = null;
  }
}
