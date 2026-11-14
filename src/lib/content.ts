import { ContentKind, Prisma } from '@prisma/client';
import { db } from './db';
import type { AuthUser } from './auth';
import { can } from './permissions';
import { contentSchema } from './validation';
import { HttpError } from './security';
import { cleanHtml, plainText } from './sanitize';
import { defaultSettings, kindPath, Locale, Settings } from './config';
export const entryInclude = {
  translations: { include: { schedule: true } },
  author: { select: { name: true } },
  category: true,
  tags: { include: { tag: true } },
  cover: true,
  initiative: true,
  event: true,
  article: true,
  gallery: {
    include: { items: { include: { media: true }, orderBy: { position: 'asc' as const } } },
  },
  page: { include: { timeline: { orderBy: { position: 'asc' as const } } } },
} satisfies Prisma.ContentEntryInclude;
export type FullEntry = Prisma.ContentEntryGetPayload<{ include: typeof entryInclude }>;
export type PublicPost = {
  id: string;
  kind: ContentKind;
  locale: Locale;
  slug: string;
  title: string;
  summary: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  updatedAt: string;
  author: string;
  category: { slug: string; nameNe: string; nameEn: string } | null;
  tags: string[];
  cover: { id: string; altNe: string; altEn: string; width: number; height: number } | null;
  location: string;
  status: string;
  startDate: string;
  endDate: string;
  sourceType: string;
  sourceUrl: string;
  media: {
    id: string;
    altNe: string;
    altEn: string;
    captionNe: string;
    captionEn: string;
    credit: string;
    width: number;
    height: number;
  }[];
  videoUrl: string;
  timeline: {
    year: string;
    titleNe: string;
    titleEn: string;
    descriptionNe: string;
    descriptionEn: string;
    verified: boolean;
  }[];
  pageKey: string;
  relatedEntryIds: string[];
};
export async function getSettings(): Promise<Settings> {
  const s = await db.siteSettings.findUnique({ where: { id: 'site' } });
  return { ...defaultSettings, ...(s ? JSON.parse(s.published) : {}) };
}
export async function getPosts(locale: Locale, kind?: ContentKind): Promise<PublicPost[]> {
  const rows = await db.contentTranslation.findMany({
    where: {
      locale,
      publishedSnapshot: { not: null },
      entry: { deletedAt: null, ...(kind ? { kind } : {}) },
    },
    select: { publishedSnapshot: true },
    orderBy: { publishedAt: 'desc' },
  });
  return rows.map((r) => JSON.parse(r.publishedSnapshot!) as PublicPost);
}
export const postHref = (post: PublicPost) =>
  post.kind === 'PAGE'
    ? `/${post.locale}${post.pageKey === 'home' ? '' : `/${post.pageKey}`}`
    : `/${post.locale}/${kindPath[post.kind]}/${post.slug}`;
