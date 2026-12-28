import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const MAX_LAYERS = 5;
const CARDS_PER_LAYER = 9;

/** Deck and discard pile of one player. A pile gets thinner as it runs out. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-piles',
  host: { '[class.is-foe]': 'foe()' },
  styles: `
    :host {
      --owner: #1d4a70;
      display: block;
      filter: drop-shadow(0 6px 5px rgb(0 0 0 / 0.45));
    }
    :host(.is-foe) {
      --owner: #6b2618;
    }
    h2 {
      position: absolute;
      top: -29px;
      padding: 0 8px;
      font-size: 0.8125rem;
      line-height: 20px;
      text-transform: uppercase;
      white-space: nowrap;
      background: var(--owner);
      border-radius: 2px;
    }
    dl {
      display: flex;
      gap: var(--space-4);
    }
    .pile {
      position: relative;
      width: 50px;
      height: 70px;
    }
    .pile.is-empty {
      background: rgb(11 13 17 / 0.4);
      border: 1px dashed var(--ink-soft);
      border-radius: 4px;
    }
    i {
      position: absolute;
      inset: 0;
      border: 2px solid #16141a;
      border-radius: 4px;
      background: #cfccc2;
      box-shadow: -1px 1px 2px rgb(0 0 0 / 0.6);
      transform: translate(calc(var(--n) * 2px), calc(var(--n) * -2px));
    }
    .is-deck i {
      border-color: #eef0f4;
      background: linear-gradient(135deg, var(--ember) 0 50%, #7a2416 50%);
    }
    dt,
    b {
      position: absolute;
      z-index: 1;
      left: 3px;
      right: 3px;
      text-align: center;
      background: var(--surface);
      transform: translate(calc(var(--top) * 2px), calc(var(--top) * -2px));
    }
    b {
      top: 14px;
      font: 800 1.375rem/26px var(--font-display);
      font-variant-numeric: tabular-nums;
    }
    dt {
      top: 40px;
      font: 600 0.75rem/16px var(--font-display);
    }
  `,
  template: `
    <h2>{{ foe() ? "Opponent's cards" : 'Your cards' }}</h2>
    <dl>
      @for (pile of piles(); track pile.label) {
        <div
          class="pile"
          [class.is-deck]="pile.label === 'Deck'"
          [class.is-empty]="!pile.count"
          [style.--top]="pile.top"
        >
          <dt>{{ pile.label }}</dt>
          <dd>
            @for (layer of pile.layers; track layer) {
              <i [style.--n]="layer"></i>
            }
            <b>{{ pile.count }}</b>
          </dd>
        </div>
      }
    </dl>
  `,
})
export class Piles {
  readonly foe = input(false);
  readonly deck = input.required<number>();
  readonly discard = input.required<number>();

  protected readonly piles = computed(() =>
    [
      { label: 'Deck', count: this.deck() },
      { label: 'Discard', count: this.discard() },
    ].map((pile) => {
      const layers = Math.min(MAX_LAYERS, Math.ceil(pile.count / CARDS_PER_LAYER));
      return {
        ...pile,
        layers: Array.from({ length: layers }, (_, index) => index),
        top: Math.max(0, layers - 1),
      };
    }),
  );
}
