import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { retry } from 'rxjs';
import { CardCatalog } from '../cards/card-catalog';
import { CardData, CardImageSize } from '../cards/card.models';
import { MatchSocket } from '../match-socket/match-socket';
import { CardRef } from '../match-socket/match.models';

const RETRY_MS = 3000;

/** Card data of one match: remembers which card each instance is and asks the catalog for the missing ones. */
@Injectable()
export class BoardCards {
  private readonly catalog = inject(CardCatalog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly data = signal<ReadonlyMap<string, CardData>>(new Map());
  /** Kept after a card leaves the view, so the log can still name a Pokémon that was Knocked Out. */
  private readonly instances = signal<ReadonlyMap<string, string>>(new Map());
  private readonly requested = new Set<string>();

  constructor() {
    const socket = inject(MatchSocket);
    effect(() => {
      const view = socket.update()?.view;
      if (view) untracked(() => this.learn(view));
    });
  }

  /** Undefined until its data arrives. */
  card(cardId: string): CardData | undefined {
    return this.data().get(cardId);
  }

  name(instanceId: string): string {
    const cardId = this.instances().get(instanceId);
    return (cardId && this.card(cardId)?.name) || 'a card';
  }

  imageUrl(card: CardData, size: CardImageSize): string {
    return this.catalog.imageUrl(card, size);
  }

  /** Finds every `CardRef` inside a message and loads the cards that are new. */
  learn(message: unknown): void {
    const refs = findRefs(message);
    if (!refs.length) return;
    this.instances.update(
      (known) => new Map([...known, ...refs.map((ref) => [ref.instanceId, ref.cardId] as const)]),
    );
    const missing = [...new Set(refs.map((ref) => ref.cardId))].filter(
      (id) => !this.requested.has(id),
    );
    if (!missing.length) return;
    missing.forEach((id) => this.requested.add(id));
    this.catalog
      .cards(missing)
      .pipe(retry({ delay: RETRY_MS }), takeUntilDestroyed(this.destroyRef))
      .subscribe((cards) => this.data.update((known) => new Map([...known, ...cards])));
  }
}

function findRefs(value: unknown): CardRef[] {
  if (typeof value !== 'object' || value === null) return [];
  if ('instanceId' in value && 'cardId' in value) return [value as CardRef];
  return Object.values(value).flatMap(findRefs);
}
