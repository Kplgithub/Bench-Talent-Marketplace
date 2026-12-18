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
import { sendHireCheckins } from '../src/services/checkin';
import { resetAndSeed } from '../src/db/seed';
import { sendSearchAlerts } from '../src/services/alerts';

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

async function pay(cookie: string, order: { razorpayOrderId: string }) {
  const sig = await call('/api/payments/mock-pay', { cookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: order.razorpayOrderId }) });
  assert.equal(sig.status, 200);
  assert.equal((await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(sig.body) })).status, 200);
}

async function shortlistAndUnlock(clientEmail: string, companyEmail: string, devName: string) {
  const client = await login(clientEmail);
  const company = await login(companyEmail);
  const dev = await one(`SELECT id FROM developers WHERE name=$1`, [devName]);
  assert.equal((await call(`/api/client/shortlist/${dev!.id}`, { cookie: client, method: 'POST' })).status, 201);
  const list = await call('/api/company/requests', { cookie: company });
  const req = list.body.requests.find((x: any) => x.developerId === dev!.id && x.status === 'pending');
  const u = await call(`/api/company/requests/${req.id}/unlock`, { cookie: company, method: 'POST' });
  assert.equal(u.status, 201);
  await pay(company, u.body.order);
  return { client, company, devId: dev!.id as string, requestId: req.id as string };
}

test('shortlist emails the company without client details; the company pays (held) to open the chat; the client then sees the company', async () => {
  const client = await login('fatima@client.example.com');
  const kestrelCookie = await login('amit@kestrel.example.com');
  const karan = await one(`SELECT id FROM developers WHERE name='Karan Patel'`);
  const sl = await call(`/api/client/shortlist/${karan!.id}`, { cookie: client, method: 'POST' });
  assert.equal(sl.status, 201);
  assert.equal(sl.body.detailStatus, 'pending');
  // the email is queued in the background, so give it a moment to land in the log
  let mail = null;
  for (let i = 0; i < 40 && !mail; i++) {
    mail = await one(`SELECT subject, body_text FROM email_log WHERE to_email='amit@kestrel.example.com' AND template_key='details_requested' ORDER BY created_at DESC LIMIT 1`);
    if (!mail) await new Promise((r) => setTimeout(r, 100));
  }
  assert.match(mail!.subject, /Karan Patel was shortlisted/);
  assert.ok(!mail!.body_text.includes('Fatima'), 'the email does not name the client');
  const list = await call('/api/company/requests', { cookie: kestrelCookie });
  const req = list.body.requests.find((x: any) => x.developerId === karan!.id);
  assert.equal(req.status, 'pending');
  assert.equal(req.clientName, null, 'client details hidden before payment');
  assert.equal(req.clientCompany, null);
  // The client cannot open a chat before the company pays.
  const locked = await call('/api/chat/threads', { cookie: client, method: 'POST', body: JSON.stringify({ developerId: karan!.id }) });
  assert.equal(locked.status, 403);
  assert.equal(locked.body.code, 'chat_locked');
  const u = await call(`/api/company/requests/${req.id}/unlock`, { cookie: kestrelCookie, method: 'POST' });
  assert.equal(u.status, 201);
  await pay(kestrelCookie, u.body.order);
  const after = (await call(`/api/company/requests/${req.id}`, { cookie: kestrelCookie })).body.request;
  assert.equal(after.status, 'approved');
  assert.equal(after.holdStatus, 'held');
  assert.equal(after.clientName, 'Fatima Khan');
  assert.ok(after.threadId, 'chat created for both sides');
  const billing = await call('/api/company/billing', { cookie: kestrelCookie });
  assert.ok(billing.body.holds.some((h: any) => h.id === req.id && h.holdStatus === 'held'), 'held amount shows in billing');
  const seen = await call(`/api/client/developers/${karan!.id}`, { cookie: client });
  assert.equal(seen.body.detailStatus, 'approved');
  assert.equal(seen.body.developer.company.name, 'Kestrel Digital');
  // Paying twice is refused.
  assert.equal((await call(`/api/company/requests/${req.id}/unlock`, { cookie: kestrelCookie, method: 'POST' })).status, 400);
});

test('client hires after paying the hire charge: the company amount is kept and other held amounts for the developer are refunded', async () => {
  const a = await shortlistAndUnlock('rahul@client.example.com', 'ravi@orbit.example.com', 'Pooja Iyer');
  const b = await shortlistAndUnlock('fatima@client.example.com', 'ravi@orbit.example.com', 'Pooja Iyer');
  const quote = await call(`/api/client/hire/${a.devId}`, { cookie: a.client });
  assert.equal(quote.status, 200);
  assert.ok(quote.body.totalPaise > 0, 'admin-set hire charge');
  const o = await call(`/api/client/hire/${a.devId}/order`, { cookie: a.client, method: 'POST' });
  assert.equal(o.status, 201);
  await pay(a.client, o.body.order);
  const dev = await one(`SELECT status FROM developers WHERE id=$1`, [a.devId]);
  assert.equal(dev!.status, 'hired');
  const ra = await one(`SELECT outcome, hold_status FROM detail_requests WHERE id=$1`, [a.requestId]);
  assert.deepEqual([ra!.outcome, ra!.hold_status], ['hired', 'captured']);
  const rb = await one(`SELECT outcome, hold_status FROM detail_requests WHERE id=$1`, [b.requestId]);
  assert.deepEqual([rb!.outcome, rb!.hold_status], ['hired_elsewhere', 'refunded']);
  const refund = await one(`SELECT r.amount_paise, o.amount_paise AS paid FROM refunds r JOIN orders o ON o.id=r.order_id WHERE r.detail_request_id=$1`, [b.requestId]);
  assert.equal(refund!.amount_paise, refund!.paid, 'full refund');
  assert.equal(await one(`SELECT 1 FROM refunds WHERE detail_request_id=$1`, [a.requestId]), null, 'no refund once hired');
  assert.equal((await call(`/api/client/hire/${a.devId}/not-hiring`, { cookie: a.client, method: 'POST' })).status, 400);
});

test('client says not hiring: the full held amount goes back to the company', async () => {
  const a = await shortlistAndUnlock('rahul@client.example.com', 'priya@nimbus.example.com', 'Arjun Mehta');
  const r = await call(`/api/client/hire/${a.devId}/not-hiring`, { cookie: a.client, method: 'POST', body: JSON.stringify({ note: 'Budget changed' }) });
  assert.equal(r.status, 200);
  const dr = await one(`SELECT outcome, hold_status FROM detail_requests WHERE id=$1`, [a.requestId]);
  assert.deepEqual([dr!.outcome, dr!.hold_status], ['not_hired', 'refunded']);
  const led = await one(`SELECT l.amount_paise FROM ledger_entries l JOIN refunds r ON r.id=l.refund_id WHERE r.detail_request_id=$1`, [a.requestId]);
  assert.ok(Number(led!.amount_paise) < 0);
  const mail = await one(`SELECT subject FROM email_log WHERE template_key='unlock_refunded' ORDER BY created_at DESC LIMIT 1`);
  assert.match(mail!.subject, /Refund of/);
  // The chat stays open for good.
  const t = await one(`SELECT id FROM threads WHERE developer_id=$1 AND client_user_id=(SELECT id FROM users WHERE email='rahul@client.example.com')`, [a.devId]);
  assert.equal((await call(`/api/chat/threads/${t!.id}/close`, { cookie: a.client, method: 'POST' })).status, 400);
  assert.equal((await call(`/api/chat/threads/${t!.id}/messages`, { cookie: a.client, method: 'POST', body: JSON.stringify({ body: 'Thanks for your time.' }) })).status, 201);
});

