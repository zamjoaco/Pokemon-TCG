import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { MatchSocketMessage, MatchUpdate, Command } from './match.models';

export type MatchConnectionState = 'connecting' | 'connected' | 'disconnected' | 'invalid key';

/** New events of the match, with the view they came with. */
export interface DeliveredUpdate {
  /** Its `events` are only the ones not delivered before, in `seq` order, and never empty. */
  update: MatchUpdate;
  /** True for events that were missed and came from the `GET`: log them, but do not animate them. */
  recovered: boolean;
}

/** Real-time match updates and command transport. */
export abstract class MatchSocket {
  /**
   * Source of the view: the newest update by `view.version`, pushed or from a snapshot. It never goes
   * backwards. Its `events` may be repeated or incomplete: read them from `updates$`.
   */
  abstract readonly update: Signal<MatchUpdate | null>;

  /**
   * Source of the events only: each one exactly once, in `seq` order, live or recovered. After a
   * reload the whole match so far arrives as recovered. The version may be older than the one in
   * `update()`, so never draw the view from here.
   */
  abstract readonly updates$: Observable<DeliveredUpdate>;

  abstract readonly connectionState: Signal<MatchConnectionState>;
  /** The server answered that the second player has not joined yet. False again on each `connect()`. */
  abstract readonly notStarted: Signal<boolean>;
  abstract readonly messages$: Observable<MatchSocketMessage>;
  abstract connect(matchId: string, key: string): void;
  abstract send(command: Command): boolean;
  abstract disconnect(): void;
}
