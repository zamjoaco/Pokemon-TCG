import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, Signal, inject, signal } from '@angular/core';
import { IFrame, IMessage, IPublishParams, RxStomp, RxStompConfig } from '@stomp/rx-stomp';
import { interval, Observable, Subject, Subscription } from 'rxjs';
import { Command, ErrorMessage, MatchSocketMessage, MatchUpdate } from './match.models';
import { MatchSocket } from './match-socket';

export interface StompClient {
  readonly connected$: Observable<unknown>;
  readonly stompErrors$: Observable<IFrame>;
  configure(config: RxStompConfig): void;
  activate(): void;
  deactivate(): Promise<void>;
  watch(destination: string): Observable<IMessage>;
  publish(params: IPublishParams): void | Promise<unknown>;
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

@Injectable()
export class StompMatchSocket extends MatchSocket {
  private readonly http = inject(HttpClient);
  private readonly factory = inject(MatchStompClientFactory);
  private readonly currentUpdate = signal<MatchUpdate | null>(null);
  private readonly messageSubject = new Subject<MatchSocketMessage>();
  private subscriptions = new Subscription();
  private snapshotRetry: Subscription | null = null;
  private snapshotRequest: Subscription | null = null;
  private client: StompClient | null = null;
  private activeMatchId: string | null = null;
  private activeKey: string | null = null;
  private invalidKeyReported = false;

  override readonly update: Signal<MatchUpdate | null> = this.currentUpdate.asReadonly();
  override readonly messages$: Observable<MatchSocketMessage> = this.messageSubject.asObservable();

  override connect(matchId: string, key: string): void {
    this.disconnect();
    this.activeMatchId = matchId;
    this.activeKey = key;
    this.invalidKeyReported = false;
    this.currentUpdate.set(null);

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
    this.subscriptions.add(
      client.connected$.subscribe(() => this.loadSnapshot()),
    );
    this.subscriptions.add(
      client.stompErrors$.subscribe((frame) => this.receiveStompError(frame)),
    );
    client.activate();
  }

  override send(command: Command): void {
    if (!this.client || !this.activeMatchId) return;
    void this.client.publish({
      destination: `/app/matches/${encodeURIComponent(this.activeMatchId)}/commands`,
      body: JSON.stringify(command),
    });
  }

  override disconnect(): void {
    this.stopSnapshotRetries();
    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();
    this.client?.deactivate();
    this.client = null;
    this.activeMatchId = null;
    this.activeKey = null;
  }

  private loadSnapshot(): void {
    this.stopSnapshotRetries();
    this.fetchSnapshot();
  }

  private fetchSnapshot(): void {
    const matchId = this.activeMatchId;
    const key = this.activeKey;
    if (!matchId || !key || this.snapshotRequest) return;
    this.snapshotRequest = this.http
      .get<MatchUpdate>(`/api/matches/${encodeURIComponent(matchId)}`, {
        headers: new HttpHeaders({ 'X-Player-Key': key }),
      })
      .subscribe({
        next: (update) => {
          this.snapshotRequest = null;
          this.acceptUpdate(update);
        },
        error: (error: unknown) => {
          this.snapshotRequest = null;
          const body = this.errorBody(error);
          if (body?.code === 'MATCH_NOT_STARTED') {
            if (!this.currentUpdate() && !this.snapshotRetry) {
              this.snapshotRetry = interval(SNAPSHOT_RETRY_MS).subscribe(() => this.fetchSnapshot());
            }
          } else if (body) {
            this.messageSubject.next(body);
          }
        },
      });
    this.subscriptions.add(this.snapshotRequest);
  }

  private receiveUpdate(frame: IMessage): void {
    try {
      this.acceptUpdate(JSON.parse(frame.body) as MatchUpdate);
    } catch {
      // Ignore malformed frames; only contract messages enter the public streams.
    }
  }

  private receiveMessage(frame: IMessage): void {
    try {
      const message = JSON.parse(frame.body) as MatchSocketMessage;
      if (message.type === 'REJECTED' || message.type === 'ERROR') {
        this.messageSubject.next(message);
      }
    } catch {
      // Ignore malformed frames; only contract messages enter the public streams.
    }
  }

  private receiveStompError(frame: IFrame): void {
    if (frame.headers['message'] !== 'INVALID_KEY' || this.invalidKeyReported) return;
    this.invalidKeyReported = true;
    void this.client?.deactivate();
    this.messageSubject.next({ type: 'ERROR', code: 'INVALID_KEY', details: {} });
  }

  private acceptUpdate(update: MatchUpdate): void {
    const currentVersion = this.currentUpdate()?.view.version ?? -1;
    if (update.type === 'MATCH_UPDATE' && update.view.version > currentVersion) {
      this.currentUpdate.set(update);
      this.stopSnapshotRetries();
    }
  }

  private stopSnapshotRetries(): void {
    this.snapshotRetry?.unsubscribe();
    this.snapshotRetry = null;
    this.snapshotRequest?.unsubscribe();
    this.snapshotRequest = null;
  }

  private errorBody(error: unknown): ErrorMessage | null {
    if (
      typeof error === 'object' &&
      error !== null &&
      'error' in error &&
      typeof error.error === 'object' &&
      error.error !== null &&
      'type' in error.error &&
      error.error.type === 'ERROR'
    ) {
      return error.error as ErrorMessage;
    }
    return null;
  }
}
