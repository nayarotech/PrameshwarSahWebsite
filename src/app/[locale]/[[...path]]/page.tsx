import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowRight, ArrowUpRight, Search, MapPin, CalendarDays } from 'lucide-react';
import { db } from '@/lib/db';
import { defaultSettings, kindPath, Locale, routes, siteUrl } from '@/lib/config';
import { getPost, getPosts, getSettings, postHref, PublicPost } from '@/lib/content';
import { PublicHeader, GalleryLightbox, ShareButton } from '@/components/public-shell';
import { ContactForm } from '@/components/contact-form';
import { VideoEmbed } from '@/components/video-embed';
import { EditorialImage } from '@/components/editorial-image';
import {
  CivicHero,
  CivicDirectory,
  ProfileIntroduction,
  PortraitSelection,
} from '@/components/civic-home';
export const dynamic = 'force-dynamic';
type Props = {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
function validLocale(value: string): Locale {
  if (value !== 'ne' && value !== 'en') notFound();
  return value;
}
function date(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Kathmandu',
  }).format(new Date(value));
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
function PostCard({ post, featured = false }: { post: PublicPost; featured?: boolean }) {
  const ne = post.locale === 'ne';
  return (
    <article className={`post-card card ${featured ? 'featured-post' : ''}`}>
      <Link href={postHref(post)} className="post-card-link">
        {post.cover && (
          <div className="post-image">
            <EditorialImage media={post.cover} locale={post.locale} />
          </div>
        )}
        <div className="post-meta">
          <span>
            {post.category
              ? ne
                ? post.category.nameNe
                : post.category.nameEn
              : post.kind === 'NEWS'
                ? ne
                  ? 'आधिकारिक सूचना'
                  : 'Official announcement'
                : ne
                  ? 'प्रकाशन'
                  : 'Publication'}
          </span>
          <time dateTime={post.publishedAt}>{date(post.publishedAt, post.locale)}</time>
        </div>
        <h3>
          {post.title}
          <ArrowUpRight size={20} />
        </h3>
        {post.summary && <p>{post.summary}</p>}
      </Link>
    </article>
  );
}
function PageHeading({
  locale,
  title,
  en,
  description,
  number,
}: {
  locale: Locale;
  title: string;
  en: string;
  description?: string;
  number: string;
}) {
  return (
    <div className="page-heading wrap">
      <div className="breadcrumb">
        <Link href={`/${locale}`}>{labels[locale].home}</Link>
        <span>/</span>
        <span>{locale === 'ne' ? title : en}</span>
      </div>
      <div className="page-heading-row">
        <div>
          <span className="eyebrow">
            {number} / {locale === 'ne' ? en : title}
          </span>
          <h1>{locale === 'ne' ? title : en}</h1>
        </div>
        {description && <p className="heading-intro">{description}</p>}
      </div>
    </div>
  );
}
export default async function PublicPage({ params, searchParams }: Props) {
  const { locale: raw, path = [] } = await params,
    locale = validLocale(raw),
    ne = locale === 'ne',
    l = labels[locale],
    s = await getSettings(),
    query = await searchParams;
  if (!s.enabledLanguages.includes(locale)) notFound();
  const navigation = await db.navigation.findMany({
    where: { visible: true },
    orderBy: { position: 'asc' },
  });
  const allPosts = await getPosts(locale);
  const configuredMediaIds = [
    ...new Set([s.portraitId, s.profilePortraitId, ...s.homepageMediaIds].filter(Boolean)),
  ];
  const availableMedia = await db.media.findMany({
    where: { id: { in: configuredMediaIds }, approvedPublic: true },
  });
  const portrait = availableMedia.find((m) => m.id === s.portraitId) || null;
  const profilePortrait =
    availableMedia.find((m) => m.id === (s.profilePortraitId || s.portraitId)) || null;
  const selectedPhotos = s.homepageMediaIds
    .map((id) => availableMedia.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => !!m);

  let content: React.ReactNode;
  let alternate: string | undefined;
  if (!path.length) {
    const bio = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === 'about');
    const news = allPosts.filter((p) => p.kind === 'NEWS').slice(0, 3);
    const activities = allPosts
      .filter((p) => p.kind === 'SOCIAL')
      .sort((a, b) => Number(s.featuredIds.includes(b.id)) - Number(s.featuredIds.includes(a.id)))
      .slice(0, 3);
    const initiatives = allPosts
      .filter((p) => p.kind === 'INITIATIVE')
      .sort((a, b) => Number(s.featuredIds.includes(b.id)) - Number(s.featuredIds.includes(a.id)))
      .slice(0, 3);
    const articles = allPosts.filter((p) => p.kind === 'ARTICLE').slice(0, 3);
    const home = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === 'home');
    const sections: Record<string, React.ReactNode> = {
      about: (
        <ProfileIntroduction
          key="about"
          settings={s}
          locale={locale}
          portrait={profilePortrait}
          biography={bio}
        />
      ),
      'social-work': activities.length ? (
        <section className="section stone-section" key="activities">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  02 / {ne ? 'समुदाय र गतिविधि' : 'Community & activities'}
                </span>
                <h2>{ne ? 'सामाजिक कार्य' : 'Social work'}</h2>
              </div>
              <Link className="text-link link" href={`/${locale}/social-work`}>
                {l.all}
                <ArrowUpRight size={18} />
              </Link>
            </div>
            <div className="post-grid">
              {activities.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </div>
        </section>
      ) : null,
      initiatives: initiatives.length ? (
        <section className="section wrap" key="initiatives">
          <div className="section-heading">
            <div>
              <span className="eyebrow">{ne ? 'पहल र आयोजना' : 'Initiatives & projects'}</span>
              <h2>{ne ? 'सामुदायिक पहलहरू' : 'Community initiatives'}</h2>
            </div>
            <Link className="text-link link" href={`/${locale}/initiatives`}>
              {l.all}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="post-grid">
            {initiatives.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null,
      articles: articles.length ? (
        <section className="section wrap" key="articles">
          <div className="section-heading">
            <h2>{ne ? 'लेख र विचार' : 'Articles & perspectives'}</h2>
            <Link className="text-link link" href={`/${locale}/articles`}>
              {l.all}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="post-grid">
            {articles.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null,
      news: news.length ? (
        <section className="section wrap" key="news">
          <div className="section-heading">
            <div>
              <span className="eyebrow">03 / {ne ? 'प्रकाशन' : 'Journal'}</span>
              <h2>{l.news}</h2>
            </div>
            <Link className="text-link link" href={`/${locale}/news`}>
              {l.all}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="post-grid news-grid">
            {news.map((post, i) => (
              <PostCard key={post.id} post={post} featured={i === 0} />
            ))}
          </div>
        </section>
      ) : null,
      gallery: allPosts.some((p) => p.kind === 'GALLERY') ? (
        <section key="gallery" className="section wrap">
          <div className="section-heading">
            <h2>{ne ? 'तस्बिर सङ्ग्रह' : 'Photo stories'}</h2>
            <Link className="text-link link" href={`/${locale}/gallery`}>
              {l.all}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="post-grid">
            {allPosts
              .filter((p) => p.kind === 'GALLERY')
              .slice(0, 3)
              .map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
          </div>
        </section>
      ) : (
        <PortraitSelection locale={locale} images={selectedPhotos} key="photographs" />
      ),
      events: allPosts.some((p) => p.kind === 'EVENT') ? (
        <section key="events" className="section wrap">
          <div className="section-heading">
            <h2>{ne ? 'सार्वजनिक कार्यक्रम' : 'Public events'}</h2>
            <Link className="text-link link" href={`/${locale}/events`}>
              {l.all}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="post-grid">
            {allPosts
              .filter((p) => p.kind === 'EVENT')
              .slice(0, 3)
              .map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
          </div>
        </section>
      ) : null,
    };
    content = (
      <>
        <CivicHero settings={s} locale={locale} portrait={portrait} introduction={home?.summary} />
        {s.sections.map((id) => sections[id])}
        <CivicDirectory locale={locale} overviews={allPosts.filter((p) => p.kind === 'PAGE')} />
      </>
    );
  } else if (path[0] === 'contact' && path.length === 1) {
    content = (
      <>
        <PageHeading
          locale={locale}
          number="07"
          title="सम्पर्क"
          en="Get in touch"
          description={
            ne
              ? 'आफ्नो जिज्ञासा, सुझाव वा भेटघाट अनुरोध पठाउनुहोस्।'
              : 'Send an inquiry, a suggestion or a meeting request.'
          }
        />
        <section className="wrap contact-layout">
          <aside>
            <h2>{ne ? 'तपाईंको सन्देश' : 'Your message'}</h2>
            <p>{ne ? 'तलको फारममार्फत सम्पर्क गर्नुहोस्।' : 'Get in touch using the form.'}</p>
            {(ne ? s.contactNe : s.contactEn) && <p>{ne ? s.contactNe : s.contactEn}</p>}
            {s.email && (
              <a className="text-link" href={`mailto:${s.email}`}>
                {s.email}
              </a>
            )}
            {s.phone && (
              <a className="text-link" href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>
                {s.phone}
              </a>
            )}
            <span className="contact-side-note">
              {ne ? 'तपाईंको विवरण गोप्य राखिनेछ।' : 'Your details are kept private.'}
            </span>
          </aside>
          <ContactForm locale={locale} />
        </section>
      </>
    );
  } else if (path[0] === 'privacy' && path.length === 1) {
    const privacy = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === 'privacy');
    content = (
      <>
        <PageHeading locale={locale} number="—" title="गोपनीयता नीति" en="Privacy policy" />
        <article className="wrap reading-page">
          <div
            className="prose"
            dangerouslySetInnerHTML={{
              __html:
                privacy?.body ||
                (ne
                  ? '<h2>हामीले सङ्कलन गर्ने विवरण</h2><p>सम्पर्क फारमबाट पठाएको नाम, इमेल, विषय र सन्देश सुरक्षित इनबक्समा राखिन्छ। यी विवरण तपाईंको जिज्ञासा व्यवस्थापन गर्न प्रयोग गरिन्छ। संवेदनशील व्यक्तिगत विवरण नपठाउनुहोस्।</p><h2>पहुँच र भण्डारण</h2><p>आधिकारिक प्रशासकले मात्र सन्देश हेर्न सक्छन्। अनुरोधहरू कार्यालयले तय गरेको अवधिसम्म राखिन्छन्। विवरण सच्याउन वा हटाउन सम्पर्क फारम प्रयोग गर्नुहोस्।</p><h2>कुकी र बाह्य सामग्री</h2><p>प्रशासक लगइनका लागि आवश्यक सत्र कुकी प्रयोग हुन्छ। विज्ञापन वा ट्र्याकिङ कुकी राखिँदैन। भिडियो आफैँ प्ले हुँदैन; प्ले गर्दा YouTube को गोपनीयता नीति लागू हुन्छ।</p>'
                  : '<h2>Information we collect</h2><p>The contact form stores your name, email, category and message in a protected inbox. These details are used to manage and respond to your inquiry. Please do not include sensitive personal information.</p><h2>Access and retention</h2><p>Only authorized administrators can access inquiries. They are retained for the period configured by the office. Use the contact form to request correction or deletion.</p><h2>Cookies and external content</h2><p>Essential session cookies are used for administrator sign-in. No advertising or tracking cookies are set. Videos do not autoplay; playing a video connects to YouTube and its privacy policy applies.</p>'),
            }}
          />
          <p className="privacy-retention">
            {ne
              ? `हाल सन्देश राख्ने अवधि: ${new Intl.NumberFormat('ne-NP').format(s.retentionDays)} दिन।`
              : `Current inquiry retention period: ${s.retentionDays} days.`}
          </p>
        </article>
      </>
    );
  } else if (['about', 'business', 'political'].includes(path[0]) && path.length === 1) {
    const bio = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === path[0]);
    const route = routes.find((r) => r.path === path[0])!;
    const pagePortrait = path[0] === 'political' ? portrait : profilePortrait;
    content = (
      <>
        <PageHeading
          locale={locale}
          number="01"
          title={bio?.title || route.ne}
          en={bio?.title || route.en}
          description={ne ? s.introNe : s.introEn}
        />
        <section className="wrap biography-layout">
          <aside className="biography-identity">
            {pagePortrait && (
              <EditorialImage
                media={pagePortrait}
                locale={locale}
                sizes="(min-width: 1100px) 32vw, (min-width: 768px) 40vw, 90vw"
                priority
              />
            )}
            <h2>{ne ? s.nameNe : s.nameEn}</h2>
            <p lang={ne ? 'en' : 'ne'}>{ne ? s.nameEn : s.nameNe}</p>
            <Link className="text-link link" href={`/${locale}/contact`}>
              {l.contact}
              <ArrowUpRight size={18} />
            </Link>
          </aside>
          <div>
            {bio ? (
              <>
                <div className="prose" dangerouslySetInnerHTML={{ __html: bio.body }} />
                {bio.timeline.length > 0 && (
                  <div className="timeline">
                    <h2>{ne ? 'जीवनयात्रा' : 'A timeline'}</h2>
                    {bio.timeline.map((t, i) => (
                      <div key={i}>
                        <span>{t.year}</span>
                        <section>
                          <h3>{ne ? t.titleNe : t.titleEn}</h3>
                          <p>{ne ? t.descriptionNe : t.descriptionEn}</p>
                        </section>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="bio-neutral">
                <span className="eyebrow">{ne ? 'व्यक्तिगत वेबसाइट' : 'Personal website'}</span>
                <h2>{ne ? 'परिचय र आधिकारिक जानकारी।' : 'Profile & official information.'}</h2>
                <p>{ne ? s.introNe : s.introEn}</p>
              </div>
            )}
          </div>
        </section>
      </>
    );
  } else if (path.length === 2) {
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
  } else if (path.length === 1 && routes.some((r) => r.path === path[0] && r.kind !== 'PAGE')) {
    const route = routes.find((r) => r.path === path[0])!;
    const overview = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === path[0]);
    let posts = allPosts.filter((p) => p.kind === route.kind);
    if (query.q)
      posts = posts.filter((p) =>
        `${p.title} ${p.summary} ${p.tags.join(' ')}`
          .toLocaleLowerCase()
          .includes(query.q!.toLocaleLowerCase()),
      );
    if (query.category) posts = posts.filter((p) => p.category?.slug === query.category);
    if (query.status) posts = posts.filter((p) => p.status === query.status);
    if (path[0] === 'events' && query.period === 'upcoming')
      posts = posts.filter((p) => p.startDate && new Date(p.startDate) > new Date());
    if (path[0] === 'events' && query.period === 'past')
      posts = posts.filter((p) => p.startDate && new Date(p.startDate) <= new Date());
    const page = Math.max(1, parseInt(query.page || '1') || 1),
      pageSize = 9,
      total = posts.length,
      pageCount = Math.ceil(total / pageSize),
      items = posts.slice((page - 1) * pageSize, page * pageSize);
    const categories = await db.category.findMany();
    const urlPage = (p: number) => {
      const q = new URLSearchParams(
        Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][],
      );
      q.set('page', String(p));
      return `/${locale}/${path[0]}?${q}`;
    };
    content = (
      <>
        <PageHeading
          locale={locale}
          number={String(routes.indexOf(route) + 1).padStart(2, '0')}
          title={overview?.title || route.ne}
          en={overview?.title || route.en}
          description={
            path[0] === 'news'
              ? ne
                ? 'आधिकारिक सूचना र स्रोतसहितका समाचार सन्दर्भ।'
                : 'Official announcements and attributed news coverage.'
              : undefined
          }
        />
        {overview && (
          <section className="wrap section-overview">
            <div className="prose" dangerouslySetInnerHTML={{ __html: overview.body }} />
          </section>
        )}
        {path[0] === 'news' && (
          <nav
            className="wrap publication-hub"
            aria-label={ne ? 'प्रकाशन र गतिविधिका खण्डहरू' : 'Publications and activities'}
          >
            {['articles', 'events', 'gallery'].map((key) => {
              const intro = allPosts.find((p) => p.kind === 'PAGE' && p.pageKey === key);
              const destination = routes.find((r) => r.path === key)!;
              return (
                <Link key={key} href={`/${locale}/${key}`}>
                  <strong>{intro?.title || (ne ? destination.ne : destination.en)}</strong>
                  <span>{intro?.summary}</span>
                  <ArrowRight size={19} aria-hidden="true" />
                </Link>
              );
            })}
          </nav>
        )}
        {path[0] === 'gallery' && availableMedia.length > 0 && (
          <section
            className="wrap public-photo-archive"
            aria-label={ne ? 'व्यक्तिगत तस्बिर सङ्ग्रह' : 'Portrait collection'}
          >
            <GalleryLightbox
              images={configuredMediaIds
                .map((id) => availableMedia.find((m) => m.id === id))
                .filter((m): m is NonNullable<typeof m> => !!m)}
              locale={locale}
            />
          </section>
        )}
        <section
          hidden={
            path[0] === 'gallery' &&
            availableMedia.length > 0 &&
            !allPosts.some((p) => p.kind === 'GALLERY') &&
            !query.q &&
            !query.category
          }
          className={`wrap archive-section ${path[0] === 'gallery' && availableMedia.length ? 'archive-with-photos' : ''}`}
        >
          <form className="archive-filters" method="get">
            <label className="search-field">
              <Search size={19} aria-hidden="true" />
              <span className="sr-only">{ne ? 'प्रकाशन खोज्नुहोस्' : 'Search publications'}</span>
              <input
                name="q"
                defaultValue={query.q}
                placeholder={ne ? 'शीर्षक वा विषय खोज्नुहोस्…' : 'Search by title or topic…'}
                maxLength={200}
              />
            </label>
            <label>
              <span className="sr-only">{ne ? 'वर्ग' : 'Category'}</span>
              <select name="category" defaultValue={query.category || ''}>
                <option value="">{ne ? 'सबै वर्ग' : 'All categories'}</option>
                {categories.map((c) => (
                  <option value={c.slug} key={c.id}>
                    {ne ? c.nameNe : c.nameEn}
                  </option>
                ))}
              </select>
            </label>
            {path[0] === 'initiatives' && (
              <label>
                <span className="sr-only">{ne ? 'अवस्था' : 'Status'}</span>
                <select name="status" defaultValue={query.status || ''}>
                  <option value="">{ne ? 'सबै अवस्था' : 'All statuses'}</option>
                  <option value="PROPOSED">{ne ? 'प्रस्तावित' : 'Proposed'}</option>
                  <option value="ONGOING">{ne ? 'जारी' : 'Ongoing'}</option>
                  <option value="COMPLETED">{ne ? 'सम्पन्न' : 'Completed'}</option>
                </select>
              </label>
            )}
            {path[0] === 'events' && (
              <label>
                <span className="sr-only">{ne ? 'समय' : 'Period'}</span>
                <select name="period" defaultValue={query.period || ''}>
                  <option value="">{ne ? 'सबै कार्यक्रम' : 'All events'}</option>
                  <option value="upcoming">{ne ? 'आगामी' : 'Upcoming'}</option>
                  <option value="past">{ne ? 'विगत' : 'Past'}</option>
                </select>
              </label>
            )}
            <button className="btn btn-secondary" type="submit">
              {ne ? 'खोज्नुहोस्' : 'Search'}
              <ArrowRight size={16} />
            </button>
          </form>
          <div
            className={`archive-count ${path[0] === 'gallery' && availableMedia.length && !total ? 'sr-only' : ''}`}
          >
            {new Intl.NumberFormat(ne ? 'ne-NP' : 'en').format(total)}{' '}
            {ne ? 'प्रकाशन' : 'publications'}
          </div>
          {items.length ? (
            <div className="post-grid archive-grid">
              {items.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ) : path[0] === 'gallery' &&
            availableMedia.length > 0 &&
            !query.q &&
            !query.category ? null : (
            <div className="empty-archive">
              <span className="archive-empty-number">—</span>
              <h2>
                {query.q || query.category
                  ? ne
                    ? 'मिल्दो सामग्री भेटिएन।'
                    : 'No matching publications.'
                  : ne
                    ? 'प्रकाशन सङ्ग्रह'
                    : 'The publication archive'}
              </h2>
              <p>
                {query.q || query.category
                  ? ne
                    ? 'अर्को शब्द वा वर्ग प्रयोग गरी खोज्नुहोस्।'
                    : 'Try a different search or category.'
                  : l.empty}
              </p>
              <Link className="text-link link" href={`/${locale}/contact`}>
                {l.contact}
                <ArrowUpRight size={18} />
              </Link>
            </div>
          )}
          {pageCount > 1 && (
            <nav className="pagination" aria-label={ne ? 'पृष्ठहरू' : 'Pagination'}>
              {page > 1 && (
                <Link className="btn btn-secondary" href={urlPage(page - 1)}>
                  {ne ? 'अघिल्लो' : 'Previous'}
                </Link>
              )}
              <span>
                {page} / {pageCount}
              </span>
              {page < pageCount && (
                <Link className="btn btn-secondary" href={urlPage(page + 1)}>
                  {ne ? 'अर्को' : 'Next'}
                </Link>
              )}
            </nav>
          )}
        </section>
      </>
    );
  } else notFound();
  return (
    <div
      className="public-site"
      lang={locale}
      style={
        {
          '--brand': s.primaryColor,
          '--display': s.headingFont === 'sans' ? 'var(--sans)' : 'var(--serif)',
        } as React.CSSProperties
      }
    >
      <PublicHeader locale={locale} settings={s} navigation={navigation} alternate={alternate} />
      <main id="main">{content}</main>
      <footer className="public-footer">
        <div className="wrap">
          <div className="footer-top">
            <div>
              <span className="eyebrow">{ne ? 'सम्पर्क र संवाद' : 'Contact & correspondence'}</span>
              <h2>{ne ? 'तपाईंको सन्देश महत्त्वपूर्ण छ।' : 'Let’s stay in touch.'}</h2>
              <p className="footer-invitation">
                {ne
                  ? 'जिज्ञासा, सुझाव वा भेटघाट अनुरोध पठाउनुहोस्।'
                  : 'Send an inquiry, share a suggestion or request a meeting.'}
              </p>
            </div>
            <Link className="btn btn-primary" href={`/${locale}/contact`}>
              {l.contact}
              <ArrowUpRight size={20} />
            </Link>
          </div>
          <div className="footer-directory">
            <div className="footer-name">
              {ne ? s.nameNe : s.nameEn}
              <p lang={ne ? 'en' : 'ne'}>{ne ? s.nameEn : s.nameNe}</p>
            </div>
            <nav aria-label={ne ? 'फुटर नेभिगेसन' : 'Footer navigation'}>
              {routes.map((r) => (
                <Link key={r.path} href={`/${locale}/${r.path}`}>
                  {ne ? r.ne : r.en}
                </Link>
              ))}
            </nav>
            <div className="footer-social">
              <h3>{ne ? 'सम्पर्क र संवाद' : 'Contact'}</h3>
              {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
              {s.phone && <a href={`tel:${s.phone.replace(/[^+\d]/g, '')}`}>{s.phone}</a>}
              <Link href={`/${locale}/contact`}>
                {ne ? 'सन्देश पठाउनुहोस्' : 'Send a message'}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {s.social.map((link) => (
                <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
          </div>
          {(ne ? s.footerNe : s.footerEn) && (
            <p className="footer-note">{ne ? s.footerNe : s.footerEn}</p>
          )}
          <div className="footer-legal">
            <span>
              © {new Date().getUTCFullYear()} {ne ? s.nameNe : s.nameEn}
            </span>
            <Link href={`/${locale}/privacy`}>{l.privacy}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
