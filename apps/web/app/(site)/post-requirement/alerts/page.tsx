import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
import { AlertSwitch } from './switch';
import '../post-requirement.css';

export const metadata: Metadata = privateMetadata('Requirement emails');

/** Link from alert emails. Nothing changes until the person presses the button (mail scanners open links). */
export default async function AlertsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const kind = sp.k === 'req' ? 'req' : 'lead';
  const ok = !!sp.id && !!sp.s;
  return (
    <div className="prq">
      <div className="container prq-center">
        <span className="prq-eyebrow">Email alerts</span>
        <h1>New developer emails</h1>
        {ok ? <AlertSwitch kind={kind} id={sp.id!} sig={sp.s!} /> : <p className="lede">This link is not complete. Open it again from the email.</p>}
      </div>
    </div>
  );
}
