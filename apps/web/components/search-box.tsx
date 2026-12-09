'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from './ui';

/** Hero search: one text box, a JD upload button and a Developers / Companies switch. */
export function SearchBox({ placeholder, initial = '', mode: initialMode = 'developers', compact }: { placeholder: string; initial?: string; mode?: 'developers' | 'companies'; compact?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<'developers' | 'companies'>(initialMode);
  const [q, setQ] = useState(initial);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  const [jd, setJd] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const query = (pasting ? jd : q).trim().slice(0, 1800);
    if (mode === 'companies') router.push(`/companies${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    else router.push(`/search${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  }

  function pickFile() {
    fileRef.current?.click();
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    // Hand the file to the search page through sessionStorage so the upload happens once, there.
    const buf = await f.arrayBuffer();
    const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    sessionStorage.setItem('jd-file', JSON.stringify({ name: f.name, type: f.type, data: b64 }));
    router.push('/search?jd=1');
  }

  return (
    <form onSubmit={submit} role="search" aria-label={mode === 'companies' ? 'Search companies' : 'Search developers'}>
      {!compact && (
        <div className="segmented" role="tablist" aria-label="Search type">
          <button type="button" role="tab" aria-selected={mode === 'developers'} className={mode === 'developers' ? 'on' : ''} onClick={() => setMode('developers')}>Developers</button>
          <button type="button" role="tab" aria-selected={mode === 'companies'} className={mode === 'companies' ? 'on' : ''} onClick={() => setMode('companies')}>Companies</button>
        </div>
      )}
      <div className="search-box">
        {pasting ? (
          <textarea className="jd-text" value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste or type your job description here" aria-label="Job description" rows={3} autoFocus />
        ) : <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={mode === 'companies' ? 'Search companies by name or technology' : placeholder}
          aria-label={mode === 'companies' ? 'Company name or technology' : 'Skill, role or experience'}
        />}
        <div className="actions">
          {mode === 'developers' && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setPasting((v) => !v)} aria-pressed={pasting}><Icon name="list" size={16} /> {pasting ? 'Short search' : 'Type JD'}</button>
              <button type="button" className="btn btn-outline" onClick={pickFile}><Icon name="upload" size={16} /> Upload JD</button>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" hidden onChange={onFile} />
            </>
          )}
          <button type="submit" className="btn btn-copper"><Icon name="search" size={16} /> Search</button>
        </div>
      </div>
    </form>
  );
}
