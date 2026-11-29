'use client';
import { createContext, useCallback, useContext, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';

export type AdminLang = 'ne' | 'en';
const LangContext = createContext<AdminLang>('ne');

export function AdminLangProvider({ lang, children }: { lang: AdminLang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}
export const useAdminLang = () => useContext(LangContext);
/** Client-side translator: t('नेपाली', 'English'). */
export function useT() {
  const lang = useContext(LangContext);
  return useCallback((ne: string, en: string) => (lang === 'en' ? en : ne), [lang]);
}

/** Segmented नेपाली / English switch for the admin interface. Stored in a cookie for a year. */
export function AdminLangToggle({ compact = false }: { compact?: boolean }) {
  const lang = useAdminLang(),
    router = useRouter(),
    [pending, start] = useTransition();
  function choose(next: AdminLang) {
    if (next === lang) return;
    document.cookie = `admin_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  }
  return (
    <div
      className={`admin-lang-toggle ${compact ? 'compact' : ''}`}
      role="group"
      aria-label="Admin language / भाषा"
      aria-busy={pending}
    >
      <Languages size={14} aria-hidden="true" />
      <button type="button" aria-pressed={lang === 'ne'} onClick={() => choose('ne')}>
        नेपाली
      </button>
      <button type="button" aria-pressed={lang === 'en'} onClick={() => choose('en')}>
        English
      </button>
    </div>
  );
}
