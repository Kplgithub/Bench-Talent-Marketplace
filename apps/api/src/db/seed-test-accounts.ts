/**
 * Two ready-to-use test logins with full, realistic data, so the client portal and the
 * company portal can be checked end to end:
 *
 *   Company: sanjay@codevista.example.com / Codevista@2026  (Codevista Technologies)
 *   Client:  aditi@brightcart.example.com / Brightcart@2026 (BrightCart Commerce)
 *
 * Run after the normal seed:  npm run seed:test-accounts
 * Safe to run more than once: if the accounts already exist nothing is changed.
 * Emails are only logged in development (SMTP_URL empty), so nobody is mailed.
 * Links to the older demo data (Nimbus, Rahul) are added only when that data exists.
 */
import { slugify } from '@benchhire/shared';
import { one, pool, q } from '../lib/db';
import { hashPassword } from '../lib/auth';
import { putFile } from '../lib/storage';
import { migrate } from './migrate';
import { resolveSkill } from '../services/skills';
import { refreshSearchVector } from '../services/developers';
import { developerComplete, recomputeCompany } from '../services/company';
import { activateSlot, createSlotOrder, listDeveloper, markHired, markOrderPaid } from '../services/billing';
import { recomputeReviewTotals } from '../services/review-sources';

export const TEST_COMPANY = { email: 'sanjay@codevista.example.com', password: 'Codevista@2026' };
export const TEST_CLIENT = { email: 'aditi@brightcart.example.com', password: 'Brightcart@2026' };

const DAY = 86400000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysAhead = (n: number) => new Date(Date.now() + n * DAY);

interface Dev {
  key: string; name: string; email: string; peid?: string; role: string; months: number;
  skills: [string, number][]; monthlyInr: number; hourlyInr: number; availableIn: number; engagement: 'full-time' | 'part-time' | 'both';
  education: { degree: string; institute: string; year: string }[];
  work: { employer: string; role: string; from: string; to: string }[];
  projects: { name: string; description: string; technologies: string[] }[];
}

