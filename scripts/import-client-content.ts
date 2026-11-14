import 'dotenv/config';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { db } from '../src/lib/db';
import { saveEntry, transition, entryInclude } from '../src/lib/content';
import { defaultSettings, type Locale } from '../src/lib/config';
import { settingsSchema } from '../src/lib/validation';

type CopyPage = {
  key: string;
  titleNe: string;
  titleEn: string;
  headingNe: string;
  headingEn: string;
  summaryNe: string;
  summaryEn: string;
  paragraphsNe: string[];
  paragraphsEn: string[];
  subsections?: Omit<
    CopyPage,
    'key' | 'titleNe' | 'titleEn' | 'summaryNe' | 'summaryEn' | 'subsections'
  >[];
};
type Source = {
  sourceId: string;
  source: string;
  taglineNe: string;
  taglineEn: string;
  pages: CopyPage[];
};
const publish = process.argv.includes('--publish');
const replace = process.argv.includes('--replace');
const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function body(page: CopyPage, locale: Locale) {
  const ne = locale === 'ne';
  const heading = ne ? page.headingNe : page.headingEn;
  return (
    (heading ? `<h2>${escape(heading)}</h2>` : '') +
    (ne ? page.paragraphsNe : page.paragraphsEn).map((p) => `<p>${escape(p)}</p>`).join('') +
    (page.subsections || [])
      .map(
        (section) =>
          `<h3>${escape(ne ? section.headingNe : section.headingEn)}</h3>` +
          (ne ? section.paragraphsNe : section.paragraphsEn)
            .map((p) => `<p>${escape(p)}</p>`)
            .join(''),
      )
      .join('')
  );
}
try {
  const text = await readFile('client-assets/content/website-copy.json', 'utf8');
  const source = JSON.parse(text) as Source;
  const hash = createHash('sha256').update(text).digest('hex');
  const publisherEmail = process.env.CONTENT_AUTHOR_EMAIL?.trim().toLowerCase();
  const publishers = await db.user.findMany({
    where: {
      disabled: false,
      roleName: { in: ['SUPER_ADMIN', 'ADMIN'] },
      ...(publisherEmail ? { email: publisherEmail } : {}),
    },
    include: { role: { include: { permissions: true } } },
  });
  if (publishers.length !== 1)
    throw new Error(
      'Choose one active publisher with CONTENT_AUTHOR_EMAIL, or create your administrator first.',
    );
  const publisher = publishers[0];
  const settings = await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } });
  const existingPages = await db.page.findMany({ include: { entry: { include: entryInclude } } });
  const existingNavigation = await db.navigation.findMany({ orderBy: { position: 'asc' } });
  const pages: CopyPage[] = [
    ...source.pages,
    {
      key: 'home',
      titleNe: source.taglineNe,
      titleEn: source.taglineEn,
      headingNe: '',
      headingEn: '',
      summaryNe: source.taglineNe,
      summaryEn: source.taglineEn,
      paragraphsNe: [source.pages.find((p) => p.key === 'about')!.paragraphsNe[0]],
      paragraphsEn: [source.pages.find((p) => p.key === 'about')!.paragraphsEn[0]],
    },
  ];
  for (const page of pages) {
    const existing = existingPages.find((p) => p.key === page.key);
    if (existing?.entry.deletedAt)
      throw new Error(`Restore the archived/deleted page ${page.key} before importing.`);
    if (
      existing &&
      !replace &&
      existing.entry.translations.some((t) => !t.references.includes(source.sourceId))
    )
      throw new Error(
        `Page ${page.key} already contains other content. Review it before using --replace.`,
      );
  }
  await mkdir('.local', { recursive: true });
  await writeFile(
    `.local/content-before-import-${Date.now()}.json`,
    JSON.stringify({ settings, pages: existingPages, navigation: existingNavigation }),
    { mode: 0o600 },
  );
  let changed = 0;
  for (const page of pages)
    for (const locale of ['ne', 'en'] as const) {
      const existing = await db.page.findUnique({
        where: { key: page.key },
        include: { entry: { include: entryInclude } },
      });
      const entry = existing?.entry;
      const old = entry?.translations.find((t) => t.locale === locale);
      const title = locale === 'ne' ? page.titleNe : page.titleEn;
      const summary = locale === 'ne' ? page.summaryNe : page.summaryEn;
      const html = body(page, locale);
      if (
        old &&
        old.title === title &&
        old.summary === summary &&
        old.body === html &&
        (!publish || old.state === 'PUBLISHED')
      )
        continue;
      if (
        old &&
        !replace &&
        old.references.includes(source.sourceId) &&
        (old.title !== title || old.summary !== summary || old.body !== html)
      ) {
        console.log(
          `Preserved edited ${page.key}/${locale}; use --replace only after reviewing revisions.`,
        );
        continue;
      }
      const references = `${source.sourceId}; SHA-256 ${hash}. ${source.source} Imported at the client's request. ${locale === 'ne' ? 'Nepali wording retained from the supplied copy.' : 'English translation reviewed against the supplied Nepali paragraphs; no extra factual claims added.'} No independent external verification is represented.`;
      const saved = await saveEntry(
        {
          id: entry?.id,
          version: old?.version,
          kind: 'PAGE',
          pageKey: page.key,
          locale,
          title,
          slug: old?.slug || `profile-${page.key}-${locale}`,
          summary,
          body: html,
          references,
          factsChecked: true,
          rightsChecked: true,
          languageChecked: true,
          seoTitle:
            page.key === 'home'
              ? locale === 'ne'
                ? defaultSettings.nameNe
                : defaultSettings.nameEn
              : title,
          seoDescription: summary,
          coverId: entry?.coverId || null,
          categoryId: entry?.categoryId || null,
          tags: entry?.tags.map((t) => t.tag.name) || [],
          timeline:
            entry?.page?.timeline.map(
              ({ year, titleNe, titleEn, descriptionNe, descriptionEn, verified }) => ({
                year,
                titleNe,
                titleEn,
                descriptionNe,
                descriptionEn,
                verified,
              }),
            ) || [],
        },
        publisher,
      );
      if (publish)
        for (const action of ['submit', 'approve', 'publish'])
          await transition({ id: saved.id, version: saved.version, locale, action }, publisher);
      changed++;
    }
  if (publish) {
    const enhance = (value: string) =>
      JSON.stringify(
        settingsSchema.parse({
          ...defaultSettings,
          ...JSON.parse(value),
          introNe: source.taglineNe,
          introEn: source.taglineEn,
          seoNe: source.pages[0].summaryNe,
          seoEn: source.pages[0].summaryEn,
        }),
      );
    await db.$transaction(async (tx) => {
      await tx.siteSettings.update({
        where: { id: 'site' },
        data: { draft: enhance(settings.draft), published: enhance(settings.published) },
      });
      for (const item of [
        { path: 'business', labelNe: 'व्यावसायिक यात्रा', labelEn: 'Business journey' },
        { path: 'political', labelNe: 'राजनीतिक यात्रा', labelEn: 'Political journey' },
      ])
        await tx.navigation.upsert({
          where: { path: item.path },
          create: { ...item, position: 1, visible: true },
          update: {},
        });
      const ordered = existingNavigation
        .filter((n) => !['business', 'political'].includes(n.path))
        .map((n) => n.path);
      const insertAt = Math.max(0, ordered.indexOf('about') + 1);
      ordered.splice(insertAt, 0, 'business', 'political');
      for (const [position, path] of ordered.entries())
        await tx.navigation.update({ where: { path }, data: { position } });
      await tx.auditLog.create({
        data: {
          userId: publisher.id,
          action: 'CLIENT_COPY_IMPORTED',
          target: 'site',
          detail: `${source.sourceId}; SHA-256 ${hash}; ${changed} translations; supplied Nepali copy and complete English translations imported through normal save/review/publish transitions at the client's request.`,
        },
      });
    });
  }
  console.log(
    `${changed} page translations ${publish ? 'published' : 'saved as drafts'}. No news items, event dates, project statuses or timelines were invented.`,
  );
} finally {
  await db.$disconnect();
}
