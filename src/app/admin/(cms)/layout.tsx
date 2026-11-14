import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { AdminShell } from '@/components/admin-shell';
import { getSettings } from '@/lib/content';
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  const settings = await getSettings();
  return (
    <AdminShell
      identity={{ nameNe: settings.nameNe, nameEn: settings.nameEn, logoId: settings.logoId }}
      user={{
        name: user.name,
        roleName: user.roleName,
        permissions: user.role.permissions.map((p) => p.permissionName),
      }}
    >
      {children}
    </AdminShell>
  );
}
