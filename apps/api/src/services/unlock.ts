import type { PoolClient } from 'pg';
import { formatINR } from '@benchhire/shared';
import { config } from '../config';
import { one, q, tx } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { getBilling } from '../lib/settings';
import { sendLater, type Attachment } from '../lib/email';
import { razorpay } from './razorpay';
import { recordEvent } from './events';
import { notifyCompany, notifyUser } from './notifications';
import { hireWaiver, useWaiver } from './guarantee';

/**
 * Shortlist payment ("unlock").
 *
 * 1. A client shortlists a developer: the company is emailed and sees the shortlist, without the client's details.
 * 2. The company pays the admin-set unlock amount. The chat opens for both sides and stays open for good.
 *    The amount is HELD by the platform.
 * 3. The client hires the developer (after paying the admin-set hire charge, if any): the held amount is kept by the
 *    platform and is not refundable. The client says "not hiring": the full held amount is refunded to the same
 *    payment it came from. If the developer is hired by another client, every other held amount for that developer
 *    is refunded as well.
 */

export function unlockAmount(b: Awaited<ReturnType<typeof getBilling>>) {
  const base = b.unlockPricePaise ?? b.pricePerDeveloperPaise;
  return { base, total: base + Math.round((base * b.gstPercent) / 100) };
}

export async function createUnlockOrder(companyId: string, requestId: string) {
  const r = await one(
    `SELECT r.*, d.status AS dev_status FROM detail_requests r JOIN developers d ON d.id=r.developer_id WHERE r.id=$1 AND r.company_id=$2`,
    [requestId, companyId],
  );
  if (!r) throw notFound('Shortlist not found.');
  if (r.status === 'approved') throw badRequest('The chat for this shortlist is already open.');
  if (r.status === 'declined') throw badRequest('You declined this shortlist.');
  if (r.dev_status !== 'listed') throw badRequest('This developer is not listed any more.');
  const b = await getBilling();
  const { base, total } = unlockAmount(b);
  if (total <= 0) {
    // Admin set the amount to zero: open the chat straight away, nothing is held.
    await tx((c) => applyUnlock(c, r.id, null, 0));
    await afterUnlock(r.id, null);
    return null;
  }
  const rp = await razorpay.createOrder(total, `unl-${companyId.slice(0, 8)}-${Date.now()}`, { companyId, requestId, purpose: 'unlock' });
  return one(
    `INSERT INTO orders(company_id, developer_id, detail_request_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id)
     VALUES ($1,$2,$3,'unlock',0,$4,$5,$6) RETURNING *`,
    [companyId, r.developer_id, r.id, base, total, rp.id],
  );
}

/** Inside the payment transaction: marks the shortlist unlocked and the amount held. */
export async function applyUnlock(c: PoolClient, requestId: string, orderId: string | null, amountPaise: number) {
  await c.query(
    `UPDATE detail_requests SET status='approved', decided_at=COALESCE(decided_at, now()), unlocked_at=now(), unlock_order_id=$2,
            amount_paise=$3, hold_status=CASE WHEN $3 > 0 THEN 'held' ELSE 'none' END
      WHERE id=$1 AND status='pending'`,
    [requestId, orderId, amountPaise],
  );
  const r = (await c.query('SELECT client_user_id, company_id, developer_id FROM detail_requests WHERE id=$1', [requestId])).rows[0];
  if (r) {
    await c.query(
      `INSERT INTO threads(client_user_id, company_id, developer_id) VALUES ($1,$2,$3)
       ON CONFLICT (client_user_id, developer_id) DO UPDATE SET status='active', closed_at=NULL, closed_by=NULL`,
      [r.client_user_id, r.company_id, r.developer_id],
    );
  }
}

