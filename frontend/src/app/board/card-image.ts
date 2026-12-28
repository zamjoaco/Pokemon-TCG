import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CardImageSize } from '../cards/card.models';
import { BoardCards } from './board-cards';

/** The printed card. A neutral card stands in until its data arrives, and its name if the image fails. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-card-image',
  styles: `
    :host {
      display: block;
      width: 100%;
      aspect-ratio: 245 / 342;
      overflow: hidden;
      border-radius: 4.5% / 3.2%;
      background: #cfccc2;
    }
    img {
      width: 100%;
      height: 100%;
    }
    span {
      display: grid;
      place-items: center;
      height: 100%;
      padding: 4px;
      font: 800 0.875rem/1.1 var(--font-display);
      text-align: center;
      color: var(--on-accent);
    }
  `,
  template: `
    @if (card(); as card) {
      @if (failedUrl() === url()) {
        <span>{{ card.name }}</span>
      } @else {
        <img [src]="url()" [alt]="card.name" draggable="false" (error)="failedUrl.set(url())" />
      }
    } @else {
      <span class="placeholder"><span class="pd-sr-only">Loading card</span></span>
    }
  `,
})
export class CardImage {
  private readonly cards = inject(BoardCards);
  readonly cardId = input.required<string>();
  readonly size = input<CardImageSize>('small');

  protected readonly card = computed(() => this.cards.card(this.cardId()));
  protected readonly url = computed(() => {
    const card = this.card();
    return card ? this.cards.imageUrl(card, this.size()) : '';
  });
  protected readonly failedUrl = signal<string | null>(null);
}
