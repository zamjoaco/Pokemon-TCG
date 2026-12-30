import { Locator, Page } from '@playwright/test';
import { createRoom, enterCode, expect, test } from './players';

/** With 60-card decks one player runs out of cards well before this. */
const MAX_MOVES = 200;

// No match can start until the demo decks exist: joining a room answers HTTP 500 (#106).
test.fixme('two players play a match until one wins', async ({ host, guest }) => {
  test.setTimeout(10 * 60_000);
  // On its first start the backend is still importing the cards when it begins to answer.
  await expect
    .poll(async () => (await host.request.get('/api/cards?ids=xy1-1')).json(), { timeout: 120_000 })
    .toHaveLength(1);

  const code = await createRoom(host);
  await enterCode(guest, code);
  await guest.getByRole('button', { name: 'Join' }).click();
  await expect(guest).toHaveURL(host.url());

  for (let move = 0; move < MAX_MOVES; move++) {
    const player = await nextPlayer(host, guest);
    if (await result(player).isVisible()) break;
    await makeMove(player);
  }

  await expect(result(host)).toBeVisible();
  await expect(result(guest)).toBeVisible();
  const titles = [await result(host).innerText(), await result(guest).innerText()];
  expect(titles.map((title) => title.toLowerCase()).sort()).toEqual([
    'you win',
    'your opponent wins',
  ]);
});

const result = (page: Page): Locator =>
  page.getByRole('heading', { name: /^(You win|Your opponent wins|It's a draw)$/ });
const opening = (page: Page): Locator =>
  page.getByRole('heading', { name: 'Choose your opening Pokémon' });
const extraDraws = (page: Page): Locator =>
  page.getByRole('heading', { name: 'Draw extra cards?' });
const promotion = (page: Page): Locator => page.getByText('Choose your new Active Pokémon');
/** Enabled only in the player's own turn, with nothing else to answer first. */
const endTurn = (page: Page): Locator =>
  page.getByRole('button', { name: 'End turn', disabled: false });

/** Waits until one of the players has something to do, or sees the result. */
async function nextPlayer(...players: Page[]): Promise<Page> {
  let next: Page | undefined;
  await expect
    .poll(
      async () => {
        for (const player of players) {
          const pending = [result, opening, extraDraws, promotion, endTurn].map((find) =>
            find(player).isVisible(),
          );
          if ((await Promise.all(pending)).includes(true)) next = player;
        }
        return next !== undefined;
      },
      { message: 'one of the players can move', timeout: 15_000 },
    )
    .toBe(true);
  return next!;
}

/** Answers what the board asks for, or plays a whole turn. */
async function makeMove(player: Page): Promise<void> {
  if (await opening(player).isVisible()) {
    await placeOpening(player);
  } else if (await extraDraws(player).isVisible()) {
    await player.getByRole('button', { name: "Don't draw" }).click();
    await expect(extraDraws(player)).toBeHidden();
  } else if (await promotion(player).isVisible()) {
    await player
      .getByRole('group', { name: 'Your Bench', exact: true })
      .getByRole('button', { name: /^Your Benched / })
      .first()
      .click();
    await expect(promotion(player)).toBeHidden();
  } else {
    await playTurn(player);
  }
}

/** The first Basic goes to the Active spot and the second one, if any, to the Bench. */
async function placeOpening(player: Page): Promise<void> {
  const toActive = player.getByRole('button', { name: /: Active$/ });
  await toActive.first().click();
  if ((await toActive.count()) > 1) {
    await player
      .getByRole('button', { name: /: Bench$/ })
      .nth(1)
      .click();
  }
  await player.getByRole('button', { name: 'Place Pokémon' }).click();
  await expect(opening(player)).toBeHidden();
}

/** Benches the Basics in hand, attaches an Energy to the Active, then attacks or ends the turn. */
async function playTurn(player: Page): Promise<void> {
  const active = player.getByRole('button', { name: /^Your Active / });
  await benchBasics(player);

  const energy = player
    .getByRole('group', { name: /^Your hand/ })
    .getByRole('button', { name: /Energy$/ })
    .first();
  const canAttach = await player.getByText('not used yet', { exact: true }).isVisible();
  if (canAttach && (await energy.isVisible())) {
    // The focus unfolds the hand. The cards overlap, and only the left edge of each one is free.
    await energy.focus();
    await energy.click({ position: { x: 8, y: 40 } });
    await player.getByRole('button', { name: /^Attach to a Pokémon/ }).click();
    await active.click();
    await expect(player.getByText('used', { exact: true })).toBeVisible();
    await expect(endTurn(player)).toBeVisible();
  }

  await active.click();
  const menu = player.getByRole('group', { name: /: actions$/ });
  await expect(menu).toBeVisible();
  // The menu also has a "View" button for the card. The last attack is the strongest one.
  const attack = menu.getByRole('button', { name: /^(?!View )/, disabled: false }).last();
  if (await attack.isVisible()) {
    await attack.click();
  } else {
    await player.keyboard.press('Escape');
    await endTurn(player).click();
  }
  await expect(endTurn(player)).toBeHidden();
}

/**
 * Puts the Basics of the hand on the Bench while there is room, so a knockout leaves something to
 * promote and the match can end by Prizes. The demo decks have only Basic Pokémon and Energy.
 */
async function benchBasics(player: Page): Promise<void> {
  const hand = player.getByRole('group', { name: /^Your hand/ });
  const basic = hand.getByRole('button', { name: /^(?!.*Energy$)/ }).first();
  // A Bench of five, so it never takes more than that.
  for (let placed = 0; placed < 5 && (await basic.isVisible()); placed++) {
    const before = (await hand.getAttribute('aria-label')) ?? '';
    // The focus unfolds the hand. The cards overlap, and only the left edge of each one is free.
    await basic.focus();
    await basic.click({ position: { x: 8, y: 40 } });
    const put = player.getByRole('button', { name: /^Put on Bench/, disabled: false });
    if (!(await put.isVisible())) {
      await player.keyboard.press('Escape');
      return;
    }
    await put.click();
    await expect(hand).not.toHaveAttribute('aria-label', before);
  }
}
