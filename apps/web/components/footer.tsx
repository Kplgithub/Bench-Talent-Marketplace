import Link from 'next/link';
import type { SiteInfo } from '@/lib/api';
import { Wordmark } from './header';
import { Icon } from './ui';
import { SOLUTIONS } from '@/lib/solutions';
import { skillLinkLabel } from '@/lib/format';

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

const GROUPS: { title: string; names: string[] }[] = [
  { title: 'Web & full stack', names: ['React', 'Angular', 'Vue.js', 'Next.js', 'Node.js', 'TypeScript', 'PHP'] },
  { title: 'Backend', names: ['Java', 'Python', '.NET', 'Go'] },
  { title: 'Mobile', names: ['Flutter', 'React Native'] },
  { title: 'Data & cloud', names: ['AWS', 'Azure', 'Google Cloud', 'DevOps', 'Docker', 'Kubernetes', 'Terraform', 'Data Engineering', 'Machine Learning'] },
  { title: 'Enterprise & QA', names: ['SAP', 'Salesforce', 'QA Automation'] },
];

export function Footer({ info }: { info: SiteInfo }) {
  const { site, footer, landingSkills, topCities = [] } = info;
  const social = Object.entries(site.social ?? {}).filter(([, v]) => v);
  const byName = new Map(landingSkills.map((s) => [s.name, s]));
  const used = new Set(GROUPS.flatMap((g) => g.names));
  const groups = GROUPS.map((g) => ({ title: g.title, items: g.names.map((n) => byName.get(n)).filter(Boolean) as { name: string; slug: string }[] }));
  const rest = landingSkills.filter((s) => !used.has(s.name));
  if (rest.length) groups.push({ title: 'More technologies', items: rest });
  const photo = (name: string) => ({ src: `/images/for-companies/${name}-640.webp`, srcSet: `/images/for-companies/${name}-480.webp 480w, /images/for-companies/${name}-640.webp 640w, /images/for-companies/${name}-960.webp 960w` });
  const cards = [
    { href: '/search', tag: 'For clients', title: 'Hire developers', body: 'Search benches, shortlist for free and chat with the company directly.', cta: 'Find developers', img: photo('video-call') },
    { href: '/signup/company', tag: 'For IT companies', title: 'List your bench', body: 'Turn idle developers between projects into billable work.', cta: 'Company sign up', img: photo('handshake') },
    { href: '/how-it-works', tag: 'How it works', title: 'From search to start', body: 'Four simple steps. No middlemen and no forwarded emails.', cta: 'See how it works', img: photo('team-meeting') },
  ];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="fc-cards">
          {cards.map((c) => (
            <Link key={c.href} href={c.href} className="fc-card">
              <img src={c.img.src} srcSet={c.img.srcSet} sizes="(min-width: 900px) 380px, 100vw" alt="" width={640} height={427} loading="lazy" decoding="async" />
              <span className="fc-tag">{c.tag}</span>
              <span className="fc-text">
                <strong>{c.title}</strong>
                <span>{c.body}</span>
                <em>{c.cta} <Icon name="arrow" size={14} /></em>
              </span>
            </Link>
          ))}
        </div>
        <div className="fc-ribbon">
          <p><strong>Have developers between projects?</strong><span>List them free and get found by clients who are hiring now.</span></p>
          <Link href="/signup/company" className="btn">List your bench</Link>
        </div>
      </div>
      <div className="footer-body">
        <div className="container">
          <div className="footer-main">
            <div className="footer-brand">
              <Wordmark name={site.siteName} logoUrl={site.logoUrl} />
              <p>{footer.description}</p>
              <a className="footer-mail" href={`mailto:${site.contactEmail}`}><Icon name="mail" size={16} /> {site.contactEmail}</a>
              {social.length > 0 && (
                <div className="social">
                  {social.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer" aria-label={k}><SocialIcon name={k} /></a>)}
                </div>
              )}
            </div>
            <div className="footer-links">
              {footer.columns.map((col) => (
                <div key={col.title}>
                  <h2>{col.title}</h2>
                  <ul>{withResources(withReviews(withRefund(col))).map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
                </div>
              ))}
            </div>
          </div>
          <div className="fc-chips">
            <h3>Hire by technology</h3>
            <ul>{landingSkills.map((s) => <li key={s.slug}><Link href={`/hire/${s.slug}`}>{skillLinkLabel(s.name)}</Link></li>)}</ul>
            <h3>Hire by city</h3>
            <ul>
              {topCities.map((c) => <li key={c.slug}><Link href={`/hire-developers-in/${c.slug}`}>Developers in {c.name}</Link></li>)}
              <li><Link href="/locations">All cities and states</Link></li>
            </ul>
            <h3>Ways to hire</h3>
            <ul>
              {SOLUTIONS.map((x) => <li key={x.slug}><Link href={`/solutions/${x.slug}`}>{x.label}</Link></li>)}
              <li><Link href="/hire/level/junior">Junior developers</Link></li>
              <li><Link href="/hire/level/mid-level">Mid-level developers</Link></li>
              <li><Link href="/hire/level/senior">Senior developers</Link></li>
              <li><Link href="/solutions/rate-calculator">Rate calculator</Link></li>
            </ul>
          </div>
          <div className="fc-bottom">
            <span>© {new Date().getFullYear()} {site.siteName}. All rights reserved.</span>
            <div className="store-badges" aria-label="Mobile apps coming soon">
              <span className="store-badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.400 12.600c0-2.300 1.900-3.400 2-3.500-1.100-1.600-2.800-1.800-3.400-1.800-1.400-.1-2.800.9-3.500.9-.7 0-1.800-.8-3-.8-1.500 0-3 .9-3.800 2.300-1.600 2.800-.4 7 1.200 9.300.8 1.100 1.700 2.400 2.900 2.300 1.200 0 1.600-.7 3-.7s1.800.7 3 .7c1.300 0 2.100-1.100 2.800-2.300.9-1.300 1.300-2.600 1.300-2.700 0 0-2.500-1-2.500-3.700zM14.200 5.700c.6-.8 1.100-1.900.9-3-.9 0-2.100.6-2.700 1.400-.6.700-1.100 1.800-1 2.900 1.100.1 2.200-.5 2.800-1.300z" /></svg><span><small>Coming soon on</small>App Store</span></span>
              <span className="store-badge"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.3v17.4c0 .6.6.9 1.1.6l14-8.7c.5-.3.5-.9 0-1.200l-14-8.7C5.600 2.400 5 2.700 5 3.300z" /></svg><span><small>Coming soon on</small>Google Play</span></span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Footer text saved in Admin before the Client reviews page existed has no link to it; add it to the Company column. */
function withReviews(links: { label: string; href: string }[]) {
  if (links.some((l) => l.href === '/reviews') || !links.some((l) => l.href === '/about')) return links;
  const i = links.findIndex((l) => l.href === '/about');
  return [...links.slice(0, i + 1), { label: 'Client reviews', href: '/reviews' }, ...links.slice(i + 1)];
}

/** Footer text saved in Admin before Free resources existed has no link to it; add it after Blog. */
function withResources(links: { label: string; href: string }[]) {
  const i = links.findIndex((l) => l.href === '/blog');
  if (i < 0 || links.some((l) => l.href === '/resources')) return links;
  return [...links.slice(0, i + 1), { label: 'Free resources', href: '/resources' }, ...links.slice(i + 1)];
}

/** Footer text saved in Admin before the Refund Policy existed has no link to it; add it to the Legal column. */
function withRefund(col: { title: string; links: { label: string; href: string }[] }) {
  if (col.title !== 'Legal' || col.links.some((l) => l.href === '/refund-policy')) return col.links;
  const i = col.links.findIndex((l) => l.href === '/terms');
  const links = [...col.links];
  links.splice(i >= 0 ? i + 1 : links.length, 0, { label: 'Refund Policy', href: '/refund-policy' });
  return links;
}
