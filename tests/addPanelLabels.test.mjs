import assert from 'node:assert/strict';
import test from 'node:test';
import { addPanelLabels } from '../src/components/addPanelLabels.ts';

test('provides AddPanel labels and placeholder for every supported locale', () => {
  assert.deepEqual(addPanelLabels.en, {
    url: 'Web site URL',
    title: 'Title (optional)',
    titlePlaceholder: 'App name',
  });
  assert.deepEqual(addPanelLabels.ja, {
    url: 'ウェブサイトのURL',
    title: 'タイトル（任意）',
    titlePlaceholder: 'アプリ名',
  });
  assert.deepEqual(addPanelLabels.zh, {
    url: '网站网址',
    title: '标题（可选）',
    titlePlaceholder: '应用名称',
  });
});

test('uses different text for each locale', () => {
  for (const key of ['url', 'title', 'titlePlaceholder']) {
    const values = new Set(['ja', 'en', 'zh'].map((locale) => addPanelLabels[locale][key]));
    assert.equal(values.size, 3, key);
  }
});
