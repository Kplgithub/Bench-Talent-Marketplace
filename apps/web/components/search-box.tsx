'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from './ui';

/** Developer search: a short skill search, or a typed job description. Company search lives in the header. */
export function SearchBox({ placeholder, initial = '', compact }: { placeholder: string; initial?: string; mode?: 'developers' | 'companies'; compact?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<'skill' | 'jd'>('skill');
  const [q, setQ] = useState(initial);
  const [jd, setJd] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const query = (kind === 'jd' ? jd : q).trim().slice(0, 1800);
    router.push(`/search${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  }

  return (
    <form onSubmit={submit} role="search" aria-label="Search developers" className={`h-search ${kind === 'jd' ? 'is-jd' : ''}`}>
      {!compact && (
        <div className="h-search-kind" role="radiogroup" aria-label="How do you want to search?">
          <button type="button" role="radio" aria-checked={kind === 'skill'} className={kind === 'skill' ? 'on' : ''} onClick={() => setKind('skill')}><Icon name="search" size={15} /> Search by skill</button>
          <button type="button" role="radio" aria-checked={kind === 'jd'} className={kind === 'jd' ? 'on' : ''} onClick={() => setKind('jd')}><Icon name="file" size={15} /> Type job description</button>
        </div>
      )}
      <div className="search-box">
        {kind === 'jd' ? (
          <textarea className="jd-text" value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Type or paste the job description: role, skills, years of experience, start date..." aria-label="Job description" rows={4} autoFocus />
        ) : (
          <input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Skill, role or experience" />
        )}
        <div className="actions">
          <button type="submit" className="btn btn-copper"><Icon name="search" size={16} /> {kind === 'jd' ? 'Find matches' : 'Search'}</button>
        </div>
      </div>
    </form>
  );
}
