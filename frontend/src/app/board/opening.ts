import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CardRef, Command } from '../match-socket/match.models';
import { BoardCards } from './board-cards';
import { CardImage } from './card-image';
import { isBasicPokemon } from './card-types';

const MAX_BENCH = 5;

/** The opening of SETUP: one Active and up to five Benched Basic Pokémon from the hand. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardImage],
  selector: 'app-opening',
  host: { role: 'group', 'aria-labelledby': 'opening-title' },
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--space-3);
      padding: var(--space-4) var(--space-5);
      background: rgb(21 23 25 / 0.95);
      border-top: 3px solid var(--ember);
      box-shadow: var(--shadow-lg);
    }
    h2 {
      text-transform: uppercase;
    }
    .cards {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--space-4);
    }
    li {
      display: grid;
      gap: var(--space-1);
      width: 104px;
    }
    .zoom {
      padding: 0;
      background: none;
      border: 0;
      border-radius: 5px;
    }
    li.is-active .zoom {
      outline: 3px solid var(--ember-hi);
      outline-offset: 2px;
    }
    li.is-bench .zoom {
      outline: 3px solid var(--sun);
      outline-offset: 2px;
    }
    li .pd-btn {
      min-height: 30px;
      padding: 0 var(--space-2);
      font-size: 0.875rem;
    }
    li .pd-btn[aria-pressed='true'] {
      --btn-bg: var(--ink);
      --btn-fg: var(--on-accent);
    }
    .hint {
      font-size: var(--text-sm);
    }
  `,
  template: `
    <h2 id="opening-title">Choose your opening Pokémon</h2>
    <p class="hint" role="status">{{ hint() }}</p>
    <ul class="cards">
      @for (card of basics(); track card.instanceId) {
        <li
          [class.is-active]="card.instanceId === active()"
          [class.is-bench]="bench().includes(card.instanceId)"
        >
          <button
            type="button"
            class="zoom"
            [attr.aria-label]="'View ' + cards.name(card.instanceId)"
            (click)="view.emit(card.cardId)"
          >
            <app-card-image [cardId]="card.cardId" />
          </button>
          <button
            type="button"
            class="pd-btn pd-btn--sm to-active"
            [attr.aria-label]="cards.name(card.instanceId) + ': Active'"
            [attr.aria-pressed]="card.instanceId === active()"
            (click)="toggleActive(card.instanceId)"
          >
            Active
          </button>
          <button
            type="button"
            class="pd-btn pd-btn--sm to-bench"
            [attr.aria-label]="cards.name(card.instanceId) + ': Bench'"
            [attr.aria-pressed]="bench().includes(card.instanceId)"
            [disabled]="benchFull() && !bench().includes(card.instanceId)"
            (click)="toggleBench(card.instanceId)"
          >
            Bench
          </button>
        </li>
      }
    </ul>
    <button
      type="button"
      class="pd-btn pd-btn--primary confirm"
      [disabled]="!active() || busy()"
      (click)="submit()"
    >
      Place Pokémon
    </button>
  `,
})
export class Opening {
  protected readonly cards = inject(BoardCards);
  readonly hand = input.required<CardRef[]>();
  readonly busy = input(false);
  readonly confirm = output<Command>();
  readonly view = output<string>();

  protected readonly active = signal<string | null>(null);
  protected readonly bench = signal<string[]>([]);
  protected readonly benchFull = computed(() => this.bench().length >= MAX_BENCH);
  protected readonly basics = computed(() =>
    this.hand().filter(({ cardId }) => isBasicPokemon(this.cards.card(cardId))),
  );

  protected readonly hint = computed(() => {
    if (!this.basics().length) return 'Loading your cards…';
    if (!this.active()) return 'Pick one Active Pokémon. The Bench is optional.';
    if (this.benchFull()) return 'Your Bench is full.';
    return 'Add up to five to your Bench, or place them now.';
  });

  protected toggleActive(id: string): void {
    this.bench.update((bench) => bench.filter((other) => other !== id));
    this.active.update((active) => (active === id ? null : id));
  }

  protected toggleBench(id: string): void {
    this.active.update((active) => (active === id ? null : active));
    this.bench.update((bench) =>
      bench.includes(id) ? bench.filter((other) => other !== id) : [...bench, id],
    );
  }

  protected submit(): void {
    const active = this.active();
    if (active) this.confirm.emit({ type: 'ChooseOpening', active, bench: this.bench() });
  }
}