test('30 days after a hire the client gets one check-in email with a review link; the review waits for admin approval', async () => {
  // Rahul hired Pooja Iyer (Orbit) in the test above.
  const hire = await one(`SELECT dr.id, dr.company_id, dr.client_user_id FROM detail_requests dr JOIN developers d ON d.id=dr.developer_id JOIN users u ON u.id=dr.client_user_id
                           WHERE d.name='Pooja Iyer' AND u.email='rahul@client.example.com' AND dr.outcome='hired'`);
  assert.ok(hire, 'hire from the earlier test');
  await q(`DELETE FROM reviews WHERE client_user_id=$1 AND company_id=$2`, [hire!.client_user_id, hire!.company_id]);
  await q(`DELETE FROM review_requests WHERE client_user_id=$1 AND company_id=$2`, [hire!.client_user_id, hire!.company_id]);
  const mails = async () => (await one(`SELECT COUNT(*)::int AS n FROM email_log WHERE template_key='hire_checkin' AND to_email='rahul@client.example.com'`))!.n;
  const before = await mails();
  // Day 29: nothing yet.
  await q(`UPDATE detail_requests SET outcome_at=now() - interval '29 days', checkin_sent_at=NULL WHERE id=$1`, [hire!.id]);
  await sendHireCheckins();
  assert.equal(await mails(), before, 'not before 30 days');
  // Day 31: one email and one review request.
  await q(`UPDATE detail_requests SET outcome_at=now() - interval '31 days' WHERE id=$1`, [hire!.id]);
  await sendHireCheckins();
  assert.equal(await mails(), before + 1);
  const mail = await one(`SELECT subject, body_text FROM email_log WHERE template_key='hire_checkin' ORDER BY created_at DESC LIMIT 1`);
  assert.equal(mail!.subject, 'How is Pooja Iyer doing?');
  assert.match(mail!.body_text, /30 days since you hired Pooja Iyer/);
  assert.match(mail!.body_text, /\/client\/reviews/);
  assert.doesNotMatch(mail!.body_text, /\bAI\b/);
  // Running the job again sends nothing more.
  await sendHireCheckins();
  assert.equal(await mails(), before + 1, 'only once');
  const client = await login('rahul@client.example.com');
  const mine = await call('/api/client/review-requests', { cookie: client });
  const ask = mine.body.requests.find((r: any) => r.kind === 'checkin');
  assert.ok(ask, 'check-in shows on My reviews');
  assert.equal(ask.developerName, 'Pooja Iyer');
  const done = await call(`/api/client/review-requests/${ask.id}/review`, { cookie: client, method: 'POST', body: JSON.stringify({ rating: 5, body: 'Pooja settled in fast and ships every week.' }) });
  assert.equal(done.status, 201);
  assert.equal(done.body.status, 'pending');
  const slug = (await one(`SELECT slug FROM companies WHERE id=$1`, [hire!.company_id]))!.slug;
  const pub = await call(`/api/public/companies/${slug}`);
  assert.ok(!JSON.stringify(pub.body).includes('Pooja settled in fast'), 'not live before admin approval');
  const review = await one(`SELECT id, status FROM reviews WHERE client_user_id=$1 AND company_id=$2`, [hire!.client_user_id, hire!.company_id]);
  assert.equal(review!.status, 'pending');
  // A client who already reviewed the company gets no check-in.
  await q(`UPDATE detail_requests SET checkin_sent_at=NULL WHERE id=$1`, [hire!.id]);
  await sendHireCheckins();
  assert.equal(await mails(), before + 1, 'no check-in after a review');
});

test('interview calendar: company sets hours, client books a free slot, the same slot cannot be booked twice, cancel frees it; only call links pass', async () => {
  const a = await shortlistAndUnlock('rahul@client.example.com', 'ravi@orbit.example.com', 'Anjali Reddy');
  const t = await call('/api/chat/threads', { cookie: a.client, method: 'POST', body: JSON.stringify({ developerId: a.devId }) });
  const threadId = t.body.threadId;
  // The company sets interview times through the developer form.
  const own = await call(`/api/company/developers/${a.devId}`, { cookie: a.company });
  const d = own.body.developer;
  const hours = { days: [0, 1, 2, 3, 4, 5, 6], from: '09:00', to: '21:00', slotMinutes: 60, timeZone: 'Asia/Kolkata' };
  const put = await call(`/api/company/developers/${a.devId}`, { cookie: a.company, method: 'PUT', body: JSON.stringify({
    name: d.name, email: d.email, peid: d.peid, roleTitle: d.roleTitle, expYears: Math.floor(d.expMonths / 12), expMonthsPart: d.expMonths % 12,
    skills: d.skills.map((s: any) => ({ name: s.name, years: s.years })), education: d.education, workExperience: d.workExperience, projects: d.projects,
    availableFrom: null, engagement: 'full-time', interviewHours: hours }) });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  assert.deepEqual((await call(`/api/company/developers/${a.devId}`, { cookie: a.company })).body.developer.interviewHours, hours);
  // Bad hours are refused.
  const bad = await call(`/api/company/developers/${a.devId}`, { cookie: a.company, method: 'PUT', body: JSON.stringify({ ...JSON.parse(JSON.stringify({ name: d.name, email: d.email, roleTitle: d.roleTitle, expYears: 1, skills: [{ name: 'React', years: 1 }] })), interviewHours: { ...hours, timeZone: 'Mars/Base' } }) });
  assert.equal(bad.status, 400);

  // Only a client in the chat sees the free slots.
  const slots = await call(`/api/chat/threads/${threadId}/slots`, { cookie: a.client });
  assert.equal(slots.status, 200);
  assert.ok(slots.body.slots.length > 20, 'slots for the next days');
  assert.match(slots.body.hours.label, /Every day, 09:00 to 21:00/);
  assert.equal((await call(`/api/chat/threads/${threadId}/slots`, { cookie: await login('amit@kestrel.example.com') })).status, 403);
  const pick = slots.body.slots[3];

  // A link that is not a video call is refused (it could carry contact details).
  const wa = await call(`/api/chat/threads/${threadId}/messages`, { cookie: a.client, method: 'POST', body: JSON.stringify({ interview: { scheduledAt: pick.start, meetingLink: 'https://wa.me/919876543210' } }) });
  assert.equal(wa.status, 400);
  assert.equal(wa.body.code, 'meeting_link');
  // The company does not book; the client does.
  const byCo = await call(`/api/chat/threads/${threadId}/messages`, { cookie: a.company, method: 'POST', body: JSON.stringify({ interview: { scheduledAt: pick.start, meetingLink: 'https://meet.google.com/abc-defg-hij' } }) });
  assert.equal(byCo.status, 403);

  const ok = await call(`/api/chat/threads/${threadId}/messages`, { cookie: a.client, method: 'POST', body: JSON.stringify({ interview: { scheduledAt: pick.start, meetingLink: 'https://meet.jit.si/Unbench-abcd-efgh-ijkm', note: 'Call me on 98765 43210' } }) });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  const iv = ok.body.message.interview;
  assert.equal(iv.status, 'booked');
  assert.equal(iv.durationMinutes, 60);
  assert.ok(iv.id);
  assert.ok(!iv.note.includes('98765'), 'contact details in the note are masked');
  const row = await one(`SELECT from_slot, status FROM interviews WHERE id=$1`, [iv.id]);
  assert.deepEqual([row!.from_slot, row!.status], [true, 'booked']);

  // The booked slot is gone from the calendar and cannot be booked again (by anyone, for this developer).
  const after1 = await call(`/api/chat/threads/${threadId}/slots`, { cookie: a.client });
  assert.ok(!after1.body.slots.some((s: any) => s.start === pick.start));
  const twice = await call(`/api/chat/threads/${threadId}/messages`, { cookie: a.client, method: 'POST', body: JSON.stringify({ interview: { scheduledAt: pick.start, meetingLink: 'https://meet.google.com/abc-defg-hij' } }) });
  assert.equal(twice.status, 400);
  assert.equal(twice.body.code, 'slot_taken');
  // An overlapping "other time" is refused too.
  const overlap = await call(`/api/chat/threads/${threadId}/messages`, { cookie: a.client, method: 'POST', body: JSON.stringify({ interview: { scheduledAt: new Date(new Date(pick.start).getTime() + 15 * 60000).toISOString(), durationMinutes: 30, meetingLink: 'https://zoom.us/j/123' } }) });
  assert.equal(overlap.body.code, 'slot_taken');

  // The company cancels: the card shows cancelled, a note is posted and the slot is free again.
  const cancel = await call(`/api/chat/interviews/${iv.id}/cancel`, { cookie: a.company, method: 'POST' });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.interview.status, 'cancelled');
  assert.equal(cancel.body.interview.cancelledBy, 'company');
  assert.equal((await call(`/api/chat/interviews/${iv.id}/cancel`, { cookie: a.client, method: 'POST' })).status, 400);
  const thread = await call(`/api/chat/threads/${threadId}`, { cookie: a.client });
  assert.ok(thread.body.messages.some((m: any) => m.kind === 'system' && /cancelled by the company/.test(m.body)));
  const after2 = await call(`/api/chat/threads/${threadId}/slots`, { cookie: a.client });
  assert.ok(after2.body.slots.some((s: any) => s.start === pick.start));
  // Someone outside the chat cannot cancel.
  assert.equal((await call(`/api/chat/interviews/${iv.id}/cancel`, { cookie: await login('amit@kestrel.example.com'), method: 'POST' })).status, 403);

  // Signed-in clients see the interview times on the profile.
  const prof = await call(`/api/client/developers/${a.devId}`, { cookie: a.client });
  assert.match(prof.body.developer.interviewHours.label, /Every day/);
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

test('a client can review only after a real chat; contact details in chat are blocked and the admin is alerted', async () => {
  const cookie = await login('fatima@client.example.com');
  const nimbus = await one(`SELECT id FROM companies WHERE work_email='priya@nimbus.example.com'`);
  const no = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(no.status, 403);
  const { devId } = await shortlistAndUnlock('fatima@client.example.com', 'priya@nimbus.example.com', 'Sneha Kulkarni');
  const t = await call('/api/chat/threads', { cookie, method: 'POST', body: JSON.stringify({ developerId: devId }) });
  assert.equal(t.status, 201);
  for (const bad of ['Hi, call me on 9876543210', 'mail me at fatima at gmail dot com', 'lets talk on whatsapp', 'nine eight seven six five four three two one zero']) {
    const m = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie, method: 'POST', body: JSON.stringify({ body: bad }) });
    assert.equal(m.status, 422, bad);
    assert.equal(m.body.code, 'contact_blocked');
  }
  const flags = await q(`SELECT patterns FROM chat_flags WHERE thread_id=$1`, [t.body.threadId]);
  assert.equal(flags.length, 4);
  await new Promise((r) => setTimeout(r, 300)); // alert emails are sent in the background
  const alert = await one(`SELECT subject, body_text FROM email_log WHERE template_key='chat_contact_alert' AND body_text LIKE '%nine eight seven%' LIMIT 1`);
  assert.ok(alert, 'admin got an alert with the message');
  assert.match(alert!.subject, /Fatima Khan tried to share/);
  assert.match(alert!.body_text, /Attempts by this account so far: 4/);
  const m = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie, method: 'POST', body: JSON.stringify({ body: 'Hi, is Sneha available from 2027-01-05 for 6 months?' }) });
  assert.equal(m.status, 201);
  const stillNo = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(stillNo.status, 403, 'company has not replied yet');
  const coCookie = await login('priya@nimbus.example.com');
  const reply = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie: coCookie, method: 'POST', body: JSON.stringify({ body: 'Hello! Yes, available from Monday.' }) });
  assert.equal(reply.status, 201);
  const yes = await call('/api/client/reviews', { cookie, method: 'POST', body: JSON.stringify({ companyId: nimbus!.id, rating: 5, body: 'Great team, very responsive and professional.' }) });
  assert.equal(yes.status, 201);
  assert.equal(yes.body.status, 'pending');
  assert.match(yes.body.message, /go live shortly/);
  const pub = await call(`/api/companies/${(await one('SELECT slug FROM companies WHERE id=$1', [nimbus!.id]))!.slug}`, { cookie });
  assert.ok(!JSON.stringify(pub.body).includes('Great team, very responsive'), 'not public before the admin approves');
  const other = await call(`/api/chat/threads/${t.body.threadId}`, { cookie: await login('amit@kestrel.example.com') });
  assert.equal(other.status, 403);
  // Admin sees the alert and suspends the account; a suspended account cannot sign in.
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie;
  const alerts = await call('/api/admin/chat-alerts', { cookie: admin });
  const mine = alerts.body.alerts.filter((a: any) => a.threadId === t.body.threadId);
  assert.equal(mine.length, 4);
  assert.equal(mine[0].attempts, 4);
  assert.equal((await call(`/api/admin/chat-alerts/${mine[0].id}/suspend`, { cookie: admin, method: 'POST' })).status, 200);
  const blocked = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'fatima@client.example.com', password: 'Demo@12345' }) });
  assert.notEqual(blocked.status, 200);
  assert.equal((await call(`/api/admin/chat-alerts/${mine[0].id}/reactivate`, { cookie: admin, method: 'POST' })).status, 200);
  await login('fatima@client.example.com');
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

