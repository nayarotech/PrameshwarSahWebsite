import { createHash, createHmac, randomBytes } from 'node:crypto';
import { db } from './db';
import { siteUrl } from './config';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const token = () => randomBytes(32).toString('hex');
export const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(siteUrl()).origin)
    throw new HttpError(403, 'Request origin is not allowed. Refresh the page and try again.');
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    throw new HttpError(403, 'Cross-site request rejected.');
}
export async function rateLimit(
  request: Request,
  namespace: string,
  limit: number,
  seconds: number,
  identity?: string,
) {
  // Deployment must overwrite x-forwarded-for at a trusted reverse proxy.
  const ip =
    identity ??
    request.headers.get('x-vercel-forwarded-for') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local';
  if (process.env.NODE_ENV === 'production' && !process.env.RATE_LIMIT_SECRET)
    throw new HttpError(503, 'Rate limiting is not configured.');
  const key = createHmac('sha256', process.env.RATE_LIMIT_SECRET || 'local-development-only')
    .update(`${namespace}:${ip}`)
    .digest('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + seconds * 1000);
  const rows = await db.$queryRaw<
    { count: number }[]
  >`INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${key}, 1, ${expires}) ON CONFLICT ("key") DO UPDATE SET "count" = CASE WHEN "RateLimit"."expiresAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END, "expiresAt" = CASE WHEN "RateLimit"."expiresAt" < ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END RETURNING "count"`;
  if (rows[0].count > limit) throw new HttpError(429, 'Too many attempts. Please try again later.');
}
export async function jsonBody(request: Request) {
  if (!request.headers.get('content-type')?.includes('application/json'))
    throw new HttpError(415, 'JSON is required.');
  const text = (await readLimitedBody(request, 800_000)).toString('utf8');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}
export async function readLimitedBody(request: Request, limit: number) {
  if (Number(request.headers.get('content-length') || 0) > limit)
    throw new HttpError(413, 'Request is too large.');
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new HttpError(413, 'Request is too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}
export function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError')
    return Response.json(
      { error: 'Check the required fields and their formats.' },
      { status: 400 },
    );
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002')
    return Response.json({ error: 'This slug or email is already in use.' }, { status: 409 });
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    ['P2025', 'P2034'].includes(String(error.code))
  )
    return Response.json(
      { error: 'The record changed during this action. Reload and try again.' },
      { status: 409 },
    );
  console.error('Request failed', error instanceof Error ? error.message : 'Unknown error');
  return Response.json(
    { error: 'The request could not be completed. Please try again.' },
    { status: 500 },
  );
}
