import { signal } from '@angular/core';
import { Observable, of, Subject } from 'rxjs';
import { CardCatalog } from '../../cards/card-catalog';
import { CardData, CardImageSize } from '../../cards/card.models';
import { DeliveredUpdate, MatchConnectionState, MatchSocket } from '../../match-socket/match-socket';
import { Command, MatchSocketMessage, MatchUpdate } from '../../match-socket/match.models';
import { CARDS } from './fixtures';

/** A match without a server: the test decides what arrives and reads what was sent. */
export class FakeMatchSocket extends MatchSocket {
  override readonly update = signal<MatchUpdate | null>(null);
  override readonly updates$ = new Subject<DeliveredUpdate>();
  override readonly connectionState = signal<MatchConnectionState>('disconnected');
  override readonly messages$ = new Subject<MatchSocketMessage>();
  override readonly notStarted = signal(false);
  readonly sent = signal<readonly Command[]>([]);
  readonly connections: [matchId: string, key: string][] = [];

  /** An update with its events: live from STOMP, or recovered with the `GET`. */
  push(update: MatchUpdate, recovered = false): void {
    this.update.set(update);
    this.updates$.next({ update, recovered });
  }

  override connect(matchId: string, key: string): void {
    this.connections.push([matchId, key]);
    this.notStarted.set(false);
    this.connectionState.set('connecting');
  }

  override send(command: Command): boolean {
    if (this.connectionState() !== 'connected') return false;
    this.sent.update((sent) => [...sent, command]);
    return true;
  }

  override disconnect(): void {
    this.update.set(null);
    this.connectionState.set('disconnected');
  }
}

/** The fixture cards, with a plain drawing in place of the image. */
export class FakeCardCatalog extends CardCatalog {
  readonly requests: (readonly string[])[] = [];

  override cards(ids: readonly string[]): Observable<ReadonlyMap<string, CardData>> {
    this.requests.push(ids);
    return of(
      new Map(CARDS.filter((card) => ids.includes(card.id)).map((card) => [card.id, card])),
    );
  }

  override imageUrl(card: CardData, size: CardImageSize): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 245 342"><title>${size}</title>
      <rect width="245" height="342" rx="12" fill="#e9e6de"/><rect x="18" y="48" width="209" height="130" fill="#8fa3b0"/>
      <text x="18" y="34" font-family="sans-serif" font-weight="700" font-size="24" fill="#16120f">${card.name}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }
}
