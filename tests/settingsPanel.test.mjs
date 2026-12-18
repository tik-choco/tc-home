// The settings panel must read in the selected language throughout, both on
// screen and to assistive technology.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { byClass, byLabel, find, findAll, installFakeDom } from './helpers/fakeDom.mjs';
import { settingsLabels } from '../src/components/settingsLabels.ts';

const env = installFakeDom();
const { App } = await import('../src/app.tsx');

let container = null;

async function openSettings(language) {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: { language } });
  env.storage.clear();
  env.storage.setItem('tc-home-onboarding-done', '1');
  // A custom accent and background bring up the reset buttons and the preview.
  env.storage.setItem('tc-home-settings', JSON.stringify({
    theme: 'auto', tileStyle: 'standard', accentColor: '#2563eb', backgroundUrl: 'https://example.com/photo.jpg',
  }));
  container = env.document.createElement('div');
  env.document.body.appendChild(container);
  await act(() => render(h(App), container));
  await act(() => new Promise((resolve) => setImmediate(resolve)));
  await act(() => byLabel(container, settingsLabels[language.slice(0, 2)].title).click());

  let panel = find(container, (el) => el.getAttribute('for') === 'background-url');
  while (!panel.hasClass('modal-card')) panel = panel.parentNode;
  assert.ok(panel.parentNode.hasClass('open'));
  return panel;
}

// Every visible text and accessible name in the panel.
function wording(panel) {
  return [panel, ...findAll(panel, () => true)].flatMap((el) => [
    ...el.childNodes.filter((node) => node.nodeType === 3).map((node) => node.data),
    ...['aria-label', 'title', 'placeholder', 'alt'].map((name) => el.getAttribute(name)),
  ]).filter(Boolean);
}

const leaves = (value) => (typeof value === 'string' ? [value] : Object.values(value).flatMap(leaves));

afterEach(() => {
  act(() => render(null, container));
  container.remove();
  container = null;
});

for (const [language, foreign] of [
  ['en-US', /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u],
  ['zh-CN', /[\p{sc=Hiragana}\p{sc=Katakana}]/u],
  ['ja-JP', null],
]) {
  test(`the settings panel is entirely in the selected language (${language})`, async () => {
    const locale = language.slice(0, 2);
    const panel = await openSettings(language);
    const texts = wording(panel);

    assert.equal(panel.getAttribute('lang'), locale);
    for (const label of leaves(settingsLabels[locale])) assert.ok(texts.includes(label), `${label} is shown`);
    if (foreign) assert.deepEqual(texts.filter((text) => foreign.test(text)), []);
    else {
      const english = new Set(leaves(settingsLabels.en));
      assert.deepEqual(texts.filter((text) => english.has(text)), []);
    }
  });
}

test('the theme and icon background buttons still apply their own value', async () => {
  const panel = await openSettings('en-US');
  const button = (text) => find(panel, (el) => el.localName === 'button' && el.textContent === text);
  await act(() => button('Dark').click());
  await act(() => button('Frosted glass').click());
  assert.equal(button('Dark').getAttribute('aria-pressed'), 'true');
  assert.equal(button('Frosted glass').getAttribute('aria-pressed'), 'true');
  const saved = JSON.parse(env.storage.getItem('tc-home-settings'));
  assert.equal(saved.theme, 'dark');
  assert.equal(saved.tileStyle, 'frosted');
  assert.equal(byClass(panel, 'theme-switch').length, 2);
});
