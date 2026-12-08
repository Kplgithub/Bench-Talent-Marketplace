import Link from 'next/link';
import { api } from '@/lib/api';
import { DevCard } from '@/components/cards';
import { Empty } from '@/components/ui';
import { RemoveShortlist } from './remove';

export default async function ShortlistPage() {
  const data = await api<any>('/api/client/shortlist');
  return (
    <>
      <div className="page-head"><div><h1>Shortlist</h1><p>Developers you saved. Open a profile to chat with the company or schedule an interview.</p></div></div>
      {data.developers.length === 0 ? (
        <Empty title="Your shortlist is empty" text="Shortlisting is free. Save developers from search results to compare them here." action={<Link href="/search" className="btn btn-primary">Find developers</Link>} />
      ) : (
        <div className="grid grid-3">
          {data.developers.map((d: any) => (
            <div key={d.id} style={{ display: 'grid', gap: 8 }}>
              <DevCard d={d} />
              <RemoveShortlist developerId={d.id} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