test('a company asks a client it chats with for a review; the review goes live only after admin approval; low reviews can be sent for removal', async () => {
  const company = await login('priya@nimbus.example.com');
  const client = await login('fatima@client.example.com');
  const dev = await one(`SELECT id FROM developers WHERE name='Sneha Kulkarni'`);
  const fatima = await one(`SELECT id FROM users WHERE email='fatima@client.example.com'`);
  const body = JSON.stringify({ developerId: dev!.id, clientUserId: fatima!.id });
  await q(`DELETE FROM reviews WHERE client_user_id=$1`, [fatima!.id]); // start without an earlier review
  // A client with no chat with this company cannot be asked.
  const stranger = JSON.stringify({ developerId: dev!.id, clientUserId: (await one(`SELECT id FROM users WHERE email='rahul@client.example.com'`))!.id });
  await q(`DELETE FROM threads WHERE company_id=(SELECT company_id FROM developers WHERE id=$1) AND developer_id=$1 AND client_user_id=(SELECT id FROM users WHERE email='rahul@client.example.com')`, [dev!.id]);
  assert.equal((await call('/api/company/review-requests', { cookie: company, method: 'POST', body: stranger })).status, 400);
  const asked = await call('/api/company/review-requests', { cookie: company, method: 'POST', body });
  assert.equal(asked.status, 201);
  assert.equal((await call('/api/company/review-requests', { cookie: company, method: 'POST', body })).status, 400); // only once
  const mine = await call('/api/client/review-requests', { cookie: client });
  assert.equal(mine.body.requests.length, 1);
  const done = await call(`/api/client/review-requests/${mine.body.requests[0].id}/review`, { cookie: client, method: 'POST', body: JSON.stringify({ rating: 2, body: 'The developer did not start on the agreed date.' }) });
  assert.equal(done.status, 201);
  assert.equal(done.body.status, 'pending');
  let list = await call('/api/company/reviews', { cookie: company });
  let review = list.body.reviews.find((r: any) => r.rating === 2);
  assert.equal(review.status, 'pending', 'company sees it is waiting');
  assert.equal(review.canRequestRemoval, false);
  const admin = await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  const pending = await call('/api/admin/reviews?status=pending', { cookie: admin.cookie });
  assert.ok(pending.body.reviews.some((r: any) => r.id === review.id));
  assert.equal((await call(`/api/admin/reviews/${review.id}/status`, { cookie: admin.cookie, method: 'POST', body: JSON.stringify({ status: 'approved' }) })).status, 200);
  list = await call('/api/company/reviews', { cookie: company });
  review = list.body.reviews.find((r: any) => r.rating === 2);
  assert.equal(review.status, 'approved');
  assert.equal(review.canRequestRemoval, true);
  assert.equal((await call(`/api/company/reviews/${review.id}/request-removal`, { cookie: company, method: 'POST', body: JSON.stringify({ reason: 'The start date was agreed in writing.' }) })).status, 200);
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
  const form = new FormData(); form.append('file', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'doc.pdf'); form.append('gstNumber', '27AAACB1234C1ZF');
  const up = await fetch(base + '/api/company/verification', { method: 'POST', body: form, headers: { cookie } });
  assert.equal(up.status, 400);
  const vo = await call('/api/company/verification/order', { cookie, method: 'POST' });
  assert.equal(vo.status, 201);
  const vs = await call('/api/payments/mock-pay', { cookie, method: 'POST', body: JSON.stringify({ razorpayOrderId: vo.body.order.razorpayOrderId }) });
  assert.equal((await call('/api/payments/verify', { cookie, method: 'POST', body: JSON.stringify(vs.body) })).status, 200);
  assert.ok((await one(`SELECT verification_paid_at FROM companies WHERE id=$1`, [co!.id]))!.verification_paid_at);
  await call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ ...cur }) });
});

