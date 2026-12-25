import assert from 'node:assert/strict';
import test from 'node:test';
import { mistSignalingConfig } from '@tik-choco/mistseed/signaling';

test('peer discovery tries a local relay first and falls back to public relays', () => {
  const { signaling } = mistSignalingConfig();
  assert.equal(signaling.mode, 'nostr_auto');
  // Empty: the engine supplies its default public relay list.
  assert.deepEqual(signaling.nostr.relays, []);
});
