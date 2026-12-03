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
