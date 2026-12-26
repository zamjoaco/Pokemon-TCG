import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { MatchSocketMessage, MatchUpdate, Command } from './match.models';

/** Real-time match updates and command transport. */
export abstract class MatchSocket {
  abstract readonly update: Signal<MatchUpdate | null>;
  abstract readonly messages$: Observable<MatchSocketMessage>;
  abstract connect(matchId: string, key: string): void;
  abstract send(command: Command): void;
  abstract disconnect(): void;
}
