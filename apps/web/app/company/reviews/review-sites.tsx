'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { REVIEW_PLATFORMS } from '@benchhire/shared';
import { del, errorMessage, put } from '@/lib/client';
import { PlatformMark } from '@/components/review-badge';
import '@/components/company-pages.css';

interface Source { platform: string; url: string; reviewCount: number; rating: number; status: 'pending' | 'verified' | 'rejected'; adminNote: string | null; stale: boolean; autoCheckedAt: string | null; autoStatus: 'ok' | 'failed' | null; autoError: string | null }

function StatusPill({ s }: { s: Source }) {
  if (s.status === 'verified') return s.stale ? <span className="badge badge-amber">Verified, please update</span> : <span className="badge badge-green">Verified</span>;
  if (s.status === 'rejected') return <span className="badge badge-red">Not accepted</span>;
  return <span className="badge badge-amber">Waiting for check</span>;
}

function Row({ platform, name, host, source }: { platform: string; name: string; host: string; source?: Source }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!source);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr(null);
    try {
      const n = String(f.get('reviewCount') ?? ''), r = String(f.get('rating') ?? '');
      await put(`/api/company/review-sources/${platform}`, { url: String(f.get('url') ?? '').trim(), reviewCount: n ? Number(n) : null, rating: r ? Number(r) : null });
      setEditing(false);
      router.refresh();
    } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true); setErr(null);
    try { await del(`/api/company/review-sources/${platform}`); setEditing(true); router.refresh(); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }

  const id = `rs-${platform}`;
  return (
    <li className="rs-row">
      <div className="rs-row-head">
        <PlatformMark platform={platform} name={name} size={30} />
        <strong>{name}</strong>
        {source && <StatusPill s={source} />}
        {source && !editing && (
          <span className="rs-row-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Update</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={busy}>Remove</button>
          </span>
        )}
      </div>
      {source && !editing && (
        <p className="small muted rs-row-summary">
          {source.reviewCount} reviews · {source.rating.toFixed(1)} rating · <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.url.replace(/^https?:\/\//, '').slice(0, 60)}</a>
        </p>
      )}
      {source && !editing && source.autoStatus === 'ok' && source.status === 'pending' && <p className="tiny muted rs-row-summary">Read automatically from {name}. It will show on your page once our team approves this link.</p>}
      {source && !editing && source.autoStatus === 'ok' && source.status === 'verified' && source.autoCheckedAt && <p className="tiny muted rs-row-summary">Read automatically from {name} on {new Date(source.autoCheckedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Updated every day.</p>}
      {source && !editing && source.autoStatus === 'failed' && <p className="tiny muted rs-row-summary">We could not read the count from {name} automatically, so our team will check it by hand.</p>}
      {source?.status === 'rejected' && source.adminNote && !editing && <p className="small rs-note">Our team: {source.adminNote}</p>}
      {editing && (
        <form className="rs-form" onSubmit={save}>
          <div className="field rs-url"><label htmlFor={`${id}-url`}>Profile link</label><input id={`${id}-url`} name="url" type="url" className="input" defaultValue={source?.url ?? ''} placeholder={`https://${host}/...`} required /></div>
          <div className="field"><label htmlFor={`${id}-n`}>Reviews</label><input id={`${id}-n`} name="reviewCount" type="number" min={0} max={100000} className="input" defaultValue={source?.reviewCount || ''} placeholder="Auto" /></div>
          <div className="field"><label htmlFor={`${id}-r`}>Rating</label><input id={`${id}-r`} name="rating" type="number" min={0} max={5} step={0.1} className="input" defaultValue={source?.rating || ''} placeholder="Auto" /></div>
          <div className="rs-form-actions">
            <button className="btn btn-primary btn-sm" disabled={busy}>{source ? 'Save and send for check' : 'Add'}</button>
            {source && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </form>
      )}
      {err && <div className="form-error" style={{ marginTop: 8 }}>{err}</div>}
    </li>
  );
}

export function ReviewSites({ sources, staleDays }: { sources: Source[]; staleDays: number }) {
  const [showAll, setShowAll] = useState(false);
  const byKey = new Map(sources.map((s) => [s.platform, s]));
  const added = REVIEW_PLATFORMS.filter((p) => byKey.has(p.key));
  const rest = REVIEW_PLATFORMS.filter((p) => !byKey.has(p.key));
  const stale = sources.some((s) => s.stale);
  return (
    <section className="card" style={{ margin: '20px 0' }}>
      <h2 style={{ fontSize: '1.2rem' }}>Reviews on other sites</h2>
      <p className="small muted">Add your profile link, review count and rating from each site. Our team opens the link and checks the numbers; once checked, they are added to the total rating on your company page. Changing a number sends it for a fresh check.</p>
      {stale && <div className="notice" style={{ marginBottom: 12 }}>Some counts were checked more than {staleDays} days ago. Please update them so your total stays correct.</div>}
      <ul className="rs-list">
        {added.map((p) => <Row key={p.key} platform={p.key} name={p.name} host={p.hosts[0]} source={byKey.get(p.key)} />)}
        {(showAll || added.length === 0 ? rest : []).map((p) => <Row key={p.key} platform={p.key} name={p.name} host={p.hosts[0]} />)}
      </ul>
      {!showAll && added.length > 0 && rest.length > 0 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAll(true)}>Add another site</button>}
    </section>
  );
}
