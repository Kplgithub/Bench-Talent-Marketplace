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
  const mail = await one(`SELECT subject, body_text FROM email_log WHERE to_email='amit@kestrel.example.com' AND template_key='details_requested' ORDER BY created_at DESC LIMIT 1`);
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
