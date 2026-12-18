/**
 * Seeds reference data (skills, email templates, SEO pages, admin user) and, unless
 * SEED_DEMO=false, a few demo companies, developers, clients and a chat for testing.
 * Safe to run more than once: reference data is upserted and demo data is skipped if present.
 */
import { slugify } from '@benchhire/shared';
import { one, pool, q } from '../lib/db';
import { hashPassword } from '../lib/auth';
import { migrate } from './migrate';
import { ALL_SKILLS as SKILLS, buildLanding, SEO_PAGES } from './seed-data';
import { DEFAULT_EMAIL_TEMPLATES } from '../services/content-defaults';
import { resolveSkill, invalidateSkills } from '../services/skills';
import { refreshSearchVector } from '../services/developers';
import { developerComplete, recomputeCompany } from '../services/company';
import { activateSlot, listDeveloper, markOrderPaid } from '../services/billing';
import { createSlotOrder } from '../services/billing';
import { putSetting, DEFAULT_BILLING } from '../lib/settings';
import { createUnlockOrder } from '../services/unlock';
import { BLOG_CATEGORIES, BLOG_POSTS } from './seed-blog';
import { STARTER_POSTS } from './seed-blog-starter';
import { cleanHtml, htmlToText, readingMinutes, refreshBlogSearch } from '../services/blog';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
const DEMO_PASSWORD = 'Demo@12345';

