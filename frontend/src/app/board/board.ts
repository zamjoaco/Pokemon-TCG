import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatchSocket } from '../match-socket/match-socket';
import { ActionOption, Command, MatchUpdate, PokemonInPlay } from '../match-socket/match.models';
import { Arena } from './arena';
import { BoardCards } from './board-cards';
import { boardLayout, SCENE } from './board-layout';
import { CardImage } from './card-image';
import { CardMenu, MenuEntry } from './card-menu';
import { CardZoom } from './card-zoom';
import { energyType } from './card-types';
import { Hand, HandPick } from './hand';
import { Icon } from './icon';
import { MatchFeed } from './match-feed';
import { MatchSettings } from './match-settings';
import { Notices } from './notices';
import { Opening } from './opening';
import { Piles } from './piles';
import { Plate } from './plate';
import { Pokemon } from './pokemon';
import { reasonText } from './rejection-text';
import { Result } from './result';
import { TurnPanel } from './turn-panel';

const BENCH_SPOTS = [0, 1, 2, 3, 4];
const MENU_WIDTH = 252;
/** With no answer in this time the command counts as lost, so the board does not stay locked. */
const ANSWER_MS = 5000;

type CommandOf<T extends Command['type']> = Extract<Command, { type: T }>;
type Option<T extends Command['type']> = ActionOption & { command: CommandOf<T> };

/** What the player is in the middle of. Everything it offers is read again from the current actions. */
type Step =
  | { kind: 'hand-menu'; card: string; x: number; opener: HTMLElement }
  | { kind: 'active-menu'; opener: HTMLElement }
  | { kind: 'attach'; card: string }
  | { kind: 'bench' };

