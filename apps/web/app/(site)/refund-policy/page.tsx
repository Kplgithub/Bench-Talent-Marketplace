import type { Metadata } from 'next';
import Link from 'next/link';
import { api } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { breadcrumbLd, faqLd } from '@/lib/schema';
import { Icon, JsonLd } from '@/components/ui';
import './refund.css';

const PATH = '/refund-policy';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: PATH,
    title: 'Refund Policy: held payments, hires and full refunds',
    description: 'When a client shortlists your developer, the amount you pay is held. Hired: it becomes our fee. Rejected: refunded in full to the same account.',
  });
}

const STEPS = [
  { icon: 'lock' as const, tag: 'Shortlisted', title: 'Your payment is held', body: 'You pay to open the chat with the client. The amount is held against that developer, not taken as a fee, and shows as held in Billing.' },
  { icon: 'check' as const, tag: 'Hired', title: 'It becomes our fee', body: 'If the client hires the developer, the held amount becomes our fee. From that point it is not refundable.' },
  { icon: 'arrow' as const, tag: 'Rejected', title: 'Full refund, same account', body: 'If the client rejects the developer, every rupee comes back, GST included, to the account or card you paid from.' },
];

const FAQ = [
  { q: 'Is any part of the amount kept if the client rejects my developer?', a: 'No. The full amount you paid, including GST, is refunded to the same account, card or UPI ID it came from.' },
  { q: 'How long does a refund take?', a: 'We start it as soon as the client rejects the developer. Banks and card networks usually show it within 5 to 7 working days. You can follow it in your Billing page.' },
  { q: 'Can the refund be sent to a different bank account?', a: 'No. For your safety, a refund only ever goes back to the source the payment came from.' },
  { q: 'Is there a time limit on a held amount?', a: 'No. The amount stays held until the client hires the developer or says they are not hiring.' },
  { q: 'What if another client hires the same developer?', a: 'Every other amount still held for that developer is refunded to you in full automatically, GST included.' },
  { q: 'Do clients get a refund of the hiring fee?', a: 'A client pays the hiring fee only when they decide to hire. Once the hire is confirmed, that fee is not refundable.' },
];

/** A short line without a full stop is a sub-heading; everything else is a paragraph. */
function isHeading(b: string) {
  return b.length < 60 && !b.includes('\n') && !/[.!?]$/.test(b);
}

export default async function RefundPolicyPage() {
  const legal = await api<any>('/api/public/content/legal', { revalidate: 300 });
  const doc: { title: string; body: string } = legal.refund;
  const blocks = doc.body.split(/\n{2,}/);
  // Group each heading with the paragraphs under it so every part gets its own anchor.
  const parts: { heading: string | null; paras: string[] }[] = [];
  for (const block of blocks) {
    // A heading may sit on its own line right above its paragraph.
    const [firstLine, ...rest] = block.split('\n');
    const b = rest.length && isHeading(firstLine) ? rest.join('\n') : block;
    if (b !== block) { parts.push({ heading: firstLine, paras: [b] }); continue; }
    if (isHeading(b)) parts.push({ heading: b, paras: [] });
    else if (parts.length) parts[parts.length - 1].paras.push(b);
    else parts.push({ heading: null, paras: [b] });
  }
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const toc = parts.filter((p) => p.heading).map((p) => ({ id: slug(p.heading!), label: p.heading! }));

  return (
    <div className="rf">
      <JsonLd data={breadcrumbLd([{ label: doc.title }], PATH)} />
      <JsonLd data={faqLd(FAQ)} />

      <section className="rf-hero">
        <div className="container">
          <nav className="rf-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span>{doc.title}</span></nav>
          <span className="rf-eyebrow">Payments</span>
          <h1>{doc.title}</h1>
          <p className="rf-lead">Your money is held, not spent, until the client decides. If they hire, it becomes our fee. If they do not, you get all of it back.</p>
        </div>
      </section>

      <section className="section rf-steps-sec">
        <div className="container">
          <h2 className="rf-h2">The rule in three steps</h2>
          <ol className="rf-steps">
            {STEPS.map((s, i) => (
              <li key={s.tag} className={`rf-step rf-step-${i + 1}`}>
                <span className="rf-step-icon"><Icon name={s.icon} size={20} /></span>
                <span className="rf-step-tag">{s.tag}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section rf-body-sec">
        <div className="container rf-layout">
          {toc.length > 0 && (
            <aside className="rf-toc" aria-label="On this page">
              <h2>On this page</h2>
              <ul>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.label}</a></li>)}</ul>
            </aside>
          )}
          <article className="prose rf-doc">
            {parts.map((p, i) => (
              <div key={i} className="rf-part">
                {p.heading && <h2 id={slug(p.heading)}>{p.heading}</h2>}
                {p.paras.map((t, j) => <p key={j}>{t}</p>)}
              </div>
            ))}
            <p className="rf-related">Read this together with our <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
          </article>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="section-head center">
            <span className="eyebrow">FAQ</span>
            <h2>Refund questions, answered</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p className="answer">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container rf-cta">
          <div>
            <h2>A refund looks wrong or late?</h2>
            <p>Send us the developer&apos;s name and the payment ID from your Billing page and we will look into it.</p>
          </div>
          <Link href="/contact" className="btn">Contact us</Link>
        </div>
      </section>
    </div>
  );
}
