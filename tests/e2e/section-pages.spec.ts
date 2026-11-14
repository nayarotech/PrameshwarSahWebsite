import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { postHref, type PublicPost } from '../../src/lib/content';
const db = new PrismaClient();
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
if (
  !['127.0.0.1', 'localhost'].includes(new URL(base).hostname) ||
  !['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname)
)
  throw new Error('Section checks are restricted to a local preview/database.');
test.afterAll(async () => {
  await db.$disconnect();
});
test('published section pages render their saved language snapshots and canonical routes', async ({
  page,
}) => {
  const translations = await db.contentTranslation.findMany({
    where: { entry: { kind: 'PAGE', deletedAt: null }, publishedSnapshot: { not: null } },
    select: { publishedSnapshot: true },
  });
  test.skip(!translations.length, 'No section copy has been published in this database.');
  for (const row of translations) {
    const post = JSON.parse(row.publishedSnapshot!) as PublicPost;
    const path = postHref(post);
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    if (post.pageKey === 'home')
      await expect(page.locator('.civic-hero-intro')).toHaveText(post.summary);
    else if (post.pageKey !== 'privacy') await expect(page.locator('h1')).toHaveText(post.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${path}$`),
    );
    expect(await page.locator('main').innerText()).not.toContain('SHA-256');
    if (post.pageKey === 'business')
      await expect(page.locator('main')).toContainText(
        post.locale === 'ne' ? 'रेनिया बजार' : 'Reniya Bazaar',
      );
  }
});
test('profile navigation exposes both journeys and supports Escape and mobile access', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ne');
  const menu = page.locator('.profile-navigation');
  test.skip(!(await menu.count()), 'Journey navigation has not been configured.');
  const trigger = menu.locator('summary');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('open', '');
  await expect(menu.getByRole('link', { name: 'व्यावसायिक यात्रा', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('link', { name: 'व्यावसायिक यात्रा', exact: true }).click();
  await expect(page).toHaveURL(/\/ne\/business$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'मेनु खोल्नुहोस्' }).click();
  await page
    .locator('#mobile-navigation')
    .getByRole('link', { name: 'राजनीतिक यात्रा', exact: true })
    .click();
  await expect(page).toHaveURL(/\/ne\/political$/);
});