test('company trust: GST and CIN go to the admin, the public page shows only what was checked', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const co = await one(`SELECT id, slug FROM companies WHERE work_email='priya@nimbus.example.com'`);
  await q(`UPDATE companies SET verified=false, verified_at=NULL, verification_status='none', verification_paid_at=now(), gst_number=NULL, cin_number=NULL WHERE id=$1`, [co!.id]);
  const send = (fields: Record<string, string>) => {
    const form = new FormData(); form.append('file', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'gst.pdf');
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    return fetch(base + '/api/company/verification', { method: 'POST', body: form, headers: { cookie } });
  };
  assert.equal((await send({})).status, 400, 'a number is required');
  assert.equal((await send({ gstNumber: '27AAACB1234C1Z5' })).status, 400, 'wrong GST check digit');
  assert.equal((await send({ gstNumber: '27AAACB1234C1ZF', cinNumber: 'X123' })).status, 400, 'bad CIN');
  assert.equal((await send({ gstNumber: '27 aaacb1234c1zf', cinNumber: 'u72200mh2015ptc123456' })).status, 200);
  const me = await call('/api/company/me', { cookie });
  assert.equal(me.body.company.verification.gstNumber, '27AAACB1234C1ZF');
  const list = await call('/api/admin/verifications', { cookie: admin });
  const row = list.body.companies.find((c: any) => c.id === co!.id);
  assert.equal(row.verification.status, 'submitted');
  assert.equal(row.verification.cinNumber, 'U72200MH2015PTC123456');
  let pub = await call(`/api/public/companies/${co!.slug}`);
  assert.equal(pub.body.company.trust, null, 'no trust block before approval');
  assert.equal((await call(`/api/admin/companies/${co!.id}/verified`, { cookie: admin, method: 'POST', body: JSON.stringify({ verified: true }) })).status, 200);
  pub = await call(`/api/public/companies/${co!.slug}`);
  assert.equal(pub.body.company.verified, true);
  assert.deepEqual({ ...pub.body.company.trust, verifiedAt: !!pub.body.company.trust.verifiedAt }, { gstChecked: true, cinChecked: true, documentChecked: true, verifiedAt: true });
  const text = JSON.stringify(pub.body);
  assert.ok(!text.includes('AAACB1234C') && !text.includes('PTC123456'), 'numbers never reach the public page');
  const signedIn = JSON.stringify((await call(`/api/public/companies/${co!.slug}`, { cookie: await login('rahul@client.example.com') })).body);
  assert.ok(!signedIn.includes('AAACB1234C'), 'not for signed-in clients either');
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

test('bell: shortlist, chat and review events notify the right side; blocked messages never notify; opening a chat marks it read', async () => {
  const kinds = async (email: string) => (await q(`SELECT n.kind, n.title, n.body, n.count, n.read_at FROM notifications n JOIN users u ON u.id=n.user_id WHERE u.email=$1 ORDER BY n.created_at DESC`, [email]));
  await q(`DELETE FROM notifications`);
  const wait = () => new Promise((r) => setTimeout(r, 300)); // notifications are written in the background
  const { client, company, devId } = await shortlistAndUnlock('rahul@client.example.com', 'ravi@orbit.example.com', 'Neha Gupta');
  await wait();
  const co = await kinds('ravi@orbit.example.com');
  assert.ok(co.some((n) => n.kind === 'shortlist_new' && /Neha Gupta was shortlisted/.test(n.title)), 'company told about the shortlist');
  assert.ok(!JSON.stringify(co).includes('Rahul'), 'client stays anonymous in the shortlist notification');
  const cl = await kinds('rahul@client.example.com');
  assert.ok(cl.some((n) => n.kind === 'shortlist_approved'), 'client told the chat is open');

  const t = await call('/api/chat/threads', { cookie: client, method: 'POST', body: JSON.stringify({ developerId: devId }) });
  const bad = await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie: client, method: 'POST', body: JSON.stringify({ body: 'call me on 9876543210' }) });
  assert.equal(bad.status, 422);
  for (const body of ['Hi, is Neha free next month?', 'Also, can she work in IST hours?']) {
    assert.equal((await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie: client, method: 'POST', body: JSON.stringify({ body }) })).status, 201);
  }
  await wait();
  const chat = (await kinds('ravi@orbit.example.com')).filter((n) => n.kind === 'chat_message');
  assert.equal(chat.length, 1, 'one bell entry per chat');
  assert.equal(chat[0].count, 2);
  assert.match(chat[0].body, /IST hours/);
  assert.ok(!JSON.stringify(chat).includes('9876543210'), 'blocked message is not in any notification');

  const list = await call('/api/notifications', { cookie: company });
  assert.equal(list.status, 200);
  assert.ok(list.body.unread >= 2);
  const before = list.body.unread;
  assert.equal((await call(`/api/chat/threads/${t.body.threadId}`, { cookie: company })).status, 200);
  await wait();
  const after = await call('/api/notifications', { cookie: company });
  assert.equal(after.body.unread, before - 1, 'opening the chat marks its entry read');
  assert.equal((await call('/api/notifications/read-all', { cookie: company, method: 'POST' })).body.ok, true);
  assert.equal((await call('/api/notifications', { cookie: company })).body.unread, 0);

  // Company asks for a review -> client; client writes it -> company; admin approves -> company.
  assert.equal((await call(`/api/chat/threads/${t.body.threadId}/messages`, { cookie: company, method: 'POST', body: JSON.stringify({ body: 'Yes, she is free from the 1st.' }) })).status, 201);
  const rahul = await one(`SELECT id FROM users WHERE email='rahul@client.example.com'`);
  // An earlier test may have left a review from this client for this company; one review per client per company.
  await q(`DELETE FROM reviews WHERE client_user_id=$1 AND company_id=(SELECT company_id FROM developers WHERE id=$2)`, [rahul!.id, devId]);
  assert.equal((await call('/api/company/review-requests', { cookie: company, method: 'POST', body: JSON.stringify({ developerId: devId, clientUserId: rahul!.id }) })).status, 201);
  await wait();
  const cl2 = await kinds('rahul@client.example.com');
  assert.ok(cl2.some((n) => n.kind === 'chat_message'), 'client told about the reply');
  assert.ok(cl2.some((n) => n.kind === 'review_request'));
  const rr = (await call('/api/client/review-requests', { cookie: client })).body.requests[0];
  assert.equal((await call(`/api/client/review-requests/${rr.id}/review`, { cookie: client, method: 'POST', body: JSON.stringify({ rating: 5, body: 'Very smooth hiring, quick replies.' }) })).status, 201);
  await wait();
  assert.ok((await kinds('ravi@orbit.example.com')).some((n) => n.kind === 'review_received'));
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie;
  const review = await one(`SELECT r.id FROM reviews r JOIN companies c ON c.id=r.company_id WHERE c.work_email='ravi@orbit.example.com' AND r.status='pending' ORDER BY r.created_at DESC LIMIT 1`);
  assert.equal((await call(`/api/admin/reviews/${review!.id}/status`, { cookie: admin, method: 'POST', body: JSON.stringify({ status: 'approved' }) })).status, 200);
  await wait();
  assert.ok((await kinds('ravi@orbit.example.com')).some((n) => n.kind === 'review_live'));

  // Push opt-in: key is served, only https push addresses are saved, visitors and admins get no bell.
  const key = await call('/api/notifications/push/key', { cookie: client });
  assert.match(key.body.publicKey, /^[A-Za-z0-9_-]{80,}$/);
  assert.equal((await call('/api/notifications/push/subscribe', { cookie: client, method: 'POST', body: JSON.stringify({ endpoint: 'http://evil.example/x', keys: { p256dh: 'x'.repeat(20), auth: 'y'.repeat(8) } }) })).status, 400);
  assert.equal((await call('/api/notifications/push/subscribe', { cookie: client, method: 'POST', body: JSON.stringify({ endpoint: 'https://push.example.com/abc', keys: { p256dh: 'x'.repeat(20), auth: 'y'.repeat(8) } }) })).status, 201);
  assert.equal((await call('/api/notifications/push/unsubscribe', { cookie: client, method: 'POST', body: JSON.stringify({ endpoint: 'https://push.example.com/abc' }) })).status, 200);
  assert.equal((await call('/api/notifications')).status, 401);
  assert.notEqual((await call('/api/notifications', { cookie: admin })).status, 200);
});

test('support chat: a visitor and a client write to support, the admin replies, the user sees it; other people cannot read it', async () => {
  // A visitor needs a name and a work email for the first message.
  const free = await call('/api/support/messages', { method: 'POST', body: JSON.stringify({ body: 'Hello', name: 'Asha', email: 'asha@gmail.com' }) });
  assert.equal(free.status, 400);
  const v = await call('/api/support/messages', { method: 'POST', body: JSON.stringify({ body: 'How do I list my bench?', name: 'Asha Rao', email: 'asha@acme-soft.example.com', pageUrl: '/for-companies' }) });
  assert.equal(v.status, 201);
  assert.ok(v.cookie?.startsWith('bh_support='));
  const vc = v.cookie!;
  const mine = await call('/api/support', { cookie: vc });
  assert.equal(mine.body.conversation.status, 'open');
  assert.equal(mine.body.messages.length, 1);
  // Someone without the cookie sees nothing.
  assert.equal((await call('/api/support')).body.conversation, null);

  // A signed-in client writes without giving details; the account's name and email are used.
  const client = await login('rahul@client.example.com');
  const c = await call('/api/support/messages', { cookie: client, method: 'POST', body: JSON.stringify({ body: 'Payment question' }) });
  assert.equal(c.status, 201);
  const cm = await call('/api/support', { cookie: client });
  assert.equal(cm.body.messages.length, 1);
  assert.notEqual(cm.body.conversation.id, mine.body.conversation.id);

  // Only admins reach the inbox.
  assert.equal((await call('/api/admin/support', { cookie: client })).status, 403);
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const dash = await call('/api/admin/dashboard', { cookie: admin });
  assert.ok(dash.body.counts.support_unread >= 2);
  const list = await call('/api/admin/support', { cookie: admin });
  const row = list.body.conversations.find((x: any) => x.id === mine.body.conversation.id);
  assert.equal(row.kind, 'visitor');
  assert.equal(row.unread, 1);
  const rep = await call(`/api/admin/support/${row.id}/messages`, { cookie: admin, method: 'POST', body: JSON.stringify({ body: 'Sign up as a company and add your developers.' }) });
  assert.equal(rep.status, 201);
  await new Promise((r) => setTimeout(r, 300)); // emails are sent in the background
  const mail = await one(`SELECT to_email FROM email_log WHERE template_key='support_reply' ORDER BY created_at DESC LIMIT 1`);
  assert.equal(mail?.to_email, 'asha@acme-soft.example.com');

  // The visitor sees the reply as unread, then as read after opening.
  const after1 = await call('/api/support', { cookie: vc });
  assert.equal(after1.body.unread, 1);
  assert.equal(after1.body.messages.at(-1).sender, 'admin');
  assert.equal((await call('/api/support?seen=1', { cookie: vc })).body.unread, 0);

  // Closing, then a new message from the user opens it again.
  assert.equal((await call(`/api/admin/support/${row.id}/status`, { cookie: admin, method: 'POST', body: JSON.stringify({ status: 'closed' }) })).status, 200);
  assert.equal((await call('/api/support', { cookie: vc })).body.conversation.status, 'closed');
  await call('/api/support/messages', { cookie: vc, method: 'POST', body: JSON.stringify({ body: 'One more thing' }) });
  assert.equal((await call('/api/support', { cookie: vc })).body.conversation.status, 'open');
});

test('a complete profile lifts a developer at most one 5-point band in search order', async () => {
  const { rankPoints } = await import('../src/services/search');
  assert.equal(rankPoints(80, 0), 80);
  assert.equal(rankPoints(80, 100), 83);
  // 78% match with a full profile ranks with the 80% band; 74% match never passes an 80% match.
  assert.equal(Math.floor(rankPoints(78, 100) / 5), Math.floor(rankPoints(80, 40) / 5));
  assert.ok(Math.floor(rankPoints(74, 100) / 5) < Math.floor(rankPoints(80, 0) / 5));
  assert.equal(rankPoints(80, 150), 83);
});

