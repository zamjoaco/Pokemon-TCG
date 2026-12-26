import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { PlayerSession } from '../rooms/player-session';
import { RoomApi } from '../rooms/room-api';
import { Admission, normalizeRoomCode, ROOM_CODE_PATTERN, RoomError } from '../rooms/room.models';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-lobby',
  styleUrl: './lobby.css',
  templateUrl: './lobby.html',
})
export class Lobby {
  private readonly api = inject(RoomApi);
  private readonly session = inject(PlayerSession);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  private readonly createButton = viewChild.required<ElementRef<HTMLButtonElement>>('createButton');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly codeInput = viewChild.required<ElementRef<HTMLInputElement>>('codeInput');

  private readonly backdrop = viewChild.required<ElementRef<HTMLVideoElement>>('backdrop');
  private readonly reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The player can stop the moving background (WCAG 2.2.2); the choice is remembered. */
  protected readonly backdropPaused = signal(readBackdropPaused());

  protected readonly creating = signal(false);
  protected readonly createError = signal('');

  protected readonly code = signal('');
  protected readonly joining = signal(false);
  protected readonly joinError = signal('');
  protected readonly canJoin = computed(
    () => !this.joining() && ROOM_CODE_PATTERN.test(this.code()),
  );

  constructor() {
    afterNextRender(() => this.syncBackdrop());
  }

  protected toggleBackdrop(): void {
    this.backdropPaused.update((paused) => !paused);
    try {
      localStorage.setItem(BACKDROP_KEY, String(this.backdropPaused()));
    } catch {
      // Storage can be blocked; the toggle still works for this visit.
    }
    this.syncBackdrop();
  }

  /** Plays only when motion is allowed and not paused; otherwise the poster frame stays. */
  private syncBackdrop(): void {
    const video = this.backdrop().nativeElement;
    if (this.reduceMotion || this.backdropPaused()) {
      video.pause?.();
      return;
    }
    // Autoplay can be refused: show the play button then, without saving it as the player's choice.
    video.play?.()?.catch(() => this.backdropPaused.set(true));
  }

  protected createRoom(): void {
    this.creating.set(true);
    this.createError.set('');
    this.api
      .createRoom()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (admission) => this.enterMatch(admission),
        error: (error: unknown) => {
          this.creating.set(false);
          this.createError.set(errorText(error));
          this.focusAfterRender(this.createButton());
        },
      });
  }

  protected openDialog(): void {
    this.dialog().nativeElement.showModal();
  }

  protected closeDialog(): void {
    this.dialog().nativeElement.close();
  }

  /** Runs on every way out of the dialog, Escape included. */
  protected resetDialog(): void {
    this.code.set('');
    this.codeInput().nativeElement.value = '';
    this.joinError.set('');
  }

  protected typeCode(): void {
    const input = this.codeInput().nativeElement;
    const code = normalizeRoomCode(input.value);
    if (input.value !== code) {
      // Writing the value moves the caret to the end, so put it back where the user was typing.
      const beforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length);
      const caret = normalizeRoomCode(beforeCaret).length;
      input.value = code;
      input.setSelectionRange(caret, caret);
    }
    this.code.set(code);
    this.joinError.set('');
  }

  protected joinRoom(event: Event): void {
    event.preventDefault();
    if (!this.canJoin()) {
      return;
    }
    this.joining.set(true);
    this.joinError.set('');
    // Closing the dialog does not cancel the call: the server may have already given us the seat.
    this.api
      .joinRoom(this.code())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (admission) => this.enterMatch(admission),
        error: (error: unknown) => {
          this.joining.set(false);
          if (this.dialog().nativeElement.open) {
            this.joinError.set(errorText(error));
            this.focusAfterRender(this.codeInput());
          }
        },
      });
  }

  private enterMatch(admission: Admission): void {
    this.session.save(admission);
    void this.router.navigate(['/match', admission.matchId]);
  }

  /** A control that was disabled while pending loses the focus; give it back. */
  private focusAfterRender(element: ElementRef<HTMLElement>): void {
    afterNextRender(() => element.nativeElement.focus(), { injector: this.injector });
  }
}

function errorText(error: unknown): string {
  switch (error instanceof RoomError ? error.failure : 'UNEXPECTED') {
    case 'ROOM_NOT_FOUND':
      return 'No room with that code. Check it with your friend.';
    case 'ROOM_FULL':
      return 'That room already has two players.';
    case 'NETWORK':
      return "Can't reach the server. Try again.";
    default:
      return 'Something went wrong. Try again.';
  }
}

const BACKDROP_KEY = 'pd.lobbyBackdropPaused';

function readBackdropPaused(): boolean {
  try {
    return localStorage.getItem(BACKDROP_KEY) === 'true';
  } catch {
    return false;
  }
}