async function seedReference() {
  for (const s of SKILLS) {
    await q(
      `INSERT INTO skills(name, slug, synonyms, is_popular, has_landing, sort_order, landing) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (name) DO UPDATE SET synonyms=EXCLUDED.synonyms, is_popular=EXCLUDED.is_popular, has_landing=EXCLUDED.has_landing, landing=COALESCE(skills.landing, EXCLUDED.landing)`,
      [s.name, slugify(s.name), s.synonyms, !!s.popular, !!s.landing, s.landing ? 10 : 100, s.landing ? JSON.stringify(buildLanding(s)) : null],
    );
  }
  invalidateSkills();
  for (const t of DEFAULT_EMAIL_TEMPLATES) {
    await q(
      `INSERT INTO email_templates(key, name, subject, body, placeholders) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (key) DO UPDATE SET name=EXCLUDED.name, placeholders=EXCLUDED.placeholders`,
      [t.key, t.name, t.subject, t.body, t.placeholders],
    );
  }
  for (const p of SEO_PAGES) {
    await q(`INSERT INTO seo_pages(path, title, description) VALUES ($1,$2,$3) ON CONFLICT (path) DO NOTHING`, [p.path, p.title, p.description]);
  }
  const billing = await one('SELECT 1 FROM settings WHERE key=$1', ['billing']);
  if (!billing) await putSetting('billing', DEFAULT_BILLING);
  const admin = await one('SELECT id FROM users WHERE email=$1', [ADMIN_EMAIL]);
  if (!admin) {
    await q(`INSERT INTO users(email, password_hash, role, name, permissions) VALUES ($1,$2,'admin','Platform Admin','{*}')`, [ADMIN_EMAIL, await hashPassword(ADMIN_PASSWORD)]);
    console.log(`[seed] admin user ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  }
}

interface DemoDev {
  name: string; email: string; peid?: string; role: string; months: number;
  skills: [string, number][]; education: { degree: string; institute: string; year: string }[];
  work: { employer: string; role: string; from: string; to: string }[]; projects: { name: string; description: string; technologies: string[] }[];
}

const DEMO_COMPANIES: { name: string; contact: string; email: string; about: string; website: string; location: string; teamSize: string; years: number; technologies: string[]; status: string; verified: boolean; devs: DemoDev[] }[] = [
  {
    name: 'Nimbus Softworks', contact: 'Priya Nair', email: 'priya@nimbus.example.com', website: 'https://nimbus.example.com', location: 'Pune, Maharashtra', teamSize: '51-200', years: 9,
    about: 'Nimbus Softworks builds web and mobile products for fintech and logistics clients across India and the Gulf. Our teams work in Angular, React, Node.js and Java, and we keep a trained bench so clients can scale up without delay.',
    technologies: ['Angular', 'React', 'Node.js', 'Java', 'AWS'], status: 'approved', verified: true,
    devs: [
      { name: 'Rohit Verma', email: 'rohit.verma@nimbus.example.com', peid: 'PEID-100245', role: 'Angular Developer', months: 50, skills: [['Angular', 4], ['TypeScript', 4], ['RxJS', 3], ['NgRx', 2], ['HTML', 4], ['CSS', 4]],
        education: [{ degree: 'B.Tech, Computer Science', institute: 'Rajasthan Technical University', year: '2020' }],
        work: [{ employer: 'Nimbus Softworks', role: 'Angular Developer', from: '2020-07', to: 'Present' }],
        projects: [
          { name: 'Field service dashboard', description: 'Angular dashboard for scheduling field engineers with role-based screens, offline forms and a map view of open jobs.', technologies: ['Angular', 'RxJS', 'NgRx'] },
          { name: 'Insurance claims portal', description: 'Customer portal for filing and tracking claims, with document upload and status timeline.', technologies: ['Angular', 'TypeScript', 'REST'] },
        ] },
      { name: 'Sneha Kulkarni', email: 'sneha.k@nimbus.example.com', peid: 'PEID-100311', role: 'Full Stack Developer', months: 38, skills: [['React', 3], ['Node.js', 3], ['PostgreSQL', 2], ['TypeScript', 2], ['AWS', 1]],
        education: [{ degree: 'MCA', institute: 'Pune University', year: '2021' }],
        work: [{ employer: 'Nimbus Softworks', role: 'Full Stack Developer', from: '2021-08', to: 'Present' }],
        projects: [{ name: 'Clinic booking app', description: 'Appointment booking with reminders, doctor calendar and payments.', technologies: ['React', 'Node.js', 'PostgreSQL'] }, { name: 'Warehouse stock tracker', description: 'Barcode-driven stock in and out with low-stock alerts.', technologies: ['React', 'Node.js', 'AWS'] }] },
      { name: 'Arjun Mehta', email: 'arjun.m@nimbus.example.com', role: 'Senior Java Developer', months: 86, skills: [['Java', 7], ['Spring Boot', 5], ['PostgreSQL', 5], ['Docker', 3], ['AWS', 2]],
        education: [{ degree: 'B.E., Information Technology', institute: 'Mumbai University', year: '2017' }],
        work: [{ employer: 'Nimbus Softworks', role: 'Senior Java Developer', from: '2019-01', to: 'Present' }, { employer: 'Trident Infotech', role: 'Java Developer', from: '2017-06', to: '2018-12' }],
        projects: [{ name: 'Payments reconciliation service', description: 'Spring Boot microservice reconciling gateway settlements with bank statements, processing 2 lakh records a day.', technologies: ['Java', 'Spring Boot', 'PostgreSQL', 'Kafka'] }, { name: 'Fleet telematics API', description: 'REST APIs ingesting vehicle GPS data and serving trip reports.', technologies: ['Java', 'Spring Boot', 'Docker'] }] },
      { name: 'Divya Raman', email: 'divya.r@nimbus.example.com', role: 'React Developer', months: 20, skills: [['React', 1.5], ['JavaScript', 2], ['Redux', 1], ['CSS', 2]],
        education: [{ degree: 'B.Sc., Computer Science', institute: 'Anna University', year: '2023' }],
        work: [{ employer: 'Nimbus Softworks', role: 'React Developer', from: '2023-06', to: 'Present' }],
        projects: [{ name: 'Marketing site rebuild', description: 'Rebuilt a 40-page marketing site in React with a CMS integration.', technologies: ['React', 'Redux'] }] },
    ],
  },
  {
    name: 'Kestrel Digital', contact: 'Amit Shah', email: 'amit@kestrel.example.com', website: 'https://kestrel.example.com', location: 'Ahmedabad, Gujarat', teamSize: '11-50', years: 6,
    about: 'Kestrel Digital is a product engineering studio focused on mobile apps and e-commerce. We build with Flutter, React Native, PHP and Laravel for retail, education and healthcare clients.',
    technologies: ['Flutter', 'React Native', 'PHP', 'Laravel', 'MySQL'], status: 'approved', verified: false,
    devs: [
      { name: 'Karan Patel', email: 'karan.p@kestrel.example.com', role: 'Flutter Developer', months: 42, skills: [['Flutter', 3.5], ['Firebase', 3], ['Android', 2], ['iOS', 2]],
        education: [{ degree: 'B.E., Computer Engineering', institute: 'Gujarat Technological University', year: '2021' }],
        work: [{ employer: 'Kestrel Digital', role: 'Flutter Developer', from: '2021-07', to: 'Present' }],
        projects: [{ name: 'Grocery delivery app', description: 'Customer and rider apps with live order tracking, UPI payments and push notifications. 50k+ installs.', technologies: ['Flutter', 'Firebase', 'Google Maps'] }, { name: 'School attendance app', description: 'Teacher app for attendance and homework with parent notifications.', technologies: ['Flutter', 'Firebase'] }] },
      { name: 'Meera Joshi', email: 'meera.j@kestrel.example.com', role: 'PHP Laravel Developer', months: 64, skills: [['PHP', 5], ['Laravel', 4], ['MySQL', 5], ['Vue.js', 2], ['JavaScript', 4]],
        education: [{ degree: 'MCA', institute: 'Gujarat University', year: '2019' }],
        work: [{ employer: 'Kestrel Digital', role: 'Laravel Developer', from: '2020-02', to: 'Present' }, { employer: 'WebCraft Solutions', role: 'PHP Developer', from: '2019-06', to: '2020-01' }],
        projects: [{ name: 'B2B ordering portal', description: 'Laravel portal for distributors with tiered pricing, credit limits and invoice PDFs.', technologies: ['Laravel', 'MySQL', 'Vue.js'] }, { name: 'Clinic management system', description: 'Patient records, billing and appointment modules for a chain of clinics.', technologies: ['PHP', 'Laravel', 'MySQL'] }] },
      { name: 'Vikram Singh', email: 'vikram.s@kestrel.example.com', role: 'React Native Developer', months: 30, skills: [['React Native', 2.5], ['React', 2], ['TypeScript', 2], ['Firebase', 1]],
        education: [{ degree: 'B.Tech, Information Technology', institute: 'Nirma University', year: '2022' }],
        work: [{ employer: 'Kestrel Digital', role: 'React Native Developer', from: '2022-06', to: 'Present' }],
        projects: [{ name: 'Fitness coaching app', description: 'Workout plans, progress charts and in-app chat with coaches.', technologies: ['React Native', 'TypeScript', 'Firebase'] }] },
    ],
  },
  {
    name: 'Orbit Tech Labs', contact: 'Ravi Kumar', email: 'ravi@orbit.example.com', website: 'https://orbit.example.com', location: 'Hyderabad, Telangana', teamSize: '201-500', years: 12,
    about: 'Orbit Tech Labs delivers enterprise applications and cloud migration for BFSI and manufacturing clients. Our bench includes .NET, Python, QA automation and DevOps engineers.',
    technologies: ['.NET', 'Python', 'AWS', 'QA Automation', 'Angular'], status: 'approved', verified: true,
    devs: [
      { name: 'Anjali Reddy', email: 'anjali.r@orbit.example.com', role: '.NET Developer', months: 58, skills: [['.NET', 4.5], ['C#', 4.5], ['SQL Server', 4], ['Angular', 2], ['Azure', 1.5]],
        education: [{ degree: 'B.Tech, Computer Science', institute: 'JNTU Hyderabad', year: '2020' }],
        work: [{ employer: 'Orbit Tech Labs', role: '.NET Developer', from: '2020-08', to: 'Present' }],
        projects: [{ name: 'Loan origination system', description: 'ASP.NET Core APIs and Angular front end for a housing finance company, with maker-checker workflows.', technologies: ['.NET', 'C#', 'SQL Server', 'Angular'] }, { name: 'Plant maintenance tracker', description: 'Work orders, spares inventory and preventive maintenance schedules.', technologies: ['.NET', 'SQL Server', 'Azure'] }] },
      { name: 'Suresh Babu', email: 'suresh.b@orbit.example.com', role: 'Python Developer', months: 46, skills: [['Python', 4], ['Django', 3], ['PostgreSQL', 3], ['Docker', 2], ['Data Engineering', 1]],
        education: [{ degree: 'M.Sc., Computer Science', institute: 'Osmania University', year: '2021' }],
        work: [{ employer: 'Orbit Tech Labs', role: 'Python Developer', from: '2021-03', to: 'Present' }],
        projects: [{ name: 'Vendor onboarding portal', description: 'Django application for KYC document collection and approval workflows.', technologies: ['Python', 'Django', 'PostgreSQL'] }, { name: 'Sales reporting pipeline', description: 'Nightly ETL from SAP exports to a reporting database with pandas and Airflow.', technologies: ['Python', 'Data Engineering', 'PostgreSQL'] }] },
      { name: 'Neha Gupta', email: 'neha.g@orbit.example.com', role: 'QA Automation Engineer', months: 70, skills: [['QA Automation', 5.5], ['Selenium', 5], ['Playwright', 2], ['Java', 4], ['JavaScript', 2]],
        education: [{ degree: 'B.E., Electronics and Communication', institute: 'VTU', year: '2018' }],
        work: [{ employer: 'Orbit Tech Labs', role: 'QA Automation Engineer', from: '2019-04', to: 'Present' }, { employer: 'TestWorks', role: 'QA Engineer', from: '2018-07', to: '2019-03' }],
        projects: [{ name: 'Banking regression suite', description: '1,200-case Selenium suite with parallel runs in Jenkins, cutting regression time from 3 days to 4 hours.', technologies: ['Selenium', 'Java', 'CI/CD'] }, { name: 'Mobile banking API tests', description: 'REST-assured API suite integrated into the release pipeline.', technologies: ['Java', 'QA Automation'] }] },
      { name: 'Mohammed Irfan', email: 'irfan.m@orbit.example.com', role: 'DevOps Engineer', months: 54, skills: [['AWS', 4], ['Docker', 4], ['Kubernetes', 3], ['Terraform', 3], ['Linux', 5]],
        education: [{ degree: 'B.Tech, Computer Science', institute: 'Anna University', year: '2020' }],
        work: [{ employer: 'Orbit Tech Labs', role: 'DevOps Engineer', from: '2020-09', to: 'Present' }],
        projects: [{ name: 'Cloud migration for a manufacturer', description: 'Moved 30 workloads from on-prem VMs to AWS ECS with Terraform, cutting hosting cost by a third.', technologies: ['AWS', 'Terraform', 'Docker'] }, { name: 'CI/CD platform', description: 'GitHub Actions pipelines with environment promotion and automated rollbacks.', technologies: ['CI/CD', 'Kubernetes'] }] },
      { name: 'Pooja Iyer', email: 'pooja.i@orbit.example.com', role: 'Senior Angular Developer', months: 78, skills: [['Angular', 6], ['TypeScript', 6], ['RxJS', 5], ['Node.js', 2], ['CSS', 6]],
        education: [{ degree: 'B.E., Computer Science', institute: 'Anna University', year: '2018' }],
        work: [{ employer: 'Orbit Tech Labs', role: 'Senior Angular Developer', from: '2018-07', to: 'Present' }],
        projects: [{ name: 'Treasury management console', description: 'Angular front end for a bank treasury desk with real-time rate feeds and audit trails.', technologies: ['Angular', 'RxJS', 'WebSocket'] }, { name: 'HR self-service portal', description: 'Leave, payroll and appraisal modules used by 8,000 employees.', technologies: ['Angular', 'TypeScript'] }] },
    ],
  },
  {
    name: 'Sunrise Infotech', contact: 'Deepak Malhotra', email: 'deepak@sunrise.example.com', website: 'https://sunrise.example.com', location: 'Jaipur, Rajasthan', teamSize: '11-50', years: 3,
    about: 'Sunrise Infotech is a young services company working on web applications in React and Node.js.',
    technologies: ['React', 'Node.js'], status: 'pending', verified: false,
    devs: [
      { name: 'Ankit Sharma', email: 'ankit.s@sunrise.example.com', role: 'React Developer', months: 14, skills: [['React', 1], ['JavaScript', 1.5], ['Node.js', 0.5]],
        education: [{ degree: 'B.Tech, Computer Science', institute: 'Rajasthan Technical University', year: '2024' }],
        work: [{ employer: 'Sunrise Infotech', role: 'React Developer', from: '2024-07', to: 'Present' }],
        projects: [{ name: 'Restaurant ordering site', description: 'Menu, cart and order tracking for a restaurant chain.', technologies: ['React', 'Node.js'] }] },
    ],
  },
];

async function seedDemo() {
  const exists = await one('SELECT 1 FROM companies WHERE work_email=$1', [DEMO_COMPANIES[0].email]);
  if (exists) { console.log('[seed] demo data already present'); return; }
  const pw = await hashPassword(DEMO_PASSWORD);

  // Clients
  const clients = [
    { name: 'Rahul Bansal', email: 'rahul@client.example.com', company: 'Bansal Retail Pvt Ltd' },
    { name: 'Fatima Khan', email: 'fatima@client.example.com', company: null },
  ];
  const clientIds: string[] = [];
  for (const c of clients) {
    const u = await one(`INSERT INTO users(email, password_hash, role, name) VALUES ($1,$2,'client',$3) RETURNING id`, [c.email, pw, c.name]);
    await q('INSERT INTO clients(user_id, company_name) VALUES ($1,$2)', [u!.id, c.company]);
    clientIds.push(u!.id);
  }

  const devIds: Record<string, string> = {};
  for (const co of DEMO_COMPANIES) {
    const owner = await one(`INSERT INTO users(email, password_hash, role, name) VALUES ($1,$2,'company',$3) RETURNING id`, [co.email, pw, co.contact]);
    const company = await one(
      `INSERT INTO companies(owner_user_id, name, slug, contact_person, work_email, about, website, location, team_size, technologies, years_in_business, status, verified, approved_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, CASE WHEN $12='approved' THEN now() - interval '60 days' ELSE NULL END) RETURNING id`,
      [owner!.id, co.name, slugify(co.name), co.contact, co.email, co.about, co.website, co.location, co.teamSize, co.technologies, co.years, co.status, co.verified],
    );
    const cid = company!.id;
    await q(`INSERT INTO company_members(company_id, user_id, member_role) VALUES ($1,$2,'owner') ON CONFLICT DO NOTHING`, [cid, owner!.id]);
    for (const d of co.devs) {
      const skills: { skillId: number | null; name: string; years: number }[] = [];
      const ids: number[] = [];
      for (const [name, years] of d.skills) {
        const r = await resolveSkill(name);
        if (r) { ids.push(r.id); skills.push({ skillId: r.id, name: r.name, years }); } else skills.push({ skillId: null, name, years });
      }
      const row = await one(
        `INSERT INTO developers(company_id, peid, name, email, role_title, exp_months, skills, skill_ids, education, work_experience, projects, resume_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [cid, d.peid ?? null, d.name, d.email, d.role, d.months, JSON.stringify(skills), ids, JSON.stringify(d.education), JSON.stringify(d.work), JSON.stringify(d.projects), `resumes/demo/${slugify(d.name)}.pdf`],
      );
      await q('UPDATE developers SET profile_complete=$2 WHERE id=$1', [row!.id, developerComplete(row)]);
      const di = Object.keys(devIds).length;
      await q(
        `UPDATE developers SET available_from=$2, engagement=$3, rate_monthly_paise=$4, rate_hourly_paise=$5, verified=$6 WHERE id=$1`,
        [row!.id, new Date(Date.now() + (di % 4) * 7 * 86400000), di % 3 === 0 ? 'both' : 'full-time', (90000 + Math.round(d.months / 12) * 25000) * 100, (600 + Math.round(d.months / 12) * 150) * 100, co.verified && di % 2 === 0],
      );
      await refreshSearchVector(row!.id);
      devIds[d.name] = row!.id;
    }
    if (co.status === 'approved') {
      // Buy slots (mock payment) and list every developer.
      const order = await createSlotOrder(cid, co.devs.length + 1);
      await markOrderPaid(order.razorpay_order_id, `pay_seed_${cid.slice(0, 8)}`);
      for (const d of co.devs) { await listDeveloper(cid, devIds[d.name]); await activateSlot(cid, devIds[d.name]); }
    }
    await recomputeCompany(cid);
  }

  // A real chat between Rahul and Nimbus about Rohit, then an approved review.
  const nimbus = await one('SELECT id FROM companies WHERE work_email=$1', [DEMO_COMPANIES[0].email]);
  const thread = await one(`INSERT INTO threads(client_user_id, company_id, developer_id, last_message_at, client_messages, company_messages) VALUES ($1,$2,$3, now() - interval '2 days', 2, 2) RETURNING id`, [clientIds[0], nimbus!.id, devIds['Rohit Verma']]);
  const nimbusOwner = await one('SELECT owner_user_id FROM companies WHERE id=$1', [nimbus!.id]);
  const msgs: [string, string, string, string | null][] = [
    [clientIds[0], 'client', 'Hi, we need an Angular developer for a 6-month insurance portal project. Is Rohit available from next week?', null],
    [nimbusOwner!.owner_user_id, 'company', 'Hello Rahul, yes Rohit is available and can start on Monday. He has worked on a similar claims portal. Would you like to interview him first?', null],
    [clientIds[0], 'client', 'Yes please. Sending an interview invite now.', JSON.stringify({ scheduledAt: new Date(Date.now() + 3 * 86400000).toISOString(), meetingLink: 'https://meet.google.com/abc-defg-hij', note: 'Technical round with our lead' })],
    [nimbusOwner!.owner_user_id, 'company', 'Confirmed, Rohit will join the call. Thank you.', null],
  ];
  let t = Date.now() - 3 * 86400000;
  for (const [uid, side, body, interview] of msgs) {
    t += 3600000;
    await q(`INSERT INTO messages(thread_id, sender_user_id, sender_side, kind, body, interview, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [thread!.id, uid, side, interview ? 'interview' : 'text', interview ? 'Interview scheduled' : body, interview, new Date(t)]);
  }
  await q(`INSERT INTO reviews(company_id, client_user_id, thread_id, rating, title, body, status) VALUES ($1,$2,$3,5,'Quick, professional and well prepared','Nimbus replied within an hour and Rohit joined our project the following Monday. The profile matched what we saw in the interview.','approved')`, [nimbus!.id, clientIds[0], thread!.id]);
  const orbit = await one('SELECT id, owner_user_id FROM companies WHERE work_email=$1', [DEMO_COMPANIES[2].email]);
  const t2 = await one(`INSERT INTO threads(client_user_id, company_id, developer_id, last_message_at, client_messages, company_messages) VALUES ($1,$2,$3, now() - interval '10 days', 1, 1) RETURNING id`, [clientIds[1], orbit!.id, devIds['Neha Gupta']]);
  await q(`INSERT INTO messages(thread_id, sender_user_id, sender_side, body, created_at) VALUES ($1,$2,'client','Is Neha available for a 3-month QA automation engagement?', now() - interval '11 days'), ($1,$3,'company','Yes, she is. Happy to set up a call.', now() - interval '10 days')`, [t2!.id, clientIds[1], orbit!.owner_user_id]);
  await q(`INSERT INTO reviews(company_id, client_user_id, thread_id, rating, title, body, status) VALUES ($1,$2,$3,4,'Solid QA team','Good communication and Neha set up our regression suite in three weeks. Reporting could be a bit faster.','approved')`, [orbit!.id, clientIds[1], t2!.id]);
  // Outside review sites: verified ones count in the total, the pending one waits for an admin.
  const kestrel = await one('SELECT id FROM companies WHERE work_email=$1', [DEMO_COMPANIES[1].email]);
  const sources: [string, string, string, number, number, string][] = [
    [nimbus!.id, 'clutch', 'https://clutch.co/profile/nimbus-softworks', 38, 4.9, 'verified'],
    [nimbus!.id, 'goodfirms', 'https://www.goodfirms.co/company/nimbus-softworks', 21, 4.8, 'verified'],
    [nimbus!.id, 'google', 'https://g.page/nimbus-softworks', 64, 4.6, 'verified'],
    [nimbus!.id, 'trustpilot', 'https://www.trustpilot.com/review/nimbus.example.com', 12, 4.3, 'pending'],
    [orbit!.id, 'clutch', 'https://clutch.co/profile/orbit-tech-labs', 17, 4.7, 'verified'],
    [orbit!.id, 'google', 'https://g.page/orbit-tech-labs', 41, 4.4, 'verified'],
    [orbit!.id, 'g2', 'https://www.g2.com/sellers/orbit-tech-labs', 9, 4.5, 'verified'],
    [kestrel!.id, 'upwork', 'https://www.upwork.com/agencies/kestrel-digital', 26, 4.9, 'verified'],
    [kestrel!.id, 'accelfied', 'https://accelfied.com/companies/kestrel-digital', 8, 4.8, 'verified'],
  ];
  for (const [cid, platform, url, n, rating, status] of sources) {
    await q(`INSERT INTO company_review_sources(company_id, platform, url, review_count, rating, status, verified_at, submitted_at) VALUES ($1,$2,$3,$4,$5,$6, CASE WHEN $6='verified' THEN now() - interval '20 days' END, now() - interval '25 days')`, [cid, platform, url, n, rating, status]);
  }
  await q(`UPDATE companies SET services=$2, industries=$3 WHERE id=$1`, [nimbus!.id, ['Web app development', 'Dedicated developers', 'API development', 'Cloud migration'], ['Insurance', 'Healthcare', 'Logistics']]);
  await q(`UPDATE companies SET services=$2, industries=$3 WHERE id=$1`, [orbit!.id, ['Enterprise software', 'QA and testing', 'Staff augmentation'], ['Banking', 'Manufacturing']]);
  await q(`UPDATE companies SET services=$2, industries=$3 WHERE id=$1`, [kestrel!.id, ['Mobile app development', 'Web development'], ['Retail', 'Education']]);
  await recomputeCompany(nimbus!.id);
  await recomputeCompany(orbit!.id);
  await recomputeCompany(kestrel!.id);
  await q(`INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2), ($1,$3), ($4,$5)`, [clientIds[0], devIds['Rohit Verma'], devIds['Pooja Iyer'], clientIds[1], devIds['Neha Gupta']]);
  // Shortlists: Nimbus paid to open the chat about Rohit and Orbit about Neha (amounts held until the client decides);
  // Orbit has not opened the chat for Pooja yet.
  for (const [client, dev] of [[clientIds[0], devIds['Rohit Verma']], [clientIds[1], devIds['Neha Gupta']]] as const) {
    const dr = await one(`INSERT INTO detail_requests(client_user_id, developer_id, company_id, created_at) SELECT $1, $2, company_id, now() - interval '12 days' FROM developers WHERE id=$2 RETURNING id, company_id`, [client, dev]);
    const o = await createUnlockOrder(dr!.company_id, dr!.id);
    if (o) await markOrderPaid(o.razorpay_order_id, `pay_seed_unl_${dr!.id.slice(0, 8)}`);
  }
  await q(`INSERT INTO detail_requests(client_user_id, developer_id, company_id) SELECT $1, $2, company_id FROM developers WHERE id=$2`, [clientIds[0], devIds['Pooja Iyer']]);
  await q(`INSERT INTO saved_searches(client_user_id, kind, query, parsed) VALUES ($1,'text','Hire Angular developer 4 years','{"role":"Angular developer","minYears":4}')`, [clientIds[0]]);

  // A requirement from Fatima with one proposal from Orbit.
  const reqSkill = await resolveSkill('QA Automation');
  const req = await one(
    `INSERT INTO requirements(client_user_id, title, description, skills, skill_ids, min_years, budget_paise, engagement, start_date, duration_months)
     VALUES ($1,'QA automation engineer for a 3-month regression project','We need one QA automation engineer to build a Playwright regression suite for a banking web app. Remote, IST hours, 3 months with possible extension.', $2, $3, 3, 15000000, 'full-time', now()::date + 14, 3) RETURNING id`,
    [clientIds[1], ['QA Automation', 'Playwright'], reqSkill ? [reqSkill.id] : []],
  );
  await q(`INSERT INTO proposals(requirement_id, company_id, developer_id, sent_by, message, rate_paise, available_from) VALUES ($1,$2,$3,$4,'Neha has built two banking regression suites and can start in two weeks.', 14500000, now()::date + 14)`, [req!.id, orbit!.id, devIds['Neha Gupta'], orbit!.owner_user_id]);

  // Interview times for the demo developers, so the booking calendar has free slots.
  await q(`UPDATE developers SET interview_hours='{"days":[1,2,3,4,5],"from":"11:00","to":"18:00","slotMinutes":30,"timeZone":"Asia/Kolkata"}' WHERE status='listed'`);

  await seedBlog();
  console.log(`[seed] demo companies: ${DEMO_COMPANIES.map((c) => `${c.email}`).join(', ')} (password ${DEMO_PASSWORD})`);
  console.log(`[seed] demo clients: ${clients.map((c) => c.email).join(', ')} (password ${DEMO_PASSWORD})`);
}

/** Blog categories and the first real articles. Runs on every seed; never touches a post that already exists. */
async function seedStarterBlog() {
  const admin = await one('SELECT id FROM users WHERE email=$1', [ADMIN_EMAIL]);
  const catIds: Record<string, number> = {};
  for (const c of BLOG_CATEGORIES) {
    const r = await one(`INSERT INTO blog_categories(name, slug, description, sort_order) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id`, [c.name, c.slug, c.description, c.sort]);
    catIds[c.slug] = r!.id;
  }
  for (const p of STARTER_POSTS) {
    const html = cleanHtml(p.body);
    const text = htmlToText(html);
    const row = await one(
      `INSERT INTO blog_posts(title, slug, excerpt, body_html, body_text, category_id, tags, author_user_id, author_name, status, published_at, reading_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published', now() - ($10 || ' days')::interval, $11) ON CONFLICT (slug) DO NOTHING RETURNING id`,
      [p.title, slugify(p.title), p.excerpt, html, text, catIds[p.category], p.tags, admin?.id ?? null, p.author, String(p.daysAgo), readingMinutes(text)],
    );
    if (row) await refreshBlogSearch(row.id);
  }
  // The old demo article still said half the slot fee comes back; that is no longer how billing works.
  const OLD = 'half the slot fee is refunded automatically';
  const stale = await q<{ id: string; body_html: string }>(`SELECT id, body_html FROM blog_posts WHERE body_html LIKE '%' || $1 || '%'`, [OLD]);
  const fresh = BLOG_POSTS.find((p) => p.body.includes('Listing a developer is free'));
  for (const s of stale) {
    if (!fresh) break;
    const html = s.body_html.replace(/<p>Listing a developer takes one slot[^<]*<\/p>/, cleanHtml(fresh.body.slice(fresh.body.lastIndexOf('<p>Listing a developer is free'))));
    const text = htmlToText(html);
    await q('UPDATE blog_posts SET body_html=$2, body_text=$3 WHERE id=$1', [s.id, html, text]);
    await refreshBlogSearch(s.id);
  }
}

