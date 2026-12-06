// Main user actions, run against the real app code in a fake browser (see
// helpers/fakeDom.mjs): the start page appears, and every app on it opens its
// own address. No browser or network is used.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { FakeEvent, byClass, byLabel, find, installFakeDom } from './helpers/fakeDom.mjs';
import { MISTL_URL } from '../src/utils/mistl.ts';

// The fake browser must exist before the app is loaded.
const env = installFakeDom();
const { App } = await import('../src/app.tsx');

const note = { id: 'a', url: 'https://example.com/note/', title: 'Note', hostname: 'example.com', addedAt: 2 };
const draw = { id: 'b', url: 'https://apps.example.org/draw/', title: 'Draw', hostname: 'apps.example.org', addedAt: 1 };
const OPEN_ARGS = ['_blank', 'noopener,noreferrer'];

let container = null;

async function launch({ saved, catalog = [], firstVisit = false } = {}) {
  env.storage.clear();
  env.opened.length = 0;
  env.fetched.length = 0;
  env.setCatalog(catalog);
  if (!firstVisit) env.storage.setItem('tc-home-onboarding-done', '1');
  if (saved) env.storage.setItem('tc-home-sites', JSON.stringify(saved));

  container = env.document.createElement('div');
  env.document.body.appendChild(container);
  await act(() => render(h(App), container));
  // Let the catalog request settle.
  await act(() => new Promise((resolve) => setImmediate(resolve)));
}

afterEach(() => {
  if (!container) return;
  act(() => render(null, container));
  container.remove();
  container = null;
});

const tiles = () => byClass(container, 'app-tile');
// The tile's icon shows the title's first letter until a real icon loads, so
// read the title from the name element.
const titleOf = (tile) => byClass(tile, 'app-name')[0]?.textContent;
const tileTitles = () => tiles().map(titleOf);
const tileFor = (title) => tiles().find((tile) => titleOf(tile) === title);

function discoverBackdrop() {
  let node = find(container, (el) => el.localName === 'h2' && el.textContent === 'Discover');
  while (node && !node.hasClass('modal-backdrop')) node = node.parentNode;
  return node;
}

test('a first visit shows the welcome guide over the start page', async () => {
  await launch({ firstVisit: true });
  assert.ok(find(container, (el) => el.hasClass('shell')), 'start page is rendered');
  const guide = find(container, (el) => el.getAttribute('role') === 'dialog');
  assert.ok(guide, 'welcome guide is shown');
  assert.match(guide.textContent, /TC Home へようこそ/);
});

test('the start page shows the toolbar and every saved app', async () => {
  await launch({ saved: [note, draw] });
  assert.ok(find(container, (el) => el.hasClass('shell')), 'start page is rendered');
  assert.equal(find(container, (el) => el.getAttribute('role') === 'dialog'), null, 'no guide for returning visitors');
  for (const label of ['Discover', 'Settings', 'Sync', 'Edit']) {
    assert.ok(byLabel(container, label), `${label} control is present`);
  }
  assert.deepEqual(tileTitles(), ['Note', 'Draw']);
  assert.equal(byClass(container, 'app-grid-empty').length, 0);
});

test('an empty start page points to the recommended apps', async () => {
  await launch();
  const empty = byClass(container, 'app-grid-empty')[0];
  assert.ok(empty, 'empty state is shown');
  assert.match(empty.textContent, /No saved sites yet/);
  assert.equal(discoverBackdrop().hasClass('open'), false);

  const browse = find(empty, (el) => el.localName === 'button' && el.textContent === 'Recommended apps');
  await act(() => browse.click());
  assert.equal(discoverBackdrop().hasClass('open'), true);
});

test('the first-run recommendations lead with MISTL even before it is in the registry', async () => {
  await launch({ firstVisit: true, catalog: [
    { ...note, description: { en: 'Write and organize notes', ja: 'ノートを書いて整理する' } },
    { ...draw, title: 'TC Note' },
  ] });

  const start = find(container, (el) => el.localName === 'button' && el.textContent === 'はじめる');
  await act(() => start.click());

  const list = byClass(container, 'ob-browse-list')[0];
  const intro = list.firstChild;
  assert.ok(intro.hasClass('mistl-intro'));
  assert.match(intro.textContent, /personal cloud.*TC apps can use its AI and storage/);
  assert.equal(find(intro, (el) => el.localName === 'a').getAttribute('href'), MISTL_URL);
  assert.deepEqual(byClass(list, 'browse-description').map((el) => el.textContent), ['Write and organize notes']);
});

test('Discover leads with one MISTL entry and uses the registry link even when searching by its purpose', async () => {
  const mistl = { id: 'mistl', url: 'https://mistl.example.org/', title: 'MISTL', addedAt: 1 };
  await launch({ catalog: [
    { ...note, description: 'Write and organize notes' },
    { ...draw, title: 'MistLib' },
    mistl,
  ] });
  await act(() => byLabel(container, 'Discover').click());

  const discover = discoverBackdrop();
  const list = byClass(discover, 'browse-list')[0];
  const intro = list.firstChild;
  assert.ok(intro.hasClass('mistl-intro'));
  assert.equal(find(intro, (el) => el.localName === 'a').getAttribute('href'), mistl.url);
  assert.deepEqual(byClass(list, 'browse-meta').map((el) => el.firstChild.textContent), ['Note', 'MistLib']);
  assert.deepEqual(byClass(list, 'browse-description').map((el) => el.textContent), ['Write and organize notes']);

  const search = find(discover, (el) => el.getAttribute('placeholder') === 'Search apps…');
  await act(() => {
    search.value = 'personal cloud';
    search.dispatchEvent(new FakeEvent('input'));
  });
  assert.equal(list.childNodes.length, 1);
  assert.equal(find(list, (el) => el.localName === 'a').getAttribute('href'), mistl.url);
});

test('choosing an app opens its own address in a new tab', async () => {
  await launch({ saved: [note, draw] });
  await act(() => tileFor('Draw').click());
  await act(() => tileFor('Note').click());
  assert.deepEqual(env.opened, [
    [draw.url, ...OPEN_ARGS],
    [note.url, ...OPEN_ARGS],
  ]);
});

test('while editing, choosing an app edits it instead of opening it', async () => {
  await launch({ saved: [note, draw] });
  await act(() => byLabel(container, 'Edit').click());
  assert.ok(byLabel(container, 'Done editing'), 'edit mode is on');

  await act(() => tileFor('Note').click());
  assert.deepEqual(env.opened, []);
  const address = find(container, (el) => el.getAttribute('id') === 'site-url');
  assert.equal(address.getAttribute('value'), note.url);

  await act(() => byLabel(container, 'Done editing').click());
  await act(() => tileFor('Draw').click());
  assert.deepEqual(env.opened, [[draw.url, ...OPEN_ARGS]]);
});

test('an app added from the recommendations appears on the page and opens', async () => {
  await launch({ catalog: [note] });
  await act(() => byLabel(container, 'Discover').click());
  assert.equal(discoverBackdrop().hasClass('open'), true);

  await act(() => byLabel(container, 'Note を追加').click());
  assert.deepEqual(tileTitles(), ['Note']);
  assert.equal(JSON.parse(env.storage.getItem('tc-home-sites'))[0].url, note.url);

  await act(() => tileFor('Note').click());
  assert.deepEqual(env.opened, [[note.url, ...OPEN_ARGS]]);
});
