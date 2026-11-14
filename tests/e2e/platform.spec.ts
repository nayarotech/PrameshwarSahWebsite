import 'dotenv/config';
import { test, expect, Page, APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import { randomBytes, createHash } from 'node:crypto';
import { runMaintenance } from '../../src/lib/scheduler';
import { pageDefinitions } from '../../src/lib/config';
const db = new PrismaClient();
const credentials = JSON.parse(readFileSync('.local/qa-credentials.json', 'utf8')) as {
  id: string;
  email: string;
  password: string;
  roleName: string;
}[];
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const origin = new URL(base).origin;
if (
  !['127.0.0.1', 'localhost'].includes(new URL(base).hostname) ||
  !['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname)
)
  throw new Error('This suite is restricted to a local preview and database.');
const stamp = Date.now().toString(36);
const prefix = `qa-${stamp}`;
const createdIds: string[] = [];
async function login(page: Page, role = 'SUPER_ADMIN') {
  const user = credentials.find((c) => c.roleName === role)!;
  await page.goto('/admin/login');
  await page.getByLabel('इमेल ठेगाना / Email').fill(user.email);
  await page.getByLabel('पासवर्ड / Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'सुरक्षित लगइन' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}
async function api(request: APIRequestContext, body: unknown) {
  return request.post('/api/admin', { headers: { Origin: origin }, data: body });
}
function draft(kind = 'NEWS', slug = `${prefix}-post`, locale = 'ne') {
  return {
    kind,
    locale,
    title: `QA परीक्षण ${kind}`,
    slug,
    summary: 'Local QA record. Removed after tests.',
    body: '<p>यो स्थानीय स्वचालित परीक्षणका लागि मात्र हो। यसमा कुनै वास्तविक सार्वजनिक उपलब्धि दाबी गरिएको छैन।</p>',
    references: 'Private QA verification reference',
    factsChecked: true,
    rightsChecked: true,
    languageChecked: true,
  };
}
async function create(request: APIRequestContext, kind = 'NEWS', extra = {}) {
  const r = await api(request, {
    action: 'save',
    content: { ...draft(kind, `${prefix}-${kind.toLowerCase()}-${createdIds.length}`), ...extra },
  });
  expect(r.status(), await r.text()).toBe(200);
  const saved = await r.json();
  createdIds.push(saved.id);
  return saved as { id: string; version: number };
}
async function step(
  request: APIRequestContext,
  saved: { id: string; version: number },
  operation: string,
  extra = {},
) {
  return api(request, { action: 'transition', operation, locale: 'ne', ...saved, ...extra });
}
async function publish(request: APIRequestContext, saved: { id: string; version: number }) {
  for (const operation of ['submit', 'approve', 'publish']) {
    const r = await step(request, saved, operation);
    expect(r.status(), await r.text()).toBe(200);
  }
}
test.beforeEach(async () => {
  await db.rateLimit.deleteMany();
});
test.afterAll(async () => {
  for (const id of createdIds) {
    await db.auditLog.deleteMany({ where: { target: id } });
    await db.contentEntry.deleteMany({ where: { id } });
  }
  await db.contactInquiry.deleteMany({ where: { email: { startsWith: prefix } } });
  await db.$disconnect();
});
test('configured portraits load and the bilingual gallery supports keyboard navigation and focus restoration', async ({
  page,
}) => {
  const settings = JSON.parse(
    (await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } })).published,
  );
  const ids = [
    ...new Set(
      [
        settings.portraitId,
        settings.profilePortraitId,
        ...(settings.homepageMediaIds || []),
      ].filter(Boolean),
    ),
  ];
  test.skip(!ids.length, 'Client photographs have not been configured in this database.');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const locale of ['ne', 'en']) {
    await page.setViewportSize({ width: locale === 'ne' ? 390 : 1440, height: 900 });
    await page.goto(`/${locale}`);
    await expect(page.locator('h1')).toHaveText(
      new RegExp(locale === 'ne' ? 'प्रमेश्वर' : 'Prameshwar'),
    );
    const hero = page.locator('.civic-portrait img');
    await expect(hero).toBeVisible();
    await expect
      .poll(() =>
        hero.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
      )
      .toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.goto(`/${locale}/gallery`);
    const thumbnails = page.locator('.public-photo-archive .photo-button');
    await expect(thumbnails).toHaveCount(ids.length);
    for (const thumbnail of await thumbnails.all()) {
      await thumbnail.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          thumbnail
            .locator('img')
            .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
        )
        .toBe(true);
    }
    const dialog = page.getByRole('dialog');
    await expect(page.locator('dialog img')).toHaveCount(0);
    await thumbnails.last().click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[aria-live]')).toHaveText(`${ids.length} / ${ids.length}`);
    await page.keyboard.press('ArrowRight');
    await expect(dialog.locator('[aria-live]')).toHaveText(`1 / ${ids.length}`);
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.locator('[aria-live]')).toHaveText(`${ids.length} / ${ids.length}`);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(thumbnails.last()).toBeFocused();
    await expect(page.locator('dialog img')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page.goto('/ne/contact');
  await page.getByLabel('पूरा नाम').fill('स्थानीय परीक्षण');
  expect(errors).toEqual([]);
});
test('browser acceptance: draft, preview, approve, publish, edit snapshot, republish and unpublish', async ({
  page,
  browser,
}) => {
  await login(page);
  await page.goto('/admin/content/new?kind=NEWS');
  const title = `QA नेपाली समाचार ${stamp}`,
    slug = `${prefix}-ui-publication`;
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
  await page.getByLabel('URL slug', { exact: true }).fill(slug);
  await page.locator('.tiptap').fill('यो स्थानीय परीक्षण सामग्री हो। यसलाई अन्तिम प्रकाशनमा राखिने छैन।');
  await page.getByLabel('SEO title', { exact: true }).fill(`QA SEO ${stamp}`);
  await page
    .getByLabel('निजी प्रमाण र सन्दर्भ / Private references')
    .fill('SECRET INTERNAL QA REFERENCE');
  for (const label of [
    'तथ्य र स्रोत जाँच गरिएको छ।',
    'तस्बिर र प्रकाशन अनुमति छ।',
    'यस भाषाको सामग्री समीक्षा भयो।',
  ])
    await page.getByLabel(label).check();
  await page.getByRole('button', { name: 'मस्यौदा सुरक्षित', exact: true }).click();
  await expect(page.getByText('मस्यौदा सुरक्षित भयो', { exact: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  createdIds.push(id);
  const publicContext = await browser.newContext(),
    publicPage = await publicContext.newPage();
  expect((await publicPage.goto(`${base}/ne/news/${slug}`))?.status()).toBe(404);
  const popup = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'पूर्वावलोकन' }).click();
  const preview = await popup;
  await expect(preview.locator('h1')).toHaveText(title);
  await preview.close();
  await page.getByRole('button', { name: 'समीक्षाका लागि पठाउनुहोस्' }).click();
  await page.getByRole('button', { name: 'स्वीकृति दिनुहोस्' }).click();
  await page.getByRole('button', { name: 'वेबसाइटमा प्रकाशित गर्नुहोस्' }).click();
  await expect(page.getByText('प्रकाशित — सुरक्षित भयो', { exact: true })).toBeVisible();
  await publicPage.goto(`${base}/ne/news/${slug}`);
  await expect(publicPage.locator('h1')).toHaveText(title);
  await expect(publicPage).toHaveTitle(new RegExp(`QA SEO ${stamp}`));
  expect(await publicPage.locator('body').innerText()).not.toContain(
    'SECRET INTERNAL QA REFERENCE',
  );
  await publicPage.goto(`${base}/ne/news?q=${encodeURIComponent(title)}`);
  await expect(publicPage.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill(`${title} — संशोधित`);
  await page.getByRole('button', { name: 'मस्यौदा सुरक्षित', exact: true }).click();
  await expect(page.getByText('मस्यौदा सुरक्षित भयो', { exact: true })).toBeVisible();
  await publicPage.goto(`${base}/ne/news/${slug}`);
  await expect(publicPage.locator('h1')).toHaveText(title);
  await page.getByRole('button', { name: 'समीक्षाका लागि पठाउनुहोस्' }).click();
  await page.getByRole('button', { name: 'स्वीकृति दिनुहोस्' }).click();
  await page.getByRole('button', { name: 'वेबसाइटमा प्रकाशित गर्नुहोस्' }).click();
  await expect(page.getByText('प्रकाशित — सुरक्षित भयो', { exact: true })).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.locator('h1')).toHaveText(`${title} — संशोधित`);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'प्रकाशन हटाउनुहोस्' }).click();
  await expect(page.getByText('मस्यौदा — सुरक्षित भयो', { exact: true })).toBeVisible();
  expect((await publicPage.goto(`${base}/ne/news/${slug}`))?.status()).toBe(404);
  await publicContext.close();
  expect(await db.contentRevision.count({ where: { entryId: id } })).toBeGreaterThan(5);
});
test('server permissions, origin protection, stale writes and independent translations', async ({
  page,
  browser,
}) => {
  await login(page);
  const saved = await create(page.request, 'ARTICLE');
  expect((await step(page.request, saved, 'publish')).status()).toBe(400);
  const noOrigin = await page.request.post('/api/admin', {
    data: { action: 'save', content: draft() },
  });
  expect(noOrigin.status()).toBe(403);
  const cross = await page.request.post('/api/admin', {
    headers: { Origin: 'https://evil.test' },
    data: { action: 'save', content: draft() },
  });
  expect(cross.status()).toBe(403);
  const anonymous = await browser.newContext();
  expect(
    (
      await anonymous.request.post(`${base}/api/admin`, {
        headers: { Origin: origin },
        data: { action: 'save', content: draft() },
      })
    ).status(),
  ).toBe(401);
  await publish(page.request, saved);
  const editorContext = await browser.newContext(),
    editor = await editorContext.newPage();
  await login(editor, 'EDITOR');
  expect((await step(editor.request, saved, 'approve')).status()).toBe(403);
  expect((await step(editor.request, saved, 'unpublish')).status()).toBe(403);
  expect(
    (await api(editor.request, { action: 'settings', settings: defaultSettingsStub() })).status(),
  ).toBe(403);
  expect((await editor.request.get('/api/admin/export')).status()).toBe(403);
  const t = await db.contentTranslation.findUniqueOrThrow({
    where: { entryId_locale: { entryId: saved.id, locale: 'ne' } },
  });
  const updated = await api(editor.request, {
    action: 'save',
    content: {
      ...draft('ARTICLE', t.slug),
      id: saved.id,
      version: saved.version,
      title: 'QA changed draft',
    },
  });
  expect(updated.status()).toBe(200);
  expect(
    (
      await api(page.request, {
        action: 'save',
        content: { ...draft('ARTICLE', t.slug), id: saved.id, version: saved.version },
      })
    ).status(),
  ).toBe(409);
  const english = await api(page.request, {
    action: 'save',
    content: {
      ...draft('ARTICLE', `${prefix}-english`, 'en'),
      id: saved.id,
      title: 'QA English draft',
    },
  });
  expect(english.status()).toBe(200);
  const englishPublic = await anonymous.request.get(`${base}/en/articles/${prefix}-english`);
  expect(englishPublic.status()).toBe(404);
  const publicNe = await anonymous.request.get(`${base}/ne/articles/${t.slug}`);
  expect(publicNe.status()).toBe(200);
  expect(await publicNe.text()).not.toContain('QA changed draft');
  await editorContext.close();
  await anonymous.close();
});
function defaultSettingsStub() {
  return {};
}
test('media is optimized, private by default, approved for use, and protected from unsafe deletion', async ({
  page,
  browser,
}) => {
  await login(page);
  await page.goto('/admin/media');
  const buffer = await sharp({
    create: { width: 640, height: 480, channels: 3, background: '#e9e6df' },
  })
    .png()
    .toBuffer();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: `${prefix}.png`, mimeType: 'image/png', buffer });
  await expect(page.getByRole('status').filter({ hasText: 'तस्बिर सुरक्षित भयो' })).toBeVisible();
  const media = await db.media.findFirstOrThrow({ where: { filename: `${prefix}.png` } });
  const anonymous = await browser.newContext();
  expect((await anonymous.request.get(`${base}/api/media/${media.id}`)).status()).toBe(404);
  await page.getByRole('button', { name: `Edit image: ${prefix}.png` }).click();
  await page.getByLabel('नेपाली alt text', { exact: true }).fill('स्थानीय परीक्षणको समतल रङ');
  await page.getByLabel('English alt text', { exact: true }).fill('Flat color local test image');
  await page.getByLabel('यो तस्बिर सार्वजनिक रूपमा प्रयोग गर्ने अनुमति छ।').check();
  await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const saved = await create(page.request, 'GALLERY', { coverId: media.id, mediaIds: [media.id] });
  await publish(page.request, saved);
  expect((await anonymous.request.get(`${base}/api/media/${media.id}`)).status()).toBe(200);
  expect((await api(page.request, { action: 'media-delete', id: media.id })).status()).toBe(409);
  const invalid = await page.request.post('/api/media', {
    headers: { Origin: origin },
    multipart: {
      files: {
        name: 'unsafe.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from('<svg onload="alert(1)"/>'),
      },
    },
  });
  expect(invalid.status()).toBe(400);
  expect(media.mime).toBe('image/webp');
  expect(media.width).toBe(640);
  await step(page.request, saved, 'unpublish');
  await db.contentEntry.delete({ where: { id: saved.id } });
  createdIds.splice(createdIds.indexOf(saved.id), 1);
  expect((await api(page.request, { action: 'media-delete', id: media.id })).status()).toBe(200);
  await anonymous.close();
});
test('projects, events, biography, homepage, gallery and scheduling persist and publish', async ({
  page,
}) => {
  await login(page);
  const occupiedPages = await db.page.findMany({ select: { key: true } });
  const sparePage = pageDefinitions.find(
    (p) => !occupiedPages.some((saved) => saved.key === p.key),
  );
  for (const kind of ['SOCIAL', 'INITIATIVE', 'EVENT', ...(sparePage ? ['PAGE'] : [])]) {
    const saved = await create(page.request, kind, {
      ...(kind === 'INITIATIVE' ? { status: 'ONGOING', location: 'QA test location' } : {}),
      ...(kind === 'EVENT'
        ? { status: 'CONFIRMED', startDate: '2030-01-01T06:00:00Z', location: 'QA test location' }
        : {}),
      ...(kind === 'PAGE'
        ? {
            pageKey: sparePage!.key,
            timeline: [
              {
                year: 'QA',
                titleNe: 'परीक्षण',
                titleEn: 'Test',
                descriptionNe: 'स्थानीय परीक्षण',
                descriptionEn: 'Local test',
                verified: true,
              },
            ],
          }
        : {}),
    });
    await publish(page.request, saved);
    const t = await db.contentTranslation.findUniqueOrThrow({
      where: { entryId_locale: { entryId: saved.id, locale: 'ne' } },
    });
    const snapshot = JSON.parse(t.publishedSnapshot!);
    expect(snapshot.title).toContain('QA');
    const path =
      kind === 'PAGE'
        ? `/ne/${snapshot.pageKey}`
        : `/ne/${({ SOCIAL: 'social-work', INITIATIVE: 'initiatives', EVENT: 'events' } as Record<string, string>)[kind]}/${t.slug}`;
    expect((await page.request.get(path)).status()).toBe(200);
    if (kind === 'EVENT') {
      const changed = await api(page.request, {
        action: 'save',
        content: {
          ...draft('EVENT', t.slug),
          id: saved.id,
          version: t.version,
          status: 'CANCELLED',
          startDate: '2030-01-01T06:00:00Z',
        },
      });
      const next = await changed.json();
      await publish(page.request, next);
      const cancelled = await db.contentTranslation.findUniqueOrThrow({ where: { id: t.id } });
      expect(JSON.parse(cancelled.publishedSnapshot!).status).toBe('CANCELLED');
    }
  }
  const existingHome = await db.page.findUnique({
    where: { key: 'home' },
    include: { entry: { include: { translations: true } } },
  });
  if (existingHome) {
    const published = existingHome.entry.translations.find(
      (t) => t.locale === 'ne',
    )?.publishedSnapshot;
    if (published)
      expect(await (await page.request.get('/ne')).text()).toContain(JSON.parse(published).summary);
  } else {
    const home = await create(page.request, 'PAGE', {
      pageKey: 'home',
      summary: 'QA homepage introduction',
    });
    await publish(page.request, home);
    expect(await (await page.request.get('/ne')).text()).toContain('QA homepage introduction');
  }
  const scheduled = await create(page.request);
  expect((await step(page.request, scheduled, 'submit')).status()).toBe(200);
  expect((await step(page.request, scheduled, 'approve')).status()).toBe(200);
  expect(
    (
      await step(page.request, scheduled, 'schedule', {
        scheduledFor: new Date(Date.now() + 120000).toISOString(),
      })
    ).status(),
  ).toBe(200);
  await db.publicationSchedule.updateMany({
    where: { translation: { entryId: scheduled.id } },
    data: { scheduledFor: new Date(Date.now() - 1000) },
  });
  const jobs = await runMaintenance();
  expect(jobs.published).toBe(1);
  expect((await runMaintenance()).published).toBe(0);
  const t = await db.contentTranslation.findUniqueOrThrow({
    where: { entryId_locale: { entryId: scheduled.id, locale: 'ne' } },
  });
  expect(t.state).toBe('PUBLISHED');
  const cancelledSchedule = await create(page.request);
  await step(page.request, cancelledSchedule, 'submit');
  await step(page.request, cancelledSchedule, 'approve');
  await step(page.request, cancelledSchedule, 'schedule', {
    scheduledFor: new Date(Date.now() + 120000).toISOString(),
  });
  const old = await db.contentTranslation.findUniqueOrThrow({
    where: { entryId_locale: { entryId: cancelledSchedule.id, locale: 'ne' } },
  });
  await api(page.request, {
    action: 'save',
    content: { ...draft('NEWS', old.slug), ...cancelledSchedule, title: 'QA schedule invalidated' },
  });
  expect(
    await db.publicationSchedule.count({ where: { translationId: old.id, completedAt: null } }),
  ).toBe(0);
});
test('contact form persists, spam checks apply, inbox notes, status and CSV work', async ({
  page,
}) => {
  await page.goto('/en/contact');
  await page.getByLabel('Full name', { exact: true }).fill('QA Contact');
  await page.getByLabel('Email address', { exact: true }).fill(`${prefix}@example.test`);
  await page
    .getByLabel('Your message', { exact: true })
    .fill('This is a local inquiry test and contains no sensitive personal information.');
  await page.getByLabel('I agree to the use of these details to respond to my inquiry.').check();
  await page.waitForTimeout(2100);
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Your message has been received.' }),
  ).toBeVisible();
  const inquiry = await db.contactInquiry.findFirstOrThrow({
    where: { email: `${prefix}@example.test` },
  });
  const spam = await page.request.post('/api/contact', {
    headers: { Origin: origin },
    data: {
      name: 'QA',
      email: `${prefix}@example.test`,
      category: 'GENERAL',
      message: 'A sufficiently long spam inquiry message',
      consent: true,
      website: 'spam.test',
      startedAt: Date.now() - 5000,
    },
  });
  expect(spam.status()).toBe(400);
  await login(page);
  await page.goto(`/admin/inquiries?q=${prefix}`);
  await expect(page.getByRole('heading', { name: 'QA Contact', exact: true })).toBeVisible();
  await page.locator('.inquiry-card').getByLabel('Inquiry status').selectOption('RESOLVED');
  await page.getByText('आन्तरिक टिप्पणी / Internal notes').click();
  await page.getByLabel('Internal notes', { exact: true }).fill('QA internal note');
  await page.getByRole('button', { name: 'सुरक्षित गर्नुहोस्', exact: true }).click();
  await expect(page.getByText('सुरक्षित भयो।', { exact: true })).toBeVisible();
  expect((await db.contactInquiry.findUniqueOrThrow({ where: { id: inquiry.id } })).status).toBe(
    'RESOLVED',
  );
  const csv = await page.request.get('/api/admin/export');
  expect(csv.status()).toBe(200);
  expect(csv.headers()['cache-control']).toContain('no-store');
  expect(await csv.text()).toContain('QA internal note');
});
test('settings drafts, published branding, user access and one-time password recovery', async ({
  page,
  browser,
}) => {
  await login(page);
  const settings = await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } });
  const email = `${prefix}-account@example.test`,
    password = randomBytes(24).toString('base64url');
  let accountId = '';
  try {
    await page.goto('/admin/settings');
    await page.getByLabel('English footer', { exact: true }).fill(`QA footer ${stamp}`);
    await page.getByRole('button', { name: 'मस्यौदा सुरक्षित', exact: true }).click();
    await expect(page.getByText('सेटिङ मस्यौदा सुरक्षित भयो।', { exact: true })).toBeVisible();
    expect(await (await page.request.get('/en')).text()).not.toContain(`QA footer ${stamp}`);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'सेटिङ प्रकाशित गर्नुहोस्', exact: true }).click();
    await expect(page.getByText('सेटिङ वेबसाइटमा प्रकाशित भयो।', { exact: true })).toBeVisible();
    expect(await (await page.request.get('/en')).text()).toContain(`QA footer ${stamp}`);
    const createUser = await api(page.request, {
      action: 'user-create',
      user: { name: 'QA temporary editor', email, password, roleName: 'EDITOR' },
    });
    expect(createUser.status()).toBe(200);
    const account = await db.user.findUniqueOrThrow({ where: { email } });
    accountId = account.id;
    expect(account.passwordHash).not.toBe(password);
    const editorContext = await browser.newContext();
    const editor = await editorContext.newPage();
    await editor.goto(`${base}/admin/login`);
    await editor.getByLabel('इमेल ठेगाना / Email').fill(email);
    await editor.getByLabel('पासवर्ड / Password', { exact: true }).fill(password);
    await editor.getByRole('button', { name: 'सुरक्षित लगइन' }).click();
    await expect(editor).toHaveURL(/\/admin$/);
    expect(
      (
        await api(editor.request, {
          action: 'user-create',
          user: {
            name: 'No permission',
            email: `${prefix}-forbidden@example.test`,
            password,
            roleName: 'SUPER_ADMIN',
          },
        })
      ).status(),
    ).toBe(403);
    const raw = randomBytes(32).toString('hex'),
      hash = createHash('sha256').update(raw).digest('hex');
    await db.passwordReset.create({
      data: { id: hash, userId: account.id, expiresAt: new Date(Date.now() + 60000) },
    });
    const newPassword = randomBytes(24).toString('base64url');
    const reset = await editor.request.post('/api/auth/reset', {
      headers: { Origin: origin },
      data: { resetToken: raw, password: newPassword },
    });
    expect(reset.status()).toBe(200);
    expect(await db.session.count({ where: { userId: account.id } })).toBe(0);
    const reuse = await editor.request.post('/api/auth/reset', {
      headers: { Origin: origin },
      data: { resetToken: raw, password: newPassword },
    });
    expect(reuse.status()).toBe(400);
    expect(
      (
        await api(page.request, {
          action: 'user-update',
          user: { id: account.id, roleName: 'EDITOR', disabled: true },
        })
      ).status(),
    ).toBe(200);
    const disabledLogin = await editor.request.post('/api/auth/login', {
      headers: { Origin: origin },
      data: { email, password: newPassword },
    });
    expect(disabledLogin.status()).toBe(401);
    await editorContext.close();
  } finally {
    await db.siteSettings.update({
      where: { id: 'site' },
      data: { draft: settings.draft, published: settings.published },
    });
    if (accountId) {
      await db.auditLog.deleteMany({
        where: { OR: [{ userId: accountId }, { target: accountId }] },
      });
      await db.user.deleteMany({ where: { id: accountId } });
    }
  }
});
test('responsive public and admin layouts, mobile menu and WCAG automated checks', async ({
  page,
}) => {
  await login(page);
  const paths = [
    '/ne',
    '/en',
    '/ne/about',
    '/ne/business',
    '/en/business',
    '/ne/political',
    '/en/political',
    '/en/news',
    '/ne/social-work',
    '/ne/initiatives',
    '/ne/gallery',
    '/ne/events',
    '/en/contact',
    '/admin',
    '/admin/content',
    '/admin/media',
    '/admin/settings',
    '/admin/content/new?kind=NEWS',
  ];
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    for (const path of paths) {
      await page.goto(path);
      await page.locator('h1').waitFor();
      const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(over, `${path} at ${width}px`).toBe(false);
    }
  }
  for (const path of [
    '/ne',
    '/en/contact',
    '/admin',
    '/admin/content/new?kind=NEWS',
    '/admin/settings',
  ]) {
    await page.goto(path);
    const a = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      a.violations.map((v) => ({
        id: v.id,
        description: v.description,
        nodes: v.nodes.map((n) => n.target),
      })),
      path,
    ).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ne');
  await page.getByRole('button', { name: 'मेनु खोल्नुहोस्' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'मेनु खोल्नुहोस्' })).toBeFocused();
  await page.getByRole('button', { name: 'मेनु खोल्नुहोस्' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'परिचय', exact: false }).first().click();
  await expect(page).toHaveURL(/\/ne\/about$/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ne');
  expect(await page.locator('h1').isVisible()).toBe(true);
});

