// Opens the built app (dist/) in two real Chromium processes and checks sync
// the way a user does it: join by invite link, change sites and settings on
// both sides, reload each side, leave, and join again. The relays run inside
// this process and nothing outside the machine is contacted.
//
// Run `npm run test:room`. It needs the browser once:
//   npx playwright-core install --only-shell chromium
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkRoom } from '@tik-choco/mistseed/testing';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const url = server.resolvedUrls.local[0];
const pages = {};

const readState = (page) => page.evaluate(`({
  sites: localStorage.getItem('tc-home-sites'),
  accent: JSON.parse(localStorage.getItem('tc-home-settings') ?? '{}').accentColor,
  connected: Boolean(document.querySelector('.sync-status-pill.connected')),
  peers: Number.parseInt(document.querySelector('.sync-count')?.textContent ?? '-1', 10),
  confirming: [...document.querySelectorAll('.modal-backdrop.open .sync-card')]
    .some((card) => !card.querySelector('.sync-count')),
})`);

const titles = (state) => JSON.parse(state.sites ?? '[]').map((site) => site.title);

async function until(what, test, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (!(await test())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting until ${what}`);
    await sleep(100);
  }
}

// The panels stay in the DOM while closed, so buttons are clicked by script
// where a user would first open the panel around them.
const press = (page, selector) => page.locator(selector).evaluate((button) => button.click());

async function addSite(page, title) {
  await press(page, '.edit-toggle');
  await page.locator('.app-add').click();
  // The panel clears its fields right after opening.
  await sleep(200);
  await page.locator('.add-card #site-url').fill(`https://${title}.example/`);
  await page.locator('.add-card #site-title').fill(title);
  await page.locator('.add-card button.primary').click();
  await press(page, '.edit-toggle');
}

// Each message also changes the accent colour, so settings are checked too.
const sentAccents = new Map();

async function changeAccent(page) {
  const before = (await readState(page)).accent;
  await page.locator('.accent-swatch[aria-pressed="false"]').first().evaluate((button) => button.click());
  await until('the accent colour changed', async () => (await readState(page)).accent !== before, 5_000);
  return (await readState(page)).accent;
}

const titleOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function bothInSync() {
  const [a, b] = await Promise.all([readState(pages.a), readState(pages.b)]);
  return [a, b].every((state) => state.connected && state.peers === 1 && !state.confirming)
    && titles(a).length > 0 && a.sites === b.sites && a.accent === b.accent;
}

const openInvite = (page, room) => page.goto(`${url}?room=${encodeURIComponent(room)}`);

async function acceptRemote(page) {
  await page.locator('.modal-backdrop.open .sync-card button.primary').click();
}

try {
  await checkRoom({
    browserType: chromium,
    url,
    log: console.log,

    prepare: (context, { name }) => context.addInitScript((player) => {
      localStorage.setItem('tc-home-onboarding-done', '1');
      if (player !== 'a' || localStorage.getItem('tc-home-sites') !== null) return;
      localStorage.setItem('tc-home-sites', JSON.stringify([
        { id: 'first', url: 'https://first.example/', title: 'first', hostname: 'first.example', addedAt: 1 },
      ]));
    }, name),

    async join(page, { room, name }) {
      pages[name] = page;
      await openInvite(page, room);
      if (name === 'b') {
        await until('b is asked about the state of a', async () => (await readState(page)).confirming);
        await acceptRemote(page);
        await until('b has the site of a', async () => titles(await readState(page)).includes('first'));
      }
    },

    // The room is in the address, so a reload returns to it without help.
    rejoin: (page, { room }) => {
      assert.equal(new URL(page.url()).searchParams.get('room'), room);
    },

    ready: bothInSync,

    async send(page, { text }) {
      await addSite(page, titleOf(text));
      sentAccents.set(text, await changeAccent(page));
    },

    async received(page, { text }) {
      const state = await readState(page);
      return titles(state).includes(titleOf(text)) && state.accent === sentAccents.get(text);
    },

    leave: (page) => press(page, '.sync-card button.danger'),

    async left(page, { room }) {
      await until('a sees nobody and b is disconnected', async () => {
        const [a, b] = await Promise.all([readState(pages.a), readState(pages.b)]);
        return a.peers === 0 && !b.connected && b.peers === 0;
      });
      assert.equal(new URL(pages.b.url()).searchParams.has('room'), false);

      const before = await readState(pages.b);
      await addSite(page, 'after-leave');
      const accent = await changeAccent(page);
      // Changes normally arrive within about a second.
      await sleep(5_000);
      const after = await readState(pages.b);
      assert.deepEqual([after.sites, after.accent], [before.sites, before.accent], 'b got a change after leaving');
      console.log('ok nothing arrives after leaving');

      await press(pages.b, '.sync-card .sync-actions button.primary');
      await until('b is asked again', async () => (await readState(pages.b)).confirming);
      await acceptRemote(pages.b);
      await until('both are in sync again', bothInSync);
      const again = await readState(pages.b);
      assert.ok(titles(again).includes('after-leave'));
      assert.equal(again.accent, accent);
      assert.equal(new URL(pages.b.url()).searchParams.get('room'), room);
      console.log('ok joining the same room again');
      return true;
    },
  });
} finally {
  await server.close();
}
