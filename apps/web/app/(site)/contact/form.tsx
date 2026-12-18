'use client';

import { useEffect, useRef, useState } from 'react';
import { checkWorkEmail } from '@benchhire/shared';
import { Icon } from '@/components/ui';
import { errorMessage, post } from '@/lib/client';
import { firstVisitId } from '@/lib/visit';

export const TOPICS = [
  { value: 'hire', label: 'Hiring a developer', icon: 'search', role: 'client', text: 'Questions about search, shortlists, chats or hiring a bench developer.' },
  { value: 'list', label: 'Listing our bench', icon: 'building', role: 'company', text: 'Help to sign up as an IT company, get approved and add your developers.' },
  { value: 'account', label: 'Account or billing help', icon: 'card', role: '', text: 'Login trouble, payments, invoices, slots and refunds.' },
  { value: 'partnership', label: 'Partnership', icon: 'users', role: 'other', text: 'Working together, press, or anything bigger you have in mind.' },
] as const;

const EVENT = 'contact-topic';

/** Cards that pick a topic in the form below and scroll to it. Plain links still work without JavaScript. */
export function TopicCards() {
  function pick(value: string) {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: value }));
  }
  return (
    <div className="ct-topics">
      {TOPICS.map((t) => (
        <a key={t.value} href="#send" className="ct-topic" onClick={() => pick(t.value)}>
          <span className="ct-topic-icon"><Icon name={t.icon} size={22} /></span>
          <strong>{t.label}</strong>
          <p>{t.text}</p>
          <span className="ct-topic-link">Write to us <Icon name="arrow" size={14} /></span>
        </a>
      ))}
    </div>
  );
}

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [topic, setTopic] = useState('');
  const [role, setRole] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onTopic(e: Event) {
      const value = (e as CustomEvent<string>).detail;
      setTopic(value);
      const t = TOPICS.find((x) => x.value === value);
      if (t?.role) setRole(t.role);
      setSent(false);
      // Wait for the scroll to the form, then put the cursor in the first field.
      window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 400);
    }
    window.addEventListener(EVENT, onTopic);
    return () => window.removeEventListener(EVENT, onTopic);
  }, []);

  function checkEmail(v: string) {
    if (!v.trim()) { setEmailError(''); return true; }
    const r = checkWorkEmail(v);
    setEmailError(r.ok ? '' : r.message);
    return r.ok;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    if (!checkEmail(data.email ?? '')) return;
    setBusy(true); setError('');
    try {
      await post('/api/public/contact', { ...data, visitId: firstVisitId() });
      setSent(true);
      form.reset();
      setTopic(''); setRole('');
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  if (sent) {
    return (
      <div className="ct-sent" role="status">
        <span className="ct-sent-icon"><Icon name="check" size={28} /></span>
        <h2>Thanks, your message is with us</h2>
        <p>We will reply to your company email within one working day.</p>
        <button type="button" className="btn btn-outline" onClick={() => setSent(false)}>Send another message</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <h2>Send us a message</h2>
      <p className="ct-form-intro">All fields are required. Use your official company email.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-row">
        <div className="field"><label htmlFor="c-name">Your name</label><input ref={nameRef} id="c-name" name="name" className="input" autoComplete="name" required minLength={2} maxLength={100} /></div>
        <div className="field">
          <label htmlFor="c-email">Company email</label>
          <input
            id="c-email" name="email" type="email" className="input" autoComplete="email" required maxLength={200}
            placeholder="name@yourcompany.com" aria-invalid={!!emailError} aria-describedby={emailError ? 'c-email-err' : undefined}
            onBlur={(e) => checkEmail(e.target.value)} onChange={(e) => emailError && checkEmail(e.target.value)}
          />
          {emailError && <span id="c-email-err" className="ct-field-error">{emailError}</span>}
        </div>
      </div>
      <div className="form-row">
        <div className="field"><label htmlFor="c-company">Company name</label><input id="c-company" name="company" className="input" autoComplete="organization" required minLength={2} maxLength={150} /></div>
        <div className="field">
          <label htmlFor="c-role">I am a</label>
          <select id="c-role" name="role" className="select" required value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="" disabled>Choose one</option>
            <option value="client">Client looking to hire</option>
            <option value="company">IT company with a bench</option>
            <option value="other">Someone else</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-topic">Topic</label>
        <select id="c-topic" name="topic" className="select" required value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="" disabled>Choose a topic</option>
          {TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          <option value="other">Something else</option>
        </select>
      </div>
      <div className="field"><label htmlFor="c-message">Message</label><textarea id="c-message" name="message" className="textarea" required minLength={10} maxLength={3000} rows={5} placeholder="Tell us a little about what you need" /></div>
      {/* Hidden from people; bots fill it in. */}
      <div className="ct-hp" aria-hidden="true">
        <label htmlFor="c-website">Website</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send message'}</button>
      <p className="ct-privacy"><Icon name="lock" size={14} /> Only our support team sees your message. We never share it.</p>
    </form>
  );
}
