import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocksSchema, localHref, newBlock, parseBlocks, pick, requiredBlock } from '../src/lib/blocks';

test('page builder links reject script and protocol-relative URLs', () => {
  const block = (href: string) => [{ ...newBlock('cta'), buttons: [{ label: { ne: 'क', en: 'a' }, href }] }];
  for (const bad of ['javascript:alert(1)', '//evil.example', 'data:text/html,x', 'http://plain.example'])
    assert.equal(blocksSchema.safeParse(block(bad)).success, false, bad);
  for (const good of ['/about', 'https://example.org', 'mailto:a@b.np', 'tel:+977 1', '#contact', ''])
    assert.equal(blocksSchema.safeParse(block(good)).success, true, good);
});

test('internal links are localised and stored layouts fill in missing fields', () => {
  assert.equal(localHref('/about', 'en'), '/en/about');
  assert.equal(localHref('/', 'ne'), '/ne');
  assert.equal(localHref('/ne/news', 'en'), '/ne/news');
  assert.equal(localHref('https://x.org', 'en'), 'https://x.org');
  const parsed = parseBlocks(JSON.stringify([{ id: 'a', type: 'richText', heading: { ne: 'शीर्षक' } }]));
  assert.ok(parsed);
  assert.equal(parsed[0].heading.en, '');
  assert.equal(pick(parsed[0].heading, 'en'), 'शीर्षक');
  assert.equal(parseBlocks('{not json'), null);
  assert.equal(requiredBlock('news'), 'archive');
  assert.equal(requiredBlock('contact'), 'contact');
  assert.equal(requiredBlock('home'), null);
});
