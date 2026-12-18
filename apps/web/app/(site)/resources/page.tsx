import type { Metadata } from 'next';
import Link from 'next/link';
import { FREE_RESOURCES } from '@benchhire/shared';
import { pageMetadata } from '@/lib/seo';
import { breadcrumbLd } from '@/lib/schema';
import { Icon, JsonLd } from '@/components/ui';
import './resources.css';

const TITLE = 'Free hiring resources: salary guide and hiring checklist';
const DESC = 'Download a free developer salary guide for India and a step-by-step developer hiring checklist. Practical PDFs for founders and hiring managers.';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ path: '/resources', title: TITLE, description: DESC });
}

export default function ResourcesPage() {
  return (
    <div className="rs">
      <JsonLd data={breadcrumbLd([{ label: 'Free resources' }], '/resources')} />
      <section className="rs-hero">
        <div className="container">
          <span className="rs-eyebrow">Free resources</span>
          <h1>Free guides for hiring developers</h1>
          <p className="lede">Two practical PDFs we wish every hiring manager had: what developers earn across India in 2026, and a checklist that takes you from requirement to a productive first week.</p>
        </div>
      </section>
      <section className="rs-section">
        <div className="container rs-cards">
          {FREE_RESOURCES.map((r) => (
            <article key={r.slug} className="rs-card">
              <Link href={`/resources/${r.slug}`} className="rs-card-cover" tabIndex={-1} aria-hidden="true">
                <img src={`/images/resources/${r.slug}-cover.webp`} alt="" width={600} height={849} loading="lazy" decoding="async" />
              </Link>
              <div className="rs-card-body">
                <span className="rs-meta">{r.format} · {r.pages} pages · Updated {r.updated}</span>
                <h2><Link href={`/resources/${r.slug}`}>{r.title}</Link></h2>
                <p>{r.description}</p>
                <ul className="rs-list">{r.inside.slice(0, 3).map((x) => <li key={x}><Icon name="check" size={16} /> {x}</li>)}</ul>
                <Link href={`/resources/${r.slug}`} className="btn btn-primary">Get it free <Icon name="arrow" size={16} /></Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="rs-section rs-alt">
        <div className="container rs-blog">
          <div>
            <h2>More on hiring, every week</h2>
            <p>Our blog covers rates, interviews, contracts and how bench hiring works, written for people who hire.</p>
          </div>
          <Link href="/blog" className="btn btn-outline">Read the blog</Link>
        </div>
      </section>
    </div>
  );
}
