'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { reviewPlatform } from '@benchhire/shared';

export interface ReviewSource { platform: string; name: string; url: string | null; count: number; rating: number }
export interface ReviewBreakdown { total: number; rating: number; sources: ReviewSource[] }

const SITE_COLOR = '#141416';

/** Platform logo files in /public/icons/review. A platform without one keeps its letter mark. */
const LOGOS: Record<string, string> = {
  google: '/icons/review/google.svg',
  trustpilot: '/icons/review/trustpilot.svg',
  g2: '/icons/review/g2.svg',
  upwork: '/icons/review/upwork.svg',
  designrush: '/icons/review/designrush.png',
  accelfied: '/icons/review/accelfied.svg',
  goodfirms: '/icons/review/goodfirms.png',
  clutch: '/icons/review/clutch.png',
};
/** Logos that already sit on their own dark square fill the whole circle instead of a small white one. */
const FULL_BLEED = new Set(['clutch']);

/** Round mark for a review platform: its logo on a white circle, or a letter in the platform's colour. */
export function PlatformMark({ platform, name, size = 28 }: { platform: string; name: string; size?: number }) {
  const logo = LOGOS[platform];
  if (logo) {
    return (
      <span className={`platform-mark has-logo${FULL_BLEED.has(platform) ? ' is-full' : ''}`} aria-hidden="true" style={{ width: size, height: size }}>
        <img src={logo} alt="" width={FULL_BLEED.has(platform) ? size : Math.round(size * 0.62)} height={FULL_BLEED.has(platform) ? size : Math.round(size * 0.62)} loading="lazy" decoding="async" />
      </span>
    );
  }
  const color = platform === 'site' ? SITE_COLOR : reviewPlatform(platform)?.color ?? '#64646b';
  return (
    <span className="platform-mark" aria-hidden="true" style={{ background: color, width: size, height: size, fontSize: size * 0.42 }}>
      {name.replace(/[^A-Za-z0-9]/g, '').slice(0, platform === 'g2' ? 2 : 1).toUpperCase()}
    </span>
  );
}

function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="star-row" aria-hidden="true" style={{ fontSize: size }}>
      <span className="star-row-off">★★★★★</span>
      <span className="star-row-on" style={{ width: `${pct}%` }}>★★★★★</span>
    </span>
  );
}

function plural(n: number, word: string) {
  return `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * Total of all reviews across platforms. Clicking it opens a panel with the count and rating
 * on each platform. `size="lg"` is the company page header, the default is the directory card.
 */
export function ReviewBadge({ data, companyName, size = 'md' }: { data: ReviewBreakdown; companyName: string; size?: 'md' | 'lg' }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (data.total === 0) {
    return <span className={`review-badge review-badge-${size} is-empty`}><span className="review-badge-score">New</span><span className="review-badge-meta">No reviews yet</span></span>;
  }

  const max = Math.max(...data.sources.map((s) => s.count));
  return (
    <div className={`review-badge-wrap ${open ? 'is-open' : ''}`} ref={wrap}>
      <button
        type="button"
        className={`review-badge review-badge-${size}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v); }}
      >
        <span className="review-badge-score">{data.rating.toFixed(1)}</span>
        <span className="review-badge-body">
          <StarRow value={data.rating} size={size === 'lg' ? 16 : 13} />
          <span className="review-badge-meta">
            {plural(data.total, 'review')} · {plural(data.sources.length, 'platform')}
          </span>
        </span>
        <span className="review-badge-chevron" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="review-panel" id={panelId} role="dialog" aria-label={`Where ${companyName}'s reviews come from`} onClick={(e) => e.stopPropagation()}>
          <div className="review-panel-head">
            <strong>Reviews by platform</strong>
            <button type="button" className="review-panel-close" aria-label="Close" onClick={(e) => { e.preventDefault(); setOpen(false); }}>×</button>
          </div>
          <ul className="review-panel-list">
            {data.sources.map((s) => (
              <li key={s.platform}>
                <PlatformMark platform={s.platform} name={s.name} />
                <div className="review-panel-row">
                  <div className="review-panel-line">
                    <span className="review-panel-name">{s.name}</span>
                    <span className="review-panel-count">{plural(s.count, 'review')}</span>
                  </div>
                  <div className="review-panel-line">
                    <span className="review-panel-rating"><StarRow value={s.rating} size={12} /> {s.rating.toFixed(1)}</span>
                    {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="review-panel-link">View<span className="visually-hidden"> {s.name} reviews</span> ↗</a>}
                  </div>
                  <span className="review-panel-bar" aria-hidden="true"><span style={{ width: `${Math.max(4, (s.count / max) * 100)}%` }} /></span>
                </div>
              </li>
            ))}
          </ul>
          <div className="review-panel-foot">
            <span>Total</span>
            <strong>{plural(data.total, 'review')} · {data.rating.toFixed(1)} average</strong>
          </div>
          <p className="review-panel-note">Counts from other sites are entered by the company and checked by our team. The average is weighted by the number of reviews on each site.</p>
        </div>
      )}
    </div>
  );
}
