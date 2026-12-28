// Main user actions, run against the real app code in a fake browser (see
// helpers/fakeDom.mjs): the start page appears, and every app on it opens its
// own address. No browser or network is used.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { FakeEvent, byClass, byLabel, find, installFakeDom } from './helpers/fakeDom.mjs';
import { MISTL_URL } from '../src/utils/mistl.ts';
import { BUILT_IN_APPS } from '../src/utils/recommended.ts';

const guild = BUILT_IN_APPS.find((app) => app.title === 'TC Guild');
const music = BUILT_IN_APPS.find((app) => app.title === 'TC Music');

// The fake browser must exist before the app is loaded.
const env = installFakeDom();
const { App } = await import('../src/app.tsx');
const { requestOnboarding } = await import('../src/lib/onboarding.ts');

const note = { id: 'a', url: 'https://example.com/note/', title: 'Note', hostname: 'example.com', addedAt: 2 };
const draw = { id: 'b', url: 'https://apps.example.org/draw/', title: 'Draw', hostname: 'apps.example.org', addedAt: 1 };
const CACHE_KEY = 'tc-home-recommended-cache';
const OPEN_ARGS = ['_blank', 'noopener,noreferrer'];

let container = null;

async function launch({ saved, catalog = [], catalogRequest, cache, firstVisit = false } = {}) {
  env.storage.clear();
  env.opened.length = 0;
  env.fetched.length = 0;
  env.setCatalog(catalog);
  if (catalogRequest) env.setCatalogRequest(catalogRequest);
  if (cache) env.storage.setItem(CACHE_KEY, cache);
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
  assert.deepEqual(
    byClass(list, 'browse-description').map((el) => el.textContent),
    [music.description.en, guild.description.en, 'Write and organize notes'],
  );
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
  assert.deepEqual(byClass(list, 'browse-meta').map((el) => el.firstChild.textContent), ['TC Music', 'TC Guild', 'Note', 'MistLib']);
  assert.deepEqual(
    byClass(list, 'browse-description').map((el) => el.textContent),
    [music.description.en, guild.description.en, 'Write and organize notes'],
  );

  const search = find(discover, (el) => el.getAttribute('placeholder') === 'Search apps…');
  await act(() => {
    search.value = 'personal cloud';
    search.dispatchEvent(new FakeEvent('input'));
  });
  assert.equal(list.childNodes.length, 1);
  assert.equal(find(list, (el) => el.localName === 'a').getAttribute('href'), mistl.url);
});

for (const [name, catalog] of [
  ['without a registry entry', [note]],
  ['with a registry entry', [note, { id: 'g', url: 'https://app.tik-choco.com/guild', title: 'TC Guild', addedAt: 3 }]],
]) {
  test(`Discover lists TC Guild once ${name}, and it can be added and opened`, async () => {
    await launch({ catalog });
    await act(() => byLabel(container, 'Discover').click());
    const list = byClass(discoverBackdrop(), 'browse-list')[0];
    assert.ok(list.firstChild.hasClass('mistl-intro'));
    const rows = byClass(list, 'browse-row').filter((row) => byClass(row, 'browse-meta')[0].firstChild.textContent === 'TC Guild');
    assert.equal(rows.length, 1);
    assert.equal(byClass(rows[0], 'browse-description')[0].textContent, guild.description.en);

    await act(() => byLabel(container, 'Add TC Guild').click());
    assert.ok(byLabel(container, 'TC Guild (added)'), 'shown as added');
    await act(() => tileFor('TC Guild').click());
    assert.equal(env.opened.length, 1);
    assert.match(env.opened[0][0], /^https:\/\/app\.tik-choco\.com\/guild\/?$/);
  });
}

test('searching Discover for TC Music finds it, and it can be added and opened', async () => {
  await launch({ catalog: [note] });
  await act(() => byLabel(container, 'Discover').click());
  const discover = discoverBackdrop();
  const search = find(discover, (el) => el.getAttribute('placeholder') === 'Search apps…');
  await act(() => {
    search.value = 'TC Music';
    search.dispatchEvent(new FakeEvent('input'));
  });
  const list = byClass(discover, 'browse-list')[0];
  assert.deepEqual(byClass(list, 'browse-meta').map((el) => el.firstChild.textContent), ['TC Music']);

  await act(() => byLabel(container, 'Add TC Music').click());
  await act(() => tileFor('TC Music').click());
  assert.deepEqual(env.opened, [['https://tik-choco.github.io/tc-music/', ...OPEN_ARGS]]);
});

test('an unusable registry answer shows the notice with the built-in apps', async () => {
  await launch({ catalog: { apps: [] } });
  await act(() => byLabel(container, 'Discover').click());
  const discover = discoverBackdrop();
  assert.ok(byClass(discover, 'browse-list')[0].firstChild.hasClass('mistl-intro'));
  assert.ok(find(notice(discover), (el) => el.getAttribute('role') === 'status'));
  assert.ok(retryButton(discover));
  assert.deepEqual(listedTitles(discover), ['TC Music', 'TC Guild']);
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

  await act(() => byLabel(container, 'Add Note').click());
  assert.deepEqual(tileTitles(), ['Note']);
  assert.equal(JSON.parse(env.storage.getItem('tc-home-sites'))[0].url, note.url);

  await act(() => tileFor('Note').click());
  assert.deepEqual(env.opened, [[note.url, ...OPEN_ARGS]]);
});