async function seedBlog() {
  const admin = await one('SELECT id, name FROM users WHERE email=$1', [ADMIN_EMAIL]);
  const catIds: Record<string, number> = {};
  for (const c of BLOG_CATEGORIES) {
    const r = await one(`INSERT INTO blog_categories(name, slug, description, sort_order) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [c.name, c.slug, c.description, c.sort]);
    catIds[c.slug] = r!.id;
  }
  const sources = ['google', 'google', 'google', 'direct', 'whatsapp', 'linkedin', 'direct', 'other'];
  const devices = ['mobile', 'mobile', 'desktop', 'desktop', 'tablet'];
  const cities: [string, string][] = [['IN', 'Pune'], ['IN', 'Bengaluru'], ['IN', 'Hyderabad'], ['IN', 'Jaipur'], ['IN', 'Mumbai'], ['AE', 'Dubai'], ['IN', 'Delhi']];
  for (const [i, p] of BLOG_POSTS.entries()) {
    const html = cleanHtml(p.body);
    const text = htmlToText(html);
    const row = await one(
      `INSERT INTO blog_posts(title, slug, excerpt, body_html, body_text, category_id, tags, author_user_id, author_name, status, published_at, reading_minutes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published', now() - ($10 || ' days')::interval, $11) ON CONFLICT (slug) DO NOTHING RETURNING id`,
      [p.title, slugify(p.title), p.excerpt, html, text, catIds[p.category], p.tags, admin?.id ?? null, p.author, String(p.daysAgo), readingMinutes(text)],
    );
    if (!row) continue;
    await refreshBlogSearch(row.id);
    // Views spread over the days since publishing, so the analytics graph has something to show.
    let n = 0;
    for (let d = p.daysAgo; d >= 0; d--) {
      const perDay = 3 + ((i * 7 + d * 3) % 6);
      for (let k = 0; k < perDay; k++) {
        n++;
        const idx = (d * 5 + k + i) % sources.length;
        const [country, city] = cities[(d + k + i) % cities.length];
        const read = 20 + ((d * 13 + k * 29) % 220);
        const scroll = Math.min(100, 20 + ((d * 17 + k * 23) % 90));
        await q(
          `INSERT INTO blog_views(post_id, visitor_hash, is_unique_day, source, referrer_host, device, country, city, read_seconds, scroll_percent, completed, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() - ($12 || ' days')::interval - ($13 || ' minutes')::interval)`,
          [row.id, `seed-${i}-${d}-${k}`, k % 4 !== 3, sources[idx], sources[idx] === 'google' ? 'www.google.com' : sources[idx] === 'linkedin' ? 'www.linkedin.com' : null, devices[(d + k) % devices.length], country, city, read, scroll, scroll >= 90, String(d), String(k * 37)],
        );
      }
    }
    await q('UPDATE blog_posts SET view_count=$2 WHERE id=$1', [row.id, n]);
  }
}

export async function seedAll(demo = process.env.SEED_DEMO !== 'false') {
  await migrate();
  await seedReference();
  await seedStarterBlog();
  if (demo) await seedDemo();
}

/** Drops everything and seeds again. Used by tests. */
export async function resetAndSeed() {
  await q('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await seedAll(true);
}

if (require.main === module) {
  const run = process.argv.includes('--reset') ? resetAndSeed() : seedAll();
  run.then(() => { console.log('[seed] done'); return pool.end(); }).catch((e) => { console.error(e); process.exit(1); });
}
