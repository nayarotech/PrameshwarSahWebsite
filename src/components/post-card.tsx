import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Locale } from '@/lib/config';
import { postHref, type PublicPost } from '@/lib/content';
import { EditorialImage } from './editorial-image';

export function formatDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Kathmandu',
  }).format(new Date(value));
}

export function PostCard({ post, featured = false }: { post: PublicPost; featured?: boolean }) {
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
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt, post.locale)}</time>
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
