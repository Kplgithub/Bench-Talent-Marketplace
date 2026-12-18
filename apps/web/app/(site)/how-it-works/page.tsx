import type { Metadata } from 'next';
import { breadcrumbLd } from '@/lib/schema';
import Link from 'next/link';
import { GuaranteeSection } from '@/components/guarantee';
import { pageMetadata } from '@/lib/seo';
import { Icon, JsonLd } from '@/components/ui';
import { Photo } from './photo';
import './how-it-works.css';

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: '/how-it-works',
    title: 'How bench developer hiring works, step by step',
    description: 'How clients search, shortlist and hire bench developers, and how IT companies list them, get approved and get paid. Match score, privacy and refunds.',
  });
}

const CLIENT_STEPS = [
  { icon: 'search', title: 'Search', body: 'Type the skill you need or paste your job description. Matching developers appear with a score out of 100.' },
  { icon: 'users', title: 'Create a free account', body: 'Sign in to open full profiles: education, work history, projects and skill years.' },
  { icon: 'list', title: 'Send a shortlist request', body: 'Shortlist the developers you like. Each one becomes a request to the company that employs them.' },
  { icon: 'check', title: 'Company approves', body: 'The company confirms the developer is free for you. Its name and contact details open up for you.' },
  { icon: 'chat', title: 'Chat, interview and hire', body: 'Talk in the built-in chat, send an interview time and agree terms with the company.' },
] as const;

const COMPANY_STEPS = [
  { title: 'Sign up with your work email', body: 'Use your company email. The email domain has to match your company name.' },
  { title: 'Get approved', body: 'Our team reviews the company before its developers appear to clients, so clients know who they are talking to.' },
  { title: 'Add your bench developers', body: 'Add each developer with skills, years, projects and availability. Listing is free.' },
  { title: 'Approve client requests', body: 'When a client shortlists a developer you get a request. Approve it when the developer is free.' },
  { title: 'Mark the developer hired', body: 'Once the client hires, mark it on the platform. Reviews from the client build your ranking.' },
] as const;

const FAQ = [
  { q: 'What is a bench developer?', a: 'A full-time employee of an IT company who is between projects. The company keeps paying them, so it is ready to place them with a client quickly.' },
  { q: 'Is it free to search?', a: 'Yes. Searching, opening profiles after sign-in and sending shortlist requests are free for clients.' },
  { q: 'Who employs the developer after I hire?', a: 'The developer stays an employee of their company. You agree the work, rate and duration with that company directly.' },
  { q: 'Why can I not see the company name at first?', a: 'Companies share their bench privately. The name and contact details open up as soon as the company approves your request.' },
  { q: 'How does a company pay?', a: 'Listing developers is free. The company pays for one slot, which covers one developer for one month, when it approves a client request.' },
  { q: 'What if the developer is not hired?', a: 'If the developer is not hired by the end of that month, the company gets 50% of the slot amount back automatically.' },
  { q: 'Can I interview the developer?', a: 'Yes. After approval you can chat with the company, send an interview time and a meeting link from the chat.' },
  { q: 'How is the match score calculated?', a: 'Skills covered count for 60%, role fit for 20% and experience fit for 20%. Among close scores, developers from stronger company profiles come first.' },
];

