'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/ui';
import { del, errorMessage, post } from '@/lib/client';
import { formatINR } from '@/lib/format';
import { startCheckout } from '@/components/checkout';

export function ProfileActions({ developerId, shortlisted, threadId, listed, hireCharge, detailStatus, screening }: { developerId: string; shortlisted: boolean; threadId: string | null; listed: boolean; hireCharge: { amountPaise: number } | null; detailStatus: 'none' | 'pending' | 'approved' | 'declined'; screening: { pricePaise: number } | null }) {
  const router = useRouter();
  const [isShortlisted, setShortlisted] = useState(shortlisted);
  const [status, setStatus] = useState(detailStatus);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleShortlist() {
    setBusy('shortlist'); setError(null);
    try {
      if (isShortlisted) { await del(`/api/client/shortlist/${developerId}`); if (status === 'pending') setStatus('none'); }
      else { const r = await post(`/api/client/shortlist/${developerId}`); setStatus(r?.detailStatus ?? 'pending'); }
      setShortlisted(!isShortlisted);
      router.refresh();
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

  async function screen() {
    const focus = window.prompt('What should we check in this developer? (optional)') ?? '';
    setBusy('screen'); setError(null);
    try {
      const r = await post(`/api/client/screening/${developerId}/order`, { focus });
      await startCheckout(r.order, r.checkout, 'Developer screening');
      router.push('/client/screening');
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(null); }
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
          <Icon name={isShortlisted ? 'check' : 'list'} size={16} /> {!isShortlisted ? 'Shortlist and request details' : status === 'approved' ? 'Shortlisted' : status === 'declined' ? 'Shortlisted' : 'Shortlisted · waiting for approval'}
        </button>
        {screening && listed && (
          <button className="btn btn-outline btn-block" onClick={screen} disabled={busy !== null}><Icon name="check" size={16} /> Screen this developer ({formatINR(screening.pricePaise)})</button>
        )}
        {hireCharge && listed && (
          <button className="btn btn-outline btn-block" onClick={hire} disabled={busy !== null}><Icon name="card" size={16} /> Hire now ({formatINR(hireCharge.amountPaise)})</button>
        )}
      </div>
      <p className="tiny muted" style={{ margin: '12px 0 0' }}>{status === 'approved' ? 'The company approved your request. Its details are now visible.' : status === 'declined' ? 'The company could not share this developer right now.' : 'Shortlisting is free. It sends a request to the company; when it approves, its name and contact person are shown to you.'}</p>
    </div>
  );
}
