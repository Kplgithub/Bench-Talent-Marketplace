import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FREE_RESOURCES, findResource } from '@benchhire/shared';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs, Icon } from '@/components/ui';
import { ResourceForm } from '../form';
import '../resources.css';

export function generateStaticParams() {
  return FREE_RESOURCES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = findResource((await params).slug);
  if (!r) return {};
  return pageMetadata({
    path: `/resources/${r.slug}`,
    title: `${r.title}: free PDF download`,
    description: r.description,
  });
}

export default async function ResourcePage({ params }: { params: Promise<{ slug: string }> }) {
  const r = findResource((await params).slug);
  if (!r) notFound();
  const other = FREE_RESOURCES.filter((x) => x.slug !== r.slug);
  return (
    <div className="rs">
      <section className="rs-hero rs-hero-sm">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Free resources', href: '/resources' }, { label: r.short }]} />
          <span className="rs-eyebrow">Free {r.format} · {r.pages} pages</span>
          <h1>{r.title}</h1>
          <p className="lede">{r.description}</p>
          <a href="#get" className="btn btn-primary rs-jump">Get the free PDF <Icon name="arrow" size={16} /></a>
        </div>
      </section>
      <section className="rs-section rs-top">
        <div className="container rs-detail">
          <div className="rs-main">
            <div className="rs-cover">
              <img src={`/images/resources/${r.slug}-cover.webp`} alt={`${r.title} cover`} width={600} height={849} fetchPriority="high" decoding="async" />
            </div>
            <div>
              <h2>What is inside</h2>
              <ul className="rs-list rs-list-lg">{r.inside.map((x) => <li key={x}><Icon name="check" size={18} /> {x}</li>)}</ul>
              <h3>Who it is for</h3>
              <p>{r.forWho}</p>
              <p className="rs-note"><Icon name="clock" size={16} /> Updated {r.updated}. Free, no account needed.</p>
            </div>
          </div>
          <aside className="rs-form-card" id="get">
            <ResourceForm slug={r.slug} title={r.title} />
          </aside>
        </div>
      </section>
      {other.length > 0 && (
        <section className="rs-section rs-alt">
          <div className="container">
            <h2 className="rs-h2">Also free</h2>
            <div className="rs-cards rs-cards-one">
              {other.map((o) => (
                <article key={o.slug} className="rs-card">
                  <Link href={`/resources/${o.slug}`} className="rs-card-cover" tabIndex={-1} aria-hidden="true">
                    <img src={`/images/resources/${o.slug}-cover.webp`} alt="" width={600} height={849} loading="lazy" decoding="async" />
                  </Link>
                  <div className="rs-card-body">
                    <span className="rs-meta">{o.format} · {o.pages} pages</span>
                    <h3><Link href={`/resources/${o.slug}`}>{o.title}</Link></h3>
                    <p>{o.description}</p>
                    <Link href={`/resources/${o.slug}`} className="btn btn-outline">Get it free <Icon name="arrow" size={16} /></Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
