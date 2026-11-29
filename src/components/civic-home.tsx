import Link from 'next/link';
import {
  ArrowRight,
  UsersRound,
  Handshake,
  Newspaper,
  BookOpen,
  Images,
  CalendarDays,
  BriefcaseBusiness,
  Landmark,
} from 'lucide-react';
import type { Media } from '@prisma/client';
import type { Locale, Settings } from '@/lib/config';
import type { PublicPost } from '@/lib/content';
import { routes } from '@/lib/config';
import { EditorialImage } from './editorial-image';
import { GalleryLightbox } from './public-shell';

export function CivicHero({
  settings: s,
  locale,
  portrait,
  introduction,
}: {
  settings: Settings;
  locale: Locale;
  portrait: Media | null;
  introduction?: string;
}) {
  const ne = locale === 'ne',
    name = ne ? s.nameNe : s.nameEn;
  return (
    <section className={`civic-hero ${portrait ? 'civic-hero-with-portrait' : ''}`}>
      <div className="wrap civic-hero-main">
        <div className="civic-hero-copy">
          <p className="civic-greeting">{ne ? 'नमस्कार, स्वागत छ !' : 'Namaste. Welcome!'}</p>
          <h1>{name}</h1>
          <p className="civic-transliteration" lang={ne ? 'en' : 'ne'} translate="no">
            {ne ? s.nameEn : s.nameNe}
          </p>
          <p className="civic-hero-intro">{introduction || (ne ? s.introNe : s.introEn)}</p>
          <div className="civic-hero-actions">
            <Link href={`/${locale}/about`} className="btn btn-primary">
              {ne ? 'मेरो परिचय' : 'Read the profile'}
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            <Link href={`/${locale}/contact`} className="text-link civic-secondary-action">
              {ne ? 'सम्पर्क गर्नुहोस्' : 'Get in touch'}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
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
export function ProfileIntroduction({
  settings: s,
  locale,
  portrait,
  biography,
}: {
  settings: Settings;
  locale: Locale;
  portrait: Media | null;
  biography?: PublicPost;
}) {
  const ne = locale === 'ne';
  return (
    <section className="civic-profile section">
      <div className="wrap civic-profile-grid">
        {portrait && (
          <figure className="civic-profile-photo">
            <EditorialImage
              media={portrait}
              locale={locale}
              sizes="(min-width: 1440px) 440px, (min-width: 768px) 38vw, 90vw"
            />
          </figure>
        )}
        <div className="civic-profile-copy">
          <span className="civic-kicker">{ne ? 'व्यक्तिगत परिचय' : 'About'}</span>
          <h2>
            {biography?.title || (ne ? 'प्रमेश्वर प्रसाद साहको परिचय' : 'About Prameshwar Prasad Sah')}
          </h2>
          <p className="civic-profile-roman" lang={ne ? 'en' : 'ne'}>
            {ne ? s.nameEn : s.nameNe}
          </p>
          <p className="civic-profile-description">
            {biography?.summary ||
              (ne
                ? 'यो वेबसाइट प्रमेश्वर प्रसाद साहको परिचय, सार्वजनिक गतिविधि र आधिकारिक प्रकाशनहरूका लागि हो। जिज्ञासा, सुझाव वा भेटघाटका लागि सम्पर्क फारममार्फत संवाद गर्न सक्नुहुन्छ।'
                : 'This website brings together the profile, public activities and official publications of Prameshwar Prasad Sah. Use the contact form to send an inquiry, offer a suggestion or request a meeting.')}
          </p>
          <Link className="text-link civic-underlined-link" href={`/${locale}/about`}>
            {ne ? 'परिचय पढ्नुहोस्' : 'Read the full profile'}
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
          <div className="civic-profile-topics">
            <span>{ne ? 'वेबसाइटमा हेर्नुहोस्' : 'On this website'}</span>
            <Link href={`/${locale}/social-work`}>
              {ne ? 'सामाजिक कार्य' : 'Social work'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href={`/${locale}/initiatives`}>
              {ne ? 'पहल र आयोजना' : 'Initiatives & projects'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href={`/${locale}/business`}>
              {ne ? 'व्यावसायिक यात्रा' : 'Business journey'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href={`/${locale}/political`}>
              {ne ? 'राजनीतिक यात्रा' : 'Political journey'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
export function CivicDirectory({
  locale,
  overviews = [],
  eyebrow,
  heading,
  text,
}: {
  locale: Locale;
  overviews?: PublicPost[];
  eyebrow?: string;
  heading?: string;
  text?: string;
}) {
  const ne = locale === 'ne';
  const icons = {
    'social-work': UsersRound,
    initiatives: Handshake,
    news: Newspaper,
    articles: BookOpen,
    gallery: Images,
    events: CalendarDays,
    business: BriefcaseBusiness,
    political: Landmark,
  };
  const copy: Record<string, { ne: string; en: string }> = {
    business: {
      ne: 'व्यापार र उद्यमशीलतासँग जोडिएको यात्रा।',
      en: 'A journey in trade and entrepreneurship.',
    },
    political: {
      ne: 'राजनीतिक सहभागिता र सार्वजनिक जीवन।',
      en: 'Political participation and public life.',
    },
    'social-work': {
      ne: 'सामाजिक तथा सामुदायिक गतिविधिको अभिलेख।',
      en: 'Published social and community activities.',
    },
    initiatives: {
      ne: 'पहल र आयोजनाबारे प्रकाशित जानकारी।',
      en: 'Published information on initiatives and projects.',
    },
    news: {
      ne: 'आधिकारिक सूचना र समाचार सन्दर्भहरू।',
      en: 'Official announcements and attributed coverage.',
    },
    articles: {
      ne: 'लेख, विचार र अन्य प्रकाशनहरू।',
      en: 'Articles, perspectives and other publications.',
    },
    gallery: { ne: 'व्यक्तिगत तस्बिर र दृश्य अभिलेख।', en: 'Portraits and photographic records.' },
    events: { ne: 'सार्वजनिक कार्यक्रमसम्बन्धी जानकारी।', en: 'Published details of public events.' },
  };
  return (
    <section className="civic-directory section" id="directory">
      <div className="wrap">
        <div className="civic-section-head">
          <div>
            {(eyebrow ?? true) && (
              <span className="civic-kicker">
                {eyebrow ?? (ne ? 'जानकारी र गतिविधि' : 'Information & activities')}
              </span>
            )}
            <h2>{heading || (ne ? 'जानकारी र गतिविधिहरू' : 'Information & activities')}</h2>
          </div>
          <p>
            {text ??
              (ne
                ? 'परिचयदेखि सार्वजनिक प्रकाशनसम्म—आवश्यक जानकारी एकै ठाउँमा।'
                : 'From the profile to public publications, find the information you need in one place.')}
          </p>
        </div>
        <div className="civic-directory-grid">
          {routes
            .filter((r) =>
              ['social-work', 'business', 'political', 'initiatives', 'news', 'gallery'].includes(
                r.path,
              ),
            )
            .map((r) => {
              const Icon = icons[r.path as keyof typeof icons];
              return (
                <Link href={`/${locale}/${r.path}`} className="civic-directory-item" key={r.path}>
                  <Icon
                    className="civic-directory-icon"
                    size={30}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <div>
                    <h3>{ne ? r.ne : r.en}</h3>
                    <p>
                      {overviews.find((p) => p.pageKey === r.path)?.summary ||
                        (ne ? copy[r.path].ne : copy[r.path].en)}
                    </p>
                  </div>
                  <ArrowRight className="civic-directory-arrow" size={20} aria-hidden="true" />
                </Link>
              );
            })}
        </div>
      </div>
    </section>
  );
}
export function PortraitSelection({ locale, images }: { locale: Locale; images: Media[] }) {
  if (!images.length) return null;
  const ne = locale === 'ne';
  return (
    <section className="civic-photographs section">
      <div className="wrap">
        <div className="civic-section-head">
          <div>
            <h2>{ne ? 'तस्बिर सङ्ग्रह' : 'Photo gallery'}</h2>
          </div>
        </div>
        <GalleryLightbox images={images} locale={locale} />
        <div className="civic-gallery-more">
          <Link href={`/${locale}/gallery`} className="btn btn-primary">
            {ne ? 'सबै तस्बिर हेर्नुहोस्' : 'View all photographs'}
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
