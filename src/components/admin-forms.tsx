'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Check, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import type { Media, ContactInquiry } from '@prisma/client';
import { defaultSettings, routes, Settings } from '@/lib/config';
export async function adminRequest(body: unknown) {
  const response = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
function Feedback({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}
    </>
  );
}
export function MediaManager({
  media,
  canPublish,
}: {
  media: (Media & { usage: number })[];
  canPublish: boolean;
}) {
  const router = useRouter(),
    dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<(Media & { usage: number }) | null>(null),
    [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [pending, setPending] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setMessage('');
    setProgress(0);
    const form = new FormData();
    for (const file of files) form.append('files', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      try {
        const result = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) throw new Error(result.error);
        setMessage(
          `${result.media.length} तस्बिर सुरक्षित भयो। सार्वजनिक प्रयोगका लागि alt text र अनुमति जाँच गर्नुहोस्।`,
        );
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed.');
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError('The upload connection failed. Please try again.');
    };
    xhr.send(form);
  }
  function open(m: typeof selected) {
    setSelected(m);
    setError('');
    dialog.current?.showModal();
  }
  return (
    <>
      <div className="upload-box">
        <label className="upload-label">
          <Upload size={22} aria-hidden="true" />
          <span>तस्बिर अपलोड गर्नुहोस् / Upload photographs</span>
          <input
            type="file"
            name="files"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            disabled={progress !== null}
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <p>JPEG, PNG, WebP, AVIF · 15 MB प्रति तस्बिर · एकपटकमा १० फाइलसम्म</p>
        {progress !== null && (
          <>
            <progress
              className="upload-progress"
              value={progress}
              max={100}
              aria-label="Upload progress"
            />
            <p role="status">{progress === 100 ? 'तस्बिर प्रशोधन गर्दै…' : `${progress}% अपलोड भयो`}</p>
          </>
        )}
      </div>
      <Feedback error={dialog.current?.open ? '' : error} message={message} />
      <form className="admin-search" method="get">
        <input
          ref={search}
          aria-label="Search media"
          name="q"
          placeholder="फाइल वा alt text खोज्नुहोस्…"
          defaultValue={
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search).get('q') || ''
              : ''
          }
        />
        <button className="btn btn-secondary btn-small">खोज्नुहोस्</button>
      </form>
      {media.length ? (
        <div className="media-grid">
          {media.map((m) => (
            <article className="media-tile" key={m.id}>
              <button onClick={() => open(m)} aria-label={`Edit image: ${m.filename}`}>
                <img
                  src={`/api/media/${m.id}`}
                  width={m.width}
                  height={m.height}
                  alt={m.altNe || m.filename}
                  loading="lazy"
                />
              </button>
              <div className="media-tile-info">
                <h3>{m.filename}</h3>
                <p>
                  {m.width} × {m.height} · {Math.round(m.size / 1024)} KB · {m.usage} uses
                </p>
                <span className={`state ${m.approvedPublic ? 'state-APPROVED' : ''}`}>
                  {m.approvedPublic ? 'Public permission granted' : 'निजी / Private'}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-panel">
          <div className="admin-empty">
            <Upload size={24} />
            <h3>तस्बिरहरू यहाँ सुरक्षित राख्नुहोस्।</h3>
            <p>तस्बिर अपलोड गरेपछि विवरण र सार्वजनिक प्रयोगको अनुमति थप्नुहोस्।</p>
          </div>
        </div>
      )}
      <dialog className="admin-dialog" ref={dialog} onClose={() => setSelected(null)}>
        <div className="panel-head">
          <h2>तस्बिरको विवरण</h2>
          <button
            className="icon-button"
            onClick={() => dialog.current?.close()}
            aria-label="Close image editor"
          >
            <X size={18} />
          </button>
        </div>
        {selected && (
          <form
            className="panel-body"
            onSubmit={async (e) => {
              e.preventDefault();
              setPending(true);
              setError('');
              try {
                await adminRequest({
                  action: 'media-update',
                  media: {
                    id: selected.id,
                    altNe: selected.altNe,
                    altEn: selected.altEn,
                    captionNe: selected.captionNe,
                    captionEn: selected.captionEn,
                    credit: selected.credit,
                    approvedPublic: selected.approvedPublic,
                  },
                });
                setMessage('तस्बिरको विवरण सुरक्षित भयो।');
                dialog.current?.close();
                router.refresh();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Please try again.');
              } finally {
                setPending(false);
              }
            }}
          >
            <img
              src={`/api/media/${selected.id}`}
              width={selected.width}
              height={selected.height}
              alt={selected.altNe || selected.filename}
            />
            <div className="form-pair">
              <label>
                नेपाली alt text
                <input
                  value={selected.altNe}
                  onChange={(e) => setSelected({ ...selected, altNe: e.target.value })}
                  maxLength={500}
                />
              </label>
              <label>
                English alt text
                <input
                  value={selected.altEn}
                  onChange={(e) => setSelected({ ...selected, altEn: e.target.value })}
                  maxLength={500}
                />
              </label>
            </div>
            <label>
              नेपाली caption
              <textarea
                value={selected.captionNe}
                onChange={(e) => setSelected({ ...selected, captionNe: e.target.value })}
                maxLength={1500}
                rows={2}
              />
            </label>
            <label>
              English caption
              <textarea
                value={selected.captionEn}
                onChange={(e) => setSelected({ ...selected, captionEn: e.target.value })}
                maxLength={1500}
                rows={2}
              />
            </label>
            <label>
              तस्बिर श्रेय / Photo credit
              <input
                value={selected.credit}
                onChange={(e) => setSelected({ ...selected, credit: e.target.value })}
                maxLength={300}
              />
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                disabled={!canPublish}
                checked={selected.approvedPublic}
                onChange={(e) => setSelected({ ...selected, approvedPublic: e.target.checked })}
              />
              यो तस्बिर सार्वजनिक रूपमा प्रयोग गर्ने अनुमति छ।
            </label>
            <p style={{ fontSize: 11 }}>
              Grant permission only for approved public photographs. Private supporting documents
              must stay outside the public media library.
            </p>
            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <div className="admin-actions">
              <button type="submit" className="btn btn-primary btn-small" disabled={pending}>
                <Save size={14} />
                सुरक्षित गर्नुहोस्
              </button>
              {canPublish && (
                <button
                  className="btn btn-secondary btn-small"
                  type="button"
                  disabled={pending}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        'Permanently delete this image? Images used in content or history cannot be deleted.',
                      )
                    )
                      return;
                    setPending(true);
                    try {
                      await adminRequest({ action: 'media-delete', id: selected.id });
                      dialog.current?.close();
                      setMessage('तस्बिर हटाइयो।');
                      router.refresh();
                    } catch (e) {
                      setError(e instanceof Error ? e.message : 'Delete failed.');
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  <Trash2 size={14} />
                  हटाउनुहोस्
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
export function InquiryCard({ inquiry }: { inquiry: ContactInquiry }) {
  const router = useRouter();
  const [status, setStatus] = useState(inquiry.status),
    [notes, setNotes] = useState(inquiry.notes),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function act(action: string) {
    if (
      action === 'inquiry-delete' &&
      !window.confirm('Permanently delete this inquiry and its internal notes?')
    )
      return;
    setPending(true);
    setError('');
    try {
      await adminRequest({ action, id: inquiry.id, status, notes });
      setMessage('सुरक्षित भयो।');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <article className="inquiry-card">
      <div className="inquiry-head">
        <div>
          <h2>{inquiry.name}</h2>
          <div className="inquiry-contact">
            <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a>
            <span>{inquiry.category}</span>
            <time dateTime={new Date(inquiry.createdAt).toISOString()}>
              {new Intl.DateTimeFormat('en-GB', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'Asia/Kathmandu',
              }).format(new Date(inquiry.createdAt))}{' '}
              NPT
            </time>
          </div>
        </div>
        <span className={`state ${status === 'RESOLVED' ? 'state-APPROVED' : ''}`}>
          {status.replaceAll('_', ' ')}
        </span>
      </div>
      <p className="inquiry-body">{inquiry.message}</p>
      <details>
        <summary>आन्तरिक टिप्पणी / Internal notes</summary>
        <label>
          <span className="sr-only">Internal notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={10000}
          />
        </label>
      </details>
      <div className="inquiry-actions">
        <label>
          <span className="sr-only">Inquiry status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="NEW">नयाँ / New</option>
            <option value="IN_PROGRESS">प्रक्रियामा / In progress</option>
            <option value="RESOLVED">समाधान / Resolved</option>
          </select>
        </label>
        <button
          className="btn btn-primary btn-small"
          disabled={pending}
          onClick={() => void act('inquiry-update')}
        >
          सुरक्षित गर्नुहोस्
        </button>
        <button
          className="text-button"
          disabled={pending}
          onClick={() => void act('inquiry-delete')}
        >
          <Trash2 size={14} />
          हटाउनुहोस्
        </button>
      </div>
      <Feedback error={error} message={message} />
    </article>
  );
}
type Nav = { path: string; labelNe: string; labelEn: string; visible: boolean };
export function SettingsForm({
  initial,
  navigation,
  media,
  entries,
}: {
  initial: Settings;
  navigation: Nav[];
  media: Media[];
  entries: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [data, setData] = useState({ ...defaultSettings, ...initial }),
    [nav, setNav] = useState(navigation),
    [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  function field(key: keyof Settings, label: string, type = 'text') {
    return (
      <label>
        {label}
        <input
          type={type}
          value={String(data[key])}
          onChange={(e) =>
            setData({ ...data, [key]: type === 'number' ? Number(e.target.value) : e.target.value })
          }
        />
      </label>
    );
  }
  async function save(publish: boolean) {
    if (
      publish &&
      !window.confirm(
        'Publish these identity, contact, navigation and homepage settings to the public website?',
      )
    )
      return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      await adminRequest({ action: 'settings', settings: data, navigation: nav, publish });
      setMessage(publish ? 'सेटिङ वेबसाइटमा प्रकाशित भयो।' : 'सेटिङ मस्यौदा सुरक्षित भयो।');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setPending(false);
    }
  }
  function move(index: number, by: number) {
    const sections = [...data.sections];
    [sections[index], sections[index + by]] = [sections[index + by], sections[index]];
    setData({ ...data, sections });
  }
  return (
    <>
      <Feedback error={error} message={message} />
      <div className="settings-grid">
        <section className="admin-panel">
          <div className="panel-head">
            <h2>पहिचान / Identity</h2>
          </div>
          <div className="panel-body">
            {field('nameNe', 'नेपाली नाम')}
            {field('nameEn', 'English name')}
            {field('introNe', 'गृहपृष्ठको नेपाली परिचय')}
            {field('introEn', 'Home introduction in English')}
            {(['portraitId', 'profilePortraitId', 'logoId'] as const).map((key) => (
              <label key={key}>
                {key === 'portraitId'
                  ? 'गृहपृष्ठ portrait / Homepage portrait'
                  : key === 'profilePortraitId'
                    ? 'परिचय portrait / Profile portrait'
                    : 'Logo'}
                <select
                  value={data[key]}
                  onChange={(e) => setData({ ...data, [key]: e.target.value })}
                >
                  <option value="">
                    {key === 'profilePortraitId'
                      ? 'गृहपृष्ठको तस्बिर प्रयोग गर्ने / Use homepage portrait'
                      : 'नराख्ने / None'}
                  </option>
                  {media.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.filename}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Heading typography
              <select
                value={data.headingFont}
                onChange={(e) => setData({ ...data, headingFont: e.target.value })}
              >
                <option value="serif">Noto Serif Devanagari</option>
                <option value="sans">Noto Sans Devanagari</option>
              </select>
            </label>
            {field('primaryColor', 'ब्रान्ड रङ / Brand color', 'color')}
            <p style={{ fontSize: 11 }}>
              Choose a dark brand color with at least 4.5:1 contrast against white.
            </p>
          </div>
        </section>
        <section className="admin-panel">
          <div className="panel-head">
            <h2>आधिकारिक सम्पर्क / Contact</h2>
          </div>
          <div className="panel-body">
            {field('contactNe', 'प्रमाणित नेपाली ठेगाना')}
            {field('contactEn', 'Verified address in English')}
            {field('email', 'Public email', 'email')}
            {field('phone', 'Verified telephone')}
            <p style={{ fontSize: 11 }}>Publish only approved official contact channels.</p>
            <h3 style={{ fontSize: 13 }}>Social links</h3>
            {data.social.map((social, i) => (
              <div className="form-pair" key={i}>
                <label>
                  Label
                  <input
                    value={social.label}
                    onChange={(e) =>
                      setData({
                        ...data,
                        social: data.social.map((s, j) =>
                          i === j ? { ...s, label: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  HTTPS URL
                  <input
                    type="url"
                    value={social.url}
                    onChange={(e) =>
                      setData({
                        ...data,
                        social: data.social.map((s, j) =>
                          i === j ? { ...s, url: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  className="text-button"
                  onClick={() =>
                    setData({ ...data, social: data.social.filter((_, j) => i !== j) })
                  }
                >
                  Remove link
                </button>
              </div>
            ))}
            <button
              className="btn btn-secondary btn-small"
              onClick={() => setData({ ...data, social: [...data.social, { label: '', url: '' }] })}
            >
              <Plus size={14} />
              Social link थप्नुहोस्
            </button>
          </div>
        </section>
        <section className="admin-panel">
          <div className="panel-head">
            <h2>गृहपृष्ठ संरचना / Homepage</h2>
          </div>
          <div className="panel-body">
            <p style={{ fontSize: 11 }}>
              Reorder or hide sections. Empty publication sections stay hidden automatically.
            </p>
            <label>
              गृहपृष्ठका तस्बिरहरू / Homepage photographs
              <select
                multiple
                size={5}
                value={data.homepageMediaIds}
                onChange={(e) =>
                  setData({
                    ...data,
                    homepageMediaIds: Array.from(e.target.selectedOptions, (o) => o.value),
                  })
                }
              >
                {media.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.filename}
                  </option>
                ))}
              </select>
            </label>
            {data.sections.map((id, i) => (
              <div key={id} className="settings-section-row">
                <span>{routes.find((r) => r.path === id)?.ne || id}</span>
                <div className="admin-actions">
                  <button
                    className="icon-button"
                    disabled={i === 0}
                    aria-label={`Move ${id} up`}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className="icon-button"
                    disabled={i === data.sections.length - 1}
                    aria-label={`Move ${id} down`}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Hide ${id}`}
                    onClick={() =>
                      setData({ ...data, sections: data.sections.filter((s) => s !== id) })
                    }
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
            <label>
              खण्ड थप्नुहोस् / Add section
              <select
                value=""
                onChange={(e) =>
                  e.target.value &&
                  setData({ ...data, sections: [...data.sections, e.target.value] })
                }
              >
                <option value="">छान्नुहोस्…</option>
                {routes
                  .filter((r) => r.kind && !data.sections.includes(r.path))
                  .map((r) => (
                    <option value={r.path} key={r.path}>
                      {r.ne} / {r.en}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              विशेष सामग्री / Featured content
              <select
                multiple
                size={5}
                value={data.featuredIds}
                onChange={(e) =>
                  setData({
                    ...data,
                    featuredIds: Array.from(e.target.selectedOptions, (o) => o.value),
                  })
                }
              >
                {entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            </label>
            <p style={{ fontSize: 11 }}>
              Edit full biography, homepage introduction and privacy pages in Content → Pages.
            </p>
          </div>
        </section>
        <section className="admin-panel">
          <div className="panel-head">
            <h2>नेभिगेसन / Navigation</h2>
          </div>
          <div className="panel-body">
            {nav.map((n, i) => (
              <div
                key={n.path}
                style={{ borderBottom: '1px solid var(--line)', paddingBottom: 16 }}
              >
                <label className="check-label" style={{ marginBottom: 12 }}>
                  <input
                    type="checkbox"
                    checked={n.visible}
                    onChange={(e) =>
                      setNav(
                        nav.map((old, j) =>
                          i === j ? { ...old, visible: e.target.checked } : old,
                        ),
                      )
                    }
                  />
                  {n.path}
                </label>
                <div className="form-pair">
                  <label>
                    नेपाली
                    <input
                      value={n.labelNe}
                      onChange={(e) =>
                        setNav(
                          nav.map((old, j) =>
                            i === j ? { ...old, labelNe: e.target.value } : old,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    English
                    <input
                      value={n.labelEn}
                      onChange={(e) =>
                        setNav(
                          nav.map((old, j) =>
                            i === j ? { ...old, labelEn: e.target.value } : old,
                          ),
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-panel">
          <div className="panel-head">
            <h2>SEO र फुटर</h2>
          </div>
          <div className="panel-body">
            {field('seoNe', 'Default SEO description — नेपाली')}
            {field('seoEn', 'Default SEO description — English')}
            {field('footerNe', 'नेपाली फुटर')}
            {field('footerEn', 'English footer')}
          </div>
        </section>
        <section className="admin-panel">
          <div className="panel-head">
            <h2>भाषा र गोपनीयता</h2>
          </div>
          <div className="panel-body">
            {['ne', 'en'].map((locale) => (
              <label key={locale} className="check-label">
                <input
                  type="checkbox"
                  checked={data.enabledLanguages.includes(locale)}
                  onChange={(e) =>
                    setData({
                      ...data,
                      enabledLanguages: e.target.checked
                        ? [...data.enabledLanguages, locale]
                        : data.enabledLanguages.filter((l) => l !== locale),
                    })
                  }
                />
                {locale === 'ne' ? 'नेपाली (primary)' : 'English (secondary)'}
              </label>
            ))}
            {field('retentionDays', 'सन्देश राख्ने दिन / Inquiry retention (7–730)', 'number')}
            <p style={{ fontSize: 11 }}>
              The scheduled maintenance job permanently removes older inquiries. Use the Inbox
              retention action to run it manually.
            </p>
          </div>
        </section>
      </div>
      <div className="settings-sticky-actions">
        <button className="btn btn-secondary" onClick={() => void save(false)} disabled={pending}>
          <Save size={15} />
          मस्यौदा सुरक्षित
        </button>
        <button className="btn btn-primary" onClick={() => void save(true)} disabled={pending}>
          <Check size={15} />
          सेटिङ प्रकाशित गर्नुहोस्
        </button>
      </div>
    </>
  );
}
export function UsersManager({
  users,
  currentId,
}: {
  users: { id: string; name: string; email: string; roleName: string; disabled: boolean }[];
  currentId: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function update(user: (typeof users)[number]) {
    if (!window.confirm('Update this user’s access? Existing sessions will be revoked.')) return;
    setPending(true);
    try {
      await adminRequest({
        action: 'user-update',
        user: { id: user.id, roleName: user.roleName, disabled: user.disabled },
      });
      setMessage('खाताको पहुँच अद्यावधिक भयो।');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Feedback error={error} message={message} />
      <div className="admin-panel">
        {users.map((u) => (
          <UserRow
            key={`${u.id}-${u.roleName}-${u.disabled}`}
            user={u}
            currentId={currentId}
            pending={pending}
            update={update}
          />
        ))}
      </div>
      <section className="admin-panel">
        <div className="panel-head">
          <h2>नयाँ प्रयोगकर्ता</h2>
        </div>
        <form
          className="panel-body account-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            setPending(true);
            setError('');
            try {
              await adminRequest({
                action: 'user-create',
                user: Object.fromEntries(new FormData(form)),
              });
              form.reset();
              setMessage('नयाँ खाता सिर्जना भयो।');
              router.refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Please try again.');
            } finally {
              setPending(false);
            }
          }}
        >
          <label>
            नाम
            <input name="name" required maxLength={100} />
          </label>
          <label>
            इमेल
            <input name="email" type="email" required spellCheck={false} autoComplete="off" />
          </label>
          <label>
            भूमिका
            <select name="roleName">
              <option value="EDITOR">Editor</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </label>
          <label>
            नयाँ पासवर्ड (14–72 characters)
            <input
              name="password"
              type="password"
              minLength={14}
              maxLength={72}
              required
              autoComplete="new-password"
            />
          </label>
          <p style={{ fontSize: 11 }}>
            Share credentials through an approved secure channel. Editors can draft and upload;
            Admins can review, publish and manage settings; Super Admins can also manage accounts.
          </p>
          <button className="btn btn-primary btn-small" type="submit" disabled={pending}>
            खाता सिर्जना गर्नुहोस्
          </button>
        </form>
      </section>
    </>
  );
}
function UserRow({
  user,
  currentId,
  pending,
  update,
}: {
  user: { id: string; name: string; email: string; roleName: string; disabled: boolean };
  currentId: string;
  pending: boolean;
  update: (user: {
    id: string;
    name: string;
    email: string;
    roleName: string;
    disabled: boolean;
  }) => void;
}) {
  const [value, setValue] = useState(user);
  return (
    <div className="admin-row">
      <div>
        <h3>
          {user.name}
          {user.id === currentId ? ' (you)' : ''}
        </h3>
        <p>{user.email}</p>
        <div className="inquiry-actions" style={{ marginTop: 12 }}>
          <label>
            <span className="sr-only">Role for {user.name}</span>
            <select
              disabled={user.id === currentId}
              value={value.roleName}
              onChange={(e) => setValue({ ...value, roleName: e.target.value })}
            >
              <option value="EDITOR">Editor</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </label>
          <label className="check-label">
            <input
              disabled={user.id === currentId}
              type="checkbox"
              checked={value.disabled}
              onChange={(e) => setValue({ ...value, disabled: e.target.checked })}
            />
            Disabled
          </label>
          {user.id !== currentId && (
            <button
              className="btn btn-secondary btn-small"
              disabled={pending}
              onClick={() => update(value)}
            >
              Save access
            </button>
          )}
        </div>
      </div>
      <span className={`state ${user.disabled ? '' : 'state-APPROVED'}`}>
        {user.disabled ? 'Disabled' : 'Active'}
      </span>
    </div>
  );
}
export function AccountForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  return (
    <form
      className="account-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError('');
        try {
          const response = await fetch('/api/auth/password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          router.push('/admin/login');
          router.refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Please try again.');
        } finally {
          setPending(false);
        }
      }}
    >
      <label>
        हालको पासवर्ड
        <input
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          maxLength={72}
        />
      </label>
      <label>
        नयाँ पासवर्ड (14–72 characters)
        <input
          name="password"
          type="password"
          required
          minLength={14}
          maxLength={72}
          autoComplete="new-password"
        />
      </label>
      <p style={{ fontSize: 12 }}>Changing your password signs out every active session.</p>
      <Feedback error={error} message="" />
      <button className="btn btn-primary btn-small" type="submit" disabled={pending}>
        पासवर्ड परिवर्तन गर्नुहोस्
      </button>
    </form>
  );
}
export function RetentionButton() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  return (
    <>
      <button
        className="btn btn-secondary btn-small"
        onClick={async () => {
          if (
            !window.confirm(
              'Permanently delete inquiries older than the configured retention period?',
            )
          )
            return;
          try {
            const result = await adminRequest({ action: 'retention' });
            setMessage(`${result.count} old inquiries removed.`);
            router.refresh();
          } catch (e) {
            setMessage(e instanceof Error ? e.message : 'Please try again.');
          }
        }}
      >
        Retention लागू गर्नुहोस्
      </button>
      <span role="status" style={{ fontSize: 11 }}>
        {message}
      </span>
    </>
  );
}
export function CategoryForm() {
  const router = useRouter();
  const [error, setError] = useState(''),
    [message, setMessage] = useState('');
  return (
    <form
      className="panel-body account-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        try {
          await adminRequest({
            action: 'category',
            category: Object.fromEntries(new FormData(form)),
          });
          setMessage('वर्ग सुरक्षित भयो।');
          form.reset();
          router.refresh();
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Please try again.');
        }
      }}
    >
      <label>
        Slug
        <input name="slug" required pattern="[a-z0-9-]+" />
      </label>
      <label>
        नेपाली नाम
        <input name="nameNe" required />
      </label>
      <label>
        English name
        <input name="nameEn" required />
      </label>
      <Feedback error={error} message={message} />
      <button className="btn btn-primary btn-small">वर्ग सुरक्षित गर्नुहोस्</button>
    </form>
  );
}
