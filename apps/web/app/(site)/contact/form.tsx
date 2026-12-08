'use client';

import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setBusy(true); setMsg(null);
    try {
      await post('/api/public/contact', data);
      setMsg({ ok: true, text: 'Thanks, your message has been sent. We usually reply within one working day.' });
      form.reset();
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit}>
      <h2 style={{ fontSize: '1.3rem' }}>Send a message</h2>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="form-row">
        <div className="field"><label htmlFor="c-name">Your name</label><input id="c-name" name="name" className="input" required minLength={2} /></div>
        <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" name="email" type="email" className="input" required /></div>
      </div>
      <div className="field"><label htmlFor="c-subject">Subject</label><input id="c-subject" name="subject" className="input" /></div>
      <div className="field"><label htmlFor="c-message">Message</label><textarea id="c-message" name="message" className="textarea" required minLength={10} /></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending...' : 'Send message'}</button>
    </form>
  );
}
