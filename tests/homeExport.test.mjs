import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHomeExport, homeExportFilename, parseHomeExport } from '../src/utils/homeExport.ts';

const site = (id, url, title = id) => ({ id, url, title, hostname: new URL(url).hostname, addedAt: 1 });
const sites = [
  site('c', 'https://c.example/'),
  site('a', 'https://a.example/path/'),
  site('b', 'http://b.example/?q=1'),
];
const settings = { theme: 'dark', backgroundUrl: 'https://img.example/bg.jpg', tileStyle: 'frosted', accentColor: '#2563eb' };
const file = (over) => JSON.stringify({ ...buildHomeExport(sites, settings, 5), ...over });

test('round trip keeps tile order, background and settings', () => {
  const built = buildHomeExport(sites, settings, 5);
  assert.equal(built.format, 'tc-home-export');
  assert.equal(built.version, 1);
  assert.equal(built.exportedAt, 5);
  assert.deepEqual(parseHomeExport(JSON.stringify(built)), { ok: true, sites, settings, warnings: [] });
  assert.equal(parseHomeExport(String.fromCharCode(0xfeff) + JSON.stringify(built)).ok, true);
});

test('migrates legacy darkMode settings and ignores unknown fields', () => {
  const result = parseHomeExport(file({ settings: { darkMode: true, backgroundUrl: 'data:image/png;base64,AA==', extra: 1 }, other: 2 }));
  assert.deepEqual(result.settings, {
    theme: 'dark', backgroundUrl: 'data:image/png;base64,AA==', tileStyle: 'standard', accentColor: '',
  });
});

test('rejects unreadable, foreign, future and empty files', () => {
  const error = (text) => parseHomeExport(text).error;
  assert.equal(error('{nope'), 'invalid-json');
  assert.equal(error('[]'), 'wrong-format');
  assert.equal(error('null'), 'wrong-format');
  assert.equal(error(file({ format: 'other' })), 'wrong-format');
  assert.equal(error(file({ version: 2 })), 'unsupported-version');
  assert.equal(error(file({ sites: undefined })), 'no-data');
  assert.equal(error(file({ settings: undefined })), 'no-data');
  assert.equal(error(file({ sites: [{ url: 'javascript:alert(1)' }] })), 'no-data');
});

test('accepts a home without shortcuts', () => {
  assert.deepEqual(parseHomeExport(file({ sites: [] })).sites, []);
});

test('drops invalid and duplicate sites, filling in missing fields', () => {
  const result = parseHomeExport(file({
    sites: [
      null,
      { id: 'x', url: 'ftp://x.example/' },
      { id: 'y', url: 'not a url' },
      { url: 'https://one.example/app/' },
      { id: 'dup', url: 'http://ONE.example/app' },
      { id: 'two', url: 'https://two.example/', title: 'Two', addedAt: 9, hostname: 'spoofed', extra: true },
      { id: 'two', url: 'https://three.example/' },
    ],
  }));
  assert.deepEqual(result.sites.map((s) => s.url), [
    'https://one.example/app/', 'https://two.example/', 'https://three.example/',
  ]);
  const [one, two, three] = result.sites;
  assert.ok(one.id);
  assert.equal(one.title, 'one.example');
  assert.equal(typeof one.addedAt, 'number');
  assert.deepEqual(two, { id: 'two', url: 'https://two.example/', title: 'Two', hostname: 'two.example', addedAt: 9 });
  assert.notEqual(three.id, 'two');
});

test('warns about a background kept in P2P storage', () => {
  const result = parseHomeExport(file({ settings: { ...settings, backgroundUrl: 'mist:abc' } }));
  assert.deepEqual(result.warnings, ['mist-background']);
  assert.equal(result.settings.backgroundUrl, 'mist:abc');
});

test('names the file after the local date', () => {
  assert.equal(homeExportFilename(new Date(2026, 0, 5, 12).getTime()), 'tc-home-2026-01-05.json');
});

test('keeps apps that differ only by port, path case or hash route', () => {
  const urls = [
    'http://localhost:3000/',
    'http://localhost:4000/',
    'https://host.example/App/',
    'https://host.example/app/',
    'https://host.example/#/notes',
    'https://host.example/#/chat',
  ];
  const result = parseHomeExport(file({ sites: urls.map((url, index) => site(String(index), url)) }));
  assert.deepEqual(result.sites.map((item) => item.url), urls);
});

test('still drops trivially repeated URLs, keeping the first', () => {
  const result = parseHomeExport(file({ sites: [
    site('a', 'https://dup.example/app'),
    site('b', 'http://DUP.example/app/'),
  ] }));
  assert.deepEqual(result.sites.map((item) => item.id), ['a']);
});

test('importing keeps moved addresses as they are and compares them as before', () => {
  const urls = ['https://tik-choco.github.io/tc-website/', 'https://www.tik-choco.com/linkai/'];
  const sites = urls.map((url, index) => ({ id: String(index), url, title: 'Linkai', hostname: new URL(url).hostname, addedAt: 1 }));
  const result = parseHomeExport(JSON.stringify({ format: 'tc-home-export', version: 1, exportedAt: 1, sites, settings: {} }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.sites, sites);
});
