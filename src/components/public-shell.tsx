'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, ChevronDown, Menu, X, Mail, Phone, Globe } from 'lucide-react';
import { Locale, Settings } from '@/lib/config';
import identityPortrait from '@/assets/identity-portrait.webp';
type Nav = { path: string; labelNe: string; labelEn: string };
export function PublicHeader({
  locale,
  settings,
  navigation,
  alternate,
}: {
  locale: Locale;
  settings: Settings;
  navigation: Nav[];
  alternate?: string;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const profileMenu = useRef<HTMLDetailsElement>(null);
  const profileLinks = navigation.filter((n) =>
    ['about', 'business', 'political'].includes(n.path),
  );
  const hasProfileMenu = navigation.some((n) => n.path === 'about') && profileLinks.length > 1;
  const ne = locale === 'ne',
    other = ne ? 'en' : 'ne';
  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      document.body.style.overflow = 'hidden';
    } else {
      dialog.current?.close();
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);
  useEffect(() => {
    setOpen(false);
    if (profileMenu.current) profileMenu.current.open = false;
  }, [path]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (profileMenu.current && !profileMenu.current.contains(event.target as Node))
        profileMenu.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <header className="public-header">
      <a className="skip-link" href="#main">
        {ne ? 'मुख्य सामग्रीमा जानुहोस्' : 'Skip to content'}
      </a>
      <div className="civic-utility">
        <div className="wrap">
          <div className="civic-utility-contact">
            {settings.phone && (
              <a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}>
                <Phone size={15} aria-hidden="true" />
                {settings.phone}
              </a>
            )}
            {settings.email && (
              <a href={`mailto:${settings.email}`}>
                <Mail size={15} aria-hidden="true" />
                {settings.email}
              </a>
            )}
            {!settings.phone && !settings.email && (
              <span>
                <Globe size={15} aria-hidden="true" />
                {ne
                  ? 'प्रमेश्वर प्रसाद साहको आधिकारिक वेबसाइट'
                  : 'Official website of Prameshwar Prasad Sah'}
              </span>
            )}
          </div>
          <div className="civic-utility-links">
            <Link href={`/${locale}/news`}>
              {ne ? 'समाचार र सूचना' : 'News & announcements'}
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
            <Link href={`/${locale}/gallery`}>{ne ? 'तस्बिर सङ्ग्रह' : 'Photo gallery'}</Link>
          </div>
        </div>
      </div>
      <div className="wrap header-inner">
        <Link
          href={`/${locale}`}
          className="identity"
          aria-label={ne ? settings.nameNe : settings.nameEn}
        >
          <img
            className="identity-portrait"
            src={settings.logoId ? `/api/media/${settings.logoId}` : identityPortrait.src}
            alt=""
            width={46}
            height={46}
          />
          <span>
            {ne ? settings.nameNe : settings.nameEn}
            <small>{ne ? 'आधिकारिक वेबसाइट' : 'Official website'}</small>
          </span>
        </Link>
        <nav aria-label={ne ? 'मुख्य नेभिगेसन' : 'Main navigation'} className="desktop-nav">
          {navigation
            .filter(
              (n) =>
                n.path !== 'contact' &&
                (!hasProfileMenu || !['business', 'political'].includes(n.path)),
            )
            .map((n) =>
              n.path === 'about' && hasProfileMenu ? (
                <details
                  key={n.path}
                  className="profile-navigation"
                  ref={profileMenu}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.currentTarget.open = false;
                      event.currentTarget.querySelector('summary')?.focus();
                    }
                  }}
                >
                  <summary
                    className={
                      profileLinks.some((item) => path.startsWith(`/${locale}/${item.path}`))
                        ? 'profile-navigation-active'
                        : undefined
                    }
                  >
                    {ne ? n.labelNe : n.labelEn}
                    <ChevronDown size={15} aria-hidden="true" />
                  </summary>
                  <div className="profile-navigation-links">
                    {profileLinks.map((item) => (
                      <Link
                        key={item.path}
                        href={`/${locale}/${item.path}`}
                        aria-current={
                          path.startsWith(`/${locale}/${item.path}`) ? 'page' : undefined
                        }
                      >
                        {ne ? item.labelNe : item.labelEn}
                      </Link>
                    ))}
                  </div>
                </details>
              ) : (
                <Link
                  key={n.path}
                  aria-current={path.startsWith(`/${locale}/${n.path}`) ? 'page' : undefined}
                  href={`/${locale}/${n.path}`}
                >
                  {ne ? n.labelNe : n.labelEn}
                </Link>
              ),
            )}
        </nav>
        <div className="header-actions">
          <Link className="btn btn-primary header-contact" href={`/${locale}/contact`}>
            {ne ? 'सम्पर्क' : 'Contact'}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link
            className="language"
            href={alternate || path.replace(`/${locale}`, `/${other}`)}
            hrefLang={other}
            lang={other}
          >
            {ne ? 'EN' : 'ने'}
          </Link>
          <button
            className="menu-button"
            ref={trigger}
            onClick={() => setOpen(true)}
            aria-label={ne ? 'मेनु खोल्नुहोस्' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            <Menu size={24} />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        id="mobile-navigation"
        className="mobile-menu"
        onCancel={close}
        onClose={() => setOpen(false)}
      >
        <div className="mobile-menu-head">
          <span>{ne ? 'नेभिगेसन' : 'Navigation'}</span>
          <button
            className="icon-button"
            onClick={close}
            aria-label={ne ? 'मेनु बन्द गर्नुहोस्' : 'Close menu'}
          >
            <X />
          </button>
        </div>
        <nav aria-label={ne ? 'मोबाइल नेभिगेसन' : 'Mobile navigation'}>
          <Link href={`/${locale}`} onClick={close}>
            {ne ? 'गृहपृष्ठ' : 'Home'}
            <ArrowUpRight aria-hidden="true" />
          </Link>
          {navigation.map((n) => (
            <Link key={n.path} href={`/${locale}/${n.path}`} onClick={close}>
              {ne ? n.labelNe : n.labelEn}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <div className="mobile-menu-foot">{ne ? settings.nameNe : settings.nameEn}</div>
      </dialog>
    </header>
  );
}
export function ShareButton({ locale }: { locale: Locale }) {
  const [message, setMessage] = useState('');
  return (
    <>
      <button
        className="text-button"
        onClick={async () => {
          try {
            if (navigator.share)
              await navigator.share({ url: location.href, title: document.title });
            else {
              await navigator.clipboard.writeText(location.href);
              setMessage(locale === 'ne' ? 'लिङ्क कपी भयो' : 'Link copied');
            }
          } catch {
            setMessage(
              locale === 'ne' ? 'ब्राउजरको ठेगाना कपी गर्नुहोस्' : 'Copy the address from your browser',
            );
          }
        }}
      >
        {locale === 'ne' ? 'साझा गर्नुहोस्' : 'Share article'}
        <ArrowUpRight size={16} />
      </button>
      <span className="sr-only" role="status">
        {message}
      </span>
    </>
  );
}
export function GalleryLightbox({
  images,
  locale,
}: {
  images: {
    id: string;
    altNe: string;
    altEn: string;
    captionNe: string;
    captionEn: string;
    credit: string;
    width: number;
    height: number;
  }[];
  locale: Locale;
}) {
  const [index, setIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const image = images[index];
  function show(i: number) {
    previous.current = document.activeElement as HTMLElement;
    setIndex(i);
    setIsOpen(true);
    dialog.current?.showModal();
  }
  function close() {
    dialog.current?.close();
    setIsOpen(false);
    previous.current?.focus();
  }
  return (
    <>
      <div className="photo-grid">
        {images.map((m, i) => (
          <figure key={m.id}>
            <button
              onClick={() => show(i)}
              className="photo-button"
              aria-label={`${locale === 'ne' ? 'तस्बिर खोल्नुहोस्' : 'Open photograph'}: ${locale === 'ne' ? m.altNe : m.altEn}`}
            >
              <img
                src={`/api/media/${m.id}?w=640`}
                srcSet={[320, 480, 640, 960]
                  .filter((w) => w < m.width)
                  .map((w) => `/api/media/${m.id}?w=${w} ${w}w`)
                  .concat(`/api/media/${m.id} ${m.width}w`)
                  .join(', ')}
                sizes="(min-width: 1050px) 30vw, (min-width: 768px) 45vw, 90vw"
                data-source="client"
                alt={locale === 'ne' ? m.altNe : m.altEn}
                width={m.width}
                height={m.height}
                loading="lazy"
              />
            </button>
            {(locale === 'ne' ? m.captionNe : m.captionEn) && (
              <figcaption>
                {locale === 'ne' ? m.captionNe : m.captionEn}
                {m.credit && ` · ${m.credit}`}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {image && (
        <dialog
          className="lightbox"
          ref={dialog}
          aria-label={locale === 'ne' ? 'तस्बिर दर्शक' : 'Photo viewer'}
          onCancel={close}
          onClose={() => setIsOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setIndex((index + 1) % images.length);
            if (e.key === 'ArrowLeft') setIndex((index + images.length - 1) % images.length);
          }}
        >
          <button
            className="icon-button lightbox-close"
            onClick={close}
            aria-label={locale === 'ne' ? 'बन्द गर्नुहोस्' : 'Close'}
          >
            <X />
          </button>
          {isOpen && (
            <img
              src={`/api/media/${image.id}`}
              alt={locale === 'ne' ? image.altNe : image.altEn}
              width={image.width}
              height={image.height}
            />
          )}
          <div className="lightbox-controls">
            <button
              className="text-button"
              onClick={() => setIndex((index + images.length - 1) % images.length)}
            >
              {locale === 'ne' ? 'अघिल्लो' : 'Previous'}
            </button>
            <span aria-live="polite">
              {index + 1} / {images.length}
            </span>
            <button className="text-button" onClick={() => setIndex((index + 1) % images.length)}>
              {locale === 'ne' ? 'अर्को' : 'Next'}
            </button>
          </div>
          <p>
            {locale === 'ne' ? image.captionNe : image.captionEn}
            {(locale === 'ne' ? image.captionNe : image.captionEn) && image.credit && ' · '}
            {image.credit}
          </p>
        </dialog>
      )}
    </>
  );
}
