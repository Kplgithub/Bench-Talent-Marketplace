'use client';

import { useEffect, useRef, useState } from 'react';

type Pref = 'light' | 'dark' | 'system';
const OPTIONS: { value: Pref; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** Runs before paint (inlined in <head>) so the page never flashes the wrong theme. Light is the default; System follows the phone or computer setting. */
export const THEME_INIT = `(function(){try{var p=localStorage.getItem('theme')||'light';var t=p==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p;var d=document.documentElement;d.setAttribute('data-theme',t);d.setAttribute('data-theme-pref',p);}catch(e){}})();`;

function apply(pref: Pref) {
  const t = pref === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref;
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.setAttribute('data-theme-pref', pref);
}

function ThemeIcon({ pref, size = 17 }: { pref: Pref; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (pref === 'light') return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
  if (pref === 'dark') return <svg {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>;
  return <svg {...p}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>;
}

/** Light / Dark / System picker. The choice is remembered in this browser. */
export function ThemeSwitch({ inline = false }: { inline?: boolean }) {
  const [pref, setPref] = useState<Pref>('light');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = (localStorage.getItem('theme') as Pref | null) ?? 'light';
    setPref(saved);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (localStorage.getItem('theme') === 'system') apply('system'); };
    mq.addEventListener('change', onChange);
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('click', onDoc);
    return () => { mq.removeEventListener('change', onChange); document.removeEventListener('click', onDoc); };
  }, []);

  function choose(v: Pref) {
    localStorage.setItem('theme', v);
    setPref(v);
    apply(v);
    setOpen(false);
  }

  if (inline) {
    return (
      <div className="theme-inline" role="radiogroup" aria-label="Theme">
        {OPTIONS.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={pref === o.value} className={pref === o.value ? 'on' : ''} onClick={() => choose(o.value)}>
            <ThemeIcon pref={o.value} size={15} /> {o.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="theme-switch" ref={ref}>
      <button type="button" className="theme-btn" aria-label={`Theme: ${pref}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
        <ThemeIcon pref={pref} />
      </button>
      {open && (
        <div className="theme-menu" role="menu">
          {OPTIONS.map((o) => (
            <button key={o.value} type="button" role="menuitemradio" aria-checked={pref === o.value} className={pref === o.value ? 'on' : ''} onClick={() => choose(o.value)}>
              <ThemeIcon pref={o.value} size={15} /> {o.label}
              {pref === o.value && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
