'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  CircleAlert,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Heading,
  ImagePlus,
  Images,
  LayoutGrid,
  ListFilter,
  ListOrdered,
  Lock,
  Mail,
  Megaphone,
  Monitor,
  MoreHorizontal,
  Newspaper,
  PanelsLeftRight,
  Plus,
  Quote,
  RotateCcw,
  Rocket,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import {
  addableTypes,
  Block,
  BlockItem,
  blockDefs,
  BlockType,
  fieldLabels,
  FieldKey,
  ItemField,
  kindLabels,
  L,
  linkSuggestions,
  newBlock,
  newId,
  newItem,
  pick,
  postKinds,
} from '@/lib/blocks';
import { RichEditor } from './rich-editor';
import { useT } from './admin-lang';
import { adminRequest } from './admin-forms';

type Lang = 'ne' | 'en';
type MediaRow = {
  id: string;
  filename: string;
  width: number;
  height: number;
  altNe: string;
  altEn: string;
  captionNe: string;
  captionEn: string;
  credit: string;
  approvedPublic: boolean;
};
type PageRef = { key: string; ne: string; en: string; path: string };
type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

const icons: Record<string, typeof Sparkles> = {
  Sparkles,
  Heading,
  AlignLeft,
  PanelsLeftRight,
  UserRound,
  LayoutGrid,
  Images,
  Newspaper,
  ListOrdered,
  Quote,
  Megaphone,
  Compass,
  ListFilter,
  Mail,
};
const BlockIcon = ({ type, size = 16 }: { type: BlockType; size?: number }) => {
  const Icon = icons[blockDefs[type].icon] || LayoutGrid;
  return <Icon size={size} aria-hidden="true" />;
};

const textFields: FieldKey[] = ['eyebrow', 'heading', 'subheading', 'text'];
const lFields: (keyof Block)[] = ['eyebrow', 'heading', 'subheading', 'text', 'body'];
const stripHtml = (v: string) => v.replace(/<[^>]*>/g, '').trim();

/** Languages with text in one language but not the other. */
function missingLangs(block: Block): Lang[] {
  const fields = blockDefs[block.type].fields;
  const missing = new Set<Lang>();
  const check = (v: L, isHtml = false) => {
    const ne = isHtml ? stripHtml(v.ne) : v.ne.trim(),
      en = isHtml ? stripHtml(v.en) : v.en.trim();
    if (ne && !en) missing.add('en');
    if (en && !ne) missing.add('ne');
  };
  for (const f of lFields) if (fields.includes(f as FieldKey)) check(block[f] as L, f === 'body');
  if (fields.includes('buttons')) block.buttons.forEach((b) => check(b.label));
  if (fields.includes('items'))
    block.items.forEach((i) => {
      check(i.title);
      check(i.text);
    });
  return [...missing];
}

function blockTitle(block: Block, lang: Lang) {
  return (
    pick(block.heading, lang) ||
    stripHtml(pick(block.text, lang)).slice(0, 60) ||
    stripHtml(pick(block.body, lang)).slice(0, 60) ||
    ''
  );
}

function cloneBlock(block: Block): Block {
  return {
    ...structuredClone(block),
    id: newId(),
    items: block.items.map((i) => ({ ...structuredClone(i), id: newId() })),
  };
}