const DEVS: Dev[] = [
  {
    key: 'aman', name: 'Aman Tiwari', email: 'aman.tiwari@codevista.example.com', peid: 'PEID-204118', role: 'Senior React Developer', months: 74,
    skills: [['React', 6], ['Next.js', 4], ['TypeScript', 5], ['Redux', 5], ['Node.js', 3], ['GraphQL', 2]], monthlyInr: 210000, hourlyInr: 1400, availableIn: 0, engagement: 'both',
    education: [{ degree: 'B.Tech, Computer Science', institute: 'Shri Govindram Seksaria Institute of Technology and Science, Indore', year: '2018' }],
    work: [
      { employer: 'Codevista Technologies', role: 'Senior React Developer', from: '2021-04', to: 'Present' },
      { employer: 'Webkraft Solutions', role: 'Frontend Developer', from: '2018-07', to: '2021-03' },
    ],
    projects: [
      { name: 'D2C fashion storefront', description: 'Rebuilt a fashion brand\'s storefront in Next.js with server rendering, cutting page load time from 4.1s to 1.3s and lifting mobile conversion by 18%.', technologies: ['Next.js', 'React', 'TypeScript', 'Shopify Storefront API'] },
      { name: 'Clinic booking dashboard', description: 'Appointment calendar, patient records and billing screens for a chain of 40 dental clinics, used by 300 front-desk staff daily.', technologies: ['React', 'Redux', 'Node.js', 'PostgreSQL'] },
    ],
  },
  {
    key: 'ritika', name: 'Ritika Jain', email: 'ritika.jain@codevista.example.com', peid: 'PEID-204167', role: 'Node.js Backend Developer', months: 56,
    skills: [['Node.js', 4.5], ['Express', 4], ['PostgreSQL', 4], ['MongoDB', 3], ['AWS', 2], ['TypeScript', 3]], monthlyInr: 175000, hourlyInr: 1150, availableIn: 7, engagement: 'full-time',
    education: [{ degree: 'MCA', institute: 'Devi Ahilya Vishwavidyalaya, Indore', year: '2019' }],
    work: [
      { employer: 'Codevista Technologies', role: 'Backend Developer', from: '2020-01', to: 'Present' },
      { employer: 'Infobeans (internship)', role: 'Trainee Developer', from: '2019-06', to: '2019-12' },
    ],
    projects: [
      { name: 'Order management API', description: 'REST and webhook APIs handling 25,000 orders a day for a grocery delivery app, with idempotent payments and retry queues.', technologies: ['Node.js', 'Express', 'PostgreSQL', 'Redis'] },
      { name: 'Logistics tracking service', description: 'Real-time shipment tracking with geofencing alerts for a third-party logistics company.', technologies: ['Node.js', 'MongoDB', 'AWS'] },
    ],
  },
  {
    key: 'harsh', name: 'Harsh Vardhan', email: 'harsh.vardhan@codevista.example.com', role: 'Flutter Developer', months: 41,
    skills: [['Flutter', 3.5], ['Dart', 3.5], ['Firebase', 3], ['Android', 2], ['iOS', 1.5]], monthlyInr: 150000, hourlyInr: 1000, availableIn: 3, engagement: 'full-time',
    education: [{ degree: 'B.E., Information Technology', institute: 'Acropolis Institute of Technology and Research, Indore', year: '2021' }],
    work: [{ employer: 'Codevista Technologies', role: 'Mobile App Developer', from: '2021-08', to: 'Present' }],
    projects: [
      { name: 'Fitness subscription app', description: 'Workout plans, video classes and in-app subscriptions for iOS and Android with 60,000 installs.', technologies: ['Flutter', 'Firebase', 'RevenueCat'] },
      { name: 'Field sales app', description: 'Offline-first order taking app for 500 distributor sales staff, syncing when the network returns.', technologies: ['Flutter', 'SQLite', 'REST APIs'] },
    ],
  },
  {
    key: 'sakshi', name: 'Sakshi Agrawal', email: 'sakshi.agrawal@codevista.example.com', peid: 'PEID-204203', role: 'Python Django Developer', months: 62,
    skills: [['Python', 5], ['Django', 4.5], ['PostgreSQL', 4], ['Celery', 3], ['Docker', 2]], monthlyInr: 185000, hourlyInr: 1200, availableIn: 14, engagement: 'full-time',
    education: [{ degree: 'B.Tech, Computer Science', institute: 'Medi-Caps University, Indore', year: '2017' }],
    work: [
      { employer: 'Codevista Technologies', role: 'Python Developer', from: '2019-02', to: 'Present' },
      { employer: 'Systematix Infotech', role: 'Junior Python Developer', from: '2017-08', to: '2019-01' },
    ],
    projects: [
      { name: 'Loan origination portal', description: 'Applicant onboarding, document checks and credit rule engine for an NBFC processing 8,000 applications a month.', technologies: ['Django', 'PostgreSQL', 'Celery'] },
      { name: 'School fee platform', description: 'Fee collection, receipts and reminders for 120 schools.', technologies: ['Python', 'Django', 'Razorpay'] },
    ],
  },
  {
    key: 'nikhil', name: 'Nikhil Rathore', email: 'nikhil.rathore@codevista.example.com', role: 'DevOps Engineer', months: 86,
    skills: [['AWS', 6], ['Docker', 5], ['Kubernetes', 4], ['Terraform', 4], ['Linux', 7], ['Jenkins', 4]], monthlyInr: 240000, hourlyInr: 1600, availableIn: 0, engagement: 'both',
    education: [{ degree: 'B.E., Electronics and Communication', institute: 'IPS Academy, Indore', year: '2016' }],
    work: [
      { employer: 'Codevista Technologies', role: 'Lead DevOps Engineer', from: '2020-06', to: 'Present' },
      { employer: 'Impetus Technologies', role: 'Systems Engineer', from: '2016-07', to: '2020-05' },
    ],
    projects: [
      { name: 'Kubernetes migration', description: 'Moved 30 services from virtual machines to EKS with blue-green deploys, cutting hosting cost by 35%.', technologies: ['AWS', 'Kubernetes', 'Terraform'] },
      { name: 'CI/CD pipelines', description: 'Standard build, test and release pipelines for 12 product teams.', technologies: ['Jenkins', 'Docker', 'GitHub Actions'] },
    ],
  },
  {
    key: 'priyanka', name: 'Priyanka Chouhan', email: 'priyanka.chouhan@codevista.example.com', role: 'Angular Developer', months: 38,
    skills: [['Angular', 3], ['TypeScript', 3], ['RxJS', 2.5], ['HTML', 3], ['CSS', 3]], monthlyInr: 140000, hourlyInr: 950, availableIn: 10, engagement: 'full-time',
    education: [{ degree: 'B.Sc., Computer Science', institute: 'Holkar Science College, Indore', year: '2020' }],
    work: [{ employer: 'Codevista Technologies', role: 'Frontend Developer', from: '2021-10', to: 'Present' }],
    projects: [
      { name: 'Insurance agent portal', description: 'Policy quotes, renewals and commission reports for 2,000 insurance agents.', technologies: ['Angular', 'RxJS', 'NgRx'] },
    ],
  },
  {
    key: 'yash', name: 'Yash Malviya', email: 'yash.malviya@codevista.example.com', peid: 'PEID-204251', role: 'QA Automation Engineer', months: 34,
    skills: [['QA Automation', 3], ['Playwright', 2], ['Selenium', 2.5], ['JavaScript', 2.5], ['Postman', 2]], monthlyInr: 120000, hourlyInr: 800, availableIn: 0, engagement: 'full-time',
    education: [{ degree: 'B.Tech, Information Technology', institute: 'Prestige Institute of Engineering, Indore', year: '2022' }],
    work: [{ employer: 'Codevista Technologies', role: 'QA Engineer', from: '2022-07', to: 'Present' }],
    projects: [
      { name: 'Checkout regression suite', description: 'Playwright suite of 240 tests covering cart, coupons and payments, run on every release.', technologies: ['Playwright', 'TypeScript'] },
    ],
  },
];

