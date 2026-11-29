import { cookies } from 'next/headers';

export type AdminLang = 'ne' | 'en';
export const ADMIN_LANG_COOKIE = 'admin_lang';

/** The admin interface language chosen with the नेपाली / English switch. */
export async function getAdminLang(): Promise<AdminLang> {
  return (await cookies()).get(ADMIN_LANG_COOKIE)?.value === 'en' ? 'en' : 'ne';
}

/** Server-side translator: t('नेपाली', 'English'). */
export async function adminT() {
  const lang = await getAdminLang();
  return (ne: string, en: string) => (lang === 'en' ? en : ne);
}
