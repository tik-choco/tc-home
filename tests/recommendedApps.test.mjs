import assert from 'node:assert/strict';
import test from 'node:test';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { useRecommendedApps } from '../src/hooks/useRecommendedApps.ts';
import {
  BUILT_IN_APPS,
  describeApp,
  filterRecommendedApps,
  listCategories,
  parseRecommendedApps,
  toSite,
  withBuiltInApps,
} from '../src/utils/recommended.ts';

const legacy = {
  id: 'a',
  url: 'https://example.com/note/',
  title: 'Note',
  hostname: 'example.com',
  addedAt: 2,
};

const metadata = {
  description: { en: 'Write notes', ja: 'ノートを書く' },
  categories: ['productivity'],
  formats: ['text/markdown'],
  integrations: ['Translate'],
  mcp: false,
  requirements: ['WebGPU'],
};

// Stubs fetch, so no request leaves the process.
async function load(t, body) {
  const originals = ['document', 'fetch'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  const container = { childNodes: [] };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => ({ ok: true, json: async () => body }),
  });
  t.after(() => {
    act(() => render(null, container));
    for (const [name, original] of originals) {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    }
  });

  let result;
  function Harness() {
    result = useRecommendedApps();
    return null;
  }
  await act(() => render(h(Harness), container));
  await act(() => new Promise((resolve) => setImmediate(resolve)));
  return result;
}

test('loads entries without metadata unchanged', async (t) => {
  const { status, recommended } = await load(t, [legacy]);
  assert.equal(status, 'ready');
  assert.deepEqual(recommended, [legacy, ...BUILT_IN_APPS]);
  assert.equal(describeApp(recommended[0], 'en'), undefined);
  assert.deepEqual(listCategories(recommended), []);
});

test('loads optional metadata', async (t) => {
  const { recommended } = await load(t, [{ ...legacy, ...metadata }]);
  assert.deepEqual(recommended, [{ ...legacy, ...metadata }, ...BUILT_IN_APPS]);
});

test('ignores unknown fields, wrong types, and unusable entries', async (t) => {
  const broken = {
    ...legacy,
    description: 42,
    categories: 'productivity',
    formats: [null, 1, ' '],
    integrations: {},
    mcp: 'yes',
    requirements: null,
    token: 'unknown',
  };
  const partly = { ...legacy, id: 'b', description: { en: 1, zh: ' 笔记 ' }, categories: [' Tools ', 'tools', 3] };
  const { status, recommended } = await load(t, [null, 'text', [], { title: 'No URL' }, broken, partly]);
  assert.equal(status, 'ready');
  assert.deepEqual(recommended, [
    legacy,
    { ...legacy, id: 'b', description: { zh: '笔记' }, categories: ['tools'] },
    ...BUILT_IN_APPS,
  ]);
});

test('reports a catalog that is not a list as an error', async (t) => {
  const { status, recommended } = await load(t, { apps: [] });
  assert.equal(status, 'error');
  assert.deepEqual(recommended, []);
});

test('TC Guild is listed once whether or not the registry has it', () => {
  const guild = BUILT_IN_APPS.find((app) => app.title === 'TC Guild');
  assert.equal(guild.url, 'https://app.tik-choco.com/guild/');
  for (const locale of ['en', 'ja', 'zh']) assert.ok(describeApp(guild, locale), `${locale} description`);

  const guilds = (apps) => withBuiltInApps(apps).filter((app) => app.url.includes('app.tik-choco.com/guild'));
  assert.deepEqual(guilds([legacy]), [guild]);
  assert.deepEqual(withBuiltInApps([legacy]), [legacy, guild]);

  for (const url of ['https://app.tik-choco.com/guild/', 'https://app.tik-choco.com/guild']) {
    const listed = { id: 'registry-guild', url, title: 'TC Guild', hostname: 'app.tik-choco.com', addedAt: 3 };
    const result = guilds([legacy, listed]);
    assert.equal(result.length, 1, url);
    assert.equal(result[0].id, 'registry-guild');
    assert.equal(result[0].url, url);
    assert.deepEqual(result[0].description, guild.description);
  }

  const described = { ...legacy, id: 'g', url: 'https://app.tik-choco.com/guild', description: { en: 'From the registry' } };
  const [merged] = guilds([described]);
  assert.equal(describeApp(merged, 'en'), 'From the registry');
  assert.equal(describeApp(merged, 'ja'), guild.description.ja);
  assert.deepEqual(guilds([{ ...described, description: 'Any language' }])[0].description, 'Any language');
});

test('fills in missing optional site fields', () => {
  assert.deepEqual(parseRecommendedApps([{ url: legacy.url, title: 'Note' }]), [
    { id: legacy.url, url: legacy.url, title: 'Note', hostname: 'example.com', addedAt: 0 },
  ]);
});

test('chooses a description for the locale', () => {
  const app = { ...legacy, description: { en: 'Write notes' } };
  assert.equal(describeApp(app, 'en', 'Built in'), 'Write notes');
  assert.equal(describeApp(app, 'ja', '組み込み'), '組み込み');
  assert.equal(describeApp(app, 'ja'), 'Write notes');
  assert.equal(describeApp({ ...legacy, description: 'Any language' }, 'zh', '内置'), 'Any language');
});

test('filters by purpose and category', () => {
  const apps = [{ ...legacy, ...metadata }, { ...legacy, id: 'b', title: 'Other' }];
  const ids = (query, category) => filterRecommendedApps(apps, query, category).map((app) => app.id);
  assert.deepEqual(ids('', null), ['a', 'b']);
  assert.deepEqual(ids('ノート', null), ['a']);
  assert.deepEqual(ids('productivity', null), ['a']);
  assert.deepEqual(ids('', 'productivity'), ['a']);
  assert.deepEqual(ids('other', 'productivity'), []);
});

test('saves a recommended app without its metadata', () => {
  assert.deepEqual(toSite({ ...legacy, ...metadata }, 'new', 5), { ...legacy, id: 'new', addedAt: 5 });
});
