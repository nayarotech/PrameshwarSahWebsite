'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check } from 'lucide-react';
import { Locale } from '@/lib/config';
export function ContactForm({ locale }: { locale: Locale }) {
  const ne = locale === 'ne',
    started = useRef(Date.now());
  const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const success = useRef<HTMLDivElement>(null);
  if (state === 'success')
    return (
      <div className="form-success" tabIndex={-1} ref={success} role="status">
        <Check size={30} />
        <h2>{ne ? 'तपाईंको सन्देश प्राप्त भयो।' : 'Your message has been received.'}</h2>
        <p>
          {ne
            ? 'सम्पर्क गर्नुभएकोमा धन्यवाद। तपाईंको सन्देश कार्यालयको सुरक्षित इनबक्समा पठाइएको छ।'
            : 'Thank you for getting in touch. Your message is in the office’s secure inbox.'}
        </p>
        <button
          className="text-button"
          onClick={() => {
            started.current = Date.now();
            setState('idle');
          }}
        >
          {ne ? 'अर्को सन्देश पठाउनुहोस्' : 'Send another message'}
          <ArrowUpRight size={18} />
        </button>
      </div>
    );
  return (
    <form
      className="contact-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        setState('sending');
        try {
          const response = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...Object.fromEntries(data),
              consent: data.get('consent') === 'on',
              startedAt: started.current,
            }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          setState('success');
          requestAnimationFrame(() => success.current?.focus());
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Please try again.');
          setState('error');
        }
      }}
    >
      <div className="form-pair">
        <label>
          {ne ? 'पूरा नाम' : 'Full name'}
          <input name="name" autoComplete="name" required minLength={2} maxLength={100} />
        </label>
        <label>
          {ne ? 'इमेल ठेगाना' : 'Email address'}
          <input
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            maxLength={200}
          />
        </label>
      </div>
      <label>
        {ne ? 'सम्पर्कको विषय' : 'Inquiry category'}
        <select name="category">
          <option value="GENERAL">{ne ? 'सामान्य जानकारी' : 'General inquiry'}</option>
          <option value="COMMUNITY">{ne ? 'सामुदायिक विषय' : 'Community matter'}</option>
          <option value="MEDIA">{ne ? 'सञ्चार तथा मिडिया' : 'Press & media'}</option>
          <option value="MEETING">{ne ? 'भेटघाट अनुरोध' : 'Meeting request'}</option>
        </select>
      </label>
      <label>
        {ne ? 'तपाईंको सन्देश' : 'Your message'}
        <textarea name="message" required minLength={20} maxLength={5000} rows={6} />
      </label>
      <div className="honeypot" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="check-label">
        <input name="consent" type="checkbox" required />
        <span>
          {ne
            ? 'मेरो सन्देशको जवाफ दिन माथिको विवरण प्रयोग गर्न म सहमत छु।'
            : 'I agree to the use of these details to respond to my inquiry.'}{' '}
          <Link href={`/${locale}/privacy`}>{ne ? 'गोपनीयता नीति' : 'Privacy policy'}</Link>
        </span>
      </label>
      <p className="form-note">
        {ne
          ? 'कृपया संवेदनशील व्यक्तिगत, स्वास्थ्य वा आर्थिक विवरण नपठाउनुहोस्।'
          : 'Please avoid sending sensitive personal, health or financial information.'}
      </p>
      {state === 'error' && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" disabled={state === 'sending'} type="submit">
        {state === 'sending' ? (ne ? 'पठाउँदै…' : 'Sending…') : ne ? 'सन्देश पठाउनुहोस्' : 'Send message'}
        <ArrowUpRight size={18} />
      </button>
    </form>
  );
}
