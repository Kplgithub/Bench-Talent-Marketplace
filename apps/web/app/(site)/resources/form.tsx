'use client';

import { useState } from 'react';
import { checkWorkEmail } from '@benchhire/shared';
import { Icon } from '@/components/ui';
import { errorMessage, post } from '@/lib/client';

/** Name + work email form. On success the PDF downloads straight away and the person sees a "download again" link. */
export function ResourceForm({ slug, title }: { slug: string; title: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [url, setUrl] = useState('');

  function checkEmail(v: string) {
    if (!v.trim()) { setEmailError(''); return true; }
    const r = checkWorkEmail(v);
    setEmailError(r.ok ? '' : r.message);
    return r.ok;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    if (!checkEmail(data.email ?? '')) return;
    setBusy(true); setError('');
    try {
      const r = await post<{ downloadUrl: string }>(`/api/public/resources/${slug}/lead`, { ...data, sourcePath: window.location.pathname });
      setUrl(r.downloadUrl);
      const a = document.createElement('a');
      a.href = r.downloadUrl;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  if (url) {
    return (
      <div className="rs-done" role="status">
        <span className="rs-done-icon"><Icon name="check" size={28} /></span>
        <h2>Your download has started</h2>
        <p>{title} is saving to your device as a PDF. If nothing happened, use the button below.</p>
        <a href={url} className="btn btn-primary btn-lg btn-block" data-testid="download-again"><Icon name="file" size={18} /> Download the PDF</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate={false}>
      <h2>Get the free PDF</h2>
      <p className="rs-form-intro">Tell us who you are and the download starts right away.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="field"><label htmlFor="r-name">Your name</label><input id="r-name" name="name" className="input" autoComplete="name" required minLength={2} maxLength={100} /></div>
      <div className="field">
        <label htmlFor="r-email">Work email</label>
        <input
          id="r-email" name="email" type="email" className="input" autoComplete="email" required maxLength={200}
          placeholder="name@yourcompany.com" aria-invalid={!!emailError} aria-describedby={emailError ? 'r-email-err' : undefined}
          onBlur={(e) => checkEmail(e.target.value)} onChange={(e) => emailError && checkEmail(e.target.value)}
        />
        {emailError && <span id="r-email-err" className="rs-field-error">{emailError}</span>}
      </div>
      <div className="field"><label htmlFor="r-company">Company name</label><input id="r-company" name="company" className="input" autoComplete="organization" required minLength={2} maxLength={150} /></div>
      <div className="field">
        <label htmlFor="r-role">I am</label>
        <select id="r-role" name="role" className="select" required defaultValue="">
          <option value="" disabled>Choose one</option>
          <option value="client">Hiring developers</option>
          <option value="company">An IT company with a bench</option>
          <option value="other">Something else</option>
        </select>
      </div>
      <div className="rs-hp" aria-hidden="true">
        <label htmlFor="r-website">Website</label>
        <input id="r-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Preparing...' : 'Download free PDF'}</button>
      <p className="rs-privacy"><Icon name="lock" size={14} /> No spam. We never share your details.</p>
    </form>
  );
}
