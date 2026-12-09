'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

/** Answer a company's review request: 1 to 5 stars and a few words. The review is published straight away. */
export function ReviewRequestForm({ id, companyName, developerName }: { id: string; companyName: string; developerName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setError('Choose a star rating.');
    setBusy(true); setError(null);
    try { await post(`/api/client/review-requests/${id}/review`, { rating, title: title || undefined, body }); router.refresh(); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form className="card review-request" onSubmit={submit}>
      <h2 style={{ fontSize: '1.15rem' }}>{companyName} asked for your review</h2>
      <p className="muted small">You worked with them on {developerName}. Tell others how it went.</p>
      {error && <div className="form-error">{error}</div>}
      <div className="star-pick" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={(hover || rating) >= n ? 'on' : ''} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" /></svg>
          </button>
        ))}
      </div>
      <div className="field"><label htmlFor={`rt-${id}`}>Headline (optional)</label><input id={`rt-${id}`} className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor={`rb-${id}`}>Your review</label><textarea id={`rb-${id}`} className="textarea" rows={4} minLength={10} maxLength={2000} required value={body} onChange={(e) => setBody(e.target.value)} placeholder="What went well, and what could be better?" /></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting...' : 'Post review'}</button>
    </form>
  );
}
