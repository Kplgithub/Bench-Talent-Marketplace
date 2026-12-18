import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { breadcrumbLd } from '@/lib/schema';
import { formatINR } from '@/lib/format';
import { Icon, JsonLd } from '@/components/ui';
import { CostCalculator } from './calculator';
import './pricing.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/pricing',
    title: 'Pricing and hiring cost calculator',
    description: 'Searching, shortlisting and chatting are free. See the one-time hiring fee and work out what hiring 5 developers for 3 months will cost.',
  });
}

export default async function PricingPage() {
  const info = await getSiteInfo();
  const p = info.pricing;
  const gst = p.gstPercent > 0 ? ` plus ${p.gstPercent}% GST` : '';
  const fee = p.hireFeePaise > 0 ? formatINR(p.hireFeePaise) : null;
  const faq = [
    { q: 'Is it free to search and shortlist?', a: 'Yes. Searching, opening profiles after sign-in, shortlisting and chatting with companies are free for clients.' },
    { q: 'What is the hiring fee?', a: fee ? `A one-time fee of ${fee}${gst} for each developer you hire, paid when you confirm the hire. It is not charged again for the months the developer works with you.` : 'Hiring through the platform is free at the moment.' },
    { q: 'Who sets the developer\u2019s monthly rate?', a: 'The company that employs the developer. You agree the rate, duration and terms with the company in the chat, and the company bills you for the developer\u2019s work.' },
    { q: 'What does a company pay?', a: `Listing developers is free. When a client shortlists a developer, the company pays ${formatINR(p.unlockPricePaise)}${gst} to open the chat. We hold it until the client decides: it becomes our fee only if the client hires, otherwise it is refunded in full.` },
    { q: 'How accurate is the calculator?', a: 'It is an estimate for planning a budget. The final cost depends on the rate each company quotes and the tax on its invoice.' },
  ];

  return (
    <div className="pc">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />
      <JsonLd data={breadcrumbLd([{ label: 'Home', href: '/' }, { label: 'Pricing' }], '/pricing')} />

      <section className="pc-hero">
        <div className="container">
          <span className="pc-eyebrow">Pricing</span>
          <h1>Free to search. Pay only when you hire.</h1>
          <p className="lede">Clients pay a one-time hiring fee per developer. Companies list their bench for free. Use the calculator to see what a team will cost.</p>
          <a href="#calculator" className="btn btn-copper btn-lg">Work out your cost</a>
        </div>
      </section>

      <section className="section">
        <div className="container pc-plans">
          <div className="price-card">
            <h2>For clients</h2>
            <div className="price">{fee ?? 'Free'} {fee && <small>/ developer, one time{gst}</small>}</div>
            <ul className="check-list">
              <li><Icon name="check" size={16} />Search by skill or by typing a job description</li>
              <li><Icon name="check" size={16} />Shortlist and chat with companies for free</li>
              <li><Icon name="check" size={16} />{fee ? 'Hiring fee paid once, when you confirm the hire' : 'No fee when you hire'}</li>
              <li><Icon name="check" size={16} />Monthly rate agreed directly with the company</li>
            </ul>
            <Link href="/search" className="btn btn-copper btn-block">Find developers</Link>
          </div>
          <div className="price-card">
            <h2>For IT companies</h2>
            <div className="price">Free <small>to list developers</small></div>
            <ul className="check-list">
              <li><Icon name="check" size={16} />List every developer on your bench at no cost</li>
              <li><Icon name="check" size={16} />{formatINR(p.unlockPricePaise)}{gst} to open the chat when a client shortlists</li>
              <li><Icon name="check" size={16} />Held by us, kept only if the client hires</li>
              <li><Icon name="check" size={16} />Full refund if the client says no</li>
            </ul>
            <Link href="/signup/company" className="btn btn-block">List your bench</Link>
          </div>
        </div>
      </section>

      <section className="section alt" id="calculator">
        <div className="container">
          <h2 className="pc-h2">Hiring cost calculator</h2>
          <p className="muted pc-sub">For example: 5 developers for 3 months. Change the numbers to match your project.</p>
          <CostCalculator hireFeePaise={p.hireFeePaise} gstPercent={p.gstPercent} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="pc-h2">Pricing questions</h2>
          <div className="faq">{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><div className="answer">{f.a}</div></details>)}</div>
          <p className="muted pc-sub" style={{ marginTop: 20 }}>Refund details are in our <Link href="/refund-policy">Refund Policy</Link>.</p>
        </div>
      </section>
    </div>
  );
}
