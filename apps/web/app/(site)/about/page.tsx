import type { Metadata } from 'next';
import { breadcrumbLd } from '@/lib/schema';
import Link from 'next/link';
import { api, getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Illustration, JsonLd } from '@/components/ui';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/about',
    title: 'About us: a marketplace for bench developers',
    description: 'Why we built a marketplace where IT companies list developers on the bench and clients hire them on contract, and how we keep it fair for both.',
  });
}

export default async function AboutPage() {
  const [legal, info] = await Promise.all([api<any>('/api/public/content/legal', { revalidate: 120 }), getSiteInfo()]);
  const about = legal.about;
  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <JsonLd data={breadcrumbLd([{ label: 'About us' }], '/about')} />
      <div className="container split" style={{ alignItems: 'flex-start' }}>
        <div className="prose">
          <h1>{about.title}</h1>
          {about.body.split(/\n{2,}/).map((p: string, i: number) => <p key={i} style={{ fontSize: '1.08rem' }}>{p}</p>)}
          <p>Questions, feedback or a partnership idea? <Link href="/contact">Get in touch</Link> or write to <a href={`mailto:${info.site.contactEmail}`}>{info.site.contactEmail}</a>.</p>
        </div>
        <Illustration src="/images/about-team.svg" shape="tall" alt="An office building with a bench outside" priority />
      </div>
    </section>
  );
}
