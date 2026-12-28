import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const PRIZES = 6;

/** Whose side it is, whose turn it is and how many Prizes that player still needs. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-plate',
  host: { '[class.is-foe]': 'foe()' },
  styles: `
    :host {
      --owner: #1d4a70;
      display: grid;
      gap: var(--space-2);
      width: 250px;
      padding: var(--space-3) var(--space-4);
      background: linear-gradient(100deg, var(--owner), var(--surface) 62%);
      clip-path: var(--clip-cut);
    }
    :host(.is-foe) {
      --owner: #6b2618;
    }
    h2 {
      display: flex;
      align-items: center;
      font-size: 1.25rem;
      text-transform: uppercase;
    }
    h2 small {
      margin-left: auto;
      padding: 0 8px;
      font-size: 0.875rem;
      line-height: 20px;
      letter-spacing: 0.05em;
      color: var(--on-accent);
      background: var(--sun);
      border-radius: 2px;
    }
    .prizes {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    i {
      width: 18px;
      height: 25px;
      border: 1px solid #eef0f4;
      border-radius: 2px;
      background: linear-gradient(135deg, var(--ember) 0 50%, #7a2416 50%);
    }
    i.is-taken {
      background: none;
      border: 1px dashed rgb(233 230 222 / 0.4);
    }
    p {
      margin-left: auto;
      font-size: 0.75rem;
      line-height: 1.25;
      text-align: right;
    }
    b {
      display: block;
      font: 800 0.9375rem var(--font-display);
      font-variant-numeric: tabular-nums;
    }
  `,
  template: `
    <h2>
      {{ foe() ? 'Opponent' : 'You' }}
      @if (turn()) {
        <small>Turn</small>
      }
    </h2>
    @if (prizes() !== null) {
      <div class="prizes">
        @for (left of marks(); track $index) {
          <i [class.is-taken]="!left"></i>
        }
        <p>
          <b>{{ prizes() }} {{ prizes() === 1 ? 'Prize' : 'Prizes' }}</b> left to win
        </p>
      </div>
    }
  `,
})
export class Plate {
  readonly foe = input(false);
  readonly turn = input(false);
  /** Null until the Prizes are set, once both players have placed their opening. */
  readonly prizes = input.required<number | null>();
  protected readonly marks = computed(() =>
    Array.from({ length: PRIZES }, (_, index) => index < (this.prizes() ?? 0)),
  );
}
