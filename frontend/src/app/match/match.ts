import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  EMPTY,
  exhaustMap,
  map,
  Observable,
  of,
  switchMap,
  takeWhile,
  timeout,
  timer,
} from 'rxjs';
import { PlayerSession } from '../rooms/player-session';
import { RoomApi } from '../rooms/room-api';
import { Admission, MatchState, RoomError } from '../rooms/room.models';

const POLL_MS = 2000;
/** A request that hangs longer than this counts as a failed poll, so the next tick can retry. */
const POLL_TIMEOUT_MS = 5000;
const COPY_FEEDBACK_MS = 2000;

type PollResult = MatchState | 'REJECTED' | 'UNREACHABLE';

/**
 * Waiting room of a match. Placeholder: the board (HU-08-02a) replaces the STARTED view and the
 * STOMP subscription (HU-07-03a) replaces the polling.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-match',
  styleUrl: './match.css',
  templateUrl: './match.html',
})
export class Match {
  private readonly api = inject(RoomApi);
  private readonly session = inject(PlayerSession);
  private readonly router = inject(Router);

  private readonly codeElement = viewChild<ElementRef<HTMLElement>>('codeText');

  /** What the page may show. The key stays out of it. */
  protected readonly room = signal<Pick<Admission, 'code' | 'playerId'> | null>(null);
  /** LOADING until the first answer, so a started match never flashes the waiting screen. */
  protected readonly state = signal<MatchState | 'REJECTED' | 'LOADING'>('LOADING');
  protected readonly reconnecting = signal(false);
  protected readonly copyResult = signal<'' | 'Copied' | 'Copy failed'>('');

  private copyTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(
        map((params) => params.get('matchId') ?? ''),
        switchMap((matchId) => this.follow(matchId)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => this.show(result));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copyTimer));
  }

  protected async copyCode(code: string): Promise<void> {
    clearTimeout(this.copyTimer);
    try {
      // The Clipboard API is missing on plain HTTP; that also lands in the catch.
      await navigator.clipboard.writeText(code);
      this.copyResult.set('Copied');
    } catch {
      this.copyResult.set('Copy failed');
      this.selectCode();
    }
    this.copyTimer = setTimeout(() => this.copyResult.set(''), COPY_FEEDBACK_MS);
  }

  /** Polls until the match starts or the server rejects the key. */
  private follow(matchId: string): Observable<PollResult> {
    this.state.set('LOADING');
    this.reconnecting.set(false);
    const admission = this.session.find(matchId);
    this.room.set(admission && { code: admission.code, playerId: admission.playerId });
    if (!admission) {
      void this.router.navigate(['/'], { replaceUrl: true });
      return EMPTY;
    }
    return timer(0, POLL_MS).pipe(
      // Not switchMap: it would cancel every answer that takes longer than the interval.
      exhaustMap(() => this.poll(admission)),
      takeWhile((result) => result === 'WAITING' || result === 'UNREACHABLE', true),
      map((result) => {
        if (result === 'REJECTED') {
          this.session.clear(matchId);
        }
        return result;
      }),
    );
  }

  private poll({ matchId, key }: Admission): Observable<PollResult> {
    return this.api.matchState(matchId, key).pipe(
      timeout(POLL_TIMEOUT_MS),
      catchError((error: unknown) =>
        of<PollResult>(
          error instanceof RoomError && error.failure === 'INVALID_KEY'
            ? 'REJECTED'
            : 'UNREACHABLE',
        ),
      ),
    );
  }

  private show(result: PollResult): void {
    this.reconnecting.set(result === 'UNREACHABLE');
    if (result !== 'UNREACHABLE') {
      this.state.set(result);
    }
  }

  private selectCode(): void {
    const element = this.codeElement()?.nativeElement;
    if (element) {
      getSelection()?.selectAllChildren(element);
    }
  }
}