/** After the payment is saved: emails both sides and records the event. */
export async function afterUnlock(requestId: string, invoiceNumber: string | null, invoicePdf?: Promise<Attachment[] | undefined>) {
  const r = await one(
    `SELECT r.*, d.name AS developer_name, t.id AS thread_id, c.name AS company_name, ou.name AS owner_name, ou.email AS owner_email, cu.name AS client_name, cu.email AS client_email
       FROM detail_requests r JOIN developers d ON d.id=r.developer_id JOIN companies c ON c.id=r.company_id JOIN users ou ON ou.id=c.owner_user_id
       JOIN users cu ON cu.id=r.client_user_id LEFT JOIN threads t ON t.client_user_id=r.client_user_id AND t.developer_id=r.developer_id
      WHERE r.id=$1`,
    [requestId],
  );
  if (!r) return;
  recordEvent(r.company_id, 'chat_started', r.developer_id, r.client_user_id);
  if (r.amount_paise > 0) {
    sendLater('unlock_paid', r.owner_email, { name: r.owner_name, developerName: r.developer_name, amount: formatINR(r.amount_paise), invoiceNumber: invoiceNumber ?? '', threadUrl: `${config.publicSiteUrl}/company/inbox/${r.thread_id}` }, invoicePdf);
  }
  sendLater('details_approved', r.client_email, { name: r.client_name, companyName: r.company_name, developerName: r.developer_name, shortlistUrl: `${config.publicSiteUrl}/client/chats/${r.thread_id}` });
  notifyUser(r.client_user_id, { kind: 'shortlist_approved', title: `${r.company_name} accepted your shortlist`, body: `The chat about ${r.developer_name} is open now.`, url: r.thread_id ? `/client/chats/${r.thread_id}` : '/client/shortlist' });
}

/* ------------------------------------------------------------------------ */
/* Client decisions                                                          */
/* ------------------------------------------------------------------------ */

async function unlockedRequest(clientUserId: string, developerId: string) {
  const r = await one(`SELECT * FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2`, [clientUserId, developerId]);
  if (!r || r.status !== 'approved') throw forbidden('You can hire or close this only after the company has opened the chat.');
  if (r.outcome) throw badRequest(r.outcome === 'hired' ? 'You have already hired this developer.' : 'You have already told the company you are not hiring this developer.');
  return r;
}

/** Client: "I will not hire this developer". The company's held amount goes back in full. */
export async function clientNotHiring(clientUserId: string, developerId: string, note?: string) {
  const r = await unlockedRequest(clientUserId, developerId);
  await tx(async (c) => {
    await c.query(`UPDATE detail_requests SET outcome='not_hired', outcome_at=now(), outcome_note=$2 WHERE id=$1 AND outcome IS NULL`, [r.id, note ?? null]);
    await queueUnlockRefund(c, r.id, 'The client decided not to hire this developer.');
  });
  await systemMessage(clientUserId, developerId, 'The client decided not to hire this developer. The company\'s held amount is being refunded in full.');
  const info = await one(`SELECT d.name, t.id AS thread_id FROM developers d LEFT JOIN threads t ON t.client_user_id=$1 AND t.developer_id=d.id WHERE d.id=$2`, [clientUserId, developerId]);
  notifyCompany(r.company_id, { kind: 'not_hiring', title: `Client is not hiring ${info?.name ?? 'the developer'}`, body: 'Your held amount is being refunded in full.', url: info?.thread_id ? `/company/inbox/${info.thread_id}` : '/company/requests' });
  await runUnlockRefunds();
}

/** Can the client hire right now, and what does it cost? */
export async function hireQuote(clientUserId: string, developerId: string) {
  const r = await unlockedRequest(clientUserId, developerId);
  const b = await getBilling();
  // Replacement guarantee: hiring a replacement (or hiring after an unanswered claim) has no hiring fee.
  const waiver = await hireWaiver(clientUserId, r);
  const amount = waiver ? 0 : b.clientHireChargeEnabled ? Math.max(0, b.clientHireChargePaise) : 0;
  return { request: r, amountPaise: amount, totalPaise: amount + Math.round((amount * b.gstPercent) / 100), gstPercent: b.gstPercent, waiver };
}

/**
 * The hire. Called after the client's hire payment (or straight away when the admin set no charge).
 * Marks the developer hired, keeps this company's held amount, and refunds every other held amount for the developer.
 */
