'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Eye, Save } from 'lucide-react';
import type { ContentKind, Media } from '@prisma/client';
import type { FullEntry } from '@/lib/content';
import { Locale, stateNames, stateNamesEn, pageDefinitions } from '@/lib/config';
import { AdminHeading, State } from './admin-ui';
import { useT } from './admin-lang';
import { RichEditor } from './rich-editor';
type Timeline = {
  year: string;
  titleNe: string;
  titleEn: string;
  descriptionNe: string;
  descriptionEn: string;
  verified: boolean;
};
type Data = {
  locale: Locale;
  title: string;
  slug: string;
  summary: string;
  body: string;
  references: string;
  factsChecked: boolean;
  rightsChecked: boolean;
  languageChecked: boolean;
  seoTitle: string;
  seoDescription: string;
  version: number;
  categoryId: string | null;
  coverId: string | null;
  tags: string;
  status: string;
  location: string;
  startDate: string;
  endDate: string;
  sourceType: string;
  sourceUrl: string;
  pageKey: string;
  mediaIds: string[];
  videoUrl: string;
  timeline: Timeline[];
  relatedEntryIds: string[];
};
function dateInput(value: Date | string | null | undefined) {
  if (!value) return '';
  return new Date(new Date(value).getTime() + 345 * 60_000).toISOString().slice(0, 16);
}
function inputDate(value: string) {
  return value ? new Date(`${value}:00+05:45`).toISOString() : '';
}
function fromEntry(entry: FullEntry | null, locale: Locale): Data {
  const t = entry?.translations.find((t) => t.locale === locale);
  return {
    locale,
    title: t?.title || '',
    slug: t?.slug || '',
    summary: t?.summary || '',
    body: t?.body || '',
    references: t?.references || '',
    factsChecked: t?.factsChecked || false,
    rightsChecked: t?.rightsChecked || false,
    languageChecked: t?.languageChecked || false,
    seoTitle: t?.seoTitle || '',
    seoDescription: t?.seoDescription || '',
    version: t?.version || 1,
    categoryId: entry?.categoryId || null,
    coverId: entry?.coverId || null,
    tags: entry?.tags.map((t) => t.tag.name).join(', ') || '',
    status: entry?.initiative?.status || entry?.event?.status || 'PROPOSED',
    location:
      entry?.initiative?.location || entry?.event?.location || entry?.gallery?.location || '',
    startDate: dateInput(
      entry?.initiative?.startDate || entry?.event?.startsAt || entry?.gallery?.date,
    ),
    endDate: dateInput(entry?.initiative?.completionDate || entry?.event?.endsAt),
    sourceType: entry?.article?.sourceType || 'OFFICIAL',
    sourceUrl: entry?.article?.sourceUrl || '',
    pageKey: entry?.page?.key || 'about',
    mediaIds: entry?.gallery?.items.map((i) => i.mediaId) || [],
    videoUrl: entry?.gallery?.videoUrl || '',
    timeline:
      entry?.page?.timeline.map((t) => ({
        year: t.year,
        titleNe: t.titleNe,
        titleEn: t.titleEn,
        descriptionNe: t.descriptionNe,
        descriptionEn: t.descriptionEn,
        verified: t.verified,
      })) || [],
    relatedEntryIds: entry?.initiative?.relatedEntryIds || [],
  };
}
export function ContentEditor({
  initial,
  kind,
  media,
  categories,
  permissions,
  revisions,
  entries,
}: {
  initial: FullEntry | null;
  kind: ContentKind;
  media: Media[];
  categories: { id: string; nameNe: string; nameEn: string }[];
  permissions: string[];
  revisions: {
    id: string;
    snapshot: string;
    createdAt: string;
    note: string;
    version: number;
    locale: string;
  }[];
  entries: { id: string; title: string }[];
}) {
  const tx = useT();
  const router = useRouter();
  const [id, setId] = useState(initial?.id),
    [data, setData] = useState<Data>(() => fromEntry(initial, 'ne')),
    [locale, setLocale] = useState<Locale>('ne'),
    [states, setStates] = useState<Record<string, string>>(() =>
      Object.fromEntries(initial?.translations.map((t) => [t.locale, t.state]) || []),
    ),
    [dirty, setDirty] = useState(false),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [schedule, setSchedule] = useState(''),
    [editorKey, setEditorKey] = useState('ne');
  const buffer = useRef<Record<string, Data>>({
      ne: fromEntry(initial, 'ne'),
      en: fromEntry(initial, 'en'),
    }),
    busy = useRef(false),
    generation = useRef(0),
    slugEdited = useRef(!!initial),
    saveRef = useRef<() => Promise<{ id: string; version: number } | null>>(async () => null);
  const publish = permissions.includes('content:publish'),
    approve = permissions.includes('content:approve');
  const state = states[locale] || 'DRAFT';
  function change<K extends keyof Data>(key: K, value: Data[K]) {
    generation.current++;
    if (key === 'slug') slugEdited.current = true;
    setData((old) => ({ ...old, [key]: value }));
    setDirty(true);
    setError('');
    setMessage(tx('सुरक्षित नगरिएको परिवर्तन', 'Unsaved changes'));
  }
  const save = useCallback(async (): Promise<{ id: string; version: number } | null> => {
    if (busy.current) return null;
    if (!data.title.trim() || !data.slug.trim()) {
      setMessage(tx('शीर्षक र slug आवश्यक छ', 'A title and slug are required'));
      return null;
    }
    const savedGeneration = generation.current;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          content: {
            ...data,
            id,
            kind,
            tags: data.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
            startDate: inputDate(data.startDate),
            endDate: inputDate(data.endDate),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setId(result.id);
      setData((old) => ({ ...old, version: result.version }));
      buffer.current[locale] = { ...data, version: result.version };
      setStates((old) => ({ ...old, [locale]: 'DRAFT' }));
      if (result.translations) {
        for (const t of result.translations) {
          if (buffer.current[t.locale]) buffer.current[t.locale].version = t.version;
        }
        setStates(
          Object.fromEntries(
            result.translations.map((t: { locale: string; state: string }) => [t.locale, t.state]),
          ),
        );
      }
      if (generation.current === savedGeneration) {
        setDirty(false);
        setMessage(tx('मस्यौदा सुरक्षित भयो', 'Draft saved'));
      }
      if (!id) window.history.replaceState(null, '', `/admin/content/${result.id}`);
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
      setMessage(tx('सुरक्षित भएन', 'Not saved'));
      return null;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, [data, id, kind, locale]);
  saveRef.current = save;
  useEffect(() => {
    if (!dirty || state === 'ARCHIVED') return;
    const timer = setTimeout(() => {
      void saveRef.current();
    }, 1800);
    return () => clearTimeout(timer);
  }, [data, dirty, state]);
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    function navigate(e: MouseEvent) {
      const anchor = (e.target as HTMLElement)?.closest('a');
      if (
        dirty &&
        anchor &&
        !anchor.target &&
        !anchor.href.includes('/admin/preview/') &&
        !window.confirm('Unsaved changes will be lost. Leave the editor?')
      )
        e.preventDefault();
    }
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty]);
  async function switchLocale(target: Locale) {
    if (target === locale || saving) return;
    if (dirty && !(await save())) return;
    buffer.current[locale] = { ...data, version: buffer.current[locale]?.version || data.version };
    const shared = {
      categoryId: data.categoryId,
      coverId: data.coverId,
      tags: data.tags,
      status: data.status,
      location: data.location,
      startDate: data.startDate,
      endDate: data.endDate,
      sourceType: data.sourceType,
      sourceUrl: data.sourceUrl,
      pageKey: data.pageKey,
      mediaIds: data.mediaIds,
      videoUrl: data.videoUrl,
      timeline: data.timeline,
      relatedEntryIds: data.relatedEntryIds,
    };
    setData({ ...buffer.current[target], ...shared });
    slugEdited.current = !!buffer.current[target].slug;
    setLocale(target);
    setDirty(false);
    setError('');
    setMessage('');
    setEditorKey(`${target}-${Date.now()}`);
  }
  async function transition(action: string) {
    setError('');
    let saved: { id: string; version: number } | null = { id: id || '', version: data.version };
    if (dirty || !id) saved = await save();
    if (!saved?.id) return;
    if (
      ['unpublish', 'archive'].includes(action) &&
      !window.confirm(
        action === 'unpublish'
          ? 'Remove this translation from the public website?'
          : 'Archive and remove this translation from the public website?',
      )
    )
      return;
    setSaving(true);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'transition',
          operation: action,
          id: saved.id,
          locale,
          version: saved.version,
          ...(action === 'schedule' ? { scheduledFor: inputDate(schedule) } : {}),
        }),
      });
      // The action name is sent separately from the API dispatch key.
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setStates((old) => ({ ...old, [locale]: result.state }));
      setMessage(
        action === 'schedule'
          ? tx('प्रकाशन समय निर्धारित भयो', 'Publication scheduled')
          : tx(`${stateNames[result.state]} — सुरक्षित भयो`, `${stateNamesEn[result.state]} — saved`),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }
  const field = (key: keyof Data, label: string, type = 'text') => (
    <label>
      {label}
      <input
        type={type}
        value={String(data[key] ?? '')}
        onChange={(e) => change(key, e.target.value as never)}
      />
    </label>
  );
  return (
    <>
      <AdminHeading
        eyebrow={`${kind} / ${tx('सामग्री सम्पादक', 'CONTENT EDITOR')}`}
        title={id ? tx('सामग्री सम्पादन', 'Edit content') : tx('नयाँ सामग्री', 'New content')}
        description={tx('नेपाली र अंग्रेजीका छुट्टाछुट्टै मस्यौदा र प्रकाशन।', 'Separate drafts and publishing for Nepali and English.')}
      >
        <button
          className="btn btn-secondary"
          disabled={saving || state === 'ARCHIVED'}
          onClick={() => void save()}
        >
          <Save size={15} />
          {saving ? tx('सुरक्षित गर्दै…', 'Saving…') : tx('मस्यौदा सुरक्षित', 'Save draft')}
        </button>
        {id && (
          <Link
            className="btn btn-secondary"
            target="_blank"
            href={`/admin/preview/${id}?locale=${locale}`}
          >
            <Eye size={15} />
            {tx('पूर्वावलोकन', 'Preview')}
          </Link>
        )}
      </AdminHeading>
      <div className="locale-tabs" role="group" aria-label="Content language">
        <button aria-pressed={locale === 'ne'} onClick={() => void switchLocale('ne')}>
          नेपाली
        </button>
        <button aria-pressed={locale === 'en'} onClick={() => void switchLocale('en')}>
          English
        </button>
        <span className="autosave-status" role="status">
          {saving ? tx('सुरक्षित गर्दै…', 'Saving…') : message || tx('परिवर्तन स्वतः सुरक्षित हुन्छ', 'Changes save automatically')}
        </span>
      </div>
      {error && (
        <p className="error-message editor-error" role="alert">
          {error}
        </p>
      )}
      <div className="editor-layout">
        <div className="editor-main">
          <div className="admin-panel">
            <label className="editor-title-label">
              <span>{tx('शीर्षक', 'Title')}</span>
              <input
                className="editor-title"
                aria-label="Title"
                value={data.title}
                maxLength={240}
                disabled={state === 'ARCHIVED'}
                onChange={(e) => {
                  const title = e.target.value;
                  generation.current++;
                  setData((old) => ({
                    ...old,
                    title,
                    ...(!id && !slugEdited.current
                      ? {
                          slug: title
                            .toLowerCase()
                            .trim()
                            .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, '')
                            .replace(/\s+/g, '-'),
                        }
                      : {}),
                  }));
                  setDirty(true);
                }}
              />
            </label>
            <label className="editor-summary-label">
              <span>{tx('छोटो विवरण', 'Summary')}</span>
              <textarea
                className="editor-summary"
                value={data.summary}
                maxLength={1000}
                onChange={(e) => change('summary', e.target.value)}
              />
            </label>
            <RichEditor
              value={data.body}
              locale={locale}
              media={media}
              editorKey={editorKey}
              onChange={(html) => change('body', html)}
            />
          </div>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{tx('विवरण र SEO', 'Details & SEO')}</h2>
            </div>
            <div className="panel-body meta-fields">
              {field('slug', 'URL slug')}
              {field('seoTitle', 'SEO title')}
              <label>
                SEO description
                <textarea
                  value={data.seoDescription}
                  onChange={(e) => change('seoDescription', e.target.value)}
                  maxLength={320}
                  rows={3}
                />
              </label>
              {field('tags', tx('ट्याग (अल्पविरामले छुट्याउनुहोस्)', 'Tags (comma separated)'))}
              {['NEWS', 'ARTICLE', 'SOCIAL'].includes(kind) && (
                <>
                  <label>
                    {tx('प्रकाशनको प्रकार', 'Attribution')}
                    <select
                      value={data.sourceType}
                      onChange={(e) => change('sourceType', e.target.value)}
                    >
                      <option value="OFFICIAL">{tx('आधिकारिक प्रकाशन', 'Official')}</option>
                      <option value="COVERAGE">{tx('बाह्य समाचार सन्दर्भ', 'Third-party coverage')}</option>
                    </select>
                  </label>
                  {data.sourceType === 'COVERAGE' && field('sourceUrl', tx('मूल समाचारको URL', 'Original article URL'), 'url')}
                </>
              )}
              {['INITIATIVE', 'EVENT', 'GALLERY'].includes(kind) && (
                <>
                  {field('location', tx('स्थान', 'Location'))}
                  {kind !== 'GALLERY' && (
                    <label>
                      {tx('अवस्था', 'Status')}
                      <select
                        value={data.status}
                        onChange={(e) => change('status', e.target.value)}
                      >
                        {(kind === 'INITIATIVE'
                          ? [
                              ['PROPOSED', tx('प्रस्तावित', 'Proposed')],
                              ['ONGOING', tx('जारी', 'Ongoing')],
                              ['COMPLETED', tx('सम्पन्न', 'Completed')],
                            ]
                          : [
                              ['CONFIRMED', tx('निश्चित', 'Confirmed')],
                              ['CANCELLED', tx('रद्द', 'Cancelled')],
                            ]
                        ).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="form-pair">
                    {field('startDate', tx('सुरु मिति (नेपाल समय)', 'Start (Nepal time)'), 'datetime-local')}
                    {kind !== 'GALLERY' &&
                      field('endDate', tx('समाप्ति (नेपाल समय)', 'End (Nepal time)'), 'datetime-local')}
                  </div>
                </>
              )}
              {kind === 'PAGE' && (
                <>
                  <label>
                    {tx('पृष्ठ', 'Page')}
                    <select
                      value={data.pageKey}
                      onChange={(e) => change('pageKey', e.target.value)}
                    >
                      {pageDefinitions.map((page) => (
                        <option key={page.key} value={page.key}>
                          {page.ne} / {page.en}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <h3 style={{ fontSize: 14, marginBottom: 16 }}>{tx('जीवनयात्रा', 'Timeline')}</h3>
                    {data.timeline.map((t, i) => (
                      <div
                        key={i}
                        style={{
                          padding: 16,
                          border: '1px solid var(--line)',
                          marginBottom: 16,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                        }}
                      >
                        {(
                          ['year', 'titleNe', 'titleEn', 'descriptionNe', 'descriptionEn'] as const
                        ).map((key) => (
                          <label key={key}>
                            {
                              {
                                year: tx('वर्ष', 'Year'),
                                titleNe: tx('नेपाली शीर्षक', 'Nepali title'),
                                titleEn: tx('अङ्ग्रेजी शीर्षक', 'English title'),
                                descriptionNe: tx('नेपाली विवरण', 'Nepali description'),
                                descriptionEn: tx('अङ्ग्रेजी विवरण', 'English description'),
                              }[key]
                            }
                            <input
                              value={t[key]}
                              onChange={(e) =>
                                change(
                                  'timeline',
                                  data.timeline.map((old, j) =>
                                    i === j ? { ...old, [key]: e.target.value } : old,
                                  ),
                                )
                              }
                            />
                          </label>
                        ))}
                        <label className="check-label">
                          <input
                            type="checkbox"
                            checked={t.verified}
                            onChange={(e) =>
                              change(
                                'timeline',
                                data.timeline.map((old, j) =>
                                  i === j ? { ...old, verified: e.target.checked } : old,
                                ),
                              )
                            }
                          />
                          {tx('प्रमाणित विवरण', 'Verified')}
                        </label>
                        <button
                          className="text-button"
                          onClick={() =>
                            change(
                              'timeline',
                              data.timeline.filter((_, j) => i !== j),
                            )
                          }
                        >
                          Remove entry
                        </button>
                      </div>
                    ))}
                    <button
                      className="btn btn-secondary btn-small"
                      onClick={() =>
                        change('timeline', [
                          ...data.timeline,
                          {
                            year: '',
                            titleNe: '',
                            titleEn: '',
                            descriptionNe: '',
                            descriptionEn: '',
                            verified: false,
                          },
                        ])
                      }
                    >
                      {tx('+ जीवनयात्रा थप्नुहोस्', '+ Add timeline entry')}
                    </button>
                  </div>
                </>
              )}
              {kind === 'GALLERY' && (
                <>
                  {field('videoUrl', 'Video embed URL (youtube-nocookie.com)')}
                  <label>
                    {tx('एल्बमका तस्बिरहरू', 'Album photos')}
                    <select
                      multiple
                      size={Math.min(8, Math.max(3, media.length))}
                      value={data.mediaIds}
                      onChange={(e) =>
                        change(
                          'mediaIds',
                          Array.from(e.target.selectedOptions, (o) => o.value),
                        )
                      }
                    >
                      {media.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.filename}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {['INITIATIVE', 'EVENT'].includes(kind) && (
                <label>
                  {tx('सम्बन्धित सामग्री', 'Related publications')}
                  <select
                    multiple
                    size={4}
                    value={data.relatedEntryIds}
                    onChange={(e) =>
                      change(
                        'relatedEntryIds',
                        Array.from(e.target.selectedOptions, (o) => o.value),
                      )
                    }
                  >
                    {entries
                      .filter((e) => e.id !== id)
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.title}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
          </section>
          {id && (
            <section className="admin-panel">
              <div className="panel-head">
                <h2>{tx('संस्करण इतिहास', 'Revisions')}</h2>
              </div>
              <div className="revision-list">
                {revisions
                  .filter((r) => r.locale === locale)
                  .map((r) => (
                    <details key={r.id}>
                      <summary>
                        {new Intl.DateTimeFormat('en-GB', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: 'Asia/Kathmandu',
                        }).format(new Date(r.createdAt))}{' '}
                        · v{r.version} · {r.note}
                      </summary>
                      <div className="panel-body">
                        <pre>
                          {(() => {
                            try {
                              const e = JSON.parse(r.snapshot) as FullEntry,
                                t = e.translations.find((t) => t.locale === locale);
                              return `${t?.title || ''}\n\n${t?.summary || ''}`;
                            } catch {
                              return 'Revision could not be read.';
                            }
                          })()}
                        </pre>
                        <button
                          className="btn btn-secondary btn-small"
                          onClick={() => {
                            if (
                              !window.confirm(
                                'Restore this revision as a new draft? It will need review again.',
                              )
                            )
                              return;
                            const previous = fromEntry(JSON.parse(r.snapshot), locale);
                            setData({
                              ...previous,
                              version: data.version,
                              factsChecked: false,
                              rightsChecked: false,
                              languageChecked: false,
                            });
                            generation.current++;
                            setDirty(true);
                            setEditorKey(`restore-${r.id}`);
                            setMessage(tx('पुरानो संस्करण मस्यौदामा राखियो', 'Older version restored as draft'));
                          }}
                        >
                          {tx('मस्यौदामा पुनर्स्थापना', 'Restore as draft')}
                        </button>
                      </div>
                    </details>
                  ))}
                {!revisions.length && (
                  <p className="panel-body" style={{ fontSize: 11 }}>
                    Save the first draft to start revision history.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
        <aside className="editor-side">
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{tx('प्रकाशन', 'Publishing')}</h2>
              <State state={state} />
            </div>
            <div className="panel-body">
              <p style={{ fontSize: 10 }}>
                Changes to published content stay private until approved and published again.
              </p>
              {state === 'DRAFT' || state === 'NEEDS_VERIFICATION' ? (
                <>
                  <button
                    className="btn btn-primary"
                    disabled={saving}
                    onClick={() => void transition('submit')}
                  >
                    {tx('समीक्षाका लागि पठाउनुहोस्', 'Submit for review')}
                    <ArrowUpRight size={14} />
                  </button>
                  <button
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void transition('verify')}
                  >
                    {tx('प्रमाणीकरण आवश्यक', 'Needs verification')}
                  </button>
                </>
              ) : null}
              {state === 'IN_REVIEW' && approve && (
                <>
                  <button
                    className="btn btn-primary"
                    disabled={saving}
                    onClick={() => void transition('approve')}
                  >
                    <Check size={14} />
                    {tx('स्वीकृति दिनुहोस्', 'Approve')}
                  </button>
                  <button
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void transition('reject')}
                  >
                    {tx('प्रमाणीकरणमा फर्काउनुहोस्', 'Send back for verification')}
                  </button>
                </>
              )}
              {state === 'APPROVED' && publish && (
                <>
                  <button
                    className="btn btn-primary"
                    disabled={saving}
                    onClick={() => void transition('publish')}
                  >
                    {tx('वेबसाइटमा प्रकाशित गर्नुहोस्', 'Publish to website')}
                    <ArrowUpRight size={14} />
                  </button>
                  <label>
                    {tx('प्रकाशन समय', 'Schedule (Nepal time)')}
                    <input
                      type="datetime-local"
                      value={schedule}
                      onChange={(e) => setSchedule(e.target.value)}
                    />
                  </label>
                  <button
                    className="btn btn-secondary"
                    disabled={saving || !schedule}
                    onClick={() => void transition('schedule')}
                  >
                    {tx('समय निर्धारित गर्नुहोस्', 'Schedule')}
                  </button>
                </>
              )}
              {publish && state !== 'ARCHIVED' && (
                <>
                  <button
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void transition('unpublish')}
                  >
                    {tx('प्रकाशन हटाउनुहोस्', 'Unpublish')}
                  </button>
                  <button
                    className="text-button"
                    disabled={saving}
                    onClick={() => void transition('archive')}
                  >
                    {tx('अभिलेखमा राख्नुहोस्', 'Archive')}
                  </button>
                </>
              )}
              {state === 'ARCHIVED' && (
                <button
                  className="btn btn-secondary"
                  onClick={() => void transition('restore')}
                  disabled={saving}
                >
                  {tx('मस्यौदामा फर्काउनुहोस्', 'Restore to draft')}
                </button>
              )}
              {publish && id && (
                <button
                  className="text-button"
                  disabled={saving || dirty}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        'Delete this entry and every translation from the content library? Unpublish every language first. Revision history will remain in the database.',
                      )
                    )
                      return;
                    setSaving(true);
                    setError('');
                    try {
                      const response = await fetch('/api/admin', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'content-delete', id }),
                      });
                      const result = await response.json();
                      if (!response.ok) throw new Error(result.error);
                      router.push('/admin/content');
                      router.refresh();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : 'Delete failed.');
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  {tx('सामग्री हटाउनुहोस्', 'Delete entry')}
                </button>
              )}
              {initial?.translations.find((t) => t.locale === locale)?.schedule && !message && (
                <p style={{ fontSize: 11 }}>
                  Scheduled:{' '}
                  {new Date(
                    initial.translations.find((t) => t.locale === locale)!.schedule!.scheduledFor,
                  ).toISOString()}{' '}
                  UTC
                </p>
              )}
            </div>
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{tx('सम्पादकीय जाँच', 'Editorial review')}</h2>
            </div>
            <div className="panel-body">
              <label>
                {tx('निजी प्रमाण र सन्दर्भ', 'Private references')}
                <textarea
                  value={data.references}
                  onChange={(e) => change('references', e.target.value)}
                  rows={5}
                  maxLength={15000}
                />
              </label>
              <p style={{ fontSize: 10 }}>References are visible only to the editorial team.</p>
              {(
                [
                  { key: 'factsChecked', label: tx('तथ्य र स्रोत जाँच गरिएको छ।', 'Facts and sources are checked.') },
                  { key: 'rightsChecked', label: tx('तस्बिर र प्रकाशन अनुमति छ।', 'Photo and publication rights are cleared.') },
                  { key: 'languageChecked', label: tx('यस भाषाको सामग्री समीक्षा भयो।', 'Language in this translation is reviewed.') },
                ] as const
              ).map((c) => (
                <label className="check-label" key={c.key}>
                  <input
                    type="checkbox"
                    checked={data[c.key]}
                    onChange={(e) => change(c.key, e.target.checked)}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </section>
          <section className="admin-panel">
            <div className="panel-head">
              <h2>{tx('वर्ग र प्रमुख तस्बिर', 'Category & cover image')}</h2>
            </div>
            <div className="panel-body">
              <label>
                {tx('वर्ग', 'Category')}
                <select
                  value={data.categoryId || ''}
                  onChange={(e) => change('categoryId', e.target.value || null)}
                >
                  <option value="">{tx('वर्ग छान्नुहोस्', 'Choose a category')}</option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.nameNe} / {c.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              {data.coverId && (
                <img
                  className="editor-cover"
                  src={`/api/media/${data.coverId}`}
                  width={400}
                  height={300}
                  alt="Selected cover preview"
                />
              )}
              <label>
                {tx('प्रमुख तस्बिर', 'Cover image')}
                <select
                  value={data.coverId || ''}
                  onChange={(e) => change('coverId', e.target.value || null)}
                >
                  <option value="">{tx('तस्बिर नराख्ने', 'No image')}</option>
                  {media.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.filename}
                    </option>
                  ))}
                </select>
              </label>
              <Link className="text-button" target="_blank" href="/admin/media">
                {tx('मिडिया लाइब्रेरी खोल्नुहोस्', 'Open media library')}
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
