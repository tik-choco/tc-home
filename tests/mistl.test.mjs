import assert from 'node:assert/strict';
import test from 'node:test';
import { MISTL_URL, splitMistl } from '../src/utils/mistl.ts';

const app = (title, url) => ({ id: title, title, url, hostname: new URL(url).hostname, addedAt: 1 });

test('registry entry for MISTL is separated from the list', () => {
  const note = app('TC Note', 'https://tik-choco.github.io/tc-note/');
  const byTitle = app('MISTL', 'https://example.com/');
  const byPath = app('Cloud', MISTL_URL);
  assert.deepEqual(splitMistl([note, byTitle, byPath]), { mistl: byTitle, rest: [note] });
  assert.deepEqual(splitMistl([byPath, note]), { mistl: byPath, rest: [note] });
});

test('MistLib and unrelated sites with a mistl path remain in the list', () => {
  const mistlib = app('MistLib', 'https://tik-choco.github.io/mistlib/');
  const other = app('Another app', 'https://example.com/mistl/');
  assert.deepEqual(splitMistl([mistlib, other]), { mistl: undefined, rest: [mistlib, other] });
});
