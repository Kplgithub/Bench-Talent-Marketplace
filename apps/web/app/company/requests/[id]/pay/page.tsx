import '@/components/deal.css';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { Icon } from '@/components/ui';
import { formatINR } from '@/lib/format';
import { PayButton } from './pay-button';
import { BRAND } from '@/lib/brand';

export const metadata = { title: 'Unlock the chat' };

export default async function UnlockPayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await apiOrNull<{ request: any; unlockPricePaise: number; unlockTotalPaise: number; gstPercent: number }>(`/api/company/requests/${id}`);
  if (!data) notFound();
  const r = data.request;
  if (r.status === 'approved' && r.threadId) redirect(`/company/inbox/${r.threadId}`);
  if (r.status !== 'pending') redirect(`/company/requests/${id}`);
  const gst = data.unlockTotalPaise - data.unlockPricePaise;
  return (
    <>
      <div className="page-head"><div><h1>Unlock the chat</h1><p><Link href={`/company/requests/${id}`}>Back to the shortlist</Link></p></div></div>
      <div className="pay-wrap">
        <section className="card pay-hold">
          <span className="pay-badge"><Icon name="shield" size={16} /> Your amount is held, not spent</span>
          <h2 style={{ fontSize: '1.2rem' }}>A client has only shortlisted {r.developerName} so far</h2>
          <p>That is why the chat is locked. When you pay, the full amount stays on hold with {BRAND} and shows in your <Link href="/company/billing">Billing</Link> page. What happens next depends on the client:</p>
          <ol className="pay-steps">
            <li><span className="n">1</span><div><strong>You pay and the chat opens.</strong><br /><span className="muted">You see the client&apos;s name and company, and both of you can chat. The chat stays open for good.</span></div></li>
            <li><span className="n ok"><Icon name="check" size={14} /></span><div><strong>The client hires {r.developerName}:</strong> the held amount goes to {BRAND} as our fee. It is not refunded after a hire.</div></li>
            <li><span className="n back"><Icon name="arrow" size={14} /></span><div><strong>The client does not hire:</strong> the full amount comes back to you, to the same account or card you paid from.</div></li>
          </ol>
          <p className="small muted" style={{ marginBottom: 0 }}>Sharing phone numbers, emails or links in the chat is not allowed and can get the account suspended. Please keep the conversation on {BRAND}.</p>
        </section>
        <aside className="card pay-box">
          <h2 style={{ fontSize: '1.2rem' }}>Amount to hold</h2>
          <dl className="kv">
            <dt>Chat with the client</dt><dd>{formatINR(data.unlockPricePaise)}</dd>
            {gst > 0 && <><dt>GST ({data.gstPercent}%)</dt><dd>{formatINR(gst)}</dd></>}
            <dt><strong>Total on hold</strong></dt><dd><strong>{formatINR(data.unlockTotalPaise)}</strong></dd>
          </dl>
          <PayButton id={id} label={`Pay ${formatINR(data.unlockTotalPaise)} and open chat`} />
          <p className="tiny muted" style={{ margin: '10px 0 0' }}>Secure payment by Razorpay. An invoice is added to your Billing page.</p>
        </aside>
      </div>
    </>
  );
}
