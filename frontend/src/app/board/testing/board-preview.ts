import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CardCatalog } from '../../cards/card-catalog';
import { MatchSocket } from '../../match-socket/match-socket';
import { Board } from '../board';
import { BoardCards } from '../board-cards';
import { MatchFeed } from '../match-feed';
import { FakeCardCatalog, FakeMatchSocket } from './fakes';
import { FIXTURES } from './fixtures';

/** The board with fixtures and no server, at `/dev/board`. Only development builds have this route. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Board],
  providers: [
    FakeMatchSocket,
    { provide: MatchSocket, useExisting: FakeMatchSocket },
    { provide: CardCatalog, useClass: FakeCardCatalog },
    BoardCards,
    MatchFeed,
  ],
  selector: 'app-board-preview',
  styles: `
    nav {
      position: fixed;
      right: 0;
      top: 50%;
      z-index: 50;
      display: grid;
      width: 130px;
      font-size: 0.75rem;
      background: var(--surface);
    }
    code {
      overflow-wrap: anywhere;
    }
  `,
  template: `
    @if (socket.update(); as update) {
      <app-board [update]="update" />
    }
    <nav aria-label="Fixtures">
      @for (name of names; track name) {
        <button type="button" (click)="show(name)">{{ name }}</button>
      }
      <button type="button" [disabled]="!last()" (click)="reject()">reject last command</button>
      <code>{{ sent() }}</code>
    </nav>
  `,
})
export class BoardPreview {
  protected readonly socket = inject(FakeMatchSocket);
  // The feed listens from its creation, so it has to exist before the first update.
  private readonly feed = inject(MatchFeed);
  protected readonly names = Object.keys(FIXTURES);
  protected readonly last = computed(() => this.socket.sent().at(-1));
  protected readonly sent = computed(() => JSON.stringify(this.last()));

  constructor() {
    this.socket.connectionState.set('connected');
    // `?fixture=knockout` opens on that one.
    this.show(new URLSearchParams(location.search).get('fixture') ?? 'my-turn');
  }

  protected show(name: string): void {
    this.feed.reset();
    this.socket.push(FIXTURES[name] ?? FIXTURES['my-turn']!);
  }

  protected reject(): void {
    this.socket.messages$.next({
      type: 'REJECTED',
      code: 'STALE_VERSION',
      details: {},
      command: this.last()!,
    });
  }
}
