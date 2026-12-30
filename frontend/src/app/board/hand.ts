import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CardRef } from '../match-socket/match.models';
import { CardImage } from './card-image';

const CARD_WIDTH = 128;
/** Room between the plate and the End turn button. */
const SPREAD = 810 - CARD_WIDTH;

export interface HandPick {
  card: CardRef;
  element: HTMLElement;
}

/** Your hand, tucked under the window edge. Pointing at it, focusing it or tapping it unfolds every card. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardImage],
  selector: 'app-hand',
  host: {
    role: 'group',
    '[attr.aria-label]':
      '"Your hand, " + cards().length + (cards().length === 1 ? " card" : " cards")',
    '[class.is-open]': 'open()',
    '[class.is-picking]': 'picks() !== null',
    '[style.--step-open.px]': 'openStep()',
    '[style.--step-closed.px]': 'closedStep()',
    '(pointerenter)': 'hover($event, true)',
    '(pointerleave)': 'hover($event, false)',
    '(focusin)': 'reached.set(true)',
    '(focusout)': 'leave($event)',
    '(pointerdown)': 'tapOnFolded = !open() && !folded()',
    '(document:pointerdown)': 'pressAnywhere($event)',
  },
  styleUrl: './hand.css',
  template: `
    @for (card of cards(); track card.instanceId; let index = $index) {
      <button
        #button
        type="button"
        class="card"
        [class.is-target]="picks()?.has(card.instanceId)"
        [style.--k]="index - (cards().length - 1) / 2"
        [style.--i]="index"
        (click)="press(card, button)"
      >
        <app-card-image [cardId]="card.cardId" />
      </button>
    }
  `,
})
export class Hand {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly cards = input.required<CardRef[]>();
  /** Cards to choose from, or null when nothing is being picked. */
  readonly picks = input<Pick<ReadonlySet<string>, 'has'> | null>(null);
  /** A card of the hand has its menu open. */
  readonly held = input(false);
  /** A target on the board is being chosen: the hand must not cover it. */
  readonly folded = input(false);
  readonly pick = output<HandPick>();

  protected readonly reached = signal(false);
  protected readonly open = computed(
    () => this.picks() !== null || this.held() || (this.reached() && !this.folded()),
  );
  /** Touch has no hover: the first tap only unfolds the hand, when it can unfold. */
  protected tapOnFolded = false;

  protected readonly openStep = computed(() =>
    Math.min(116, SPREAD / Math.max(1, this.cards().length - 1)),
  );
  protected readonly closedStep = computed(() => Math.min(88, this.openStep()));

  /** For the keyboard, once picking starts. */
  focusFirstPick(): void {
    this.host.querySelector<HTMLElement>('.card.is-target')?.focus({ preventScroll: true });
  }

  protected press(card: CardRef, element: HTMLElement): void {
    if (this.tapOnFolded) {
      this.tapOnFolded = false;
      this.reached.set(true);
      return;
    }
    this.pick.emit({ card, element });
  }

  protected hover(event: PointerEvent, over: boolean): void {
    if (event.pointerType === 'mouse') this.reached.set(over);
  }

  protected leave(event: FocusEvent): void {
    if (!this.host.contains(event.relatedTarget as Node | null)) this.reached.set(false);
  }

  protected pressAnywhere(event: Event): void {
    if (!this.host.contains(event.target as Node)) this.reached.set(false);
  }
}