/**
 * The match board. It draws `update` and sends back the commands the server offers in `actions`; it
 * knows no rules. Clicks only: drag and drop comes later.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Arena,
    CardImage,
    CardMenu,
    CardZoom,
    Hand,
    Icon,
    MatchSettings,
    Notices,
    Opening,
    Piles,
    Plate,
    Pokemon,
    Result,
    TurnPanel,
  ],
  selector: 'app-board',
  host: {
    '[style]': 'layout().vars',
    '(window:resize)': 'layout.set(measure())',
    '(document:keydown.escape)': 'cancel()',
    '(document:pointerdown)': 'pressOutside($event)',
  },
  styleUrl: './board.css',
  templateUrl: './board.html',
})
export class Board {
  private readonly socket = inject(MatchSocket);
  private readonly injector = inject(Injector);
  protected readonly cards = inject(BoardCards);
  protected readonly feed = inject(MatchFeed);

  private readonly hand = viewChild(Hand);
  private readonly endButton = viewChild<ElementRef<HTMLButtonElement>>('endButton');
  private readonly ownBench = viewChild<ElementRef<HTMLElement>>('ownBench');

  readonly update = input.required<MatchUpdate>();
  readonly reconnecting = input(false);

  protected readonly spots = BENCH_SPOTS;
  protected readonly layout = signal(measure());
  protected readonly measure = measure;
  protected readonly reducedMotion = signal(prefersReducedMotion());
  protected readonly backdropPaused = signal(readBackdropPaused());

  protected readonly view = computed(() => this.update().view);
  protected readonly me = computed(() => this.view().own.id);
  protected readonly myTurn = computed(() => this.view().turn?.current === this.me());

  /** One offset from the center per card back. */
  protected readonly foeHand = computed(() => {
    const { handCount } = this.view().opponent;
    return Array.from({ length: handCount }, (_, index) => index - (handCount - 1) / 2);
  });

  protected readonly zoomed = signal<string | null>(null);
  protected readonly logOpen = signal(false);
  protected readonly settingsOpen = signal(false);
  protected readonly step = signal<Step | null>(null);

  /** `view.version` when the last command was sent, until the server answers it. */
  private readonly sentAt = signal<number | null>(null);
  protected readonly busy = computed(() => this.sentAt() === this.view().version);
  private answerTimer?: ReturnType<typeof setTimeout>;
  private returnFocus = false;

  protected readonly endTurn = computed(() => this.options('EndTurn')[0]);
  protected readonly endReason = computed(() => blockedText(this.endTurn()));
  protected readonly concede = computed(() => this.options('Concede')[0]);

  /**
   * Not held back by an answer still on its way: `Concede` has no `expectedVersion` to go stale.
   * There is no option when the match ended while the dialog was open.
   */
  protected concedeMatch(): void {
    const option = this.concede();
    if (!option) return;
    if (!this.socket.send(option.command)) {
      this.feed.report('You are offline. Try again once you are connected.');
      this.focusStableControl();
    }
  }

  /** Only the player's own Pause or Play is remembered; an autoplay the browser refused is not. */
  protected pauseBackdrop(paused: boolean): void {
    this.backdropPaused.set(paused);
    saveBackdropPaused(paused);
  }
  protected readonly canAttack = computed(() =>
    this.options('Attack').some(({ blockedBy }) => !blockedBy),
  );

  /** Hand cards that can go to the Bench now, while the player is choosing one. */
  protected readonly benchPicks = computed(() => {
    if (this.step()?.kind !== 'bench') return null;
    const picks = enabledBy(this.options('PlaceBasic'), ({ card }) => card);
    return picks.size ? picks : null;
  });
  protected readonly canPlace = computed(() => this.options('PlaceBasic').length > 0);

  /** The open choice, when it is mine to make. */
  protected readonly choice = computed(() => this.view().choice?.details ?? null);

  /** Pokémon that can be chosen now, with the command each one sends. */
  protected readonly targets = computed<ReadonlyMap<string, Command>>(() => {
    const choice = this.choice();
    if (choice?.kind === 'PROMOTE_ACTIVE') {
      return new Map(choice.options.map((option) => [option, this.resolve(option)]));
    }
    const step = this.step();
    if (step?.kind !== 'attach') return new Map();
    const options = this.options('AttachEnergy').filter(
      ({ command }) => command.card === step.card,
    );
    return enabledBy(options, ({ target }) => target);
  });

  protected readonly extraDraws = computed(() => {
    const choice = this.choice();
    return choice?.kind === 'EXTRA_DRAWS' ? choice.options : null;
  });

  protected readonly choosingOpening = computed(() => {
    const { status, own, choice } = this.view();
    return status === 'SETUP' && !own.active && !choice;
  });

  /** What the player is expected to do, or who the match is waiting for. */
  protected readonly prompt = computed(() => {
    const { choice, status, own } = this.view();
    if (status === 'FINISHED') return '';
    if (choice) {
      if (choice.details) {
        return choice.kind === 'PROMOTE_ACTIVE' ? 'Choose your new Active Pokémon' : '';
      }
      return choice.kind === 'PROMOTE_ACTIVE'
        ? 'Your opponent is choosing a new Active Pokémon'
        : 'Your opponent is choosing how many extra cards to draw';
    }
    if (status === 'SETUP') {
      return own.active ? 'Waiting for your opponent to place their Pokémon' : '';
    }
    const step = this.step();
    if (step?.kind === 'attach' && this.targets().size) {
      return `Attach ${this.cards.name(step.card)}: choose a Pokémon`;
    }
    return this.benchPicks() ? 'Choose a Basic Pokémon for your Bench' : '';
  });
  protected readonly cancellable = computed(
    () => !this.choice() && (this.targets().size > 0 || this.benchPicks() !== null),
  );

  protected readonly menu = computed(() => {
    const step = this.step();
    const active = this.view().own.active;
    if (step?.kind === 'hand-menu') {
      const entries = this.handEntries(step.card);
      const cardId = this.view().own.hand.find((card) => card.instanceId === step.card)?.cardId;
      return cardId && entries.length
        ? { step, subject: step.card, title: this.cards.name(step.card), cardId, entries }
        : null;
    }
    if (step?.kind === 'active-menu' && active) {
      const top = active.stack.at(-1)!;
      const entries = this.attackEntries(top.cardId);
      return entries.length
        ? {
            step,
            subject: top.instanceId,
            title: this.cards.name(top.instanceId),
            cardId: top.cardId,
            entries,
          }
        : null;
    }
    return null;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => clearTimeout(this.answerTimer));

    // Any answer unlocks the board: a newer view does it through `busy`, a rejection does it here.
    this.socket.messages$.pipe(takeUntilDestroyed()).subscribe(() => this.sentAt.set(null));
    effect(() => {
      if (this.socket.connectionState() !== 'connected') untracked(() => this.sentAt.set(null));
    });
    effect(() => {
      if (!this.busy() && this.returnFocus) this.focusStableControl();
    });

    // The result has to be the first thing seen and announced, not a card still open in large view.
    effect(() => {
      if (this.view().result) untracked(() => this.zoomed.set(null));
    });

    // Focus the first target when a choice starts, so the keyboard does not have to look for it.
    effect(() => {
      if (this.targets().size) this.afterRender(() => this.focusFirstTarget());
    });

    const motion = motionQuery();
    const follow = () => this.reducedMotion.set(prefersReducedMotion());
    motion?.addEventListener?.('change', follow);
    destroyRef.onDestroy(() => motion?.removeEventListener?.('change', follow));
  }

  protected send(command: Command): void {
    if (this.busy()) return;
    this.step.set(null);
    this.returnFocus = true;
    if (!this.socket.send(command)) {
      this.feed.report('You are offline. Try again once you are connected.');
      this.focusStableControl();
      return;
    }
    this.sentAt.set(this.view().version);
    clearTimeout(this.answerTimer);
    this.answerTimer = setTimeout(() => this.sentAt.set(null), ANSWER_MS);
  }

  protected pressHandCard({ card, element }: HandPick): void {
    const place = this.benchPicks();
    if (place) {
      const command = place.get(card.instanceId);
      if (command) this.send(command);
      return;
    }
    if (!this.handEntries(card.instanceId).length) {
      this.zoomed.set(card.cardId);
      return;
    }
    this.step.set({
      kind: 'hand-menu',
      card: card.instanceId,
      x: this.menuLeft(element),
      opener: element,
    });
  }

  protected pressPokemon(pokemon: PokemonInPlay): void {
    const command = this.targets().get(pokemon.stack[0]!.instanceId);
    if (command) {
      this.send(command);
      return;
    }
    if (pokemon === this.view().own.active && this.options('Attack').length) {
      this.step.set({ kind: 'active-menu', opener: document.activeElement as HTMLElement });
      return;
    }
    this.zoomed.set(pokemon.stack.at(-1)!.cardId);
  }

  protected pressFreeSpot(): void {
    if (this.benchPicks()) {
      this.cancel();
      return;
    }
    const options = this.options('PlaceBasic');
    if (options.every(({ blockedBy }) => blockedBy)) {
      this.feed.report(blockedText(options[0]) ?? '');
      return;
    }
    this.step.set({ kind: 'bench' });
    this.afterRender(() => this.hand()?.focusFirstPick());
  }

  protected pressEndTurn(): void {
    const option = this.endTurn();
    if (option && !option.blockedBy) this.send(option.command);
  }

  protected draw(option: string): void {
    this.send(this.resolve(option));
  }

  protected viewCard(cardId: string): void {
    this.cancel();
    this.zoomed.set(cardId);
  }

  /** Escape, Cancel, or a press outside of what is open. */
  protected cancel(): void {
    const step = this.step();
    this.step.set(null);
    this.logOpen.set(false);
    this.settingsOpen.set(false);
    if (step && 'opener' in step) step.opener.focus({ preventScroll: true });
  }

  protected pressOutside(event: Event): void {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    if (this.menu() && !target.closest('app-card-menu')) this.step.set(null);
    if (!target.closest('app-turn-panel')) this.logOpen.set(false);
    if (!target.closest('app-match-settings')) this.settingsOpen.set(false);
  }

  protected isTarget(pokemon: PokemonInPlay): boolean {
    return this.targets().has(pokemon.stack[0]!.instanceId);
  }

  private options<T extends Command['type']>(type: T): Option<T>[] {
    return this.update().actions.filter(
      (option): option is Option<T> => option.command.type === type,
    );
  }

  /** Every choice of the MVP takes exactly one option (`min` and `max` are 1). */
  private resolve(option: string): Command {
    return {
      type: 'ResolveChoice',
      expectedVersion: this.view().version,
      choiceId: this.choice()!.id,
      selection: [option],
    };
  }

  private handEntries(card: string): MenuEntry[] {
    const place = this.options('PlaceBasic').find(({ command }) => command.card === card);
    const attach = this.options('AttachEnergy').filter(({ command }) => command.card === card);
    const entries: MenuEntry[] = [];
    if (place) {
      entries.push(
        entry('place', 'Put on Bench', blockedText(place), () => this.send(place.command)),
      );
    }
    if (attach.length) {
      // Blocked as a whole only when no target is left; then every target has the same reason.
      const blocked = attach.every(({ blockedBy }) => blockedBy) ? blockedText(attach[0]) : null;
      entries.push(
        entry('attach', 'Attach to a Pokémon', blocked, () =>
          this.step.set({ kind: 'attach', card }),
        ),
      );
    }
    return entries;
  }

  private attackEntries(cardId: string): MenuEntry[] {
    const attacks = this.cards.card(cardId)?.attacks ?? [];
    return this.options('Attack').map((option) => {
      const index = option.command.attackIndex;
      const attack = attacks[index];
      return {
        ...entry(
          `attack-${index}`,
          attack?.name ?? `Attack ${index + 1}`,
          blockedText(option),
          () => this.send(option.command),
        ),
        cost: (attack?.cost ?? []).map(energyType),
        damage: attack?.damage ?? '',
        note: attack?.text ?? '',
      };
    });
  }

  /** Centers the menu over the card, inside the scene. */
  private menuLeft(element: HTMLElement): number {
    const card = element.getBoundingClientRect();
    const scale = Number(this.layout().vars['--scale']);
    const center = SCENE.width / 2 + (card.left + card.width / 2 - window.innerWidth / 2) / scale;
    return Math.min(Math.max(16, center - MENU_WIDTH / 2), SCENE.width - MENU_WIDTH - 16);
  }

  /** The control that sent the command may be gone. */
  private focusStableControl(): void {
    this.returnFocus = false;
    this.afterRender(() => {
      if (document.activeElement === document.body) {
        this.endButton()?.nativeElement.focus({ preventScroll: true });
      }
    });
  }

  private focusFirstTarget(): void {
    const scene = this.ownBench()?.nativeElement.parentElement;
    scene
      ?.querySelector<HTMLElement>('app-pokemon.is-target button')
      ?.focus({ preventScroll: true });
  }

  private afterRender(run: () => void): void {
    afterNextRender(run, { injector: this.injector });
  }
}

function entry(id: string, label: string, blocked: string | null, run: () => void): MenuEntry {
  return { id, label, blocked, run, cost: [], damage: '', note: '' };
}

function blockedText(option: ActionOption | undefined): string | null {
  return option?.blockedBy ? reasonText(option.blockedBy, option.details) : null;
}

function enabledBy<T extends Command['type']>(
  options: Option<T>[],
  key: (command: CommandOf<T>) => string,
): Map<string, Command> {
  return new Map(
    options
      .filter(({ blockedBy }) => !blockedBy)
      .map(({ command }) => [key(command), command as Command]),
  );
}

function measure() {
  return boardLayout(window.innerWidth, window.innerHeight);
}

function motionQuery(): MediaQueryList | null {
  return typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
}

function prefersReducedMotion(): boolean {
  return motionQuery()?.matches ?? false;
}

const BACKDROP_KEY = 'pd.boardBackdropPaused';

function readBackdropPaused(): boolean {
  try {
    return localStorage.getItem(BACKDROP_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveBackdropPaused(paused: boolean): void {
  try {
    localStorage.setItem(BACKDROP_KEY, String(paused));
  } catch {
    // Storage can be blocked; the toggle still works for this visit.
  }
}
