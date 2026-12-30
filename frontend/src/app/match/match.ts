import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Board } from '../board/board';
import { BoardCards } from '../board/board-cards';
import { MatchFeed } from '../board/match-feed';
import { MatchSocket } from '../match-socket/match-socket';
import { PlayerSession } from '../rooms/player-session';
import { Admission } from '../rooms/room.models';

const COPY_FEEDBACK_MS = 2000;

/** The page of one match: the waiting room until there is a view, then the board. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Board, RouterLink],
  // Here and not in the board: the feed has to be listening before the socket connects.
  providers: [BoardCards, MatchFeed],
  selector: 'app-match',
  styleUrl: './match.css',
  templateUrl: './match.html',
})
export class Match {
  private readonly socket = inject(MatchSocket);
  private readonly session = inject(PlayerSession);
  private readonly router = inject(Router);
  protected readonly feed = inject(MatchFeed);

  private readonly codeElement = viewChild<ElementRef<HTMLElement>>('codeText');

  /** What the page may show. The key stays out of it. */
  protected readonly room = signal<Pick<Admission, 'code' | 'matchId' | 'playerId'> | null>(null);
  protected readonly update = this.socket.update;
  private readonly wasConnected = signal(false);
  /** The socket gave up for a reason other than the key, so there is nothing to wait for. */
  private readonly failed = signal(false);

  protected readonly state = computed(() => {
    if (this.socket.connectionState() === 'invalid key') return 'REJECTED';
    if (this.failed()) return 'FAILED';
    if (this.update()) return 'STARTED';
    // Only once the server says so: a reload of a running match must not flash the waiting room.
    // The match starts when the guest joins, so a guest never waits for an opponent.
    return this.socket.notStarted() && this.room()?.playerId !== 'p2' ? 'WAITING' : 'LOADING';
  });
  protected readonly reconnecting = computed(
    () => this.wasConnected() && this.socket.connectionState() !== 'connected',
  );
  protected readonly copyResult = signal<'' | 'Copied' | 'Copy failed'>('');

  private copyTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.open(params.get('matchId') ?? ''));

    this.socket.messages$.pipe(takeUntilDestroyed()).subscribe((message) => {
      // Fatal errors close the connection before they are reported; the others arrive while it is open.
      const closed = this.socket.connectionState() === 'disconnected';
      if (message.type === 'ERROR' && message.code !== 'CONNECTION_LOST' && closed) {
        this.failed.set(true);
      }
    });

    effect(() => {
      const state = this.socket.connectionState();
      untracked(() => {
        if (state === 'connected') this.wasConnected.set(true);
        const room = this.room();
        if (state === 'invalid key' && room) this.session.clear(room.matchId);
      });
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.copyTimer);
      this.socket.disconnect();
    });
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

  private open(matchId: string): void {
    this.socket.disconnect();
    this.feed.reset();
    this.wasConnected.set(false);
    this.failed.set(false);
    const admission = this.session.find(matchId);
    this.room.set(admission && { code: admission.code, matchId, playerId: admission.playerId });
    if (!admission) {
      void this.router.navigate(['/'], { replaceUrl: true });
      return;
    }
    this.socket.connect(matchId, admission.key);
  }

  private selectCode(): void {
    const element = this.codeElement()?.nativeElement;
    if (element) {
      getSelection()?.selectAllChildren(element);
    }
  }
}