export async function getPost(locale: Locale, path: string, slug: string) {
  const row = await db.contentTranslation.findUnique({
    where: { locale_publishedSlug: { locale, publishedSlug: slug } },
    select: { publishedSnapshot: true, entry: { select: { deletedAt: true } } },
  });
  if (!row?.publishedSnapshot || row.entry.deletedAt) return undefined;
  const post = JSON.parse(row.publishedSnapshot) as PublicPost;
  return kindPath[post.kind] === path ? post : undefined;
}
export async function saveEntry(input: unknown, user: AuthUser) {
  const d = contentSchema.parse(input);
  if (!can(user, 'content:edit')) throw new HttpError(403, 'Editing is not permitted.');
  if (d.kind === 'INITIATIVE' && !['PROPOSED', 'ONGOING', 'COMPLETED'].includes(d.status))
    throw new HttpError(400, 'Choose a valid project status.');
  if (d.startDate && d.endDate && new Date(d.startDate) > new Date(d.endDate))
    throw new HttpError(400, 'The end date must follow the start date.');
  return db.$transaction(
    async (tx) => {
      const existing = d.id
        ? await tx.contentEntry.findUnique({ where: { id: d.id }, include: { translations: true } })
        : null;
      if (d.id && (!existing || existing.deletedAt))
        throw new HttpError(404, 'Content was not found.');
      if (existing && existing.kind !== d.kind)
        throw new HttpError(400, 'Content type cannot be changed.');
      const old = existing?.translations.find((t) => t.locale === d.locale);
      if (old && old.version !== d.version)
        throw new HttpError(
          409,
          'A newer version was saved. Reload before editing to avoid overwriting it.',
        );
      if (old && old.state === 'ARCHIVED')
        throw new HttpError(400, 'Restore this content before editing.');
      const entry = existing
        ? await tx.contentEntry.update({
            where: { id: existing.id },
            data: { coverId: d.coverId || null, categoryId: d.categoryId || null },
          })
        : await tx.contentEntry.create({
            data: {
              kind: d.kind,
              authorId: user.id,
              coverId: d.coverId || null,
              categoryId: d.categoryId || null,
            },
          });
      const values = {
        title: d.title,
        slug: d.slug,
        summary: d.summary,
        body: cleanHtml(d.body),
        references: d.references,
        factsChecked: d.factsChecked,
        rightsChecked: d.rightsChecked,
        languageChecked: d.languageChecked,
        seoTitle: d.seoTitle,
        seoDescription: d.seoDescription,
        state: 'DRAFT' as const,
        approvedAt: null,
        approvedBy: null,
      };
      const translation = old
        ? await tx.contentTranslation.update({
            where: { id: old.id, version: d.version },
            data: { ...values, version: { increment: 1 } },
          })
        : await tx.contentTranslation.create({
            data: { ...values, entryId: entry.id, locale: d.locale },
          });
      // Shared domain edits invalidate all pending approvals/schedules; published snapshots stay immutable.
      await tx.contentTranslation.updateMany({
        where: {
          entryId: entry.id,
          id: { not: translation.id },
          state: { in: ['APPROVED', 'IN_REVIEW'] },
        },
        data: { state: 'DRAFT', approvedAt: null, approvedBy: null, version: { increment: 1 } },
      });
      await tx.publicationSchedule.deleteMany({
        where: { translation: { entryId: entry.id }, completedAt: null },
      });
      await tx.contentTag.deleteMany({ where: { entryId: entry.id } });
      for (const name of [...new Set(d.tags)]) {
        const tag = await tx.tag.upsert({ where: { name }, create: { name }, update: {} });
        await tx.contentTag.create({ data: { entryId: entry.id, tagId: tag.id } });
      }
      const start = d.startDate ? new Date(d.startDate) : null,
        end = d.endDate ? new Date(d.endDate) : null;
      if (['NEWS', 'ARTICLE', 'SOCIAL'].includes(d.kind)) {
        const a = await tx.article.upsert({
          where: { entryId: entry.id },
          create: { entryId: entry.id, sourceType: d.sourceType, sourceUrl: d.sourceUrl },
          update: { sourceType: d.sourceType, sourceUrl: d.sourceUrl },
        });
        await tx.articleTranslation.upsert({
          where: { translationId: translation.id },
          create: { articleId: a.id, translationId: translation.id },
          update: {},
        });
      }
      if (d.kind === 'INITIATIVE') {
        const values = {
          status: d.status,
          location: d.location,
          startDate: start,
          completionDate: end,
          relatedEntryIds: d.relatedEntryIds,
        };
        const i = await tx.initiative.upsert({
          where: { entryId: entry.id },
          create: { entryId: entry.id, ...values },
          update: values,
        });
        await tx.initiativeTranslation.upsert({
          where: { translationId: translation.id },
          create: { initiativeId: i.id, translationId: translation.id },
          update: {},
        });
      }
      if (d.kind === 'EVENT') {
        const values = {
          startsAt: start,
          endsAt: end,
          location: d.location,
          status: d.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED',
          galleryEntryId: d.relatedEntryIds[0] || null,
        };
        const e = await tx.event.upsert({
          where: { entryId: entry.id },
          create: { entryId: entry.id, ...values },
          update: values,
        });
        await tx.eventTranslation.upsert({
          where: { translationId: translation.id },
          create: { eventId: e.id, translationId: translation.id },
          update: {},
        });
      }
      if (d.kind === 'GALLERY') {
        const g = await tx.gallery.upsert({
          where: { entryId: entry.id },
          create: { entryId: entry.id, date: start, location: d.location, videoUrl: d.videoUrl },
          update: { date: start, location: d.location, videoUrl: d.videoUrl },
        });
        await tx.galleryItem.deleteMany({ where: { galleryId: g.id } });
        if (d.mediaIds.length)
          await tx.galleryItem.createMany({
            data: [...new Set(d.mediaIds)].map((mediaId, position) => ({
              galleryId: g.id,
              mediaId,
              position,
            })),
          });
      }
      if (d.kind === 'PAGE') {
        const page = await tx.page.upsert({
          where: { entryId: entry.id },
          create: { entryId: entry.id, key: d.pageKey },
          update: { key: d.pageKey },
        });
        await tx.pageTranslation.upsert({
          where: { translationId: translation.id },
          create: { pageId: page.id, translationId: translation.id },
          update: {},
        });
        await tx.timelineEntry.deleteMany({ where: { pageId: page.id } });
        if (d.timeline.length)
          await tx.timelineEntry.createMany({
            data: d.timeline.map((t, position) => ({ ...t, pageId: page.id, position })),
          });
      }
      const full = await tx.contentEntry.findUniqueOrThrow({
        where: { id: entry.id },
        include: entryInclude,
      });
      await tx.contentRevision.create({
        data: {
          entryId: entry.id,
          translationId: translation.id,
          authorId: user.id,
          version: translation.version,
          snapshot: JSON.stringify(full),
          note: 'Draft saved',
        },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'CONTENT_SAVED',
          target: entry.id,
          detail: `${d.locale} v${translation.version}`,
        },
      });
      return {
        id: entry.id,
        version: translation.version,
        state: translation.state,
        translationId: translation.id,
        translations: await tx.contentTranslation.findMany({
          where: { entryId: entry.id },
          select: { locale: true, state: true, version: true },
        }),
      };
    },
    { timeout: 20000 },
  );
}
export function makeSnapshot(entry: FullEntry, locale: Locale): PublicPost {
  const t = entry.translations.find((t) => t.locale === locale)!;
  const image = (m: NonNullable<FullEntry['cover']>) => ({
    id: m.id,
    altNe: m.altNe,
    altEn: m.altEn,
    width: m.width,
    height: m.height,
  });
  return {
    id: entry.id,
    kind: entry.kind,
    locale,
    slug: t.slug,
    title: t.title,
    summary: t.summary,
    body: cleanHtml(t.body),
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    publishedAt: t.publishedAt?.toISOString() || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    author: entry.author.name,
    category: entry.category
      ? { slug: entry.category.slug, nameNe: entry.category.nameNe, nameEn: entry.category.nameEn }
      : null,
    tags: entry.tags.map((t) => t.tag.name),
    cover: entry.cover ? image(entry.cover) : null,
    location: entry.initiative?.location || entry.event?.location || entry.gallery?.location || '',
    status: entry.initiative?.status || entry.event?.status || '',
    startDate:
      (
        entry.initiative?.startDate ||
        entry.event?.startsAt ||
        entry.gallery?.date
      )?.toISOString() || '',
    endDate: (entry.initiative?.completionDate || entry.event?.endsAt)?.toISOString() || '',
    sourceType: entry.article?.sourceType || 'OFFICIAL',
    sourceUrl: entry.article?.sourceUrl || '',
    media:
      entry.gallery?.items.map((i) => ({
        ...image(i.media),
        captionNe: i.media.captionNe,
        captionEn: i.media.captionEn,
        credit: i.media.credit,
      })) || [],
    videoUrl: entry.gallery?.videoUrl || '',
    timeline:
      entry.page?.timeline
        .filter((t) => t.verified)
        .map((t) => ({
          year: t.year,
          titleNe: t.titleNe,
          titleEn: t.titleEn,
          descriptionNe: t.descriptionNe,
          descriptionEn: t.descriptionEn,
          verified: t.verified,
        })) || [],
    pageKey: entry.page?.key || '',
    relatedEntryIds:
      entry.initiative?.relatedEntryIds ||
      (entry.event?.galleryEntryId ? [entry.event.galleryEntryId] : []),
  };
}
export async function validatePublicationAssets(
  e: FullEntry,
  locale: Locale,
  tx: Prisma.TransactionClient,
) {
  const t = e.translations.find((t) => t.locale === locale)!;
  const ids = new Set(
    [
      e.coverId,
      ...(e.gallery?.items.map((i) => i.mediaId) || []),
      ...[...t.body.matchAll(/\/api\/media\/([a-z0-9]+)/g)].map((m) => m[1]),
    ].filter(Boolean) as string[],
  );
  const media = await tx.media.findMany({ where: { id: { in: [...ids] } } });
  if (
    media.length !== ids.size ||
    media.some((m) => !m.approvedPublic || !(locale === 'ne' ? m.altNe : m.altEn).trim())
  )
    throw new HttpError(400, 'Every image needs public permission and alt text in this language.');
}
export async function transition(
  input: { id: string; locale: Locale; action: string; version: number; scheduledFor?: string },
  user: AuthUser,
) {
  const needed = ['approve', 'reject'].includes(input.action)
    ? 'content:approve'
    : ['publish', 'unpublish', 'schedule', 'archive'].includes(input.action)
      ? 'content:publish'
      : 'content:edit';
  if (!can(user, needed))
    throw new HttpError(403, 'Your role cannot perform this editorial action.');
  return db.$transaction(
    async (tx) => {
      const e = await tx.contentEntry.findUnique({
        where: { id: input.id },
        include: entryInclude,
      });
      if (!e || e.deletedAt) throw new HttpError(404, 'Content was not found.');
      const t = e.translations.find((t) => t.locale === input.locale);
      if (!t) throw new HttpError(404, 'Save this translation before reviewing.');
      if (t.version !== input.version)
        throw new HttpError(409, 'Content changed. Reload before reviewing or publishing.');
      let data: Prisma.ContentTranslationUpdateInput = {};
      if (input.action === 'submit') {
        if (!['DRAFT', 'NEEDS_VERIFICATION'].includes(t.state))
          throw new HttpError(400, 'Only drafts can enter review.');
        data = { state: 'IN_REVIEW' };
      } else if (input.action === 'verify') {
        data = { state: 'NEEDS_VERIFICATION', approvedAt: null, approvedBy: null };
      } else if (input.action === 'reject') {
        data = { state: 'NEEDS_VERIFICATION', approvedAt: null, approvedBy: null };
      } else if (input.action === 'approve') {
        if (t.state !== 'IN_REVIEW')
          throw new HttpError(400, 'Submit this translation for review first.');
        if (!t.factsChecked || !t.rightsChecked || !t.languageChecked || !t.references.trim())
          throw new HttpError(
            400,
            'Complete all three review checks and provide supporting references before approval.',
          );
        if (plainText(t.body).length < 20)
          throw new HttpError(400, 'Add the full content before approval.');
        if (e.kind === 'EVENT' && !e.event?.startsAt)
          throw new HttpError(400, 'A verified event start time is required.');
        if (e.article?.sourceType === 'COVERAGE' && !e.article.sourceUrl)
          throw new HttpError(400, 'Third-party coverage needs a source URL.');
        await validatePublicationAssets(e, input.locale, tx);
        data = { state: 'APPROVED', approvedAt: new Date(), approvedBy: user.id };
      } else if (input.action === 'publish' || input.action === 'schedule') {
        if (t.state !== 'APPROVED' || !t.approvedAt)
          throw new HttpError(400, 'Only an approved translation can be published or scheduled.');
        await validatePublicationAssets(e, input.locale, tx);
        if (input.action === 'schedule') {
          const at = new Date(input.scheduledFor || '');
          if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000)
            throw new HttpError(
              400,
              'Choose a publication time at least one minute in the future.',
            );
          await tx.publicationSchedule.upsert({
            where: { translationId: t.id },
            create: {
              translationId: t.id,
              scheduledFor: at,
              approvedVersion: t.version,
              authorId: user.id,
            },
            update: {
              scheduledFor: at,
              approvedVersion: t.version,
              authorId: user.id,
              completedAt: null,
              error: null,
            },
          });
        } else
          data = {
            state: 'PUBLISHED',
            publishedSnapshot: JSON.stringify(makeSnapshot(e, input.locale)),
            publishedSlug: t.slug,
            publishedAt: t.publishedAt || new Date(),
          };
      } else if (input.action === 'unpublish')
        data = {
          publishedSnapshot: null,
          publishedSlug: null,
          state: 'DRAFT',
          approvedAt: null,
          approvedBy: null,
        };
      else if (input.action === 'archive')
        data = {
          publishedSnapshot: null,
          publishedSlug: null,
          state: 'ARCHIVED',
          approvedAt: null,
          approvedBy: null,
        };
      else if (input.action === 'restore') {
        if (t.state !== 'ARCHIVED') throw new HttpError(400, 'This translation is not archived.');
        data = { state: 'DRAFT', approvedAt: null, approvedBy: null };
      } else throw new HttpError(400, 'Unknown editorial action.');
      if (input.action !== 'schedule')
        await tx.publicationSchedule.deleteMany({
          where: { translationId: t.id, completedAt: null },
        });
      const result = await tx.contentTranslation.update({
        where: { id: t.id, version: input.version, state: t.state },
        data,
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: `CONTENT_${input.action.toUpperCase()}`,
          target: e.id,
          detail: input.locale,
        },
      });
      await tx.contentRevision.create({
        data: {
          entryId: e.id,
          translationId: t.id,
          authorId: user.id,
          version: t.version,
          snapshot: JSON.stringify(e),
          note: input.action,
        },
      });
      return { state: result.state, version: result.version };
    },
    { timeout: 20000 },
  );
}
export function previewSnapshot(entry: FullEntry, locale: Locale) {
  return makeSnapshot(entry, locale);
}
