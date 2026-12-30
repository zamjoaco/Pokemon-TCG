import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NEVER } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { FakeCardCatalog, FakeMatchSocket } from './board/testing/fakes';
import { CardCatalog } from './cards/card-catalog';
import { MatchSocket } from './match-socket/match-socket';
import { PlayerSession } from './rooms/player-session';
import { RoomApi } from './rooms/room-api';

describe('App', () => {
  const admission = { code: 'K7M2QX', matchId: 'm-1', playerId: 'p-1', key: 'secret-key' };

  async function open(url: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: RoomApi,
          useValue: { createRoom: () => NEVER, joinRoom: () => NEVER },
        },
        { provide: MatchSocket, useClass: FakeMatchSocket },
        { provide: CardCatalog, useClass: FakeCardCatalog },
        {
          provide: PlayerSession,
          useValue: { save: vi.fn(), find: () => admission, clear: vi.fn() },
        },
      ],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the lobby at the root', async () => {
    const page = await open('/');
    expect(page.querySelector('app-lobby')).not.toBeNull();
  });

  it('shows the match page for a match URL', async () => {
    const page = await open('/match/m-1');
    expect(page.querySelector('app-match')).not.toBeNull();
  });

  it('redirects unknown URLs to the lobby', async () => {
    const page = await open('/nowhere/at/all');
    expect(TestBed.inject(Router).url).toBe('/');
    expect(page.querySelector('app-lobby')).not.toBeNull();
  });
});
