import sharp, { type OutputInfo } from 'sharp';
import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { audit, requireUser } from '@/lib/auth';
import { checkOrigin, errorResponse, HttpError, rateLimit, readLimitedBody } from '@/lib/security';
import { putObject, deleteObject } from '@/lib/storage';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser('media:edit');
    await rateLimit(request, 'media-upload', 30, 3600, user.id);
    if (Number(request.headers.get('content-length') || 0) > 50_000_000)
      throw new HttpError(413, 'Upload at most 50 MB at once.');
    const bytes = await readLimitedBody(request, 50_000_000);
    const form = await new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': request.headers.get('Content-Type') || '' },
      }).formData(),
      files = form.getAll('files');
    if (!files.length || files.length > 10)
      throw new HttpError(400, 'Choose between one and ten images.');
    const uploaded = [];
    for (const file of files) {
      if (!(file instanceof File) || file.size > 15_000_000 || file.size < 1)
        throw new HttpError(400, 'Each image must be under 15 MB.');
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type))
        throw new HttpError(400, 'Only JPEG, PNG, WebP or AVIF images are accepted.');
      const input = Buffer.from(await file.arrayBuffer());
      const metadata = await sharp(input, { limitInputPixels: 40_000_000, animated: false })
        .metadata()
        .catch(() => null);
      if (!metadata || !['jpeg', 'png', 'webp', 'heif', 'avif'].includes(metadata.format || ''))
        throw new HttpError(400, 'The file content must be a valid JPEG, PNG, WebP or AVIF image.');
      let buffer: Buffer, info: OutputInfo;
      try {
        const result = await sharp(input, { limitInputPixels: 40_000_000, animated: false })
          .rotate()
          .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 84 })
          .toBuffer({ resolveWithObject: true });
        buffer = result.data;
        info = result.info;
      } catch {
        throw new HttpError(400, 'The image is invalid or too large to process.');
      }
      const key = `${randomUUID()}.webp`;
      await putObject(key, buffer);
      try {
        uploaded.push(
          await db.media.create({
            data: {
              key,
              filename:
                file.name.replace(/[^\p{L}\p{M}\p{N}._ -]/gu, '').slice(0, 180) || 'image.webp',
              mime: 'image/webp',
              size: buffer.length,
              width: info.width,
              height: info.height,
            },
          }),
        );
      } catch (e) {
        await deleteObject(key);
        throw e;
      }
    }
    await audit(user.id, 'MEDIA_UPLOADED', 'media', String(uploaded.length));
    return Response.json({ media: uploaded }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
