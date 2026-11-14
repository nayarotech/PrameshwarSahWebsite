'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useRef } from 'react';
import identityPortrait from '@/assets/identity-portrait.webp';
import {
  LayoutDashboard,
  Files,
  Images,
  Inbox,
  Settings,
  Users,
  History,
  ExternalLink,
  LogOut,
  Menu,
  X,
  UserRound,
} from 'lucide-react';
type User = { name: string; roleName: string; permissions: string[] };
type Identity = { nameNe: string; nameEn: string; logoId: string };
const items = [
  { href: '/admin', label: 'अवलोकन', en: 'Overview', icon: LayoutDashboard },
  { href: '/admin/content', label: 'सामग्री व्यवस्थापन', en: 'Content', icon: Files },
  { href: '/admin/media', label: 'मिडिया लाइब्रेरी', en: 'Media', icon: Images },
  {
    href: '/admin/inquiries',
    label: 'सन्देशहरू',
    en: 'Inbox',
    icon: Inbox,
    permission: 'inquiries:manage',
  },
  {
    href: '/admin/settings',
    label: 'वेबसाइट सेटिङ',
    en: 'Settings',
    icon: Settings,
    permission: 'settings:manage',
  },
  {
    href: '/admin/users',
    label: 'प्रयोगकर्ताहरू',
    en: 'Users',
    icon: Users,
    permission: 'users:manage',
  },
  {
    href: '/admin/history',
    label: 'गतिविधि अभिलेख',
    en: 'Audit history',
    icon: History,
    permission: 'audit:read',
  },
  { href: '/admin/account', label: 'मेरो खाता', en: 'My account', icon: UserRound },
];
export function AdminShell({
  user,
  identity,
  children,
}: {
  user: User;
  identity: Identity;
  children: React.ReactNode;
}) {
  const path = usePathname(),
    router = useRouter(),
    dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    dialog.current?.close();
    trigger.current?.focus();
  };
  const sidebar = (
    <>
      <div className="admin-brand">
        <Link href="/admin">Website CMS</Link>
        <p>वेबसाइट व्यवस्थापन</p>
      </div>
      <div className="workspace-badge">
        <img
          className="cms-portrait"
          src={identity.logoId ? `/api/media/${identity.logoId}` : identityPortrait.src}
          alt=""
          width={40}
          height={40}
        />
        <span>
          {identity.nameNe}
          <small>आधिकारिक वेबसाइट</small>
        </span>
      </div>
      <span className="admin-nav-label">Workspace</span>
      <nav aria-label="प्रशासन नेभिगेसन / Admin navigation">
        {items
          .filter((i) => !i.permission || user.permissions.includes(i.permission))
          .map((i) => (
            <Link
              onClick={close}
              href={i.href}
              key={i.href}
              aria-current={
                (i.href === '/admin' ? path === '/admin' : path.startsWith(i.href))
                  ? 'page'
                  : undefined
              }
            >
              <i.icon size={17} aria-hidden="true" />
              <span>{i.label}</span>
            </Link>
          ))}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-user">
          <span className="avatar" aria-hidden="true">
            {user.name.charAt(0)}
          </span>
          <span>
            {user.name}
            <small>{user.roleName.replaceAll('_', ' ')}</small>
          </span>
          <button
            aria-label="Sign out / बाहिरिनुहोस्"
            onClick={async () => {
              await fetch('/api/auth/logout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: '{}',
              });
              router.push('/admin/login');
              router.refresh();
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </>
  );
  return (
    <div className="admin-site">
      <a className="skip-link" href="#admin-main">
        मुख्य सामग्रीमा जानुहोस्
      </a>
      <aside className="admin-sidebar">{sidebar}</aside>
      <dialog
        className="admin-mobile-dialog"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <aside className="admin-sidebar">
          <button
            className="icon-button admin-mobile-close"
            onClick={close}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
          {sidebar}
        </aside>
      </dialog>
      <div className="admin-main">
        <header className="admin-topbar">
          <button
            ref={trigger}
            className="menu-button"
            onClick={() => dialog.current?.showModal()}
            aria-label="Open admin navigation"
          >
            <Menu size={19} />
          </button>
          <span>
            वेबसाइट व्यवस्थापन <span aria-hidden="true">/</span>{' '}
            {items.find((i) => (i.href === '/admin' ? path === '/admin' : path.startsWith(i.href)))
              ?.en || 'Editor'}
          </span>
          <Link href="/ne" target="_blank">
            वेबसाइट हेर्नुहोस्
            <ExternalLink size={13} />
          </Link>
        </header>
        <main className="admin-content" id="admin-main">
          {children}
        </main>
      </div>
    </div>
  );
}
