import { notFound } from 'next/navigation';
import { ContentKind } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { entryInclude } from '@/lib/content';
import { ContentEditor } from '@/components/content-editor';
export default async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { id } = await params,
    query = await searchParams,
    user = await requireUser('content:edit');
  const initial =
    id === 'new'
      ? null
      : await db.contentEntry.findUnique({ where: { id }, include: entryInclude });
  if (id !== 'new' && (!initial || initial.deletedAt)) notFound();
  const kind =
    initial?.kind ||
    (Object.values(ContentKind).includes(query.kind as ContentKind)
      ? (query.kind as ContentKind)
      : 'NEWS');
  const [media, categories, revisions, entries] = await Promise.all([
    db.media.findMany({ orderBy: { createdAt: 'desc' } }),
    db.category.findMany({ orderBy: { nameEn: 'asc' } }),
    initial
      ? db.contentRevision.findMany({
          where: { entryId: id },
          include: { translation: { select: { locale: true } } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    db.contentEntry.findMany({
      where: { deletedAt: null },
      include: { translations: { select: { title: true, locale: true } } },
    }),
  ]);
  return (
    <ContentEditor
      initial={initial}
      kind={kind}
      media={media}
      categories={categories}
      permissions={user.role.permissions.map((p) => p.permissionName)}
      revisions={revisions.map((r) => ({
        id: r.id,
        snapshot: r.snapshot,
        note: r.note,
        version: r.version,
        createdAt: r.createdAt.toISOString(),
        locale: r.translation.locale,
      }))}
      entries={entries.map((e) => ({
        id: e.id,
        title:
          e.translations.find((t) => t.locale === 'ne')?.title || e.translations[0]?.title || '',
      }))}
    />
  );
}
