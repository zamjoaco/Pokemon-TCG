import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, Router } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { PlayerSession } from '../rooms/player-session';
import { RoomApi } from '../rooms/room-api';
import { Admission, MatchState, RoomError } from '../rooms/room.models';
import { Match } from './match';

const ADMISSION: Admission = {
  code: 'K7M2QX',
  matchId: 'm-1',
  playerId: 'p-1',
  key: 'secret-key',
};

describe('Match', () => {
  const api = { createRoom: vi.fn(), joinRoom: vi.fn(), matchState: vi.fn() };
  const session = { save: vi.fn(), find: vi.fn(), clear: vi.fn() };
  let navigate: ReturnType<typeof vi.spyOn>;
  let fixture: ComponentFixture<Match>;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    session.find.mockReturnValue(ADMISSION);
    const paramMap = new BehaviorSubject<ParamMap>(convertToParamMap({ matchId: 'm-1' }));
    TestBed.configureTestingModule({
      providers: [
        { provide: RoomApi, useValue: api },
        { provide: PlayerSession, useValue: session },
        { provide: ActivatedRoute, useValue: { paramMap } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function open(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(Match);
    await tick(0);
    return fixture.nativeElement as HTMLElement;
  }

  async function tick(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  it('shows the code and never the key while waiting', async () => {
    api.matchState.mockReturnValue(of('WAITING'));

    const page = await open();

    expect(api.matchState).toHaveBeenCalledWith('m-1', 'secret-key');
    expect(page.querySelector('.match__code')?.textContent).toBe('K7M2QX');
    expect(page.querySelector('[aria-live="polite"]')?.textContent).toContain(
      'Waiting for your opponent…',
    );
    expect(page.innerHTML).not.toContain('secret-key');
  });

  it('becomes ready on a later poll and stops polling', async () => {
    api.matchState.mockReturnValueOnce(of('WAITING')).mockReturnValue(of('STARTED'));

    const page = await open();
    expect(page.textContent).toContain('Waiting for your opponent…');
    await tick(2000);

    expect(page.textContent).toContain('Match ready. The board comes next.');
    expect(page.textContent).toContain('p-1');
    expect(page.innerHTML).not.toContain('secret-key');
    await tick(10_000);
    expect(api.matchState).toHaveBeenCalledTimes(2);
  });

  it('clears the session and links to the lobby when the key is rejected', async () => {
    api.matchState.mockReturnValue(throwError(() => new RoomError('INVALID_KEY', 403)));

    const page = await open();
    await tick(10_000);

    expect(session.clear).toHaveBeenCalledWith('m-1');
    expect(page.textContent).toContain('This match is not yours anymore.');
    expect(page.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(api.matchState).toHaveBeenCalledTimes(1);
  });

  it('goes back to the lobby without an admission', async () => {
    session.find.mockReturnValue(null);

    await open();

    expect(navigate).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    expect(api.matchState).not.toHaveBeenCalled();
  });

  it('keeps polling through a network failure', async () => {
    api.matchState
      .mockReturnValueOnce(throwError(() => new RoomError('NETWORK', 0)))
      .mockReturnValue(of('WAITING'));

    const page = await open();
    expect(page.textContent).toContain('Reconnecting…');
    await tick(2000);

    expect(page.textContent).not.toContain('Reconnecting…');
    expect(page.textContent).toContain('K7M2QX');
    expect(session.clear).not.toHaveBeenCalled();
  });

  it('accepts an answer slower than the poll interval but within the timeout', async () => {
    const slow = new Subject<MatchState>();
    api.matchState.mockReturnValue(slow);

    const page = await open();
    await tick(3000);
    slow.next('STARTED');
    await tick(0);

    expect(page.textContent).toContain('Match ready.');
  });

  it('stops polling when the page is destroyed', async () => {
    api.matchState.mockReturnValue(of('WAITING'));
    await open();

    fixture.destroy();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(api.matchState).toHaveBeenCalledTimes(1);
  });

  it('copies the code and says so briefly', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    api.matchState.mockReturnValue(of('WAITING'));
    const page = await open();

    page.querySelector('button')!.click();
    await tick(0);
    expect(writeText).toHaveBeenCalledWith('K7M2QX');
    expect(page.textContent).toContain('Copied');
    await tick(2000);

    expect(page.textContent).not.toContain('Copied');
  });

  it('selects the code when copying fails', async () => {
    vi.stubGlobal('navigator', {});
    api.matchState.mockReturnValue(of('WAITING'));
    const page = await open();
    document.body.append(page);

    page.querySelector('button')!.click();
    await tick(0);

    expect(page.textContent).toContain('Copy failed');
    expect(getSelection()?.toString()).toBe('K7M2QX');
  });

  it('shows a loading state, not the waiting screen, before the first answer', async () => {
    api.matchState.mockReturnValue(new Subject<MatchState>());

    const page = await open();

    expect(page.textContent).toContain('Loading the match…');
    expect(page.textContent).not.toContain('Waiting for your opponent…');
    expect(page.querySelector('.match__code')).toBeNull();
  });

  it('retries a poll that hangs instead of stalling', async () => {
    api.matchState.mockReturnValueOnce(new Subject<MatchState>()).mockReturnValue(of('STARTED'));

    const page = await open();
    await tick(5000);
    expect(page.textContent).toContain('Reconnecting…');
    await tick(2000);

    expect(api.matchState).toHaveBeenCalledTimes(2);
    expect(page.textContent).toContain('Match ready. The board comes next.');
  });
});
