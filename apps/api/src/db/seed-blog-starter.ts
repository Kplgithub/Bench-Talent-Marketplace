/**
 * The first set of real blog articles. They are added on every seed run (also on the live server,
 * where SEED_DEMO may be off) only when a post with the same slug does not exist yet, so edits made
 * in Admin > Blog are never overwritten.
 */
import { BRAND_NAME } from '@benchhire/shared';
import type { DemoPost } from './seed-blog';

const SALARY = '/resources/developer-salary-guide';
const CHECKLIST = '/resources/developer-hiring-checklist';

const guideBox = (href: string, title: string, text: string) =>
  `<blockquote><p><strong>Free download: ${title}.</strong> ${text} <a href="${href}">Get the PDF</a>.</p></blockquote>`;

export const STARTER_POSTS: DemoPost[] = [
  {
    title: 'Developer salaries in India 2026: what to budget for each role',
    category: 'hiring-guides', tags: ['salary', 'budget', 'rates', 'india'], daysAgo: 2, author: `${BRAND_NAME} Team`,
    excerpt: 'Realistic yearly salary ranges for 20 developer roles at junior, mid and senior level, how cities change the number, and how to turn a salary into a monthly contract rate.',
    body: `<p>Before you post a job or ask an IT company for a quote, you need a number in your head. Without one, every quote looks either suspiciously cheap or far too expensive. This article gives you that number for the roles people hire most, based on public salary data for 2026.</p>
${guideBox(SALARY, 'Developer Salary Guide 2026', 'All 20 roles, city adjustments and a budget worksheet in one 6-page PDF.')}
<h2>How to read these numbers</h2>
<p>All figures are fixed yearly pay (CTC) in lakh rupees for Bengaluru. ₹12L means ₹12,00,000 a year, or about ₹1,00,000 a month before tax. Bonuses and stock are not included. IT services companies usually pay in the lower half of each range; product companies, funded startups and global capability centres pay in the upper half.</p>
<table><thead><tr><th>Role</th><th>0–3 years</th><th>3–7 years</th><th>7+ years</th></tr></thead><tbody>
<tr><td>Frontend (React, Angular)</td><td>₹4–10L</td><td>₹10–22L</td><td>₹22–40L</td></tr>
<tr><td>Node.js backend</td><td>₹5–11L</td><td>₹12–24L</td><td>₹24–45L</td></tr>
<tr><td>Java (Spring Boot)</td><td>₹5–11L</td><td>₹12–25L</td><td>₹25–45L</td></tr>
<tr><td>Python (Django, FastAPI)</td><td>₹5–11L</td><td>₹12–24L</td><td>₹24–42L</td></tr>
<tr><td>Full stack (MERN, MEAN)</td><td>₹5–10L</td><td>₹12–24L</td><td>₹24–42L</td></tr>
<tr><td>Flutter / React Native</td><td>₹4–9L</td><td>₹10–20L</td><td>₹20–34L</td></tr>
<tr><td>QA automation</td><td>₹4–9L</td><td>₹10–20L</td><td>₹20–32L</td></tr>
<tr><td>DevOps / SRE</td><td>₹6–13L</td><td>₹15–30L</td><td>₹30–52L</td></tr>
<tr><td>Data engineer</td><td>₹6–13L</td><td>₹15–30L</td><td>₹30–50L</td></tr>
<tr><td>PHP (Laravel)</td><td>₹3–7L</td><td>₹7–15L</td><td>₹15–26L</td></tr>
</tbody></table>
<h2>What moves the number</h2>
<h3>City</h3>
<p>Bengaluru pays the most for most roles. Hyderabad and Delhi NCR are usually within 5 to 10% of it. Pune and Chennai sit around 15 to 20% lower, and tier-2 cities such as Ahmedabad, Jaipur, Indore and Kochi around 25 to 35% lower. Remote roles now pay close to city bands, so the gap is shrinking.</p>
<h3>Skill, more than years</h3>
<p>DevOps, cloud, data and machine learning roles carry a 20 to 40% premium over general web roles at the same experience. Go and Kotlin developers often earn above their experience band. PHP and manual QA pay the least, even at senior level. A 4-year developer who has owned a production system often earns more than a 7-year developer who has only maintained one.</p>
<h3>Type of employer</h3>
<p>The same React developer can earn ₹14L at a services company and ₹22L at a product company. When you hire on contract from an IT company, the salary behind the quote is usually the services-company number.</p>
<h2>From salary to a monthly contract rate</h2>
<p>When you hire a developer on contract from an IT company, you pay a monthly rate, not a salary. The rate covers salary, the company's costs (laptop, office, benefits, management, replacement cover) and a margin. A useful rule of thumb:</p>
<p><strong>Monthly rate ≈ (yearly salary ÷ 12) × 1.3 to 1.8</strong></p>
<p>So a mid-level developer on ₹15L a year (₹1,25,000 a month) usually costs between ₹1.6 lakh and ₹2.25 lakh a month on contract, plus 18% GST. Use the lower multiplier for long contracts with mid-size companies, the higher one for short contracts or niche skills.</p>
<h2>Three budgeting mistakes to avoid</h2>
<ul>
<li><strong>Budgeting for a senior when the work is well defined.</strong> A strong mid-level developer with a clear brief delivers most feature work at 60% of the cost.</li>
<li><strong>Comparing a contract rate with a salary.</strong> A ₹2 lakh monthly rate is not "₹24L a year salary". It includes everything the company pays around the developer.</li>
<li><strong>Forgetting the time to hire.</strong> A full-time hire can take two to three months to join. A bench developer can often start within a week, which is worth money on a deadline.</li>
</ul>
<p>The figures here are rounded market ranges compiled from public salary sources (Glassdoor India, PayScale India, AmbitionBox, Naukri) and 2026 salary reports. They are for planning, not offers. Once you have a number, <a href="/search">search bench developers</a> by skill and experience and compare real profiles.</p>`,
  },
  {
    title: 'The developer hiring checklist: from requirement to first week',
    category: 'hiring-guides', tags: ['hiring', 'checklist', 'process'], daysAgo: 4, author: `${BRAND_NAME} Team`,
    excerpt: 'Five stages and the checks inside each one, so nothing important gets missed when you hire a contract, bench or full-time developer.',
    body: `<p>Most bad hires are not caused by a bad developer. They are caused by a missed step: a requirement that was never written down, an interview that tested trivia instead of real work, or a contract that said nothing about replacement. This checklist covers the five stages where things go wrong.</p>
${guideBox(CHECKLIST, 'Developer Hiring Checklist', 'Print it and tick as you go: 50+ checks, an interview plan and a scorecard.')}
<h2>Stage 1: Write the requirement</h2>
<ul>
<li>A one-line goal, such as "Build the admin dashboard for our logistics app in 3 months".</li>
<li>Two or three must-have skills. Put nice-to-haves on a separate line.</li>
<li>The experience level: junior (0–3 years), mid (3–7) or senior (7+).</li>
<li>Start date, contract length and working hours, including overlap with your team.</li>
<li>A monthly budget. Check it against our <a href="${SALARY}">salary guide</a> first.</li>
<li>The one person the developer reports to every day.</li>
</ul>
<h2>Stage 2: Screen profiles</h2>
<p>Read projects, not skill lists. A skill that appears inside a project description is worth far more than one in a tag cloud. Check years with the main skill rather than total years, look for at least one project similar to yours, and confirm when the developer can start. Shortlist three to five profiles. More than that and you will not have time to interview them properly.</p>
<h2>Stage 3: Interview in 45 minutes</h2>
<p>One focused conversation beats three rounds of puzzles. Spend the first five minutes explaining your project, fifteen on one past project the developer chooses, fifteen on a small real problem from your work, and the rest on working style and their questions. Score each candidate on the same five areas so you can compare fairly. We cover this in detail in <a href="/blog/how-to-interview-a-developer-in-45-minutes">How to interview a developer in 45 minutes</a>.</p>
<h2>Stage 4: Agree the terms in writing</h2>
<ul>
<li>Monthly rate, what it includes, GST and payment terms.</li>
<li>The named developer, the replacement promise and a short trial period.</li>
<li>Notice period on both sides, leave and holidays.</li>
<li>Code ownership (IP) and an NDA signed by both the company and the developer.</li>
<li>Who at the company you call when there is a problem.</li>
</ul>
<h2>Stage 5: The first week</h2>
<p>Have accounts, repository access and a one-page brief ready before day one. Aim for a working local setup by day two and a first small change merged by day five. Agree a short written daily update. At the end of month one, review the work against the plan and decide: continue, adjust scope, or ask the company for a replacement.</p>
<h2>Why this matters more for contract hires</h2>
<p>A contract developer is expected to be productive in weeks, not months. Every missing step in this list costs days. When you hire through ${BRAND_NAME}, stages 2 and 3 get faster because you see real project history and chat with the company directly, but the requirement, the terms and the first week are still yours to get right.</p>`,
  },
  {
    title: 'Bench developer, freelancer or full-time hire: which one fits your project?',
    category: 'hiring-guides', tags: ['bench developers', 'freelancers', 'contract staffing'], daysAgo: 7, author: `${BRAND_NAME} Team`,
    excerpt: 'Three ways to add a developer to your team, compared on speed, cost, risk and control, with a simple way to decide.',
    body: `<p>You need another developer. You can hire someone full time, find a freelancer, or take a developer on contract from an IT company that has people between projects (a "bench developer"). Each option is right for some situations and wrong for others.</p>
<h2>The quick comparison</h2>
<table><thead><tr><th></th><th>Bench developer</th><th>Freelancer</th><th>Full-time hire</th></tr></thead><tbody>
<tr><td>Time to start</td><td>Days to two weeks</td><td>Days</td><td>1 to 3 months</td></tr>
<tr><td>Commitment</td><td>Monthly</td><td>Per task or project</td><td>Permanent</td></tr>
<tr><td>Who checks the developer</td><td>The IT company employs them</td><td>You</td><td>You</td></tr>
<tr><td>If it does not work out</td><td>Replacement from the same company</td><td>Start again</td><td>Notice period, then start again</td></tr>
<tr><td>Payroll, laptop, benefits</td><td>The IT company</td><td>The freelancer</td><td>You</td></tr>
<tr><td>Typical cost</td><td>Salary × 1.3 to 1.8 per month</td><td>Varies widely by person</td><td>Salary plus about 20 to 30% overhead</td></tr>
</tbody></table>
<h2>When a bench developer fits best</h2>
<ul>
<li>You need someone for 3 to 12 months, for a project or a busy period.</li>
<li>You want them working your hours, in your tools, like a team member.</li>
<li>You want someone else to handle payroll, laptop and a replacement if needed.</li>
<li>You cannot wait two months for a full-time hire to serve notice.</li>
</ul>
<p>The catch: you are hiring through a company, so ask who the developer is, see real projects, and agree replacement and IP terms in writing. On ${BRAND_NAME} you see each developer's project history and chat with the IT company directly before you commit.</p>
<h2>When a freelancer fits best</h2>
<p>Freelancers are a good fit for small, well-defined pieces of work: a landing page, a one-off integration, a design. They are harder to rely on for months of full-time work inside your team, because they often juggle several clients and there is no one to replace them if they leave.</p>
<h2>When a full-time hire fits best</h2>
<p>Hire full time for the roles that hold long-term knowledge of your product: tech leads, people who own core systems, and anyone you want to grow into a leader. The slower start is worth it for these roles. Many teams combine both: a full-time core with bench developers added for projects.</p>
<h2>A simple way to decide</h2>
<ol>
<li>Is the work longer than three months and close to full time? If not, a freelancer may be enough.</li>
<li>Will this person own a core part of your product for years? If yes, hire full time.</li>
<li>Otherwise, and especially if you need someone this month, a bench developer is usually the fastest safe option.</li>
</ol>
<p>Not sure what a fair rate looks like? Our free <a href="${SALARY}">developer salary guide</a> covers 20 roles and shows how to turn a salary into a monthly contract rate.</p>`,
  },
  {
    title: 'How to interview a developer in 45 minutes',
    category: 'hiring-guides', tags: ['interviews', 'hiring', 'process'], daysAgo: 10, author: `${BRAND_NAME} Team`,
    excerpt: 'A five-part interview plan, questions that reveal real experience, red flags to watch for and a simple scorecard.',
    body: `<p>Long interview loops lose good contract developers to faster clients. The good news is that one well-planned 45-minute conversation tells you most of what you need. Here is the plan we recommend, and the reasons behind each part.</p>
<h2>The plan</h2>
<table><thead><tr><th>Time</th><th>What to do</th></tr></thead><tbody>
<tr><td>0–5 min</td><td>Explain your project and what the first month will look like.</td></tr>
<tr><td>5–20 min</td><td>Deep dive into one past project the developer chooses.</td></tr>
<tr><td>20–35 min</td><td>Work through a small, real problem from your codebase together.</td></tr>
<tr><td>35–42 min</td><td>Working style: updates, code reviews, unclear tasks.</td></tr>
<tr><td>42–45 min</td><td>Their questions.</td></tr>
</tbody></table>
<h2>1. Start by talking about your project</h2>
<p>It sounds backwards, but it saves time. A developer who understands the work gives answers that relate to it, and you learn from their reaction whether the work excites or worries them.</p>
<h2>2. One project, in depth</h2>
<p>Let the developer pick a project they know well, then go deep. Good questions:</p>
<ul>
<li>"Walk me through how a request moves through that system, from the browser to the database."</li>
<li>"What part did you build yourself? What did someone else build?"</li>
<li>"What broke in production, and how did you find it?"</li>
<li>"What would you build differently today?"</li>
</ul>
<p>People who did the work answer with specifics: names of tables, the bug that took two days, the trade-off they regret. People who watched others do it answer with tool names.</p>
<h2>3. A small real problem</h2>
<p>Skip puzzles. Take a real, small task from your backlog, such as a slow query, a form with tricky validation, or an API that needs pagination. Talk through it together. You are watching how they ask questions and break the problem down, not whether they finish.</p>
<h2>4. Working style</h2>
<p>Ask how they give updates, what they do when a task is unclear, and what useful code review feedback they got recently. For contract work, clear communication matters as much as skill.</p>
<h2>5. Their questions</h2>
<p>Good candidates always ask something: about the codebase, the team, how releases work. No questions at all is a signal worth noting.</p>
<h2>Red flags</h2>
<ul>
<li>Cannot explain their own project in detail.</li>
<li>Answers only with technology names, never with decisions.</li>
<li>Blames every past problem on someone else.</li>
<li>Camera always off, or a different voice answering. Ask the company to confirm the same person will join your project.</li>
</ul>
<h2>Score it the same way every time</h2>
<p>Right after each interview, score 1 to 5 on main skill depth, similar project experience, problem solving, communication, and availability. Comparing totals across three candidates is far more reliable than comparing memories a week later. Our free <a href="${CHECKLIST}">developer hiring checklist</a> includes a printable scorecard.</p>`,
  },
  {
    title: '12 terms to agree before a contract developer starts',
    category: 'hiring-guides', tags: ['contracts', 'terms', 'contract staffing'], daysAgo: 13, author: `${BRAND_NAME} Team`,
    excerpt: 'Most disputes in contract hiring come from things nobody wrote down. Agree these twelve points with the IT company before day one.',
    body: `<p>Hiring a developer on contract from an IT company is quick, and that speed is the point. But skipping the paperwork is how small misunderstandings turn into arguments in month two. Agree these twelve points in writing before the start date. Most take one line each.</p>
<h2>Money</h2>
<ol>
<li><strong>The monthly rate and what it covers.</strong> Hours per month (usually 160 to 176), laptop, and any software licences.</li>
<li><strong>GST and invoicing.</strong> Rates are usually quoted before 18% GST. Agree the invoice date and the details that go on it.</li>
<li><strong>Payment terms.</strong> For example, invoice on the 1st and payment within 15 days. Check TDS deductions with your accountant.</li>
<li><strong>Overtime and weekend work.</strong> Included, charged extra, or not expected at all.</li>
</ol>
<h2>People</h2>
<ol start="5">
<li><strong>The named developer.</strong> The person you interviewed is the person who joins. Write their name in the contract.</li>
<li><strong>Replacement.</strong> If the developer leaves or does not fit, how fast does the company send a replacement, and is there a handover overlap?</li>
<li><strong>Trial period.</strong> One or two weeks with an easy exit for both sides.</li>
<li><strong>Notice period, leave and holidays.</strong> How much notice either side gives, and which holidays the developer follows.</li>
</ol>
<h2>Work and protection</h2>
<ol start="9">
<li><strong>Dates.</strong> Start date, end date, and how an extension is agreed.</li>
<li><strong>Code ownership.</strong> Everything built for you belongs to you. This should be in your contract with the IT company, which in turn has it with its employee.</li>
<li><strong>Confidentiality.</strong> An NDA signed by the company, and ideally acknowledged by the developer.</li>
<li><strong>Direct hiring.</strong> Can you hire the developer full time later? Many companies allow it after a period or for a fee. Agree it now rather than argue about it later.</li>
</ol>
<h2>One more: who to call</h2>
<p>Ask for a contact at the IT company other than the developer: an account manager or delivery head. When something goes wrong, you want someone who can fix it, not only someone who can explain it.</p>
<p>Want all of this on one page? The free <a href="${CHECKLIST}">developer hiring checklist</a> has every term as a tick box, plus the steps before and after.</p>
<p><em>This article is general guidance, not legal advice. For large or unusual contracts, ask a lawyer to review the agreement.</em></p>`,
  },
  {
    title: 'What is a bench developer? A plain guide for clients',
    category: 'hiring-guides', tags: ['bench developers', 'basics', 'contract staffing'], daysAgo: 17, author: `${BRAND_NAME} Team`,
    excerpt: 'What "on the bench" means, why good developers end up there, and how to hire one safely.',
    body: `<p>"Bench" is a word IT services companies use every day and most clients have never heard. Here is what it means and why it can be a good way to hire.</p>
<h2>What "on the bench" means</h2>
<p>IT companies hire developers full time and place them on client projects. When a project ends and the next one has not started, the developer is still on the payroll but not billing any client. They are "on the bench". The company pays their salary either way, so it wants them back on a project quickly.</p>
<h2>Why good developers end up on the bench</h2>
<p>Being on the bench says nothing bad about a developer. Projects end on schedule, clients cut budgets, and new deals take time to sign. A senior developer who just shipped a twelve-month project is as likely to be on the bench as anyone else. In fact, companies tend to keep their strongest people rather than let them go during quiet periods.</p>
<h2>Why clients hire bench developers</h2>
<ul>
<li><strong>Speed.</strong> The developer is already employed, checked and has a laptop. Many can start within days.</li>
<li><strong>Lower risk.</strong> If it does not work out, the company can usually offer a replacement.</li>
<li><strong>No hiring overhead.</strong> Payroll, benefits and equipment stay with the IT company. You pay one monthly rate.</li>
<li><strong>A fair price.</strong> The company would rather earn something than nothing for an idle developer, which often makes bench rates competitive.</li>
</ul>
<h2>What to check before you hire one</h2>
<ol>
<li>Real project history, not just a skill list.</li>
<li>How long they have worked at the company.</li>
<li>The exact start date and how long they are available.</li>
<li>Replacement, code ownership and notice terms in writing.</li>
</ol>
<h2>How ${BRAND_NAME} works</h2>
<p>IT companies list their bench developers after we approve the company. You search by skill and experience, see each developer's projects and work history, shortlist for free and chat with the company directly. There are no middlemen forwarding emails. <a href="/how-it-works">See how it works</a> or <a href="/search">start a search</a>.</p>`,
  },
  {
    title: 'Six ways IT companies can cut the cost of an idle bench',
    category: 'for-companies', tags: ['bench management', 'utilisation', 'companies'], daysAgo: 21, author: `${BRAND_NAME} Team`,
    excerpt: 'Every week a developer sits on the bench costs you a week of salary. Practical steps to shorten bench time without cutting good people.',
    body: `<p>For an IT services company, bench time is the most expensive line nobody budgets for. A mid-level developer earning ₹15L a year costs about ₹29,000 a week whether they bill or not. Ten developers on the bench for a month is more than ₹12 lakh gone. Here are six practical ways to bring that down.</p>
<h2>1. Track bench as a number, every week</h2>
<p>Know who is on the bench, since when, and who is rolling off in the next 30 days. Companies that review this list weekly start selling earlier and cut average bench time noticeably. A shared sheet is enough to start.</p>
<h2>2. Sell before the project ends</h2>
<p>The best time to find the next project is four weeks before the current one ends. Ask project managers for roll-off dates and start listing those developers as "available from" a future date.</p>
<h2>3. Write profiles clients can actually read</h2>
<p>Clients skip profiles that are a wall of skills. A profile that gets shortlisted has a searchable role title ("Angular Developer", not "Software Engineer II"), years against each skill, and two or three projects with one line on what was built.</p>
<h2>4. Price the bench to move</h2>
<p>A developer earning nothing for six weeks costs more than one billing at a slightly lower rate. Many companies set a bench rate 10 to 20% below their standard rate for developers idle more than two weeks. Our free <a href="${SALARY}">salary guide</a> shows typical contract rates by level.</p>
<h2>5. Use the time well</h2>
<p>Bench time is a good time for a certification or a small internal tool. Keep it short and useful, and add the result to the developer's profile. But training is a way to use the bench, not a reason to stay on it.</p>
<h2>6. List where clients are already searching</h2>
<p>Your own website and sales team reach the clients you already know. A marketplace puts your developers in front of clients you do not. On ${BRAND_NAME}, listing developers is free; clients search by skill and experience and chat with you directly. <a href="/for-companies">See how listing works</a>.</p>`,
  },
];
