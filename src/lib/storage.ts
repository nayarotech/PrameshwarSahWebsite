import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { HttpError } from './security';
// Drivers: "s3" (private bucket), "disk" (a private folder on the server, e.g. a cPanel home
// directory outside public_html) and "local" (development only, .local/media).
function driver() {
  if (process.env.STORAGE_DRIVER === 's3') return 's3';
  if (process.env.STORAGE_DRIVER === 'disk') return 'disk';
  if (process.env.NODE_ENV === 'production')
    throw new HttpError(503, 'Durable object storage is not configured.');
  return 'local';
}
function mediaDir() {
  if (driver() === 'disk') {
    const dir = process.env.MEDIA_DIR || '';
    if (!isAbsolute(dir))
      throw new HttpError(503, 'MEDIA_DIR must be an absolute path when STORAGE_DRIVER=disk.');
    return dir;
  }
  return resolve('.local/media');
}
function s3() {
  if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY)
    throw new HttpError(503, 'Object storage credentials are missing.');
  return new S3Client({
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'auto',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });
}
function local(key: string) {
  if (!/^[a-f0-9-]+\.webp$/.test(key)) throw new HttpError(400, 'Invalid media key.');
  return resolve(mediaDir(), key);
}
export async function putObject(key: string, data: Buffer) {
  if (driver() === 's3')
    await s3().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: data,
        ContentType: 'image/webp',
      }),
    );
  else {
    await mkdir(mediaDir(), { recursive: true, mode: 0o750 });
    await writeFile(local(key), data);
  }
}
export async function getObject(key: string) {
  if (driver() === 's3') {
    const result = await s3().send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
    );
    return Buffer.from(await result.Body!.transformToByteArray());
  }
  return readFile(local(key));
}
export async function deleteObject(key: string) {
  if (driver() === 's3')
    await s3().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  else
    await unlink(local(key)).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT') throw e;
    });
}
