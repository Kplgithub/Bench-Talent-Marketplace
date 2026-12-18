'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

/** Answer a company's review request (id) or review a company directly (companyId): 1 to 5 stars and a few words. Goes live after the admin approves it. */
export function ReviewRequestForm({ id, companyId, companyName, developerName, checkin }: { id?: string; companyId?: string; companyName: string; developerName: string; checkin?: boolean }) {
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
    try {
      if (id) await post(`/api/client/review-requests/${id}/review`, { rating, title: title || undefined, body });
      else await post('/api/client/reviews', { companyId, rating, title: title || undefined, body });
      router.refresh();
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form className="card review-request" id={id ? `rr-${id}` : undefined} onSubmit={submit}>
      <h2 style={{ fontSize: '1.15rem' }}>{checkin ? `How is ${developerName} doing?` : id ? `${companyName} asked for your review` : `Review ${companyName}`}</h2>
      <p className="muted small">{checkin
        ? `It has been 30 days since you hired ${developerName} from ${companyName}. Tell others how it is going. Your review goes live after a quick check.`
        : `You talked to them about ${developerName}. Tell others how it went. Your review goes live after a quick check.`}</p>
      {error && <div className="form-error">{error}</div>}
      <div className="star-pick" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={(hover || rating) >= n ? 'on' : ''} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" /></svg>
          </button>
        ))}
      </div>
      <div className="field"><label htmlFor={`rt-${id ?? companyId}`}>Headline (optional)</label><input id={`rt-${id ?? companyId}`} className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor={`rb-${id ?? companyId}`}>Your review</label><textarea id={`rb-${id ?? companyId}`} className="textarea" rows={4} minLength={id ? 10 : 20} maxLength={2000} required value={body} onChange={(e) => setBody(e.target.value)} placeholder="What went well, and what could be better?" /></div>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting...' : 'Post review'}</button>
    </form>
  );
}

export function DirectReviewForm({ companyId, companyName, developerName }: { companyId: string; companyName: string; developerName: string }) {
  return <ReviewRequestForm companyId={companyId} companyName={companyName} developerName={developerName} />;
}
