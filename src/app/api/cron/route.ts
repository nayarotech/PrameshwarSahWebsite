import { timingSafeEqual, createHash } from 'node:crypto';
import { runMaintenance } from '@/lib/scheduler';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32)
    return Response.json({ error: 'Scheduler is not configured.' }, { status: 503 });
  const digest = (v: string) => createHash('sha256').update(v).digest();
  if (
    !timingSafeEqual(digest(request.headers.get('authorization') || ''), digest(`Bearer ${secret}`))
  )
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  return Response.json(await runMaintenance(), { headers: { 'Cache-Control': 'no-store' } });
}
