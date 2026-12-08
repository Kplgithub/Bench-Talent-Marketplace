'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, put } from '@/lib/client';

type S = { whatsappEnabled: boolean; smsEnabled: boolean; notifyOnChat: boolean; notifyOnOffer: boolean; notifyOnProposal: boolean };

export function NotificationsForm({ settings }: { settings: S }) {
  const router = useRouter();
  const [s, setS] = useState<S>(settings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const rows: [keyof S, string, string][] = [
    ['whatsappEnabled', 'Send on WhatsApp', 'Uses the WhatsApp Business API through MSG91 or Twilio.'],
    ['smsEnabled', 'Send as SMS', 'Fallback or in addition to WhatsApp. Costs per message apply.'],
    ['notifyOnChat', 'New chat message', 'Tell the company when a client writes and the message is unread after a few minutes.'],
    ['notifyOnOffer', 'Offers', 'Tell the company about a new offer, and the client when it is accepted or declined.'],
    ['notifyOnProposal', 'Proposals', 'Tell the client when a company proposes a developer for their requirement.'],
  ];
  return (
    <form className="card" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setMsg(null); try { await put('/api/admin/notifications', s); setMsg({ ok: true, text: 'Saved.' }); router.refresh(); } catch (x) { setMsg({ ok: false, text: errorMessage(x) }); } finally { setBusy(false); } }}>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="stack" style={{ gap: 12 }}>
        {rows.map(([k, label, help]) => <label key={k} className="checkbox"><input type="checkbox" checked={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} /><span>{label}<div className="tiny muted" style={{ fontWeight: 400 }}>{help}</div></span></label>)}
      </div>
      <button className="btn btn-primary" style={{ marginTop: 16 }} disabled={busy}>Save</button>
    </form>
  );
}