/* ---------------- Post a requirement without an account, and alerts ---------------- */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const leadBody = { name: 'Neha Kapoor', email: 'neha@acmefin.com', companyName: 'Acme Fin', skills: ['React'], minYears: 2, budget: 500000, engagement: 'full-time', city: 'Pune', notes: 'Call me on 9876543210' };

test('a visitor posts a requirement without an account and sees matching developers with the company hidden', async () => {
  const bad = await call('/api/public/requirement-leads', { method: 'POST', body: JSON.stringify({ ...leadBody, email: 'neha@gmail.com' }) });
  assert.equal(bad.status, 400);
  const r = await call('/api/public/requirement-leads', { method: 'POST', body: JSON.stringify(leadBody) });
  assert.equal(r.status, 201);
  assert.ok(r.body.total >= 1);
  assert.ok(r.body.token);
  for (const d of r.body.developers) {
    assert.deepEqual(Object.keys(d).sort(), ['availability', 'expMonths', 'featured', 'id', 'matchPercent', 'name', 'rates', 'skills', 'verified']);
  }
  const row = await one(`SELECT * FROM requirement_leads WHERE email='neha@acmefin.com'`);
  assert.equal(row!.city, 'Pune');
  assert.equal(row!.skills[0], 'React');
  assert.doesNotMatch(row!.notes, /9876543210/);
  const page = await call(`/api/public/requirement-leads/${r.body.token}`);
  assert.equal(page.status, 200);
  assert.equal(page.body.lead.companyName, 'Acme Fin');
  assert.equal(page.body.lead.email, undefined);
  assert.equal((await call('/api/public/requirement-leads/00000000-0000-0000-0000-000000000000')).status, 404);
  await wait(300);
  assert.ok(await one(`SELECT 1 FROM email_log WHERE to_email='neha@acmefin.com' AND template_key='lead_received'`));
  assert.ok(await one(`SELECT 1 FROM email_log WHERE template_key='lead_admin' AND body_text LIKE '%neha@acmefin.com%'`));
  // The admin sees the lead and can change its status.
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' }) })).cookie!;
  const list = await call('/api/admin/leads', { cookie: admin });
  assert.equal(list.status, 200);
  const lead = list.body.leads.find((l: any) => l.email === 'neha@acmefin.com');
  assert.ok(lead);
  assert.equal((await call(`/api/admin/leads/${lead.id}`, { cookie: admin, method: 'POST', body: JSON.stringify({ status: 'contacted' }) })).status, 200);
  assert.equal((await one(`SELECT status FROM requirement_leads WHERE id=$1`, [lead.id]))!.status, 'contacted');
});

test('a newly listed matching developer is emailed once to the lead and to an open client requirement; the stop link turns it off', async () => {
  const { sendRequirementAlerts, stopSig } = await import('../src/services/leads');
  const lead = await one(`SELECT id FROM requirement_leads WHERE email='neha@acmefin.com'`);
  const client = await login('rahul@client.example.com');
  const rq = await call('/api/client/requirements', { cookie: client, method: 'POST', body: JSON.stringify({ title: 'React developer for a portal', description: 'React developer to build an insurance portal with our team for six months.', skills: ['React'], minYears: 1 }) });
  assert.equal(rq.status, 201);
  // Pretend the last alert ran long ago, so the seeded developers count as new.
  await q(`UPDATE requirement_leads SET last_alerted_at='2000-01-01' WHERE id=$1`, [lead!.id]);
  await q(`UPDATE requirements SET last_alerted_at='2000-01-01' WHERE id=$1`, [rq.body.id]);
  await q(`DELETE FROM email_log WHERE template_key='requirement_match_alert'`);
  const first = await sendRequirementAlerts();
  assert.ok(first.sent >= 2);
  await wait(300);
  assert.ok(await one(`SELECT 1 FROM email_log WHERE to_email='neha@acmefin.com' AND template_key='requirement_match_alert'`));
  assert.ok(await one(`SELECT 1 FROM email_log WHERE to_email='rahul@client.example.com' AND template_key='requirement_match_alert'`));
  const again = await sendRequirementAlerts();
  assert.equal(again.sent, 0);
  assert.equal((await call('/api/public/alerts/set', { method: 'POST', body: JSON.stringify({ kind: 'lead', id: lead!.id, sig: 'x'.repeat(32), on: false }) })).status, 404);
  assert.equal((await call('/api/public/alerts/set', { method: 'POST', body: JSON.stringify({ kind: 'lead', id: lead!.id, sig: stopSig('lead', lead!.id), on: false }) })).status, 200);
  assert.equal((await one(`SELECT alerts FROM requirement_leads WHERE id=$1`, [lead!.id]))!.alerts, false);
  assert.equal((await call(`/api/client/requirements/${rq.body.id}/alerts`, { cookie: client, method: 'POST', body: JSON.stringify({ on: false }) })).status, 200);
  assert.equal((await one(`SELECT alerts FROM requirements WHERE id=$1`, [rq.body.id]))!.alerts, false);
});

test('a developer gets one email when a client shortlists them, without the client name', async () => {
  const client = await login('rahul@client.example.com');
  const dev = await one(`SELECT id, email FROM developers WHERE name='Meera Joshi'`);
  await q(`DELETE FROM shortlists WHERE developer_id=$1`, [dev!.id]);
  assert.equal((await call(`/api/client/shortlist/${dev!.id}`, { cookie: client, method: 'POST' })).status, 201);
  assert.equal((await call(`/api/client/shortlist/${dev!.id}`, { cookie: client, method: 'POST' })).status, 201);
  await wait(300);
  const mails = await q(`SELECT body_text FROM email_log WHERE to_email=$1 AND template_key='developer_shortlisted'`, [dev!.email]);
  assert.equal(mails.length, 1);
  assert.doesNotMatch(mails[0].body_text, /Rahul/);
});

test('public reviews list and the homepage show only approved reviews of approved companies, with a rating summary and filter', async () => {
  const approved = await q(`SELECT r.id FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.status='approved' AND c.status='approved'`);
  const someone = await one(`SELECT r.id, r.body FROM reviews r JOIN companies c ON c.id=r.company_id WHERE r.status='approved' AND c.status='approved' LIMIT 1`);
  assert.ok(someone, 'seed has an approved review');
  await q(`UPDATE reviews SET status='pending', body='PENDING REVIEW TEXT' WHERE id=$1`, [someone!.id]);
  try {
    const all = await call('/api/public/reviews');
    assert.equal(all.status, 200);
    assert.equal(all.body.total, approved.length - 1);
    assert.equal(all.body.stats.count, approved.length - 1);
    assert.ok(!JSON.stringify(all.body).includes('PENDING REVIEW TEXT'));
    for (const r of all.body.reviews) {
      assert.deepEqual(Object.keys(r).sort(), ['body', 'clientCompany', 'clientName', 'companyName', 'companySlug', 'createdAt', 'rating', 'title']);
      assert.match(r.clientName, /^\S+( \S\.)?$/); // first name and initial only
    }
    const five = await call('/api/public/reviews?rating=5');
    assert.ok(five.body.reviews.every((r: any) => r.rating === 5));
    assert.equal(five.body.total, five.body.stats.byStar[5]);
    const home = await call('/api/public/home');
    assert.ok(!JSON.stringify(home.body.reviews).includes('PENDING REVIEW TEXT'));
    assert.equal(home.body.reviewStats.count, approved.length - 1);
  } finally {
    await q(`UPDATE reviews SET status='approved', body=$2 WHERE id=$1`, [someone!.id, someone!.body]);
  }
});

