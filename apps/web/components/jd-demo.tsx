'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { post } from '@/lib/client';
import { Icon } from './ui';

const SAMPLE = `We are looking for a Senior Java developer with 5+ years of experience to join a fintech team. Must know Spring Boot, PostgreSQL and AWS. Docker and CI/CD experience is a plus. Start within two weeks.`;

interface Parsed { skills: { name: string; slug: string }[]; role: string | null; minYears: number | null; maxYears: number | null }

/** Live demo of the JD parser: type or paste a job description and see what the matcher reads from it. */
export function JdDemo() {
  const [text, setText] = useState(SAMPLE);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!text.trim()) { setParsed(null); return; }
      setBusy(true);
      try { const r = await post<{ parsed: Parsed }>('/api/public/search/parse', { text }); setParsed(r.parsed); } catch { /* keep the last result */ } finally { setBusy(false); }
    }, 350);
    return () => clearTimeout(t);
  }, [text]);

  const years = parsed?.minYears != null ? `${parsed.minYears}${parsed.maxYears ? ` to ${parsed.maxYears}` : '+'} years` : null;
  return (
    <div className="jd-demo">
      <div className="jd-demo-head"><span className="eyebrow">Try it</span><span className="small muted">{busy ? 'Reading…' : 'Reads as you type'}</span></div>
      <textarea className="textarea" aria-label="Job description" value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={5000} />
      <div className="jd-demo-out" aria-live="polite">
        <div><span className="label">Skills</span><div className="chips">{parsed?.skills.length ? parsed.skills.map((s) => <span key={s.slug} className="chip soft">{s.name}</span>) : <span className="muted small">No known skills yet</span>}</div></div>
        <div className="jd-demo-row"><div><span className="label">Role</span><div>{parsed?.role ?? <span className="muted small">Not stated</span>}</div></div><div><span className="label">Experience</span><div>{years ?? <span className="muted small">Not stated</span>}</div></div></div>
      </div>
      <Link href={`/search?jd=1&q=${encodeURIComponent(text.slice(0, 1500))}`} className="btn btn-primary"><Icon name="search" size={16} /> Find matching developers</Link>
    </div>
  );
}
