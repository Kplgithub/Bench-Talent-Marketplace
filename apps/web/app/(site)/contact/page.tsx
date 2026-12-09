import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteInfo, seoFor } from '@/lib/api';
import { SITE_URL } from '@/lib/brand';
import { Breadcrumbs, Icon, JsonLd } from '@/components/ui';
import { ContactForm, TopicCards } from './form';
import './contact.css';

const FALLBACK_TITLE = 'Contact us: hiring, listing and account help';
const FALLBACK_DESC = 'Questions about hiring a bench developer, listing your bench or your account? Email us or send a message. We reply within one working day.';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await seoFor('/contact');
  const title = seo?.title && seo.title !== 'Contact' ? seo.title : FALLBACK_TITLE;
  const description = seo?.description || FALLBACK_DESC;
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/contact` },
    openGraph: { title, description, url: `${SITE_URL}/contact`, images: [{ url: '/images/contact/support-desk-1200.webp', width: 1200, height: 800 }] },
  };
}

/* Real photos (licensed from Adobe Stock), served as WebP in four widths. */
function Photo({ name, alt, sizes = '(max-width: 900px) calc(100vw - 40px), 560px', priority }: { name: string; alt: string; sizes?: string; priority?: boolean }) {
  const base = `/images/contact/${name}`;
  return (
    <img
      className="ct-photo"
      src={`${base}-960.webp`}
      srcSet={`${base}-480.webp 480w, ${base}-640.webp 640w, ${base}-960.webp 960w, ${base}-1200.webp 1200w`}
      sizes={sizes}
      alt={alt}
      width={1200}
      height={800}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
    />
  );
}

const FAQ = [
  { q: 'How soon will I get a reply?', a: 'Within one working day, Monday to Friday. Most messages get an answer the same day.' },
  { q: 'Why do you ask for a company email?', a: 'Everyone on the platform is a business: clients hiring developers and IT companies listing them. A company email helps us know who we are talking to, so personal addresses such as Gmail or Yahoo are not accepted.' },
  { q: 'I am a company. How do I get a refund for a slot?', a: 'If a developer is not hired by the end of the paid month, 50% of the slot amount comes back to you automatically. Write to us if a refund has not reached you.' },
  { q: 'How long does company approval take?', a: 'Our team checks new companies within one to two working days. If yours is taking longer, send us a message with your company name.' },
  { q: 'Who can see the message I send?', a: 'Only our support team. We use your details to answer you and never share them with clients, companies or anyone else.' },
];

export default async function ContactPage() {
  const info = await getSiteInfo();
  const email = info.site.contactEmail;

  return (
    <div className="ct">
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: FALLBACK_TITLE,
        url: `${SITE_URL}/contact`,
        description: FALLBACK_DESC,
        mainEntity: {
          '@type': 'Organization',
          name: info.site.siteName,
          url: SITE_URL,
          email,
          contactPoint: { '@type': 'ContactPoint', email, contactType: 'customer support', availableLanguage: ['English'] },
        },
      }} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Contact', item: `${SITE_URL}/contact` },
        ],
      }} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />

      {/* 1. Hero */}
      <section className="ct-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />
          <div className="ct-hero-grid">
            <div>
              <span className="ct-eyebrow">Contact</span>
              <h1>Contact us</h1>
              <p className="lede">Hiring a developer, listing your bench or stuck with your account? Write to us. A real person from our team reads every message.</p>
              <div className="ct-chips">
                <a className="ct-chip" href={`mailto:${email}`}><Icon name="mail" size={18} /><span><small>Email</small>{email}</span></a>
                <span className="ct-chip"><Icon name="clock" size={18} /><span><small>Reply time</small>Within one working day</span></span>
              </div>
              <div className="ct-actions">
                <a href="#send" className="btn btn-primary btn-lg">Send a message <Icon name="arrow" size={16} /></a>
                <a href={`mailto:${email}`} className="btn btn-outline btn-lg">Email us</a>
              </div>
            </div>
            <div className="ct-hero-media">
              <div className="ct-frame">
                <Photo name="support-desk" alt="A member of the support team smiling at her desk with a laptop" priority sizes="(max-width: 900px) calc(100vw - 40px), 560px" />
              </div>
              <div className="ct-float" aria-hidden="true">
                <span className="ct-dot" />
                <div><strong>Message received</strong><small>We will reply by email</small></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Topic cards */}
      <section className="ct-section">
        <div className="container">
          <div className="ct-head center">
            <span className="ct-eyebrow">How can we help</span>
            <h2>What would you like to talk about?</h2>
            <p>Pick a topic and the form below opens with it already chosen.</p>
          </div>
          <TopicCards />
        </div>
      </section>

      {/* 3. Form with side box */}
      <section className="ct-section ct-alt" id="send">
        <div className="container ct-form-grid">
          <aside className="ct-side">
            <div className="ct-frame small">
              <Photo name="email-reply" alt="A team member replying to an email on his laptop with a cup of coffee" sizes="(max-width: 900px) calc(100vw - 40px), 440px" />
            </div>
            <div className="ct-side-box">
              <h2>Prefer email?</h2>
              <p>Write to <a href={`mailto:${email}`}>{email}</a> from your company email.</p>
              <h3>What happens next</h3>
              <ol className="ct-next">
                <li><span>1</span><div><strong>We read your message</strong><p>Every message goes to a real person on our team.</p></div></li>
                <li><span>2</span><div><strong>The right person replies</strong><p>You get an answer by email within one working day.</p></div></li>
                <li><span>3</span><div><strong>We help you finish</strong><p>Whether that is hiring, listing your bench or fixing your account.</p></div></li>
              </ol>
            </div>
          </aside>
          <div className="ct-form-card">
            <ContactForm />
          </div>
        </div>
      </section>

      {/* 4. FAQ */}
      <section className="ct-section">
        <div className="container">
          <div className="ct-head center">
            <span className="ct-eyebrow">Before you write</span>
            <h2>Common questions</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <div className="answer">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Photo strip and CTA */}
      <section className="ct-section ct-cta">
        <div className="container">
          <div className="ct-strip">
            <div className="ct-frame"><Photo name="team-meeting" alt="Our team talking through client questions around an office table" sizes="(max-width: 700px) calc(100vw - 40px), 640px" /></div>
            <div className="ct-frame"><Photo name="colleagues-chat" alt="Two colleagues smiling and talking over coffee at the office" sizes="(max-width: 700px) calc(100vw - 40px), 640px" /></div>
          </div>
          <div className="ct-cta-box">
            <div>
              <h2>Ready to get started?</h2>
              <p>Search developers on the bench of approved IT companies, or list your own bench for free.</p>
            </div>
            <div className="ct-actions">
              <Link href="/search" className="btn btn-copper btn-lg">Find developers <Icon name="arrow" size={16} /></Link>
              <Link href="/signup/company" className="btn btn-light btn-lg">List your bench</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
