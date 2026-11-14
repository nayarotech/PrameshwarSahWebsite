import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { entryInclude, previewSnapshot } from '@/lib/content';
import { GalleryLightbox } from '@/components/public-shell';
export default async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  if (!(await currentUser())) redirect('/admin/login');
  const { id } = await params,
    { locale: raw } = await searchParams,
    locale = raw === 'en' ? 'en' : 'ne';
  const entry = await db.contentEntry.findUnique({ where: { id }, include: entryInclude });
  if (!entry || !entry.translations.some((t) => t.locale === locale) || entry.deletedAt) notFound();
  const p = previewSnapshot(entry, locale);
  return (
    <main>
      <div className="draft-preview-banner">
        <span>निजी पूर्वावलोकन / Private draft preview · {locale.toUpperCase()}</span>
        <Link href={`/admin/content/${id}`}>← सम्पादकमा फर्कनुहोस्</Link>
      </div>
      <article className="wrap preview-article" lang={locale}>
        <h1>{p.title}</h1>
        <p>{p.summary}</p>
        {p.cover && (
          <img
            src={`/api/media/${p.cover.id}`}
            alt={locale === 'ne' ? p.cover.altNe : p.cover.altEn}
            width={p.cover.width}
            height={p.cover.height}
          />
        )}
        <div className="prose" dangerouslySetInnerHTML={{ __html: p.body }} />
        {p.media.length > 0 && <GalleryLightbox images={p.media} locale={locale} />}
      </article>
    </main>
  );
}
