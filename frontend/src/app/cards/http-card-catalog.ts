import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, shareReplay, tap, throwError } from 'rxjs';
import { CardCatalog } from './card-catalog';
import { CardData, CardImageSize } from './card.models';

const IDS_PER_REQUEST = 100;

@Injectable()
export class HttpCardCatalog extends CardCatalog {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, CardData>();
  private readonly inFlight = new Map<string, Observable<CardData | null>>();

  override cards(ids: readonly string[]): Observable<ReadonlyMap<string, CardData>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return of(new Map<string, CardData>());
    }

    const missing: string[] = [];
    for (const id of unique) {
      if (!this.cache.has(id) && !this.inFlight.has(id)) {
        missing.push(id);
      }
    }
    this.requestMissing(missing);

    return forkJoin(unique.map((id) => this.lookup(id))).pipe(
      map((results) => {
        const found = new Map<string, CardData>();
        for (const card of results) {
          if (card) {
            found.set(card.id, card);
          }
        }
        return found as ReadonlyMap<string, CardData>;
      }),
    );
  }

  override imageUrl(card: CardData, size: CardImageSize): string {
    return `${card.imageUrl}?size=${size}`;
  }

  private lookup(id: string): Observable<CardData | null> {
    const cached = this.cache.get(id);
    if (cached) {
      return of(cached);
    }
    const pending = this.inFlight.get(id);
    if (pending) {
      return pending;
    }
    this.requestMissing([id]);
    return this.inFlight.get(id) as Observable<CardData | null>;
  }

  private requestMissing(ids: string[]): void {
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
      const chunk = ids.slice(i, i + IDS_PER_REQUEST);
      const request$ = this.http
        .get<readonly CardData[]>(`/api/cards?ids=${chunk.map((id) => encodeURIComponent(id)).join(',')}`)
        .pipe(
          tap((cards) => {
            for (const card of cards) {
              this.cache.set(card.id, card);
            }
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );

      for (const id of chunk) {
        const entry$ = request$.pipe(
          map((cards) => cards.find((card) => card.id === id) ?? null),
          tap({
            finalize: () => {
              if (this.inFlight.get(id) === entry$) {
                this.inFlight.delete(id);
              }
            },
          }),
          catchError((error: unknown) => throwError(() => error)),
        );
        this.inFlight.set(id, entry$);
      }
    }
  }
}
