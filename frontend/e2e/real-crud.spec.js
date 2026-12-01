import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const enabled = process.env.KANBAN_E2E_REAL_CRUD === '1';

function fixtureSession(file = 'e2e-session.json') {
  return JSON.parse(readFileSync(new URL(`../../backend/target/${file}`, import.meta.url), 'utf8'));
}

async function login(page, session) {
  await page.unroute('https://auth.kanban.test/**');
  await page.route('https://auth.kanban.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/token')) return route.fulfill({ json: session });
    if (path.endsWith('/user')) return route.fulfill({ json: session.user });
    if (path.endsWith('/logout')) return route.fulfill({ status: 204 });
    return route.fulfill({ status: 400, json: { message: 'Unexpected isolated auth fixture request' } });
  });
  if (!/\/login(?:\?next=%2Fdashboard)?$/.test(page.url())) {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
  }
  await page.getByLabel('Email (required)').fill(session.user.email);
  await page.getByLabel('Password (required)').fill('fixture-only-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My boards', level: 1 })).toBeVisible();
}

test('real Java and PostgreSQL board/card lifecycle through browser', async ({ page }, testInfo) => {
  test.skip(!enabled, 'Run with the isolated backend fixture and KANBAN_E2E_REAL_CRUD=1.');
  // No /api routes are intercepted: browser → Vite proxy → Java → local PostgreSQL.
  const name = `Browser ${testInfo.project.name} ${Date.now()}`;
  await login(page, fixtureSession());
  await page.getByRole('button', { name: 'New board' }).click();
  await page.getByLabel('Board name (required)').fill(name);
  await page.getByRole('button', { name: 'Create board', exact: true }).click();
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Add card to To Do' }).click();
  await page.getByLabel('Title (required)').fill('Persisted task');
  await page.getByLabel(/Description \(optional/).fill('Saved by Java to PostgreSQL');
  await page.getByLabel('Due date (optional)').fill('2027-03-04');
  await page.getByLabel('Priority', { exact: true }).selectOption('HIGH');
  await page.getByRole('button', { name: 'Create card', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Board activity' })).toHaveText('Card created.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Persisted task', exact: true })).toBeVisible();
  await expect(page.getByText('Saved by Java to PostgreSQL', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit card Persisted task' }).click();
  await page.getByLabel(/Description \(optional/).fill('');
  await page.getByLabel('Due date (optional)').fill('');
  await page.getByRole('button', { name: 'Save card' }).click();
  await expect(page.getByRole('status', { name: 'Board activity' })).toHaveText('Card updated.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Persisted task', exact: true })).toBeVisible();
  await expect(page.getByText('Saved by Java to PostgreSQL', { exact: true })).toHaveCount(0);
  await expect(page.locator('time')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit card Persisted task' }).click();
  await page.getByLabel('Move to column').selectOption({ label: 'In Progress' });
  await page.getByRole('button', { name: 'Move Persisted task to selected column' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status', { name: 'Board activity' })).toHaveText('Card moved.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  const inProgress = page.getByRole('region', { name: 'In Progress', exact: true });
  await expect(inProgress.getByRole('heading', { name: 'Persisted task', exact: true })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', await page.locator('body').evaluate((el) => el.clientWidth));
  await page.screenshot({ path: `.tools/screenshots/real-workspace-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Edit card Persisted task' }).click();
  await page.getByRole('button', { name: 'Delete card Persisted task' }).click();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByRole('status', { name: 'Board activity' })).toHaveText('Card deleted.');
  await page.getByRole('button', { name: 'Edit board', exact: true }).click();
  await page.getByLabel('Board name (required)').fill(`${name} renamed`);
  await page.getByRole('button', { name: 'Save board' }).click();
  await expect(page.getByRole('heading', { name: `${name} renamed`, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Delete board', exact: true }).click();
  await expect(page.getByText(/All columns and cards in this board will also be deleted/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(page.getByRole('heading', { name: 'My boards', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: `${name} renamed`, exact: true })).toHaveCount(0);
});


test('owner shares a private board, editor saves across reloads, and removal revokes access', async ({ page, context, request }, testInfo) => {
  test.skip(!enabled, 'Run with the isolated backend fixture and KANBAN_E2E_REAL_CRUD=1.');
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const owner = fixtureSession();
  const editor = fixtureSession('e2e-editor-session.json');
  const logOut = async () => {
    const dashboard = page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'My boards' });
    await dashboard.click();
    await expect(page.getByRole('heading', { name: 'My boards', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Log out', exact: true }).click();
    await expect(page.getByLabel('Email (required)')).toBeVisible({ timeout: 15_000 });
  };
  const name = `Release planning ${testInfo.project.name}`;
  await login(page, owner);
  await page.getByRole('button', { name: 'New board' }).click();
  await page.getByLabel('Board name (required)').fill(name);
  await page.getByRole('button', { name: 'Create board', exact: true }).click();
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  const boardPath = new URL(page.url()).pathname;
  const membersUrl = new URL(`/api${boardPath}/members`, page.url());
  const unavailable = page.getByText('This board is unavailable.', { exact: false });
  const headers = { Authorization: `Bearer ${owner.access_token}` };
  const editorHeaders = { Authorization: `Bearer ${editor.access_token}` };
  const boardUrl = new URL(`/api${boardPath}`, page.url()).href;
  expect((await request.get(boardUrl, { headers: editorHeaders })).status()).toBe(404);
  const sharingId = editor.user.id;

  const share = page.getByRole('button', { name: 'Share', exact: true });
  await share.click();
  const dialog = page.getByRole('dialog', { name: 'Share board' });
  await expect(dialog.getByText('This board is private.', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(dialog).toHaveJSProperty('open', true);
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
  const idField = dialog.getByRole('textbox', { name: 'Editor’s sharing ID' });
  const add = dialog.getByRole('button', { name: 'Add editor' });
  await idField.fill('ffffffff-ffff-4fff-8fff-ffffffffffff');
  await add.click();
  await expect(dialog.getByRole('alert')).toHaveText('No account matches that sharing ID.');
  await idField.fill(sharingId);
  await add.click();
  await expect(dialog.getByRole('status')).toHaveText('Editor added.');
  await expect(dialog.getByRole('listitem')).toHaveCount(1);
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', await page.locator('body').evaluate((el) => el.clientWidth));
  await page.screenshot({ path: testInfo.outputPath('share-board.png'), fullPage: true });
  const remove = dialog.getByRole('button', { name: `Remove editor ${sharingId}` });
  await remove.click();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('confirm-removal.png'), fullPage: true });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(remove).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(share).toBeFocused();
  await share.click();
  await remove.click();
  await dialog.getByRole('button', { name: 'Remove access' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Editor access removed.', { timeout: 15_000 });
  await expect(dialog.getByText('This board is private.', { exact: false })).toBeVisible();
  await idField.fill(sharingId);
  await add.click();
  await expect(dialog.getByRole('status')).toHaveText('Editor added.', { timeout: 15_000 });
  await dialog.getByRole('button', { name: 'Close' }).click();

  await logOut();
  await login(page, editor);
  const sharingIdButton = page.getByRole('button', { name: 'Your sharing ID' });
  await sharingIdButton.click();
  const identityDialog = page.getByRole('dialog', { name: 'Your sharing ID' });
  expect(await identityDialog.getByRole('textbox', { name: 'Sharing ID' }).inputValue()).toBe(sharingId);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await identityDialog.getByRole('button', { name: 'Copy ID' }).click();
  await expect(identityDialog.getByRole('status')).toHaveText('Sharing ID copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(sharingId);
  await page.screenshot({ path: testInfo.outputPath('sharing-id.png'), fullPage: true });
  await page.keyboard.press('Escape');
  await expect(sharingIdButton).toBeFocused();
  const shared = page.getByRole('link', { name, exact: true });
  await expect(shared).toHaveAccessibleDescription(/Shared with you/);
  await shared.click();
  await expect(page.getByText('Shared with you', { exact: false })).toBeVisible();
  for (const control of ['Share', 'Edit board', 'Delete board']) {
    await expect(page.getByRole('button', { name: control, exact: true })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Add card to To Do' }).click();
  await page.getByLabel('Title (required)').fill('Saved by the editor');
  await page.getByRole('button', { name: 'Create card', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Saved by the editor' })).toBeVisible();
  const ownerRead = await request.get(boardUrl, { headers });
  expect(ownerRead.status()).toBe(200);
  const card = (await ownerRead.json()).columns[0].cards[0];
  expect(card.title).toBe('Saved by the editor');
  const update = await request.put(new URL(`/api/cards/${card.id}`, page.url()).href, {
    headers, data: { title: 'Updated by the owner', priority: 'MEDIUM' },
  });
  expect(update.status()).toBe(200);
  await page.getByRole('link', { name: 'All boards' }).click();
  await shared.click();
  await expect(page.getByRole('heading', { name: 'Updated by the owner' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('editor-board.png'), fullPage: true });
  await page.getByRole('button', { name: 'Edit card Updated by the owner' }).click();
  expect((await request.delete(`${membersUrl.href}/${sharingId}`, { headers })).status()).toBe(200);
  await page.getByLabel('Title (required)').fill('Must not be saved');
  await page.getByRole('button', { name: 'Save card' }).click();
  // A rejected save triggers a fresh board request to distinguish revocation from a deleted card.
  await expect(unavailable).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: 'All boards' }).click();
  await expect(page.getByRole('heading', { name: 'No boards yet' })).toBeVisible();
});
