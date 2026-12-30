import { test as base, expect, Page } from '@playwright/test';

/** Two players, each in a browser context of their own, with the lobby open. */
export const test = base.extend<{ host: Page; guest: Page }>({
  host: async ({ browser }, use) => {
    const context = await browser.newContext();
    await use(await openLobby(await context.newPage()));
    await context.close();
  },
  guest: async ({ browser }, use) => {
    const context = await browser.newContext();
    await use(await openLobby(await context.newPage()));
    await context.close();
  },
});

export { expect };

async function openLobby(page: Page): Promise<Page> {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Play a friend' })).toBeVisible();
  return page;
}

/** Creates a room, waits for the waiting room and returns the code it shows. */
export async function createRoom(host: Page): Promise<string> {
  await host.getByRole('button', { name: 'Create room' }).click();
  await expect(host).toHaveURL(/\/match\/[^/]+$/);
  await expect(host.getByRole('heading', { name: 'Room code' })).toBeVisible();
  await expect(host.getByText('Waiting for your opponent…')).toBeVisible();
  // Six characters, without the ones that look alike (0/O, 1/I/L).
  return host.getByText(/^[A-HJKMNP-Z2-9]{6}$/).innerText();
}

/** Opens the join dialog and types the code. It does not send it. */
export async function enterCode(guest: Page, code: string): Promise<void> {
  await guest.getByRole('button', { name: 'Enter code' }).click();
  await guest.getByLabel('Room code').fill(code);
}
