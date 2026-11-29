import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { pageByKey } from '@/lib/blocks';
import { getDraftBlocks } from '@/lib/page-layouts';
import { loadBlockData } from '@/lib/page-render';
import { PublicFrame } from '@/components/public-frame';
import { PageBlocks } from '@/components/page-blocks';
import { ArchiveSection } from '@/components/archive-section';
import { PreviewBridge } from '@/components/preview-bridge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Draft preview', robots: { index: false, follow: false } };

/** Signed-in preview of a page's unpublished draft, embedded by the page builder. */
export default async function DraftPreview({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  if (!(await currentUser())) redirect('/admin/login');
  const { key } = await params,
    { locale: raw } = await searchParams,
    locale = raw === 'en' ? 'en' : 'ne';
  const page = pageByKey(key);
  if (!page) notFound();
  const blocks = await getDraftBlocks(key);
  const data = await loadBlockData(locale, blocks, true);
  const archive =
    'archive' in page ? (
      <ArchiveSection locale={locale} path={page.path} query={{}} allPosts={data.posts} photos={data.photos} />
    ) : undefined;
  return (
    <>
      <PreviewBridge pageKey={key} locale={locale} />
      <PublicFrame locale={locale} settings={data.settings}>
        <PageBlocks
          blocks={blocks}
          ctx={{ locale, settings: data.settings, media: data.media, posts: data.posts, archive, preview: true }}
        />
      </PublicFrame>
    </>
  );
}
