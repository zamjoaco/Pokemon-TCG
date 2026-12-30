import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
} from '@angular/core';
import { EnergyType } from './card-types';
import { Icon } from './icon';
import { TypeIcon } from './type-icon';

export interface MenuEntry {
  id: string;
  label: string;
  cost: EnergyType[];
  damage: string;
  /** Text under the label. */
  note: string;
  /** Why it can't be used now, or null when it can. */
  blocked: string | null;
  run: () => void;
}

/** The actions of one card. Blocked ones stay in the list and say why. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, TypeIcon],
  selector: 'app-card-menu',
  host: { role: 'group', '[attr.aria-label]': 'title() + ": actions"' },
  styles: `
    :host {
      display: grid;
      gap: 4px;
      width: 252px;
      padding: var(--space-2);
      background: var(--surface-2);
      border: 1px solid var(--line);
      border-top: 3px solid var(--ember);
      box-shadow: var(--shadow-lg);
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    h2 {
      padding: 2px 6px;
      font-size: 1.0625rem;
      text-transform: uppercase;
    }
    .option {
      --type-size: 15px;
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 2px var(--space-2);
      padding: 8px;
      text-align: left;
      background: var(--surface);
      border: 0;
      border-radius: var(--radius-sm);
    }
    .option b {
      font: 800 1rem var(--font-display);
      text-transform: uppercase;
    }
    .option em {
      font: 800 1.25rem var(--font-display);
    }
    .option small {
      grid-column: 1 / -1;
      font-size: 0.75rem;
      color: var(--ink-soft);
    }
    .cost {
      grid-column: 1 / -1;
      display: flex;
      gap: 2px;
    }
    .option:not([aria-disabled]):hover {
      background: var(--ember);
    }
    .option:not([aria-disabled]):hover small {
      color: #fff;
    }
    .option[aria-disabled] {
      background: transparent;
    }
    .option[aria-disabled] :is(b, em) {
      color: var(--ink-soft);
    }
    .option small.reason {
      color: #ff9a85;
    }
  `,
  template: `
    <header>
      <h2>{{ title() }}</h2>
      <button
        type="button"
        class="pd-btn pd-btn--sm pd-btn--icon view"
        [attr.aria-label]="'View ' + title()"
        (click)="view.emit()"
      >
        <app-icon name="eye" />
      </button>
    </header>
    @for (entry of entries(); track entry.id) {
      <button
        type="button"
        class="option"
        [attr.aria-disabled]="entry.blocked ? 'true' : null"
        (click)="entry.blocked || entry.run()"
      >
        <b>{{ entry.label }}</b>
        <em>{{ entry.damage }}</em>
        @if (entry.cost.length) {
          <span class="cost">
            @for (type of entry.cost; track $index) {
              <app-type-icon [type]="type" />
            }
          </span>
        }
        @if (entry.note) {
          <small>{{ entry.note }}</small>
        }
        @if (entry.blocked) {
          <small class="reason">{{ entry.blocked }}</small>
        }
      </button>
    }
  `,
})
export class CardMenu {
  /** The card instance the menu is for. */
  readonly subject = input.required<string>();
  readonly title = input.required<string>();
  readonly entries = input.required<MenuEntry[]>();
  readonly view = output<void>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const injector = inject(Injector);
    // The board keeps the same menu when another card is picked, so focus follows each new card.
    effect(() => {
      this.subject();
      afterNextRender(
        () => {
          const first =
            host.querySelector<HTMLElement>('.option:not([aria-disabled])') ??
            host.querySelector<HTMLElement>('.view');
          first?.focus({ preventScroll: true });
        },
        { injector },
      );
    });
  }
}
