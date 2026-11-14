'use client';
import { useState } from 'react';
import type { Locale } from '@/lib/config';
export function VideoEmbed({ url, locale }: { url: string; locale: Locale }) {
  const [open, setOpen] = useState(false);
  if (!url) return null;
  return (
    <div className="video-embed">
      <button className="btn btn-secondary" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open
          ? locale === 'ne'
            ? 'भिडियो बन्द गर्नुहोस्'
            : 'Close video'
          : locale === 'ne'
            ? 'भिडियो हेर्नुहोस् (YouTube)'
            : 'Watch video (YouTube)'}
      </button>
      {open && (
        <iframe
          src={url}
          title={locale === 'ne' ? 'सम्बन्धित भिडियो' : 'Related video'}
          width="960"
          height="540"
          loading="lazy"
          allowFullScreen
        />
      )}
    </div>
  );
}