export default function HowItWorksPage() {
  return (
    <div className="hiw">
      <JsonLd data={breadcrumbLd([{ label: 'How it works' }], '/how-it-works')} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }} />

      {/* 1. Hero */}
      <section className="hiw-hero">
        <div className="container hiw-hero-grid">
          <div>
            <span className="hiw-eyebrow">How it works</span>
            <h1>From a search to a developer in your team</h1>
            <p className="lede">IT companies list their bench developers here. Clients find them, talk to the company and hire. Here is every step, for both sides.</p>
            <div className="hiw-actions">
              <Link href="/search" className="btn btn-primary btn-lg">Hire developers <Icon name="arrow" size={16} /></Link>
              <Link href="/signup/company" className="btn btn-outline btn-lg">List your bench</Link>
            </div>
            <ul className="hiw-ticks">
              <li><Icon name="check" size={16} /> Free to search</li>
              <li><Icon name="check" size={16} /> Full-time employees</li>
              <li><Icon name="check" size={16} /> Approved companies only</li>
            </ul>
          </div>
          <div className="hiw-hero-visual">
            <Photo name="hero-team" alt="A team of developers working together around a desk" priority sizes="(min-width: 900px) 560px, 100vw" />
            <div className="hiw-float hiw-float-a"><span className="dot" /> Request approved</div>
            <div className="hiw-float hiw-float-b"><Icon name="chat" size={16} /> Chat is open</div>
          </div>
        </div>
      </section>

      {/* 2. What is a bench developer */}
      <section className="section alt">
        <div className="container hiw-split">
          <Photo name="bench-developer" alt="A developer writing code at his desk" />
          <div>
            <span className="hiw-eyebrow">The basics</span>
            <h2>What is a bench developer?</h2>
            <p className="hiw-text">A bench developer is a full-time employee of an IT company who has just finished a project and is waiting for the next one. The company is already paying them, so they are ready to start with you quickly.</p>
            <ul className="hiw-checks">
              <li><Icon name="briefcase" size={18} /><span><strong>Real experience.</strong> They come straight off live client projects.</span></li>
              <li><Icon name="building" size={18} /><span><strong>Backed by a company.</strong> The employer handles payroll, equipment and day-to-day support.</span></li>
              <li><Icon name="clock" size={18} /><span><strong>Ready now.</strong> No long notice period before they can begin.</span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Choose your side */}
      <section className="section">
        <div className="container">
          <div className="hiw-head center">
            <span className="hiw-eyebrow">Pick your side</span>
            <h2>Who are you?</h2>
          </div>
          <div className="hiw-choose">
            <a href="#for-clients" className="hiw-choice">
              <span className="hiw-choice-icon"><Icon name="search" size={22} /></span>
              <h3>I want to hire developers</h3>
              <p>Startups, product teams and agencies who need a developer for a project.</p>
              <span className="hiw-link">See the client steps <Icon name="arrow" size={16} /></span>
            </a>
            <a href="#for-companies" className="hiw-choice copper">
              <span className="hiw-choice-icon"><Icon name="building" size={22} /></span>
              <h3>I run an IT company</h3>
              <p>Companies with developers on the bench who want them back on billable work.</p>
              <span className="hiw-link">See the company steps <Icon name="arrow" size={16} /></span>
            </a>
          </div>
        </div>
      </section>

      {/* 4. Client journey */}
      <section className="section alt" id="for-clients">
        <div className="container">
          <div className="hiw-head">
            <span className="hiw-eyebrow">For clients</span>
            <h2>Five steps to hire a developer</h2>
            <p>Searching and shortlisting are free. You only talk terms once the company has said yes.</p>
          </div>
          <div className="hiw-client">
            <ol className="hiw-steps">
              {CLIENT_STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="hiw-step-num">{i + 1}</span>
                  <div>
                    <h3><Icon name={s.icon} size={18} /> {s.title}</h3>
                    <p>{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="hiw-client-photo">
              <Photo name="client-interview" alt="A client interviewing a developer on a video call" sizes="(min-width: 900px) 480px, 100vw" />
              <Link href="/search" className="btn btn-primary">Start a search <Icon name="arrow" size={16} /></Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Match score */}
      <section className="section ink">
        <div className="container hiw-score">
          <div>
            <span className="hiw-eyebrow light">Match score</span>
            <h2>How we rank every developer</h2>
            <p className="muted">Every developer in your results gets a score out of 100, built from three parts. Among close scores, developers from stronger company profiles come first.</p>
          </div>
          <div className="hiw-bars">
            {[
              { label: 'Skills covered', pct: 60, note: 'How many of your skills they have, and whether their years in each reach what you asked.' },
              { label: 'Role fit', pct: 20, note: 'How close their role is to the one you need.' },
              { label: 'Experience fit', pct: 20, note: 'Whether total experience meets the years you asked for.' },
            ].map((b) => (
              <div className="hiw-bar" key={b.label}>
                <div className="hiw-bar-top"><strong>{b.label}</strong><span>{b.pct}%</span></div>
                <div className="hiw-bar-track"><span style={{ width: `${b.pct}%` }} /></div>
                <p>{b.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Company journey */}
      <section className="section" id="for-companies">
        <div className="container hiw-split reverse">
          <div>
            <span className="hiw-eyebrow">For IT companies</span>
            <h2>Put your bench back to work</h2>
            <p className="hiw-text">List developers who are between projects and let clients come to you.</p>
            <ol className="hiw-vsteps">
              {COMPANY_STEPS.map((s, i) => (
                <li key={s.title}><span className="hiw-step-num copper">{i + 1}</span><div><h3>{s.title}</h3><p>{s.body}</p></div></li>
              ))}
            </ol>
            <Link href="/signup/company" className="btn btn-copper">List your bench <Icon name="arrow" size={16} /></Link>
          </div>
          <Photo name="company-manager" alt="A company manager smiling at her desk" className="tall" sizes="(min-width: 900px) 520px, 100vw" />
        </div>
      </section>

      {/* 7. Privacy */}
      <section className="section alt">
        <div className="container hiw-split">
          <Photo name="privacy-developers" alt="Two developers working on code at their desks" />
          <div>
            <span className="hiw-eyebrow">Privacy</span>
            <h2>Your bench stays private until you say yes</h2>
            <p className="hiw-text">Clients see the developer, not the company, until the company approves the request.</p>
            <div className="hiw-privacy">
              <div className="hiw-privacy-col">
                <h3><Icon name="lock" size={18} /> Before approval</h3>
                <ul>
                  <li>Skills, years and projects</li>
                  <li>Match score</li>
                  <li>Company name hidden</li>
                  <li>Contact details hidden</li>
                </ul>
              </div>
              <div className="hiw-privacy-col open">
                <h3><Icon name="shield" size={18} /> After approval</h3>
                <ul>
                  <li>Company name and profile</li>
                  <li>Contact details</li>
                  <li>Chat with the company</li>
                  <li>Interview scheduling</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Payment and refund */}
      <section className="section">
        <div className="container">
          <div className="hiw-head center">
            <span className="hiw-eyebrow">Payment</span>
            <h2>Simple payment, with money back</h2>
            <p>Clients search for free. Companies pay only when a client wants their developer.</p>
          </div>
          <div className="hiw-pay">
            <div className="hiw-pay-card"><span className="hiw-pay-icon"><Icon name="users" size={22} /></span><h3>Listing is free</h3><p>Add as many bench developers as you have. No charge to list them.</p></div>
            <div className="hiw-pay-card"><span className="hiw-pay-icon"><Icon name="card" size={22} /></span><h3>Pay when you approve</h3><p>Approving a client request uses one slot: one developer for one month.</p></div>
            <div className="hiw-pay-card highlight"><span className="hiw-pay-icon"><Icon name="shield" size={22} /></span><h3>50% back if not hired</h3><p>If the developer is not hired by the end of that month, half the slot amount comes back automatically.</p></div>
          </div>
        </div>
      </section>

      {/* 8b. 48-hour replacement guarantee */}
      <section className="section alt">
        <div className="container">
          <div className="hiw-head">
            <span className="hiw-eyebrow">Guarantee</span>
            <h2>A replacement within 48 hours if a hire does not work out</h2>
          </div>
          <GuaranteeSection />
        </div>
      </section>

      {/* 9. Timeline */}
      <section className="section alt">
        <div className="container">
          <div className="hiw-head">
            <span className="hiw-eyebrow">Timeline</span>
            <h2>What a typical hire looks like</h2>
            <p>Every hire is different, but this is how it usually goes.</p>
          </div>
          <ol className="hiw-timeline">
            <li><span className="hiw-day">Day 1</span><h3>Search and shortlist</h3><p>Find matching developers and send requests in one sitting.</p></li>
            <li><span className="hiw-day">Day 1 to 2</span><h3>Company approves</h3><p>The company confirms availability and the chat opens.</p></li>
            <li><span className="hiw-day">Day 2 to 4</span><h3>Interview</h3><p>Send a time and a meeting link, and meet the developer.</p></li>
            <li><span className="hiw-day">Same week</span><h3>Developer starts</h3><p>Agree terms with the company and the developer joins your team.</p></li>
          </ol>
        </div>
      </section>

      {/* 10. Who uses it */}
      <section className="section">
        <div className="container">
          <div className="hiw-head center">
            <span className="hiw-eyebrow">Who it is for</span>
            <h2>Teams of every size hire from the bench</h2>
          </div>
          <div className="hiw-who">
            {[
              { name: 'startups', title: 'Startups', body: 'Add a developer for the next release without a long hiring round.', alt: 'A startup team planning around a table' },
              { name: 'agencies', title: 'Agencies', body: 'Take on a bigger project and add developers just for its length.', alt: 'An agency team looking at a screen together' },
              { name: 'enterprises', title: 'Larger companies', body: 'Fill a skill gap in an existing team with someone who has done it before.', alt: 'A team meeting in a large company office' },
            ].map((w) => (
              <article className="hiw-who-card" key={w.name}>
                <Photo name={w.name} alt={w.alt} sizes="(min-width: 900px) 420px, 100vw" />
                <div><h3>{w.title}</h3><p>{w.body}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Comparison */}
      <section className="section alt">
        <div className="container">
          <div className="hiw-head center">
            <span className="hiw-eyebrow">Compare</span>
            <h2>Bench hiring vs the usual way</h2>
          </div>
          <div className="hiw-table-wrap">
            <table className="hiw-table">
              <thead><tr><th scope="col"><span className="sr-only">Point</span></th><th scope="col" className="ours">Bench developer</th><th scope="col">Full-time hire</th><th scope="col">Freelancer</th></tr></thead>
              <tbody>
                <tr><th scope="row">Time to start</th><td data-label="Bench developer" className="ours">Days</td><td data-label="Full-time hire">1 to 3 months</td><td data-label="Freelancer">Days</td></tr>
                <tr><th scope="row">Notice period</th><td data-label="Bench developer" className="ours">None</td><td data-label="Full-time hire">Often 1 to 3 months</td><td data-label="Freelancer">None</td></tr>
                <tr><th scope="row">Employed and managed by a company</th><td data-label="Bench developer" className="ours">Yes</td><td data-label="Full-time hire">By you</td><td data-label="Freelancer">No</td></tr>
                <tr><th scope="row">Replacement if it does not work out</th><td data-label="Bench developer" className="ours">Ask the same company</td><td data-label="Full-time hire">New hiring round</td><td data-label="Freelancer">Find someone new</td></tr>
                <tr><th scope="row">Long-term cost</th><td data-label="Bench developer" className="ours">Only for the project</td><td data-label="Full-time hire">Salary and benefits</td><td data-label="Freelancer">Only for the project</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 12. FAQ and final call to action */}
      <section className="section">
        <div className="container hiw-faq-wrap">
          <div className="hiw-head">
            <span className="hiw-eyebrow">Questions</span>
            <h2>Frequently asked questions</h2>
            <p>Anything else? <Link href="/contact">Contact us</Link>.</p>
          </div>
          <div className="hiw-faq">
            {FAQ.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
        </div>
        <div className="container">
          <div className="hiw-cta">
            <Photo name="hire-handshake" alt="A client and a company shaking hands after agreeing a hire" sizes="(min-width: 1320px) 1280px, 100vw" />
            <div className="hiw-cta-body">
              <h2>Ready to meet your next developer?</h2>
              <p>Search is free. See who is available today.</p>
              <div className="hiw-actions">
                <Link href="/search" className="btn btn-copper btn-lg">Start a search <Icon name="arrow" size={16} /></Link>
                <Link href="/signup/company" className="btn btn-lg hiw-btn-light">List your bench</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
