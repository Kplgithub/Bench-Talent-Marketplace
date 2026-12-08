import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteInfo, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { formatINR } from '@/lib/format';
import { Icon, JsonLd } from '@/components/ui';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/pricing');
  return { title: seo?.title || 'Pricing for companies', description: seo?.description || 'One fixed price per developer per month for IT companies. Searching, shortlisting and chatting are free for clients.', alternates: { canonical: `${SITE_URL}/pricing` } };
}

export default async function PricingPage() {
  const info = await getSiteInfo();
  const p = info.pricing;
  const faq = [
    { q: 'What does one slot include?', a: `One slot lists one developer for ${p.listingDays} days from the day you list them. The listing appears in search, JD matching and on your company page.` },
    { q: `What happens if the developer is not hired in ${p.listingDays} days?`, a: `${p.refundPercent}% of that developer's fee is refunded automatically to your original payment method, and you get an email with the details. The refund shows in your Billing tab.` },
    { q: 'When is a developer counted as hired?', a: 'When you mark the developer as hired in your company area. Do this as soon as the client confirms, so the record is accurate.' },
    { q: 'Can I buy more slots later?', a: 'Yes. Add slots any time from the Billing tab. Unused slots stay available until you list a developer.' },
    { q: 'Do clients pay anything?', a: 'No. Clients search, shortlist, chat and schedule interviews for free.' },
    { q: 'How do I pay?', a: 'By card, UPI or net banking at checkout through Razorpay. An invoice is generated for every payment.' },
  ];
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <section className="hero">
        <div className="container" style={{ textAlign: 'center', maxWidth: 760 }}>
          <span className="eyebrow" style={{ color: 'var(--copper)', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Pricing</span>
          <h1 style={{ margin: '10px auto 12px', maxWidth: '20ch' }}>One price per developer. Free for clients.</h1>
          <p className="lede" style={{ margin: '0 auto' }}>Companies pay a fixed amount for each developer they list, for one month at a time. Every developer costs the same, whatever their skill or seniority.</p>
        </div>
      </section>
      <section className="section alt">
        <div className="container grid grid-2" style={{ maxWidth: 900 }}>
          <div className="price-card">
            <h2 style={{ fontSize: '1.4rem' }}>For IT companies</h2>
            <div className="price">{formatINR(p.pricePerDeveloperPaise)} <small>/ developer / {p.listingDays} days</small></div>
            {p.gstPercent > 0 && <p className="small muted">Plus {p.gstPercent}% GST</p>}
            <ul className="check-list">
              <li><Icon name="check" size={16} />Choose how many developers to list and pay at checkout</li>
              <li><Icon name="check" size={16} />Each slot lists one developer for {p.listingDays} days</li>
              <li><Icon name="check" size={16} />{p.refundPercent}% refunded automatically if the developer is not hired in that time</li>
              <li><Icon name="check" size={16} />Fetch developer details from PEID, upload resumes privately</li>
              <li><Icon name="check" size={16} />Chat inbox with email alerts, reviews and a company rating</li>
              <li><Icon name="check" size={16} />Invoice for every payment, full history in your Billing tab</li>
            </ul>
            <div style={{ marginTop: 22 }}><Link href="/signup/company" className="btn btn-copper btn-block">List your bench</Link></div>
          </div>
          <div className="price-card">
            <h2 style={{ fontSize: '1.4rem' }}>For clients</h2>
            <div className="price">Free</div>
            <ul className="check-list">
              <li><Icon name="check" size={16} />Search by skill or upload a job description</li>
              <li><Icon name="check" size={16} />Full developer profiles and company names after sign up</li>
              <li><Icon name="check" size={16} />Shortlist as many developers as you like</li>
              <li><Icon name="check" size={16} />Chat with the company and schedule interviews</li>
              <li><Icon name="check" size={16} />Agree rates and terms directly with the company</li>
            </ul>
            <div style={{ marginTop: 22 }}><Link href="/signup/client" className="btn btn-primary btn-block">Create a free client account</Link></div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <h2 style={{ textAlign: 'center' }}>Pricing questions</h2>
          <div className="faq" style={{ marginTop: 24 }}>{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}</div>
        </div>
      </section>
    </>
  );
}
