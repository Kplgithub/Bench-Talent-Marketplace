/**
 * Integration tests against the seeded database. Run `npm run seed` first.
 * Covers privacy rules in the API, the slot limit, the hired rule and the automatic refund.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { pool, one, q } from '../src/lib/db';
import { processDueSlots } from '../src/services/billing';
import { resetAndSeed } from '../src/db/seed';

let server: http.Server;
let base: string;

before(async () => {
  await resetAndSeed();
  server = http.createServer(createApp());
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
});
after(async () => {
  server.close();
  await pool.end();
});

async function call(path: string, init: RequestInit & { cookie?: string } = {}) {
  const res = await fetch(base + path, { ...init, headers: { 'content-type': 'application/json', ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.headers ?? {}) } });
  const cookie = res.headers.get('set-cookie')?.split(';')[0];
  return { status: res.status, body: await res.json().catch(() => null), cookie };
}
async function login(email: string) {
  const r = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: 'Demo@12345' }) });
  assert.equal(r.status, 200, `login ${email}`);
  return r.cookie!;
}

test('visitor search hides company and private fields', async () => {
  const r = await call('/api/public/search?q=Angular%20developer');
  assert.equal(r.status, 200);
  assert.ok(r.body.total >= 2);
  for (const d of r.body.all) {
    assert.deepEqual(Object.keys(d).sort(), ['availability', 'expMonths', 'featured', 'id', 'matchPercent', 'name', 'rates', 'skills', 'verified']);
  }
  assert.equal(r.body.bestFit.length, 2);
});

test('visitors see a limited profile; full profile needs a client login; company and projects stay hidden until approval', async () => {
  const s = await call('/api/public/search?q=Angular%20developer');
  const rohit = await one(`SELECT id FROM developers WHERE name='Rohit Verma'`);
  const pooja = await one(`SELECT id FROM developers WHERE name='Pooja Iyer'`);
  assert.ok(s.body.all.length > 0);
  const anon = await call(`/api/client/developers/${rohit!.id}`);
  assert.equal(anon.status, 200);
  assert.equal(anon.body.visitor, true);
  assert.ok(anon.body.developer.skills.length > 0);
  assert.equal(anon.body.developer.company.name, undefined);
  assert.equal(anon.body.developer.projects, undefined);
  assert.equal(anon.body.developer.workExperience, undefined);
  assert.equal(anon.body.developer.education, undefined);
  assert.ok(anon.body.developer.counts.projects >= 0);
  assert.doesNotMatch(JSON.stringify(anon.body), /@|Nimbus|Kestrel|Orbit/);
  const cookie = await login('rahul@client.example.com');
  // Approved request: the company is visible, contact details never are.
  const r = await call(`/api/client/developers/${rohit!.id}`, { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.body.detailStatus, 'approved');
  assert.ok(r.body.developer.company.name);
  assert.ok(r.body.developer.company.contactPerson);
  assert.ok(Array.isArray(r.body.developer.education));
  assert.equal(r.body.developer.projectsHidden, false);
  assert.equal(r.body.developer.mobile, undefined);
  assert.equal(r.body.developer.email, undefined);
  assert.equal(r.body.developer.company.workEmail, undefined);
  // Pending request: everything except who the company is.
  const p = await call(`/api/client/developers/${pooja!.id}`, { cookie });
  assert.equal(p.body.detailStatus, 'pending');
  assert.ok(Array.isArray(p.body.developer.education));
  assert.deepEqual(p.body.developer.projects, []);
  assert.equal(p.body.developer.projectsHidden, true);
  assert.doesNotMatch(JSON.stringify(p.body), /Orbit|Nimbus|Kestrel/);
  assert.equal(p.body.developer.company.name, undefined);
  assert.equal(p.body.developer.company.slug, undefined);
  assert.equal(p.body.developer.company.id, undefined);
  assert.equal(p.body.developer.company.contactPerson, undefined);
  // The chat does not name the company either.
  const threads = await call('/api/chat/threads', { cookie });
  assert.ok(threads.body.threads.every((t: any) => t.developer.id !== pooja!.id || t.company.name === 'The company'));
});

test('shortlisting sends a request; the company approves it and pays for the developer; the client then sees the company', async () => {
  const client = await login('fatima@client.example.com');
  const kestrelCookie = await login('amit@kestrel.example.com');
  const co = await one(`SELECT id FROM companies WHERE work_email='amit@kestrel.example.com'`);
  const karan = await one(`SELECT id FROM developers WHERE name='Karan Patel'`);
  const sl = await call(`/api/client/shortlist/${karan!.id}`, { cookie: client, method: 'POST' });
  assert.equal(sl.status, 201);
  assert.equal(sl.body.detailStatus, 'pending');
  const list = await call('/api/company/requests', { cookie: kestrelCookie });
  const req = list.body.requests.find((x: any) => x.developerId === karan!.id);
  assert.equal(req.status, 'pending');
  // No free slot and no month running: the company has to pay first.
  await q(`UPDATE slots SET status='closed', outcome='no_refund', closed_at=now() WHERE developer_id=$1 AND status='active'`, [karan!.id]);
  await q(`UPDATE slots SET status='closed', outcome='no_refund', closed_at=now() WHERE company_id=$1 AND status='available'`, [co!.id]);
  const blocked = await call(`/api/company/requests/${req.id}/approve`, { cookie: kestrelCookie, method: 'POST' });
  assert.equal(blocked.status, 402);
  assert.equal(blocked.body.code, 'payment_required');
  const order = await call('/api/company/billing/orders', { cookie: kestrelCookie, method: 'POST', body: JSON.stringify({ slots: 1 }) });
  assert.equal(order.status, 201);
  const sig = await call('/api/payments/mock-pay', { cookie: kestrelCookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: order.body.order.razorpayOrderId }) });
  assert.equal(sig.status, 200);
  assert.equal((await call('/api/payments/verify', { cookie: kestrelCookie, method: 'POST', body: JSON.stringify(sig.body) })).status, 200);
  const ok = await call(`/api/company/requests/${req.id}/approve`, { cookie: kestrelCookie, method: 'POST' });
  assert.equal(ok.status, 200);
  const active = await one(`SELECT 1 FROM slots WHERE developer_id=$1 AND status='active'`, [karan!.id]);
  assert.ok(active, 'the developer month started');
  const seen = await call(`/api/client/developers/${karan!.id}`, { cookie: client });
  assert.equal(seen.body.detailStatus, 'approved');
  assert.equal(seen.body.developer.company.name, 'Kestrel Digital');
});

test('company sees its own developers with private fields, and cannot see another company', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const r = await call('/api/company/developers', { cookie });
  assert.equal(r.status, 200);
  assert.ok(r.body.developers[0].email);
  assert.equal(r.body.developers[0].mobile, undefined);
  const other = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='ravi@orbit.example.com' LIMIT 1`);
  const x = await call(`/api/company/developers/${other!.id}`, { cookie });
  assert.equal(x.status, 404);
  const prof = await call(`/api/client/developers/${other!.id}`, { cookie });
  assert.equal(prof.status, 403);
});

test('listing a developer is free and does not use a slot', async () => {
  const cookie = await login('amit@kestrel.example.com');
  const created = await call('/api/company/developers', { cookie, method: 'POST', body: JSON.stringify({ name: 'Test Dev', email: 'test.dev@kestrel.example.com', roleTitle: 'React Developer', expYears: 2, skills: [{ name: 'React', years: 2 }] }) });
  assert.equal(created.status, 201);
  const before = await call('/api/company/billing', { cookie });
  const listed = await call(`/api/company/developers/${created.body.developer.id}/list`, { cookie, method: 'POST' });
  assert.equal(listed.status, 200);
  const after = await call('/api/company/billing', { cookie });
  assert.deepEqual(after.body.slots, before.body.slots);
  await q(`DELETE FROM developers WHERE id=$1`, [created.body.developer.id]);
});

test('mock checkout adds slots, creates an invoice and a ledger entry, and is idempotent', async () => {
  const cookie = await login('amit@kestrel.example.com');
  const order = await call('/api/company/billing/orders', { cookie, method: 'POST', body: JSON.stringify({ slots: 2 }) });
  assert.equal(order.status, 201);
  const pay = await call('/api/payments/mock-pay', { cookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: order.body.order.razorpayOrderId }) });
  const v1 = await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(pay.body) });
  assert.equal(v1.status, 200);
  assert.equal(v1.body.alreadyPaid, false);
  const v2 = await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(pay.body) });
  assert.equal(v2.body.alreadyPaid, true);
  const bad = await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify({ ...pay.body, razorpaySignature: 'deadbeef' }) });
  assert.equal(bad.status, 400);
  const billing = await call('/api/company/billing', { cookie });
  assert.ok(billing.body.slots.available >= 2);
  assert.ok(billing.body.invoices.some((i: any) => i.slots === 2));
  const slots = await q(`SELECT id FROM slots WHERE order_id=$1`, [order.body.order.id]);
  assert.equal(slots.length, 2);
});

test('refund runs automatically when the month ends without a hire, once per slot', async () => {
  const co = await one(`SELECT id FROM companies WHERE work_email='priya@nimbus.example.com'`);
  const slot = await one(`SELECT s.id, s.developer_id, s.price_paise FROM slots s WHERE s.company_id=$1 AND s.status='active' LIMIT 1`, [co!.id]);
  await q(`UPDATE slots SET ends_at = now() - interval '1 minute' WHERE id=$1`, [slot!.id]);
  await processDueSlots();
  await processDueSlots();
  const refunds = await q(`SELECT * FROM refunds WHERE slot_id=$1`, [slot!.id]);
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].status, 'processed');
  assert.equal(refunds[0].amount_paise, Math.floor(slot!.price_paise * 0.5));
  const s = await one(`SELECT status, outcome FROM slots WHERE id=$1`, [slot!.id]);
  assert.equal(s!.status, 'closed');
  assert.equal(s!.outcome, 'refunded');
  const dev = await one(`SELECT status FROM developers WHERE id=$1`, [slot!.developer_id]);
  assert.equal(dev!.status, 'hidden');
  const ledger = await q(`SELECT * FROM ledger_entries WHERE refund_id=$1`, [refunds[0].id]);
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].amount_paise, -refunds[0].amount_paise);
  // the email is queued in the background, so give it a moment to land in the log
  let mail = null;
  for (let i = 0; i < 40 && !mail; i++) {
    mail = await one(`SELECT 1 FROM email_log WHERE template_key='refund_issued' AND to_email='priya@nimbus.example.com'`);
    if (!mail) await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(mail);
});

test('a hired developer gets no refund when the month ends', async () => {
  const cookie = await login('ravi@orbit.example.com');
  const co = await one(`SELECT id FROM companies WHERE work_email='ravi@orbit.example.com'`);
  const slot = await one(`SELECT s.id, s.developer_id FROM slots s WHERE s.company_id=$1 AND s.status='active' LIMIT 1`, [co!.id]);
  const hired = await call(`/api/company/developers/${slot!.developer_id}/hired`, { cookie, method: 'POST' });
  assert.equal(hired.status, 200);
  await q(`UPDATE slots SET ends_at = now() - interval '1 minute' WHERE id=$1`, [slot!.id]);
  await processDueSlots();
  const s = await one(`SELECT status, outcome FROM slots WHERE id=$1`, [slot!.id]);
  assert.equal(s!.status, 'closed');
  assert.equal(s!.outcome, 'hired');
  assert.equal((await q(`SELECT 1 FROM refunds WHERE slot_id=$1`, [slot!.id])).length, 0);
});

test('a client can review only after a real chat, and chat text is masked', async () => {
  const cookie = await login('fatima@client.example.com');
  const nimbus = await one(`SELECT id FROM companies WHERE work_email='priya@nimbus.example.com'`);
  const no = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(no.status, 403);
  const dev = await one(`SELECT id FROM developers WHERE company_id=$1 AND status='listed' LIMIT 1`, [nimbus!.id]);
  const t = await call('/api/chat/threads', { cookie, method: 'POST', body: JSON.stringify({ developerId: dev!.id }) });
  assert.equal(t.status, 201);
  const m = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie, method: 'POST', body: JSON.stringify({ body: 'Hi, call me on 9876543210 or email me@x.com' }) });
  assert.equal(m.status, 201);
  assert.ok(!m.body.message.body.includes('9876543210'));
  assert.ok(!m.body.message.body.includes('me@x.com'));
  const stillNo = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(stillNo.status, 403, 'company has not replied yet');
  const coCookie = await login('priya@nimbus.example.com');
  const reply = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie: coCookie, method: 'POST', body: JSON.stringify({ body: 'Hello! Yes, available from Monday.' }) });
  assert.equal(reply.status, 201);
  const yes = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(yes.status, 201);
  const other = await call(`/api/chat/threads/${t.body.threadId}`, { cookie: await login('amit@kestrel.example.com') });
  assert.equal(other.status, 403);
});

test('admin routes need an admin, and pending companies are invisible in search', async () => {
  const client = await login('rahul@client.example.com');
  assert.equal((await call('/api/admin/dashboard', { cookie: client })).status, 403);
  const admin = await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  const dash = await call('/api/admin/dashboard', { cookie: admin.cookie });
  assert.equal(dash.status, 200);
  assert.ok(dash.body.counts.pending_companies >= 1);
  const s = await call('/api/public/search?q=React%20developer');
  assert.ok(!s.body.all.some((d: any) => d.name === 'Ankit Sharma'), 'developer of a pending company is hidden');
});

test('signup needs an official email that matches the company name, and has no phone field', async () => {
  const company = (email: string, companyName: string) => call('/api/auth/signup/company', { method: 'POST', body: JSON.stringify({ companyName, contactPerson: 'Test Person', email, password: 'Secret@12345' }) });
  assert.equal((await company('someone@gmail.com', 'My Career Solution')).status, 400);
  assert.equal((await company('someone@randomsite.com', 'My Career Solution')).status, 400);
  assert.equal((await company('not-an-email', 'My Career Solution')).status, 400);
  assert.equal((await company('hr@mycareersolution.com', 'My Career Solution')).status, 201);
  const client = (email: string, companyName?: string) => call('/api/auth/signup/client', { method: 'POST', body: JSON.stringify({ name: 'Test Client', companyName, email, password: 'Secret@12345' }) });
  assert.equal((await client('a@mcs.io')).status, 400); // company name is required
  assert.equal((await client('a@mcs.io', 'My Career Solution')).status, 201);
});

test('a developer needs the company email domain and several developers can share one email', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const dev = (name: string, email: string) => call('/api/company/developers', { method: 'POST', cookie, body: JSON.stringify({ name, email, roleTitle: 'Developer', expYears: 3, skills: [{ name: 'Angular', years: 3 }] }) });
  assert.equal((await dev('Shared One', 'bench@gmail.com')).status, 400);
  assert.equal((await dev('Shared One', 'bench@other-firm.com')).status, 400);
  assert.equal((await dev('Shared One', 'bench@nimbus.example.com')).status, 201);
  assert.equal((await dev('Shared Two', 'bench@nimbus.example.com')).status, 201);
});

test('after a hire the company asks for a review; the client answers; only reviews of 3 stars or less can be sent for removal', async () => {
  const company = await login('priya@nimbus.example.com');
  const client = await login('fatima@client.example.com');
  const dev = await one(`SELECT id FROM developers WHERE name='Sneha Kulkarni'`);
  const fatima = await one(`SELECT id FROM users WHERE email='fatima@client.example.com'`);
  const body = JSON.stringify({ developerId: dev!.id, clientUserId: fatima!.id });
  await q(`DELETE FROM reviews WHERE client_user_id=$1`, [fatima!.id]); // start without an earlier review
  // Not hired yet: no request.
  await q(`UPDATE developers SET status='listed' WHERE id=$1`, [dev!.id]);
  assert.equal((await call('/api/company/review-requests', { cookie: company, method: 'POST', body })).status, 400);
  await q(`UPDATE developers SET status='hired', hired_at=now() WHERE id=$1`, [dev!.id]);
  const asked = await call('/api/company/review-requests', { cookie: company, method: 'POST', body });
  assert.equal(asked.status, 201);
  assert.equal((await call('/api/company/review-requests', { cookie: company, method: 'POST', body })).status, 400); // only once
  const mine = await call('/api/client/review-requests', { cookie: client });
  assert.equal(mine.body.requests.length, 1);
  const done = await call(`/api/client/review-requests/${mine.body.requests[0].id}/review`, { cookie: client, method: 'POST', body: JSON.stringify({ rating: 2, body: 'The developer did not start on the agreed date.' }) });
  assert.equal(done.status, 201);
  const list = await call('/api/company/reviews', { cookie: company });
  const review = list.body.reviews.find((r: any) => r.rating === 2);
  assert.ok(review, 'review is public straight away');
  assert.equal(review.canRequestRemoval, true);
  assert.equal((await call(`/api/company/reviews/${review.id}/request-removal`, { cookie: company, method: 'POST', body: JSON.stringify({ reason: 'The start date was agreed in writing.' }) })).status, 200);
  const admin = await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  const queue = await call('/api/admin/reviews?status=removal', { cookie: admin.cookie });
  assert.equal(queue.body.reviews.length, 1);
  // A 4 or 5 star review never offers removal.
  await q(`UPDATE reviews SET rating=5 WHERE id=$1`, [review.id]);
  const again = await call('/api/company/reviews', { cookie: company });
  assert.equal(again.body.reviews.find((r: any) => r.id === review.id).canRequestRemoval, false);
  assert.equal((await call(`/api/company/reviews/${review.id}/request-removal`, { cookie: company, method: 'POST', body: JSON.stringify({ reason: 'Please remove this one too.' }) })).status, 400);
});

test('screening stays hidden until the admin switches it on; then client pays and admin sends the video', async () => {
  const client = await login('rahul@client.example.com');
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const dev = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE d.status='listed' AND c.status='approved' ORDER BY d.name LIMIT 1`);
  assert.equal((await call(`/api/client/developers/${dev!.id}`, { cookie: client })).body.screening, null);
  assert.equal((await call(`/api/client/screening/${dev!.id}/order`, { cookie: client, method: 'POST', body: '{}' })).status, 403);

  const cur = (await call('/api/admin/billing', { cookie: admin })).body.settings;
  const save = (extra: object) => call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ ...cur, ...extra }) });
  assert.equal((await save({ screeningEnabled: true, screeningPricePaise: 250000 })).status, 200);
  assert.equal((await call(`/api/client/developers/${dev!.id}`, { cookie: client })).body.screening.pricePaise, 250000);

  const order = await call(`/api/client/screening/${dev!.id}/order`, { cookie: client, method: 'POST', body: JSON.stringify({ focus: 'Angular depth' }) });
  assert.equal(order.status, 201);
  const sig = await call('/api/payments/mock-pay', { cookie: client, method: 'POST', body: JSON.stringify({ razorpayOrderId: order.body.order.razorpayOrderId }) });
  assert.equal((await call('/api/payments/verify', { cookie: client, method: 'POST', body: JSON.stringify(sig.body) })).status, 200);

  const list = await call('/api/admin/screenings', { cookie: admin });
  const s = list.body.screenings.find((x: any) => x.focus === 'Angular depth');
  assert.equal(s.status, 'paid');
  const done = await call(`/api/admin/screenings/${s.id}/complete`, { cookie: admin, method: 'POST', body: JSON.stringify({ videoUrl: 'https://videos.example.com/abc', questions: '1. Explain change detection\n2. RxJS switchMap' }) });
  assert.equal(done.status, 200);
  const mine = await call('/api/client/screening', { cookie: client });
  assert.equal(mine.body.screenings[0].status, 'completed');
  assert.match(mine.body.screenings[0].questions, /change detection/);
  await save({ screeningEnabled: false });
  assert.equal((await call(`/api/client/developers/${dev!.id}`, { cookie: client })).body.screening, null);
});

test('company developers carry a profile score of 10 / 20 / 70 parts', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const r = await call('/api/company/developers', { cookie });
  const sc = r.body.developers[0].profileScore;
  assert.ok(sc.score >= 0 && sc.score <= 100);
  assert.equal(sc.score, sc.parts.verified + sc.parts.company + sc.parts.developer);
  assert.ok(sc.parts.verified <= 10 && sc.parts.company <= 20 && sc.parts.developer <= 70);
});

test('a company can pay to feature one developer, and pays a fee before verification when the admin sets one', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const cur = (await call('/api/admin/billing', { cookie: admin })).body.settings;
  await call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ ...cur, verificationPricePaise: 300000, featuredPricePaise: 199900 }) });
  const dev = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='priya@nimbus.example.com' AND d.status='listed' LIMIT 1`);
  assert.ok(dev, 'a listed Nimbus developer');
  const o = await call(`/api/company/developers/${dev!.id}/feature`, { cookie, method: 'POST' });
  assert.equal(o.status, 201);
  const sig = await call('/api/payments/mock-pay', { cookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: o.body.order.razorpayOrderId }) });
  assert.equal((await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(sig.body) })).status, 200);
  const d = await call(`/api/company/developers/${dev!.id}`, { cookie });
  assert.ok(d.body.developer.featuredUntil, 'featured until is set');
  // Verification: upload is refused until paid.
  const co = await one(`SELECT id FROM companies WHERE work_email='priya@nimbus.example.com'`);
  await q(`UPDATE companies SET verification_paid_at=NULL WHERE id=$1`, [co!.id]);
  const form = new FormData(); form.append('file', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'doc.pdf');
  const up = await fetch(base + '/api/company/verification', { method: 'POST', body: form, headers: { cookie } });
  assert.equal(up.status, 400);
  const vo = await call('/api/company/verification/order', { cookie, method: 'POST' });
  assert.equal(vo.status, 201);
  const vs = await call('/api/payments/mock-pay', { cookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: vo.body.order.razorpayOrderId }) });
  assert.equal((await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(vs.body) })).status, 200);
  assert.ok((await one(`SELECT verification_paid_at FROM companies WHERE id=$1`, [co!.id]))!.verification_paid_at);
  await call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ ...cur }) });
});

test('admins sign in only through the admin sign-in', async () => {
  const site = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  assert.equal(site.status, 401);
  const company = await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'priya@nimbus.example.com', password: 'Demo@12345' }) });
  assert.equal(company.status, 401);
  const admin = await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  assert.equal(admin.status, 200);
  assert.ok(admin.cookie?.startsWith('bh_admin='));
  assert.equal((await call('/api/admin/dashboard', { cookie: admin.cookie })).status, 200);
});