test('locale switching preserves shared project fields, Nepal times, and soft deletion', async ({
  page,
}) => {
  await login(page);
  await page.goto('/admin/content/new?kind=INITIATIVE');
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('QA bilingual project');
  await page.getByLabel('URL slug', { exact: true }).fill(`${prefix}-bilingual`);
  await page
    .locator('.tiptap')
    .fill('यो स्थानीय द्विभाषिक प्रणाली परीक्षणका लागि मात्र लेखिएको विवरण हो।');
  await page.getByLabel('स्थान / Location', { exact: true }).fill('QA shared location');
  await page.getByLabel('अवस्था / Status').selectOption('ONGOING');
  await page.getByLabel('सुरु मिति / Start (नेपाल समय)', { exact: true }).fill('2030-01-01T11:45');
  await page.getByRole('button', { name: 'मस्यौदा सुरक्षित', exact: true }).click();
  await expect(page.getByText('मस्यौदा सुरक्षित भयो', { exact: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  createdIds.push(id);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByLabel('स्थान / Location', { exact: true })).toHaveValue(
    'QA shared location',
  );
  await expect(page.getByLabel('अवस्था / Status')).toHaveValue('ONGOING');
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('QA English project');
  await page.getByLabel('URL slug', { exact: true }).fill(`${prefix}-bilingual-en`);
  await page
    .locator('.tiptap')
    .fill('This is a local test translation without a public factual claim.');
  await page.getByRole('button', { name: 'मस्यौदा सुरक्षित', exact: true }).click();
  await expect(page.getByText('मस्यौदा सुरक्षित भयो', { exact: true })).toBeVisible();
  const project = await db.initiative.findUniqueOrThrow({ where: { entryId: id } });
  expect(project.location).toBe('QA shared location');
  expect(project.status).toBe('ONGOING');
  expect(project.startDate?.toISOString()).toBe('2030-01-01T06:00:00.000Z');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'सामग्री हटाउनुहोस् / Delete entry', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/content$/);
  expect((await db.contentEntry.findUniqueOrThrow({ where: { id } })).deletedAt).not.toBeNull();
});
test('repeated sign-in failures are rate limited', async ({ request }) => {
  for (let i = 0; i < 8; i++) {
    const response = await request.post('/api/auth/login', {
      headers: { Origin: origin },
      data: { email: `${prefix}-missing@example.test`, password: 'incorrect-password' },
    });
    expect(response.status()).toBe(401);
  }
  const blocked = await request.post('/api/auth/login', {
    headers: { Origin: origin },
    data: { email: `${prefix}-missing@example.test`, password: 'incorrect-password' },
  });
  expect(blocked.status()).toBe(429);
});