test('Discover lets people pick apps by purpose and shows what each needs', async () => {
  const papers = { id: 'p', url: 'https://tik-choco.github.io/tc-papers/', title: 'TC Papers', addedAt: 5 };
  const books = { id: 'k', url: 'https://tik-choco.github.io/tc-books/', title: 'TC Books', addedAt: 4 };
  await launch({ catalog: [papers, books, note] });
  await act(() => byLabel(container, 'Discover').click());
  const discover = discoverBackdrop();
  const list = byClass(discover, 'browse-list')[0];
  const titles = () => byClass(list, 'browse-meta').map((el) => el.firstChild.textContent);

  const row = byClass(list, 'browse-row').find((el) => byClass(el, 'browse-meta')[0].firstChild.textContent === 'TC Papers');
  assert.match(byClass(row, 'browse-first-run')[0].textContent, /sample paper/);
  assert.equal(byClass(row, 'browse-ai')[0].textContent, 'AI optional');

  const purposes = byLabel(discover, 'Choose by purpose');
  const chip = (label) => find(purposes, (el) => el.localName === 'button' && el.textContent === label);
  await act(() => chip('Research').click());
  assert.deepEqual(titles(), ['TC Papers']);
  assert.equal(list.firstChild.hasClass('mistl-intro'), false);
  await act(() => chip('Everyday life').click());
  assert.deepEqual(titles(), ['TC Books']);
  await act(() => chip('All').click());
  assert.ok(titles().includes('Note'));
});

for (const [language, add, added, title] of [
  ['ja-JP', 'Note を追加', 'Note（追加済み）', 'アプリを探す'],
  ['zh-CN', '添加 Note', 'Note（已添加）', '发现应用'],
]) {
  test(`Discover labels its buttons in the page language (${language})`, async (t) => {
    const original = globalThis.navigator.language;
    globalThis.navigator.language = language;
    t.after(() => { globalThis.navigator.language = original; });

    await launch({ catalog: [note] });
    await act(() => byLabel(container, title).click());
    assert.ok(find(container, (el) => el.localName === 'h2' && el.textContent === title));
    await act(() => byLabel(container, add).click());
    assert.ok(byLabel(container, added), 'shown as added');
  });
}

for (const [language, title, name] of [
  ['ja-JP', 'アプリを探す', 'アプリを検索…'],
  ['en-US', 'Discover', 'Search apps…'],
  ['zh-CN', '发现应用', '搜索应用…'],
]) {
  test(`Discover's search field has its own label in the page language (${language})`, async (t) => {
    const original = globalThis.navigator.language;
    globalThis.navigator.language = language;
    t.after(() => { globalThis.navigator.language = original; });

    await launch({ catalog: [note] });
    await act(() => byLabel(container, title).click());
    const search = find(byClass(container, 'browse-search')[0], (el) => el.localName === 'input');
    assert.equal(search.getAttribute('aria-label'), name);
    assert.equal(search.getAttribute('lang'), language.split('-')[0]);
  });
}

const settle = () => act(() => new Promise((resolve) => setImmediate(resolve)));
const listedTitles = (root) => byClass(root, 'browse-meta').map((el) => el.firstChild.textContent);
const notice = (root) => byClass(root, 'recommend-notice')[0];
const retryButton = (root) => find(notice(root), (el) => el.localName === 'button');
const offline = async () => { throw new TypeError('Failed to fetch'); };

for (const [name, catalogRequest] of [
  ['the network fails', offline],
  ['the registry answers with an error', async () => ({ ok: false, status: 503 })],
  ['the registry answers with broken JSON', async () => ({ ok: true, json: async () => JSON.parse('<html>') })],
]) {
  test(`a first visit can add the built-in apps when ${name}`, async () => {
    await launch({ firstVisit: true, catalogRequest });
    await act(() => find(container, (el) => el.localName === 'button' && el.textContent === 'はじめる').click());
    const guide = find(container, (el) => el.getAttribute('role') === 'dialog');
    assert.match(notice(guide).textContent, /only the apps built into TC Home.*out of date/);
    assert.deepEqual(listedTitles(guide), ['TC Music', 'TC Guild']);

    await act(() => byLabel(guide, 'Add TC Guild').click());
    assert.equal(JSON.parse(env.storage.getItem('tc-home-sites'))[0].url, guild.url);
    assert.equal(env.storage.getItem(CACHE_KEY), null, 'a failure is not saved as a catalog');
  });
}

