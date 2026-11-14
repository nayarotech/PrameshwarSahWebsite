import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '@/lib/db';
import { COOKIE, audit, requireUser } from '@/lib/auth';
import {
  checkOrigin,
  errorResponse,
  hashToken,
  HttpError,
  jsonBody,
  rateLimit,
  token,
} from '@/lib/security';
import { siteUrl } from '@/lib/config';
import { passwordSchema } from '@/lib/validation';
export const runtime = 'nodejs';
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  try {
    checkOrigin(request);
    const { action } = await params;
    const body = await jsonBody(request);
    if (action === 'login') {
      const { email, password } = z
        .object({ email: z.email().max(200), password: z.string().min(1).max(72) })
        .parse(body);
      await rateLimit(request, 'login-ip', 20, 900);
      await rateLimit(request, 'login-account', 8, 900, email.toLowerCase());
      const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
      const valid = await bcrypt.compare(
        password,
        user?.passwordHash || '$2b$12$KIXxJ0QpDzPKBCr6wULh7u1lhl1mAbx5eCxwzTGH5nN5xC1wmmxSe',
      );
      if (!user || !valid || user.disabled)
        throw new HttpError(401, 'Email or password is incorrect. / इमेल वा पासवर्ड मिलेन।');
      const raw = token(),
        expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
      await db.session.create({ data: { id: hashToken(raw), userId: user.id, expiresAt } });
      (await cookies()).set(COOKIE, raw, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        expires: expiresAt,
      });
      await audit(user.id, 'LOGIN', user.id);
      return Response.json({ ok: true });
    }
    if (action === 'logout') {
      const jar = await cookies(),
        raw = jar.get(COOKIE)?.value;
      if (raw) await db.session.deleteMany({ where: { id: hashToken(raw) } });
      jar.delete(COOKIE);
      return Response.json({ ok: true });
    }
    if (action === 'forgot') {
      await rateLimit(request, 'reset', 5, 3600);
      const { email } = z.object({ email: z.email().max(200) }).parse(body);
      const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
      if (user && !user.disabled && process.env.RESEND_API_KEY && process.env.MAIL_FROM) {
        const raw = token();
        await db.$transaction([
          db.passwordReset.deleteMany({ where: { userId: user.id } }),
          db.passwordReset.create({
            data: {
              id: hashToken(raw),
              userId: user.id,
              expiresAt: new Date(Date.now() + 30 * 60 * 1000),
            },
          }),
        ]);
        const url = `${siteUrl()}/admin/reset?token=${raw}`;
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.MAIL_FROM,
            to: email,
            subject: 'Reset your website password',
            text: `Reset your password within 30 minutes: ${url}\nIf you did not request this, ignore this email.`,
          }),
        });
        if (!response.ok) console.error('Password reset mail delivery failed:', response.status);
      }
      return Response.json({
        ok: true,
        message:
          'If an eligible account exists and email delivery is configured, a reset link will arrive shortly.',
      });
    }
    if (action === 'reset') {
      await rateLimit(request, 'reset-confirm', 10, 3600);
      const { resetToken, password } = z
        .object({ resetToken: z.string().length(64), password: passwordSchema })
        .parse(body);
      await db.$transaction(async (tx) => {
        const reset = await tx.passwordReset.findUnique({ where: { id: hashToken(resetToken) } });
        if (!reset || reset.expiresAt < new Date())
          throw new HttpError(400, 'This reset link is invalid or expired. Request a new one.');
        const claimed = await tx.passwordReset.deleteMany({
          where: { id: reset.id, expiresAt: { gt: new Date() } },
        });
        if (!claimed.count) throw new HttpError(400, 'This link has already been used.');
        await tx.user.update({
          where: { id: reset.userId },
          data: { passwordHash: await bcrypt.hash(password, 12) },
        });
        await tx.session.deleteMany({ where: { userId: reset.userId } });
        await tx.auditLog.create({
          data: { userId: reset.userId, action: 'PASSWORD_RESET', target: reset.userId },
        });
      });
      return Response.json({ ok: true });
    }
    if (action === 'password') {
      const user = await requireUser();
      const { currentPassword, password } = z
        .object({ currentPassword: z.string().max(72), password: passwordSchema })
        .parse(body);
      await rateLimit(request, 'password-change', 5, 900, user.id);
      if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
        throw new HttpError(400, 'Your current password is incorrect.');
      await db.$transaction([
        db.user.update({
          where: { id: user.id },
          data: { passwordHash: await bcrypt.hash(password, 12) },
        }),
        db.session.deleteMany({ where: { userId: user.id } }),
      ]);
      (await cookies()).delete(COOKIE);
      return Response.json({ ok: true });
    }
    throw new HttpError(404, 'Unknown action.');
  } catch (error) {
    return errorResponse(error);
  }
}
