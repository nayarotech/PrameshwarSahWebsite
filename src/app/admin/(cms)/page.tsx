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
export default async function Dashboard() {
  const user = await requireUser();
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
        eyebrow="WORKSPACE OVERVIEW"
        title="वेबसाइटको अवलोकन"
        description={`स्वागत छ, ${user.name}। आजको सामग्री र गतिविधि यहाँ हेर्नुहोस्।`}
      >
        <Link href="/admin/content/new?kind=NEWS" className="btn btn-primary">
          <Plus size={16} />
          नयाँ सामग्री
        </Link>
      </AdminHeading>
      <div className="stats-grid">
        {[
          {
            label: 'प्रकाशित समाचार र लेख',
            value: published,
            note: 'Published articles',
            icon: FileText,
          },
          { label: 'मस्यौदा र समीक्षामा', value: drafts, note: 'Draft translations', icon: PenLine },
          {
            label: 'प्रकाशनका लागि निर्धारित',
            value: scheduled,
            note: 'Scheduled publications',
            icon: Clock3,
          },
          {
            label: inquiries === null ? 'मिडिया फाइलहरू' : 'जवाफ दिन बाँकी सन्देश',
            value: inquiries ?? media,
            note: inquiries === null ? 'Media library' : 'Pending inquiries',
            icon: inquiries === null ? ImagePlus : Inbox,
          },
        ].map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-label">
              <span>{s.label}</span>
              <s.icon size={18} aria-hidden="true" />
            </div>
            <strong>{new Intl.NumberFormat('ne-NP').format(s.value)}</strong>
            <small>{s.note}</small>
          </div>
        ))}
      </div>
      <section className="admin-panel">
        <div className="panel-head">
          <h2>छिटो कार्यहरू</h2>
          <p>Quick actions</p>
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
              href: '/admin/content?kind=PAGE',
              label: 'गृहपृष्ठ र परिचय',
              en: 'Manage pages',
              icon: FileText,
            },
          ].map((a) => (
            <Link className="quick-action" key={a.href} href={a.href}>
              <span>
                <a.icon size={18} aria-hidden="true" />
              </span>
              <span>
                {a.label}
                <small>{a.en}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <div className="dashboard-columns">
        <div>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>पछिल्ला सामग्री</h2>
              <Link href="/admin/content">
                सबै हेर्नुहोस्
                <ArrowUpRight size={13} />
              </Link>
            </div>
            {recent.length ? (
              <div className="admin-list">
                {recent.map((e) => {
                  const t = e.translations.find((t) => t.locale === 'ne') || e.translations[0];
                  return (
                    <Link href={`/admin/content/${e.id}`} className="admin-row" key={e.id}>
                      <div>
                        <h3>{t?.title || 'Untitled'}</h3>
                        <p>
                          {e.kind} · <AdminDate value={e.updatedAt} />
                        </p>
                      </div>
                      <State state={t?.state || 'DRAFT'} />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <Empty
                title="पहिलो सामग्रीबाट सुरु गर्नुहोस्।"
                description="तपाईंका मस्यौदा, समीक्षा र प्रकाशित सामग्री यहाँ देखिनेछन्।"
                href="/admin/content/new?kind=NEWS"
              />
            )}
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>पछिल्ला सम्पादनहरू</h2>
              <span style={{ fontSize: 10, color: 'var(--muted)' }}>Revision history</span>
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
                title="अहिले कुनै सम्पादन छैन।"
                description="सुरक्षित गरिएको प्रत्येक संस्करणको अभिलेख राखिन्छ।"
              />
            )}
          </section>
        </div>
        <div>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>प्रकाशन प्रक्रिया</h2>
            </div>
            <div className="review-guide">
              {[
                {
                  title: 'लेख्नुहोस् र सुरक्षित गर्नुहोस्',
                  text: 'नेपाली र अंग्रेजीको छुट्टाछुट्टै मस्यौदा तयार गर्नुहोस्।',
                },
                {
                  title: 'प्रमाण र समीक्षा',
                  text: 'तथ्य, तस्बिरको अनुमति र भाषा जाँच गरी स्वीकृति लिनुहोस्।',
                },
                {
                  title: 'स्वीकृत भएपछि प्रकाशन',
                  text: 'अधिकृत प्रकाशकले मात्र सामग्री वेबसाइटमा प्रकाशित गर्न सक्छन्।',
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
              <h2>आगामी कार्यक्रम</h2>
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
              <Empty title="आगामी कार्यक्रम छैन।" description="प्रकाशित आगामी कार्यक्रम यहाँ देखिन्छन्।" />
            )}
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>मिडिया लाइब्रेरी</h2>
              <Link href="/admin/media">
                खोल्नुहोस्
                <ArrowUpRight size={13} />
              </Link>
            </div>
            <div className="panel-body">
              <p style={{ fontSize: 12 }}>
                {new Intl.NumberFormat('ne-NP').format(media)} सुरक्षित तस्बिरहरू
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
