'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/ui';
import { del, errorMessage, post } from '@/lib/client';
import { formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

export function ProfileActions({ developerId, shortlisted, threadId, listed, hireCharge }: { developerId: string; shortlisted: boolean; threadId: string | null; listed: boolean; hireCharge: { amountPaise: number } | null }) {
  const router = useRouter();
  const [isShortlisted, setShortlisted] = useState(shortlisted);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleShortlist() {
    setBusy('shortlist'); setError(null);
    try {
      if (isShortlisted) await del(`/api/client/shortlist/${developerId}`);
      else await post(`/api/client/shortlist/${developerId}`);
      setShortlisted(!isShortlisted);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(null); }
  }

  async function chat() {
    if (threadId) return router.push(`/client/chats/${threadId}`);
    setBusy('chat'); setError(null);
    try {
      const r = await post<{ threadId: string }>('/api/chat/threads', { developerId });
      router.push(`/client/chats/${r.threadId}`);
    } catch (e) { setError(errorMessage(e)); setBusy(null); }
  }

  async function hire() {
    setBusy('hire'); setError(null);
    try {
      const r = await post(`/api/client/hire/${developerId}/order`);
      await startCheckout(r.order, r.checkout, 'Developer hire charge');
      router.refresh();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(null); }
  }

  return (
    <div className="card">
      {error && <div className="form-error">{error}</div>}
      <div style={{ display: 'grid', gap: 10 }}>
        <button className="btn btn-primary btn-block" onClick={chat} disabled={!listed || busy !== null}><Icon name="chat" size={16} /> {threadId ? 'Open chat with the company' : 'Chat with the company'}</button>
        <button className={`btn btn-block ${isShortlisted ? 'btn-outline' : 'btn-copper'}`} onClick={toggleShortlist} disabled={busy !== null}>
          <Icon name={isShortlisted ? 'check' : 'list'} size={16} /> {isShortlisted ? 'Shortlisted' : 'Shortlist'}
        </button>
        {hireCharge && listed && (
          <button className="btn btn-outline btn-block" onClick={hire} disabled={busy !== null}><Icon name="card" size={16} /> Hire now ({formatINR(hireCharge.amountPaise)})</button>
        )}
      </div>
      <p className="tiny muted" style={{ margin: '12px 0 0' }}>Shortlisting is free. Schedule an interview from the chat once you have talked to the company.</p>
    </div>
  );
}
