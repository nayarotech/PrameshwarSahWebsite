import Link from 'next/link';
import {
  ArrowUpRight,
  Plus,
  FileText,
  Clock3,
  Inbox,
  ImagePlus,
  PenLine,
  FolderPlus,
  CalendarDays,
} from 'lucide-react';
import { db } from '@/lib/db';
import { requireUser, can } from '@/lib/auth';
import { AdminDate, AdminHeading, Empty, State } from '@/components/admin-ui';
import { adminT, getAdminLang } from '@/lib/admin-lang';
export default async function Dashboard() {
  const user = await requireUser();
  const t = await adminT();
  const num = new Intl.NumberFormat((await getAdminLang()) === 'en' ? 'en' : 'ne-NP');
  const [published, drafts, scheduled, inquiries, media, recent, edits, events] = await Promise.all(
    [
      db.contentEntry.count({
        where: {
          deletedAt: null,
          kind: { in: ['NEWS', 'ARTICLE'] },
          translations: { some: { publishedSnapshot: { not: null } } },
        },
      }),
      db.contentTranslation.count({
        where: {
          state: { in: ['DRAFT', 'NEEDS_VERIFICATION', 'IN_REVIEW'] },
          entry: { deletedAt: null },
        },
      }),
      db.publicationSchedule.count({ where: { completedAt: null } }),
      can(user, 'inquiries:manage')
        ? db.contactInquiry.count({ where: { status: { not: 'RESOLVED' } } })
        : Promise.resolve(null),
      db.media.count(),
      db.contentEntry.findMany({
        where: { deletedAt: null },
        include: { translations: true },
        orderBy: { updatedAt: 'desc' },
        take: 5,
      }),
      db.contentRevision.findMany({
        include: { author: { select: { name: true } }, translation: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        take: 4,
      }),
      db.event.findMany({
        where: {
          startsAt: { gte: new Date() },
          entry: { translations: { some: { publishedSnapshot: { not: null } } } },
        },
        include: { entry: { include: { translations: true } } },
        orderBy: { startsAt: 'asc' },
        take: 3,
      }),
    ],
  );
  return (
    <>
      <AdminHeading
        eyebrow={t('कार्यक्षेत्र अवलोकन', 'WORKSPACE OVERVIEW')}
        title={t('वेबसाइटको अवलोकन', 'Website overview')}
        description={t(`स्वागत छ, ${user.name}। आजको सामग्री र गतिविधि यहाँ हेर्नुहोस्।`, `Welcome, ${user.name}. Here is today’s content and activity.`)}
      >
        <Link href="/admin/content/new?kind=NEWS" className="btn btn-primary">
          <Plus size={16} />
          {t('नयाँ सामग्री', 'New content')}
        </Link>
      </AdminHeading>
      <div className="stats-grid">
        {[
          {
            label: t('प्रकाशित समाचार र लेख', 'Published news & articles'),
            value: published,
            note: t('प्रकाशित', 'Live on the website'),
            icon: FileText,
          },
          { label: t('मस्यौदा र समीक्षामा', 'Drafts & in review'), value: drafts, note: t('मस्यौदा अनुवादहरू', 'Draft translations'), icon: PenLine },
          {
            label: t('प्रकाशनका लागि निर्धारित', 'Scheduled'),
            value: scheduled,
            note: t('निर्धारित प्रकाशन', 'Scheduled publications'),
            icon: Clock3,
          },
          {
            label: inquiries === null ? t('मिडिया फाइलहरू', 'Media files') : t('जवाफ दिन बाँकी सन्देश', 'Messages awaiting reply'),
            value: inquiries ?? media,
            note: inquiries === null ? t('मिडिया लाइब्रेरी', 'Media library') : t('बाँकी सन्देश', 'Pending inquiries'),
            icon: inquiries === null ? ImagePlus : Inbox,
          },
        ].map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-label">
              <span>{s.label}</span>
              <s.icon size={18} aria-hidden="true" />
            </div>
            <strong>{num.format(s.value)}</strong>
            <small>{s.note}</small>
          </div>
        ))}
      </div>
      <section className="admin-panel">
        <div className="panel-head">
          <h2>{t('छिटो कार्यहरू', 'Quick actions')}</h2>
        </div>
        <div className="quick-actions">
          {[
            {
              href: '/admin/content/new?kind=NEWS',
              label: 'समाचार थप्नुहोस्',
              en: 'Create news',
              icon: FileText,
            },
            {
              href: '/admin/content/new?kind=ARTICLE',
              label: 'लेख लेख्नुहोस्',
              en: 'Write an article',
              icon: PenLine,
            },
            {
              href: '/admin/media',
              label: 'तस्बिर अपलोड',
              en: 'Upload photographs',
              icon: ImagePlus,
            },
            {
              href: '/admin/content/new?kind=INITIATIVE',
              label: 'पहल थप्नुहोस्',
              en: 'Add an initiative',
              icon: FolderPlus,
            },
            {
              href: '/admin/content/new?kind=EVENT',
              label: 'कार्यक्रम थप्नुहोस्',
              en: 'Create an event',
              icon: CalendarDays,
            },
            {
              href: '/admin/pages',
              label: 'पृष्ठहरू सम्पादन',
              en: 'Edit website pages',
              icon: FileText,
            },
          ].map((a) => (
            <Link className="quick-action" key={a.href} href={a.href}>
              <span>
                <a.icon size={18} aria-hidden="true" />
              </span>
              <span>{t(a.label, a.en)}</span>
            </Link>
          ))}
        </div>
      </section>
      <div className="dashboard-columns">
        <div>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{t('पछिल्ला सामग्री', 'Recent content')}</h2>
              <Link href="/admin/content">
                {t('सबै हेर्नुहोस्', 'View all')}
                <ArrowUpRight size={13} />
              </Link>
            </div>
            {recent.length ? (
              <div className="admin-list">
                {recent.map((e) => {
                  const tr = e.translations.find((x) => x.locale === 'ne') || e.translations[0];
                  return (
                    <Link href={`/admin/content/${e.id}`} className="admin-row" key={e.id}>
                      <div>
                        <h3>{tr?.title || t('शीर्षकविहीन', 'Untitled')}</h3>
                        <p>
                          {e.kind} · <AdminDate value={e.updatedAt} />
                        </p>
                      </div>
                      <State state={tr?.state || 'DRAFT'} />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <Empty
                title={t('पहिलो सामग्रीबाट सुरु गर्नुहोस्।', 'Start with your first piece of content.')}
                description={t('तपाईंका मस्यौदा, समीक्षा र प्रकाशित सामग्री यहाँ देखिनेछन्।', 'Your drafts, reviews and published content will appear here.')}
                href="/admin/content/new?kind=NEWS"
              />
            )}
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{t('पछिल्ला सम्पादनहरू', 'Recent edits')}</h2>
            </div>
            {edits.length ? (
              edits.map((r) => (
                <div className="admin-row" key={r.id}>
                  <div>
                    <h3>{r.translation.title}</h3>
                    <p>
                      {r.author.name} · {r.note} · v{r.version}
                    </p>
                  </div>
                  <AdminDate value={r.createdAt} />
                </div>
              ))
            ) : (
              <Empty
                title={t('अहिले कुनै सम्पादन छैन।', 'No edits yet.')}
                description={t('सुरक्षित गरिएको प्रत्येक संस्करणको अभिलेख राखिन्छ।', 'Every saved version is recorded.')}
              />
            )}
          </section>
        </div>
        <div>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{t('प्रकाशन प्रक्रिया', 'Publishing workflow')}</h2>
            </div>
            <div className="review-guide">
              {[
                {
                  title: t('लेख्नुहोस् र सुरक्षित गर्नुहोस्', 'Write and save'),
                  text: t('नेपाली र अंग्रेजीको छुट्टाछुट्टै मस्यौदा तयार गर्नुहोस्।', 'Prepare separate Nepali and English drafts.'),
                },
                {
                  title: t('प्रमाण र समीक्षा', 'Verify and review'),
                  text: t('तथ्य, तस्बिरको अनुमति र भाषा जाँच गरी स्वीकृति लिनुहोस्।', 'Check facts, photo permission and language, then get approval.'),
                },
                {
                  title: t('स्वीकृत भएपछि प्रकाशन', 'Publish once approved'),
                  text: t('अधिकृत प्रकाशकले मात्र सामग्री वेबसाइटमा प्रकाशित गर्न सक्छन्।', 'Only authorised publishers can put content on the website.'),
                },
              ].map((s, i) => (
                <div key={s.title}>
                  <span>{i + 1}</span>
                  <section>
                    <strong>{s.title}</strong>
                    <p>{s.text}</p>
                  </section>
                </div>
              ))}
            </div>
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{t('आगामी कार्यक्रम', 'Upcoming events')}</h2>
              <CalendarDays size={16} aria-hidden="true" />
            </div>
            {events.length ? (
              events.map((e) => (
                <Link href={`/admin/content/${e.entryId}`} className="admin-row" key={e.id}>
                  <div>
                    <h3>{e.entry.translations[0]?.title}</h3>
                    <p>{e.location}</p>
                  </div>
                  <AdminDate value={e.startsAt!} />
                </Link>
              ))
            ) : (
              <Empty title={t('आगामी कार्यक्रम छैन।', 'No upcoming events.')} description={t('प्रकाशित आगामी कार्यक्रम यहाँ देखिन्छन्।', 'Published upcoming events appear here.')} />
            )}
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{t('मिडिया लाइब्रेरी', 'Media library')}</h2>
              <Link href="/admin/media">
                {t('खोल्नुहोस्', 'Open')}
                <ArrowUpRight size={13} />
              </Link>
            </div>
            <div className="panel-body">
              <p style={{ fontSize: 12 }}>
                {num.format(media)} {t('सुरक्षित तस्बिरहरू', 'stored photos')}
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
