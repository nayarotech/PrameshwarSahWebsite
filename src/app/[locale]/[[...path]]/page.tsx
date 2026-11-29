import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowUpRight, MapPin, CalendarDays } from 'lucide-react';
import { Locale, routes, siteUrl } from '@/lib/config';
import { getPost, getPosts, getSettings, postHref } from '@/lib/content';
import { GalleryLightbox, ShareButton } from '@/components/public-shell';
import { VideoEmbed } from '@/components/video-embed';
import { EditorialImage } from '@/components/editorial-image';
import { PostCard, formatDate as date } from '@/components/post-card';
import { PublicFrame } from '@/components/public-frame';
import { PageBlocks } from '@/components/page-blocks';
import { ArchiveSection } from '@/components/archive-section';
import { pageByPath } from '@/lib/blocks';
import { getPublishedBlocks } from '@/lib/page-layouts';
import { loadBlockData } from '@/lib/page-render';
export const dynamic = 'force-dynamic';
type Props = {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
function validLocale(value: string): Locale {
  if (value !== 'ne' && value !== 'en') notFound();
  return value;
}
function time(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kathmandu',
  }).format(new Date(value));
}
const labels = {
  ne: {
    home: 'गृहपृष्ठ',
    about: 'परिचय',
    contact: 'सम्पर्क गर्नुहोस्',
    read: 'पूरा लेख पढ्नुहोस्',
    all: 'सबै हेर्नुहोस्',
    news: 'समाचार र सूचना',
    activities: 'गतिविधिहरू',
    empty: 'अहिले कुनै सामग्री प्रकाशित भएको छैन।',
    latest: 'पछिल्ला प्रकाशनहरू',
    personal: 'व्यक्तिगत वेबसाइट',
    privacy: 'गोपनीयता नीति',
  },
  en: {
    home: 'Home',
    about: 'About',
    contact: 'Get in touch',
    read: 'Read the article',
    all: 'View all',
    news: 'News & announcements',
    activities: 'Activities',
    empty: 'There are no publications here yet.',
    latest: 'Latest publications',
    personal: 'Personal website',
    privacy: 'Privacy policy',
  },
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, path = [] } = await params,
    locale = validLocale(raw),
    s = await getSettings(),
    ne = locale === 'ne';
  const post =
    path.length === 2
      ? await getPost(locale, path[0], path[1])
      : (await getPosts(locale, 'PAGE')).find((p) => p.pageKey === (path[0] || 'home'));
  const route = routes.find((r) => r.path === path[0]);
  const title =
    post?.seoTitle ||
    post?.title ||
    (route
      ? ne
        ? route.ne
        : route.en
      : path[0] === 'privacy'
        ? labels[locale].privacy
        : ne
          ? s.nameNe
          : s.nameEn);
  const description = post?.seoDescription || post?.summary || (ne ? s.seoNe : s.seoEn);
  const url = `${siteUrl()}/${locale}${path.length ? '/' + path.join('/') : ''}`;
  let alternates: Record<string, string> = {};
  if (post) {
    const translations = await getPosts(locale === 'ne' ? 'en' : 'ne');
    const other = translations.find((p) => p.id === post.id);
    alternates = {
      [locale]: url,
      ...(other
        ? {
            [other.locale]: `${siteUrl()}${postHref(other)}`,
          }
        : {}),
    };
  } else
    alternates = {
      ne: `${siteUrl()}/ne${path.length ? '/' + path.join('/') : ''}`,
      en: `${siteUrl()}/en${path.length ? '/' + path.join('/') : ''}`,
    };
  return {
    title: path.length ? title : { absolute: title },
    description,
    alternates: { canonical: url, languages: alternates },
    openGraph: {
      title,
      description,
      url,
      type: post && ['ARTICLE', 'NEWS'].includes(post.kind) ? 'article' : 'website',
      locale: ne ? 'ne_NP' : 'en_US',
      ...(post?.cover
        ? {
            images: [
              {
                url: `${siteUrl()}/api/media/${post.cover.id}`,
                width: post.cover.width,
                height: post.cover.height,
              },
            ],
          }
        : {}),
    },
    robots: { index: true, follow: true },
  };
}
export default async function PublicPage({ params, searchParams }: Props) {
  const { locale: raw, path = [] } = await params,
    locale = validLocale(raw),
    ne = locale === 'ne',
    s = await getSettings(),
    query = await searchParams;
  if (!s.enabledLanguages.includes(locale)) notFound();
  const builderPage = path.length <= 1 ? pageByPath(path[0] || '') : undefined;
  if (builderPage) {
    // Pages made of editable sections (home, profile pages, list pages, contact, privacy).
    const blocks = await getPublishedBlocks(builderPage.key);
    const data = await loadBlockData(locale, blocks);
    const archive =
      'archive' in builderPage ? (
        <ArchiveSection
          locale={locale}
          path={builderPage.path}
          query={query}
          allPosts={data.posts}
          photos={data.photos}
        />
      ) : undefined;
    return (
      <PublicFrame locale={locale} settings={data.settings}>
        <PageBlocks
          blocks={blocks}
          ctx={{ locale, settings: data.settings, media: data.media, posts: data.posts, archive }}
        />
        {builderPage.key === 'privacy' && (
          <p className="wrap privacy-retention">
            {ne
              ? `हाल सन्देश राख्ने अवधि: ${new Intl.NumberFormat('ne-NP').format(s.retentionDays)} दिन।`
              : `Current inquiry retention period: ${s.retentionDays} days.`}
          </p>
        )}
      </PublicFrame>
    );
  }
  let content: React.ReactNode;
  let alternate: string | undefined;
  const allPosts = await getPosts(locale);
  if (path.length === 2) {
    const post = await getPost(locale, path[0], path[1]);
    if (!post) notFound();
    const other = (await getPosts(ne ? 'en' : 'ne')).find((p) => p.id === post.id);
    alternate = other ? postHref(other) : `/${ne ? 'en' : 'ne'}/${path[0]}`;
    const related = allPosts
      .filter(
        (p) =>
          p.id !== post.id &&
          p.kind !== 'PAGE' &&
          (post.relatedEntryIds.includes(p.id) || p.kind === post.kind),
      )
      .slice(0, 3);
    const structured = {
      '@context': 'https://schema.org',
      '@type': post.kind === 'EVENT' ? 'Event' : post.kind === 'NEWS' ? 'NewsArticle' : 'Article',
      headline: post.title,
      name: post.title,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      inLanguage: locale,
      description: post.summary,
      author: { '@type': 'Person', name: post.author },
      ...(post.cover ? { image: `${siteUrl()}/api/media/${post.cover.id}` } : {}),
    };
    content = (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
        />
        <article className="article-page wrap">
          <div className="breadcrumb">
            <Link href={`/${locale}/${path[0]}`}>
              {routes.find((r) => r.path === path[0])?.[ne ? 'ne' : 'en']}
            </Link>
            <span>/</span>
            <span>{ne ? 'प्रकाशन' : 'Publication'}</span>
          </div>
          <div className="article-header">
            <div className="post-meta">
              <span>
                {post.sourceType === 'COVERAGE'
                  ? ne
                    ? 'बाह्य समाचार सन्दर्भ'
                    : 'Third-party coverage'
                  : ne
                    ? 'आधिकारिक प्रकाशन'
                    : 'Official publication'}
              </span>
              <time dateTime={post.publishedAt}>{date(post.publishedAt, locale)}</time>
            </div>
            <h1>{post.title}</h1>
            {post.summary && <p className="article-deck">{post.summary}</p>}
            <div className="article-byline">
              <span>{post.author}</span>
              <ShareButton locale={locale} />
            </div>
          </div>
          {post.cover && (
            <figure className="article-cover">
              <EditorialImage media={post.cover} locale={locale} large priority />
            </figure>
          )}
          {(post.location || post.startDate || post.status) && (
            <div className="project-facts">
              {post.status && (
                <span className={`status-label ${post.status === 'CANCELLED' ? 'cancelled' : ''}`}>
                  {
                    (
                      {
                        PROPOSED: ne ? 'प्रस्तावित' : 'Proposed',
                        ONGOING: ne ? 'जारी' : 'Ongoing',
                        COMPLETED: ne ? 'सम्पन्न' : 'Completed',
                        CANCELLED: ne ? 'रद्द गरिएको' : 'Cancelled',
                        CONFIRMED: ne ? 'निश्चित' : 'Confirmed',
                      } as Record<string, string>
                    )[post.status]
                  }
                </span>
              )}
              {post.location && (
                <span>
                  <MapPin size={16} />
                  {post.location}
                </span>
              )}
              {post.startDate && (
                <span>
                  <CalendarDays size={16} />
                  {date(post.startDate, locale)}
                  {post.kind === 'EVENT' && ` · ${time(post.startDate, locale)} NPT`}
                  {post.endDate && ` — ${date(post.endDate, locale)}`}
                </span>
              )}
            </div>
          )}
          <div className="article-body prose" dangerouslySetInnerHTML={{ __html: post.body }} />
          {post.sourceType === 'COVERAGE' && post.sourceUrl && (
            <p className="article-body">
              <a
                className="text-link link"
                target="_blank"
                rel="noopener noreferrer"
                href={post.sourceUrl}
              >
                {ne ? 'मूल स्रोतमा पढ्नुहोस्' : 'Read the original source'}
                <ArrowUpRight size={18} />
              </a>
            </p>
          )}
          {post.media.length > 0 && <GalleryLightbox images={post.media} locale={locale} />}
          <VideoEmbed url={post.videoUrl} locale={locale} />
          {post.tags.length > 0 && (
            <div className="article-body article-tags">
              {post.tags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          )}
          <p className="article-body last-updated">
            {ne ? 'अन्तिम अद्यावधिक' : 'Last updated'}: {date(post.updatedAt, locale)}
          </p>
        </article>
        {related.length > 0 && (
          <section className="section stone-section">
            <div className="wrap">
              <div className="section-heading">
                <h2>{ne ? 'सम्बन्धित प्रकाशनहरू' : 'Related publications'}</h2>
              </div>
              <div className="post-grid">
                {related.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            </div>
          </section>
        )}
      </>
    );
  } else notFound();
  return (
    <PublicFrame locale={locale} settings={s} alternate={alternate}>
      {content}
    </PublicFrame>
  );
}