test('every payment gets a GST invoice: CGST + SGST in the same state, IGST otherwise; PDF download and email with the PDF attached', async () => {
  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const settings = (await call('/api/admin/billing', { cookie: admin })).body.settings;
  assert.equal((await call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ ...settings, gstPercent: 18 }) })).status, 200);
  assert.equal((await call('/api/admin/billing/invoice-settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ legalName: 'Unbench Technologies Pvt Ltd', gstin: 'XX123', sacCode: '998599' }) })).status, 400, 'bad GSTIN refused');
  const saved = await call('/api/admin/billing/invoice-settings', { cookie: admin, method: 'PUT', body: JSON.stringify({ legalName: 'Unbench Technologies Pvt Ltd', gstin: '27aaacu1234f1z5', address: 'Pune', sacCode: '998599' }) });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.stateCode, '27', 'state comes from the GSTIN');

  // Company in Maharashtra too -> CGST + SGST.
  const company = await login('amit@kestrel.example.com');
  assert.equal((await call('/api/company/billing/details', { cookie: company, method: 'PUT', body: JSON.stringify({ gstin: 'BAD' }) })).status, 400);
  const det = await call('/api/company/billing/details', { cookie: company, method: 'PUT', body: JSON.stringify({ gstin: '27ABCDE1234F1Z5', billingAddress: 'Baner, Pune', billingState: '29' }) });
  assert.equal(det.body.billingState, '27', 'GSTIN state wins over the picked state');
  const order = await call('/api/company/billing/orders', { cookie: company, method: 'POST', body: JSON.stringify({ slots: 1 }) });
  await pay(company, order.body.order);
  const inv = await one(`SELECT id, number, amount_paise FROM invoices WHERE order_id=$1`, [order.body.order.id]);
  const v = (await call(`/api/company/billing/invoices/${inv!.id}`, { cookie: company })).body.invoice;
  assert.equal(v.supply, 'intra');
  assert.equal(v.gstPercent, 18);
  assert.equal(v.cgstPaise + v.sgstPaise, v.taxPaise);
  assert.equal(v.subtotalPaise + v.taxPaise, v.amountPaise);
  assert.equal(v.billedTo.gstin, '27ABCDE1234F1Z5');
  assert.equal(v.seller.name, 'Unbench Technologies Pvt Ltd');
  assert.equal(v.sacCode, '998599');

  const pdf = await fetch(`${base}/api/company/billing/invoices/${inv!.id}/pdf`, { headers: { cookie: company } });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.match(pdf.headers.get('content-disposition') ?? '', new RegExp(`${inv!.number}\\.pdf`));
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  // Another company cannot open it.
  const other = await login('priya@nimbus.example.com');
  assert.equal((await fetch(`${base}/api/company/billing/invoices/${inv!.id}/pdf`, { headers: { cookie: other } })).status, 404);

  // The payment email carries the PDF; "Email me" sends it again.
  await new Promise((r) => setTimeout(r, 500));
  const paidMail = await one(`SELECT attachments FROM email_log WHERE template_key='payment_received' AND to_email='amit@kestrel.example.com' ORDER BY created_at DESC LIMIT 1`);
  assert.deepEqual(paidMail!.attachments, [`${inv!.number}.pdf`]);
  const em = await call(`/api/company/billing/invoices/${inv!.id}/email`, { cookie: company, method: 'POST' });
  assert.equal(em.status, 200);
  const again = await one(`SELECT subject, attachments FROM email_log WHERE template_key='invoice_issued' ORDER BY created_at DESC LIMIT 1`);
  assert.match(again!.subject, new RegExp(inv!.number));
  assert.deepEqual(again!.attachments, [`${inv!.number}.pdf`]);

  // Client in another state -> IGST; hire fee invoice is in the client's account and emailed.
  const pick = await one(
    `SELECT d.name, u.email FROM developers d JOIN companies c ON c.id=d.company_id JOIN users u ON u.id=c.owner_user_id
      WHERE d.status='listed' AND c.status='approved' AND NOT EXISTS (SELECT 1 FROM detail_requests r WHERE r.developer_id=d.id) ORDER BY d.name LIMIT 1`,
  );
  const a = await shortlistAndUnlock('rahul@client.example.com', pick!.email, pick!.name);
  assert.equal((await call('/api/client/billing-details', { cookie: a.client, method: 'PUT', body: JSON.stringify({ billingState: '29', billingAddress: 'Bengaluru' }) })).status, 200);
  const unlockInv = await one(`SELECT i.data FROM invoices i JOIN detail_requests r ON r.unlock_order_id=i.order_id WHERE r.id=$1`, [a.requestId]);
  assert.ok(unlockInv!.data.seller, 'the held shortlist payment has a GST invoice too');
  const o = await call(`/api/client/hire/${a.devId}/order`, { cookie: a.client, method: 'POST' });
  await pay(a.client, o.body.order);
  const list = await call('/api/client/invoices', { cookie: a.client });
  const hireInv = list.body.invoices.find((i: any) => i.purpose === 'client_hire');
  assert.ok(hireInv, 'hire fee invoice listed for the client');
  const hv = (await call(`/api/client/invoices/${hireInv.id}`, { cookie: a.client })).body.invoice;
  assert.equal(hv.supply, 'inter');
  assert.equal(hv.igstPaise, hv.taxPaise);
  assert.ok(hv.taxPaise > 0);
  assert.equal((await fetch(`${base}/api/client/invoices/${hireInv.id}/pdf`, { headers: { cookie: a.client } })).status, 200);
  assert.equal((await fetch(`${base}/api/client/invoices/${inv!.id}/pdf`, { headers: { cookie: a.client } })).status, 404, 'a client cannot open a company invoice');
  await new Promise((r) => setTimeout(r, 500));
  const clientMail = await one(`SELECT attachments FROM email_log WHERE template_key='invoice_issued' AND to_email='rahul@client.example.com' ORDER BY created_at DESC LIMIT 1`);
  assert.deepEqual(clientMail!.attachments, [`${hireInv.number}.pdf`]);

  await call('/api/admin/billing/settings', { cookie: admin, method: 'PUT', body: JSON.stringify(settings) });
});

test('shortlist share link shows only visitor fields, and the client can replace or stop it', async () => {
  const rahul = await login('rahul@client.example.com');
  assert.equal((await call('/api/client/share-link', { cookie: rahul })).body.link, null);
  const made = await call('/api/client/share-link', { cookie: rahul, method: 'POST' });
  assert.equal(made.status, 201);
  const token = made.body.link.url.split('/').pop();
  assert.match(made.body.link.url, /\/shared\/shortlist\/[A-Za-z0-9_-]{20,}$/);
  const pub = await call(`/api/public/shared-shortlist/${token}`);
  assert.equal(pub.status, 200);
  assert.ok(pub.body.developers.length >= 1);
  for (const d of pub.body.developers) assert.deepEqual(Object.keys(d).sort(), ['availability', 'expMonths', 'featured', 'id', 'name', 'rates', 'skills', 'verified']);
  const text = JSON.stringify(pub.body);
  for (const secret of ['Rahul', 'Bansal', 'rahul@client', 'Nimbus', 'nimbus.example']) assert.ok(!text.includes(secret), `leaks ${secret}`);
  // A new link turns the old one off; stopping turns every link off.
  const again = await call('/api/client/share-link', { cookie: rahul, method: 'POST' });
  const token2 = again.body.link.url.split('/').pop();
  assert.notEqual(token2, token);
  assert.equal((await call(`/api/public/shared-shortlist/${token}`)).status, 404);
  assert.equal((await call(`/api/public/shared-shortlist/${token2}`)).status, 200);
  assert.equal((await call('/api/client/share-link', { cookie: rahul, method: 'DELETE' })).status, 200);
  assert.equal((await call(`/api/public/shared-shortlist/${token2}`)).status, 404);
  assert.equal((await call('/api/public/shared-shortlist/not-a-real-token-at-all')).status, 404);
  // Companies cannot make share links.
  const priya = await login('priya@nimbus.example.com');
  assert.equal((await call('/api/client/share-link', { cookie: priya, method: 'POST' })).status, 403);
});

test('company dashboard shows profile views, shortlists and search matches for the last 30 days', async () => {
  const priya = await login('priya@nimbus.example.com');
  const before = (await call('/api/company/me', { cookie: priya })).body.stats30;
  assert.ok(before, 'stats30 is returned');
  for (const k of ['profileViews', 'searchMatches', 'shortlisted', 'shortlistedTotal']) assert.equal(typeof before[k], 'number');
  const fatima = await login('fatima@client.example.com');
  const pooja = await one(`SELECT d.id, d.role_title FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='priya@nimbus.example.com' AND d.status='listed'
                             AND NOT EXISTS (SELECT 1 FROM shortlists s JOIN users u ON u.id=s.client_user_id WHERE s.developer_id=d.id AND u.email='fatima@client.example.com') LIMIT 1`);
  assert.ok(pooja, 'a listed Nimbus developer');
  assert.equal((await call(`/api/client/shortlist/${pooja!.id}`, { cookie: fatima, method: 'POST' })).status, 201);
  await call(`/api/client/developers/${pooja!.id}`, { cookie: fatima });
  await call(`/api/public/search?q=${encodeURIComponent(pooja!.role_title)}`);
  await new Promise((r) => setTimeout(r, 300)); // events are written in the background
  const after = (await call('/api/company/me', { cookie: priya })).body.stats30;
  assert.equal(after.shortlisted, before.shortlisted + 1);
  assert.equal(after.shortlistedTotal, before.shortlistedTotal + 1);
  assert.ok(after.profileViews > before.profileViews, 'profile view counted');
  assert.ok(after.searchMatches > before.searchMatches, 'search appearance counted');
});

