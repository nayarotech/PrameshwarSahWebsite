import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import type { Media } from '@prisma/client';
import { db } from '@/lib/db';
import { Locale, routes } from '@/lib/config';
import type { PublicPost } from '@/lib/content';
import { GalleryLightbox } from './public-shell';
import { PostCard } from './post-card';

/** The searchable publication list on list pages (news, articles, events, gallery…). */
export async function ArchiveSection({
  locale,
  path,
  query,
  allPosts,
  photos,
}: {
  locale: Locale;
  path: string;
  query: Record<string, string | undefined>;
  allPosts: PublicPost[];
  /** Approved portrait photos shown on the gallery page. */
  photos: Media[];
}) {
  const ne = locale === 'ne';
  const route = routes.find((r) => r.path === path)!;
  let posts = allPosts.filter((p) => p.kind === route.kind);
  if (query.q)
    posts = posts.filter((p) =>
      `${p.title} ${p.summary} ${p.tags.join(' ')}`
        .toLocaleLowerCase()
        .includes(query.q!.toLocaleLowerCase()),
    );
  if (query.category) posts = posts.filter((p) => p.category?.slug === query.category);
  if (query.status) posts = posts.filter((p) => p.status === query.status);
  if (path === 'events' && query.period === 'upcoming')
    posts = posts.filter((p) => p.startDate && new Date(p.startDate) > new Date());
  if (path === 'events' && query.period === 'past')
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
    return `/${locale}/${path}?${q}`;
  };
  const galleryPhotos = path === 'gallery' && photos.length > 0;
  return (
    <>
      {path === 'news' && (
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
      {galleryPhotos && (
        <section
          className="wrap public-photo-archive"
          aria-label={ne ? 'व्यक्तिगत तस्बिर सङ्ग्रह' : 'Portrait collection'}
        >
          <GalleryLightbox images={photos} locale={locale} />
        </section>
      )}
      <section
        hidden={
          galleryPhotos &&
          !allPosts.some((p) => p.kind === 'GALLERY') &&
          !query.q &&
          !query.category
        }
        className={`wrap archive-section ${galleryPhotos ? 'archive-with-photos' : ''}`}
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
          {path === 'initiatives' && (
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
          {path === 'events' && (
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
        <div className={`archive-count ${galleryPhotos && !total ? 'sr-only' : ''}`}>
          {new Intl.NumberFormat(ne ? 'ne-NP' : 'en').format(total)} {ne ? 'प्रकाशन' : 'publications'}
        </div>
        {items.length ? (
          <div className="post-grid archive-grid">
            {items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        ) : galleryPhotos && !query.q && !query.category ? null : (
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
                : ne
                  ? 'अहिले कुनै सामग्री प्रकाशित भएको छैन।'
                  : 'There are no publications here yet.'}
            </p>
            <Link className="text-link link" href={`/${locale}/contact`}>
              {ne ? 'सम्पर्क गर्नुहोस्' : 'Get in touch'}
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
}
