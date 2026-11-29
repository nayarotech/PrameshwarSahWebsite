import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser, can, audit } from '@/lib/auth';
import { checkOrigin, errorResponse, HttpError, jsonBody } from '@/lib/security';
import { saveEntry, transition } from '@/lib/content';
import { settingsSchema, passwordSchema } from '@/lib/validation';
import { deleteObject } from '@/lib/storage';
import { publishLayout, resetLayout, saveLayoutDraft } from '@/lib/page-layouts';
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const user = await requireUser();
    const b = await jsonBody(request);
    const action = z.string().parse(b.action);
    if (action === 'save') return Response.json(await saveEntry(b.content, user));
    if (action === 'layout-save')
      return Response.json(await saveLayoutDraft(z.string().parse(b.key), b.blocks, user));
    if (action === 'layout-publish')
      return Response.json(await publishLayout(z.string().parse(b.key), b.blocks, user));
    if (action === 'layout-reset')
      return Response.json(
        await resetLayout(z.string().parse(b.key), z.enum(['discard', 'default']).parse(b.mode), user),
      );
    if (action === 'content-delete') {
      if (!can(user, 'content:publish'))
        throw new HttpError(403, 'Only a publisher can delete content.');
      const id = z.string().parse(b.id);
      await db.$transaction(async (tx) => {
        const entry = await tx.contentEntry.findUniqueOrThrow({
          where: { id },
          include: { translations: true },
        });
        if (entry.translations.some((t) => t.publishedSnapshot))
          throw new HttpError(409, 'Unpublish every language before deleting this entry.');
        await tx.contentEntry.update({ where: { id }, data: { deletedAt: new Date() } });
        await tx.publicationSchedule.deleteMany({
          where: { translation: { entryId: id }, completedAt: null },
        });
        await tx.auditLog.create({
          data: { userId: user.id, action: 'CONTENT_DELETED', target: id },
        });
      });
      return Response.json({ ok: true });
    }
    if (action === 'transition')
      return Response.json(
        await transition(
          z
            .object({
              id: z.string(),
              locale: z.enum(['ne', 'en']),
              action: z.enum([
                'submit',
                'verify',
                'reject',
                'approve',
                'publish',
                'unpublish',
                'archive',
                'restore',
                'schedule',
              ]),
              version: z.number().int(),
              scheduledFor: z.string().optional(),
            })
            .parse({ ...b, action: b.operation }),
          user,
        ),
      );
    if (action === 'settings') {
      if (!can(user, 'settings:manage')) throw new HttpError(403, 'Settings access is restricted.');
      const settings = settingsSchema.parse(b.settings);
      if (b.publish) {
        for (const id of [
          ...new Set(
            [
              settings.portraitId,
              settings.profilePortraitId,
              settings.logoId,
              ...settings.homepageMediaIds,
            ].filter(Boolean),
          ),
        ]) {
          const m = await db.media.findUnique({ where: { id } });
          if (!m?.approvedPublic || !m.altNe || !m.altEn)
            throw new HttpError(
              400,
              'Brand images need public permission and Nepali and English alt text.',
            );
        }
      }
      const navigation = z
        .array(
          z.object({
            path: z.enum([
              'about',
              'social-work',
              'business',
              'political',
              'initiatives',
              'news',
              'articles',
              'gallery',
              'events',
              'contact',
            ]),
            labelNe: z.string().min(1).max(50),
            labelEn: z.string().min(1).max(50),
            visible: z.boolean(),
          }),
        )
        .max(10)
        .parse(b.navigation);
      await db.$transaction(async (tx) => {
        await tx.siteSettings.update({
          where: { id: 'site' },
          data: {
            draft: JSON.stringify(settings),
            ...(b.publish ? { published: JSON.stringify(settings) } : {}),
          },
        });
        if (b.publish)
          for (const [position, n] of navigation.entries())
            await tx.navigation.upsert({
              where: { path: n.path },
              create: { ...n, position },
              update: { ...n, position },
            });
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: b.publish ? 'SETTINGS_PUBLISHED' : 'SETTINGS_DRAFT',
            target: 'site',
          },
        });
      });
      return Response.json({ ok: true });
    }
    if (action === 'media-update') {
      if (!can(user, 'media:edit')) throw new HttpError(403, 'Media access is restricted.');
      const d = z
        .object({
          id: z.string(),
          altNe: z.string().max(500),
          altEn: z.string().max(500),
          captionNe: z.string().max(1500),
          captionEn: z.string().max(1500),
          credit: z.string().max(300),
          approvedPublic: z.boolean(),
        })
        .parse(b.media);
      const old = await db.media.findUniqueOrThrow({ where: { id: d.id } });
      if (d.approvedPublic !== old.approvedPublic && !can(user, 'content:publish'))
        throw new HttpError(403, 'Only a publisher can grant public image permission.');
      const { id, ...data } = d;
      await db.media.update({ where: { id }, data });
      await audit(user.id, 'MEDIA_UPDATED', id);
      return Response.json({ ok: true });
    }
    if (action === 'media-delete') {
      if (!can(user, 'content:publish'))
        throw new HttpError(403, 'Only a publisher can delete media.');
      const id = z.string().parse(b.id);
      const media = await db.media.findUnique({
        where: { id },
        include: { _count: { select: { covers: true, galleryItems: true } } },
      });
      if (!media) throw new HttpError(404, 'Image was not found.');
      const settings = await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } });
      if (
        media._count.covers ||
        media._count.galleryItems ||
        settings.draft.includes(id) ||
        settings.published.includes(id) ||
        (await db.contentTranslation.count({
          where: { OR: [{ body: { contains: id } }, { publishedSnapshot: { contains: id } }] },
        })) ||
        (await db.contentRevision.count({ where: { snapshot: { contains: id } } }))
      )
        throw new HttpError(
          409,
          'This image is used in content, settings or revision history. Remove those references before deleting.',
        );
      await deleteObject(media.key);
      await db.media.delete({ where: { id } });
      await audit(user.id, 'MEDIA_DELETED', id);
      return Response.json({ ok: true });
    }
    if (action === 'inquiry-update' || action === 'inquiry-delete') {
      if (!can(user, 'inquiries:manage')) throw new HttpError(403, 'Inquiry access is restricted.');
      const id = z.string().parse(b.id);
      if (action === 'inquiry-delete') await db.contactInquiry.delete({ where: { id } });
      else
        await db.contactInquiry.update({
          where: { id },
          data: z
            .object({
              status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']),
              notes: z.string().max(10000),
            })
            .parse(b),
        });
      await audit(user.id, action.toUpperCase(), id);
      return Response.json({ ok: true });
    }
    if (action === 'retention') {
      if (!can(user, 'inquiries:manage')) throw new HttpError(403, 'Inquiry access is restricted.');
      const settings = JSON.parse(
        (await db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } })).published,
      );
      const result = await db.contactInquiry.deleteMany({
        where: { createdAt: { lt: new Date(Date.now() - settings.retentionDays * 86400_000) } },
      });
      await audit(user.id, 'INQUIRY_RETENTION', 'inquiries', String(result.count));
      return Response.json({ ok: true, count: result.count });
    }
    if (action === 'user-create') {
      if (!can(user, 'users:manage')) throw new HttpError(403, 'Account management is restricted.');
      const d = z
        .object({
          name: z.string().min(1).max(100),
          email: z.email().max(200),
          password: passwordSchema,
          roleName: z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR']),
        })
        .parse(b.user);
      const created = await db.user.create({
        data: {
          name: d.name,
          email: d.email.toLowerCase(),
          passwordHash: await bcrypt.hash(d.password, 12),
          roleName: d.roleName,
        },
      });
      await audit(user.id, 'USER_CREATED', created.id);
      return Response.json({ ok: true });
    }
    if (action === 'user-update') {
      if (!can(user, 'users:manage')) throw new HttpError(403, 'Account management is restricted.');
      const d = z
        .object({
          id: z.string(),
          roleName: z.enum(['SUPER_ADMIN', 'ADMIN', 'EDITOR']),
          disabled: z.boolean(),
        })
        .parse(b.user);
      if (d.id === user.id)
        throw new HttpError(
          400,
          'Another super administrator must change your role or account status.',
        );
      await db.$transaction(
        async (tx) => {
          const old = await tx.user.findUniqueOrThrow({ where: { id: d.id } });
          if (
            old.roleName === 'SUPER_ADMIN' &&
            (d.disabled || d.roleName !== 'SUPER_ADMIN') &&
            (await tx.user.count({ where: { roleName: 'SUPER_ADMIN', disabled: false } })) <= 1
          )
            throw new HttpError(400, 'Keep at least one active super administrator.');
          await tx.user.update({
            where: { id: d.id },
            data: { roleName: d.roleName, disabled: d.disabled },
          });
          await tx.session.deleteMany({ where: { userId: d.id } });
          await tx.auditLog.create({
            data: { userId: user.id, action: 'USER_UPDATED', target: d.id },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return Response.json({ ok: true });
    }
    if (action === 'category') {
      if (!can(user, 'content:publish'))
        throw new HttpError(403, 'Taxonomy management is restricted.');
      const d = z
        .object({
          slug: z
            .string()
            .regex(/^[a-z0-9-]+$/)
            .max(100),
          nameNe: z.string().min(1).max(100),
          nameEn: z.string().min(1).max(100),
        })
        .parse(b.category);
      await db.category.upsert({ where: { slug: d.slug }, create: d, update: d });
      await audit(user.id, 'CATEGORY_SAVED', d.slug);
      return Response.json({ ok: true });
    }
    throw new HttpError(400, 'Unknown action.');
  } catch (error) {
    return errorResponse(error);
  }
}