test('saved search alert emails a client when a newly listed developer matches', async () => {
  const fatima = await login('fatima@client.example.com');
  const s = await call('/api/client/searches', { cookie: fatima, method: 'POST', body: JSON.stringify({ query: 'Angular developer', alert: true }) });
  assert.equal(s.status, 201);
  await sendSearchAlerts(); // nothing new yet
  const priya = await login('priya@nimbus.example.com');
  const dev = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='priya@nimbus.example.com' AND 'Angular' = ANY(SELECT name FROM skills WHERE id = ANY(d.skill_ids)) LIMIT 1`);
  assert.ok(dev, 'an Angular developer at Nimbus');
  await q(`UPDATE developers SET status='hidden' WHERE id=$1`, [dev!.id]);
  const n0 = Number((await one(`SELECT COUNT(*) AS n FROM email_log WHERE template_key='search_alert' AND to_email='fatima@client.example.com'`))!.n);
  assert.equal((await call(`/api/company/developers/${dev!.id}/list`, { cookie: priya, method: 'POST' })).status, 200);
  const r = await sendSearchAlerts();
  assert.ok(r.sent >= 1);
  await new Promise((res) => setTimeout(res, 300));
  const n1 = Number((await one(`SELECT COUNT(*) AS n FROM email_log WHERE template_key='search_alert' AND to_email='fatima@client.example.com'`))!.n);
  assert.equal(n1, n0 + 1, 'one alert email sent');
  // Running again sends nothing new for the same developer.
  await sendSearchAlerts();
  await new Promise((res) => setTimeout(res, 300));
  assert.equal(Number((await one(`SELECT COUNT(*) AS n FROM email_log WHERE template_key='search_alert' AND to_email='fatima@client.example.com'`))!.n), n1);
  await call(`/api/client/searches/${s.body.id}`, { cookie: fatima, method: 'DELETE' });
});

test('Google sign-in: existing accounts log in, new people finish the sign-up form without a password, admins and personal emails are refused', async () => {
  process.env.GOOGLE_CLIENT_ID = 'test-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
  const realFetch = globalThis.fetch;
  let profile: Record<string, unknown> = {};
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url.startsWith('https://openidconnect.googleapis.com/')) return new Response(JSON.stringify(profile), { status: 200, headers: { 'content-type': 'application/json' } });
    return realFetch(input, init);
  }) as typeof fetch;
  const raw = (path: string, init: RequestInit = {}) => realFetch(base + path, { redirect: 'manual', ...init });
  async function signIn(role: string, p: Record<string, unknown>) {
    profile = p;
    const start = await raw(`/api/auth/oauth/google/start?role=${role}`);
    assert.equal(start.status, 302);
    const to = new URL(start.headers.get('location')!);
    assert.equal(to.host, 'accounts.google.com');
    assert.ok(to.searchParams.get('redirect_uri')!.endsWith('/api/auth/oauth/google/callback'));
    const cb = await raw(`/api/auth/oauth/google/callback?code=abc&state=${to.searchParams.get('state')}`);
    assert.equal(cb.status, 302);
    const cookies = cb.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('='));
    return { location: new URL(cb.headers.get('location')!), cookie: cookies.join('; ') };
  }
  try {
    assert.deepEqual((await call('/api/auth/providers')).body, { google: true, linkedin: false });

    // Existing company account with the same email: signed straight in.
    const existing = await signIn('any', { sub: 'g-priya', email: 'priya@nimbus.example.com', email_verified: true, name: 'Priya' });
    assert.equal(existing.location.pathname, '/company');
    assert.ok(existing.cookie.includes('bh_session='));
    assert.equal((await call('/api/auth/me', { cookie: existing.cookie })).body.user.email, 'priya@nimbus.example.com');

    // Admins never sign in with Google.
    const adm = await signIn('any', { sub: 'g-admin', email: 'admin@example.com', email_verified: true, name: 'Admin' });
    assert.equal(adm.location.searchParams.get('error'), 'oauth_failed');
    assert.ok(!adm.cookie.includes('bh_session='));

    // Personal email: refused, nothing created.
    const gmail = await signIn('client', { sub: 'g-gmail', email: 'someone@gmail.com', email_verified: true, name: 'Someone' });
    assert.equal(gmail.location.pathname, '/signup/client');
    assert.equal(gmail.location.searchParams.get('error'), 'oauth_personal_email');
    assert.equal(gmail.cookie, '');
    assert.equal(await one(`SELECT id FROM users WHERE email='someone@gmail.com'`), null);

    // Unverified email: refused.
    const unverified = await signIn('client', { sub: 'g-unv', email: 'x@lumenworks.com', email_verified: false, name: 'X' });
    assert.equal(unverified.location.searchParams.get('error'), 'oauth_no_email');

    // New person from the login page: sent to the account chooser, then finishes the company form.
    const fresh = await signIn('any', { sub: 'g-neha', email: 'neha@lumenworks.com', email_verified: true, name: 'Neha Rao' });
    assert.equal(fresh.location.pathname, '/signup');
    assert.ok(fresh.cookie.includes('bh_social='));
    assert.deepEqual((await call('/api/auth/social', { cookie: fresh.cookie })).body.pending, { provider: 'google', email: 'neha@lumenworks.com', name: 'Neha Rao' });
    assert.equal((await call('/api/auth/social')).body.pending, null);
    // The email always comes from Google, whatever the form sends; the company name must still match it.
    const wrongName = await call('/api/auth/signup/company', { method: 'POST', cookie: fresh.cookie, body: JSON.stringify({ companyName: 'Other Corp', contactPerson: 'Neha Rao', email: 'boss@othercorp.com' }) });
    assert.equal(wrongName.status, 400);
    const made = await call('/api/auth/signup/company', { method: 'POST', cookie: fresh.cookie, body: JSON.stringify({ companyName: 'Lumenworks', contactPerson: 'Neha Rao', email: 'boss@othercorp.com' }) });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal(made.body.user.email, 'neha@lumenworks.com');
    const row = await one(`SELECT role, password_hash, auth_provider, provider_id FROM users WHERE email='neha@lumenworks.com'`);
    assert.deepEqual(row, { role: 'company', password_hash: null, auth_provider: 'google', provider_id: 'g-neha' });
    // Password login tells them to use Google instead.
    const pw = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'neha@lumenworks.com', password: 'whatever1' }) });
    assert.equal(pw.status, 401);
    assert.match(String(pw.body.error), /Google/);
    // Next time Google signs them straight in.
    const again = await signIn('client', { sub: 'g-neha', email: 'neha@lumenworks.com', email_verified: true, name: 'Neha Rao' });
    assert.equal(again.location.pathname, '/company');

    // Without a Google account waiting, sign-up still needs a password.
    const noPw = await call('/api/auth/signup/client', { method: 'POST', body: JSON.stringify({ name: 'Ravi', companyName: 'Lumenworks', email: 'ravi@lumenworks.com' }) });
    assert.equal(noPw.status, 400);

    // A forged or reused state is refused.
    const bad = await raw('/api/auth/oauth/google/callback?code=abc&state=nope');
    assert.equal(new URL(bad.headers.get('location')!).searchParams.get('error'), 'oauth_state');
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  }
});

test('48-hour replacement guarantee: client asks after a hire, company offers a replacement, the replacement hire has no fee', async () => {
  // Any listed Orbit developer this client has not shortlisted yet (earlier tests hire some of them).
  const pick = await one(`SELECT d.name FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='ravi@orbit.example.com' AND d.status='listed'
                            AND NOT EXISTS (SELECT 1 FROM shortlists s JOIN users u ON u.id=s.client_user_id WHERE s.developer_id=d.id AND u.email='fatima@client.example.com') ORDER BY d.name LIMIT 1`);
  assert.ok(pick, 'a free Orbit developer');
  const a = await shortlistAndUnlock('fatima@client.example.com', 'ravi@orbit.example.com', pick!.name);
  // Not hired yet: no claim possible.
  assert.equal((await call(`/api/client/replacement/${a.devId}`, { cookie: a.client, method: 'POST', body: JSON.stringify({ reason: 'left' }) })).status, 403);
  const o = await call(`/api/client/hire/${a.devId}/order`, { cookie: a.client, method: 'POST' });
  await pay(a.client, o.body.order);
  const claim = await call(`/api/client/replacement/${a.devId}`, { cookie: a.client, method: 'POST', body: JSON.stringify({ reason: 'not_a_fit', note: 'Need stronger React' }) });
  assert.equal(claim.status, 201);
  assert.equal(claim.body.claim.status, 'open');
  const hours = (new Date(claim.body.claim.deadline).getTime() - Date.now()) / 3600000;
  assert.ok(hours > 47.9 && hours <= 48, 'company gets 48 hours');
  assert.equal((await call(`/api/client/replacement/${a.devId}`, { cookie: a.client, method: 'POST', body: JSON.stringify({ reason: 'left' }) })).status, 400, 'one claim per hire');
  for (let i = 0; i < 20 && !(await one(`SELECT 1 FROM email_log WHERE template_key='replacement_requested'`)); i++) await new Promise((r) => setTimeout(r, 100));
  const mail = await one(`SELECT subject FROM email_log WHERE template_key='replacement_requested' ORDER BY created_at DESC LIMIT 1`);
  assert.ok(mail!.subject.includes(pick!.name));

  const list = await call('/api/company/replacements', { cookie: a.company });
  assert.equal(list.status, 200);
  const c = list.body.claims.find((x: any) => x.developerId === a.devId);
  assert.ok(c);
  // A developer this client has not shortlisted yet, so the chat must open without any payment.
  const sneha = await one(
    `SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='ravi@orbit.example.com' AND d.status='listed' AND d.id<>$1
       AND NOT EXISTS (SELECT 1 FROM detail_requests r JOIN users u ON u.id=r.client_user_id WHERE r.developer_id=d.id AND u.email='fatima@client.example.com') LIMIT 1`,
    [a.devId],
  );
  assert.ok(sneha, 'a free Orbit developer for the replacement');
  assert.equal((await call(`/api/company/replacements/${c.id}/offer`, { cookie: a.company, method: 'POST', body: JSON.stringify({ developerId: a.devId }) })).status, 400, 'not the same developer');
  const off = await call(`/api/company/replacements/${c.id}/offer`, { cookie: a.company, method: 'POST', body: JSON.stringify({ developerId: sneha!.id }) });
  assert.equal(off.status, 200);
  assert.ok(off.body.threadId);
  const dr = await one(`SELECT r.status, r.hold_status, r.replacement_id FROM detail_requests r JOIN users u ON u.id=r.client_user_id WHERE u.email='fatima@client.example.com' AND r.developer_id=$1`, [sneha!.id]);
  assert.deepEqual([dr!.status, dr!.hold_status, dr!.replacement_id], ['approved', 'none', c.id], 'chat opens with no payment for the company');
  const quote = await call(`/api/client/hire/${sneha!.id}`, { cookie: a.client });
  assert.deepEqual([quote.body.totalPaise, quote.body.waived], [0, 'replacement']);
  const hire = await call(`/api/client/hire/${sneha!.id}/order`, { cookie: a.client, method: 'POST' });
  assert.equal(hire.body.hired, true);
  assert.equal((await one(`SELECT status FROM replacement_requests WHERE id=$1`, [c.id]))!.status, 'hired');
  // The next hire is charged again.
  const thread = await call(`/api/chat/threads/${off.body.threadId}`, { cookie: a.client });
  assert.equal(thread.body.thread.deal.outcome, 'hired');
});

test('replacement guarantee: no offer within 48 hours means the next hire anywhere has no hiring fee', async () => {
  const a = await shortlistAndUnlock('rahul@client.example.com', 'amit@kestrel.example.com', 'Vikram Singh');
  const o = await call(`/api/client/hire/${a.devId}/order`, { cookie: a.client, method: 'POST' });
  await pay(a.client, o.body.order);
  const claim = await call(`/api/client/replacement/${a.devId}`, { cookie: a.client, method: 'POST', body: JSON.stringify({ reason: 'left' }) });
  assert.equal(claim.status, 201);
  // Any listed developer at another company that this client has not shortlisted yet.
  const other = await one(`SELECT d.name, c.work_email FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email IN ('ravi@orbit.example.com','priya@nimbus.example.com') AND d.status='listed'
                             AND NOT EXISTS (SELECT 1 FROM shortlists s JOIN users u ON u.id=s.client_user_id WHERE s.developer_id=d.id AND u.email='rahul@client.example.com') ORDER BY d.name LIMIT 1`);
  assert.ok(other, 'a free developer at another company');
  const b = await shortlistAndUnlock('rahul@client.example.com', other!.work_email, other!.name);
  assert.ok((await call(`/api/client/hire/${b.devId}`, { cookie: b.client })).body.totalPaise > 0, 'still charged while the company has time');
  await q(`UPDATE replacement_requests SET created_at = now() - interval '49 hours' WHERE id=$1`, [claim.body.claim.id]);
  const list = await call('/api/company/replacements', { cookie: a.company });
  const c = list.body.claims.find((x: any) => x.id === claim.body.claim.id);
  assert.equal(c.status, 'expired');
  const meera = await one(`SELECT id FROM developers WHERE name='Meera Joshi'`);
  assert.equal((await call(`/api/company/replacements/${c.id}/offer`, { cookie: a.company, method: 'POST', body: JSON.stringify({ developerId: meera!.id }) })).status, 400, 'too late to offer');
  const quote = await call(`/api/client/hire/${b.devId}`, { cookie: b.client });
  assert.deepEqual([quote.body.totalPaise, quote.body.waived], [0, 'credit']);
  assert.equal((await call(`/api/client/hire/${b.devId}/order`, { cookie: b.client, method: 'POST' })).body.hired, true);
  assert.equal((await one(`SELECT status FROM replacement_requests WHERE id=$1`, [c.id]))!.status, 'credit_used');
  // The held amount for the hire is kept as usual: refund rules do not change.
  assert.equal((await one(`SELECT hold_status FROM detail_requests WHERE id=$1`, [b.requestId]))!.hold_status, 'captured');
});

test('developer Verified badge: company sends ID + skill test, admin approves or rejects, search can filter verified', async () => {
  const company = await login('ravi@orbit.example.com');
  const dev = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.name='Orbit Tech Labs' AND d.status='listed' ORDER BY d.name LIMIT 1`);
  await q(`UPDATE developers SET verified=false, verify_status='none', skill_test_url=NULL WHERE id=$1`, [dev!.id]);
  const pdf = new Blob([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')], { type: 'application/pdf' });
  const send = async () => {
    const form = new FormData(); form.append('file', pdf, 'aadhaar.pdf'); form.append('note', 'Masked number');
    const res = await fetch(`${base}/api/company/developers/${dev!.id}/verification`, { method: 'POST', body: form, headers: { cookie: company } });
    return { status: res.status, body: await res.json() };
  };
  assert.equal((await send()).status, 400, 'skill test needed first');
  await q(`UPDATE developers SET skill_test_url='https://www.hackerrank.com/certificates/abc' WHERE id=$1`, [dev!.id]);
  const s = await send();
  assert.equal(s.status, 200);
  assert.equal(s.body.developer.verification.status, 'submitted');
  assert.equal(s.body.developer.verified, false);

  const admin = (await call('/api/auth/admin-login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) })).cookie!;
  const list = await call('/api/admin/developer-verifications', { cookie: admin });
  assert.ok(list.body.developers.some((x: any) => x.id === dev!.id && x.status === 'submitted' && x.hasId));
  const idRes = await fetch(`${base}/api/admin/developers/${dev!.id}/verification-id`, { headers: { cookie: admin } });
  assert.equal(idRes.status, 200);
  // Clients never get the ID.
  const client = await login('rahul@client.example.com');
  assert.ok([401, 403].includes((await call(`/api/admin/developers/${dev!.id}/verification-id`, { cookie: client })).status));
  const prof = await call(`/api/client/developers/${dev!.id}`, { cookie: client });
  assert.equal(JSON.stringify(prof.body).includes('aadhaar'), false);

  assert.equal((await call(`/api/admin/developers/${dev!.id}/verified`, { cookie: admin, method: 'POST', body: JSON.stringify({ verified: false, note: 'Name on ID does not match' }) })).status, 200);
  assert.equal((await one(`SELECT verify_status FROM developers WHERE id=$1`, [dev!.id]))!.verify_status, 'rejected');
  for (let i = 0; i < 20 && !(await one(`SELECT 1 FROM email_log WHERE template_key='developer_verification_rejected'`)); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(await one(`SELECT 1 FROM email_log WHERE template_key='developer_verification_rejected'`));
  assert.equal((await send()).status, 200);
  assert.equal((await call(`/api/admin/developers/${dev!.id}/verified`, { cookie: admin, method: 'POST', body: JSON.stringify({ verified: true }) })).status, 200);
  assert.ok(await one(`SELECT 1 FROM developers WHERE id=$1 AND verified AND verify_status='verified'`, [dev!.id]));

  const all = await call('/api/public/search?q=developer&limit=50');
  const only = await call('/api/public/search?q=developer&limit=50&verified=1');
  assert.ok(only.body.all.length > 0 && only.body.all.length <= all.body.all.length);
  assert.ok(only.body.all.every((d: any) => d.verified));
  assert.ok(only.body.all.some((d: any) => d.id === dev!.id));
});

test('intro video: link or MP4 upload; signed-in clients can watch it, visitors only see that one exists', async () => {
  const company = await login('ravi@orbit.example.com');
  const dev = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.name='Orbit Tech Labs' AND d.status='listed' ORDER BY d.name LIMIT 1`);
  assert.equal((await call(`/api/company/developers/${dev!.id}/intro-video`, { cookie: company, method: 'PUT', body: JSON.stringify({ url: 'http://youtu.be/x' }) })).status, 400);
  const link = await call(`/api/company/developers/${dev!.id}/intro-video`, { cookie: company, method: 'PUT', body: JSON.stringify({ url: 'https://youtu.be/abc123' }) });
  assert.equal(link.body.developer.introVideo.kind, 'link');
  // A tiny MP4 header is enough for the type check.
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(200, 1)]);
  const form = new FormData(); form.append('file', new Blob([mp4], { type: 'video/mp4' }), 'intro.mp4');
  const up = await fetch(`${base}/api/company/developers/${dev!.id}/intro-video`, { method: 'POST', body: form, headers: { cookie: company } });
  assert.equal(up.status, 200);
  const bad = new FormData(); bad.append('file', new Blob([Buffer.from('not a video at all')]), 'x.mp4');
  assert.equal((await fetch(`${base}/api/company/developers/${dev!.id}/intro-video`, { method: 'POST', body: bad, headers: { cookie: company } })).status, 400);

  const anon = await call(`/api/client/developers/${dev!.id}`);
  assert.equal(anon.body.developer.hasIntroVideo, true);
  assert.equal(anon.body.developer.introVideo, undefined);
  assert.equal((await fetch(`${base}/api/client/developers/${dev!.id}/intro-video`)).status, 403);
  const client = await login('rahul@client.example.com');
  const prof = await call(`/api/client/developers/${dev!.id}`, { cookie: client });
  assert.equal(prof.body.developer.introVideo.kind, 'file');
  const v = await fetch(`${base}${prof.body.developer.introVideo.url}`, { headers: { cookie: client, range: 'bytes=0-9' } });
  assert.equal(v.status, 206);
  assert.equal(v.headers.get('content-type'), 'video/mp4');
  assert.equal((await v.arrayBuffer()).byteLength, 10);
  assert.equal((await call(`/api/company/developers/${dev!.id}/intro-video`, { cookie: company, method: 'DELETE' })).status, 200);
  assert.equal((await call(`/api/client/developers/${dev!.id}`, { cookie: client })).body.developer.introVideo, null);
});
