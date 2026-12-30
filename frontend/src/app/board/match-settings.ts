import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from './icon';

/** The gear: stops the moving arena (WCAG 2.2.2) and concedes, after asking. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  selector: 'app-match-settings',
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .menu {
      position: absolute;
      top: 44px;
      left: 0;
      display: grid;
      gap: var(--space-2);
      width: 220px;
      padding: var(--space-3);
      background: var(--surface);
      border-top: 3px solid var(--ember);
      box-shadow: var(--shadow-lg);
    }
    dialog {
      width: min(440px, calc(100vw - 32px));
      margin: auto;
      padding: var(--space-5);
      color: var(--ink);
      background: var(--surface);
      border: 1px solid var(--line);
      border-top: 3px solid var(--ember-hi);
      border-radius: var(--radius-sm);
      box-shadow: var(--shadow-lg);
    }
    dialog::backdrop {
      background: rgb(4 5 8 / 0.78);
    }
    h2 {
      margin-bottom: var(--space-3);
      text-transform: uppercase;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--space-3);
      margin-top: var(--space-5);
    }
  `,
  template: `
    <button
      type="button"
      class="pd-btn pd-btn--sm pd-btn--icon"
      aria-label="Settings"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
    >
      <app-icon name="gear" />
    </button>
    @if (open()) {
      <div class="menu">
        @if (canPause()) {
          <button type="button" class="pd-btn pd-btn--sm" (click)="paused.set(!paused())">
            {{ paused() ? 'Play background' : 'Pause background' }}
          </button>
        }
        <button
          type="button"
          class="pd-btn pd-btn--sm pd-btn--danger"
          aria-haspopup="dialog"
          [disabled]="!canConcede()"
          (click)="dialog.showModal()"
        >
          Concede
        </button>
      </div>
    }
    <dialog #dialog aria-labelledby="concede-title">
      <h2 id="concede-title">Concede the match?</h2>
      <p>Your opponent wins and the match ends.</p>
      <div class="actions">
        <button type="button" class="pd-btn" (click)="dialog.close()">Keep playing</button>
        <button type="button" class="pd-btn pd-btn--danger confirm" (click)="confirm()">
          Concede
        </button>
      </div>
    </dialog>
  `,
})
export class MatchSettings {
  readonly canConcede = input.required<boolean>();
  /** False when the arena is already still. */
  readonly canPause = input.required<boolean>();
  readonly paused = model.required<boolean>();
  readonly open = model(false);
  readonly concede = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // The match can end while the question is open: nothing left to concede.
    effect(() => {
      if (!this.canConcede()) this.dialog().nativeElement.close?.();
    });
  }

  protected confirm(): void {
    this.dialog().nativeElement.close();
    this.open.set(false);
    this.concede.emit();
  }
}
