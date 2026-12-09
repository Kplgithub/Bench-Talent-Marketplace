import type { Metadata } from 'next';
import { breadcrumbLd, faqLd } from '@/lib/schema';
import Link from 'next/link';
import { getSiteInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { Icon, JsonLd } from '@/components/ui';
import './for-companies.css';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/for-companies',
    title: 'List your bench developers and get contract projects',
    description: 'IT companies list developers on the bench for free, get found by clients searching by skill or job description, approve requests and pay only then.',
  });
}

/* Real photos (licensed from Adobe Stock), served as WebP in four widths. */
function Photo({ name, alt, sizes = '(max-width: 900px) calc(100vw - 40px), 600px', priority, className = '' }: { name: string; alt: string; sizes?: string; priority?: boolean; className?: string }) {
  const base = `/images/for-companies/${name}`;
  return (
    <img
      className={`fc-photo ${className}`}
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

function Head({ eyebrow, title, text, center }: { eyebrow: string; title: string; text?: string; center?: boolean }) {
  return (
    <div className={`fc-head${center ? ' center' : ''}`}>
      <span className="fc-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

export default async function ForCompaniesPage() {
  const info = await getSiteInfo().catch(() => null);
  const refund = info?.pricing?.refundPercent ?? 50;
  const days = info?.pricing?.listingDays ?? 30;

  const faqs: [string, string][] = [
    ['Does it cost anything to list developers?', 'No. Creating a company account and listing developers is free. You pay only when you approve a client request for one of your developers.'],
    ['What exactly do I pay for?', `One slot covers one developer for ${days} days. The slot starts when you approve a client's request. If you already have a free slot, it is used; otherwise you pay at that moment.`],
    ['What if the client does not hire the developer?', `If the developer is not marked hired by the end of the slot, ${refund}% of the slot price is refunded automatically to the card or account you paid from.`],
    ['Who marks a developer as hired?', 'Your company does, from the company area. That is what stops the refund and closes the slot.'],
    ['Can clients contact my developers directly?', 'No. Developer phone numbers, emails and resumes are never shown. Clients talk to your company through the platform chat.'],
    ['When does a client see my company name?', 'Only after you approve their request. Until then they see the developer profile without your company name or contact person.'],
    ['How does verification work?', 'You submit your company documents from your profile. Our team checks them and adds a verified badge. Any one-time fee is shown before you pay.'],
    ['Can my colleagues use the same account?', 'Yes. The account owner can invite team members by work email and remove them any time.'],
    ['Can I add many developers at once?', 'Yes. Upload a spreadsheet, fetch details by PEID, or add developers one by one with the form.'],
    ['Which email can I sign up with?', 'A work email on your company domain. Free mailboxes like Gmail are not accepted, which keeps every listed company genuine.'],
  ];

  return (
    <div className="fc">
      <JsonLd data={breadcrumbLd([{ label: 'For companies' }], '/for-companies')} />
      <JsonLd data={faqLd(faqs.map(([q, a]) => ({ q, a })))} />
      {/* 1. Hero */}
      <section className="fc-hero">
        <div className="container fc-hero-grid">
          <div className="fc-hero-copy">
            <span className="fc-eyebrow">For IT companies</span>
            <h1>Turn your bench into billable projects</h1>
            <p className="fc-lede">List the developers who are between projects. Clients searching by skill or pasting a job description find them, send a request, and you decide who to work with.</p>
            <div className="fc-actions">
              <Link href="/signup/company" className="btn btn-copper btn-lg">List your bench free</Link>
              <a href="#how" className="btn btn-outline btn-lg">See how it works</a>
            </div>
            <ul className="fc-hero-points">
              <li><Icon name="check" size={16} />Free to list</li>
              <li><Icon name="check" size={16} />Pay only when you approve</li>
              <li><Icon name="check" size={16} />{refund}% back if not hired</li>
            </ul>
          </div>
          <div className="fc-hero-media">
            <Photo name="team-meeting" alt="An IT company team discussing a new client project around a desk" priority sizes="(max-width: 900px) calc(100vw - 40px), 580px" />
            <div className="fc-float fc-float-a" aria-hidden="true">
              <span className="fc-dot green" />
              <div><strong>Request approved</strong><small>React developer · 4 yrs</small></div>
            </div>
            <div className="fc-float fc-float-b" aria-hidden="true">
              <small>Profile score</small>
              <strong>92%</strong>
              <span className="fc-mini-bar"><span style={{ width: '92%' }} /></span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust strip */}
      <section className="fc-strip" aria-label="Key terms">
        <div className="container fc-strip-grid">
          <div><Icon name="users" size={22} /><span><strong>Free listing</strong>Add as many developers as you have</span></div>
          <div><Icon name="card" size={22} /><span><strong>Pay on approval</strong>Nothing upfront to get found</span></div>
          <div><Icon name="clock" size={22} /><span><strong>{refund}% auto refund</strong>If the developer is not hired</span></div>
          <div><Icon name="lock" size={22} /><span><strong>Private details</strong>No phone, email or resume shown</span></div>
        </div>
      </section>

      {/* 3. Cost of the bench */}
      <section className="fc-section">
        <div className="container fc-split">
          <div className="fc-media-frame">
            <Photo name="developer-laptop" alt="A developer working on a laptop while waiting for the next project" />
          </div>
          <div>
            <Head eyebrow="Why it matters" title="An idle developer still draws a salary" text="When a project ends early or a deal slips, good engineers sit on the bench. Each week costs you salary, office space and morale, with nothing billed. Sales outreach takes weeks; clients here are already looking." />
            <ul className="fc-cost">
              <li><span className="fc-cost-ico"><Icon name="clock" /></span><div><strong>Fewer idle weeks</strong><p>Once your company is approved, new developers are searchable right away.</p></div></li>
              <li><span className="fc-cost-ico"><Icon name="briefcase" /></span><div><strong>No sales team needed</strong><p>Clients come to you with a skill or a job description in hand.</p></div></li>
              <li><span className="fc-cost-ico"><Icon name="users" /></span><div><strong>Keep your people</strong><p>Billable work keeps good engineers from leaving.</p></div></li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4. How it works */}
      <section className="fc-section fc-alt" id="how">
        <div className="container">
          <Head eyebrow="How it works" title="Five steps from bench to billing" center />
          <ol className="fc-steps">
            <li><span className="fc-step-n">1</span><h3>Sign up</h3><p>Create a company account with your work email.</p></li>
            <li><span className="fc-step-n">2</span><h3>Get approved</h3><p>Our team reviews your company before developers go live.</p></li>
            <li><span className="fc-step-n">3</span><h3>Add developers</h3><p>Skills, experience, projects and availability.</p></li>
            <li><span className="fc-step-n">4</span><h3>Approve requests</h3><p>A client shortlists; you approve and the slot starts.</p></li>
            <li><span className="fc-step-n">5</span><h3>Mark hired</h3><p>Close the deal. If it does not happen, the refund is automatic.</p></li>
          </ol>
        </div>
      </section>

      {/* 5. Three ways to add developers */}
      <section className="fc-section">
        <div className="container">
          <Head eyebrow="Adding developers" title="Three ways to put your bench online" text="Use whichever fits your team. You can edit, hide or remove a developer any time." />
          <div className="fc-cards-3">
            <article className="fc-card">
              <span className="fc-card-ico"><Icon name="file" /></span>
              <h3>Fill the form</h3>
              <p>Role, skills with years, education, work history, projects, availability date, engagement type and rate.</p>
            </article>
            <article className="fc-card">
              <span className="fc-card-ico"><Icon name="bolt" /></span>
              <h3>Fetch by PEID</h3>
              <p>Enter a developer&apos;s PEID and their saved details are filled in for you to check and publish.</p>
            </article>
            <article className="fc-card">
              <span className="fc-card-ico"><Icon name="upload" /></span>
              <h3>Bulk upload</h3>
              <p>Have a long list? Upload a spreadsheet and add many developers in one go.</p>
            </article>
          </div>
        </div>
      </section>

      {/* 6. How clients find you */}
      <section className="fc-section fc-alt">
        <div className="container fc-split reverse">
          <div>
            <Head eyebrow="Getting found" title="Clients search the way they think" text="A client types a skill like Angular or Node.js, or pastes a full job description. Each developer gets a match score, and the best fits come first." />
            <ul className="fc-ticks">
              <li><Icon name="search" size={18} />Search by skill, experience and availability</li>
              <li><Icon name="file" size={18} />Job description matching with a score on every card</li>
              <li><Icon name="star" size={18} />Complete, verified profiles rank higher</li>
            </ul>
          </div>
          <div className="fc-media-stack">
            <Photo name="engineer-desk" alt="A software engineer writing code at a desk with several screens" />
            <div className="fc-dev-card" aria-hidden="true">
              <div className="fc-dev-top">
                <span className="fc-avatar">AK</span>
                <div><strong>Senior Angular developer</strong><small>6 yrs · Available now</small></div>
                <span className="fc-match">94%<small>match</small></span>
              </div>
              <div className="fc-tags"><span>Angular</span><span>TypeScript</span><span>RxJS</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Hire request flow */}
      <section className="fc-section">
        <div className="container fc-split">
          <div className="fc-media-frame">
            <Photo name="handshake" alt="Two business people shaking hands after agreeing on a project" />
          </div>
          <div>
            <Head eyebrow="Hire requests" title="You stay in control of every request" text="Your company name and contact person stay hidden until you say yes. Decline anything that is not a fit." />
            <ol className="fc-flow">
              <li><strong>Client shortlists</strong><span>They pick your developer and send a request.</span></li>
              <li><strong>You review</strong><span>See the request in your company area, with an email alert.</span></li>
              <li><strong>You approve</strong><span>The client now sees your company name and can chat with you.</span></li>
              <li><strong>Interview and hire</strong><span>Talk, schedule interviews, and mark the developer hired.</span></li>
            </ol>
          </div>
        </div>
      </section>

      {/* 8. Payment and refund */}
      <section className="fc-section fc-ink">
        <div className="container">
          <Head eyebrow="Payment and refund" title="Pay only when a client is serious" text={`One slot means one developer for ${days} days. It starts when you approve a client request.`} center />
          <div className="fc-timeline">
            <div className="fc-tl"><span className="fc-tl-day">Day 0</span><h3>List free</h3><p>Developers are live and searchable at no cost.</p></div>
            <div className="fc-tl"><span className="fc-tl-day">Approval</span><h3>Slot starts</h3><p>You pay for the slot, or a free slot is used.</p></div>
            <div className="fc-tl"><span className="fc-tl-day">During</span><h3>Hire</h3><p>Mark the developer hired when the deal closes.</p></div>
            <div className="fc-tl"><span className="fc-tl-day">Day {days}</span><h3>{refund}% back</h3><p>Not hired? The refund goes out automatically.</p></div>
          </div>
          <p className="fc-note">Invoices, payments and refunds are all listed in the Billing tab of your company area.</p>
        </div>
      </section>

      {/* 9. Profile score */}
      <section className="fc-section">
        <div className="container fc-split reverse">
          <div>
            <Head eyebrow="Profile score" title="A fuller profile is seen first" text="Every company gets a score out of 100. When two developers match a search equally, the one from the higher scoring company is shown first. Below 100%, you show up lower." />
            <p className="fc-small">Fill the gaps shown in your company area to reach 100%.</p>
          </div>
          <div className="fc-score">
            <div className="fc-score-ring" aria-hidden="true"><span>100</span><small>max score</small></div>
            <ul>
              <li><span>Company verified</span><b>10%</b><span className="fc-bar"><span style={{ width: '10%' }} /></span></li>
              <li><span>Company profile complete</span><b>20%</b><span className="fc-bar"><span style={{ width: '20%' }} /></span></li>
              <li><span>Developer profiles complete</span><b>70%</b><span className="fc-bar"><span style={{ width: '70%' }} /></span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* 10. Verified badge */}
      <section className="fc-section fc-alt">
        <div className="container fc-split">
          <div className="fc-media-frame portrait">
            <Photo name="founder-portrait" alt="A confident company founder standing outside an office building" />
            <span className="fc-badge-chip"><Icon name="shield" size={16} />Verified company</span>
          </div>
          <div>
            <Head eyebrow="Verification" title="Show clients you are the real thing" text="Submit your company documents from your profile. Our team checks them and adds a verified badge to your company." />
            <ul className="fc-ticks">
              <li><Icon name="shield" size={18} />Verified badge on your company card and page</li>
              <li><Icon name="star" size={18} />Adds 10% to your profile score</li>
              <li><Icon name="card" size={18} />Any one-time fee is shown before you pay</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 11. Featured developer */}
      <section className="fc-section">
        <div className="container fc-featured">
          <div>
            <Head eyebrow="Featured listing" title="Put a developer at the top" text="Need someone placed quickly? Feature that developer and they appear above regular results in search, with a Featured label. Buying again extends the period." />
            <Link href="/signup/company" className="btn btn-primary">Start listing</Link>
          </div>
          <div className="fc-feat-list" aria-hidden="true">
            <div className="fc-feat-row on"><span className="fc-avatar">RS</span><div><strong>Node.js developer</strong><small>5 yrs</small></div><span className="badge badge-copper">Featured</span></div>
            <div className="fc-feat-row"><span className="fc-avatar">PM</span><div><strong>Node.js developer</strong><small>4 yrs</small></div></div>
            <div className="fc-feat-row"><span className="fc-avatar">VG</span><div><strong>Node.js developer</strong><small>3 yrs</small></div></div>
          </div>
        </div>
      </section>

      {/* 12. Requirements and proposals */}
      <section className="fc-section fc-alt">
        <div className="container">
          <Head eyebrow="Client requirements" title="Do not wait to be found. Answer a requirement." text="Clients post what they need: skills, experience, budget and start date. Browse open requirements and propose the developer who fits." center />
          <div className="fc-req">
            <div className="fc-req-card">
              <div className="fc-req-top"><strong>Need 2 React Native developers</strong><span className="badge badge-green">Open</span></div>
              <p>3+ years · Full time · Start in 2 weeks</p>
              <div className="fc-tags"><span>React Native</span><span>Redux</span><span>Firebase</span></div>
            </div>
            <div className="fc-req-arrow" aria-hidden="true"><Icon name="arrow" size={22} /></div>
            <div className="fc-req-card prop">
              <div className="fc-req-top"><strong>Your proposal</strong><span className="badge badge-ink">Sent</span></div>
              <p>Your developer, a short note, your rate and start date.</p>
              <div className="fc-tags"><span>React Native</span><span>4 yrs</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* 13. Chat, interviews, offers */}
      <section className="fc-section">
        <div className="container fc-split reverse">
          <div>
            <Head eyebrow="Talk and close" title="Chat, interviews and offers in one inbox" text="Every client conversation lives in your company inbox, with email alerts so nothing waits. Schedule interviews as cards inside the chat, and receive offers in the same place." />
            <ul className="fc-ticks">
              <li><Icon name="chat" size={18} />One thread per client and developer</li>
              <li><Icon name="calendar" size={18} />Interview cards with date, time and link</li>
              <li><Icon name="mail" size={18} />Email alerts for new messages and requests</li>
            </ul>
          </div>
          <div className="fc-media-frame">
            <Photo name="video-call" alt="A video interview with a grid of colleagues on screen" />
          </div>
        </div>
      </section>

      {/* 14. Team and analytics */}
      <section className="fc-section fc-alt">
        <div className="container fc-split">
          <div className="fc-media-frame">
            <Photo name="team-office" alt="Colleagues working together on laptops in a bright office" />
          </div>
          <div>
            <Head eyebrow="Team and analytics" title="Your whole team, and numbers that show what works" text="Invite colleagues by work email so sales and delivery can answer clients together. Analytics show where your developers stand." />
            <div className="fc-metrics">
              <span>Search appearances</span><span>Profile views</span><span>Chats</span><span>Interviews</span><span>Offers</span><span>Hired</span>
            </div>
          </div>
        </div>
      </section>

      {/* 15. Privacy */}
      <section className="fc-section">
        <div className="container">
          <Head eyebrow="Privacy" title="What clients see, and what they never see" center />
          <div className="fc-privacy">
            <div className="fc-priv yes">
              <h3><Icon name="check" size={18} />Shown to clients</h3>
              <ul><li>Role, experience and skills</li><li>Match score</li><li>Education, projects and work history after sign in</li><li>Your company name after you approve</li></ul>
            </div>
            <div className="fc-priv no">
              <h3><Icon name="lock" size={18} />Never shown</h3>
              <ul><li>Developer phone and email</li><li>Resumes (stored privately)</li><li>Your phone, email and social profiles</li><li>Anything before you approve a request</li></ul>
            </div>
          </div>
        </div>
      </section>

      {/* 16. Reviews */}
      <section className="fc-section fc-alt">
        <div className="container fc-split reverse">
          <div>
            <Head eyebrow="Reviews" title="Build a record clients trust" text="After a hire, the client is asked to review your company. Reviews show on your company page. If a review rated 3 or less looks unfair, ask our team to check it." />
          </div>
          <div className="fc-review" aria-hidden="true">
            <div className="fc-review-stars">{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={18} />)}</div>
            <p>&ldquo;The developer joined within a week and fit straight into our sprint.&rdquo;</p>
            <small>Example review after a hire</small>
          </div>
        </div>
      </section>

      {/* 17. FAQ */}
      <section className="fc-section">
        <div className="container fc-faq-wrap">
          <Head eyebrow="Questions" title="What companies ask us" />
          <div className="faq">
            {faqs.map(([q, a]) => (
              <details key={q}><summary>{q}</summary><div className="answer">{a}</div></details>
            ))}
          </div>
        </div>
      </section>

      {/* 18. Final call to action */}
      <section className="fc-cta">
        <Photo name="team-terrace" alt="" className="fc-cta-bg" sizes="100vw" />
        <div className="container fc-cta-inner">
          <h2>Your bench is ready. Clients are searching.</h2>
          <p>Create your company account in a few minutes. Once approved, your developers go live.</p>
          <Link href="/signup/company" className="btn btn-copper btn-lg">Create company account</Link>
        </div>
      </section>
    </div>
  );
}
