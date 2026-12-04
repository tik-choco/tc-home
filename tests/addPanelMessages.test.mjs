import assert from 'node:assert/strict';
import test from 'node:test';
import { addPanelMessages } from '../src/components/addPanelMessages.ts';

test('provides the Japanese AddPanel status messages', () => {
  assert.deepEqual(addPanelMessages.ja, {
    initial: 'URL を入力して追加できます。',
    fetchingTitle: 'タイトルを取得しています...',
    titleFilled: 'タイトルを自動入力しました。',
    titleFailed: 'タイトルの取得に失敗しました。',
  });
});

test('provides the English AddPanel status messages', () => {
  assert.deepEqual(addPanelMessages.en, {
    initial: 'Enter a URL to add a site.',
    fetchingTitle: 'Fetching the title...',
    titleFilled: 'The title was filled in automatically.',
    titleFailed: 'Could not fetch the title.',
  });
});

test('provides the Chinese AddPanel status messages', () => {
  assert.deepEqual(addPanelMessages.zh, {
    initial: '输入网址即可添加。',
    fetchingTitle: '正在获取标题...',
    titleFilled: '已自动填写标题。',
    titleFailed: '获取标题失败。',
  });
});

test('uses different text for each locale', () => {
  for (const key of ['initial', 'fetchingTitle', 'titleFilled', 'titleFailed']) {
    const values = new Set(['ja', 'en', 'zh'].map((locale) => addPanelMessages[locale][key]));
    assert.equal(values.size, 3, key);
  }
});
