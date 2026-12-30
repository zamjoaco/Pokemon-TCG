import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatchResult } from '../match-socket/match.models';

/** How the match ended, over the board. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-result',
  host: { role: 'region', 'aria-labelledby': 'result-title' },
  styles: `
    :host {
      position: absolute;
      inset: 0;
      z-index: 30;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: var(--space-4);
      padding: var(--space-5);
      text-align: center;
      background: rgb(4 5 8 / 0.82);
      animation: result-in var(--dur-pop) var(--ease-out);
    }
    @keyframes result-in {
      from {
        opacity: 0;
      }
    }
    h2 {
      font-size: clamp(2.75rem, 7vw, 5rem);
      line-height: 0.92;
      text-transform: uppercase;
      outline: none;
    }
    p {
      margin-bottom: var(--space-3);
      font-size: var(--text-lg);
    }
  `,
  template: `
    <h2 #heading id="result-title" tabindex="-1">{{ title() }}</h2>
    <p>{{ reason() }}</p>
    <a class="pd-btn pd-btn--primary pd-btn--lg" routerLink="/">Back to the lobby</a>
  `,
})
export class Result {
  readonly result = input.required<MatchResult>();
  readonly me = input.required<string>();
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly title = computed(() => {
    const { winner } = this.result();
    if (winner === null) return "It's a draw";
    return winner === this.me() ? 'You win' : 'Your opponent wins';
  });

  protected readonly reason = computed(() => {
    const { winner, reason } = this.result();
    if (winner === null) return 'Both players met a winning condition at the same time.';
    const won = winner === this.me();
    switch (reason) {
      case 'PRIZES':
        return won ? 'You took your last Prize card.' : 'Your opponent took their last Prize card.';
      case 'NO_POKEMON':
        return won
          ? 'Your opponent has no Pokémon left in play.'
          : 'You have no Pokémon left in play.';
      case 'DECK_OUT':
        return won ? 'Your opponent had no cards left to draw.' : 'You had no cards left to draw.';
      case 'CONCEDE':
        return won ? 'Your opponent conceded.' : 'You conceded.';
    }
  });

  constructor() {
    // Moving the focus here is what announces the end of the match.
    afterNextRender(() => this.heading().nativeElement.focus());
  }
}
