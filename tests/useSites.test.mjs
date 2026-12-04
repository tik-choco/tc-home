import assert from 'node:assert/strict';
import test from 'node:test';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { useSites } from '../src/hooks/useSites.ts';

function mockGlobal(t, name, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete globalThis[name];
  });
}

function mountSites(t, storage) {
  const container = { childNodes: [] };
  t.after(() => act(() => render(null, container)));
  const saved = new Map();
  mockGlobal(t, 'document', {});
  mockGlobal(t, 'navigator', { storage });
  mockGlobal(t, 'localStorage', {
    getItem: (key) => saved.get(key),
    setItem: (key, value) => saved.set(key, value),
  });

  let sites;
  function Harness() {
    sites = useSites();
    return null;
  }
  act(() => render(h(Harness), container));

  return async (id) => {
    await act(() => sites.addSite({ id }));
    assert.equal(JSON.parse(saved.get('tc-home-sites'))[0].id, id);
  };
}

test('requests persistence once after the first shortcut is saved', async (t) => {
  const persisted = t.mock.fn(async () => false);
  const persist = t.mock.fn(async () => false);
  const save = mountSites(t, { persisted, persist });

  assert.equal(persist.mock.callCount(), 0);
  await save('first');
  assert.equal(persist.mock.callCount(), 1);
  await save('second');
  assert.equal(persisted.mock.callCount(), 1);
  assert.equal(persist.mock.callCount(), 1);
});

test('saves a shortcut when the Storage API is missing', async (t) => {
  const save = mountSites(t, undefined);
  await save('first');
});
