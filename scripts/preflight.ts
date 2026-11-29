import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { access, constants, mkdir } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
const errors: string[] = [],
  required = [
    'DATABASE_URL',
    'SITE_URL',
    'RATE_LIMIT_SECRET',
    'CRON_SECRET',
    ...(process.env.STORAGE_DRIVER === 's3'
      ? ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY']
      : []),
  ];
for (const key of required) if (!process.env[key]) errors.push(`${key} is required.`);
for (const key of ['RATE_LIMIT_SECRET', 'CRON_SECRET'])
  if ((process.env[key] || '').length < 32)
    errors.push(`${key} must contain at least 32 random characters.`);
try {
  if (new URL(process.env.SITE_URL!).protocol !== 'https:')
    errors.push('Production SITE_URL must use HTTPS.');
} catch {
  errors.push('SITE_URL must be a valid URL.');
}
if (process.env.STORAGE_DRIVER === 'disk') {
  const dir = process.env.MEDIA_DIR || '';
  if (!isAbsolute(dir)) errors.push('STORAGE_DRIVER=disk needs an absolute MEDIA_DIR.');
  else if (/public_html|www/.test(dir))
    errors.push('MEDIA_DIR must be outside public_html so images stay behind the app.');
  else
    try {
      await mkdir(dir, { recursive: true, mode: 0o750 });
      await access(dir, constants.W_OK);
    } catch {
      errors.push(`MEDIA_DIR ${dir} is not writable.`);
    }
} else if (process.env.STORAGE_DRIVER !== 's3')
  errors.push('Production requires STORAGE_DRIVER=s3 (private bucket) or STORAGE_DRIVER=disk.');
if (!!process.env.RESEND_API_KEY !== !!process.env.MAIL_FROM)
  errors.push('Configure both RESEND_API_KEY and MAIL_FROM for recovery email.');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
const db = new PrismaClient();
try {
  await db.$queryRaw`SELECT 1`;
  if (!(await db.user.count({ where: { roleName: 'SUPER_ADMIN', disabled: false } })))
    throw new Error('Create an active Super Administrator.');
  console.log(
    'Required configuration and database access passed. Verify private bucket permissions, email delivery, cron and backups in staging.',
  );
} finally {
  await db.$disconnect();
}
