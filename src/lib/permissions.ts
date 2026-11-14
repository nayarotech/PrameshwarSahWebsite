import type { AuthUser } from './auth';
export function can(user: AuthUser, permission: string) {
  return user.role.permissions.some((p) => p.permissionName === permission);
}