export async function completeHire(clientUserId: string, developerId: string, waiver?: { kind: 'replacement' | 'credit'; claimId: string } | null) {
  const done = await tx(async (c) => {
    const r = (await c.query(`SELECT * FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 FOR UPDATE`, [clientUserId, developerId])).rows[0];
    if (!r || r.status !== 'approved' || r.outcome) return null;
    await c.query(
      `UPDATE detail_requests SET outcome='hired', outcome_at=now(), hold_status=CASE WHEN hold_status='held' THEN 'captured' ELSE hold_status END WHERE id=$1`,
      [r.id],
    );
    await c.query(`UPDATE developers SET status='hired', hired_at=now(), updated_at=now() WHERE id=$1`, [developerId]);
    if (waiver) await useWaiver(c, waiver);
    await c.query(`UPDATE slots SET status='closed', outcome='hired', closed_at=now() WHERE developer_id=$1 AND status='active'`, [developerId]);
    await c.query(`UPDATE client_hires SET status='paid' WHERE client_user_id=$1 AND developer_id=$2 AND order_id IS NULL`, [clientUserId, developerId]);
    const others = (await c.query(`SELECT id FROM detail_requests WHERE developer_id=$1 AND id<>$2 AND outcome IS NULL AND status='approved'`, [developerId, r.id])).rows;
    for (const o of others) {
      await c.query(`UPDATE detail_requests SET outcome='hired_elsewhere', outcome_at=now() WHERE id=$1`, [o.id]);
      await queueUnlockRefund(c, o.id, 'This developer was hired by another client.');
    }
    // Shortlists still waiting for the company are closed: nothing was paid for them.
    await c.query(`UPDATE detail_requests SET status='declined', decided_at=now(), outcome='hired_elsewhere', outcome_at=now() WHERE developer_id=$1 AND status='pending'`, [developerId]);
    return r;
  });
  if (!done) return false;
  const { recomputeCompany } = await import('./company');
  await recomputeCompany(done.company_id).catch(() => undefined);
  recordEvent(done.company_id, 'hired', developerId, clientUserId);
  await systemMessage(clientUserId, developerId, 'The client hired this developer through the platform.');
  const info = await one(
    `SELECT d.name AS developer_name, t.id AS thread_id, ou.name AS owner_name, ou.email AS owner_email, cu.name AS client_name, cu.email AS client_email,
            (SELECT o.amount_paise FROM orders o WHERE o.purpose='client_hire' AND o.client_user_id=$1 AND o.developer_id=$2 AND o.status='paid' ORDER BY o.paid_at DESC LIMIT 1) AS hire_paid
       FROM developers d JOIN companies c ON c.id=d.company_id JOIN users ou ON ou.id=c.owner_user_id JOIN users cu ON cu.id=$1
       LEFT JOIN threads t ON t.client_user_id=$1 AND t.developer_id=d.id WHERE d.id=$2`,
    [clientUserId, developerId],
  );
  if (info) {
    notifyCompany(done.company_id, { kind: 'hired', title: `${info.client_name} hired ${info.developer_name}`, body: 'The hire is confirmed on the platform.', url: info.thread_id ? `/company/inbox/${info.thread_id}` : '/company/requests' });
    if (done.amount_paise > 0) sendLater('unlock_captured', info.owner_email, { name: info.owner_name, developerName: info.developer_name, amount: formatINR(done.amount_paise), threadUrl: `${config.publicSiteUrl}/company/inbox/${info.thread_id}` });
    sendLater('hire_confirmed', info.client_email, {
      name: info.client_name, developerName: info.developer_name,
      paymentLine: info.hire_paid ? `We have received your hire payment of ${formatINR(info.hire_paid)}. The invoice is in your account.` : '',
      threadUrl: `${config.publicSiteUrl}/client/chats/${info.thread_id}`,
    });
  }
  await runUnlockRefunds();
  return true;
}

/* ------------------------------------------------------------------------ */
/* Refunds of held amounts                                                   */
/* ------------------------------------------------------------------------ */

async function queueUnlockRefund(c: PoolClient, requestId: string, reason: string) {
  const r = (await c.query(`SELECT * FROM detail_requests WHERE id=$1`, [requestId])).rows[0];
  if (!r || r.hold_status !== 'held' || !r.unlock_order_id) return;
  await c.query(`UPDATE detail_requests SET hold_status='refund_pending' WHERE id=$1`, [requestId]);
  await c.query(
    `INSERT INTO refunds(detail_request_id, order_id, company_id, amount_paise, percent, reason) VALUES ($1,$2,$3,$4,100,$5)
     ON CONFLICT (detail_request_id) DO NOTHING`,
    [requestId, r.unlock_order_id, r.company_id, r.amount_paise, reason],
  );
}

async function runUnlockRefunds() {
  const { executeRefund } = await import('./billing');
  const pending = await q(`SELECT id FROM refunds WHERE status='pending' AND detail_request_id IS NOT NULL AND attempts < 8 ORDER BY created_at LIMIT 50`);
  for (const r of pending) await executeRefund(r.id);
}

/** A note in the chat so both sides see what happened. Sent as the client, shown centred as a system line. */
async function systemMessage(clientUserId: string, developerId: string, body: string) {
  const t = await one('SELECT * FROM threads WHERE client_user_id=$1 AND developer_id=$2', [clientUserId, developerId]);
  if (!t) return;
  const { postNotice } = await import('./chat');
  await postNotice(t, clientUserId, body);
}
