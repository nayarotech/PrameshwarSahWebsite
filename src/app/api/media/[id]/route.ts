import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { getObject } from '@/lib/storage';
import sharp from 'sharp';
export const runtime = 'nodejs';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const media = await db.media.findUnique({ where: { id } });
  if (!media) return new Response('Not found', { status: 404 });
  const settings = await db.siteSettings.findUnique({
    where: { id: 'site' },
    select: { published: true },
  });
  const used = await db.contentTranslation.count({
    where: { publishedSnapshot: { contains: id }, entry: { deletedAt: null } },
  });
  // Images on published page-builder pages are public too.
  const onPage = media.approvedPublic
    ? await db.pageLayout.count({ where: { published: { contains: id } } })
    : 0;
  const isPublic =
    media.approvedPublic && (used > 0 || onPage > 0 || settings?.published.includes(id));
  if (!isPublic && !(await currentUser())) return new Response('Not found', { status: 404 });
  try {
    const width = Number(new URL(request.url).searchParams.get('w') || 0);
    if (width && ![320, 480, 640, 960, 1280, 1440, 1920, 2400].includes(width))
      return new Response('Unsupported size', { status: 400 });
    const source = await getObject(media.key);
    const data =
      width && width < media.width
        ? await sharp(source)
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer()
        : source;
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(data.length),
        'Cache-Control': isPublic ? 'public, max-age=60' : 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Media unavailable', { status: 503 });
  }
}
