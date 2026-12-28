import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { PokemonInPlay } from '../match-socket/match.models';
import { BoardCards } from './board-cards';
import { CardImage } from './card-image';
import { energyCardType, EnergyType } from './card-types';
import { COUNTER } from './event-text';
import { Icon, IconName } from './icon';
import { TypeIcon } from './type-icon';

interface ConditionTag {
  label: string;
  icon: IconName;
  /** Only the color of the tag; the word and the icon say the same. */
  type: EnergyType;
}

const ROTATIONS: Record<'ASLEEP' | 'CONFUSED' | 'PARALYZED', ConditionTag> = {
  ASLEEP: { label: 'Asleep', icon: 'moon', type: 'metal' },
  CONFUSED: { label: 'Confused', icon: 'help', type: 'fairy' },
  PARALYZED: { label: 'Paralyzed', icon: 'energy', type: 'lightning' },
};
const BURNED: ConditionTag = { label: 'Burned', icon: 'flame', type: 'fire' };
const POISONED: ConditionTag = { label: 'Poisoned', icon: 'droplet', type: 'psychic' };

/** A Pokémon in play: its card, Energy, HP and special conditions (ADR-022). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardImage, Icon, TypeIcon],
  selector: 'app-pokemon',
  host: {
    '[class.is-active]': 'active()',
    '[class.is-foe]': 'foe()',
    '[class.is-target]': 'target()',
    '[class.is-ready]': 'ready()',
  },
  styleUrl: './pokemon.css',
  template: `
    <button #button type="button" class="card" [attr.aria-label]="label()" (click)="pick.emit()">
      <app-card-image [cardId]="top().cardId" />
      <span class="energy">
        @for (energy of energies(); track $index) {
          <app-type-icon [type]="energy" />
        }
      </span>
    </button>
    <div class="info">
      <p class="hp" aria-hidden="true">
        <span>HP</span>
        <span>{{ remaining() ?? '…' }}</span>
      </p>
      <div class="bar" [class.is-low]="percent() <= 25">
        <i [style.width.%]="percent()"></i>
      </div>
      @if (tags().length || pokemon().tool) {
        <div class="tags">
          @if (pokemon().tool; as tool) {
            <span class="tag">{{ cards.name(tool.instanceId) }}</span>
          }
          @for (tag of tags(); track tag.label) {
            <span class="tag tag--condition" [attr.data-type]="tag.type">
              <app-icon [name]="tag.icon" />{{ tag.label }}
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class Pokemon {
  protected readonly cards = inject(BoardCards);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

  readonly pokemon = input.required<PokemonInPlay>();
  readonly foe = input(false);
  readonly active = input(false);
  /** Can be chosen right now. */
  readonly target = input(false);
  /** Has an attack that can be used. */
  readonly ready = input(false);
  readonly pick = output<void>();

  /** The current evolution is on top of the stack, and that is the last card. */
  protected readonly top = computed(() => this.pokemon().stack.at(-1)!);
  protected readonly energies = computed(() =>
    this.pokemon().energy.map(({ cardId }) => energyCardType(this.cards.card(cardId))),
  );

  private readonly hp = computed(() => this.cards.card(this.top().cardId)?.hp ?? null);
  protected readonly remaining = computed(() => {
    const hp = this.hp();
    return hp === null ? null : Math.max(0, hp - this.pokemon().damageCounters * COUNTER);
  });
  protected readonly percent = computed(() => {
    const hp = this.hp();
    return hp ? (100 * this.remaining()!) / hp : 100;
  });

  protected readonly tags = computed(() => {
    const { rotation, burned, poisoned } = this.pokemon().conditions;
    return [
      ...(rotation === 'NONE' ? [] : [ROTATIONS[rotation]]),
      ...(burned ? [BURNED] : []),
      ...(poisoned ? [POISONED] : []),
    ];
  });

  protected readonly label = computed(() => {
    const owner = this.foe() ? "Opponent's" : 'Your';
    const energies = this.energies();
    return [
      `${owner} ${this.active() ? 'Active' : 'Benched'} ${this.cards.name(this.top().instanceId)}`,
      this.remaining() === null ? '' : `${this.remaining()} of ${this.hp()} HP`,
      energies.length ? `Energy: ${energies.join(', ')}` : 'no Energy',
      ...this.tags().map((tag) => tag.label),
    ]
      .filter(Boolean)
      .join(', ');
  });

  focus(): void {
    this.button().nativeElement.focus({ preventScroll: true });
  }
}
