import Link from 'next/link';
import { Stars } from './ui';
import { formatDate } from '@/lib/format';
import './review-card.css';

export interface PublicReview {
  rating: number;
  title: string | null;
  body: string;
  createdAt: string;
  companyName: string;
  companySlug: string;
  clientName: string;
  clientCompany: string | null;
}

export interface ReviewStats { count: number; average: number; byStar: Record<string, number> }

/** One approved client review. Shown on the homepage and on /reviews. */
export function ReviewCard({ r, showDate = false }: { r: PublicReview; showDate?: boolean }) {
  const initials = r.clientName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <figure className="rv-card">
      <svg className="rv-quote" viewBox="0 0 32 24" width="28" height="21" aria-hidden="true"><path d="M0 24V14C0 6 4 1 12 0l1 4c-4 1-6 4-6 8h5v12H0zm19 0V14c0-8 4-13 12-14l1 4c-4 1-6 4-6 8h5v12H19z" fill="currentColor" /></svg>
      <Stars value={r.rating} />
      <blockquote>
        {r.title && <p className="rv-title">{r.title}</p>}
        <p className="rv-body">{r.body}</p>
      </blockquote>
      <figcaption>
        <span className="rv-avatar" aria-hidden="true">{initials}</span>
        <span>
          <strong>{r.clientName}</strong>{r.clientCompany ? <span className="muted">, {r.clientCompany}</span> : null}
          <span className="rv-about">About <Link href={`/companies/${r.companySlug}`}>{r.companyName}</Link>{showDate ? <> · {formatDate(r.createdAt)}</> : null}</span>
        </span>
      </figcaption>
    </figure>
  );
}

/** Grey placeholder with the same shape as a review card. */
export function ReviewCardSkeleton() {
  return (
    <div className="rv-card rv-skel" aria-hidden="true">
      <span className="skeleton text" style={{ width: 90 }} />
      <span className="skeleton text" />
      <span className="skeleton text" />
      <span className="skeleton text" style={{ width: '70%' }} />
      <span className="rv-skel-foot"><span className="skeleton circle" style={{ width: 38, height: 38 }} /><span className="skeleton text" style={{ width: 140 }} /></span>
    </div>
  );
}
