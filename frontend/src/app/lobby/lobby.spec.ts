import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { PlayerSession } from '../rooms/player-session';
import { RoomApi } from '../rooms/room-api';
import { Admission, RoomError, RoomFailure } from '../rooms/room.models';
import { Lobby } from './lobby';

const ADMISSION: Admission = {
  code: 'K7M2QX',
  matchId: 'm-1',
  playerId: 'p-1',
  key: 'secret-key',
};

describe('Lobby', () => {
  const api = { createRoom: vi.fn(), joinRoom: vi.fn(), matchState: vi.fn() };
  const session = { save: vi.fn(), find: vi.fn(), clear: vi.fn() };
  const { showModal, close } = HTMLDialogElement.prototype;
  let fixture: ComponentFixture<Lobby>;
  let page: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.resetAllMocks();
    localStorage.clear();
    // jsdom does not play media.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: RoomApi, useValue: api },
        { provide: PlayerSession, useValue: session },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(Lobby);
    page = fixture.nativeElement as HTMLElement;
    document.body.append(page);
    await fixture.whenStable();
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  });

  it('plays the background video and remembers when it is paused', async () => {
    const video = page.querySelector('video')!;
    expect(video.muted).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    page.querySelector<HTMLButtonElement>('button[aria-label="Pause background"]')!.click();
    fixture.detectChanges();

    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(localStorage.getItem('pd.lobbyBackdropPaused')).toBe('true');
    const toggle = page.querySelector('.banner__pause')!;
    expect(toggle.getAttribute('aria-label')).toBe('Play background');

    vi.mocked(HTMLMediaElement.prototype.play).mockClear();
    const again = TestBed.createComponent(Lobby);
    await again.whenStable();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });

  it('offers play, without saving it, when the browser refuses autoplay', async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(
      new DOMException('', 'NotAllowedError'),
    );
    const refused = TestBed.createComponent(Lobby);
    await refused.whenStable();
    refused.detectChanges();

    const toggle = (refused.nativeElement as HTMLElement).querySelector('.banner__pause')!;
    expect(toggle.getAttribute('aria-label')).toBe('Play background');
    expect(toggle.hasAttribute('aria-pressed')).toBe(false);
    expect(localStorage.getItem('pd.lobbyBackdropPaused')).toBeNull();
  });

  function button(text: string): HTMLButtonElement {
    const found = [...page.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
    if (!found) {
      throw new Error(`No button "${text}"`);
    }
    return found;
  }

  function codeInput(): HTMLInputElement {
    return page.querySelector<HTMLInputElement>('#room-code')!;
  }

  async function click(text: string): Promise<void> {
    button(text).click();
    await fixture.whenStable();
  }

  async function type(value: string): Promise<void> {
    codeInput().value = value;
    codeInput().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('creates a room, saves the admission and goes to the match', async () => {
    const answer = new Subject<Admission>();
    api.createRoom.mockReturnValue(answer);

    await click('Create room');
    expect(button('Creating…').disabled).toBe(true);
    answer.next(ADMISSION);

    expect(session.save).toHaveBeenCalledWith(ADMISSION);
    expect(navigate).toHaveBeenCalledWith(['/match', 'm-1']);
  });

  it('shows a create error and lets the player try again', async () => {
    api.createRoom.mockReturnValue(throwError(() => new RoomError('NETWORK', 0)));

    await click('Create room');

    expect(page.querySelector('#create-error')?.textContent).toBe(
      "Can't reach the server. Try again.",
    );
    expect(button('Create room').disabled).toBe(false);
    expect(document.activeElement).toBe(button('Create room'));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('normalizes the typed code, joins, saves the admission and goes to the match', async () => {
    api.joinRoom.mockReturnValue(of(ADMISSION));

    await click('Enter code');
    await type(' k7m2qx ');
    expect(codeInput().value).toBe('K7M2QX');
    await click('Join');

    expect(api.joinRoom).toHaveBeenCalledWith('K7M2QX');
    expect(session.save).toHaveBeenCalledWith(ADMISSION);
    expect(navigate).toHaveBeenCalledWith(['/match', 'm-1']);
  });

  it('keeps the caret in place when it rewrites the code', async () => {
    await click('Enter code');
    codeInput().value = 'Kx7M';
    codeInput().setSelectionRange(2, 2);
    codeInput().dispatchEvent(new Event('input'));

    expect(codeInput().value).toBe('KX7M');
    expect(codeInput().selectionStart).toBe(2);
  });

  it.each(['', 'K7M2Q', 'K7M2QXA', 'K0M2QX'])('keeps Join disabled for "%s"', async (code) => {
    await click('Enter code');
    await type(code);

    expect(button('Join').disabled).toBe(true);
    page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(api.joinRoom).not.toHaveBeenCalled();
  });

  it.each<[RoomFailure, number, string]>([
    ['ROOM_NOT_FOUND', 404, 'No room with that code. Check it with your friend.'],
    ['ROOM_FULL', 409, 'That room already has two players.'],
    ['NETWORK', 0, "Can't reach the server. Try again."],
    ['MALFORMED_MESSAGE', 400, 'Something went wrong. Try again.'],
  ])('explains %s in the dialog', async (failure, status, text) => {
    api.joinRoom.mockReturnValue(throwError(() => new RoomError(failure, status)));

    await click('Enter code');
    await type('K7M2QX');
    await click('Join');

    const error = page.querySelector('#join-error')!;
    expect(error.textContent).toBe(text);
    expect(codeInput().getAttribute('aria-describedby')).toBe(error.id);
    expect(document.activeElement).toBe(codeInput());
    expect(button('Join').disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('starts clean when the dialog is opened again', async () => {
    api.joinRoom.mockReturnValue(throwError(() => new RoomError('ROOM_FULL', 409)));
    await click('Enter code');
    await type('K7M2QX');
    await click('Join');

    await click('Cancel');
    await click('Enter code');

    expect(codeInput().value).toBe('');
    expect(page.querySelector('#join-error')?.textContent).toBe('');
    expect(button('Join').disabled).toBe(true);
  });
});