test('a return visit lists the last loaded catalog, and a retry replaces it', async () => {
  await launch({ saved: [draw], catalog: [note] });
  const cache = env.storage.getItem(CACHE_KEY);
  act(() => render(null, container));
  container.remove();

  await launch({ saved: [draw], cache, catalogRequest: offline });
  const sitesBefore = env.storage.getItem('tc-home-sites');
  await act(() => byLabel(container, 'Discover').click());
  const discover = discoverBackdrop();
  assert.match(notice(discover).textContent, /the one loaded on .*\d{4}, which may be out of date/);
  assert.deepEqual(listedTitles(discover), ['TC Music', 'TC Guild', 'Note']);

  // A failed retry keeps the list and the way to try again.
  await act(() => retryButton(discover).click());
  await settle();
  assert.deepEqual(listedTitles(discover), ['TC Music', 'TC Guild', 'Note']);
  assert.equal(env.storage.getItem(CACHE_KEY), cache);

  // While a retry is running the list stays, and more presses send nothing.
  let answer;
  env.setCatalogRequest(() => new Promise((resolve) => { answer = resolve; }));
  await act(() => retryButton(discover).click());
  const sent = env.fetched.length;
  await act(() => retryButton(discover).click());
  assert.equal(env.fetched.length, sent);
  assert.match(notice(discover).textContent, /Loading the latest list/);
  assert.deepEqual(listedTitles(discover), ['TC Music', 'TC Guild', 'Note']);

  await act(() => answer({ ok: true, json: async () => [{ ...note, title: 'Note 2' }] }));
  await settle();
  assert.equal(notice(discover), undefined);
  assert.deepEqual(listedTitles(discover), ['TC Music', 'TC Guild', 'Note 2']);
  assert.equal(JSON.parse(env.storage.getItem(CACHE_KEY)).apps[0].title, 'Note 2');
  assert.equal(env.storage.getItem('tc-home-sites'), sitesBefore, 'saved apps are untouched');
});

test('an unusable saved catalog falls back to the built-in apps', async () => {
  for (const cache of ['{', '[]', '{"savedAt":1}', '{"savedAt":1e99,"apps":[]}', '{"savedAt":1,"apps":[null]}']) {
    await launch({ cache, catalogRequest: offline });
    assert.deepEqual(listedTitles(discoverBackdrop()), ['TC Music', 'TC Guild'], cache);
    act(() => render(null, container));
    container.remove();
  }
});

test('a registry that never answers is given up on', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await launch({
    catalogRequest: ({ signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    }),
  });
  assert.match(discoverBackdrop().textContent, /Loading recommended apps/);
  await act(() => t.mock.timers.tick(10_000));
  t.mock.timers.reset();
  await settle();
  assert.deepEqual(listedTitles(discoverBackdrop()), ['TC Music', 'TC Guild']);
});

const linkai = {
  id: 'l', url: 'https://tik-choco.github.io/tc-website/', title: '零界オンライン', hostname: 'tik-choco.github.io', addedAt: 1,
};
const LINKAI_URL = 'https://www.tik-choco.com/linkai/';

test('Linkai Online added from an old registry entry is saved and opened at its current address', async () => {
  await launch({ catalog: [linkai] });
  await act(() => byLabel(container, 'Discover').click());
  await act(() => byLabel(container, 'Add 零界オンライン').click());
  assert.ok(byLabel(container, '零界オンライン (added)'), 'shown as added');
  const [site] = JSON.parse(env.storage.getItem('tc-home-sites'));
  assert.equal(site.url, LINKAI_URL);
  assert.equal(site.hostname, 'www.tik-choco.com');
  await act(() => tileFor('零界オンライン').click());
  assert.deepEqual(env.opened, [[LINKAI_URL, ...OPEN_ARGS]]);
  assert.equal(JSON.parse(env.storage.getItem(CACHE_KEY)).apps[0].url, linkai.url, 'the saved catalog stays as received');
});

for (const [name, url] of [['old', linkai.url], ['current', LINKAI_URL]]) {
  test(`a saved old Linkai Online shortcut opens the current site and stays as saved (${name} registry entry)`, async () => {
    const saved = [linkai, note];
    await launch({ saved, catalog: [{ ...linkai, id: 'r', url }] });
    await act(() => byLabel(container, 'Discover').click());
    assert.ok(byLabel(discoverBackdrop(), '零界オンライン (added)'), 'Discover shows it as added');
    assert.equal(byLabel(discoverBackdrop(), 'Add 零界オンライン'), null);

    await act(() => tileFor('零界オンライン').click());
    assert.deepEqual(env.opened, [[LINKAI_URL, ...OPEN_ARGS]]);
    assert.equal(env.storage.getItem('tc-home-sites'), JSON.stringify(saved));
  });

  test(`the welcome guide shows a saved old Linkai Online shortcut as added (${name} registry entry)`, async () => {
    // The guide opens by itself only on an empty start page, so ask for it.
    await launch({ saved: [linkai], catalog: [{ ...linkai, id: 'r', url }] });
    await act(() => requestOnboarding());
    await act(() => find(container, (el) => el.localName === 'button' && el.textContent === 'はじめる').click());
    const guide = find(container, (el) => el.getAttribute('role') === 'dialog');
    assert.ok(byLabel(guide, '零界オンライン (added)'));
    assert.equal(byLabel(guide, 'Add 零界オンライン'), null);
  });
}
