import Link from 'next/link';
import type { Metadata } from 'next';
import { api } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs, Stars } from '@/components/ui';
import { ReviewCard, type PublicReview, type ReviewStats } from '@/components/review-card';
import './reviews.css';

export const dynamic = 'force-dynamic';

type Search = Promise<{ rating?: string; page?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const sp = await searchParams;
  return pageMetadata({
    path: '/reviews',
    title: 'Client reviews of IT companies',
    description: 'Real reviews from clients who hired bench developers through IT companies on the platform. Every review is checked by our team before it is published.',
    noindex: !!(sp.rating || (sp.page && sp.page !== '1')),
  });
}

interface ReviewsData { reviews: PublicReview[]; total: number; page: number; pages: number; rating: number | null; stats: ReviewStats }

export default async function ReviewsPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.rating) qs.set('rating', sp.rating);
  if (sp.page) qs.set('page', sp.page);
  const data = await api<ReviewsData>(`/api/public/reviews${qs.size ? `?${qs}` : ''}`, { revalidate: 60 });
  const { stats } = data;
  const link = (rating: number | null, page = 1) => {
    const p = new URLSearchParams();
    if (rating) p.set('rating', String(rating));
    if (page > 1) p.set('page', String(page));
    return `/reviews${p.size ? `?${p}` : ''}`;
  };

  return (
    <div className="rvp">
      <section className="rvp-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Client reviews' }]} />
          <div className="rvp-hero-grid">
            <div>
              <h1>Client reviews</h1>
              <p className="lede">What clients say after hiring bench developers through IT companies on the platform. Every review comes from a real client account and is checked by our team before it is published.</p>
            </div>
            {stats.count > 0 && (
              <div className="rvp-summary" aria-label="Rating summary">
                <div className="rvp-avg"><strong>{stats.average.toFixed(1)}</strong><span>out of 5</span></div>
                <Stars value={stats.average} />
                <p className="small muted">From {stats.count} approved review{stats.count === 1 ? '' : 's'}</p>
                <ul className="rvp-bars">
                  {[5, 4, 3, 2, 1].map((s) => {
                    const n = stats.byStar[s] ?? 0;
                    return (
                      <li key={s}>
                        <Link href={link(s)} aria-label={`${s} star reviews: ${n}`}>
                          <span>{s} star</span>
                          <span className="rvp-bar"><span style={{ width: `${stats.count ? (n / stats.count) * 100 : 0}%` }} /></span>
                          <span className="rvp-n">{n}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {stats.count === 0 ? (
            <div className="rvp-empty">
              <h2>No reviews yet</h2>
              <p className="muted">Reviews appear here once clients have hired through companies on the platform and our team has checked them.</p>
              <div className="rvp-empty-actions">
                <Link href="/search" className="btn btn-copper">Find developers</Link>
                <Link href="/companies" className="btn">Browse companies</Link>
              </div>
            </div>
          ) : (
            <>
              <nav className="chips rvp-filter" aria-label="Filter by rating">
                <Link href={link(null)} className={`chip${data.rating ? '' : ' on'}`} aria-current={data.rating ? undefined : 'page'}>All ({stats.count})</Link>
                {[5, 4, 3, 2, 1].map((s) => (
                  <Link key={s} href={link(s)} className={`chip${data.rating === s ? ' on' : ''}`} aria-current={data.rating === s ? 'page' : undefined}>{s} star ({stats.byStar[s] ?? 0})</Link>
                ))}
              </nav>
              {data.reviews.length === 0 ? (
                <p className="muted rvp-none">No {data.rating}-star reviews yet. <Link href={link(null)}>See all reviews</Link></p>
              ) : (
                <div className="rv-grid">{data.reviews.map((r, i) => <ReviewCard key={i} r={r} showDate />)}</div>
              )}
              {data.pages > 1 && (
                <nav className="pagination" aria-label="Pages">
                  {data.page > 1 && <Link className="btn" href={link(data.rating, data.page - 1)}>Previous</Link>}
                  <span className="muted rvp-page">Page {data.page} of {data.pages}</span>
                  {data.page < data.pages && <Link className="btn" href={link(data.rating, data.page + 1)}>Next</Link>}
                </nav>
              )}
            </>
          )}
        </div>
      </section>

      <section className="section alt">
        <div className="container rvp-cta">
          <h2>Hired a developer through us?</h2>
          <p className="muted">After a hire, you get an email asking for your review. You can also write it from the Reviews tab in your client account.</p>
          <Link href="/search" className="btn btn-copper">Find your next developer</Link>
        </div>
      </section>
    </div>
  );
}