export function PageBuilder({
  pageKey,
  pages,
  initialBlocks,
  initialMedia,
  canPublish,
  canEditMedia,
  initialStatus,
}: {
  pageKey: string;
  pages: PageRef[];
  initialBlocks: Block[];
  initialMedia: MediaRow[];
  canPublish: boolean;
  canEditMedia: boolean;
  initialStatus: { live: boolean; changed: boolean; everSaved: boolean };
}) {
  const t = useT();
  const router = useRouter();
  const page = pages.find((p) => p.key === pageKey)!;
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [selectedId, setSelectedId] = useState<string | null>(initialBlocks[0]?.id || null);
  const [lang, setLang] = useState<Lang>('ne');
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [status, setStatus] = useState(initialStatus);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [media, setMedia] = useState<MediaRow[]>(initialMedia);
  const [adding, setAdding] = useState<{ index: number } | null>(null);
  const [picker, setPicker] = useState<{
    multiple: boolean;
    selected: string[];
    onDone: (ids: string[]) => void;
  } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const frame = useRef<HTMLIFrameElement>(null);
  const scrollY = useRef(0);
  const latest = useRef(blocks);
  const lastSaved = useRef(JSON.stringify(initialBlocks));
  const tRef = useRef(t);
  tRef.current = t;
  const inFlight = useRef<Promise<void> | null>(null);
  const queued = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [wrapSize, setWrapSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setWrapSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Render the preview at the real device width and scale it down to fit the pane.
  const deviceWidth = device === 'desktop' ? 1366 : device === 'tablet' ? 820 : 390;
  const scale = wrapSize.w ? Math.min(1, wrapSize.w / deviceWidth) : 1;

  const selected = blocks.find((b) => b.id === selectedId) || null;

  // ---------- Preview ----------
  const reloadPreview = useCallback(() => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    try {
      scrollY.current = win.scrollY;
      win.location.reload();
    } catch {
      if (frame.current) frame.current.src = frame.current.src;
    }
  }, []);
  const focusPreview = useCallback((id: string | null, scroll: boolean) => {
    frame.current?.contentWindow?.postMessage({ type: 'pb-focus', id, scroll }, window.location.origin);
  }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === 'pb-select' && typeof e.data.id === 'string') {
        setSelectedId(e.data.id);
        requestAnimationFrame(() =>
          listRef.current
            ?.querySelector(`[data-item="${CSS.escape(e.data.id)}"]`)
            ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        );
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // ---------- Saving ----------
  const save = useCallback(async (): Promise<void> => {
    if (inFlight.current) {
      queued.current = true;
      return inFlight.current;
    }
    setSaveState('saving');
    const run = (async () => {
      const json = JSON.stringify(latest.current);
      try {
        const result = await adminRequest({ action: 'layout-save', key: pageKey, blocks: latest.current });
        lastSaved.current = json;
        setStatus((s) => ({ ...s, changed: result.changed, everSaved: true }));
        setSaveState(JSON.stringify(latest.current) === json ? 'saved' : 'dirty');
        reloadPreview();
      } catch (e) {
        setSaveState('error');
        setNotice({
          kind: 'error',
          text: e instanceof Error ? e.message : tRef.current('सुरक्षित भएन।', 'Could not save.'),
        });
      } finally {
        inFlight.current = null;
        if (queued.current) {
          queued.current = false;
          await save();
        }
      }
    })();
    inFlight.current = run;
    return run;
  }, [pageKey, reloadPreview]);

  // Autosave the draft shortly after the last change.
  useEffect(() => {
    latest.current = blocks;
    if (JSON.stringify(blocks) === lastSaved.current) return;
    setSaveState('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 900);
  }, [blocks, save]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saveState === 'dirty' || saveState === 'saving') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    if (saveState === 'dirty' || saveState === 'error') await save();
    else if (inFlight.current) await inFlight.current;
  }

  async function publish() {
    setPublishing(true);
    setNotice(null);
    try {
      await flush();
      await adminRequest({ action: 'layout-publish', key: pageKey, blocks: latest.current });
      lastSaved.current = JSON.stringify(latest.current);
      reloadPreview();
      setStatus({ live: true, changed: false, everSaved: true });
      setSaveState('saved');
      setNotice({ kind: 'ok', text: t('पृष्ठ प्रकाशित भयो। आगन्तुकले अब यही देख्छन्।', 'Published. Visitors now see this version.') });
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Publish failed.' });
    } finally {
      setPublishing(false);
    }
  }

  async function reset(mode: 'discard' | 'default') {
    const question =
      mode === 'discard'
        ? t('अप्रकाशित सबै परिवर्तन हटाएर प्रकाशित संस्करणमा फर्कने?', 'Throw away all unpublished changes and go back to the published version?')
        : t('पृष्ठलाई मूल ढाँचामा फर्काउने? (प्रकाशन नगरेसम्म आगन्तुकलाई असर गर्दैन)', 'Rebuild this page from the original layout? (Visitors are not affected until you publish.)');
    setMenuOpen(false);
    if (!window.confirm(question)) return;
    if (timer.current) clearTimeout(timer.current);
    try {
      const result = await adminRequest({ action: 'layout-reset', key: pageKey, mode });
      lastSaved.current = JSON.stringify(result.blocks);
      setBlocks(result.blocks);
      setSelectedId(result.blocks[0]?.id || null);
      setSaveState('saved');
      setStatus((s) =>
        mode === 'discard' ? { ...s, changed: false } : { ...s, changed: true, everSaved: true },
      );
      setNotice({ kind: 'ok', text: t('पृष्ठ फर्काइयो।', 'Page restored.') });
      reloadPreview();
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Failed.' });
    }
  }

  // ---------- Block operations ----------
  const update = useCallback((id: string, patch: Partial<Block>) => {
    setBlocks((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);
  function setL(id: string, key: keyof Block, value: string) {
    setBlocks((list) =>
      list.map((b) => (b.id === id ? { ...b, [key]: { ...(b[key] as L), [lang]: value } } : b)),
    );
  }
  function move(id: string, delta: number) {
    setBlocks((list) => {
      const i = list.findIndex((b) => b.id === id),
        j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    requestAnimationFrame(() => focusPreview(id, true));
  }
  function moveTo(id: string, targetId: string) {
    if (id === targetId) return;
    setBlocks((list) => {
      const from = list.findIndex((b) => b.id === id),
        to = list.findIndex((b) => b.id === targetId);
      if (from < 0 || to < 0) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }
  function duplicate(id: string) {
    setBlocks((list) => {
      const i = list.findIndex((b) => b.id === id);
      if (i < 0 || blockDefs[list[i].type].locked) return list;
      const copy = cloneBlock(list[i]);
      setSelectedId(copy.id);
      return [...list.slice(0, i + 1), copy, ...list.slice(i + 1)];
    });
  }
  function remove(id: string) {
    const block = blocks.find((b) => b.id === id);
    if (!block || blockDefs[block.type].locked) return;
    if (!window.confirm(t('यो खण्ड हटाउने?', 'Delete this section?'))) return;
    const i = blocks.findIndex((b) => b.id === id);
    const next = blocks.filter((b) => b.id !== id);
    setBlocks(next);
    setSelectedId(next[Math.min(i, next.length - 1)]?.id || null);
  }
  function add(type: BlockType, index: number) {
    const block = newBlock(type);
    setBlocks((list) => [...list.slice(0, index), block, ...list.slice(index)]);
    setSelectedId(block.id);
    setAdding(null);
    setTimeout(() => focusPreview(block.id, true), 1600);
  }

  useEffect(() => {
    focusPreview(selectedId, true);
  }, [selectedId, focusPreview]);

  const statusLabel =
    saveState === 'saving'
      ? t('सुरक्षित गर्दै…', 'Saving…')
      : saveState === 'dirty'
        ? t('परिवर्तन भयो', 'Editing…')
        : saveState === 'error'
          ? t('सुरक्षित भएन', 'Not saved')
          : t('मस्यौदा सुरक्षित', 'Draft saved');
  const pubLabel = !status.everSaved
    ? t('मूल रूप', 'Original layout')
    : status.changed
      ? t('अप्रकाशित परिवर्तन छन्', 'Unpublished changes')
      : t('सबै प्रकाशित', 'Up to date');
  const previewSrc = `/preview/${pageKey}?locale=${lang}`;

  return (
    <div className="pb-editor">
      {/* ---------- Toolbar ---------- */}
      <header className="pb-toolbar">
        <div className="pb-toolbar-group">
          <Link href="/admin/pages" className="icon-button" aria-label={t('सबै पृष्ठ', 'All pages')}>
            <ArrowLeft size={17} />
          </Link>
          <label className="pb-page-select">
            <span className="sr-only">{t('पृष्ठ छान्नुहोस्', 'Choose page')}</span>
            <select
              value={pageKey}
              onChange={async (e) => {
                await flush();
                router.push(`/admin/pages/${e.target.value}`);
              }}
            >
              {pages.map((p) => (
                <option key={p.key} value={p.key}>
                  {t(p.ne, p.en)}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <span className={`pb-chip ${status.changed ? 'pb-chip-warn' : 'pb-chip-ok'}`}>{pubLabel}</span>
        </div>
        <div className="pb-toolbar-group pb-toolbar-center">
          <div className="pb-seg" role="group" aria-label={t('सामग्रीको भाषा', 'Content language')}>
            <span className="pb-seg-label">{t('सामग्री', 'Content')}</span>
            <button type="button" aria-pressed={lang === 'ne'} onClick={() => setLang('ne')}>
              नेपाली
            </button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              English
            </button>
          </div>
          <div className="pb-seg pb-devices" role="group" aria-label={t('स्क्रिन आकार', 'Screen size')}>
            {(
              [
                ['desktop', Monitor, t('डेस्कटप', 'Desktop')],
                ['tablet', Tablet, t('ट्याब्लेट', 'Tablet')],
                ['mobile', Smartphone, t('मोबाइल', 'Mobile')],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={device === value}
                onClick={() => setDevice(value)}
              >
                <Icon size={15} />
              </button>
            ))}
          </div>
        </div>
        <div className="pb-toolbar-group pb-toolbar-end">
          <span className={`pb-save pb-save-${saveState}`} role="status">
            {saveState === 'saved' ? <Check size={14} /> : saveState === 'error' ? <CircleAlert size={14} /> : <span className="pb-dot" />}
            {statusLabel}
          </span>
          <button type="button" className="btn btn-secondary btn-small pb-preview-toggle" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} />
            {t('पूर्वावलोकन', 'Preview')}
          </button>
          <div className="pb-menu">
            <button
              type="button"
              className="icon-button"
              aria-label={t('थप विकल्प', 'More options')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreHorizontal size={18} />
            </button>
            {menuOpen && (
              <div className="pb-menu-list" role="menu">
                <a role="menuitem" href={previewSrc} target="_blank" onClick={() => setMenuOpen(false)}>
                  <ExternalLink size={14} />
                  {t('मस्यौदा नयाँ ट्याबमा', 'Open draft in new tab')}
                </a>
                <a role="menuitem" href={`/${lang}/${page.path}`} target="_blank" onClick={() => setMenuOpen(false)}>
                  <Eye size={14} />
                  {t('प्रकाशित पृष्ठ हेर्नुहोस्', 'View live page')}
                </a>
                <button role="menuitem" type="button" disabled={!status.changed} onClick={() => reset('discard')}>
                  <RotateCcw size={14} />
                  {t('अप्रकाशित परिवर्तन हटाउनुहोस्', 'Discard unpublished changes')}
                </button>
                <button role="menuitem" type="button" onClick={() => reset('default')}>
                  <RotateCcw size={14} />
                  {t('मूल ढाँचामा फर्काउनुहोस्', 'Reset to original layout')}
                </button>
              </div>
            )}
          </div>
          {canPublish ? (
            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={publishing || (!status.changed && saveState === 'saved' && status.live)}
              onClick={publish}
            >
              <Rocket size={14} />
              {publishing ? t('प्रकाशन हुँदै…', 'Publishing…') : t('प्रकाशन गर्नुहोस्', 'Publish')}
            </button>
          ) : (
            <span className="pb-chip">{t('प्रकाशकले प्रकाशन गर्नेछन्', 'A publisher will publish')}</span>
          )}
        </div>
      </header>
      {notice && (
        <div className={`pb-notice pb-notice-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.kind === 'ok' ? <Check size={15} /> : <CircleAlert size={15} />}
          <span>{notice.text}</span>
          <button type="button" aria-label={t('बन्द', 'Close')} onClick={() => setNotice(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="pb-body">
        {/* ---------- Section list ---------- */}
        <aside className="pb-outline" aria-label={t('खण्डहरू', 'Sections')}>
          <div className="pb-pane-head">
            <h2>{t('खण्डहरू', 'Sections')}</h2>
            <span>{blocks.length}</span>
          </div>
          <div className="pb-outline-list" ref={listRef}>
            {blocks.map((b, i) => {
              const def = blockDefs[b.type];
              const missing = missingLangs(b);
              return (
                <div key={b.id}>
                  <div
                    data-item={b.id}
                    className={`pb-outline-item ${b.id === selectedId ? 'is-selected' : ''} ${b.hidden ? 'is-hidden' : ''} ${dragId === b.id ? 'is-dragging' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      setDragId(b.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragId && dragId !== b.id) moveTo(dragId, b.id);
                    }}
                    onDragEnd={() => setDragId(null)}
                  >
                    <GripVertical className="pb-grip" size={15} aria-hidden="true" />
                    <button type="button" className="pb-outline-main" onClick={() => setSelectedId(b.id)}>
                      <span className="pb-outline-icon">
                        <BlockIcon type={b.type} />
                      </span>
                      <span className="pb-outline-text">
                        <strong>{t(def.ne, def.en)}</strong>
                        <small>{blockTitle(b, lang) || '—'}</small>
                      </span>
                    </button>
                    <span className="pb-outline-meta">
                      {missing.length > 0 && (
                        <span className="pb-missing" title={t('अनुवाद बाँकी', 'Translation missing')}>
                          {missing.map((m) => m.toUpperCase()).join('/')}
                        </span>
                      )}
                      {def.locked ? (
                        <Lock size={13} aria-label={t('आवश्यक खण्ड', 'Required section')} />
                      ) : (
                        <button
                          type="button"
                          className="pb-mini"
                          aria-label={b.hidden ? t('देखाउनुहोस्', 'Show') : t('लुकाउनुहोस्', 'Hide')}
                          title={b.hidden ? t('देखाउनुहोस्', 'Show') : t('लुकाउनुहोस्', 'Hide')}
                          onClick={() => update(b.id, { hidden: !b.hidden })}
                        >
                          {b.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="pb-insert"
                    onClick={() => setAdding({ index: i + 1 })}
                    aria-label={t('यहाँ खण्ड थप्नुहोस्', 'Add section here')}
                  >
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
          </div>
          <button type="button" className="btn btn-primary pb-add" onClick={() => setAdding({ index: blocks.length })}>
            <Plus size={15} />
            {t('नयाँ खण्ड थप्नुहोस्', 'Add a section')}
          </button>
        </aside>

        {/* ---------- Section editor ---------- */}
        <section className="pb-inspector" aria-label={t('खण्ड सम्पादन', 'Edit section')}>
          {selected ? (
            <BlockEditor
              key={selected.id}
              block={selected}
              index={blocks.indexOf(selected)}
              total={blocks.length}
              lang={lang}
              setLang={setLang}
              media={media}
              onChange={(patch) => update(selected.id, patch)}
              onText={(key, value) => setL(selected.id, key, value)}
              onMove={(d) => move(selected.id, d)}
              onDuplicate={() => duplicate(selected.id)}
              onRemove={() => remove(selected.id)}
              openPicker={(multiple, current, onDone) => setPicker({ multiple, selected: current, onDone })}
            />
          ) : (
            <div className="pb-empty-inspector">
              <LayoutGrid size={28} />
              <p>{t('सम्पादन गर्न बायाँबाट वा पूर्वावलोकनमा खण्ड छान्नुहोस्।', 'Pick a section on the left or click it in the preview to edit it.')}</p>
            </div>
          )}
        </section>

        {/* ---------- Live preview ---------- */}
        <section className={`pb-preview ${previewOpen ? 'is-open' : ''}`} aria-label={t('प्रत्यक्ष पूर्वावलोकन', 'Live preview')}>
          <div className="pb-preview-bar">
            <span>
              <span className="pb-live-dot" />
              {t('प्रत्यक्ष पूर्वावलोकन', 'Live preview')} · {lang === 'ne' ? 'नेपाली' : 'English'}
            </span>
            <small>
              {deviceWidth}px{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''} ·{' '}
              {t('खण्डमा क्लिक गरेर सम्पादन गर्नुहोस्', 'Click a section to edit it')}
            </small>
            <button type="button" className="icon-button pb-preview-close" onClick={() => setPreviewOpen(false)} aria-label={t('बन्द', 'Close')}>
              <X size={17} />
            </button>
          </div>
          <div className={`pb-frame-wrap pb-device-${device}`} ref={wrapRef}>
            <iframe
              ref={frame}
              style={{
                width: deviceWidth,
                height: wrapSize.h ? wrapSize.h / scale : '100%',
                transform: `scale(${scale})`,
              }}
              src={previewSrc}
              title={t('पृष्ठ पूर्वावलोकन', 'Page preview')}
              onLoad={() => {
                const win = frame.current?.contentWindow;
                if (win && scrollY.current) win.scrollTo(0, scrollY.current);
                focusPreview(selectedId, false);
              }}
            />
          </div>
        </section>
      </div>

      {adding && <AddSectionDialog onClose={() => setAdding(null)} onPick={(type) => add(type, adding.index)} />}
      {picker && (
        <MediaPicker
          media={media}
          setMedia={setMedia}
          multiple={picker.multiple}
          initial={picker.selected}
          canEditMedia={canEditMedia}
          canPublish={canPublish}
          onClose={() => setPicker(null)}
          onDone={(ids) => {
            picker.onDone(ids);
            setPicker(null);
          }}
        />
      )}
    </div>
  );
}

// =====================================================================
// Section editor
// =====================================================================
function BlockEditor({
  block,
  index,
  total,
  lang,
  setLang,
  media,
  onChange,
  onText,
  onMove,
  onDuplicate,
  onRemove,
  openPicker,
}: {
  block: Block;
  index: number;
  total: number;
  lang: Lang;
  setLang: (l: Lang) => void;
  media: MediaRow[];
  onChange: (patch: Partial<Block>) => void;
  onText: (key: keyof Block, value: string) => void;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  openPicker: (multiple: boolean, current: string[], onDone: (ids: string[]) => void) => void;
}) {
  const t = useT();
  const def = blockDefs[block.type];
  const other: Lang = lang === 'ne' ? 'en' : 'ne';
  const label = (f: FieldKey) => {
    const v = def.labels?.[f] || fieldLabels[f];
    return t(v.ne, v.en);
  };
  const has = (f: FieldKey) => def.fields.includes(f);
  const langTag = <span className="pb-lang-tag">{lang === 'ne' ? 'ने' : 'EN'}</span>;

  return (
    <div className="pb-form">
      <div className="pb-form-head">
        <span className="pb-outline-icon big">
          <BlockIcon type={block.type} size={18} />
        </span>
        <div>
          <h2>{t(def.ne, def.en)}</h2>
          <p>{t(def.descNe, def.descEn)}</p>
        </div>
      </div>
      <div className="pb-form-actions">
        <button type="button" className="pb-mini" disabled={index === 0} onClick={() => onMove(-1)} title={t('माथि सार्नुहोस्', 'Move up')}>
          <ArrowUp size={14} />
          {t('माथि', 'Up')}
        </button>
        <button type="button" className="pb-mini" disabled={index === total - 1} onClick={() => onMove(1)} title={t('तल सार्नुहोस्', 'Move down')}>
          <ArrowDown size={14} />
          {t('तल', 'Down')}
        </button>
        {!def.locked && (
          <>
            <button type="button" className="pb-mini" onClick={() => onChange({ hidden: !block.hidden })}>
              {block.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
              {block.hidden ? t('देखाउनुहोस्', 'Show') : t('लुकाउनुहोस्', 'Hide')}
            </button>
            <button type="button" className="pb-mini" onClick={onDuplicate}>
              <Copy size={14} />
              {t('प्रतिलिपि', 'Duplicate')}
            </button>
            <button type="button" className="pb-mini danger" onClick={onRemove}>
              <Trash2 size={14} />
              {t('हटाउनुहोस्', 'Delete')}
            </button>
          </>
        )}
      </div>
      {block.hidden && (
        <p className="pb-hint warn">
          <EyeOff size={14} />
          {t('यो खण्ड लुकाइएको छ — वेबसाइटमा देखिँदैन।', 'This section is hidden and won’t appear on the website.')}
        </p>
      )}

      {def.fields.some((f) => textFields.includes(f) || f === 'body' || f === 'buttons' || f === 'items') && (
        <div className="pb-lang-switch">
          <span>{t('यो भाषामा सम्पादन गर्दै:', 'Editing text in:')}</span>
          <div className="pb-seg small" role="group">
            <button type="button" aria-pressed={lang === 'ne'} onClick={() => setLang('ne')}>
              नेपाली
            </button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              English
            </button>
          </div>
        </div>
      )}

      {def.locked && def.fields.length === 0 && (
        <p className="pb-hint">
          <Lock size={14} />
          {t(
            'यो खण्डमा प्रकाशनहरू स्वतः देखिन्छन्। प्रकाशन थप्न "सामग्री व्यवस्थापन" मा जानुहोस्। यसलाई माथि-तल सार्न सकिन्छ।',
            'Publications appear here automatically — add them in “Content”. You can move this section up or down.',
          )}
        </p>
      )}

      {textFields.filter(has).map((f) => {
        const value = (block[f as keyof Block] as L)[lang];
        const otherValue = (block[f as keyof Block] as L)[other];
        const multiline = f === 'text';
        return (
          <label className="pb-field" key={f}>
            <span className="pb-field-label">
              {label(f)} {langTag}
            </span>
            {multiline ? (
              <textarea
                rows={Math.min(8, Math.max(3, value.split('\n').length + 1))}
                value={value}
                placeholder={otherValue ? `${other.toUpperCase()}: ${otherValue}` : ''}
                onChange={(e) => onText(f as keyof Block, e.target.value)}
              />
            ) : (
              <input
                value={value}
                placeholder={otherValue ? `${other.toUpperCase()}: ${otherValue}` : ''}
                onChange={(e) => onText(f as keyof Block, e.target.value)}
              />
            )}
            {!value && otherValue && (
              <span className="pb-field-help">
                {t('यो भाषामा खाली छ — अर्को भाषाको पाठ देखिनेछ।', 'Empty in this language — the other language’s text will show.')}
              </span>
            )}
          </label>
        );
      })}

      {has('body') && (
        <div className="pb-field">
          <span className="pb-field-label">
            {label('body')} {langTag}
          </span>
          <div className="pb-rich">
            <RichEditor
              value={block.body[lang]}
              onChange={(html) => onText('body', html)}
              locale={lang}
              media={media.map((m) => ({ id: m.id, altNe: m.altNe, altEn: m.altEn, filename: m.filename }))}
              editorKey={`${block.id}-${lang}`}
            />
          </div>
        </div>
      )}

      {has('imageId') && (
        <div className="pb-field">
          <span className="pb-field-label">{label('imageId')}</span>
          <ImageSlot
            id={block.imageId}
            media={media}
            onPick={() => openPicker(false, block.imageId ? [block.imageId] : [], (ids) => onChange({ imageId: ids[0] || '' }))}
            onClear={() => onChange({ imageId: '' })}
          />
        </div>
      )}

      {has('imageSide') && (
        <div className="pb-field">
          <span className="pb-field-label">{label('imageSide')}</span>
          <div className="pb-seg small">
            <button type="button" aria-pressed={block.imageSide === 'left'} onClick={() => onChange({ imageSide: 'left' })}>
              {t('बायाँ', 'Left')}
            </button>
            <button type="button" aria-pressed={block.imageSide === 'right'} onClick={() => onChange({ imageSide: 'right' })}>
              {t('दायाँ', 'Right')}
            </button>
          </div>
        </div>
      )}

      {has('imageIds') && (
        <div className="pb-field">
          <span className="pb-field-label">
            {label('imageIds')} · {block.imageIds.length}
          </span>
          <div className="pb-thumbs">
            {block.imageIds.map((id, i) => (
              <div className="pb-thumb" key={id}>
                <img src={`/api/media/${id}?w=320`} alt="" />
                <div className="pb-thumb-actions">
                  <button type="button" disabled={i === 0} aria-label={t('अघि', 'Earlier')} onClick={() => {
                    const next = [...block.imageIds];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    onChange({ imageIds: next });
                  }}>
                    <ArrowLeft size={12} />
                  </button>
                  <button type="button" disabled={i === block.imageIds.length - 1} aria-label={t('पछि', 'Later')} onClick={() => {
                    const next = [...block.imageIds];
                    [next[i + 1], next[i]] = [next[i], next[i + 1]];
                    onChange({ imageIds: next });
                  }}>
                    <ArrowRight size={12} />
                  </button>
                  <button type="button" aria-label={t('हटाउनुहोस्', 'Remove')} onClick={() => onChange({ imageIds: block.imageIds.filter((x) => x !== id) })}>
                    <X size={12} />
                  </button>
                </div>
              </div>
            ))}
            <button type="button" className="pb-thumb pb-thumb-add" onClick={() => openPicker(true, block.imageIds, (ids) => onChange({ imageIds: ids }))}>
              <ImagePlus size={20} />
              {t('तस्बिर छान्नुहोस्', 'Choose photos')}
            </button>
          </div>
        </div>
      )}

      {has('kind') && (
        <label className="pb-field">
          <span className="pb-field-label">{label('kind')}</span>
          <select value={block.kind} onChange={(e) => onChange({ kind: e.target.value as Block['kind'] })}>
            {postKinds.map((k) => (
              <option key={k} value={k}>
                {t(kindLabels[k].ne, kindLabels[k].en)}
              </option>
            ))}
          </select>
          <span className="pb-field-help">
            {t('प्रकाशित पछिल्ला प्रकाशनहरू स्वतः देखिन्छन्।', 'The latest published posts of this type appear automatically.')}
          </span>
        </label>
      )}
      {has('count') && (
        <label className="pb-field">
          <span className="pb-field-label">{label('count')}</span>
          <input type="number" min={1} max={12} value={block.count} onChange={(e) => onChange({ count: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })} />
        </label>
      )}

      {has('buttons') && (
        <ButtonsEditor block={block} lang={lang} onChange={onChange} />
      )}

      {has('items') && (
        <ItemsEditor block={block} lang={lang} media={media} onChange={onChange} openPicker={openPicker} />
      )}

      {(has('columns') || has('background') || has('align')) && (
        <div className="pb-design">
          <h3>{t('डिजाइन', 'Design')}</h3>
          {has('columns') && (
            <div className="pb-field">
              <span className="pb-field-label">{label('columns')}</span>
              <div className="pb-seg small">
                {[2, 3, 4].map((n) => (
                  <button key={n} type="button" aria-pressed={block.columns === n} onClick={() => onChange({ columns: n })}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
          {has('background') && (
            <div className="pb-field">
              <span className="pb-field-label">{label('background')}</span>
              <div className="pb-swatches">
                {(
                  [
                    ['white', t('सेतो', 'White')],
                    ['tint', t('हल्का नीलो', 'Light blue')],
                    ['brand', t('मुख्य रङ', 'Brand colour')],
                  ] as const
                ).map(([value, name]) => (
                  <button key={value} type="button" className={`pb-swatch pb-swatch-${value}`} aria-pressed={block.background === value} onClick={() => onChange({ background: value })}>
                    <span />
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {has('align') && (
            <div className="pb-field">
              <span className="pb-field-label">{label('align')}</span>
              <div className="pb-seg small">
                <button type="button" aria-pressed={block.align === 'left'} onClick={() => onChange({ align: 'left' })}>
                  {t('बायाँ', 'Left')}
                </button>
                <button type="button" aria-pressed={block.align === 'center'} onClick={() => onChange({ align: 'center' })}>
                  {t('बीचमा', 'Centre')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ImageSlot({
  id,
  media,
  onPick,
  onClear,
  small = false,
}: {
  id: string;
  media: MediaRow[];
  onPick: () => void;
  onClear: () => void;
  small?: boolean;
}) {
  const t = useT();
  const m = media.find((x) => x.id === id);
  const problem = m && (!m.approvedPublic || !m.altNe || !m.altEn);
  return (
    <div className={`pb-image-slot ${small ? 'small' : ''}`}>
      {id ? (
        <img src={`/api/media/${id}?w=480`} alt="" />
      ) : (
        <div className="pb-image-empty">
          <ImagePlus size={small ? 18 : 24} />
        </div>
      )}
      <div className="pb-image-slot-actions">
        <button type="button" className="btn btn-secondary btn-small" onClick={onPick}>
          <Images size={14} />
          {id ? t('तस्बिर बदल्नुहोस्', 'Change photo') : t('तस्बिर छान्नुहोस्', 'Choose photo')}
        </button>
        {id && (
          <button type="button" className="text-button" onClick={onClear}>
            {t('हटाउनुहोस्', 'Remove')}
          </button>
        )}
        {problem && (
          <span className="pb-warn-chip">
            <CircleAlert size={12} />
            {t('alt text/अनुमति चाहिन्छ', 'Needs alt text / permission')}
          </span>
        )}
      </div>
    </div>
  );
}

function ButtonsEditor({ block, lang, onChange }: { block: Block; lang: Lang; onChange: (p: Partial<Block>) => void }) {
  const t = useT();
  const max = blockDefs[block.type].maxButtons || 1;
  const set = (i: number, patch: Partial<Block['buttons'][number]>) =>
    onChange({ buttons: block.buttons.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  return (
    <div className="pb-field">
      <span className="pb-field-label">{t(fieldLabels.buttons.ne, fieldLabels.buttons.en)}</span>
      <datalist id="pb-links">
        {linkSuggestions.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      {block.buttons.map((b, i) => (
        <div className="pb-button-row" key={i}>
          <input
            aria-label={t('बटनको पाठ', 'Button text')}
            placeholder={t('बटनको पाठ', 'Button text') + (b.label[lang === 'ne' ? 'en' : 'ne'] ? ` (${b.label[lang === 'ne' ? 'en' : 'ne']})` : '')}
            value={b.label[lang]}
            onChange={(e) => set(i, { label: { ...b.label, [lang]: e.target.value } })}
          />
          <input
            aria-label={t('लिङ्क', 'Link')}
            list="pb-links"
            placeholder="/about, https://…"
            value={b.href}
            onChange={(e) => set(i, { href: e.target.value.trim() })}
          />
          <button type="button" className="pb-mini danger" aria-label={t('हटाउनुहोस्', 'Remove')} onClick={() => onChange({ buttons: block.buttons.filter((_, j) => j !== i) })}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      {block.buttons.length < max && (
        <button type="button" className="text-button" onClick={() => onChange({ buttons: [...block.buttons, { label: { ne: '', en: '' }, href: '/' }] })}>
          <Plus size={14} />
          {t('बटन थप्नुहोस्', 'Add button')}
        </button>
      )}
      <span className="pb-field-help">{t('भित्री पृष्ठका लागि /about जस्तो लेख्नुहोस्; भाषा स्वतः मिल्छ।', 'For pages on this site write /about — the language is added automatically.')}</span>
    </div>
  );
}

function ItemsEditor({
  block,
  lang,
  media,
  onChange,
  openPicker,
}: {
  block: Block;
  lang: Lang;
  media: MediaRow[];
  onChange: (p: Partial<Block>) => void;
  openPicker: (multiple: boolean, current: string[], onDone: (ids: string[]) => void) => void;
}) {
  const t = useT();
  const def = blockDefs[block.type];
  const fields = def.itemFields || [];
  const itemName = def.itemLabel ? t(def.itemLabel.ne, def.itemLabel.en) : t('वस्तु', 'Item');
  const [open, setOpen] = useState<string | null>(block.items[0]?.id || null);
  const other: Lang = lang === 'ne' ? 'en' : 'ne';
  const set = (id: string, patch: Partial<BlockItem>) =>
    onChange({ items: block.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const moveItem = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= block.items.length) return;
    const next = [...block.items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ items: next });
  };
  const labelFor = (f: ItemField) =>
    ({
      title: t('शीर्षक', 'Title'),
      text: t('विवरण', 'Text'),
      href: t('लिङ्क', 'Link'),
      imageId: t('तस्बिर', 'Image'),
      year: t('वर्ष / मिति', 'Year / date'),
    })[f];
  const sectionLabel = def.labels?.items || fieldLabels.items;
  return (
    <div className="pb-field">
      <span className="pb-field-label">
        {t(sectionLabel.ne, sectionLabel.en)} · {block.items.length}
      </span>
      <div className="pb-items">
        {block.items.map((item, i) => (
          <div className={`pb-item ${open === item.id ? 'is-open' : ''}`} key={item.id}>
            <div className="pb-item-head">
              <button type="button" className="pb-item-toggle" onClick={() => setOpen(open === item.id ? null : item.id)}>
                <ChevronDown size={14} />
                <span>
                  {item.year ? `${item.year} · ` : ''}
                  {pick(item.title, lang) || `${itemName} ${i + 1}`}
                </span>
              </button>
              <button type="button" className="pb-mini" disabled={i === 0} onClick={() => moveItem(i, -1)} aria-label={t('माथि', 'Up')}>
                <ArrowUp size={13} />
              </button>
              <button type="button" className="pb-mini" disabled={i === block.items.length - 1} onClick={() => moveItem(i, 1)} aria-label={t('तल', 'Down')}>
                <ArrowDown size={13} />
              </button>
              <button type="button" className="pb-mini danger" onClick={() => onChange({ items: block.items.filter((x) => x.id !== item.id) })} aria-label={t('हटाउनुहोस्', 'Remove')}>
                <Trash2 size={13} />
              </button>
            </div>
            {open === item.id && (
              <div className="pb-item-body">
                {fields.map((f) =>
                  f === 'imageId' ? (
                    <div className="pb-field" key={f}>
                      <span className="pb-field-label">{labelFor(f)}</span>
                      <ImageSlot
                        small
                        id={item.imageId}
                        media={media}
                        onPick={() => openPicker(false, item.imageId ? [item.imageId] : [], (ids) => set(item.id, { imageId: ids[0] || '' }))}
                        onClear={() => set(item.id, { imageId: '' })}
                      />
                    </div>
                  ) : f === 'href' || f === 'year' ? (
                    <label className="pb-field" key={f}>
                      <span className="pb-field-label">{labelFor(f)}</span>
                      <input
                        list={f === 'href' ? 'pb-links' : undefined}
                        value={item[f]}
                        placeholder={f === 'href' ? '/about, https://…' : '२०८०'}
                        onChange={(e) => set(item.id, { [f]: f === 'href' ? e.target.value.trim() : e.target.value })}
                      />
                    </label>
                  ) : (
                    <label className="pb-field" key={f}>
                      <span className="pb-field-label">
                        {labelFor(f)} <span className="pb-lang-tag">{lang === 'ne' ? 'ने' : 'EN'}</span>
                      </span>
                      {f === 'text' ? (
                        <textarea
                          rows={3}
                          value={item[f][lang]}
                          placeholder={item[f][other] ? `${other.toUpperCase()}: ${item[f][other]}` : ''}
                          onChange={(e) => set(item.id, { [f]: { ...item[f], [lang]: e.target.value } })}
                        />
                      ) : (
                        <input
                          value={item[f][lang]}
                          placeholder={item[f][other] ? `${other.toUpperCase()}: ${item[f][other]}` : ''}
                          onChange={(e) => set(item.id, { [f]: { ...item[f], [lang]: e.target.value } })}
                        />
                      )}
                    </label>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          const item = newItem();
          onChange({ items: [...block.items, item] });
          setOpen(item.id);
        }}
      >
        <Plus size={14} />
        {t(`${itemName} थप्नुहोस्`, `Add ${itemName.toLowerCase()}`)}
      </button>
    </div>
  );
}

// =====================================================================
// Dialogs
// =====================================================================
function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    const cancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    d?.addEventListener('cancel', cancel);
    return () => d?.removeEventListener('cancel', cancel);
  }, [onClose]);
  return ref;
}

function AddSectionDialog({ onClose, onPick }: { onClose: () => void; onPick: (type: BlockType) => void }) {
  const t = useT();
  const ref = useDialog(onClose);
  return (
    <dialog ref={ref} className="pb-dialog" onClick={(e) => e.target === ref.current && onClose()}>
      <div className="pb-dialog-head">
        <div>
          <h2>{t('नयाँ खण्ड थप्नुहोस्', 'Add a section')}</h2>
          <p>{t('खण्डको प्रकार छान्नुहोस्। पछि सबै पाठ र तस्बिर बदल्न सकिन्छ।', 'Choose a section type. You can change all text and photos afterwards.')}</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label={t('बन्द', 'Close')}>
          <X size={18} />
        </button>
      </div>
      <div className="pb-type-grid">
        {addableTypes().map((type) => {
          const def = blockDefs[type];
          return (
            <button type="button" key={type} className="pb-type-card" onClick={() => onPick(type)}>
              <span className="pb-outline-icon big">
                <BlockIcon type={type} size={20} />
              </span>
              <strong>{t(def.ne, def.en)}</strong>
              <small>{t(def.descNe, def.descEn)}</small>
            </button>
          );
        })}
      </div>
    </dialog>
  );
}

function MediaPicker({
  media,
  setMedia,
  multiple,
  initial,
  canEditMedia,
  canPublish,
  onClose,
  onDone,
}: {
  media: MediaRow[];
  setMedia: React.Dispatch<React.SetStateAction<MediaRow[]>>;
  multiple: boolean;
  initial: string[];
  canEditMedia: boolean;
  canPublish: boolean;
  onClose: () => void;
  onDone: (ids: string[]) => void;
}) {
  const t = useT();
  const ref = useDialog(onClose);
  const [chosen, setChosen] = useState<string[]>(initial);
  const [focus, setFocus] = useState<string | null>(initial[0] || null);
  const [query, setQuery] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const filtered = useMemo(
    () =>
      media.filter((m) =>
        `${m.filename} ${m.altNe} ${m.altEn}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [media, query],
  );
  const focused = media.find((m) => m.id === focus) || null;

  function toggle(id: string) {
    setFocus(id);
    if (!multiple) {
      setChosen([id]);
      return;
    }
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  function upload(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setProgress(0);
    const form = new FormData();
    for (const f of Array.from(files).slice(0, 10)) form.append('files', f);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media');
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      try {
        const result = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) throw new Error(result.error);
        const rows: MediaRow[] = result.media;
        setMedia((m) => [...rows, ...m]);
        const ids = rows.map((r) => r.id);
        setChosen((c) => (multiple ? [...c, ...ids] : ids.slice(0, 1)));
        setFocus(ids[0]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed.');
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError(t('अपलोड असफल भयो।', 'The upload failed.'));
    };
    xhr.send(form);
  }

  return (
    <dialog ref={ref} className="pb-dialog pb-media-dialog" onClick={(e) => e.target === ref.current && onClose()}>
      <div className="pb-dialog-head">
        <div>
          <h2>{multiple ? t('तस्बिरहरू छान्नुहोस्', 'Choose photos') : t('तस्बिर छान्नुहोस्', 'Choose a photo')}</h2>
          <p>{t('पुस्तकालयबाट छान्नुहोस् वा नयाँ तस्बिर अपलोड गर्नुहोस्।', 'Pick from the library or upload a new photo.')}</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label={t('बन्द', 'Close')}>
          <X size={18} />
        </button>
      </div>
      <div className="pb-media-toolbar">
        <input type="search" placeholder={t('खोज्नुहोस्…', 'Search…')} value={query} onChange={(e) => setQuery(e.target.value)} />
        {canEditMedia && (
          <>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} hidden onChange={(e) => upload(e.target.files)} />
            <button type="button" className="btn btn-primary btn-small" onClick={() => fileInput.current?.click()} disabled={progress !== null}>
              <Upload size={14} />
              {progress !== null ? `${progress}%` : t('नयाँ अपलोड', 'Upload new')}
            </button>
          </>
        )}
      </div>
      {error && <p className="error-message">{error}</p>}
      <div className="pb-media-body">
        <div className="pb-media-grid">
          {filtered.map((m) => {
            const isChosen = chosen.includes(m.id);
            const problem = !m.approvedPublic || !m.altNe || !m.altEn;
            return (
              <button
                type="button"
                key={m.id}
                className={`pb-media-tile ${isChosen ? 'is-chosen' : ''} ${focus === m.id ? 'is-focus' : ''}`}
                onClick={() => toggle(m.id)}
                aria-pressed={isChosen}
              >
                <img src={`/api/media/${m.id}?w=320`} alt={m.altEn || m.filename} loading="lazy" />
                {isChosen && (
                  <span className="pb-media-check">
                    {multiple ? chosen.indexOf(m.id) + 1 : <Check size={13} />}
                  </span>
                )}
                {problem && (
                  <span className="pb-media-warn" title={t('alt text वा अनुमति चाहिन्छ', 'Needs alt text or permission')}>
                    <CircleAlert size={13} />
                  </span>
                )}
              </button>
            );
          })}
          {!filtered.length && <p className="pb-muted">{t('कुनै तस्बिर भेटिएन।', 'No photos found.')}</p>}
        </div>
        {focused && (
          <MediaDetails key={focused.id} media={focused} canEdit={canEditMedia} canPublish={canPublish} onSaved={(row) => setMedia((list) => list.map((m) => (m.id === row.id ? row : m)))} />
        )}
      </div>
      <div className="pb-dialog-foot">
        <span className="pb-muted">
          {multiple ? t(`${chosen.length} वटा छानियो`, `${chosen.length} selected`) : ''}
        </span>
        <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>
          {t('रद्द', 'Cancel')}
        </button>
        <button type="button" className="btn btn-primary btn-small" disabled={!multiple && !chosen.length} onClick={() => onDone(chosen)}>
          <Check size={14} />
          {multiple ? t('यी तस्बिर प्रयोग गर्नुहोस्', 'Use these photos') : t('यो तस्बिर प्रयोग गर्नुहोस्', 'Use this photo')}
        </button>
      </div>
    </dialog>
  );
}

function MediaDetails({
  media,
  canEdit,
  canPublish,
  onSaved,
}: {
  media: MediaRow;
  canEdit: boolean;
  canPublish: boolean;
  onSaved: (row: MediaRow) => void;
}) {
  const t = useT();
  const [form, setForm] = useState(media);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState('');
  const dirty = JSON.stringify(form) !== JSON.stringify(media);
  async function save() {
    setState('saving');
    setError('');
    try {
      await adminRequest({
        action: 'media-update',
        media: {
          id: form.id,
          altNe: form.altNe,
          altEn: form.altEn,
          captionNe: form.captionNe,
          captionEn: form.captionEn,
          credit: form.credit,
          approvedPublic: form.approvedPublic,
        },
      });
      onSaved(form);
      setState('saved');
    } catch (e) {
      setState('error');
      setError(e instanceof Error ? e.message : 'Failed.');
    }
  }
  const problem = !media.approvedPublic || !media.altNe || !media.altEn;
  return (
    <aside className="pb-media-details">
      <img src={`/api/media/${media.id}?w=640`} alt="" />
      <p className="pb-muted">
        {media.filename} · {media.width}×{media.height}
      </p>
      {problem && (
        <p className="pb-hint warn">
          <CircleAlert size={14} />
          {t(
            'वेबसाइटमा प्रकाशन गर्न दुवै भाषामा alt text र सार्वजनिक अनुमति चाहिन्छ।',
            'To publish, this photo needs alt text in both languages and public permission.',
          )}
        </p>
      )}
      <label className="pb-field">
        <span className="pb-field-label">{t('तस्बिरको विवरण (नेपाली alt text)', 'Description (Nepali alt text)')}</span>
        <input disabled={!canEdit} value={form.altNe} onChange={(e) => setForm({ ...form, altNe: e.target.value })} />
      </label>
      <label className="pb-field">
        <span className="pb-field-label">{t('तस्बिरको विवरण (अङ्ग्रेजी alt text)', 'Description (English alt text)')}</span>
        <input disabled={!canEdit} value={form.altEn} onChange={(e) => setForm({ ...form, altEn: e.target.value })} />
      </label>
      <label className="pb-check">
        <input
          type="checkbox"
          disabled={!canEdit || !canPublish}
          checked={form.approvedPublic}
          onChange={(e) => setForm({ ...form, approvedPublic: e.target.checked })}
        />
        {t('वेबसाइटमा सार्वजनिक प्रयोगको अनुमति छ', 'Allowed on the public website')}
      </label>
      {canEdit && (
        <button type="button" className="btn btn-secondary btn-small" disabled={!dirty || state === 'saving'} onClick={save}>
          <Check size={14} />
          {state === 'saving' ? t('सुरक्षित गर्दै…', 'Saving…') : state === 'saved' && !dirty ? t('सुरक्षित भयो', 'Saved') : t('विवरण सुरक्षित गर्नुहोस्', 'Save details')}
        </button>
      )}
      {error && <p className="error-message">{error}</p>}
    </aside>
  );
}
