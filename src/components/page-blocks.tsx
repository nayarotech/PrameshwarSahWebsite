import { Fragment } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Media } from '@prisma/client';
import type { Locale, Settings } from '@/lib/config';
import type { PublicPost } from '@/lib/content';
import { Block, blockDefs, BlockButton, isExternal, localHref, pick } from '@/lib/blocks';
import { EditorialImage } from './editorial-image';
import { GalleryLightbox } from './public-shell';
import { ContactForm } from './contact-form';
import { CivicDirectory } from './civic-home';
import { PostCard } from './post-card';

export type BlockContext = {
  locale: Locale;
  settings: Settings;
  /** Images that may be shown (public pages: approved images only). */
  media: Media[];
  posts: PublicPost[];
  preview?: boolean;
  /** Pre-rendered publication list for list pages (depends on search parameters). */
  archive?: React.ReactNode;
};

function SmartLink({
  href,
  locale,
  className,
  children,
}: {
  href: string;
  locale: Locale;
  className?: string;
  children: React.ReactNode;
}) {
  if (isExternal(href) || href.startsWith('mailto:') || href.startsWith('tel:'))
    return (
      <a
        className={className}
        href={href}
        {...(isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  return (
    <Link className={className} href={localHref(href, locale)}>
      {children}
    </Link>
  );
}

function Buttons({
  buttons,
  locale,
  variant = 'default',
}: {
  buttons: BlockButton[];
  locale: Locale;
  variant?: 'default' | 'hero' | 'cta' | 'link';
}) {
  const list = buttons.filter((b) => pick(b.label, locale));
  if (!list.length) return null;
  if (variant === 'link')
    return (
      <SmartLink className="text-link link" href={list[0].href} locale={locale}>
        {pick(list[0].label, locale)}
        <ArrowUpRight size={18} />
      </SmartLink>
    );
  return (
    <div className={variant === 'hero' ? 'civic-hero-actions' : 'pb-actions'}>
      {list.map((b, i) => (
        <SmartLink
          key={i}
          href={b.href}
          locale={locale}
          className={
            i === 0
              ? `btn btn-primary ${variant === 'cta' ? 'pb-cta-button' : ''}`
              : variant === 'hero'
                ? 'text-link civic-secondary-action'
                : 'btn btn-secondary'
          }
        >
          {pick(b.label, locale)}
          <ArrowRight size={i === 0 ? 20 : 18} aria-hidden="true" />
        </SmartLink>
      ))}
    </div>
  );
}

function Multiline({ value, className }: { value: string; className?: string }) {
  if (!value) return null;
  return <p className={`pb-multiline ${className || ''}`}>{value}</p>;
}

function SectionHead({ block, locale }: { block: Block; locale: Locale }) {
  const eyebrow = pick(block.eyebrow, locale),
    heading = pick(block.heading, locale),
    text = pick(block.text, locale);
  if (!eyebrow && !heading && !text && !block.buttons.length) return null;
  return (
    <div className={`section-heading ${block.align === 'center' ? 'pb-center' : ''}`}>
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        {heading && <h2>{heading}</h2>}
        <Multiline value={text} className="pb-section-text" />
      </div>
      <Buttons buttons={block.buttons} locale={locale} variant="link" />
    </div>
  );
}

function PreviewNote({ children }: { children: React.ReactNode }) {
  return <div className="pb-empty">{children}</div>;
}

function renderBlock(block: Block, ctx: BlockContext): React.ReactNode {
  const { locale, settings: s, preview } = ctx,
    ne = locale === 'ne';
  const image = (id: string) => (id ? ctx.media.find((m) => m.id === id) || null : null);
  const bg = `pb-bg-${block.background}`;
  const t = (key: 'eyebrow' | 'heading' | 'subheading' | 'text' | 'body') => pick(block[key], locale);
  switch (block.type) {
    case 'hero': {
      const portrait = image(block.imageId);
      return (
        <section className={`civic-hero ${portrait ? 'civic-hero-with-portrait' : ''}`}>
          <div className="wrap civic-hero-main">
            <div className="civic-hero-copy">
              {t('eyebrow') && <p className="civic-greeting">{t('eyebrow')}</p>}
              <h1>{t('heading')}</h1>
              {t('subheading') && (
                <p className="civic-transliteration" translate="no">
                  {t('subheading')}
                </p>
              )}
              <Multiline value={t('text')} className="civic-hero-intro" />
              <Buttons buttons={block.buttons} locale={locale} variant="hero" />
            </div>
            {portrait && (
              <figure className="civic-portrait">
                <EditorialImage
                  media={portrait}
                  locale={locale}
                  priority
                  sizes="(min-width: 1440px) 620px, (min-width: 768px) 48vw, 100vw"
                />
              </figure>
            )}
          </div>
        </section>
      );
    }
    case 'pageHeader':
      return (
        <div className="page-heading wrap">
          <div className="breadcrumb">
            <Link href={`/${locale}`}>{ne ? 'गृहपृष्ठ' : 'Home'}</Link>
            <span>/</span>
            <span>{t('heading')}</span>
          </div>
          <div className="page-heading-row">
            <div>
              {t('eyebrow') && <span className="eyebrow">{t('eyebrow')}</span>}
              <h1>{t('heading')}</h1>
            </div>
            {t('text') && <p className="heading-intro pb-multiline">{t('text')}</p>}
          </div>
        </div>
      );
    case 'richText': {
      const hasHead = t('eyebrow') || t('heading') || t('text');
      if (!hasHead && !t('body')) return preview ? <PreviewNote>Empty text section</PreviewNote> : null;
      return (
        <section className={`section-overview pb-richtext ${bg} ${block.align === 'center' ? 'pb-center' : ''}`}>
          <div className="wrap">
            {hasHead && <SectionHead block={{ ...block, buttons: [] }} locale={locale} />}
            {t('body') && <div className="prose" dangerouslySetInnerHTML={{ __html: t('body') }} />}
          </div>
        </section>
      );
    }
    case 'imageText': {
      const photo = image(block.imageId);
      const links = block.items.filter((i) => pick(i.title, locale));
      return (
        <section className={`civic-profile section ${bg}`}>
          <div
            className={`wrap civic-profile-grid ${photo ? '' : 'pb-no-image'} ${block.imageSide === 'right' ? 'pb-image-right' : ''}`}
          >
            {photo && (
              <figure className="civic-profile-photo">
                <EditorialImage
                  media={photo}
                  locale={locale}
                  sizes="(min-width: 1440px) 440px, (min-width: 768px) 38vw, 90vw"
                />
              </figure>
            )}
            <div className="civic-profile-copy">
              {t('eyebrow') && <span className="civic-kicker">{t('eyebrow')}</span>}
              {t('heading') && <h2>{t('heading')}</h2>}
              {t('subheading') && <p className="civic-profile-roman">{t('subheading')}</p>}
              <Multiline value={t('text')} className="civic-profile-description" />
              {t('body') && <div className="prose pb-inline-prose" dangerouslySetInnerHTML={{ __html: t('body') }} />}
              {block.buttons
                .filter((b) => pick(b.label, locale))
                .map((b, i) => (
                  <SmartLink
                    key={i}
                    className="text-link civic-underlined-link"
                    href={b.href}
                    locale={locale}
                  >
                    {pick(b.label, locale)}
                    <ArrowRight size={20} aria-hidden="true" />
                  </SmartLink>
                ))}
              {links.length > 0 && (
                <div className="civic-profile-topics">
                  <span>{ne ? 'वेबसाइटमा हेर्नुहोस्' : 'On this website'}</span>
                  {links.map((item) => (
                    <SmartLink key={item.id} href={item.href || '/'} locale={locale}>
                      {pick(item.title, locale)}
                      <ArrowRight size={16} aria-hidden="true" />
                    </SmartLink>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }
    case 'profile': {
      const portrait = image(block.imageId);
      return (
        <section className="wrap biography-layout">
          <aside className="biography-identity">
            {portrait && (
              <EditorialImage
                media={portrait}
                locale={locale}
                sizes="(min-width: 1100px) 32vw, (min-width: 768px) 40vw, 90vw"
                priority
              />
            )}
            {t('heading') && <h2>{t('heading')}</h2>}
            {t('subheading') && <p>{t('subheading')}</p>}
            <Buttons buttons={block.buttons} locale={locale} variant="link" />
          </aside>
          <div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: t('body') }} />
          </div>
        </section>
      );
    }
    case 'cards': {
      const items = block.items.filter((i) => pick(i.title, locale) || pick(i.text, locale) || i.imageId);
      return (
        <section className={`section ${bg}`}>
          <div className="wrap">
            <SectionHead block={block} locale={locale} />
            <div className={`pb-cards pb-cols-${block.columns}`}>
              {items.map((item) => {
                const photo = image(item.imageId);
                const inner = (
                  <>
                    {photo && (
                      <div className="pb-card-image">
                        <EditorialImage media={photo} locale={locale} />
                      </div>
                    )}
                    <div className="pb-card-body">
                      {pick(item.title, locale) && (
                        <h3>
                          {pick(item.title, locale)}
                          {item.href && <ArrowUpRight size={18} aria-hidden="true" />}
                        </h3>
                      )}
                      <Multiline value={pick(item.text, locale)} />
                    </div>
                  </>
                );
                return item.href ? (
                  <SmartLink key={item.id} href={item.href} locale={locale} className="pb-card pb-card-link">
                    {inner}
                  </SmartLink>
                ) : (
                  <article key={item.id} className="pb-card">
                    {inner}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      );
    }
    case 'gallery': {
      const images = [...new Set(block.imageIds)].map(image).filter((m): m is Media => !!m);
      if (!images.length)
        return preview ? <PreviewNote>Choose photos for this gallery</PreviewNote> : null;
      return (
        <section className={`civic-photographs section ${bg}`}>
          <div className="wrap">
            <div className="civic-section-head">
              <div>
                {t('eyebrow') && <span className="civic-kicker">{t('eyebrow')}</span>}
                {t('heading') && <h2>{t('heading')}</h2>}
              </div>
              {t('text') && <p className="pb-multiline">{t('text')}</p>}
            </div>
            <GalleryLightbox images={images} locale={locale} />
            {block.buttons.some((b) => pick(b.label, locale)) && (
              <div className="civic-gallery-more">
                <Buttons buttons={block.buttons.slice(0, 1)} locale={locale} />
              </div>
            )}
          </div>
        </section>
      );
    }
    case 'posts': {
      const posts = ctx.posts.filter((p) => p.kind === block.kind);
      const featuredFirst = ['SOCIAL', 'INITIATIVE'].includes(block.kind)
        ? [...posts].sort(
            (a, b) => Number(s.featuredIds.includes(b.id)) - Number(s.featuredIds.includes(a.id)),
          )
        : posts;
      const items = featuredFirst.slice(0, block.count);
      if (!items.length)
        return preview ? (
          <section className={`section ${bg}`}>
            <div className="wrap">
              <SectionHead block={block} locale={locale} />
              <PreviewNote>
                No published posts of this type yet — this section stays hidden on the live site until
                there are.
              </PreviewNote>
            </div>
          </section>
        ) : null;
      return (
        <section className={`section ${bg}`}>
          <div className="wrap">
            <SectionHead block={block} locale={locale} />
            <div className={`post-grid ${block.kind === 'NEWS' ? 'news-grid' : ''}`}>
              {items.map((post, i) => (
                <PostCard key={post.id} post={post} featured={block.kind === 'NEWS' && i === 0} />
              ))}
            </div>
          </div>
        </section>
      );
    }
    case 'timeline': {
      const items = block.items.filter((i) => i.year || pick(i.title, locale));
      if (!items.length) return preview ? <PreviewNote>Add milestones to this timeline</PreviewNote> : null;
      return (
        <section className={`section ${bg}`}>
          <div className="wrap pb-timeline-wrap">
            <div className="timeline">
              {t('eyebrow') && <span className="eyebrow">{t('eyebrow')}</span>}
              {t('heading') && <h2>{t('heading')}</h2>}
              {items.map((item) => (
                <div key={item.id}>
                  <span>{item.year}</span>
                  <section>
                    <h3>{pick(item.title, locale)}</h3>
                    <Multiline value={pick(item.text, locale)} />
                  </section>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }
    case 'quote': {
      const photo = image(block.imageId);
      return (
        <section className={`section ${bg}`}>
          <figure className={`wrap pb-quote ${photo ? 'pb-quote-with-image' : ''}`}>
            {photo && (
              <div className="pb-quote-image">
                <EditorialImage media={photo} locale={locale} sizes="200px" />
              </div>
            )}
            <div>
              <blockquote>
                <Multiline value={t('text')} />
              </blockquote>
              {(t('heading') || t('subheading')) && (
                <figcaption>
                  {t('heading') && <strong>{t('heading')}</strong>}
                  {t('subheading') && <span>{t('subheading')}</span>}
                </figcaption>
              )}
            </div>
          </figure>
        </section>
      );
    }
    case 'cta':
      return (
        <section className="pb-cta">
          <div className="wrap pb-cta-inner">
            <div>
              {t('heading') && <h2>{t('heading')}</h2>}
              <Multiline value={t('text')} />
            </div>
            <Buttons buttons={block.buttons} locale={locale} variant="cta" />
          </div>
        </section>
      );
    case 'directory':
      return (
        <CivicDirectory
          locale={locale}
          overviews={ctx.posts.filter((p) => p.kind === 'PAGE')}
          eyebrow={t('eyebrow')}
          heading={t('heading')}
          text={t('text')}
        />
      );
    case 'archive':
      return ctx.archive ?? (preview ? <PreviewNote>Publication list</PreviewNote> : null);
    case 'contact':
      return (
        <section className="wrap contact-layout">
          <aside>
            {t('heading') && <h2>{t('heading')}</h2>}
            <Multiline value={t('text')} />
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
      );
  }
}

export function PageBlocks({ blocks, ctx }: { blocks: Block[]; ctx: BlockContext }) {
  return (
    <>
      {blocks.map((block) => {
        if (block.hidden && !ctx.preview) return null;
        const node = renderBlock(block, ctx);
        if (!ctx.preview) return <Fragment key={block.id}>{node}</Fragment>;
        const def = blockDefs[block.type];
        return (
          <div
            key={block.id}
            className={`pb-block ${block.hidden ? 'pb-hidden' : ''}`}
            data-block-id={block.id}
          >
            <span className="pb-block-label" aria-hidden="true">
              {def.en}
              {block.hidden ? ' · hidden' : ''}
            </span>
            {node ?? <PreviewNote>{def.en}</PreviewNote>}
          </div>
        );
      })}
    </>
  );
}
