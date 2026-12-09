import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { ShortlistGrid } from './grid';

export default async function ShortlistPage() {
  const data = await api<any>('/api/client/shortlist');
  return (
    <>
      <div className="page-head"><div><h1>Shortlist</h1><p>Developers you saved. Open a profile to chat with the company, or tick two to four developers to compare them side by side.</p></div></div>
      {data.developers.length === 0 ? (
        <Empty title="Your shortlist is empty" text="Shortlisting is free. Save developers from search results to compare them here." action={<Link href="/search" className="btn btn-primary">Find developers</Link>} />
      ) : (
        <ShortlistGrid developers={data.developers} />
      )}
    </>
  );
}
