'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui';
import { del, errorMessage, put, upload } from '@/lib/client';
import { formatDate } from '@/lib/format';

type Verification = { status: 'none' | 'submitted' | 'verified' | 'rejected'; idName: string | null; hasId: boolean; note: string | null; adminNote: string | null; submittedAt: string | null; verifiedAt: string | null };

/** Verified badge: the company sends a photo ID and the skill test; our team checks both and approves. */
export function DeveloperVerification({ id, verification: v, skillTest }: { id: string; verification: Verification; skillTest: { url: string; note: string | null } | null }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function send() {
    const form = new FormData();
    if (file) form.append('file', file);
    form.append('note', note);
    setBusy(true); setMsg(null);
    try {
      await upload(`/api/company/developers/${id}/verification`, form);
      setMsg({ ok: true, text: 'Sent. Our team checks the ID and skill test, usually within two working days.' });
      setFile(null); if (ref.current) ref.current.value = '';
      router.refresh();
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  const canSend = !!skillTest && (!!file || v.hasId);
  return (
    <section className="card" style={{ marginBottom: 20 }} aria-labelledby="dv-head" data-testid="dev-verify">
      <h2 id="dv-head" style={{ fontSize: '1.2rem', marginTop: 0 }}><Icon name="shield" size={16} /> Verified badge</h2>
      {v.status === 'verified' ? (
        <p className="small" style={{ color: 'var(--green)', margin: 0 }}>Verified{v.verifiedAt ? ` on ${formatDate(v.verifiedAt)}` : ''}. The badge shows on the profile, the search card and in search results, and clients can filter for verified developers.</p>
      ) : (
        <>
          <p className="small muted">Our team checks two things: a government photo ID of the developer, and a skill test result. Verified developers get a badge on their profile and search card. The ID is seen only by our team, never by clients.</p>
          {v.status === 'submitted' && <div className="notice">Sent {v.submittedAt ? formatDate(v.submittedAt) : ''}. Waiting for our team to check.</div>}
          {v.status === 'rejected' && <div className="notice" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>Not accepted{v.adminNote ? `: ${v.adminNote}` : ''}. Fix it and send again.</div>}
          <ul className="small" style={{ listStyle: 'none', padding: 0, margin: '0 0 12px', display: 'grid', gap: 6 }}>
            <li style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Icon name={skillTest ? 'check' : 'close'} size={14} /> <span>Skill test link {skillTest ? <a href={skillTest.url} target="_blank" rel="noopener noreferrer">added</a> : <>missing: add it in the profile form below</>}</span></li>
            <li style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><Icon name={file || v.hasId ? 'check' : 'close'} size={14} /> <span>Photo ID {file ? `(${file.name})` : v.hasId ? `uploaded${v.idName ? ` (${v.idName})` : ''}` : 'not uploaded'}</span></li>
          </ul>
          {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
          <div className="field">
            <label htmlFor="dv-file">Photo ID (Aadhaar, PAN, passport or driving licence; PDF or image)</label>
            <input id="dv-file" ref={ref} type="file" className="input" accept=".pdf,image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <span className="hint">You may cover the ID number except the last 4 digits.</span>
          </div>
          <div className="field"><label htmlFor="dv-note">Note for our team (optional)</label><input id="dv-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Name on ID is spelt differently" /></div>
          <button type="button" className="btn btn-primary" disabled={busy || !canSend} onClick={send}>{busy ? 'Sending...' : v.status === 'submitted' ? 'Send again' : 'Send for verification'}</button>
        </>
      )}
    </section>
  );
}

/** Intro video: a link (YouTube, Vimeo, Loom...) or an MP4/WebM upload. Shown on the profile to signed-in clients. */
export function IntroVideo({ id, video }: { id: string; video: { kind: 'link' | 'file'; url: string } | null }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState(video?.kind === 'link' ? video.url : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: ok }); router.refresh(); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  }
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) { setMsg({ ok: false, text: 'The video is bigger than 50 MB. Trim it or upload it to YouTube and paste the link.' }); return; }
    const form = new FormData(); form.append('file', f);
    run(() => upload(`/api/company/developers/${id}/intro-video`, form), 'Video uploaded.');
  }
  return (
    <section className="card" style={{ marginBottom: 20 }} aria-labelledby="iv-head" data-testid="intro-video">
      <h2 id="iv-head" style={{ fontSize: '1.2rem', marginTop: 0 }}><Icon name="users" size={16} /> Intro video (optional)</h2>
      <p className="small muted">A short video of the developer introducing themselves, 1 to 2 minutes. Signed-in clients can watch it on the profile. Do not show phone numbers, emails or the company name in it.</p>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      {video?.kind === 'file' && <video src={video.url} controls preload="metadata" style={{ width: '100%', maxWidth: 480, borderRadius: 12, background: '#000', marginBottom: 12 }} />}
      {video?.kind === 'link' && <p className="small">Current link: <a href={video.url} target="_blank" rel="noopener noreferrer">{video.url}</a></p>}
      <div className="field">
        <label htmlFor="iv-link">Video link</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input id="iv-link" type="url" className="input" style={{ flex: '1 1 240px' }} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/..." />
          <button type="button" className="btn btn-outline" disabled={busy || !link.trim()} onClick={() => run(() => put(`/api/company/developers/${id}/intro-video`, { url: link.trim() }), 'Link saved.')}>Save link</button>
        </div>
      </div>
      <input ref={ref} type="file" accept="video/mp4,video/webm" hidden onChange={onFile} aria-label="Upload intro video" data-testid="intro-video-file" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => ref.current?.click()}><Icon name="upload" size={15} /> {busy ? 'Working...' : 'Upload MP4 or WebM (max 50 MB)'}</button>
        {video && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(() => del(`/api/company/developers/${id}/intro-video`), 'Video removed.').then(() => setLink(''))}>Remove video</button>}
      </div>
    </section>
  );
}
