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
  firstRunOf,
  listPurposes,
  toSite,
  withAppGuides,
  withBuiltInApps,
  withCurrentUrls,
} from '../src/utils/recommended.ts';
import { findAppGuide } from '../src/utils/appGuide.ts';
import { currentUrl } from '../src/utils/site.ts';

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
  assert.deepEqual(recommended, [legacy, ...withAppGuides(BUILT_IN_APPS)]);
  assert.equal(describeApp(recommended[0], 'en'), undefined);
  assert.deepEqual(listCategories(recommended), []);
});

test('loads optional metadata', async (t) => {
  const { recommended } = await load(t, [{ ...legacy, ...metadata }]);
  assert.deepEqual(recommended, [{ ...legacy, ...metadata }, ...withAppGuides(BUILT_IN_APPS)]);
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
    ...withAppGuides(BUILT_IN_APPS),
  ]);
});

test('a catalog that is not a list is an error, with the built-in apps still listed', async (t) => {
  const { status, recommended, savedAt } = await load(t, { apps: [] });
  assert.equal(status, 'error');
  assert.equal(savedAt, null);
  assert.deepEqual(recommended, withAppGuides(BUILT_IN_APPS));
});

test('TC Guild is listed once whether or not the registry has it', () => {
  const guild = BUILT_IN_APPS.find((app) => app.title === 'TC Guild');
  assert.equal(guild.url, 'https://app.tik-choco.com/guild/');
  for (const locale of ['en', 'ja', 'zh']) assert.ok(describeApp(guild, locale), `${locale} description`);

  const guilds = (apps) => withBuiltInApps(apps).filter((app) => app.url.includes('app.tik-choco.com/guild'));
  assert.deepEqual(guilds([legacy]), [guild]);
  assert.deepEqual(withBuiltInApps([legacy], [guild]), [legacy, guild]);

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

test('TC Music can be found in Discover and is listed once', async (t) => {
  const url = 'https://tik-choco.github.io/tc-music/';
  const { recommended } = await load(t, [legacy]);
  for (const query of ['TC Music', 'tc music', '音楽', '音乐']) {
    assert.deepEqual(filterRecommendedApps(recommended, query, null).map((app) => app.url), [url], query);
  }
  const [music] = filterRecommendedApps(recommended, 'TC Music', null, 'creative');
  assert.equal(music.ai, 'optional');
  for (const locale of ['en', 'ja', 'zh']) {
    assert.ok(describeApp(music, locale), `${locale} description`);
    assert.ok(firstRunOf(music, locale), `${locale} first step`);
  }

  const listed = { id: 'registry-music', url, title: 'TC Music', hostname: 'tik-choco.github.io', addedAt: 3 };
  const found = filterRecommendedApps(withBuiltInApps([legacy, listed]), 'TC Music', null);
  assert.deepEqual(found.map((app) => app.id), ['registry-music']);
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

test('every app the registry lists gets a purpose, a first step and its AI need', () => {
  const registry = [
    'https://www.tik-choco.com/linkai/', 'https://github.com/tik-choco-lab/mistlib',
    'https://tik-choco.github.io/tc-pdf-viewer/', 'https://booth.pm/ja/items/1764954',
    'https://tik-choco.github.io/tc-storage/', 'https://tik-choco.github.io/tc-note/',
    'https://tik-choco.github.io/tc-translate/', 'https://tik-choco.github.io/tc-vrm-viewer/',
    'https://tik-choco.github.io/tc-travel/', 'https://tik-choco.github.io/tc-chat/',
    'https://tik-choco.github.io/tc-space/', 'https://tik-choco.github.io/tc-town/',
    'https://tik-choco.github.io/tc-news/', 'https://tik-choco.github.io/tc-books/',
    'https://tik-choco.github.io/tc-presenter/', 'https://tik-choco.github.io/tc-lingo/',
    'https://tik-choco.github.io/tc-papers/', 'https://tik-choco.github.io/tc-meeting/',
    'https://app.tik-choco.com/guild/',
  ].map((url, index) => ({ id: String(index), url, title: url, hostname: 'example.test', addedAt: index }));

  for (const app of withAppGuides(withBuiltInApps(registry))) {
    assert.ok(app.purposes?.length, `${app.url} purposes`);
    assert.ok(['none', 'optional', 'required'].includes(app.ai), `${app.url} ai`);
    for (const locale of ['en', 'ja', 'zh']) {
      assert.ok(describeApp(app, locale), `${app.url} ${locale} description`);
      assert.ok(firstRunOf(app, locale), `${app.url} ${locale} first step`);
    }
  }
});

test('registry metadata wins over the built-in guide', () => {
  const url = 'https://tik-choco.github.io/tc-papers';
  const guide = findAppGuide(url);
  const [plain] = withAppGuides([{ ...legacy, url }]);
  assert.equal(plain.ai, guide.ai);
  assert.deepEqual(plain.purposes, guide.purposes);

  const [own] = withAppGuides([{ ...legacy, url, ai: 'none', purposes: ['play'], description: { en: 'Own text' } }]);
  assert.equal(own.ai, 'none');
  assert.deepEqual(own.purposes, ['play']);
  assert.equal(describeApp(own, 'en'), 'Own text');
  assert.equal(describeApp(own, 'ja'), guide.description.ja);

  assert.deepEqual(withAppGuides([legacy]), [legacy]);
});

test('reads purposes, first steps and AI need from the registry', () => {
  const [app] = parseRecommendedApps([{
    ...legacy,
    purposes: ['Learning', 'unknown', 'learning'],
    ai: 'optional',
    firstRun: { en: 'Open the sample', fr: 'ignored' },
  }]);
  assert.deepEqual(app.purposes, ['learning']);
  assert.equal(app.ai, 'optional');
  assert.deepEqual(app.firstRun, { en: 'Open the sample' });
  assert.equal(parseRecommendedApps([{ ...legacy, ai: 'maybe' }])[0].ai, undefined);
});

test('filters by purpose and lists purposes in display order', () => {
  const apps = [
    { ...legacy, purposes: ['play', 'learning'] },
    { ...legacy, id: 'b', purposes: ['research'], firstRun: { en: 'Try the sample paper' } },
  ];
  assert.deepEqual(listPurposes(apps), ['research', 'learning', 'play']);
  assert.deepEqual(filterRecommendedApps(apps, '', null, 'research').map((app) => app.id), ['b']);
  assert.deepEqual(filterRecommendedApps(apps, 'sample paper', null).map((app) => app.id), ['b']);
});

test('TC Town is found by world-building words, apart from TC Space', () => {
  const site = (name, title) => ({ ...legacy, id: name, url: `https://tik-choco.github.io/${name}/`, title });
  const apps = withAppGuides([site('tc-town', 'TC Town'), site('tc-space', 'TC Space')]);
  const search = (query, purpose = null) => filterRecommendedApps(apps, query, null, purpose).map((app) => app.id);

  for (const query of ['world', 'World setting', '世界設定', '世界観', '世界设定', '世界观']) {
    assert.deepEqual(search(query), ['tc-town'], query);
    assert.deepEqual(search(query, 'creative'), ['tc-town'], `${query} for creative work`);
  }
  for (const query of ['town', 'character', 'VRM', 'キャラクター', '音声通話', '角色', '语音通话']) {
    assert.ok(search(query).includes('tc-town'), query);
  }
  for (const query of ['space', '3D', '歩き回', '走动']) {
    assert.deepEqual(search(query), ['tc-space'], query);
  }
});

test('TC Avatar is found by offline words and says what needs a network', () => {
  const [avatar] = withAppGuides([
    { ...legacy, id: 'tc-vrm-viewer', url: 'https://tik-choco.github.io/tc-vrm-viewer/', title: 'TC Avatar' },
  ]);
  for (const query of ['offline', 'Offline', 'オフライン', '离线', 'avatar', 'VRM', 'ライセンス', '许可']) {
    assert.deepEqual(filterRecommendedApps([avatar], query, null), [avatar], query);
  }

  const expected = {
    en: ['Local files', 'exported bundles', 'offline', 'share links', 'live rooms', 'need a network'],
    ja: ['手元のファイル', '書き出し済みバンドル', 'オフライン', '共有リンク', 'ライブルーム', '要通信'],
    zh: ['本地文件', '已导出的文件包', '离线', '分享链接', '实时房间', '需要联网'],
  };
  for (const [locale, phrases] of Object.entries(expected)) {
    for (const phrase of phrases) assert.ok(describeApp(avatar, locale).includes(phrase), `${locale}: ${phrase}`);
  }
});

test('TC Storage is found by file transfer words and keeps transfer apart from storing', () => {
  const site = (name, title) => ({ ...legacy, id: name, url: `https://tik-choco.github.io/${name}/`, title });
  const apps = withAppGuides([site('tc-storage', 'TC Storage'), site('tc-chat', 'TC Chat'), site('tc-note', 'TC Note')]);
  for (const query of ['file transfer', 'File Transfer', 'ファイル転送', '文件传输', 'share link', 'リンク共有', '链接分享']) {
    assert.deepEqual(filterRecommendedApps(apps, query, null).map((app) => app.id), ['tc-storage'], query);
  }

  const expected = {
    en: ['drive', 'sync', 'direct, one-time file transfer', 'keep both devices open', 'nothing is stored'],
    ja: ['ドライブ', '同期', '保存せず', '一度だけ直接', 'ファイル転送', '両端末を開いたまま'],
    zh: ['网盘', '同步', '一次性直接文件传输', '两台设备都保持打开', '不存入网盘'],
  };
  for (const [locale, phrases] of Object.entries(expected)) {
    for (const phrase of phrases) assert.ok(describeApp(apps[0], locale).includes(phrase), `${locale}: ${phrase}`);
  }
});

test('TC Meeting is found by transcript words without hiding other apps, and says what needs AI', () => {
  const site = (name, title) => ({ ...legacy, id: name, url: `https://tik-choco.github.io/${name}/`, title });
  const apps = withAppGuides([
    site('tc-meeting', 'TC Meeting'), site('tc-translate', 'TC Translate'),
    site('tc-presenter', 'TC Presenter'), site('tc-music', 'TC Music'),
  ]);
  const search = (query) => filterRecommendedApps(apps, query, null).map((app) => app.id);

  for (const query of [
    'transcript', 'Transcription', 'meeting minutes', 'meetings', 'import audio',
    '議事録', '書き起こし', '会議を録音', '音声ファイル', '会议纪要', '录音转文字', '文字稿', '导入音频',
  ]) {
    assert.deepEqual(search(query), ['tc-meeting'], query);
  }
  for (const query of ['transcribe', '文字起こし', '转写']) {
    assert.deepEqual(search(query), ['tc-meeting', 'tc-translate'], query);
  }

  // Transcription is the main purpose, so the tag stays "needs AI" and the first step names what works without it.
  assert.equal(apps[0].ai, 'required');
  const expected = {
    en: ['No AI needed to record, replay, reread or open the sample', 'set up AI to transcribe and make minutes'],
    ja: ['AI なしで録音・再生・読み返し・サンプル', '文字起こしと議事録には AI 設定が必要'],
    zh: ['无需 AI 即可录音、回放、回看和打开示例', '转写和会议纪要需要设置 AI'],
  };
  for (const [locale, phrases] of Object.entries(expected)) {
    for (const phrase of phrases) assert.ok(firstRunOf(apps[0], locale).includes(phrase), `${locale}: ${phrase}`);
  }
});

const LINKAI_URL = 'https://www.tik-choco.com/linkai/';

test('only the old Linkai Online top page is read as the current official site', () => {
  for (const url of [
    'https://tik-choco.github.io/tc-website/', 'https://tik-choco.github.io/tc-website',
    'http://TIK-CHOCO.github.io/tc-website/', LINKAI_URL,
  ]) assert.equal(currentUrl(url), LINKAI_URL, url);
  for (const url of [
    'https://tik-choco.github.io/tc-website/about/', 'https://tik-choco.github.io/tc-website/en/',
    'https://tik-choco.github.io/tc-website/?a=1', 'https://tik-choco.github.io/tc-website/#news',
    'https://tik-choco.github.io/TC-Website/', 'https://tik-choco.github.io/tc-note/', 'not a url', '',
  ]) assert.equal(currentUrl(url), url);
});

test('Linkai Online is described in three languages, from the old or the current registry address', () => {
  const expected = {
    en: [['sandbox game', 'browser', 'build a home', 'magic'], ['official site', 'no install', 'In development']],
    ja: [['サンドボックスゲーム', '零界オンライン', '家を建て', '魔法'], ['公式サイト', 'インストール不要', '開発中']],
    zh: [['沙盒游戏', '零界在线', '建造家园', '魔法'], ['官方网站', '无需安装', '开发中']],
  };
  for (const url of ['https://tik-choco.github.io/tc-website/', LINKAI_URL]) {
    const [app] = withAppGuides(withCurrentUrls([{ ...legacy, url, title: '零界オンライン' }]));
    assert.equal(app.url, LINKAI_URL);
    assert.equal(app.id, legacy.id);
    if (url !== LINKAI_URL) assert.equal(app.hostname, 'www.tik-choco.com');
    for (const [locale, [description, firstRun]] of Object.entries(expected)) {
      for (const phrase of description) assert.ok(describeApp(app, locale).includes(phrase), `${locale}: ${phrase}`);
      for (const phrase of firstRun) assert.ok(firstRunOf(app, locale).includes(phrase), `${locale}: ${phrase}`);
      assert.doesNotMatch(firstRunOf(app, locale), /Discord/);
    }
  }
});