/** A one-page PDF with the developer's name, so "Download resume" opens a real file. */
function resumePdf(name: string, role: string): Buffer {
  const text = `BT /F1 20 Tf 72 760 Td (${name}) Tj /F1 12 Tf 0 -24 Td (${role}) Tj 0 -18 Td (Codevista Technologies, Indore) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

async function addMessages(threadId: string, rows: { by: string; side: 'client' | 'company'; body: string; at: Date; interview?: unknown }[]) {
  for (const m of rows) {
    await q(
      `INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, interview, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [threadId, m.by, m.side, m.interview ? 'interview' : 'text', m.interview ? 'Interview scheduled' : m.body, m.interview ? JSON.stringify(m.interview) : null, m.at],
    );
  }
  const last = rows[rows.length - 1].at;
  await q(
    `UPDATE threads SET last_message_at=$2, client_messages=$3, company_messages=$4, client_last_read_at=$2, company_last_read_at=$2 WHERE id=$1`,
    [threadId, last, rows.filter((r) => r.side === 'client').length, rows.filter((r) => r.side === 'company').length],
  );
}

export async function seedTestAccounts() {
  await migrate();
  const exists = await one('SELECT 1 FROM users WHERE email=$1 OR email=$2', [TEST_COMPANY.email, TEST_CLIENT.email]);
  if (exists) { console.log('[test-accounts] already present, nothing changed'); return; }

  /* ---------------- Company: Codevista Technologies ---------------- */
  const owner = await one(`INSERT INTO users(email, password_hash, role, name, created_at) VALUES ($1,$2,'company','Sanjay Deshmukh', now() - interval '120 days') RETURNING id`, [TEST_COMPANY.email, await hashPassword(TEST_COMPANY.password)]);
  const ownerId: string = owner!.id;
  const co = await one(
    `INSERT INTO companies(owner_user_id, name, slug, contact_person, work_email, linkedin_url, about, website, location, team_size, technologies, years_in_business, founded_year,
                           status, verified, verification_status, approved_at, services, industries, created_at, gst_number, cin_number, verified_at)
     VALUES ($1,'Codevista Technologies',$2,'Sanjay Deshmukh',$3,'https://www.linkedin.com/company/codevista-technologies-example',$4,'https://codevista.example.com','Indore, Madhya Pradesh','51-200',$5,12,2014,
             'approved', true, 'verified', now() - interval '110 days', $6, $7, now() - interval '120 days', '23AAJCC4821K1ZP', 'U72200MP2014PTC033512', now() - interval '100 days') RETURNING id`,
    [
      ownerId, slugify('Codevista Technologies'), TEST_COMPANY.email,
      'Codevista Technologies is a 140-person software company in Indore that builds web apps, mobile apps and cloud platforms for retail, healthcare and finance businesses. Since 2014 we have delivered more than 260 projects for clients in India, the UAE, the UK and the US. Our developers work in your time zone, join your stand-ups and use your tools from the first day.',
      ['React', 'Next.js', 'Node.js', 'Python', 'Django', 'Flutter', 'Angular', 'AWS', 'Kubernetes', 'QA Automation'],
      ['Dedicated developers', 'Web app development', 'Mobile app development', 'Cloud and DevOps', 'QA and testing'],
      ['E-commerce', 'Healthcare', 'Fintech', 'Logistics'],
    ],
  );
  const cid: string = co!.id;
  await q(`INSERT INTO company_members(company_id, user_id, member_role) VALUES ($1,$2,'owner') ON CONFLICT DO NOTHING`, [cid, ownerId]);
  // A second team member, so the Team page has someone in it.
  const recruiter = await one(`INSERT INTO users(email, password_hash, role, name) VALUES ('meenal@codevista.example.com',$1,'company','Meenal Soni') ON CONFLICT (email) DO NOTHING RETURNING id`, [await hashPassword(TEST_COMPANY.password)]);
  if (recruiter) await q(`INSERT INTO company_members(company_id, user_id, member_role) VALUES ($1,$2,'hr') ON CONFLICT DO NOTHING`, [cid, recruiter.id]);

  const dev: Record<string, string> = {};
  for (const d of DEVS) {
    const skills: { skillId: number | null; name: string; years: number }[] = [];
    const ids: number[] = [];
    for (const [name, years] of d.skills) {
      const r = await resolveSkill(name);
      if (r) { ids.push(r.id); skills.push({ skillId: r.id, name: r.name, years }); } else skills.push({ skillId: null, name, years });
    }
    const resumeKey = `resumes/test/${slugify(d.name)}.pdf`;
    await putFile(resumeKey, resumePdf(d.name, d.role), 'application/pdf');
    const row = await one(
      `INSERT INTO developers(company_id, peid, name, email, role_title, exp_months, skills, skill_ids, education, work_experience, projects, resume_key,
                              available_from, engagement, rate_monthly_paise, rate_hourly_paise, verified, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17, now() - interval '90 days') RETURNING *`,
      [cid, d.peid ?? null, d.name, d.email, d.role, d.months, JSON.stringify(skills), ids, JSON.stringify(d.education), JSON.stringify(d.work), JSON.stringify(d.projects), resumeKey,
        daysAhead(d.availableIn), d.engagement, d.monthlyInr * 100, d.hourlyInr * 100, !!d.peid],
    );
    await q('UPDATE developers SET profile_complete=$2 WHERE id=$1', [row!.id, developerComplete(row)]);
    await refreshSearchVector(row!.id);
    dev[d.key] = row!.id;
  }
  // Slots for every developer (mock payment in development), then list them all.
  const order = await createSlotOrder(cid, DEVS.length + 1);
  await markOrderPaid(order.razorpay_order_id, `pay_test_${cid.slice(0, 8)}`);
  for (const d of DEVS) { await listDeveloper(cid, dev[d.key]); await activateSlot(cid, dev[d.key]); }

  /* ---------------- Client: Aditi Rao, BrightCart Commerce ---------------- */
  const client = await one(`INSERT INTO users(email, password_hash, role, name, created_at) VALUES ($1,$2,'client','Aditi Rao', now() - interval '45 days') RETURNING id`, [TEST_CLIENT.email, await hashPassword(TEST_CLIENT.password)]);
  const uid: string = client!.id;
  await q('INSERT INTO clients(user_id, company_name) VALUES ($1,$2)', [uid, 'BrightCart Commerce Pvt Ltd']);

  // Shortlist: Aman (approved, active chat), Ritika (waiting for the company), Sakshi (approved, no chat yet), Yash (hired earlier).
  for (const [k, ago] of [['aman', 9], ['ritika', 1], ['sakshi', 4], ['yash', 40]] as const) {
    await q(`INSERT INTO shortlists(client_user_id, developer_id, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [uid, dev[k], daysAgo(ago)]);
  }
  await q(
    `INSERT INTO detail_requests(client_user_id, developer_id, company_id, status, created_at, decided_at) VALUES
       ($1,$2,$5,'approved',$6,$7), ($1,$3,$5,'pending',$8,NULL), ($1,$4,$5,'approved',$9,$10)`,
    [uid, dev.aman, dev.ritika, dev.sakshi, cid, daysAgo(9), daysAgo(8.8), daysAgo(1), daysAgo(4), daysAgo(3.5)],
  );
  await q(`INSERT INTO detail_requests(client_user_id, developer_id, company_id, status, created_at, decided_at) VALUES ($1,$2,$3,'approved',$4,$5)`, [uid, dev.yash, cid, daysAgo(40), daysAgo(39.5)]);

  // Chat about Aman: questions, an interview invite and an offer waiting for the company.
  const t1 = await one(`INSERT INTO threads(client_user_id, company_id, developer_id, created_at) VALUES ($1,$2,$3,$4) RETURNING id`, [uid, cid, dev.aman, daysAgo(8.7)]);
  await addMessages(t1!.id, [
    { by: uid, side: 'client', at: daysAgo(8.7), body: 'Hi Sanjay, we are rebuilding our D2C storefront in Next.js and need a senior React developer for 6 months. Aman\'s storefront project looks very close to what we need. Is he free from next week?' },
    { by: ownerId, side: 'company', at: daysAgo(8.6), body: 'Hello Aditi, thanks for reaching out. Yes, Aman has just wrapped up his last project and can start on Monday. He led the storefront rebuild you saw and knows server rendering and Core Web Vitals well.' },
    { by: uid, side: 'client', at: daysAgo(8.5), body: 'Great. Our team works 10 am to 7 pm IST and uses Jira and GitHub. Could we do a 45-minute technical round with our tech lead?' },
    { by: uid, side: 'client', at: daysAgo(8.4), body: '', interview: { scheduledAt: daysAgo(6).toISOString(), meetingLink: 'https://meet.google.com/brt-aman-int', note: 'Technical round with Karthik (tech lead): React, Next.js, performance' } },
    { by: ownerId, side: 'company', at: daysAgo(8.3), body: 'Confirmed, Aman will join. He is comfortable with Jira and GitHub and those hours.' },
    { by: uid, side: 'client', at: daysAgo(5.8), body: 'The interview went well, our lead was impressed. Sending the offer for 6 months now.' },
  ]);
  const offer = await one(
    `INSERT INTO offers(thread_id, client_user_id, company_id, developer_id, start_date, duration_months, engagement, rate_paise, rate_unit, note, status, created_at)
     VALUES ($1,$2,$3,$4,$5,6,'full-time',$6,'month','Start on Monday, 10 am to 7 pm IST, remote. Weekly demo on Fridays.','sent',$7) RETURNING id`,
    [t1!.id, uid, cid, dev.aman, daysAhead(4), 210000 * 100, daysAgo(5.7)],
  );
  await q(`INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, offer_id, created_at) VALUES ($1,$2,'client','offer','Offer sent',$3,$4)`, [t1!.id, uid, offer!.id, daysAgo(5.7)]);
  await q(`UPDATE threads SET last_message_at=$2, client_messages=client_messages+1, company_last_read_at=$3 WHERE id=$1`, [t1!.id, daysAgo(5.7), daysAgo(6)]);

  // Earlier hire: Yash, with a finished chat, an accepted offer and a published 5-star review.
  const t2 = await one(`INSERT INTO threads(client_user_id, company_id, developer_id, created_at) VALUES ($1,$2,$3,$4) RETURNING id`, [uid, cid, dev.yash, daysAgo(39)]);
  await addMessages(t2!.id, [
    { by: uid, side: 'client', at: daysAgo(39), body: 'Hi, we need a QA engineer to set up Playwright tests for our checkout before the festive sale. Is Yash available for 3 months?' },
    { by: ownerId, side: 'company', at: daysAgo(38.9), body: 'Yes, Yash is available right away. He built a 240-test checkout suite on his last project.' },
    { by: uid, side: 'client', at: daysAgo(37), body: 'Perfect, we would like to go ahead.' },
    { by: ownerId, side: 'company', at: daysAgo(36.9), body: 'Thank you, Aditi. Yash will join your stand-up tomorrow at 10 am.' },
  ]);
  await q(
    `INSERT INTO offers(thread_id, client_user_id, company_id, developer_id, start_date, duration_months, engagement, rate_paise, rate_unit, status, created_at, responded_at)
     VALUES ($1,$2,$3,$4,$5,3,'full-time',$6,'month','accepted',$7,$8)`,
    [t2!.id, uid, cid, dev.yash, daysAgo(36), 120000 * 100, daysAgo(37), daysAgo(36.9)],
  );
  await markHired(cid, dev.yash);
  await q(`UPDATE developers SET hired_at=$2 WHERE id=$1`, [dev.yash, daysAgo(36)]);
  const rr = await one(`INSERT INTO review_requests(company_id, client_user_id, developer_id, thread_id, status, created_at, completed_at) VALUES ($1,$2,$3,$4,'done',$5,$6) RETURNING id`, [cid, uid, dev.yash, t2!.id, daysAgo(36), daysAgo(30)]);
  await q(
    `INSERT INTO reviews(company_id, client_user_id, thread_id, request_id, rating, title, body, status, created_at) VALUES ($1,$2,$3,$4,5,$5,$6,'approved',$7)`,
    [cid, uid, t2!.id, rr!.id, 'Yash had our checkout tests running in two weeks', 'Codevista replied the same day and Yash joined our stand-up the next morning. He set up a Playwright suite for cart, coupons and payments that now runs on every release. Clear weekly updates and no surprises on billing.', daysAgo(30)],
  );

  // A requirement with two proposals.
  const reactSkill = await resolveSkill('React');
  const nextSkill = await resolveSkill('Next.js');
  const req = await one(
    `INSERT INTO requirements(client_user_id, title, description, skills, skill_ids, min_years, budget_paise, budget_unit, engagement, start_date, duration_months, created_at)
     VALUES ($1,$2,$3,$4,$5,4,$6,'month','full-time',$7,6,$8) RETURNING id`,
    [uid, 'Senior React and Next.js developer for a D2C storefront rebuild',
      'We are moving our storefront from a theme to a headless Next.js site. We need one senior developer with 4+ years of React who has shipped server-rendered e-commerce sites and cares about page speed. Remote, IST hours, 6 months with a likely extension.',
      ['React', 'Next.js', 'TypeScript'], [reactSkill?.id, nextSkill?.id].filter(Boolean), 220000 * 100, daysAhead(7), daysAgo(10)],
  );
  await q(
    `INSERT INTO proposals(requirement_id, company_id, developer_id, sent_by, message, rate_paise, rate_unit, available_from, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,'month',$7,'shortlisted',$8)`,
    [req!.id, cid, dev.aman, ownerId, 'Aman has rebuilt two storefronts in Next.js, the latest cutting load time from 4.1s to 1.3s. He can start on Monday.', 210000 * 100, daysAhead(4), daysAgo(9.5)],
  );
  await q(
    `INSERT INTO requirements(client_user_id, title, description, skills, skill_ids, min_years, engagement, start_date, duration_months, status, created_at, closed_at)
     VALUES ($1,'QA automation engineer for checkout testing','Playwright tests for cart, coupons and payments before our festive sale. 3 months.', $2, $3, 2, 'full-time', $4, 3, 'closed', $5, $6)`,
    [uid, ['QA Automation', 'Playwright'], [(await resolveSkill('QA Automation'))?.id].filter(Boolean), daysAgo(38), daysAgo(42), daysAgo(36)],
  );

  // Saved searches, one with an email alert.
  await q(
    `INSERT INTO saved_searches(client_user_id, kind, query, parsed, alert, created_at) VALUES
       ($1,'text','Senior React developer Next.js 4 years','{"role":"React developer","minYears":4}', true, $2),
       ($1,'text','Node.js developer AWS','{"role":"Node.js developer"}', false, $3)`,
    [uid, daysAgo(11), daysAgo(6)],
  );

  /* ---------------- Links to the older demo data, when it exists ---------------- */
  const nimbusDev = await one(`SELECT d.id, d.company_id, c.owner_user_id FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.email='sneha.k@nimbus.example.com'`);
  if (nimbusDev) {
    await q(`INSERT INTO shortlists(client_user_id, developer_id, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [uid, nimbusDev.id, daysAgo(2)]);
    await q(`INSERT INTO detail_requests(client_user_id, developer_id, company_id, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [uid, nimbusDev.id, nimbusDev.company_id, daysAgo(2)]);
    await q(
      `INSERT INTO proposals(requirement_id, company_id, developer_id, sent_by, message, rate_paise, rate_unit, available_from, created_at) VALUES ($1,$2,$3,$4,$5,$6,'month',$7,$8)`,
      [req!.id, nimbusDev.company_id, nimbusDev.id, nimbusDev.owner_user_id, 'Sneha is a full stack developer with 3 years of React and Node.js and can join in two weeks.', 165000 * 100, daysAhead(14), daysAgo(8)],
    );
  }
  const rahul = await one(`SELECT id FROM users WHERE email='rahul@client.example.com'`);
  if (rahul) {
    // Rahul asks about Harsh (waiting for Codevista) and reviewed Codevista after an earlier chat.
    await q(`INSERT INTO shortlists(client_user_id, developer_id, created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [rahul.id, dev.harsh, daysAgo(0.5)]);
    await q(`INSERT INTO detail_requests(client_user_id, developer_id, company_id, created_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [rahul.id, dev.harsh, cid, daysAgo(0.5)]);
    await q(`INSERT INTO detail_requests(client_user_id, developer_id, company_id, status, created_at, decided_at) VALUES ($1,$2,$3,'approved',$4,$5) ON CONFLICT DO NOTHING`, [rahul.id, dev.nikhil, cid, daysAgo(25), daysAgo(24.8)]);
    const t3 = await one(`INSERT INTO threads(client_user_id, company_id, developer_id, created_at) VALUES ($1,$2,$3,$4) RETURNING id`, [rahul.id, cid, dev.nikhil, daysAgo(24.7)]);
    await addMessages(t3!.id, [
      { by: rahul.id, side: 'client', at: daysAgo(24.7), body: 'Hi, our AWS bill has doubled this year. Could Nikhil review our setup for two months, part time?' },
      { by: ownerId, side: 'company', at: daysAgo(24.6), body: 'Hello Rahul, yes. Nikhil did a similar cost review last year that saved 35%. He can give you 4 hours a day.' },
      { by: rahul.id, side: 'client', at: daysAgo(20), body: 'Thanks, the first report was very useful.' },
    ]);
    await q(
      `INSERT INTO reviews(company_id, client_user_id, thread_id, rating, title, body, status, created_at) VALUES ($1,$2,$3,4,$4,$5,'approved',$6)`,
      [cid, rahul.id, t3!.id, 'Practical advice that cut our AWS bill', 'Nikhil found idle instances and oversized databases in the first week. Communication was good; we would have liked the final report a few days earlier.', daysAgo(12)],
    );
  }

  /* ---------------- Outside review sites and analytics ---------------- */
  const sources: [string, string, number, number, string][] = [
    ['clutch', 'https://clutch.co/profile/codevista-technologies-example', 27, 4.8, 'verified'],
    ['google', 'https://g.page/codevista-technologies-example', 58, 4.6, 'verified'],
    ['goodfirms', 'https://www.goodfirms.co/company/codevista-technologies-example', 14, 4.9, 'verified'],
    ['trustpilot', 'https://www.trustpilot.com/review/codevista.example.com', 6, 4.4, 'verified'],
  ];
  for (const [platform, url, n, rating, status] of sources) {
    await q(
      `INSERT INTO company_review_sources(company_id, platform, url, review_count, rating, status, verified_at, submitted_at) VALUES ($1,$2,$3,$4,$5,$6, CASE WHEN $6='verified' THEN now() - interval '15 days' END, now() - interval '18 days')`,
      [cid, platform, url, n, rating, status],
    );
  }
  // 60 days of activity so the Analytics page has a real graph.
  await q(
    `INSERT INTO company_events(company_id, developer_id, kind, created_at)
     SELECT $1, (ARRAY[$2,$3,$4,$5,$6,$7]::uuid[])[1 + (g % 6)], k.kind, now() - (d || ' days')::interval - ((g * 37) % 1400 || ' minutes')::interval
       FROM generate_series(0, 59) d
       CROSS JOIN LATERAL (VALUES ('search_appearance', 18 + (d * 7) % 14), ('profile_view', 3 + (d * 5) % 6), ('chat_started', CASE WHEN d % 9 = 0 THEN 1 ELSE 0 END)) k(kind, n)
       CROSS JOIN LATERAL generate_series(1, k.n) g`,
    [cid, dev.aman, dev.ritika, dev.harsh, dev.sakshi, dev.nikhil, dev.priyanka],
  );
  await q(`INSERT INTO company_events(company_id, developer_id, kind, actor_user_id, created_at) VALUES ($1,$2,'interview',$3,$4), ($1,$2,'offer',$3,$5), ($1,$6,'hired',$3,$7)`, [cid, dev.aman, uid, daysAgo(8.4), daysAgo(5.7), dev.yash, daysAgo(36)]);

  await q(`UPDATE developers SET interview_hours='{"days":[1,2,3,4,5],"from":"10:00","to":"17:00","slotMinutes":45,"timeZone":"Asia/Kolkata"}' WHERE company_id=$1 AND status='listed'`, [cid]);
  await recomputeReviewTotals(cid).catch(() => undefined);
  await recomputeCompany(cid);

  console.log('[test-accounts] created');
  console.log(`  company login: ${TEST_COMPANY.email} / ${TEST_COMPANY.password}`);
  console.log(`  client login:  ${TEST_CLIENT.email} / ${TEST_CLIENT.password}`);
}

if (require.main === module) {
  seedTestAccounts().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
