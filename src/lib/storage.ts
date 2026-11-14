import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { HttpError } from './security';
function driver() {
  if (process.env.STORAGE_DRIVER === 's3') return 's3';
  if (process.env.NODE_ENV === 'production')
    throw new HttpError(503, 'Durable object storage is not configured.');
  return 'local';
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
  return resolve('.local/media', key);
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
    await mkdir(resolve('.local/media'), { recursive: true });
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
