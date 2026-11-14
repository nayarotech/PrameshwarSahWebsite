import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHtml } from '../src/lib/sanitize';
import { contentSchema } from '../src/lib/validation';
import { csvCell } from '../src/lib/csv';
test('CSV export neutralizes formula prefixes including whitespace and BOM', () => {
  for (const value of ['=1+1', '  =1+1', '\uFEFF+SUM(1,2)', '\t@SUM(1,2)', '\n=1+1', '-10'])
    assert.ok(csvCell(value).startsWith('"\''));
  assert.equal(csvCell('A "quoted" name'), '"A ""quoted"" name"');
});
test('stored XSS payloads, unsafe images and untrusted frames are removed', () => {
  const clean = cleanHtml(
    '<script>alert(1)</script><p onclick="evil()">Hello</p><img src="https://evil.test/track" onerror="evil()"><a href="javascript:evil()">link</a><iframe src="https://evil.test/embed"></iframe><iframe srcdoc="<script>evil()</script>" src="https://www.youtube-nocookie.com/embed/abc"></iframe>',
  );
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('onerror'));
  assert.ok(!clean.includes('evil.test'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(!clean.includes('srcdoc'));
});
test('approved internal media references and accessible editorial markup survive sanitization', () => {
  const clean = cleanHtml(
    '<h2>नेपाली शीर्षक</h2><p>सामग्री <strong>महत्त्वपूर्ण</strong></p><img src="/api/media/c123" alt="तस्बिर"><blockquote>सन्दर्भ</blockquote>',
  );
  assert.ok(clean.includes('<h2>नेपाली शीर्षक</h2>'));
  assert.ok(clean.includes('/api/media/c123'));
  assert.ok(clean.includes('alt="तस्बिर"'));
  assert.ok(clean.includes('<blockquote>'));
});
test('content validation accepts Nepali slugs and rejects traversal and script payload slugs', () => {
  assert.ok(
    contentSchema.safeParse({ locale: 'ne', kind: 'NEWS', title: 'शीर्षक', slug: 'स्थानीय-सूचना' })
      .success,
  );
  for (const slug of ['../admin', 'bad/slug', '<script>', 'double--hyphen', '-leading'])
    assert.equal(
      contentSchema.safeParse({ locale: 'ne', kind: 'NEWS', title: 'Title', slug }).success,
      false,
    );
});
