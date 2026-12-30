import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatchFeed } from './match-feed';

/** Over the scene and never in the way of the pointer: notices, problems and damage. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-notices',
  styleUrl: './notices.css',
  template: `
    <div class="notices">
      <!-- The live regions stay in the page so that screen readers announce their text. -->
      <div class="group" role="alert">
        @if (feed.problem(); as problem) {
          <p class="notice notice--problem">{{ problem }}</p>
        }
      </div>
      <div class="group" role="status">
        @if (reconnecting()) {
          <p class="notice notice--problem">Reconnecting…</p>
        }
      </div>
      <div class="group events" aria-live="polite">
        @if (feed.recovered(); as recovered) {
          <p class="notice">{{ recovered }}</p>
        }
        @for (notice of feed.notices(); track notice.seq) {
          <p class="notice">{{ notice.text }}</p>
        }
      </div>
    </div>
    @for (hit of hits(); track hit.seq) {
      <strong class="hit" aria-hidden="true" [class.hit--foe]="hit.foe">-{{ hit.amount }}</strong>
    }
  `,
})
export class Notices {
  protected readonly feed = inject(MatchFeed);
  readonly me = input.required<string>();
  readonly reconnecting = input(false);

  /** In the MVP only the Active takes damage, so each side has one place for it. */
  protected readonly hits = computed(() =>
    this.feed.hits().map((hit) => ({ ...hit, foe: !hit.target.startsWith(`${this.me()}-`) })),
  );
}
