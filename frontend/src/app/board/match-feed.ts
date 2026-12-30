import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DeliveredUpdate, MatchSocket } from '../match-socket/match-socket';
import { GameEvent } from '../match-socket/match.models';
import { BoardCards } from './board-cards';
import { COUNTER, eventLine, EventLine, recoveredText } from './event-text';
import { messageText } from './rejection-text';

const NOTICE_MS = 2600;
const HIT_MS = 1200;
/** Reasons and the summary of missed events take longer to read than one event. */
const PROBLEM_MS = 6000;
const RECOVERED_MS = 6000;
const MAX_NOTICES = 3;
/** Events waiting for a free place. When more arrive, the oldest are left to the log. */
const MAX_WAITING = 6;

export interface LogLine extends EventLine {
  seq: number;
}

export interface LogTurn {
  turn: number;
  lines: LogLine[];
}

export interface Hit {
  seq: number;
  /** Instance id of the Pokémon that took the damage. */
  target: string;
  amount: number;
}

/**
 * What happened in the match: notices, damage and log from the events, and the reason of every rejected
 * command. It has to exist before the socket connects, because events are sent only once.
 */
@Injectable()
export class MatchFeed {
  private readonly cards = inject(BoardCards);
  private readonly me = signal('');
  private readonly events = signal<readonly GameEvent[]>([]);
  private readonly visible = signal<readonly GameEvent[]>([]);
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private waiting: GameEvent[] = [];
  private problemTimer?: ReturnType<typeof setTimeout>;
  private readonly missed = signal<readonly GameEvent[]>([]);
  private recoveredTimer?: ReturnType<typeof setTimeout>;

  /** Texts are computed, so a name appears as soon as its card data arrives. */
  readonly notices = computed(() => this.lines(this.visible()));

  /** The only notice of the events that were missed, or empty. */
  readonly recovered = computed(() =>
    recoveredText(this.missed(), this.me(), (instanceId) => this.cards.name(instanceId)),
  );

  readonly hits = signal<readonly Hit[]>([]);

  /** Why the last command failed, or what is wrong with the connection. */
  readonly problem = signal('');

  /** Grouped by turn, newest first. */
  readonly log = computed<LogTurn[]>(() => {
    const turns = new Map<number, GameEvent[]>();
    for (const event of [...this.events()].sort((a, b) => b.seq - a.seq)) {
      turns.set(event.turn, [...(turns.get(event.turn) ?? []), event]);
    }
    return [...turns]
      .map(([turn, events]) => ({ turn, lines: this.lines(events) }))
      .filter(({ lines }) => lines.length > 0);
  });

  constructor() {
    const socket = inject(MatchSocket);
    socket.updates$.pipe(takeUntilDestroyed()).subscribe((delivered) => this.receive(delivered));
    socket.messages$
      .pipe(takeUntilDestroyed())
      .subscribe((message) => this.report(messageText(message)));
    inject(DestroyRef).onDestroy(() => this.stopTimers());
  }

  report(text: string): void {
    clearTimeout(this.problemTimer);
    this.problem.set(text);
    this.problemTimer = setTimeout(() => this.problem.set(''), PROBLEM_MS);
  }

  /** Forgets the previous match. */
  reset(): void {
    this.stopTimers();
    this.waiting = [];
    this.events.set([]);
    this.visible.set([]);
    this.missed.set([]);
    this.hits.set([]);
    this.problem.set('');
  }

  private receive({ update, recovered }: DeliveredUpdate): void {
    this.me.set(update.view.own.id);
    this.cards.learn(update.view);
    this.cards.learn(update.events);
    this.events.update((events) => [...events, ...update.events]);
    if (recovered) {
      this.summarize(update.events);
      return;
    }

    this.waiting = [...this.waiting, ...update.events.filter((event) => this.line(event))].slice(
      -MAX_WAITING,
    );
    this.showNext();

    for (const event of update.events) {
      if (event.type !== 'DAMAGE_DEALT') continue;
      const hit: Hit = {
        seq: event.seq,
        target: String(event.payload['target']),
        amount: Number(event.payload['counters']) * COUNTER,
      };
      this.hits.update((hits) => [...hits, hit]);
      this.later(HIT_MS, () => this.hits.update((hits) => hits.filter((other) => other !== hit)));
    }
  }

  /** Events recovered while the notice is still up join it. */
  private summarize(events: readonly GameEvent[]): void {
    clearTimeout(this.recoveredTimer);
    this.missed.update((missed) => [...missed, ...events]);
    this.recoveredTimer = setTimeout(() => this.missed.set([]), RECOVERED_MS);
  }

  private showNext(): void {
    while (this.visible().length < MAX_NOTICES && this.waiting.length) {
      const event = this.waiting.shift()!;
      this.visible.update((events) => [...events, event]);
      this.later(NOTICE_MS, () => {
        this.visible.update((events) => events.filter((other) => other !== event));
        this.showNext();
      });
    }
  }

  private lines(events: readonly GameEvent[]): LogLine[] {
    return events.flatMap((event) => {
      const line = this.line(event);
      return line ? [{ ...line, seq: event.seq }] : [];
    });
  }

  private line(event: GameEvent): EventLine | null {
    return eventLine(event, this.me(), (instanceId) => this.cards.name(instanceId));
  }

  private later(ms: number, run: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, ms);
    this.timers.add(timer);
  }

  private stopTimers(): void {
    clearTimeout(this.problemTimer);
    clearTimeout(this.recoveredTimer);
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
  }
}
