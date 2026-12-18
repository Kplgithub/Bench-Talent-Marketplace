'use client';

import { useEffect, useState } from 'react';
import { errorMessage, post, req } from '@/lib/client';

export function ReviewForm({ companyId, companyName }: { companyId: string; companyName: string }) {
  const [state, setState] = useState<{ canReview: boolean; alreadyReviewed: boolean } | null>(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    req(`/api/client/reviews/can-review/${companyId}`).then(setState).catch(() => setState(null));
  }, [companyId]);

  if (!state) return null;
  if (state.alreadyReviewed) return <p className="small muted" style={{ marginTop: 16 }}>You have reviewed {companyName}. Thank you.</p>;
  if (!state.canReview) return <p className="small muted" style={{ marginTop: 16 }}>You can review {companyName} after you have exchanged messages with it.</p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await post('/api/client/reviews', { companyId, rating, title: title || undefined, body });
      setMsg({ ok: true, text: 'Thank you. Your review will go live shortly, after a quick check by our team.' });
      setState({ canReview: false, alreadyReviewed: true });
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 20, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
      <h3 style={{ fontSize: '1.1rem' }}>Review {companyName}</h3>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="field">
        <label htmlFor="rating">Rating</label>
        <select id="rating" className="select" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="rtitle">Title (optional)</label><input id="rtitle" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></div>
      <div className="field"><label htmlFor="rbody">Your review</label><textarea id="rbody" className="textarea" value={body} onChange={(e) => setBody(e.target.value)} minLength={20} maxLength={2000} required placeholder="How was the communication, the developer, the process?" /></div>
      <button className="btn btn-primary" disabled={busy}>Submit review</button>
    </form>
  );
}
