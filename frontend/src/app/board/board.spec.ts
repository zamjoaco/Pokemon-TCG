import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CardCatalog } from '../cards/card-catalog';
import { MatchSocket } from '../match-socket/match-socket';
import { MatchUpdate } from '../match-socket/match.models';
import { Board } from './board';
import { BoardCards } from './board-cards';
import { MatchFeed } from './match-feed';
import { FakeCardCatalog, FakeMatchSocket } from './testing/fakes';
import {
  ENERGY_USED,
  EXTRA_DRAWS,
  FINISHED,
  KNOCKOUT,
  MY_TURN,
  SETUP,
  THEIR_TURN,
} from './testing/fixtures';

describe('Board', () => {
  const { showModal, close } = HTMLDialogElement.prototype;
  let socket: FakeMatchSocket;
  let fixture: ComponentFixture<Board>;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    localStorage.clear();
    socket = new FakeMatchSocket();
    socket.connectionState.set('connected');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        BoardCards,
        MatchFeed,
        { provide: MatchSocket, useValue: socket },
        { provide: CardCatalog, useClass: FakeCardCatalog },
      ],
    });
  });

  afterEach(() => {
    fixture.destroy();
    page.remove();
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function show(update: MatchUpdate, recovered = false): Promise<void> {
    if (!fixture || fixture.componentRef.hostView.destroyed) {
      TestBed.inject(MatchFeed);
      fixture = TestBed.createComponent(Board);
      page = fixture.nativeElement as HTMLElement;
      document.body.append(page);
    }
    socket.push(update, recovered);
    fixture.componentRef.setInput('update', update);
    await settle();
  }

  async function settle(ms = 0): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  function find(selector: string, text = ''): HTMLElement {
    const match = [...page.querySelectorAll<HTMLElement>(selector)].find((element) =>
      element.textContent.includes(text),
    );
    if (!match) throw new Error(`No ${selector} with "${text}"`);
    return match;
  }

  async function click(selector: string, text = ''): Promise<void> {
    find(selector, text).click();
    await settle();
  }

  const handCard = (index: number) => `app-hand button:nth-of-type(${index + 1})`;

  it('draws both sides', async () => {
    await show(MY_TURN);

    const alts = (selector: string) =>
      [...page.querySelectorAll<HTMLImageElement>(`${selector} img`)].map((image) => image.alt);
    expect(alts('.active--me')).toEqual(['Froakie']);
    expect(alts('.active--foe')).toEqual(['Fennekin']);
    expect(alts('.bench--me')).toEqual(['Slugma']);
    expect(alts('.bench--foe')).toEqual(['Pikachu', 'Slugma']);
    expect(alts('app-hand')).toEqual(['Pikachu', 'Water Energy', 'Frogadier', 'Froakie']);

    expect(find('.active--me .card').getAttribute('aria-label')).toBe(
      'Your Active Froakie, 40 of 60 HP, Energy: water',
    );
    expect(find('.active--foe .tags').textContent).toMatch(/Asleep\s+Burned/);
    expect(find('.piles--me').textContent).toContain('44');
    expect(find('.piles--foe').textContent).toContain('45');
    expect(find('.plate--me').textContent).toContain('6 Prizes');
    expect(find('.plate--foe').textContent).toContain('5 Prizes');
    expect(page.querySelectorAll('.foe-hand .back')).toHaveLength(6);
    expect(find('.turn').textContent).toContain('Turn 3 · You · Main');
    expect(find('.once').textContent).toContain('not used yet');
    expect(page.querySelector('.stadium')).toBeNull();
  });

  it('shows the Stadium only when one is in play', async () => {
    const card = { instanceId: 'p2-50', cardId: 't-3' };
    await show({ ...MY_TURN, view: { ...MY_TURN.view, stadium: { card, owner: 'p2' } } });
    expect(page.querySelector('.stadium img')).not.toBeNull();
  });

  describe('sends exactly the command of', () => {
    const command = (index: number) => MY_TURN.actions[index]!.command;

    beforeEach(() => show(MY_TURN));

    it('a Basic from its card menu', async () => {
      await click(handCard(0));
      await click('.option', 'Put on Bench');
      expect(socket.sent()).toEqual([command(0)]);
    });

    it('a Basic picked for a free Bench spot', async () => {
      await click('.slot--free');
      expect(page.querySelectorAll('app-hand .is-target')).toHaveLength(2);
      await click(handCard(1)); // An Energy does not fit there.
      expect(socket.sent()).toEqual([]);
      await click(handCard(3));
      expect(socket.sent()).toEqual([command(1)]);
    });

    it.each([
      ['.active--me .card', 2],
      ['.bench--me app-pokemon .card', 3],
    ])('an Energy attached to %s', async (target, index) => {
      await click(handCard(1));
      await click('.option', 'Attach');
      expect(find('.prompt').textContent).toContain('Attach Water Energy: choose a Pokémon');
      await click(target);
      expect(socket.sent()).toEqual([command(index)]);
    });

    it('an attack', async () => {
      await click('.active--me .card');
      expect(find('.option', 'Pound').textContent).toContain('10');
      await click('.option', 'Pound');
      expect(socket.sent()).toEqual([command(4)]);
    });

    it('End turn', async () => {
      await click('.end button');
      expect(socket.sent()).toEqual([command(6)]);
    });

    it('Concede, only after confirming', async () => {
      await click('app-match-settings button');
      await click('app-match-settings .menu .pd-btn--danger');
      expect(socket.sent()).toEqual([]);
      await click('app-match-settings .confirm');
      expect(socket.sent()).toEqual([command(7)]);
    });

    it('Concede, even while another command waits for its answer', async () => {
      await click('.end button');
      await click('app-match-settings button');
      await click('app-match-settings .menu .pd-btn--danger');
      await click('app-match-settings .confirm');
      expect(socket.sent()).toEqual([command(6), command(7)]);
    });

    it('closes the question when the match ends while it is open', async () => {
      await click('app-match-settings button');
      await click('app-match-settings .menu .pd-btn--danger');
      expect((find('app-match-settings dialog') as HTMLDialogElement).open).toBe(true);
      await show(FINISHED);
      expect((find('app-match-settings dialog') as HTMLDialogElement).open).toBe(false);
      await click('app-match-settings .confirm');
      expect(socket.sent()).toEqual([]);
    });
  });

  it('shows why an action is blocked and sends nothing', async () => {
    await show(ENERGY_USED);

    await click('.active--me .card');
    const attack = find('.option', 'Water Drip');
    expect(attack.getAttribute('aria-disabled')).toBe('true');
    expect(attack.textContent).toContain('You need 2 more Colorless Energy.');
    await click('.option', 'Water Drip');

    await click(handCard(1));
    expect(find('.option', 'Attach').textContent).toContain(
      'You already attached an Energy this turn.',
    );
    await click('.option', 'Attach');

    expect(socket.sent()).toEqual([]);
    expect(find('.once').textContent).toContain('used');
  });

  it('cancels with Escape and gives the focus back to the card', async () => {
    await show(MY_TURN);
    await click(handCard(0));
    expect(document.activeElement?.textContent).toContain('Put on Bench');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();

    expect(page.querySelector('app-card-menu')).toBeNull();
    expect(document.activeElement).toBe(find(handCard(0)));
  });

  it('sends one command at a time, until the server answers', async () => {
    await show(MY_TURN);
    await click('.end button');
    await click('.end button');
    expect(socket.sent()).toHaveLength(1);

    socket.messages$.next({
      type: 'REJECTED',
      code: 'STALE_VERSION',
      details: null,
      command: socket.sent()[0]!,
    });
    await settle();
    expect(find('[role="alert"]').textContent).toContain('The board changed before your move.');

    await click('.end button');
    expect(socket.sent()).toHaveLength(2);
  });

  it('unlocks when the server never answers', async () => {
    await show(MY_TURN);
    await click('.end button');
    await settle(5000);
    await click('.end button');
    expect(socket.sent()).toHaveLength(2);
  });

  it('keeps the keyboard focus on the board when Concede cannot be sent', async () => {
    await show(MY_TURN);
    socket.connectionState.set('disconnected');
    await click('app-match-settings button');
    await click('app-match-settings .menu .pd-btn--danger');
    await click('app-match-settings .confirm');

    expect(find('[role="alert"]').textContent).toContain('You are offline.');
    expect(document.activeElement).toBe(find('.end button'));
  });

  it('says so when a command cannot be sent, or the connection is lost', async () => {
    await show(MY_TURN);
    socket.connectionState.set('disconnected');
    await click('.end button');
    expect(find('[role="alert"]').textContent).toContain('You are offline.');

    socket.messages$.next({ type: 'ERROR', code: 'CONNECTION_LOST', details: {} });
    await settle();
    expect(find('[role="alert"]').textContent).toContain('The connection was lost.');
  });

  it('offers no plays on the turn of the opponent', async () => {
    await show(THEIR_TURN);

    expect(find('.end button').textContent).toContain('Their turn');
    expect(page.querySelector('.slot--free')).toBeNull();
    await click('.end button');
    await click(handCard(0));
    expect(page.querySelector('app-card-menu')).toBeNull();
    expect(socket.sent()).toEqual([]);
  });

  it('opens a large image from the menu', async () => {
    await show(MY_TURN);
    await click(handCard(0));
    await click('app-card-menu .view');

    const image = page.querySelector<HTMLImageElement>('app-card-zoom img');
    expect(image?.alt).toBe('Pikachu');
    expect(decodeURIComponent(image!.src)).toContain('<title>large</title>');

    find('app-card-zoom dialog').dispatchEvent(new Event('close'));
    await settle();
    expect(page.querySelector('app-card-zoom')).toBeNull();
  });

  it('closes the large image when the match ends', async () => {
    await show(MY_TURN);
    await click(handCard(0));
    await click('app-card-menu .view');
    expect(page.querySelector('app-card-zoom')).not.toBeNull();

    await show(FINISHED);
    expect(page.querySelector('app-card-zoom')).toBeNull();
    expect(page.querySelector('app-result')).not.toBeNull();
  });

  it('moves the focus to the menu again when the keyboard picks another hand card', async () => {
    await show(MY_TURN);
    await click(handCard(0));
    expect(document.activeElement?.closest('app-card-menu')).not.toBeNull();

    find(handCard(1)).focus();
    await click(handCard(1));
    expect(page.querySelectorAll('app-card-menu')).toHaveLength(1);
    expect(document.activeElement?.closest('app-card-menu')).not.toBeNull();
  });

  it('only unfolds the hand on the first tap', async () => {
    await show(MY_TURN);
    const card = find(handCard(0));
    card.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    card.click();
    await settle();
    expect(find('app-hand').classList).toContain('is-open');
    expect(page.querySelector('app-card-menu')).toBeNull();

    card.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    card.click();
    await settle();
    expect(page.querySelector('app-card-menu')).not.toBeNull();
  });

  it('opens a hand card with the first tap while a board target is being chosen', async () => {
    await show(KNOCKOUT);
    expect(find('app-hand').classList).not.toContain('is-open');
    const card = find(handCard(0));
    card.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    card.click();
    await settle();
    // No play for a hand card while choosing: it opens large
    expect(page.querySelector('app-card-zoom')).not.toBeNull();
  });

  it('builds ChooseOpening from the Basic Pokémon of the hand', async () => {
    await show(SETUP);
    expect(page.querySelectorAll('app-opening li')).toHaveLength(2);
    expect(page.querySelectorAll('.bench--foe .back')).toHaveLength(1);
    expect(find('app-opening .confirm').hasAttribute('disabled')).toBe(true);

    await click('app-opening li:nth-child(2) .to-active');
    await click('app-opening li:nth-child(1) .to-bench');
    await click('app-opening .confirm');

    expect(socket.sent()).toEqual([{ type: 'ChooseOpening', active: 'p1-23', bench: ['p1-21'] }]);
  });

  it('never puts the same card in both places, nor more than five on the Bench', async () => {
    const hand = Array.from({ length: 7 }, (_, index) => ({
      instanceId: `p1-${index}`,
      cardId: 't-1',
    }));
    await show({ ...SETUP, view: { ...SETUP.view, own: { ...SETUP.view.own, hand } } });

    await click('app-opening li:nth-child(1) .to-active');
    await click('app-opening li:nth-child(1) .to-bench');
    expect(find('app-opening .confirm').hasAttribute('disabled')).toBe(true);
    for (const place of [2, 3, 4, 5]) await click(`app-opening li:nth-child(${place}) .to-bench`);
    expect(find('app-opening li:nth-child(6) .to-bench').hasAttribute('disabled')).toBe(true);
    await click('app-opening li:nth-child(7) .to-active');
    await click('app-opening .confirm');

    expect(socket.sent()).toEqual([
      { type: 'ChooseOpening', active: 'p1-6', bench: ['p1-0', 'p1-1', 'p1-2', 'p1-3', 'p1-4'] },
    ]);
  });

  it('resolves the extra draws before the opening', async () => {
    await show(EXTRA_DRAWS);
    expect(page.querySelector('app-opening')).toBeNull();
    await click('.draws button', 'Draw 2 cards');

    expect(socket.sent()).toEqual([
      {
        type: 'ResolveChoice',
        expectedVersion: 1,
        choiceId: 'p1-extra-draws',
        selection: ['2'],
      },
    ]);
  });

  it('resolves a new Active after a knockout, from the Bench', async () => {
    await show(KNOCKOUT);
    expect(find('.prompt').textContent).toContain('Choose your new Active Pokémon');
    expect(document.activeElement).toBe(find('.bench--me app-pokemon .card'));
    await click('.bench--me app-pokemon:nth-of-type(2) .card');

    expect(socket.sent()).toEqual([
      {
        type: 'ResolveChoice',
        expectedVersion: 14,
        choiceId: 'p1-promote-14',
        selection: ['p1-14'],
      },
    ]);
  });

  it('says that the opponent is choosing', async () => {
    const choice = { kind: 'PROMOTE_ACTIVE' as const, details: null };
    await show({ ...THEIR_TURN, view: { ...THEIR_TURN.view, choice } });
    expect(find('.prompt').textContent).toContain('Your opponent is choosing a new Active Pokémon');
  });

  it('shows events as notices, damage and a log by turn, newest first', async () => {
    await show(MY_TURN);
    await show(THEIR_TURN);
    await show(KNOCKOUT);

    expect(page.querySelectorAll('app-notices .events .notice').length).toBeLessThanOrEqual(3);
    expect([...page.querySelectorAll('.hit')].map((hit) => hit.textContent)).toEqual([
      '-10',
      '-40',
    ]);
    expect(find('.hit', '-10').classList).toContain('hit--foe');
    expect(find('.hit', '-40').classList).not.toContain('hit--foe');

    await click('.turn');
    expect([...page.querySelectorAll('.log h3')].map((title) => title.textContent)).toEqual([
      'Turn 4',
      'Turn 3',
    ]);
    const lines = [...page.querySelectorAll('.log li span')].map((line) => line.textContent);
    expect(lines[0]).toBe('You have to choose a new Active Pokémon.');
    expect(lines).toContain('Your Froakie was Knocked Out.');
    expect(lines).toContain('Froakie took 40 damage (Weakness).');
    expect(lines.at(-1)).toBe('Your turn.');

    await settle(1200);
    expect(page.querySelector('.hit')).toBeNull();
    await settle(20_000);
    expect(page.querySelector('app-notices .events .notice')).toBeNull();
  });

  it('logs recovered events with a single notice and no animations', async () => {
    const template = MY_TURN.events[0]!;
    const drawn = Array.from({ length: 10 }, (_, seq) => ({
      ...template,
      seq,
      type: 'CARDS_DRAWN',
      payload: { count: 2 },
    }));
    const events = [...drawn, ...KNOCKOUT.events];
    expect(events).toHaveLength(15);
    await show({ ...KNOCKOUT, events }, true);

    const notices = () =>
      [...page.querySelectorAll('app-notices .events .notice')].map((notice) => notice.textContent);
    expect(notices()).toEqual([
      '15 events added to the log. Knocked Out: your Froakie. Your opponent took 1 Prize card.',
    ]);
    expect(page.querySelector('.hit')).toBeNull();
    await click('.turn');
    expect(page.querySelectorAll('.log .lines li')).toHaveLength(15);

    await settle(6000);
    expect(notices()).toEqual([]);

    await show(FINISHED);
    expect(notices()).toEqual(['The match ended.']);
  });

  it('shows the result with the way back to the lobby', async () => {
    await show(FINISHED);
    const result = find('app-result');
    expect(result.textContent).toContain('You win');
    expect(result.textContent).toContain('You took your last Prize card.');
    expect(result.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(find('.scene').hasAttribute('inert')).toBe(true);
  });

  it.each([
    ['p2', 'CONCEDE', 'Your opponent wins', 'You conceded.'],
    ['p2', 'DECK_OUT', 'Your opponent wins', 'You had no cards left to draw.'],
    [null, 'NO_POKEMON', "It's a draw", 'at the same time'],
  ] as const)('explains the result %s by %s', async (winner, reason, title, text) => {
    await show({ ...FINISHED, view: { ...FINISHED.view, result: { winner, reason } } });
    expect(find('app-result').textContent).toContain(title);
    expect(find('app-result').textContent).toContain(text);
  });

  it('does not remember an autoplay the browser refused', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('NotAllowedError'));
    await show(MY_TURN);
    await settle();
    await click('app-match-settings button');
    expect(find('app-match-settings .menu').textContent).toContain('Play background');
    expect(localStorage.getItem('pd.boardBackdropPaused')).toBeNull();
  });

  it('plays the arena, remembers a pause and keeps the still under reduced motion', async () => {
    await show(MY_TURN);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    await click('app-match-settings button');
    await click('app-match-settings .menu button', 'Pause background');
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(localStorage.getItem('pd.boardBackdropPaused')).toBe('true');

    fixture.destroy();
    page.remove();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    await show(MY_TURN);
    vi.unstubAllGlobals();
    expect(page.querySelector('video')).toBeNull();
  });
});
