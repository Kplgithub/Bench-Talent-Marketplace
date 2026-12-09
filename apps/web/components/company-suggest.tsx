'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

interface Suggestion { name: string; slug: string; location: string | null; verified: boolean; hasLogo: boolean; rating: number; reviews: number }

/**
 * Search box with a type-ahead list of companies: from 3 letters it shows the matching companies
 * with their rating and review count. Enter without a pick opens the companies directory.
 */
export function CompanySuggestInput({ id, name = 'q', defaultValue = '', placeholder, className, onPick, ariaLabel }: { id?: string; name?: string; defaultValue?: string; placeholder: string; className?: string; onPick?: () => void; ariaLabel?: string }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) { setItems([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/public/companies/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { companies: [] }))
        .then((d) => { setItems(d.companies ?? []); setActive(-1); })
        .catch(() => {});
    }, 180);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  function go(s: Suggestion) {
    setOpen(false);
    onPick?.();
    router.push(`/companies/${s.slug}`);
  }

  const show = open && q.trim().length >= 3;
  return (
    <div className="csg" ref={box}>
      <input
        id={id} name={name} type="search" value={q} placeholder={placeholder} className={className} autoComplete="off"
        role="combobox" aria-label={ariaLabel} aria-expanded={show && items.length > 0} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % items.length); }
          else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
          else if (e.key === 'Enter' && show && active >= 0 && items[active]) { e.preventDefault(); go(items[active]); }
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {show && (
        <div className="csg-pop">
          {items.length > 0 ? (
            <ul id={listId} role="listbox" className="csg-list">
              {items.map((s, i) => (
                <li key={s.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''}
                  onMouseDown={(e) => { e.preventDefault(); go(s); }} onMouseEnter={() => setActive(i)}>
                  <span className="csg-logo">{s.hasLogo ? <img src={`/api/public/companies/${s.slug}/logo`} alt="" width={40} height={24} /> : s.name.charAt(0)}</span>
                  <span className="csg-main">
                    <span className="csg-name">{s.name}</span>
                    <span className="csg-meta">
                      {s.reviews > 0 ? <><span className="csg-star" aria-hidden="true">★</span> {s.rating.toFixed(1)} · {s.reviews} review{s.reviews === 1 ? '' : 's'}</> : 'No reviews yet'}
                      {s.location ? ` · ${s.location}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="csg-empty">No company matches &quot;{q.trim()}&quot;.</p>
          )}
          <button type="button" className="csg-all" onMouseDown={(e) => { e.preventDefault(); setOpen(false); onPick?.(); router.push(`/companies?q=${encodeURIComponent(q.trim())}`); }}>See all results for &quot;{q.trim()}&quot;</button>
        </div>
      )}
    </div>
  );
}
