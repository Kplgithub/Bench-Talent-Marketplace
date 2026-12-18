import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { DevCard } from '@/components/cards';
import { Empty } from '@/components/ui';

export const metadata: Metadata = { title: 'Shared shortlist', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/**
 * A client's shortlist opened from a share link. The API sends only what a visitor may see:
 * experience, skills and availability. No client name, no company names, no contact details.
 */
export default async function SharedShortlistPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await apiOrNull<{ developers: any[] }>(`/api/public/shared-shortlist/${encodeURIComponent(token)}`, { auth: false });
  if (!data) notFound();
  const n = data.developers.length;
  return (
    <div className="shared-sl">
      <div className="container">
        <div className="shared-sl-head">
          <span className="eyebrow">Shared shortlist</span>
          <h1>Developers shortlisted for your team</h1>
          <p className="muted">{n === 0 ? 'Nothing is on this shortlist right now.' : `${n} developer${n === 1 ? '' : 's'} picked for review. Open a profile to see skills and experience in more detail.`}</p>
        </div>
        {n === 0 ? (
          <Empty title="This shortlist is empty" text="The person who shared it has not saved any developers yet, or they are no longer listed." />
        ) : (
          <div className="grid grid-3">{data.developers.map((d) => <DevCard key={d.id} d={d} />)}</div>
        )}
        <div className="card shared-sl-cta">
          <p>Want your own shortlist? Searching and shortlisting are free.</p>
          <Link href="/search" className="btn btn-primary">Find developers</Link>
        </div>
      </div>
    </div>
  );
}
