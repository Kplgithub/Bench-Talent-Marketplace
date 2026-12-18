import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { ShortlistGrid } from './grid';
import { GuaranteeNote } from '@/components/guarantee';
import { ShareShortlist } from './share';

export default async function ShortlistPage() {
  const [data, share] = await Promise.all([api<any>('/api/client/shortlist'), api<any>('/api/client/share-link')]);
  return (
    <>
      <div className="page-head"><div><h1>Shortlist</h1><p>Developers you saved. We tell the company each time you shortlist; once it opens the chat you can talk to them and hire. Tick two to four developers to compare them side by side.</p></div></div>
      <GuaranteeNote />
      {data.developers.length === 0 ? (
        <Empty title="Your shortlist is empty" text="Shortlisting is free. Save developers from search results to compare them here." action={<Link href="/search" className="btn btn-primary">Find developers</Link>} />
      ) : (
        <>
          <ShareShortlist initial={share.link} />
          <ShortlistGrid developers={data.developers} />
        </>
      )}
    </>
  );
}
