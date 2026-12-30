import { createRoom, enterCode, expect, test } from './players';

test('each host gets a room with its own code and waits there', async ({ host, guest }) => {
  const code = await createRoom(host);
  const otherCode = await createRoom(guest);

  expect(otherCode).not.toBe(code);
});

test('the host can copy the code', async ({ host }) => {
  await host.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const code = await createRoom(host);

  await host.getByRole('button', { name: 'Copy code' }).click();

  await expect(host.getByText('Copied', { exact: true })).toBeVisible();
  expect(await host.evaluate(() => navigator.clipboard.readText())).toBe(code);
});

test('the host keeps the room after a reload', async ({ host }) => {
  const code = await createRoom(host);

  await host.reload();

  await expect(host.getByText(code, { exact: true })).toBeVisible();
  await expect(host.getByText('Waiting for your opponent…')).toBeVisible();
});

test('a wrong code shows the error and leaves both players where they were', async ({
  host,
  guest,
}) => {
  const code = await createRoom(host);
  const wrongCode = code === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ';
  await enterCode(guest, wrongCode);
  const dialog = guest.getByRole('dialog', { name: 'Enter code' });

  await dialog.getByRole('button', { name: 'Join' }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'No room with that code. Check it with your friend.',
  );
  await expect(guest).toHaveURL('/');
  await expect(host.getByText('Waiting for your opponent…')).toBeVisible();

  // Typing again clears the error.
  await dialog.getByLabel('Room code').fill('ABC');
  await expect(dialog.getByRole('alert')).toBeEmpty();
});

test('the join dialog accepts only a complete code, in any case and with spaces', async ({
  guest,
}) => {
  await enterCode(guest, 'abc');
  const dialog = guest.getByRole('dialog', { name: 'Enter code' });
  const input = dialog.getByLabel('Room code');
  const join = dialog.getByRole('button', { name: 'Join' });
  await expect(join).toBeDisabled();

  await input.fill(' abc def ');
  await expect(input).toHaveValue('ABCDEF');
  await expect(join).toBeEnabled();

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await guest.getByRole('button', { name: 'Enter code' }).click();
  await expect(input).toHaveValue('');
});

test('the address of a match does not let anyone else in', async ({ host, guest }) => {
  await createRoom(host);

  await guest.goto(host.url());

  await expect(guest).toHaveURL('/');
  await expect(guest.getByRole('heading', { name: 'Play a friend' })).toBeVisible();
});
