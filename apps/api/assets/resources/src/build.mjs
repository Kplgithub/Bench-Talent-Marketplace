// Builds the free resource PDFs (and their cover images for the website) from the content below.
// Run from the repo root after changing any text:  node apps/api/assets/resources/src/build.mjs
// Needs Playwright's Chromium (already a dev dependency for the e2e tests).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const sharp = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'package.json'))('sharp');

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '..');
const coverDir = path.join(here, '..', '..', '..', '..', 'web', 'public', 'images', 'resources');
const BRAND = process.env.BRAND_NAME || 'Unbench';
const SITE = (process.env.PUBLIC_SITE_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const fontUrl = (f) => 'file://' + path.join(here, 'fonts', f);

const css = `
@font-face { font-family: 'Fraunces'; font-weight: 300 800; src: url('${fontUrl('Fraunces.woff2')}') format('woff2'); }
@font-face { font-family: 'Source Sans 3'; font-weight: 300 800; src: url('${fontUrl('SourceSans3.woff2')}') format('woff2'); }
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Source Sans 3', 'DejaVu Sans', sans-serif; color: #1d1d21; font-size: 10.5pt; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 210mm; height: 297mm; padding: 18mm 17mm 20mm; position: relative; overflow: hidden; page-break-after: always; background: #fff; }
.page:last-child { page-break-after: auto; }
h1, h2, h3 { font-family: 'Fraunces', Georgia, serif; color: #141416; margin: 0; font-weight: 600; line-height: 1.15; }
h2 { font-size: 21pt; margin-bottom: 4mm; }
h3 { font-size: 12.5pt; margin: 5mm 0 2mm; }
p { margin: 0 0 3mm; }
.eyebrow { color: #a35a32; text-transform: uppercase; letter-spacing: 0.14em; font-weight: 700; font-size: 8.5pt; margin-bottom: 2mm; }
.muted { color: #5d5d64; }
.small { font-size: 8.8pt; }
.foot { position: absolute; left: 17mm; right: 17mm; bottom: 9mm; display: flex; justify-content: space-between; font-size: 8pt; color: #8b8b92; border-top: 1px solid #e6ded0; padding-top: 2.5mm; }
.brand { font-family: 'Fraunces', Georgia, serif; font-weight: 700; color: #141416; }
/* Cover */
.cover { background: #141416; color: #e4dfd6; padding: 0; }
.cover-in { position: absolute; inset: 0; padding: 22mm 20mm; display: flex; flex-direction: column; }
.cover .lines { position: absolute; inset: 0; opacity: 0.55; }
.cover .logo { font-family: 'Fraunces', Georgia, serif; font-size: 17pt; font-weight: 700; color: #f7f3ec; display: flex; align-items: center; gap: 3mm; position: relative; }
.cover .logo i { display: inline-block; width: 7mm; height: 7mm; border-radius: 2mm; background: #c8784a; }
.cover .tag { margin-top: auto; position: relative; display: inline-block; align-self: flex-start; background: #c8784a; color: #fff; font-weight: 700; font-size: 9pt; letter-spacing: 0.12em; text-transform: uppercase; padding: 2mm 4mm; border-radius: 1.5mm; }
.cover h1 { color: #f7f3ec; font-size: 40pt; margin: 7mm 0 5mm; position: relative; max-width: 150mm; }
.cover .sub { font-size: 13.5pt; color: #cdc8be; max-width: 140mm; position: relative; }
.cover .meta { margin-top: 14mm; position: relative; display: flex; gap: 10mm; font-size: 10pt; color: #a7a299; border-top: 1px solid #3a3a41; padding-top: 5mm; }
.cover .meta b { display: block; color: #f7f3ec; font-size: 11pt; }
/* Boxes and tables */
.box { background: #f7f3ec; border: 1px solid #e6ded0; border-radius: 3mm; padding: 5mm 6mm; margin: 4mm 0; }
.box.dark { background: #141416; color: #cdc8be; border: 0; }
.box.dark h3 { color: #fff; margin-top: 0; }
.box.copper { background: #f3e4da; border-color: #e8cdbb; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }
.grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4mm; }
.stat b { display: block; font-family: 'Fraunces', Georgia, serif; font-size: 19pt; color: #141416; line-height: 1.1; }
.stat span { font-size: 9pt; color: #5d5d64; }
table { width: 100%; border-collapse: collapse; font-size: 9.6pt; }
th { text-align: left; font-size: 8.3pt; text-transform: uppercase; letter-spacing: 0.06em; color: #fff; background: #141416; padding: 2.4mm 3mm; font-weight: 700; }
th.num, td.num { text-align: right; white-space: nowrap; }
td { padding: 2.3mm 3mm; border-bottom: 1px solid #ece5d8; vertical-align: top; }
tr:nth-child(even) td { background: #faf7f2; }
td b { color: #141416; }
td small { display: block; color: #8b8b92; font-size: 8.2pt; line-height: 1.3; }
ul.ticks, ul.checks { list-style: none; padding: 0; margin: 0 0 3mm; }
ul.ticks li { position: relative; padding-left: 6mm; margin-bottom: 1.8mm; }
ul.ticks li::before { content: ''; position: absolute; left: 0; top: 1.9mm; width: 2.4mm; height: 2.4mm; border-radius: 50%; background: #a35a32; }
ul.checks li { position: relative; padding: 1.6mm 0 1.6mm 9mm; border-bottom: 1px dashed #e6ded0; }
ul.checks li::before { content: ''; position: absolute; left: 0; top: 2.1mm; width: 4.4mm; height: 4.4mm; border: 1.4px solid #141416; border-radius: 1mm; background: #fff; }
ul.checks li b { color: #141416; }
ul.checks li span { display: block; color: #5d5d64; font-size: 9pt; line-height: 1.35; }
.step { display: flex; gap: 4mm; align-items: baseline; margin: 6mm 0 2mm; }
.step i { font-style: normal; flex: none; width: 8mm; height: 8mm; border-radius: 50%; background: #a35a32; color: #fff; font-weight: 700; display: inline-grid; place-items: center; font-size: 10pt; transform: translateY(1.5mm); }
.step h3 { margin: 0; }
.line { border-bottom: 1px solid #b9b2a5; height: 8mm; }
.fill td { height: 10mm; }
.formula { font-family: 'Fraunces', Georgia, serif; font-size: 14pt; color: #141416; text-align: center; padding: 4mm 0; }
.tight td { padding: 1.5mm 3mm; }
.tight th { padding: 2mm 3mm; }
.fill.tight td { height: 8mm; }
.cols2 { columns: 2; column-gap: 8mm; }
.cols2 > * { break-inside: avoid; }
`;

const lines = `<svg class="lines" viewBox="0 0 210 297" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${Array.from({ length: 16 }, (_, i) => {
  const y = 40 + i * 9;
  return `<path d="M-10 ${y} C 50 ${y - 30 + i * 2}, 110 ${y + 40 - i}, 220 ${y - 10}" fill="none" stroke="${i % 5 === 0 ? '#c8784a' : '#3a3a41'}" stroke-width="${i % 5 === 0 ? 0.5 : 0.35}"/>`;
}).join('')}</svg>`;

const foot = (title, n) => `<div class="foot"><span><span class="brand">${BRAND}</span> · ${title}</span><span>${SITE ? SITE + ' · ' : ''}Page ${n}</span></div>`;

function cover({ tag, title, sub, meta }) {
  return `<section class="page cover">${lines}<div class="cover-in">
    <div class="logo"><i></i>${BRAND}</div>
    <span class="tag">${tag}</span>
    <h1>${title}</h1>
    <p class="sub">${sub}</p>
    <div class="meta">${meta.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>
  </div></section>`;
}

/* ------------------------------------------------------------------ */
/* Salary guide                                                        */
/* ------------------------------------------------------------------ */

// Fixed yearly pay (CTC) in lakh rupees, Bengaluru, Dec 2026. [junior 0-3 yrs, mid 3-7 yrs, senior 7+ yrs]
const ROLES = [
  ['Frontend developer', 'React, Angular, Vue, Next.js', [4, 10], [10, 22], [22, 40]],
  ['Node.js backend developer', 'Express, NestJS, APIs', [5, 11], [12, 24], [24, 45]],
  ['Java developer', 'Spring Boot, microservices', [5, 11], [12, 25], [25, 45]],
  ['Python developer', 'Django, FastAPI, Flask', [5, 11], [12, 24], [24, 42]],
  ['.NET developer', 'C#, ASP.NET Core, Azure', [4, 9], [10, 20], [20, 36]],
  ['PHP developer', 'Laravel, WordPress, CodeIgniter', [3, 7], [7, 15], [15, 26]],
  ['Go (Golang) developer', 'Backend, platform, fintech', [7, 14], [16, 30], [30, 52]],
  ['Full stack developer', 'MERN, MEAN, Next.js + Node', [5, 10], [12, 24], [24, 42]],
  ['Android developer', 'Kotlin, Jetpack Compose', [4, 10], [11, 22], [22, 38]],
  ['iOS developer', 'Swift, SwiftUI', [5, 11], [12, 24], [24, 40]],
  ['Flutter / React Native developer', 'Cross-platform mobile', [4, 9], [10, 20], [20, 34]],
  ['QA engineer (manual)', 'Functional, regression, UAT', [3, 6], [6, 12], [12, 20]],
  ['QA automation engineer', 'Selenium, Playwright, Appium', [4, 9], [10, 20], [20, 32]],
  ['DevOps / SRE engineer', 'CI/CD, Kubernetes, Terraform', [6, 13], [15, 30], [30, 52]],
  ['Cloud engineer', 'AWS, Azure, GCP', [6, 12], [14, 28], [28, 48]],
  ['Data engineer', 'Spark, Airflow, dbt, Snowflake', [6, 13], [15, 30], [30, 50]],
  ['Data scientist', 'Statistics, Python, modelling', [7, 14], [16, 32], [32, 58]],
  ['Machine learning engineer', 'Model training and deployment', [9, 17], [20, 36], [36, 62]],
  ['UI/UX designer', 'Figma, design systems, research', [4, 8], [9, 18], [18, 32]],
  ['Salesforce developer', 'Apex, LWC, integrations', [5, 10], [11, 22], [22, 38]],
];

const CITIES = [
  ['Bengaluru', '100%', 'The baseline in this guide. Deepest market, most product companies and global capability centres.'],
  ['Hyderabad', '90 to 95%', 'Close to Bengaluru for senior roles at large global centres.'],
  ['Delhi NCR', '90 to 100%', 'Similar to Hyderabad; senior product and leadership roles can match Bengaluru.'],
  ['Mumbai', '90 to 95%', 'Strong for fintech and data roles.'],
  ['Pune', '80 to 85%', 'Large services and product base, lower living costs.'],
  ['Chennai', '80 to 85%', 'Strong in services, SaaS and embedded.'],
  ['Ahmedabad, Jaipur, Indore, Kochi, Chandigarh', '65 to 75%', 'Many mid-size IT services companies, and most bench developers, sit here.'],
  ['Fully remote', '85 to 95%', 'Companies usually pay close to their own city band.'],
];

const L = (n) => `₹${n}L`;
const range = ([a, b]) => `${L(a)}–${b}L`;

function roleRows(rows) {
  return rows.map(([name, stack, j, m, s]) => `<tr><td><b>${name}</b><small>${stack}</small></td><td class="num">${range(j)}</td><td class="num">${range(m)}</td><td class="num">${range(s)}</td></tr>`).join('');
}

const roleTable = (rows) => `<table><thead><tr><th>Role</th><th class="num">0–3 yrs</th><th class="num">3–7 yrs</th><th class="num">7+ yrs</th></tr></thead><tbody>${roleRows(rows)}</tbody></table>`;

const salaryTitle = 'Developer Salary Guide 2026';
const salaryGuide = [
  cover({
    tag: 'Free guide · India · 2026',
    title: 'Developer Salary Guide 2026',
    sub: 'What developers earn across India, by role, experience and city, and how a salary turns into a fair monthly contract rate.',
    meta: [['20 roles', 'Frontend to data'], ['3 levels', '0–3, 3–7, 7+ years'], ['8 cities', 'And remote']],
  }),
  `<section class="page">
    <div class="eyebrow">Before you read</div>
    <h2>How to use this guide</h2>
    <p>This guide is for people who plan budgets for developers: founders, engineering managers, HR and finance teams. It gives a realistic range for what a developer in India earns in a year, so you can tell whether a salary or contract quote is fair before you start negotiating.</p>
    <div class="grid3" style="margin:6mm 0">
      <div class="box stat"><b>₹4–10L</b><span>Typical junior range (0–3 years) for most web and mobile roles</span></div>
      <div class="box stat"><b>₹10–25L</b><span>Typical mid-level range (3–7 years), where most hiring happens</span></div>
      <div class="box stat"><b>₹22–45L</b><span>Typical senior range (7+ years); specialist roles go higher</span></div>
    </div>
    <h3>What the numbers mean</h3>
    <ul class="ticks">
      <li><b>Yearly fixed pay (CTC) in lakh rupees.</b> ₹12L means ₹12,00,000 a year, about ₹1,00,000 a month before tax. Bonuses and stock are not included.</li>
      <li><b>Bengaluru is the baseline.</b> Use the city table on page 5 to adjust for other cities.</li>
      <li><b>The lower half</b> of each range is where most IT services companies pay. <b>The upper half</b> is typical for product companies, funded startups and global capability centres.</li>
      <li><b>Skills move the number more than years.</b> A 4-year developer who owns production systems often earns more than a 7-year developer who has only maintained one.</li>
    </ul>
    <h3>Five things we see in 2026</h3>
    <ul class="ticks">
      <li>Mid-level developers (3 to 7 years) are the hardest to hire, and the most common request on bench platforms.</li>
      <li>DevOps, cloud, data and machine learning roles carry a 20 to 40% premium over general web roles at the same experience.</li>
      <li>PHP, manual QA and older .NET work pay the least, even at senior level.</li>
      <li>Go, Kotlin and modern data stack skills pay above their experience band.</li>
      <li>Remote roles now pay close to city bands, so tier-2 city developers are no longer much cheaper for remote work.</li>
    </ul>
    <div class="box copper small"><b>About the data.</b> Ranges were compiled by the ${BRAND} team in December 2026 from public salary sources (Glassdoor India, PayScale India, AmbitionBox, Naukri) and salary reports published in 2026. They are rounded market ranges for budgeting, not offers or guarantees. Individual pay depends on the company, the person and the project.</div>
    ${foot(salaryTitle, 2)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Salary ranges · part 1</div>
    <h2>Web, backend and full stack roles</h2>
    <p class="muted">Yearly fixed pay, Bengaluru, in lakh rupees.</p>
    ${roleTable(ROLES.slice(0, 8))}
    <div class="box" style="margin-top:6mm">
      <h3 style="margin-top:0">Reading the table</h3>
      <p class="small" style="margin:0">A mid-level Java developer in Bengaluru usually earns between ₹12L and ₹25L a year. At an IT services company, expect the ₹12–18L half. At a product company or global capability centre, ₹18–25L. In Pune, multiply by about 0.8 to 0.85: roughly ₹10–21L.</p>
    </div>
    ${foot(salaryTitle, 3)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Salary ranges · part 2</div>
    <h2>Mobile, QA, cloud, data and design</h2>
    <p class="muted">Yearly fixed pay, Bengaluru, in lakh rupees.</p>
    ${roleTable(ROLES.slice(8))}
    ${foot(salaryTitle, 4)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">City differences</div>
    <h2>Adjusting for city</h2>
    <p>Multiply the Bengaluru range by the share below. These are typical gaps; a strong developer in any city can earn the Bengaluru rate.</p>
    <table class="tight"><thead><tr><th>City</th><th class="num">Share of Bengaluru pay</th><th>Notes</th></tr></thead><tbody>
      ${CITIES.map(([c, p, n]) => `<tr><td><b>${c}</b></td><td class="num">${p}</td><td class="small">${n}</td></tr>`).join('')}
    </tbody></table>
    <div class="eyebrow" style="margin-top:6mm">From salary to contract rate</div>
    <h2>What a bench developer should cost per month</h2>
    <p>When you hire a developer on contract from an IT company, you pay a monthly rate, not a salary. The rate covers the developer's salary plus the company's costs (office, laptop, benefits, management, replacement cover) and its margin.</p>
    <div class="box dark">
      <div class="formula" style="color:#fff">Monthly rate ≈ (yearly salary ÷ 12) × 1.3 to 1.8</div>
      <p class="small" style="margin:0;text-align:center">Use 1.3 for a long contract with a mid-size company in a tier-2 city. Use 1.8 for a short contract, a niche skill or a premium company.</p>
    </div>
    <table class="tight" style="margin-top:4mm"><thead><tr><th>Level</th><th class="num">Yearly salary</th><th class="num">Monthly salary</th><th class="num">Typical monthly contract rate</th></tr></thead><tbody>
      <tr><td><b>Junior</b> (0–3 yrs)</td><td class="num">₹4–10L</td><td class="num">₹33,000–83,000</td><td class="num">₹45,000–1.5 lakh</td></tr>
      <tr><td><b>Mid-level</b> (3–7 yrs)</td><td class="num">₹10–24L</td><td class="num">₹83,000–2 lakh</td><td class="num">₹1.1–3.5 lakh</td></tr>
      <tr><td><b>Senior</b> (7+ yrs)</td><td class="num">₹22–45L</td><td class="num">₹1.8–3.75 lakh</td><td class="num">₹2.4–6.5 lakh</td></tr>
    </tbody></table>
    <p class="small muted" style="margin-top:2mm">GST at 18% is added on top of the contract rate. GST-registered businesses can usually claim it as input credit.</p>
    ${foot(salaryTitle, 5)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Worksheet</div>
    <h2>Plan your developer budget</h2>
    <p class="muted">Print this page and fill it in for each role you need.</p>
    <table class="fill"><thead><tr><th style="width:44%">Item</th><th>Your numbers</th></tr></thead><tbody>
      <tr><td><b>Role and main skills</b></td><td></td></tr>
      <tr><td><b>Experience needed</b><small>0–3, 3–7 or 7+ years</small></td><td></td></tr>
      <tr><td><b>Bengaluru salary range</b><small>From pages 3 and 4</small></td><td></td></tr>
      <tr><td><b>City share</b><small>From page 5</small></td><td></td></tr>
      <tr><td><b>Adjusted yearly salary</b><small>Range × city share</small></td><td></td></tr>
      <tr><td><b>Monthly salary</b><small>Yearly ÷ 12</small></td><td></td></tr>
      <tr><td><b>Contract multiplier</b><small>1.3 to 1.8</small></td><td></td></tr>
      <tr><td><b>Expected monthly contract rate</b><small>Monthly salary × multiplier</small></td><td></td></tr>
      <tr><td><b>Contract length (months)</b></td><td></td></tr>
      <tr><td><b>Total budget before GST</b><small>Monthly rate × months</small></td><td></td></tr>
    </tbody></table>
    <div class="grid2" style="margin-top:6mm">
      <div class="box"><h3 style="margin-top:0">Quote looks too low?</h3><p class="small" style="margin:0">Ask how many years the developer has really worked with the main skill, whether a replacement is included, and who pays for tools. Very low quotes often mean a junior profile or hidden extras.</p></div>
      <div class="box"><h3 style="margin-top:0">Quote looks too high?</h3><p class="small" style="margin:0">Ask for a second profile with similar skills, offer a longer contract for a lower rate, or consider a strong mid-level developer instead of a senior one for well-defined work.</p></div>
    </div>
    <div class="box dark" style="margin-top:4mm"><h3>Hire bench developers on ${BRAND}</h3><p class="small" style="margin:0">Search developers who are between projects at approved IT companies, compare profiles and chat with the company directly. Shortlisting is free.${SITE ? ` Visit ${SITE}.` : ''}</p></div>
    ${foot(salaryTitle, 6)}
  </section>`,
];

/* ------------------------------------------------------------------ */
/* Hiring checklist                                                    */
/* ------------------------------------------------------------------ */

const checks = (items) => `<ul class="checks">${items.map(([b, s]) => `<li><b>${b}</b>${s ? `<span>${s}</span>` : ''}</li>`).join('')}</ul>`;
const step = (n, t) => `<div class="step"><i>${n}</i><h3>${t}</h3></div>`;
const checklistTitle = 'Developer Hiring Checklist';

const checklist = [
  cover({
    tag: 'Free checklist · 2026',
    title: 'Developer Hiring Checklist',
    sub: 'Every step from writing the requirement to the developer\'s first productive week. Print it, tick it, hire with fewer surprises.',
    meta: [['5 stages', 'Requirement to onboarding'], ['50+ checks', 'Tick as you go'], ['45 minutes', 'Interview plan']],
  }),
  `<section class="page">
    <div class="eyebrow">Stage 1 and 2</div>
    <h2>Before you search</h2>
    ${step(1, 'Write the requirement')}
    ${checks([
      ['One-line goal of the work', 'Example: "Build the admin dashboard for our logistics app in 3 months."'],
      ['Two or three must-have skills', 'Not a list of ten. Put nice-to-haves in a separate line.'],
      ['Experience level', 'Junior (0–3 years), mid (3–7) or senior (7+). Mid-level fits most well-defined work.'],
      ['Start date and contract length', 'Bench developers can often start within a week.'],
      ['Working hours and time zone', 'Overlap hours matter more than location.'],
      ['Budget per month', 'Use our salary guide to check it is realistic.'],
      ['Who the developer reports to', 'Name one person who will answer their questions every day.'],
    ])}
    ${step(2, 'Screen profiles')}
    ${checks([
      ['Main skill used in real projects, not only listed', 'Look for the skill inside project descriptions.'],
      ['Years with the main skill, not total years'],
      ['At least one project similar to yours', 'Same domain, scale or type of app.'],
      ['Clear role in each project', '"Built the payment module" beats "worked on the app".'],
      ['Recent work', 'Something shipped in the last 12 to 18 months.'],
      ['Employer and how long they have been with them', 'Long tenure at one company is a good sign for contract work.'],
      ['Availability date and notice period'],
      ['Shortlist three to five profiles, not more'],
    ])}
    ${foot(checklistTitle, 2)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Stage 3</div>
    <h2>Interview in 45 minutes</h2>
    <p class="muted">One focused conversation tells you more than three rounds of trivia. Keep the same plan for every candidate so you can compare.</p>
    <table><thead><tr><th style="width:22%">Time</th><th>What to do</th></tr></thead><tbody>
      <tr><td><b>0–5 min</b></td><td>Explain your project and what the first month looks like.</td></tr>
      <tr><td><b>5–20 min</b></td><td>Deep dive into one past project they chose. Ask what they built, what broke, and what they would do differently.</td></tr>
      <tr><td><b>20–35 min</b></td><td>A small real problem from your work. Talk through it together; watch how they ask questions.</td></tr>
      <tr><td><b>35–42 min</b></td><td>Working style: updates, code review, handling unclear tasks.</td></tr>
      <tr><td><b>42–45 min</b></td><td>Their questions. Good candidates always have some.</td></tr>
    </tbody></table>
    <div class="grid2" style="margin-top:4mm">
      <div>
        <h3>Questions that show real experience</h3>
        ${checks([
          ['"Walk me through how a request moves through the last system you built."'],
          ['"Tell me about a bug that took you more than a day. How did you find it?"'],
          ['"What did you change in your last code review feedback?"'],
          ['"How would you split this feature into tasks for one week?"'],
          ['"What would you need from us on day one?"'],
        ])}
      </div>
      <div>
        <h3>Red flags</h3>
        ${checks([
          ['Cannot explain their own project in detail'],
          ['Answers only with tool names, never with decisions'],
          ['Blames every past problem on others'],
          ['Camera off or someone else answering', 'Ask the company to confirm the same person will join.'],
          ['No questions about your project at all'],
        ])}
      </div>
    </div>
    <h3>Scorecard (1 to 5 for each)</h3>
    <table class="fill tight"><thead><tr><th style="width:34%">Area</th><th class="num">Candidate A</th><th class="num">Candidate B</th><th class="num">Candidate C</th></tr></thead><tbody>
      ${['Main skill depth', 'Similar project experience', 'Problem solving', 'Communication', 'Availability and fit with hours', 'Total'].map((a) => `<tr><td><b>${a}</b></td><td></td><td></td><td></td></tr>`).join('')}
    </tbody></table>
    ${foot(checklistTitle, 3)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Stage 4</div>
    <h2>Agree the terms in writing</h2>
    <p class="muted">Most disputes come from things nobody wrote down. Agree these before the start date.</p>
    <div class="grid2">
      <div>
        <h3>Money</h3>
        ${checks([
          ['Monthly rate and what it includes', 'Hours per month, laptop, software.'],
          ['GST and invoice details'],
          ['Payment terms', 'For example, invoice on the 1st, pay within 15 days.'],
          ['Overtime and weekend work', 'Included, extra, or not expected.'],
          ['Paid leave and public holidays'],
        ])}
        <h3>People</h3>
        ${checks([
          ['Named developer in the contract'],
          ['Replacement if they leave or do not fit', 'How fast, and is there an overlap?'],
          ['Trial period', 'One or two weeks with an easy exit.'],
          ['Notice period on both sides'],
        ])}
      </div>
      <div>
        <h3>Work and protection</h3>
        ${checks([
          ['Start date, end date and extension terms'],
          ['Working hours and overlap with your team'],
          ['Code ownership (IP) belongs to you', 'Written into the contract with the IT company.'],
          ['NDA signed by the company and the developer'],
          ['Access you give and how it is removed at the end'],
          ['No direct hiring clause, and its terms', 'Some companies allow it after a period or for a fee.'],
          ['Who to call if there is a problem', 'An account manager at the company, not only the developer.'],
        ])}
      </div>
    </div>
    ${foot(checklistTitle, 4)}
  </section>`,
  `<section class="page">
    <div class="eyebrow">Stage 5</div>
    <h2>First week and first month</h2>
    <div class="grid2">
      <div>
        <h3>Before day one</h3>
        ${checks([
          ['Email, chat and tool accounts ready'],
          ['Code repository access and setup guide'],
          ['A one-page brief of the project and team'],
          ['First three tasks written and ready'],
          ['Meeting invites for stand-up and weekly review'],
        ])}
        <h3>Week one</h3>
        ${checks([
          ['A 30-minute welcome call with the team'],
          ['Local setup working by day two'],
          ['First small change merged by day five'],
          ['Daily written update agreed (what done, what next, blockers)'],
        ])}
      </div>
      <div>
        <h3>End of month one</h3>
        ${checks([
          ['Review delivered work against the first-month plan'],
          ['Ask the developer what is slowing them down'],
          ['Share feedback with the IT company'],
          ['Decide: continue, adjust scope, or ask for a replacement'],
        ])}
        <div class="box dark" style="margin-top:6mm">
          <h3>Hire bench developers on ${BRAND}</h3>
          <p class="small">Developers between projects at approved IT companies, ready to start in days. Search by skill and experience, shortlist for free and chat with the company directly.</p>
          <p class="small" style="margin:0">${SITE ? `Visit ${SITE}` : `Search on ${BRAND}`} · Free salary guide also available.</p>
        </div>
      </div>
    </div>
    ${foot(checklistTitle, 5)}
  </section>`,
];

/* ------------------------------------------------------------------ */

const doc = (pages, title) => `<!doctype html><html><head><meta charset="utf-8"><title>${title} | ${BRAND}</title><style>${css}</style></head><body>${pages.join('')}</body></html>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
for (const [slug, file, pages, title] of [
  ['developer-salary-guide', 'developer-salary-guide-2026.pdf', salaryGuide, `${salaryTitle} (India)`],
  ['developer-hiring-checklist', 'developer-hiring-checklist.pdf', checklist, checklistTitle],
]) {
  const html = doc(pages, title);
  const tmp = path.join(here, `.${slug}.html`);
  fs.writeFileSync(tmp, html);
  await page.goto('file://' + tmp);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(outDir, file), format: 'A4', printBackground: true, preferCSSPageSize: true });
  // Cover image for the website: the first page as a 600 x 849 WebP.
  await page.setViewportSize({ width: 794, height: 1123 });
  const png = await page.locator('.page').first().screenshot({ scale: 'device' });
  await sharp(png).resize(600).webp({ quality: 82 }).toFile(path.join(coverDir, `${slug}-cover.webp`));
  fs.unlinkSync(tmp);
  console.log(`[resources] ${file}`);
}
await browser.close();
