import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Download, Plus } from 'lucide-react';
import { ContentKind, Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { requireUser, can } from '@/lib/auth';
import { defaultSettings } from '@/lib/config';
import { AdminDate, AdminHeading, Empty, State } from '@/components/admin-ui';
import {
  AccountForm,
  CategoryForm,
  InquiryCard,
  MediaManager,
  RetentionButton,
  SettingsForm,
  UsersManager,
} from '@/components/admin-forms';
import { adminT } from '@/lib/admin-lang';
export default async function AdminSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { section } = await params,
    query = await searchParams,
    user = await requireUser(),
    t = await adminT();
  function allowed(permission: string) {
    if (!can(user, permission)) notFound();
  }
  if (section === 'content') {
    const kinds = [
      'NEWS',
      'ARTICLE',
      'SOCIAL',
      'INITIATIVE',
      'EVENT',
      'GALLERY',
      'PAGE',
    ] as ContentKind[];
    const kind = kinds.includes(query.kind as ContentKind)
      ? (query.kind as ContentKind)
      : undefined;
    const states = [
      'DRAFT',
      'NEEDS_VERIFICATION',
      'IN_REVIEW',
      'APPROVED',
      'PUBLISHED',
      'ARCHIVED',
    ];
    const state = states.includes(query.state || '')
      ? (query.state as Prisma.EnumEditorialStateFilter['equals'])
      : undefined;
    const where: Prisma.ContentEntryWhereInput = {
      deletedAt: null,
      ...(kind ? { kind } : {}),
      ...(query.q || state
        ? {
            translations: {
              some: {
                ...(query.q ? { title: { contains: query.q, mode: 'insensitive' } } : {}),
                ...(state ? { state } : {}),
              },
            },
          }
        : {}),
    };
    const page = Math.max(1, parseInt(query.page || '1') || 1),
      pageSize = 20;
    const [entries, total, categories] = await Promise.all([
      db.contentEntry.findMany({
        where,
        include: { translations: true },
        orderBy: { updatedAt: 'desc' },
        take: pageSize,
        skip: (page - 1) * pageSize,
      }),
      db.contentEntry.count({ where }),
      db.category.findMany(),
    ]);
    const kindLabels: Record<string, string> = {
      NEWS: t('समाचार', 'News'),
      ARTICLE: t('लेख', 'Article'),
      SOCIAL: t('सामाजिक कार्य', 'Social work'),
      INITIATIVE: t('पहलहरू', 'Initiative'),
      EVENT: t('कार्यक्रम', 'Event'),
      GALLERY: t('ग्यालरी', 'Gallery'),
      PAGE: t('पृष्ठहरू', 'Page'),
    };
    const pageHref = (value: number) => {
      const p = new URLSearchParams(
        Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][],
      );
      p.set('page', String(value));
      return `/admin/content?${p}`;
    };
    return (
      <>
        <AdminHeading
          eyebrow={t('सामग्री पुस्तकालय', 'CONTENT LIBRARY')}
          title={t('सामग्री व्यवस्थापन', 'Content')}
          description={t('लेख, गतिविधि र पृष्ठका दुवै भाषा यहाँ व्यवस्थापन गर्नुहोस्।', 'Manage articles, activities and pages in both languages.')}
        >
          <Link href={`/admin/content/new?kind=${kind || 'NEWS'}`} className="btn btn-primary">
            <Plus size={15} />
            {t('नयाँ', 'New')} {kindLabels[kind || 'NEWS']}
          </Link>
        </AdminHeading>
        <nav className="admin-subnav" aria-label="Content types">
          <Link href="/admin/content" aria-current={!kind ? 'page' : undefined}>
            {t('सबै सामग्री', 'All content')}
          </Link>
          {kinds.map((k) => (
            <Link
              href={`/admin/content?kind=${k}`}
              key={k}
              aria-current={kind === k ? 'page' : undefined}
            >
              {kindLabels[k]}
            </Link>
          ))}
        </nav>
        <form className="admin-search">
          <input
            name="q"
            aria-label="Search content"
            defaultValue={query.q}
            placeholder={t('शीर्षकबाट खोज्नुहोस्…', 'Search by title…')}
          />
          {kind && <input type="hidden" name="kind" value={kind} />}
          <select name="state" defaultValue={query.state || ''} aria-label="Editorial status">
            <option value="">{t('सबै अवस्था', 'All statuses')}</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
          <button className="btn btn-secondary btn-small">{t('खोज्नुहोस्', 'Search')}</button>
        </form>
        <div className="admin-panel">
          <div className="content-list-row content-list-header">
            <span>{t('शीर्षक', 'Title')} · {total}</span>
            <span>{t('अवस्था', 'Status')}</span>
            <span>{t('अद्यावधिक', 'Updated')}</span>
            <span />
          </div>
          {entries.length ? (
            entries.map((e) => {
              const tr = e.translations.find((x) => x.locale === 'ne') || e.translations[0];
              return (
                <Link href={`/admin/content/${e.id}`} className="content-list-row" key={e.id}>
                  <div>
                    <h3>{tr?.title}</h3>
                    <p>
                      {kindLabels[e.kind]} ·{' '}
                      {e.translations.map((t) => t.locale.toUpperCase()).join(' / ')}
                      {e.translations.some((x) => x.publishedSnapshot) ? ` · ${t('प्रकाशित', 'Live')}` : ''}
                    </p>
                  </div>
                  <State state={tr?.state || 'DRAFT'} />
                  <AdminDate value={e.updatedAt} />
                  <ArrowUpRight size={16} />
                </Link>
              );
            })
          ) : (
            <Empty href={`/admin/content/new?kind=${kind || 'NEWS'}`} />
          )}
        </div>
        {total > pageSize && (
          <nav className="pagination" aria-label="Content pagination">
            {page > 1 && (
              <Link className="btn btn-secondary btn-small" href={pageHref(page - 1)}>
                {t('अघिल्लो', 'Previous')}
              </Link>
            )}
            <span>
              {page} / {Math.ceil(total / pageSize)}
            </span>
            {page * pageSize < total && (
              <Link className="btn btn-secondary btn-small" href={pageHref(page + 1)}>
                {t('अर्को', 'Next')}
              </Link>
            )}
          </nav>
        )}
        {can(user, 'content:publish') && (
          <details className="admin-panel">
            <summary className="panel-head" style={{ cursor: 'pointer' }}>
              {t('वर्ग व्यवस्थापन', 'Categories')}
            </summary>
            <div className="panel-body">
              <p style={{ fontSize: 12 }}>
                {categories.map((c) => `${c.nameNe} (${c.slug})`).join(' · ')}
              </p>
            </div>
            <CategoryForm />
          </details>
        )}
      </>
    );
  }
  if (section === 'media') {
    allowed('media:edit');
    const media = await db.media.findMany({
      where: query.q
        ? {
            OR: [
              { filename: { contains: query.q, mode: 'insensitive' } },
              { altNe: { contains: query.q } },
              { altEn: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {},
      include: { _count: { select: { covers: true, galleryItems: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return (
      <>
        <AdminHeading
          eyebrow={t('मिडिया लाइब्रेरी', 'MEDIA LIBRARY')}
          title={t('तस्बिर र मिडिया', 'Photos & media')}
          description={t('स्वीकृत तस्बिरहरू, विवरण, श्रेय र सार्वजनिक प्रयोगको अनुमति।', 'Approved photos, descriptions, credits and public-use permission.')}
        />
        <MediaManager
          media={media.map((m) => ({ ...m, usage: m._count.covers + m._count.galleryItems }))}
          canPublish={can(user, 'content:publish')}
        />
      </>
    );
  }
  if (section === 'settings') {
    allowed('settings:manage');
    const [settings, navigation, media, entries] = await Promise.all([
      db.siteSettings.findUniqueOrThrow({ where: { id: 'site' } }),
      db.navigation.findMany({ orderBy: { position: 'asc' } }),
      db.media.findMany({ orderBy: { createdAt: 'desc' } }),
      db.contentEntry.findMany({
        where: { deletedAt: null },
        include: { translations: { select: { title: true, locale: true } } },
      }),
    ]);
    return (
      <>
        <AdminHeading
          eyebrow={t('वेबसाइट सेटिङ', 'WEBSITE SETTINGS')}
          title={t('वेबसाइट सेटिङ', 'Website settings')}
          description={t('पहिचान, गृहपृष्ठ, सम्पर्क र नेभिगेसन व्यवस्थापन।', 'Identity, homepage, contact details and navigation.')}
        />
        <SettingsForm
          initial={{ ...defaultSettings, ...JSON.parse(settings.draft) }}
          navigation={navigation}
          media={media}
          entries={entries.map((e) => ({
            id: e.id,
            title:
              e.translations.find((t) => t.locale === 'ne')?.title ||
              e.translations[0]?.title ||
              '',
          }))}
        />
      </>
    );
  }
  if (section === 'inquiries') {
    allowed('inquiries:manage');
    const status = ['NEW', 'IN_PROGRESS', 'RESOLVED'].includes(query.status || '')
      ? query.status
      : undefined;
    const where: Prisma.ContactInquiryWhereInput = {
      ...(status ? { status } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
              { message: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const page = Math.max(1, parseInt(query.page || '1') || 1),
      [inquiries, total] = await Promise.all([
        db.contactInquiry.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: 20,
          skip: (page - 1) * 20,
        }),
        db.contactInquiry.count({ where }),
      ]);
    return (
      <>
        <AdminHeading
          eyebrow={t('निजी सन्देश इनबक्स', 'PRIVATE INQUIRY INBOX')}
          title={t('सार्वजनिक सन्देशहरू', 'Messages')}
          description={t('सम्पर्क फारमबाट आएका सन्देशहरू। विवरण अधिकृत प्रयोगकर्ताका लागि मात्र।', 'Messages from the contact form. Visible to authorised users only.')}
        >
          <a className="btn btn-secondary" href="/api/admin/export">
            <Download size={14} />
            {t('सुरक्षित CSV निर्यात', 'Secure CSV export')}
          </a>
        </AdminHeading>
        <form className="admin-search">
          <input
            name="q"
            defaultValue={query.q}
            aria-label="Search inquiries"
            placeholder={t('नाम, इमेल वा सन्देश खोज्नुहोस्…', 'Search name, email or message…')}
          />
          <select name="status" defaultValue={status || ''} aria-label="Inquiry status">
            <option value="">{t('सबै अवस्था', 'All statuses')}</option>
            <option value="NEW">{t('नयाँ', 'New')}</option>
            <option value="IN_PROGRESS">{t('प्रक्रियामा', 'In progress')}</option>
            <option value="RESOLVED">{t('समाधान', 'Resolved')}</option>
          </select>
          <button className="btn btn-secondary btn-small">{t('खोज्नुहोस्', 'Search')}</button>
        </form>
        <div className="admin-actions" style={{ marginBottom: 24 }}>
          <RetentionButton />
        </div>
        {inquiries.length ? (
          <div className="inquiry-list">
            {inquiries.map((i) => (
              <InquiryCard key={i.id} inquiry={i} />
            ))}
          </div>
        ) : (
          <div className="admin-panel">
            <Empty
              title={t('अहिले कुनै सन्देश छैन।', 'No messages yet.')}
              description={t('वेबसाइटको सम्पर्क फारमबाट प्राप्त सन्देश यहाँ देखिनेछन्।', 'Messages sent through the website’s contact form will appear here.')}
            />
          </div>
        )}
        {total > 20 && (
          <nav className="pagination" aria-label="Inquiry pagination">
            {page > 1 && (
              <Link
                href={`/admin/inquiries?page=${page - 1}&q=${encodeURIComponent(query.q || '')}&status=${status || ''}`}
                className="btn btn-secondary btn-small"
              >
                {t('अघिल्लो', 'Previous')}
              </Link>
            )}
            <span>
              {page} / {Math.ceil(total / 20)}
            </span>
            {page * 20 < total && (
              <Link
                href={`/admin/inquiries?page=${page + 1}&q=${encodeURIComponent(query.q || '')}&status=${status || ''}`}
                className="btn btn-secondary btn-small"
              >
                {t('अर्को', 'Next')}
              </Link>
            )}
          </nav>
        )}
      </>
    );
  }
  if (section === 'users') {
    allowed('users:manage');
    const users = await db.user.findMany({
      select: { id: true, name: true, email: true, roleName: true, disabled: true },
      orderBy: { createdAt: 'asc' },
    });
    return (
      <>
        <AdminHeading
          eyebrow={t('पहुँच र अनुमति', 'ACCESS & PERMISSIONS')}
          title={t('प्रयोगकर्ता व्यवस्थापन', 'Users')}
          description={t('Super Admin, Admin र Editor का छुट्टाछुट्टै अधिकार।', 'Separate permissions for Super Admin, Admin and Editor.')}
        />
        <UsersManager users={users} currentId={user.id} />
      </>
    );
  }
  if (section === 'history') {
    allowed('audit:read');
    const page = Math.max(1, parseInt(query.page || '1') || 1),
      [history, total] = await Promise.all([
        db.auditLog.findMany({
          include: { user: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 50,
          skip: (page - 1) * 50,
        }),
        db.auditLog.count(),
      ]);
    return (
      <>
        <AdminHeading
          eyebrow={t('गतिविधि अभिलेख', 'AUDIT TRAIL')}
          title={t('गतिविधि अभिलेख', 'Audit history')}
          description={t('खाता पहुँच, प्रकाशन र व्यवस्थापन कार्यको सुरक्षित अभिलेख।', 'A secure record of sign-ins, publishing and administration.')}
        />
        <section className="admin-panel">
          {history.length ? (
            history.map((h) => (
              <div className="admin-row" key={h.id}>
                <div>
                  <h3>{h.action.replaceAll('_', ' ')}</h3>
                  <p>
                    {h.user?.name || t('प्रणाली', 'System')} · {h.target} {h.detail && `· ${h.detail}`}
                  </p>
                </div>
                <AdminDate value={h.createdAt} />
              </div>
            ))
          ) : (
            <Empty title={t('अहिले कुनै गतिविधि छैन।', 'No activity yet.')} />
          )}
        </section>
        {total > 50 && (
          <nav className="pagination" aria-label="Audit pagination">
            {page > 1 && <Link href={`/admin/history?page=${page - 1}`}>Previous</Link>}
            <span>{page}</span>
            {page * 50 < total && <Link href={`/admin/history?page=${page + 1}`}>Next</Link>}
          </nav>
        )}
      </>
    );
  }
  if (section === 'account')
    return (
      <>
        <AdminHeading
          eyebrow={t('मेरो खाता', 'MY ACCOUNT')}
          title={t('मेरो खाता', 'My account')}
          description={`${user.name} · ${user.email}`}
        />
        <section className="admin-panel">
          <div className="panel-head">
            <h2>{t('पासवर्ड परिवर्तन', 'Change password')}</h2>
          </div>
          <div className="panel-body">
            <AccountForm />
          </div>
        </section>
      </>
    );
  notFound();
}
