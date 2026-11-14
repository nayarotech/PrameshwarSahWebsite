import type { MetadataRoute } from 'next';
import { getPosts, getSettings, postHref } from '@/lib/content';
import { routes, siteUrl, type Locale } from '@/lib/config';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSettings(),
    enabled = settings.enabledLanguages as Locale[];
  const result: MetadataRoute.Sitemap = [];
  for (const locale of enabled) {
    for (const path of ['', ...routes.map((r) => r.path), 'privacy'])
      result.push({
        url: `${siteUrl()}/${locale}${path ? '/' + path : ''}`,
        alternates: {
          languages: Object.fromEntries(
            enabled.map((l) => [l, `${siteUrl()}/${l}${path ? '/' + path : ''}`]),
          ),
        },
      });
    const posts = await getPosts(locale);
    for (const p of posts.filter((p) => p.kind !== 'PAGE')) {
      const translations = (await Promise.all(enabled.map((l) => getPosts(l))))
        .flat()
        .filter((t) => t.id === p.id);
      result.push({
        url: `${siteUrl()}${postHref(p)}`,
        lastModified: p.updatedAt,
        alternates: {
          languages: Object.fromEntries(
            translations.map((t) => [t.locale, `${siteUrl()}${postHref(t)}`]),
          ),
        },
      });
    }
  }
  return result;
}
