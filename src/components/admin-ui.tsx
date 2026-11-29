'use client';
import Link from 'next/link';
import { ArrowUpRight, FileText } from 'lucide-react';
import { stateNames, stateNamesEn } from '@/lib/config';
import { useAdminLang, useT } from './admin-lang';
export function AdminHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="admin-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="admin-actions">{children}</div>}
    </div>
  );
}
export function State({ state }: { state: string }) {
  const lang = useAdminLang();
  return (
    <span className={`state state-${state}`}>
      {(lang === 'en' ? stateNamesEn : stateNames)[state] || state}
    </span>
  );
}
export function Empty({
  title,
  description,
  href,
  label,
}: {
  title?: string;
  description?: string;
  href?: string;
  label?: string;
}) {
  const t = useT();
  return (
    <div className="admin-empty">
      <FileText size={25} aria-hidden="true" />
      <h3>{title ?? t('अहिले कुनै सामग्री छैन।', 'Nothing here yet.')}</h3>
      <p>{description ?? t('नयाँ सामग्री सिर्जना गरेपछि यहाँ देखिनेछ।', 'New content will appear here once created.')}</p>
      {href && (
        <Link className="text-button" href={href}>
          {label ?? t('सामग्री थप्नुहोस्', 'Add content')}
          <ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}
export function AdminDate({ value }: { value: Date | string }) {
  return (
    <time dateTime={new Date(value).toISOString()}>
      {new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kathmandu',
      }).format(new Date(value))}
    </time>
  );
}
