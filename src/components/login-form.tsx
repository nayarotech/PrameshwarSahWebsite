'use client';
import Link from 'next/link';
import { AdminLangToggle, useT } from './admin-lang';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
export function LoginForm({ mode = 'login' }: { mode?: 'login' | 'forgot' | 'reset' }) {
  const t = useT();
  const router = useRouter(),
    query = useSearchParams();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  const title =
    mode === 'login'
      ? t('फेरि स्वागत छ।', 'Welcome back.')
      : mode === 'forgot'
        ? t('पासवर्ड पुनःप्राप्ति', 'Password recovery')
        : t('नयाँ पासवर्ड', 'New password');
  return (
    <div className="login-form-container">
      <div className="login-lang">
        <AdminLangToggle />
      </div>
      <span className="eyebrow" style={{ color: 'var(--muted)', marginBottom: 16 }}>
        {t('अधिकृत पहुँच', 'Authorized access')}
      </span>
      <h2>{title}</h2>
      <p>
        {mode === 'login'
          ? t('वेबसाइट व्यवस्थापन गर्न आफ्नो खातामा प्रवेश गर्नुहोस्।', 'Sign in to manage the website.')
          : mode === 'forgot'
            ? t('आफ्नो खाताको इमेल ठेगाना राख्नुहोस्।', 'Enter your account email address.')
            : t('१४–७२ अक्षरको बलियो नयाँ पासवर्ड राख्नुहोस्।', 'Choose a strong new password of 14–72 characters.')}
      </p>
      {done ? (
        <div className="success-message" role="status">
          {mode === 'forgot'
            ? 'If an eligible account exists and email delivery is configured, a reset link will arrive shortly.'
            : t('पासवर्ड परिवर्तन भयो। अब लगइन गर्नुहोस्।', 'Password changed. You can sign in now.')}
          <Link className="text-button" href="/admin/login">
            {t('लगइनमा फर्कनुहोस्', 'Back to sign in')}
            <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            setPending(true);
            setError('');
            try {
              const response = await fetch(`/api/auth/${mode}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...data, resetToken: query.get('token') || '' }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              if (mode === 'login') {
                router.push('/admin');
                router.refresh();
              } else setDone(true);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Please try again.');
            } finally {
              setPending(false);
            }
          }}
        >
          {mode !== 'reset' && (
            <label>
              {t('इमेल ठेगाना', 'Email address')}
              <input
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
                maxLength={200}
              />
            </label>
          )}
          {mode !== 'forgot' && (
            <label>
              {mode === 'reset' ? t('नयाँ पासवर्ड', 'New password') : t('पासवर्ड', 'Password')}
              <input
                name="password"
                type="password"
                autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
                required
                minLength={mode === 'reset' ? 14 : 1}
                maxLength={72}
              />
            </label>
          )}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending
              ? t('कृपया पर्खनुहोस्…', 'Please wait…')
              : mode === 'login'
                ? t('सुरक्षित लगइन', 'Sign in securely')
                : mode === 'forgot'
                  ? t('रिसेट लिङ्क पठाउनुहोस्', 'Send reset link')
                  : t('पासवर्ड परिवर्तन गर्नुहोस्', 'Change password')}
            <ArrowRight size={18} />
          </button>
        </form>
      )}
      <div className="login-footer">
        <Link href="/ne">← {t('वेबसाइटमा फर्कनुहोस्', 'Back to the website')}</Link>
        {mode === 'login' && <Link href="/admin/forgot">{t('पासवर्ड बिर्सनुभयो?', 'Forgot password?')}</Link>}
      </div>
      <p className="login-privacy">
        <LockKeyhole size={12} aria-hidden="true" />{' '}
        {t('यो सुरक्षित व्यवस्थापन क्षेत्र हो। पहुँच अधिकृत प्रयोगकर्ताका लागि मात्र उपलब्ध छ।', 'This is a secure administration area for authorised users only.')}
      </p>
    </div>
  );
}
