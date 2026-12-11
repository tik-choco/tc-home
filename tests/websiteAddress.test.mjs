import assert from 'node:assert/strict';
import test from 'node:test';
import { validateWebsiteAddress } from '../src/utils/site.ts';

test('distinguishes empty and malformed website addresses', () => {
  assert.equal(validateWebsiteAddress('  ').error, 'empty');

  for (const address of ['not a url', 'https://', 'https:///example.com', 'ftp://example.com']) {
    assert.equal(validateWebsiteAddress(address).error, 'invalid', address);
  }
});

test('accepts website addresses with or without an HTTP scheme', () => {
  assert.equal(validateWebsiteAddress(' example.com ').url.href, 'https://example.com/');
  assert.equal(validateWebsiteAddress('http://localhost:8080/path').url.href, 'http://localhost:8080/path');
});

test('treats only trivially different URLs as the same app', async () => {
  const { normalizeUrlKey } = await import('../src/utils/site.ts');
  const same = (a, b) => assert.equal(normalizeUrlKey(a), normalizeUrlKey(b), `${a} vs ${b}`);
  const different = (a, b) => assert.notEqual(normalizeUrlKey(a), normalizeUrlKey(b), `${a} vs ${b}`);

  same('https://Example.COM/app/', 'http://example.com/app');
  same('https://example.com:443/', 'https://example.com');
  same(' https://example.com/a ', 'https://example.com/a/');

  different('http://localhost:3000/', 'http://localhost:4000/');
  different('https://example.com/App', 'https://example.com/app');
  different('https://example.com/?room=A', 'https://example.com/?room=a');
  different('https://example.com/#/notes', 'https://example.com/#/chat');
  different('https://example.com/#/notes', 'https://example.com/');
});
