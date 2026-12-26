import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { MatchSocketMessage, MatchUpdate, Command } from './match.models';

export type MatchConnectionState = 'connecting' | 'connected' | 'disconnected' | 'invalid key';

/** Real-time match updates and command transport. */
export abstract class MatchSocket {
  abstract readonly update: Signal<MatchUpdate | null>;
  abstract readonly updates$: Observable<MatchUpdate>;
  abstract readonly connectionState: Signal<MatchConnectionState>;
  abstract readonly messages$: Observable<MatchSocketMessage>;
  abstract connect(matchId: string, key: string): void;
  abstract send(command: Command): boolean;
  abstract disconnect(): void;
}
