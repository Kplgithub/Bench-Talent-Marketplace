import type { Metadata } from 'next';
import Link from 'next/link';
import { api, getSiteInfo, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { formatINR } from '@/lib/format';
import { Icon, Illustration, SectionHead } from '@/components/ui';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/for-companies');
  return { title: seo?.title || 'List your bench developers', description: seo?.description || 'Turn idle bench time into billable projects. List developers, get found by clients searching by skill or job description, and answer chats.', alternates: { canonical: `${SITE_URL}/for-companies` } };
}

export default async function ForCompaniesPage() {
  const [info, home] = await Promise.all([getSiteInfo(), api<any>('/api/public/content/home', { revalidate: 120 })]);
  const p = info.pricing;
  return (
    <>
      <section className="hero">
        <div className="container split">
          <div>
            <span className="eyebrow" style={{ color: 'var(--copper)', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.12em', textTransform: 'uppercase' }}>For IT companies</span>
            <h1 style={{ marginTop: 10 }}>Your bench, in front of clients who are hiring now</h1>
            <p className="lede">Every week a developer sits idle costs you their salary. List them here and clients searching by skill or uploading job descriptions find them within minutes, not weeks.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/signup/company" className="btn btn-copper btn-lg">List your bench</Link>
              <Link href="/pricing" className="btn btn-outline btn-lg">See pricing</Link>
            </div>
            <ul className="trust">
              <li><Icon name="check" size={16} />{formatINR(p.pricePerDeveloperPaise)} per developer per month</li>
              <li><Icon name="check" size={16} />{p.refundPercent}% back if the developer is not hired</li>
            </ul>
          </div>
          <Illustration src="/images/for-companies.svg" alt="Developers on a bench being listed for a client project" priority />
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead title={home.companyBenefits.title} text={home.companyBenefits.subtitle} />
          <div className="grid grid-4">
            {home.companyBenefits.points.map((pt: any, i: number) => (
              <div className="point" key={pt.title}><span className="icon"><Icon name={(['briefcase', 'search', 'users', 'star'] as const)[i % 4]} /></span><h3>{pt.title}</h3><p>{pt.body}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="How it works" title={home.companyOnboard.title} />
          <div className="steps">{home.companyOnboard.steps.map((s: any) => <div className="step" key={s.title}><h3>{s.title}</h3><p>{s.body}</p></div>)}</div>
        </div>
      </section>

      <section className="section alt">
        <div className="container split">
          <Illustration src="/images/company-dashboard.svg" alt="The company area with developers, chats, interviews and billing" />
          <div>
            <SectionHead title="Everything in one company area" />
            <ul className="check-list">
              <li><Icon name="check" size={16} />Company profile with a completeness meter, because a fuller profile ranks higher</li>
              <li><Icon name="check" size={16} />Add developers by hand, fetch their details from PEID, or upload a spreadsheet</li>
              <li><Icon name="check" size={16} />Private resume storage: only your company can open a resume</li>
              <li><Icon name="check" size={16} />Inbox for client chats with email alerts and interview cards</li>
              <li><Icon name="check" size={16} />Mark developers as hired, hide or remove them any time</li>
              <li><Icon name="check" size={16} />Billing tab with slots, active listings, invoices, payments and refunds</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="What we hide, what we show" title="Your developers' details stay private" text="Clients see a developer's name, experience, skills and match score. After they sign in, they also see education, projects, work history, your company name and your contact person. Phone numbers, emails, resumes and your social profiles are never shown." />
          <div className="grid grid-3">
            <div className="point"><span className="icon"><Icon name="lock" /></span><h3>Developer contact details</h3><p>Visible to your company only. Clients reach you through the platform chat.</p></div>
            <div className="point"><span className="icon"><Icon name="file" /></span><h3>Resumes</h3><p>Uploaded by you, stored privately, never shown to clients or visitors.</p></div>
            <div className="point"><span className="icon"><Icon name="shield" /></span><h3>Your contact details</h3><p>Phone, email and LinkedIn are kept off every public and client-facing page.</p></div>
          </div>
        </div>
      </section>

      <section className="section ink">
        <div className="container" style={{ textAlign: 'center' }}>
          <h2>Ready to fill your bench?</h2>
          <p className="muted" style={{ maxWidth: 520, margin: '0 auto 24px', fontSize: '1.1rem' }}>Create your company profile in a few minutes. Our team reviews it, and your developers go live once you are approved.</p>
          <Link href="/signup/company" className="btn btn-copper btn-lg">Create company account</Link>
        </div>
      </section>
    </>
  );
}
