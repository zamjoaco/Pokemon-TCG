import { TestBed } from '@angular/core/testing';
import { defer, of, throwError } from 'rxjs';
import { CardCatalog } from '../cards/card-catalog';
import { MatchSocket } from '../match-socket/match-socket';
import { MatchSocketMessage } from '../match-socket/match.models';
import { BoardCards } from './board-cards';
import { boardLayout } from './board-layout';
import { energyCardType } from './card-types';
import { messageText, reasonText } from './rejection-text';
import { FakeMatchSocket } from './testing/fakes';
import { CARDS } from './testing/fixtures';

describe('boardLayout', () => {
  const px = (value: string | undefined) => parseFloat(value!);

  it('fills a 16:9 window', () => {
    const { wide, vars } = boardLayout(1920, 1080);
    expect(wide).toBe(false);
    expect(px(vars['--frame-w'])).toBe(1920);
    expect(px(vars['--scale'])).toBeCloseTo(1920 / 1310);
  });

  it('stops widening from 21:9 on', () => {
    const limit = boardLayout(2100, 900);
    const wider = boardLayout(3200, 900);
    expect(limit.wide).toBe(false);
    expect(wider.wide).toBe(true);
    expect(wider.vars).toEqual(limit.vars);
  });

  it.each([
    [1310, 714],
    [1024, 1366],
    [3440, 1300],
  ])('covers the frame and keeps the halfway lines together at %sx%s', (width, height) => {
    const { vars } = boardLayout(width, height);
    const art = px(vars['--arena-w']) / 1262;
    const top = px(vars['--arena-y']);
    const line = height / 2 + (340 - 357) * px(vars['--scale']);
    expect(top + 455.5 * art).toBeCloseTo(line);
    expect(top).toBeLessThanOrEqual(0.001);
    expect(top + 848 * art).toBeGreaterThanOrEqual(height - 0.001);
    expect(px(vars['--arena-w'])).toBeGreaterThanOrEqual(px(vars['--frame-w']) - 0.001);
  });
});

describe('texts', () => {
  it('lists every missing Energy', () => {
    const missing = [
      { type: 'Fire', count: 1 },
      { type: 'Colorless', count: 2 },
    ];
    expect(reasonText('INSUFFICIENT_ENERGY', { missing })).toBe(
      'You need 1 more Fire and 2 more Colorless Energy.',
    );
    expect(reasonText('INSUFFICIENT_ENERGY', null)).toBe('You need more Energy.');
  });

  it('has a sentence for a transport error', () => {
    const message: MatchSocketMessage = { type: 'ERROR', code: 'CONNECTION_LOST', details: {} };
    expect(messageText(message)).toContain('connection was lost');
  });
});

describe('energyCardType', () => {
  it('reads the type from the name when the card has no types', () => {
    expect(energyCardType(CARDS.find((card) => card.name === 'Water Energy'))).toBe('water');
    expect(energyCardType({ ...CARDS[4]!, name: 'Double Colorless Energy' })).toBe('colorless');
    expect(energyCardType(undefined)).toBe('colorless');
  });
});

describe('BoardCards', () => {
  afterEach(() => vi.useRealTimers());

  it('asks once per card and retries a failed request', async () => {
    vi.useFakeTimers();
    const froakie = CARDS[0]!;
    let attempts = 0;
    const cards = vi.fn(() =>
      defer(() =>
        attempts++ ? of(new Map([[froakie.id, froakie]])) : throwError(() => new Error('down')),
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        BoardCards,
        { provide: MatchSocket, useClass: FakeMatchSocket },
        { provide: CardCatalog, useValue: { cards } },
      ],
    });
    const board = TestBed.inject(BoardCards);
    const view = { hand: [{ instanceId: 'p1-1', cardId: froakie.id }] };
    board.learn(view);
    board.learn(view);
    expect(board.name('p1-1')).toBe('a card');

    await vi.advanceTimersByTimeAsync(3000);
    expect(board.name('p1-1')).toBe('Froakie');
    expect(cards).toHaveBeenCalledTimes(1);
  });
});
