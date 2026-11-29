import type { Metadata } from 'next';
import { getSettings } from '@/lib/content';
import { getAdminLang } from '@/lib/admin-lang';
import { AdminLangProvider } from '@/components/admin-lang';
export const metadata: Metadata = {
  title: 'Website administration',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [settings, lang] = await Promise.all([getSettings(), getAdminLang()]);
  return (
    <AdminLangProvider lang={lang}>
      <div
        className="cms-theme"
        lang={lang}
        style={
          { '--brand': settings.primaryColor, '--display': 'var(--sans)' } as React.CSSProperties
        }
      >
        {children}
      </div>
    </AdminLangProvider>
  );
}
