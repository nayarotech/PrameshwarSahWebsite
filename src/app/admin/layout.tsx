import type { Metadata } from 'next';
import { getSettings } from '@/lib/content';
export const metadata: Metadata = {
  title: 'Website administration',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <div
      className="cms-theme"
      style={
        { '--brand': settings.primaryColor, '--display': 'var(--sans)' } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}
