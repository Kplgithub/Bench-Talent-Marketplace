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

test('full profile needs a client login and then shows the company but no contact details', async () => {
  const s = await call('/api/public/search?q=Angular%20developer');
  const id = s.body.all[0].id;
  const anon = await call(`/api/client/developers/${id}`);
  assert.equal(anon.status, 401);
  const cookie = await login('rahul@client.example.com');
  const r = await call(`/api/client/developers/${id}`, { cookie });
  assert.equal(r.status, 200);
  assert.ok(r.body.developer.company.name);
  assert.ok(r.body.developer.company.contactPerson);
  assert.ok(Array.isArray(r.body.developer.education));
  assert.equal(r.body.developer.mobile, undefined);
  assert.equal(r.body.developer.email, undefined);
  assert.equal(r.body.developer.company.phone, undefined);
  assert.equal(r.body.developer.company.workEmail, undefined);
});

test('company sees its own developers with private fields, and cannot see another company', async () => {
  const cookie = await login('priya@nimbus.example.com');
  const r = await call('/api/company/developers', { cookie });
  assert.equal(r.status, 200);
  assert.ok(r.body.developers[0].mobile);
  const other = await one(`SELECT d.id FROM developers d JOIN companies c ON c.id=d.company_id WHERE c.work_email='ravi@orbit.example.com' LIMIT 1`);
  const x = await call(`/api/company/developers/${other!.id}`, { cookie });
  assert.equal(x.status, 404);
  const prof = await call(`/api/client/developers/${other!.id}`, { cookie });
  assert.equal(prof.status, 403);
});

test('a company cannot list beyond its slots, and gets a 402 with a clear message', async () => {
  const cookie = await login('amit@kestrel.example.com');
  const co = await one(`SELECT id FROM companies WHERE work_email='amit@kestrel.example.com'`);
  await q(`UPDATE slots SET status='closed', outcome='no_refund', closed_at=now() WHERE company_id=$1 AND status='available'`, [co!.id]);
  const created = await call('/api/company/developers', { cookie, method: 'POST', body: JSON.stringify({ name: 'Test Dev', roleTitle: 'React Developer', expYears: 2, skills: [{ name: 'React', years: 2 }] }) });
  assert.equal(created.status, 201);
  const listed = await call(`/api/company/developers/${created.body.developer.id}/list`, { cookie, method: 'POST' });
  assert.equal(listed.status, 402);
  assert.equal(listed.body.code, 'no_slots');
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
  const mail = await one(`SELECT 1 FROM email_log WHERE template_key='refund_issued' AND to_email='priya@nimbus.example.com'`);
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
  const admin = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'Admin@12345' }) });
  const dash = await call('/api/admin/dashboard', { cookie: admin.cookie });
  assert.equal(dash.status, 200);
  assert.ok(dash.body.counts.pending_companies >= 1);
  const s = await call('/api/public/search?q=React%20developer');
  assert.ok(!s.body.all.some((d: any) => d.name === 'Ankit Sharma'), 'developer of a pending company is hidden');
});
