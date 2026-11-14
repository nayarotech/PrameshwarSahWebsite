'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
export function LoginForm({ mode = 'login' }: { mode?: 'login' | 'forgot' | 'reset' }) {
  const router = useRouter(),
    query = useSearchParams();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  const title =
    mode === 'login' ? 'फेरि स्वागत छ।' : mode === 'forgot' ? 'पासवर्ड पुनःप्राप्ति' : 'नयाँ पासवर्ड';
  return (
    <div className="login-form-container">
      <span className="eyebrow" style={{ color: 'var(--muted)', marginBottom: 16 }}>
        Authorized access
      </span>
      <h2>{title}</h2>
      <p>
        {mode === 'login'
          ? 'वेबसाइट व्यवस्थापन गर्न आफ्नो खातामा प्रवेश गर्नुहोस्।'
          : mode === 'forgot'
            ? 'आफ्नो खाताको इमेल ठेगाना राख्नुहोस्।'
            : '१४–७२ अक्षरको बलियो नयाँ पासवर्ड राख्नुहोस्।'}
      </p>
      {done ? (
        <div className="success-message" role="status">
          {mode === 'forgot'
            ? 'If an eligible account exists and email delivery is configured, a reset link will arrive shortly.'
            : 'पासवर्ड परिवर्तन भयो। अब लगइन गर्नुहोस्।'}
          <Link className="text-button" href="/admin/login">
            लगइनमा फर्कनुहोस्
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
              इमेल ठेगाना / Email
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
              {mode === 'reset' ? 'नयाँ पासवर्ड / New password' : 'पासवर्ड / Password'}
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
              ? 'कृपया पर्खनुहोस्…'
              : mode === 'login'
                ? 'सुरक्षित लगइन'
                : mode === 'forgot'
                  ? 'Reset link पठाउनुहोस्'
                  : 'पासवर्ड परिवर्तन गर्नुहोस्'}
            <ArrowRight size={18} />
          </button>
        </form>
      )}
      <div className="login-footer">
        <Link href="/ne">← वेबसाइटमा फर्कनुहोस्</Link>
        {mode === 'login' && <Link href="/admin/forgot">पासवर्ड बिर्सनुभयो?</Link>}
      </div>
      <p className="login-privacy">
        <LockKeyhole size={12} aria-hidden="true" /> यो सुरक्षित व्यवस्थापन क्षेत्र हो। पहुँच अधिकृत
        प्रयोगकर्ताका लागि मात्र उपलब्ध छ।
      </p>
    </div>
  );
}
