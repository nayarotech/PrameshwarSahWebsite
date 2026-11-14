import { cookies } from 'next/headers';
import { db } from './db';
import { hashToken, HttpError } from './security';
import { can } from './permissions';
export { can } from './permissions';
export const COOKIE = 'profile_session';
export async function currentUser() {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(value) },
    include: { user: { include: { role: { include: { permissions: true } } } } },
  });
  if (!session || session.expiresAt < new Date() || session.user.disabled) return null;
  return session.user;
}
export type AuthUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export async function requireUser(permission?: string) {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in to continue.');
  if (permission && !can(user, permission))
    throw new HttpError(403, 'Your account does not have permission for this action.');
  return user;
}
export async function audit(userId: string | null, action: string, target: string, detail = '') {
  await db.auditLog.create({ data: { userId, action, target, detail } });
}
