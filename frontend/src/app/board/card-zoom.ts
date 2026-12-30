import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { CardImage } from './card-image';

/** One card in large. The dialog gives the focus back when it closes. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardImage],
  selector: 'app-card-zoom',
  styles: `
    dialog {
      width: min(420px, calc(100vw - 32px), calc((100dvh - 112px) * 0.716));
      margin: auto;
      overflow: visible;
      background: none;
      border: 0;
    }
    dialog::backdrop {
      background: rgb(4 5 8 / 0.78);
    }
    dialog[open] {
      animation: zoom-in var(--dur-base) var(--ease-out);
    }
    @keyframes zoom-in {
      from {
        opacity: 0;
        transform: scale(var(--enter-scale));
      }
    }
    form {
      display: grid;
      justify-items: center;
      gap: var(--space-4);
    }
  `,
  template: `
    <dialog #dialog aria-label="Card detail" (close)="closed.emit()">
      <form method="dialog">
        <app-card-image size="large" [cardId]="cardId()" />
        <button class="pd-btn">Close</button>
      </form>
    </dialog>
  `,
})
export class CardZoom {
  readonly cardId = input.required<string>();
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }
}
