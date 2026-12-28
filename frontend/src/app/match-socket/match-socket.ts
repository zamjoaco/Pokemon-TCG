import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { MatchSocketMessage, MatchUpdate, Command } from './match.models';

export type MatchConnectionState = 'connecting' | 'connected' | 'disconnected' | 'invalid key';

/** Real-time match updates and command transport. */
export abstract class MatchSocket {
  /**
   * Source of the view: the newest update by `view.version`, pushed or from a snapshot. It never goes
   * backwards. Its `events` are not a reliable history: read them from `updates$`.
   */
  abstract readonly update: Signal<MatchUpdate | null>;

  /**
   * Source of the events only, once per pushed update. The version may be older than the one in
   * `update()`, so never draw the view from here. Snapshots never emit, and that includes the first
   * view of a player who joins or reloads.
   */
  abstract readonly updates$: Observable<MatchUpdate>;

  abstract readonly connectionState: Signal<MatchConnectionState>;
  abstract readonly messages$: Observable<MatchSocketMessage>;
  abstract connect(matchId: string, key: string): void;
  abstract send(command: Command): boolean;
  abstract disconnect(): void;
}
