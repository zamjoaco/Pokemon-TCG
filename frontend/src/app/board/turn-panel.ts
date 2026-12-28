import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { TurnView } from '../match-socket/match.models';
import { Icon } from './icon';
import { LogTurn } from './match-feed';

const PHASES: { id: TurnView['phase']; label: string }[] = [
  { id: 'DRAW', label: 'Draw' },
  { id: 'MAIN', label: 'Main' },
  { id: 'ATTACK', label: 'Attack' },
  { id: 'BETWEEN_TURNS', label: 'Between turns' },
];

/** One button with turn, player and phase. It drops down the phases and the match log. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  selector: 'app-turn-panel',
  styleUrl: './turn-panel.css',
  template: `
    <button
      type="button"
      class="pd-btn pd-btn--sm turn"
      aria-controls="match-log"
      [class.is-foe]="turn() && !mine()"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
    >
      {{ label() }}
    </button>
    @if (open()) {
      <section id="match-log" class="log" aria-label="Match log">
        @if (turn(); as turn) {
          <ol class="phases">
            @for (phase of phases; track phase.id) {
              <li [attr.aria-current]="phase.id === turn.phase ? 'step' : null">
                {{ phase.label }}
              </li>
            }
          </ol>
        }
        <!-- Scrollable, so the keyboard has to reach it. -->
        <div class="turns" tabindex="0" role="group" aria-label="Events by turn, newest first">
          @for (group of log(); track group.turn) {
            <h3>{{ group.turn ? 'Turn ' + group.turn : 'Setup' }}</h3>
            <ul class="lines">
              @for (line of group.lines; track line.seq) {
                <li>
                  <app-icon [name]="line.icon" />
                  <span>{{ line.text }}</span>
                  @if (line.amount !== null) {
                    <em>{{ line.amount }}</em>
                  }
                </li>
              }
            </ul>
          } @empty {
            <p>What happens from now on shows up here.</p>
          }
        </div>
      </section>
    }
  `,
})
export class TurnPanel {
  readonly turn = input.required<TurnView | null>();
  readonly me = input.required<string>();
  readonly log = input.required<LogTurn[]>();
  readonly open = model(false);

  protected readonly phases = PHASES;
  protected readonly mine = computed(() => this.turn()?.current === this.me());
  protected readonly label = computed(() => {
    const turn = this.turn();
    if (!turn) return 'Setup';
    const phase = PHASES.find(({ id }) => id === turn.phase)?.label;
    return `Turn ${turn.number} · ${this.mine() ? 'You' : 'Opponent'} · ${phase}`;
  });
}
