/** Demo blog categories and posts used by the seed. Plain, honest hiring content; no marketing fluff. */
import { BRAND_NAME } from '@benchhire/shared';

export const BLOG_CATEGORIES = [
  { name: 'Hiring guides', slug: 'hiring-guides', description: 'How to hire bench developers well.', sort: 10 },
  { name: 'For companies', slug: 'for-companies', description: 'Listing, pricing and getting hired.', sort: 20 },
  { name: 'Product updates', slug: 'product-updates', description: 'What changed on the platform.', sort: 30 },
];

export interface DemoPost { title: string; category: string; tags: string[]; excerpt: string; body: string; daysAgo: number; author: string; }

export const BLOG_POSTS: DemoPost[] = [
  {
    title: 'How to hire a bench developer in 7 days', category: 'hiring-guides', tags: ['hiring', 'process', 'contract staffing'], daysAgo: 20, author: `${BRAND_NAME} Team`,
    excerpt: 'A week-long plan for going from requirement to a working developer, without the usual back and forth.',
    body: `<p>Most delays in contract hiring come from unclear requirements, not from a shortage of developers. This is the plan we see work again and again.</p>
<h2>Day 1: Write the requirement in one paragraph</h2><p>Name the role, the two or three skills that matter, the minimum experience, the start date and the duration. Skip the long list of nice-to-haves. A one-paragraph requirement gets faster, better replies.</p>
<h2>Day 2: Shortlist five profiles</h2><p>Use the search with the exact skill and years. Open each profile and check projects, not just the skill list. Shortlist five, no more.</p>
<h2>Day 3 and 4: Interview</h2><p>Keep interviews to 45 minutes. Ask about one project in depth. Ask the company how long the developer has been on the bench and when they can start.</p>
<h2>Day 5: Agree the terms</h2><p>Send an offer with start date, duration and monthly rate. Companies usually accept or counter within a day.</p>
<h2>Day 6 and 7: Onboard</h2><p>Share access, a short written brief and the first week's tasks before the start date. Developers who get a brief on day one are productive in the first week.</p>
<p>If a shortlisted developer is no longer available, ask the company for a similar profile. Good companies keep two or three people with overlapping skills.</p>`,
  },
  {
    title: 'What a monthly rate for a bench developer should include', category: 'hiring-guides', tags: ['pricing', 'rates', 'contracts'], daysAgo: 14, author: `${BRAND_NAME} Team`,
    excerpt: 'Rates vary a lot between cities and companies. Here is what the number usually covers and what to ask about.',
    body: `<p>A monthly rate for a contract developer in India usually covers salary, the company's overhead and a margin. Beyond that, the details differ.</p>
<h2>Usually included</h2><ul><li>Working hours of around 160 to 176 a month.</li><li>A laptop and basic software.</li><li>A replacement if the developer leaves during the contract.</li></ul>
<h2>Often not included</h2><ul><li>Paid licences for tools you ask the developer to use.</li><li>Travel to your office.</li><li>Overtime or weekend releases.</li></ul>
<h2>Questions to ask before you agree</h2><p>What is the notice period on both sides? What happens if the developer is sick for a week? Is there a trial period? Writing these down avoids most disputes later.</p>
<p>Rates on the platform are set by each company and shown on the profile when the company chooses to share them. Use the budget filter in search to narrow results.</p>`,
  },
  {
    title: 'Getting your bench listed: a checklist for companies', category: 'for-companies', tags: ['listing', 'profiles', 'companies'], daysAgo: 9, author: `${BRAND_NAME} Team`,
    excerpt: 'Profiles that get shortlisted have the same five things in common. Check your listings against this before you buy slots.',
    body: `<p>We looked at which developer profiles get shortlisted and which get skipped. The difference is almost never the skills. It is how clearly the profile is written.</p>
<h2>1. A role title a client would search for</h2><p>"Angular Developer" gets found. "Software Engineer II" does not.</p>
<h2>2. Years against each skill</h2><p>Clients filter by years in a skill, not total experience. Fill in years for every skill you list.</p>
<h2>3. Two or three projects with outcomes</h2><p>What was built, for whom, and what changed. One sentence each is enough.</p>
<h2>4. Availability</h2><p>Set the available-from date and notice period. Profiles with a date get far more messages than profiles without one.</p>
<h2>5. A verified company</h2><p>Upload your registration document from the company profile. Verified companies get a badge on every developer card.</p>
<p>Listing a developer is free. Clients shortlist for free, and you pay only to open the chat when a client shortlists one of your developers. That amount is held and refunded in full if the client does not hire.</p>`,
  },
  {
    title: 'New on the platform: offers, requirements and a compare view', category: 'product-updates', tags: ['updates', 'features'], daysAgo: 3, author: `${BRAND_NAME} Team`,
    excerpt: 'Clients can now send offers in chat, post requirements for companies to respond to, and compare shortlisted developers side by side.',
    body: `<p>Three changes went live this week.</p>
<h2>Offers in chat</h2><p>A client can send an offer with a start date, duration and monthly rate from any chat. The company accepts or rejects it in one click. An accepted offer marks the developer as hired.</p>
<h2>Requirements</h2><p>Clients who do not want to search can post a requirement. Companies with matching developers get an email and can send a proposal.</p>
<h2>Compare</h2><p>Pick two to four shortlisted developers and see them side by side.</p>
<p>As always, write to us from the contact page if something does not work the way you expect.</p>`,
  },
];
