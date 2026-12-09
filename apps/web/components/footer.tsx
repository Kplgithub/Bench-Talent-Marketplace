import Link from 'next/link';
import type { SiteInfo } from '@/lib/api';
import { Wordmark } from './header';
import { Icon } from './ui';
import { SOLUTIONS } from '@/lib/solutions';

function SocialIcon({ name }: { name: string }) {
  const p = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true };
  switch (name) {
    case 'linkedin': return <svg {...p}><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.3c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z" /></svg>;
    case 'twitter': return <svg {...p}><path d="M18.2 2h3.4l-7.4 8.5L23 22h-6.8l-5.3-7-6.1 7H1.4l7.9-9.1L1 2h7l4.8 6.4zm-1.2 18h1.9L7.1 3.9H5.1z" /></svg>;
    case 'facebook': return <svg {...p}><path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.6.4-1 1-1z" /></svg>;
    case 'instagram': return <svg {...p}><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm5.5-8.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0zM21 7.4c-.1-1.6-.4-3-1.6-4.2S16.8 1.7 15.2 1.6C13.4 1.5 10.6 1.5 8.8 1.6 7.2 1.7 5.8 2 4.6 3.2S3 5.8 2.9 7.4c-.1 1.8-.1 7.4 0 9.2.1 1.6.4 3 1.6 4.2s2.6 1.5 4.2 1.6c1.8.1 7.4.1 9.2 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.2-1.8.2-7.4.1-9.2zm-2.3 11c-.3.9-1 1.5-1.9 1.9-1.3.5-4.4.4-5.8.4s-4.5.1-5.8-.4c-.9-.3-1.5-1-1.9-1.9-.5-1.3-.4-4.4-.4-5.8s-.1-4.5.4-5.8c.3-.9 1-1.5 1.9-1.9 1.3-.5 4.4-.4 5.8-.4s4.5-.1 5.8.4c.9.3 1.5 1 1.9 1.9.5 1.3.4 4.4.4 5.8s.1 4.5-.4 5.8z" /></svg>;
    case 'youtube': return <svg {...p}><path d="M23 7.2c-.3-1-1-1.8-2-2C19.2 4.7 12 4.7 12 4.7s-7.2 0-9 .5c-1 .3-1.8 1-2 2C.5 9 .5 12 .5 12s0 3 .5 4.8c.3 1 1 1.8 2 2 1.8.5 9 .5 9 .5s7.2 0 9-.5c1-.3 1.8-1 2-2 .5-1.8.5-4.8.5-4.8s0-3-.5-4.8zM9.7 15.5v-7l6 3.5z" /></svg>;
  }
  return null;
}

export function Footer({ info }: { info: SiteInfo }) {
  const { site, footer, landingSkills } = info;
  const social = Object.entries(site.social ?? {}).filter(([, v]) => v);
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-cta">
          <div><strong>Need a developer this month?</strong><span>Search the bench of approved IT companies and shortlist for free.</span></div>
          <Link href="/search" className="btn btn-copper">Find developers</Link>
        </div>
        <div className="footer-grid">
          <div className="footer-brand">
            <Wordmark name={site.siteName} logoUrl={site.logoUrl} />
            <p style={{ marginTop: 14 }}>{footer.description}</p>
            <ul style={{ marginTop: 10 }}>
              <li><a href={`mailto:${site.contactEmail}`}><Icon name="mail" size={14} /> {site.contactEmail}</a></li>
              {site.address && <li className="small" style={{ color: '#a9b1c3' }}>{site.address}</li>}
            </ul>
          </div>
          <div>
            <h2>Hire developers</h2>
            <ul>
              {SOLUTIONS.map((x) => <li key={x.slug}><Link href={`/solutions/${x.slug}`}>{x.label}</Link></li>)}
              <li><Link href="/search">Available developers</Link></li>
              <li><Link href="/solutions/rate-calculator">Rate calculator</Link></li>
            </ul>
          </div>
          <div className="footer-wide">
            <h2>Hire by technology</h2>
            <ul className="footer-cols">{landingSkills.map((s) => <li key={s.slug}><Link href={`/hire/${s.slug}`}>Hire {s.name} developers</Link></li>)}</ul>
            <h2 style={{ marginTop: 20 }}>Hire by level</h2>
            <ul className="footer-cols">
              <li><Link href="/hire/level/junior">Junior developers</Link></li>
              <li><Link href="/hire/level/mid-level">Mid-level developers</Link></li>
              <li><Link href="/hire/level/senior">Senior developers</Link></li>
            </ul>
          </div>
          {footer.columns.map((col) => (
            <div key={col.title}>
              <h2>{col.title}</h2>
              <ul>{col.links.filter((l) => l.href !== '/pricing').map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {site.siteName}. All rights reserved.</span>
          {social.length > 0 && (
            <div className="social">
              {social.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer" aria-label={k}><SocialIcon name={k} /></a>)}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
