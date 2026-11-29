import Link from 'next/link';
import { ArrowUpRight, ExternalLink, PencilLine } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { adminT } from '@/lib/admin-lang';
import { builderPages } from '@/lib/blocks';
import { layoutStatuses } from '@/lib/page-layouts';
import { AdminDate, AdminHeading } from '@/components/admin-ui';

export default async function PagesIndex() {
  await requireUser();
  const [t, statuses] = await Promise.all([adminT(), layoutStatuses()]);
  return (
    <>
      <AdminHeading
        eyebrow={t('पृष्ठ सम्पादक', 'PAGE BUILDER')}
        title={t('वेबसाइटका पृष्ठहरू', 'Website pages')}
        description={t(
          'हरेक पृष्ठका खण्ड, शीर्षक, पाठ र तस्बिर सिधै सम्पादन गर्नुहोस्। परिवर्तन प्रकाशन नगरेसम्म आगन्तुकले देख्दैनन्।',
          'Edit every section, heading, text and photo of each page. Visitors see changes only after you publish.',
        )}
      />
      <div className="pb-page-grid">
        {builderPages.map((p) => {
          const st = statuses[p.key];
          const state = !st ? 'default' : st.changed ? 'changed' : 'live';
          return (
            <article className="pb-page-card" key={p.key}>
              <Link href={`/admin/pages/${p.key}`} className="pb-page-card-main">
                <span className={`pb-status pb-status-${state}`}>
                  {state === 'default'
                    ? t('मूल रूप', 'Original')
                    : state === 'changed'
                      ? t('अप्रकाशित परिवर्तन', 'Unpublished changes')
                      : t('प्रकाशित', 'Published')}
                </span>
                <h2>{t(p.ne, p.en)}</h2>
                <p>/{p.path}</p>
                {st?.publishedAt && (
                  <small>
                    {t('अन्तिम प्रकाशन', 'Last published')}: <AdminDate value={st.publishedAt} />
                  </small>
                )}
              </Link>
              <div className="pb-page-card-actions">
                <Link className="btn btn-primary btn-small" href={`/admin/pages/${p.key}`}>
                  <PencilLine size={14} />
                  {t('सम्पादन', 'Edit')}
                </Link>
                <a className="text-button" href={`/ne/${p.path}`} target="_blank">
                  {t('हेर्नुहोस्', 'View')}
                  <ExternalLink size={13} />
                </a>
              </div>
            </article>
          );
        })}
      </div>
      <p className="pb-footnote">
        {t(
          'समाचार, लेख, कार्यक्रम जस्ता प्रकाशनहरू ',
          'Individual posts such as news, articles and events are edited in ',
        )}
        <Link className="text-button" href="/admin/content">
          {t('सामग्री व्यवस्थापन', 'Content')}
          <ArrowUpRight size={13} />
        </Link>
        {t(' मा सम्पादन हुन्छन्। नाम, सम्पर्क र मेनु ', '. Name, contact details and menu live in ')}
        <Link className="text-button" href="/admin/settings">
          {t('सेटिङ', 'Settings')}
          <ArrowUpRight size={13} />
        </Link>
        {t(' मा छन्।', '.')}
      </p>
    </>
  );
}
