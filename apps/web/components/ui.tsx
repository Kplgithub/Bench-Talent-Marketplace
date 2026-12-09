import Link from 'next/link';
import type { ReactNode } from 'react';
import { breadcrumbLd } from '@/lib/schema';

/* Small shared building blocks. No icon fonts: a handful of plain inline SVGs. */

export function Icon({ name, size = 18 }: { name: 'check' | 'search' | 'upload' | 'chat' | 'calendar' | 'shield' | 'star' | 'users' | 'building' | 'briefcase' | 'clock' | 'lock' | 'arrow' | 'menu' | 'close' | 'file' | 'card' | 'list' | 'bolt' | 'phone' | 'mail' | 'pin'; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (name) {
    case 'check': return <svg {...p}><path d="m5 12 5 5L20 7" /></svg>;
    case 'search': return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
    case 'upload': return <svg {...p}><path d="M12 16V4m0 0 4 4m-4-4-4 4" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>;
    case 'chat': return <svg {...p}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z" /></svg>;
    case 'calendar': return <svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></svg>;
    case 'shield': return <svg {...p}><path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>;
    case 'star': return <svg {...p} fill="currentColor" stroke="none"><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" /></svg>;
    case 'users': return <svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.5" /><path d="M16 15.5a5 5 0 0 1 5.5 4.5" /></svg>;
    case 'building': return <svg {...p}><rect x="4" y="3" width="16" height="18" rx="1" /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3" /></svg>;
    case 'briefcase': return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h18" /></svg>;
    case 'clock': return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'lock': return <svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
    case 'arrow': return <svg {...p}><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
    case 'menu': return <svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case 'close': return <svg {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>;
    case 'file': return <svg {...p}><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>;
    case 'card': return <svg {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h3" /></svg>;
    case 'list': return <svg {...p}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>;
    case 'bolt': return <svg {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>;
    case 'phone': return <svg {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>;
    case 'mail': return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
    case 'pin': return <svg {...p}><path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>;
  }
}

/** Brand illustration from /public/images (flat SVG in the site palette). */
export function Illustration({ src, alt = '', shape = 'wide', className = '', style, priority }: { src: string; alt?: string; shape?: 'wide' | 'square' | 'tall'; className?: string; style?: React.CSSProperties; priority?: boolean }) {
  return (
    <div className={`illustration ${shape} ${className}`} style={style}>
      <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async" />
    </div>
  );
}

/** Placeholder frame for artwork that will be produced in Adobe and exported as WebP or SVG. */
export function ImageSlot({ name, shape = 'wide', className = '', style }: { name: string; shape?: 'wide' | 'square' | 'tall' | 'icon'; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`image-slot ${shape} ${className}`} role="img" aria-label={name} style={style}>
      <span className="slot-label">{name}</span>
    </div>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  const rounded = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= rounded ? '' : 'off'}><Icon name="star" size={15} /></span>
      ))}
      {count !== undefined && <span className="small muted" style={{ marginLeft: 6 }}>{value > 0 ? value.toFixed(1) : 'New'}{count > 0 ? ` (${count})` : ''}</span>}
    </span>
  );
}

export function Match({ value }: { value: number }) {
  const cls = value >= 80 ? 'high' : value >= 55 ? 'mid' : '';
  return (
    <span className={`match ${cls}`} title={`${value}% match`}>
      {value}%<small>match</small>
    </span>
  );
}

export function SectionHead({ eyebrow, title, text, center }: { eyebrow?: string; title: string; text?: string; center?: boolean }) {
  return (
    <div className={`section-head ${center ? 'center' : ''}`}>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {text && <p className="muted" style={{ margin: 0 }}>{text}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Skeleton({ kind = 'text', style }: { kind?: 'text' | 'title' | 'card' | 'circle'; style?: React.CSSProperties }) {
  return <span className={`skeleton ${kind}`} style={style} aria-hidden="true" />;
}

export function SkeletonCards({ n = 3, height = 160 }: { n?: number; height?: number }) {
  return (
    <>
      {Array.from({ length: n }).map((_, i) => <Skeleton key={i} kind="card" style={{ height }} />)}
    </>
  );
}

/** Visible breadcrumb trail plus matching BreadcrumbList structured data. */
export function Breadcrumbs({ items, schema = true }: { items: { label: string; href?: string }[]; schema?: boolean }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {schema && <JsonLd data={breadcrumbLd(items)} />}
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && ' / '}
          {it.href ? <Link href={it.href}>{it.label}</Link> : <span>{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    approved: 'badge-green', listed: 'badge-green', active: 'badge-green', paid: 'badge-green', processed: 'badge-green', sent: 'badge-green',
    pending: 'badge-amber', draft: 'badge-grey', hidden: 'badge-grey', created: 'badge-amber', logged: 'badge-grey', available: 'badge-amber',
    rejected: 'badge-red', suspended: 'badge-red', removed: 'badge-red', failed: 'badge-red', refund_failed: 'badge-red',
    hired: 'badge-ink', refunded: 'badge-copper', closed: 'badge-grey', verified: 'badge-ink',
  };
  return <span className={`badge ${map[status] ?? 'badge-grey'}`}>{status.replace(/_/g, ' ')}</span>;
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
