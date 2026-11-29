import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { db } from '@/lib/db';
import { Locale, routes, Settings } from '@/lib/config';
import { PublicHeader } from './public-shell';

/** Header, footer and theme wrapper shared by the public site and the page-builder preview. */
export async function PublicFrame({
  locale,
  settings: s,
  alternate,
  children,
}: {
  locale: Locale;
  settings: Settings;
  alternate?: string;
  children: React.ReactNode;
}) {
  const ne = locale === 'ne';
  const navigation = await db.navigation.findMany({
    where: { visible: true },
    orderBy: { position: 'asc' },
  });
  const contact = ne ? 'सम्पर्क गर्नुहोस्' : 'Get in touch';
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
      <main id="main">{children}</main>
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
              {contact}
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
            <Link href={`/${locale}/privacy`}>{ne ? 'गोपनीयता नीति' : 'Privacy policy'}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
