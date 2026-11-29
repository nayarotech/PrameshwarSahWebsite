'use client';
import { useEffect, useState } from 'react';

/**
 * Inside the page-builder iframe: clicking a section selects it in the editor, and the editor can
 * highlight / scroll to a section. Opened on its own, the preview behaves like a normal page.
 */
export function PreviewBridge({ pageKey, locale }: { pageKey: string; locale: string }) {
  const [embedded, setEmbedded] = useState(true);
  useEffect(() => {
    const inFrame = window.parent !== window;
    setEmbedded(inFrame);
    if (!inFrame) return;
    document.documentElement.classList.add('pb-embedded');
    const origin = window.location.origin;
    const mark = (id: string | null) => {
      document.querySelectorAll('.pb-block.pb-selected').forEach((el) => el.classList.remove('pb-selected'));
      if (!id) return null;
      const el = document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`);
      el?.classList.add('pb-selected');
      return el;
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;
      const block = target.closest<HTMLElement>('[data-block-id]');
      if (target.closest('a, button[type="submit"], form button')) e.preventDefault();
      if (!block) return;
      e.preventDefault();
      mark(block.dataset.blockId!);
      window.parent.postMessage({ type: 'pb-select', id: block.dataset.blockId }, origin);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.data?.type !== 'pb-focus') return;
      const el = mark(e.data.id);
      if (el && e.data.scroll) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'pb-ready', key: pageKey, locale }, origin);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('message', onMessage);
    };
  }, [pageKey, locale]);
  if (embedded) return null;
  return (
    <div className="draft-preview-banner">
      <span>Draft preview · {pageKey} · {locale.toUpperCase()}</span>
      <a href={`/admin/pages/${pageKey}`}>← Page builder</a>
    </div>
  );
}
