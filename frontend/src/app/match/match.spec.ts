import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { FakeCardCatalog, FakeMatchSocket } from '../board/testing/fakes';
import { MY_TURN, SETUP } from '../board/testing/fixtures';
import { CardCatalog } from '../cards/card-catalog';
import { MatchSocket } from '../match-socket/match-socket';
import { PlayerSession } from '../rooms/player-session';
import { Admission } from '../rooms/room.models';
import { Match } from './match';

const ADMISSION: Admission = {
  code: 'K7M2QX',
  matchId: 'm-1',
  playerId: 'p1',
  key: 'secret-key',
};

describe('Match', () => {
  const session = { save: vi.fn(), find: vi.fn(), clear: vi.fn() };
  let socket: FakeMatchSocket;
  let paramMap: BehaviorSubject<ParamMap>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let fixture: ComponentFixture<Match>;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    session.find.mockReturnValue(ADMISSION);
    socket = new FakeMatchSocket();
    paramMap = new BehaviorSubject<ParamMap>(convertToParamMap({ matchId: 'm-1' }));
    TestBed.configureTestingModule({
      providers: [
        { provide: MatchSocket, useValue: socket },
        { provide: CardCatalog, useClass: FakeCardCatalog },
        { provide: PlayerSession, useValue: session },
        { provide: ActivatedRoute, useValue: { paramMap } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function open(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(Match);
    await tick(0);
    return fixture.nativeElement as HTMLElement;
  }

  async function tick(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  it('goes from the waiting room to the board, and to the rejected screen with an invalid key', async () => {
    const page = await open();
    expect(socket.connections).toEqual([['m-1', 'secret-key']]);

    socket.connectionState.set('connected');
    socket.notStarted.set(true);
    await tick();
    expect(page.querySelector('.match__code')?.textContent).toBe('K7M2QX');
    expect(page.querySelector('[aria-live="polite"]')?.textContent).toContain(
      'Waiting for your opponent…',
    );
    expect(page.innerHTML).not.toContain('secret-key');

    socket.push(MY_TURN);
    await tick();
    expect(page.querySelector('app-board')).not.toBeNull();
    expect(page.querySelector('.match__code')).toBeNull();

    socket.connectionState.set('invalid key');
    await tick();
    expect(page.querySelector('app-board')).toBeNull();
    expect(page.textContent).toContain('This match is not yours anymore.');
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(session.clear).toHaveBeenCalledWith('m-1');
  });

  it('keeps the events that arrive together with the first view', async () => {
    const page = await open();
    socket.connectionState.set('connected');
    socket.push(SETUP);
    await tick();

    expect(page.querySelector('app-notices')?.textContent).toContain('The match started.');
  });

  it('shows a loading state, not the waiting room, before the first connection', async () => {
    const page = await open();

    expect(page.textContent).toContain('Loading the match…');
    expect(page.textContent).not.toContain('Reconnecting…');
    expect(page.querySelector('.match__code')).toBeNull();
  });

  it('stays on the loading state after a reload until the server says the match has not started', async () => {
    const page = await open();
    socket.connectionState.set('connected');
    await tick();

    expect(page.textContent).toContain('Loading the match…');
    expect(page.querySelector('.match__code')).toBeNull();

    socket.push(MY_TURN);
    await tick();
    expect(page.querySelector('app-board')).not.toBeNull();
  });

  it('never shows the waiting room to the guest', async () => {
    session.find.mockReturnValue({ ...ADMISSION, playerId: 'p2' });
    const page = await open();
    socket.connectionState.set('connected');
    socket.notStarted.set(true);
    await tick();

    expect(page.textContent).toContain('Loading the match…');
    expect(page.querySelector('.match__code')).toBeNull();
  });

  it.each(['disconnected', 'connecting'] as const)(
    'says Reconnecting while %s after having connected',
    async (state) => {
      const page = await open();
      socket.connectionState.set('connected');
      await tick();
      expect(page.textContent).not.toContain('Reconnecting…');

      socket.connectionState.set(state);
      await tick();
      expect(page.textContent).toContain('Reconnecting…');

      socket.push(MY_TURN);
      await tick();
      expect(page.querySelector('app-board')?.textContent).toContain('Reconnecting…');

      socket.connectionState.set('connected');
      await tick();
      expect(page.textContent).not.toContain('Reconnecting…');
    },
  );

  it('offers the lobby when the socket gives up on the match', async () => {
    const page = await open();
    socket.connectionState.set('connected');
    await tick();
    socket.connectionState.set('disconnected');
    socket.messages$.next({ type: 'ERROR', code: 'ROOM_NOT_FOUND', details: {} });
    await tick();

    expect(page.textContent).toContain('This match is not available.');
    expect(page.textContent).not.toContain('Reconnecting…');
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(session.clear).not.toHaveBeenCalled();
  });

  it('goes back to the lobby without an admission', async () => {
    session.find.mockReturnValue(null);
    await open();

    expect(navigate).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    expect(socket.connections).toEqual([]);
  });

  it('disconnects when the page is destroyed', async () => {
    await open();
    const disconnect = vi.spyOn(socket, 'disconnect');
    fixture.destroy();

    expect(disconnect).toHaveBeenCalled();
  });

  it('connects to the other match when the route changes', async () => {
    const page = await open();
    socket.connectionState.set('connected');
    socket.push(MY_TURN);
    await tick();
    paramMap.next(convertToParamMap({ matchId: 'm-2' }));
    await tick();

    expect(socket.connections.at(-1)).toEqual(['m-2', 'secret-key']);
    expect(page.textContent).toContain('Loading the match…');
  });

  it('copies the code and says so briefly', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const page = await open();
    socket.connectionState.set('connected');
    socket.notStarted.set(true);
    await tick();

    page.querySelector('button')!.click();
    await tick();
    expect(writeText).toHaveBeenCalledWith('K7M2QX');
    expect(page.textContent).toContain('Copied');
    await tick(2000);
    expect(page.textContent).not.toContain('Copied');
  });

  it('selects the code when copying fails', async () => {
    vi.stubGlobal('navigator', {});
    const page = await open();
    document.body.append(page);
    socket.connectionState.set('connected');
    socket.notStarted.set(true);
    await tick();

    page.querySelector('button')!.click();
    await tick();

    expect(page.textContent).toContain('Copy failed');
    expect(getSelection()?.toString()).toBe('K7M2QX');
  });
});
