import { notFound } from 'next/navigation';
import { requireUser, can } from '@/lib/auth';
import { db } from '@/lib/db';
import { builderPages, pageByKey } from '@/lib/blocks';
import { getDraftBlocks, layoutStatuses } from '@/lib/page-layouts';
import { PageBuilder } from '@/components/page-builder';

export default async function PageBuilderRoute({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!pageByKey(key)) notFound();
  const user = await requireUser();
  const [blocks, statuses, media] = await Promise.all([
    getDraftBlocks(key),
    layoutStatuses(),
    db.media.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        filename: true,
        width: true,
        height: true,
        altNe: true,
        altEn: true,
        captionNe: true,
        captionEn: true,
        credit: true,
        approvedPublic: true,
      },
    }),
  ]);
  const st = statuses[key];
  return (
    <PageBuilder
      key={key}
      pageKey={key}
      pages={builderPages.map((p) => ({ key: p.key, ne: p.ne, en: p.en, path: p.path }))}
      initialBlocks={blocks}
      initialMedia={media}
      canPublish={can(user, 'content:publish')}
      canEditMedia={can(user, 'media:edit')}
      initialStatus={{ live: !!st?.live, changed: st ? st.changed : false, everSaved: !!st }}
    />
  );
}
