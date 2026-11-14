import { Prisma } from '@prisma/client';
import { db } from './db';
import { entryInclude, makeSnapshot, validatePublicationAssets } from './content';
import type { Locale } from './config';
export async function runMaintenance() {
  const due = await db.publicationSchedule.findMany({
    where: { completedAt: null, scheduledFor: { lte: new Date() } },
    select: { id: true },
    take: 50,
  });
  let published = 0,
    skipped = 0;
  for (const job of due) {
    try {
      const success = await db.$transaction(
        async (tx) => {
          const lock = await tx.$queryRaw<
            { id: string }[]
          >`SELECT "id" FROM "PublicationSchedule" WHERE "id"=${job.id} AND "completedAt" IS NULL FOR UPDATE SKIP LOCKED`;
          if (!lock.length) return false;
          const s = await tx.publicationSchedule.findUniqueOrThrow({
            where: { id: job.id },
            include: { translation: { include: { entry: { include: entryInclude } } } },
          });
          const t = s.translation;
          const publisher = await tx.user.findUnique({
            where: { id: s.authorId },
            include: { role: { include: { permissions: true } } },
          });
          if (
            t.state !== 'APPROVED' ||
            !t.approvedAt ||
            t.version !== s.approvedVersion ||
            t.entry.deletedAt ||
            !publisher ||
            publisher.disabled ||
            !publisher.role.permissions.some((p) => p.permissionName === 'content:publish')
          ) {
            await tx.publicationSchedule.update({
              where: { id: s.id },
              data: {
                completedAt: new Date(),
                error: 'Approval, content version, or publisher permission changed.',
              },
            });
            return false;
          }
          try {
            await validatePublicationAssets(t.entry, t.locale as Locale, tx);
          } catch (error) {
            await tx.publicationSchedule.update({
              where: { id: s.id },
              data: {
                completedAt: new Date(),
                error: error instanceof Error ? error.message : 'Media permission changed.',
              },
            });
            return false;
          }
          const count = await tx.contentTranslation.updateMany({
            where: { id: t.id, version: s.approvedVersion, state: 'APPROVED' },
            data: {
              state: 'PUBLISHED',
              publishedSnapshot: JSON.stringify(makeSnapshot(t.entry, t.locale as Locale)),
              publishedSlug: t.slug,
              publishedAt: t.publishedAt || new Date(),
            },
          });
          if (!count.count) throw new Error('Scheduled content changed during publication.');
          await tx.publicationSchedule.update({
            where: { id: s.id },
            data: { completedAt: new Date() },
          });
          await tx.auditLog.create({
            data: {
              userId: publisher.id,
              action: 'SCHEDULE_PUBLISHED',
              target: t.entryId,
              detail: t.locale,
            },
          });
          return true;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20000 },
      );
      if (success) published++;
      else skipped++;
    } catch (e) {
      console.error(
        'Scheduled publication deferred',
        e instanceof Error ? e.message : 'Unknown error',
      );
      skipped++;
    }
  }
  const settings = await db.siteSettings.findUnique({ where: { id: 'site' } });
  const days = settings ? JSON.parse(settings.published).retentionDays : 180;
  const removed = await db.contactInquiry.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - days * 86400_000) } },
  });
  if (removed.count)
    await db.auditLog.create({
      data: { action: 'AUTOMATED_RETENTION', target: 'inquiries', detail: String(removed.count) },
    });
  await Promise.all([
    db.rateLimit.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
    db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
    db.passwordReset.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
  ]);
  return { published, skipped, inquiriesRemoved: removed.count };
}
