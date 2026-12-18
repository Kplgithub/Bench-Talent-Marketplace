import type { PoolClient } from 'pg';
import { formatINR } from '@benchhire/shared';
import { one, pool, q, tx } from '../lib/db';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors';
import { getBilling } from '../lib/settings';
import { sendLater } from '../lib/email';
import { razorpay } from './razorpay';
import { recomputeCompany } from './company';
import { afterUnlock, applyUnlock, completeHire } from './unlock';
import { gstSnapshot, invoiceAttachment } from './invoice';

/* ------------------------------------------------------------------------ */
/* Orders                                                                    */
/* ------------------------------------------------------------------------ */

export async function createSlotOrder(companyId: string, slots: number) {
  const b = await getBilling();
  if (!Number.isInteger(slots) || slots < 1) throw badRequest('Choose at least one developer slot.');
  if (slots > b.maxSlotsPerPurchase) throw badRequest(`You can buy up to ${b.maxSlotsPerPurchase} slots at a time.`);
  const unit = b.pricePerDeveloperPaise;
  const subtotal = unit * slots;
  const amount = subtotal + Math.round((subtotal * b.gstPercent) / 100);
  const rp = await razorpay.createOrder(amount, `slots-${companyId.slice(0, 8)}-${Date.now()}`, { companyId, slots: String(slots), purpose: 'slots' });
  const o = await one(
    `INSERT INTO orders(company_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id)
     VALUES ($1,'slots',$2,$3,$4,$5) RETURNING *`,
    [companyId, slots, unit, amount, rp.id],
  );
  return o;
}

/** Client's hire charge (admin-set, plus GST). Paying it completes the hire; see unlock.completeHire. */
export async function createClientHireOrder(clientUserId: string, developerId: string, requestId: string | null = null) {
  const b = await getBilling();
  if (!b.clientHireChargeEnabled) throw forbidden('Hiring through the platform is not charged at the moment.');
  if (b.clientHireChargePaise <= 0) throw badRequest('The hire charge has not been set up yet.');
  const amount = withTax(b.clientHireChargePaise, b.gstPercent);
  const rp = await razorpay.createOrder(amount, `hire-${clientUserId.slice(0, 8)}-${Date.now()}`, { clientUserId, developerId, purpose: 'client_hire' });
  const o = await one(
    `INSERT INTO orders(client_user_id, developer_id, detail_request_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id)
     VALUES ($1,$2,$3,'client_hire',0,$4,$5,$6) RETURNING *`,
    [clientUserId, developerId, requestId, b.clientHireChargePaise, amount, rp.id],
  );
  await q(
    `INSERT INTO client_hires(client_user_id, developer_id, order_id, detail_request_id) VALUES ($1,$2,$3,$4)
     ON CONFLICT (client_user_id, developer_id) DO UPDATE SET order_id = EXCLUDED.order_id, detail_request_id = EXCLUDED.detail_request_id`,
    [clientUserId, developerId, o.id, requestId],
  );
  return o;
}

export async function createScreeningOrder(clientUserId: string, developerId: string, focus: string | null) {
  const b = await getBilling();
  if (!b.screeningEnabled) throw forbidden('Screening is not available right now.');
  if (!b.screeningPricePaise || b.screeningPricePaise <= 0) throw badRequest('The screening price has not been set up yet.');
  const rp = await razorpay.createOrder(b.screeningPricePaise, `scr-${clientUserId.slice(0, 8)}-${Date.now()}`, { clientUserId, developerId, purpose: 'screening' });
  const o = await one(
    `INSERT INTO orders(client_user_id, developer_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id)
     VALUES ($1,$2,'screening',0,$3,$3,$4) RETURNING *`,
    [clientUserId, developerId, b.screeningPricePaise, rp.id],
  );
  await q(`INSERT INTO screenings(client_user_id, developer_id, order_id, focus) VALUES ($1,$2,$3,$4)`, [clientUserId, developerId, o.id, focus]);
  return o;
}

function withTax(base: number, gst: number) { return base + Math.round((base * gst) / 100); }

/** Per-developer featured listing: that developer moves above similar matches for featuredDays. */
export async function createDeveloperFeaturedOrder(companyId: string, developerId: string) {
  const b = await getBilling();
  if (b.featuredPricePaise <= 0) throw badRequest('Featured listing is not available at the moment.');
  const d = await one(`SELECT id FROM developers WHERE id=$1 AND company_id=$2 AND status='listed'`, [developerId, companyId]);
  if (!d) throw badRequest('Only a listed developer of your company can be featured.');
  const amount = withTax(b.featuredPricePaise, b.gstPercent);
  const rp = await razorpay.createOrder(amount, `dfeat-${companyId.slice(0, 8)}-${Date.now()}`, { companyId, developerId, purpose: 'dev_featured', days: String(b.featuredDays) });
  return one(
    `INSERT INTO orders(company_id, developer_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id, featured_days)
     VALUES ($1,$2,'dev_featured',0,$3,$4,$5,$6) RETURNING *`,
    [companyId, developerId, b.featuredPricePaise, amount, rp.id, b.featuredDays],
  );
}

/** One-time company verification fee, set by the admin. The company uploads documents after paying. */
export async function createVerificationOrder(companyId: string) {
  const b = await getBilling();
  const price = b.verificationPricePaise ?? 0;
  if (price <= 0) throw badRequest('Verification is free. Upload your documents directly.');
  const amount = withTax(price, b.gstPercent);
  const rp = await razorpay.createOrder(amount, `ver-${companyId.slice(0, 8)}-${Date.now()}`, { companyId, purpose: 'verification' });
  return one(
    `INSERT INTO orders(company_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id)
     VALUES ($1,'verification',0,$2,$3,$4) RETURNING *`,
    [companyId, price, amount, rp.id],
  );
}

export async function createFeaturedOrder(companyId: string) {
  const b = await getBilling();
  if (b.featuredPricePaise <= 0) throw badRequest('Featured listing is not available at the moment.');
  const amount = b.featuredPricePaise + Math.round((b.featuredPricePaise * b.gstPercent) / 100);
  const rp = await razorpay.createOrder(amount, `feat-${companyId.slice(0, 8)}-${Date.now()}`, { companyId, purpose: 'featured', days: String(b.featuredDays) });
  const o = await one(
    `INSERT INTO orders(company_id, purpose, slots, unit_price_paise, amount_paise, razorpay_order_id, featured_days)
     VALUES ($1,'featured',0,$2,$3,$4,$5) RETURNING *`,
    [companyId, b.featuredPricePaise, amount, rp.id, b.featuredDays],
  );
  return o;
}

async function nextInvoiceNumber(c: PoolClient) {
  const r = await c.query(`SELECT nextval('invoice_seq') AS n`);
  const y = new Date().getFullYear();
  return `INV-${y}-${String(r.rows[0].n).padStart(5, '0')}`;
}

/**
 * Marks an order paid exactly once. Safe to call from the checkout callback, the webhook
 * and retries: the row lock plus the status check make every later call a no-op.
 */
export async function markOrderPaid(razorpayOrderId: string, paymentId: string): Promise<{ alreadyPaid: boolean; orderId: string }> {
  const result = await tx(async (c) => {
    const r = await c.query('SELECT * FROM orders WHERE razorpay_order_id = $1 FOR UPDATE', [razorpayOrderId]);
    const o = r.rows[0];
    if (!o) throw notFound('Order not found.');
    if (o.status === 'paid') return { alreadyPaid: true, order: o, invoice: null as any };
    await c.query(`UPDATE orders SET status='paid', razorpay_payment_id=$2, paid_at=now() WHERE id=$1`, [o.id, paymentId]);

    if (o.purpose === 'slots') {
      await c.query(
        `INSERT INTO slots(company_id, order_id, price_paise)
         SELECT $1, $2, $3 FROM generate_series(1, $4)`,
        [o.company_id, o.id, o.unit_price_paise, o.slots],
      );
    } else if (o.purpose === 'featured') {
      // Extends an existing featured period instead of overlapping it.
      await c.query(`UPDATE companies SET featured_until = GREATEST(COALESCE(featured_until, now()), now()) + make_interval(days => $2) WHERE id=$1`, [o.company_id, o.featured_days ?? 30]);
    } else if (o.purpose === 'dev_featured') {
      await c.query(`UPDATE developers SET featured_until = GREATEST(COALESCE(featured_until, now()), now()) + make_interval(days => $2) WHERE id=$1`, [o.developer_id, o.featured_days ?? 30]);
    } else if (o.purpose === 'verification') {
      await c.query(`UPDATE companies SET verification_paid_at=now() WHERE id=$1`, [o.company_id]);
    } else if (o.purpose === 'screening') {
      await c.query(`UPDATE screenings SET status='paid', paid_at=now() WHERE order_id=$1`, [o.id]);
    } else if (o.purpose === 'unlock') {
      await applyUnlock(c, o.detail_request_id, o.id, o.amount_paise);
    } else {
      await c.query(`UPDATE client_hires SET status='paid' WHERE order_id=$1`, [o.id]);
    }

    let billedTo: any;
    if (o.company_id) {
      const co = (await c.query('SELECT name, contact_person, work_email, location, gstin, billing_address, billing_state FROM companies WHERE id=$1', [o.company_id])).rows[0];
      billedTo = { name: co.name, contact: co.contact_person, email: co.work_email, address: co.billing_address || co.location, gstin: co.gstin, stateCode: co.billing_state };
    } else {
      const u = (await c.query('SELECT u.name, u.email, cl.company_name, cl.gstin, cl.billing_address, cl.billing_state FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE u.id=$1', [o.client_user_id])).rows[0];
      billedTo = { name: u.company_name || u.name, contact: u.name, email: u.email, address: u.billing_address ?? undefined, gstin: u.gstin, stateCode: u.billing_state };
    }
    const number = await nextInvoiceNumber(c);
    const lines =
      o.purpose === 'slots'
        ? [{ description: `Developer listing slot, 1 month`, quantity: o.slots, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise * o.slots }]
        : o.purpose === 'dev_featured'
          ? [{ description: `Featured developer, ${o.featured_days ?? 30} days`, quantity: 1, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise }]
          : o.purpose === 'verification'
            ? [{ description: 'Company verification', quantity: 1, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise }]
        : o.purpose === 'screening'
          ? [{ description: 'Developer screening with video', quantity: 1, unitPaise: o.amount_paise, totalPaise: o.amount_paise }]
          : o.purpose === 'unlock'
          ? [{ description: 'Chat with a client who shortlisted your developer (amount held until the client decides)', quantity: 1, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise }]
          : o.purpose === 'featured'
          ? [{ description: `Featured listing, ${o.featured_days ?? 30} days`, quantity: 1, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise }]
          : [{ description: 'Developer hire charge', quantity: 1, unitPaise: o.unit_price_paise, totalPaise: o.unit_price_paise }];
    const subtotal = lines.reduce((a, l) => a + l.totalPaise, 0);
    const inv = (
      await c.query(
        `INSERT INTO invoices(number, order_id, company_id, client_user_id, amount_paise, data)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [number, o.id, o.company_id, o.client_user_id, o.amount_paise, JSON.stringify({ lines, subtotalPaise: subtotal, taxPaise: o.amount_paise - subtotal, paymentId, ...(await gstSnapshot(billedTo, subtotal, o.amount_paise - subtotal)) })],
      )
    ).rows[0];
    await c.query(
      `INSERT INTO ledger_entries(company_id, client_user_id, kind, amount_paise, order_id, note)
       VALUES ($1,$2,'payment',$3,$4,$5) ON CONFLICT DO NOTHING`,
      [o.company_id, o.client_user_id, o.amount_paise, o.id, o.purpose === 'slots' ? `${o.slots} slot(s)` : o.purpose === 'featured' ? 'Featured listing' : o.purpose === 'screening' ? 'Screening' : o.purpose === 'dev_featured' ? 'Featured developer' : o.purpose === 'verification' ? 'Company verification' : o.purpose === 'unlock' ? 'Shortlist chat (held)' : 'Hire charge'],
    );
    return { alreadyPaid: false, order: o, invoice: inv };
  });

  // Every payment email carries the GST invoice as a PDF.
  const pdf = result.alreadyPaid ? undefined : invoiceAttachment(result.invoice?.id);
  if (!result.alreadyPaid && result.order.purpose === 'unlock') {
    await afterUnlock(result.order.detail_request_id, result.invoice?.number ?? null, pdf);
  } else if (!result.alreadyPaid && !result.order.company_id) {
    // Client payments (hire fee, screening): the invoice goes in its own email.
    const u = await one('SELECT name, email FROM users WHERE id=$1', [result.order.client_user_id]);
    if (u) sendLater('invoice_issued', u.email, { name: u.name, invoiceNumber: result.invoice.number, amount: formatINR(result.order.amount_paise), date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) }, pdf);
    if (result.order.purpose === 'client_hire') await completeHire(result.order.client_user_id, result.order.developer_id);
  } else if (!result.alreadyPaid && result.order.company_id) {
    const co = await one('SELECT c.name, u.name AS owner_name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [result.order.company_id]);
    if (co && result.order.purpose === 'featured') sendLater('featured_activated', co.email, { name: co.owner_name, companyName: co.name, days: result.order.featured_days ?? 30, amount: formatINR(result.order.amount_paise), invoiceNumber: result.invoice.number }, pdf);
    else if (co) sendLater('payment_received', co.email, { name: co.owner_name, amount: formatINR(result.order.amount_paise), slots: result.order.slots, invoiceNumber: result.invoice.number }, pdf);
  }
  return { alreadyPaid: result.alreadyPaid, orderId: result.order.id };
}

export async function markOrderFailed(razorpayOrderId: string) {
  await q(`UPDATE orders SET status='failed' WHERE razorpay_order_id=$1 AND status='created'`, [razorpayOrderId]);
}

/* ------------------------------------------------------------------------ */
/* Slots and listings                                                        */
/* ------------------------------------------------------------------------ */

export async function slotSummary(companyId: string) {
  const r = await one<{ available: string; active: string; total: string }>(
    `SELECT COUNT(*) FILTER (WHERE status='available') AS available,
            COUNT(*) FILTER (WHERE status='active') AS active,
            COUNT(*) AS total
       FROM slots WHERE company_id=$1`,
    [companyId],
  );
  return { available: Number(r?.available ?? 0), active: Number(r?.active ?? 0), total: Number(r?.total ?? 0) };
}

/** Listing is free: the developer shows up in search. Payment happens when the company approves a client's request. */
export async function listDeveloper(companyId: string, developerId: string) {
  const dev = await one('SELECT status FROM developers WHERE id=$1 AND company_id=$2', [developerId, companyId]);
  if (!dev) throw notFound('Developer not found.');
  if (dev.status === 'removed') throw badRequest('This developer was removed.');
  if (dev.status === 'hired') throw badRequest('This developer is marked as hired.');
  await q(`UPDATE developers SET status='listed', listed_at = CASE WHEN status='listed' THEN listed_at ELSE now() END, updated_at=now() WHERE id=$1`, [developerId]);
  await recomputeCompany(companyId);
}

/**
 * Starts the paid month for a developer by using one available slot. Does nothing when the month is already running
 * (a second client asking for the same developer does not cost again). Throws 402 when the company has no free slot.
 */
export async function activateSlot(companyId: string, developerId: string) {
  const b = await getBilling();
  await tx(async (c) => {
    const dev = (await c.query('SELECT * FROM developers WHERE id=$1 AND company_id=$2 FOR UPDATE', [developerId, companyId])).rows[0];
    if (!dev) throw notFound('Developer not found.');
    const active = (await c.query(`SELECT id FROM slots WHERE developer_id=$1 AND status='active'`, [developerId])).rows[0];
    if (active) return;
    const slot = (
      await c.query(`SELECT id FROM slots WHERE company_id=$1 AND status='available' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED`, [companyId])
    ).rows[0];
    if (!slot) throw new HttpError(402, 'Pay for this developer to approve the request.', 'payment_required');
    await c.query(
      `UPDATE slots SET status='active', developer_id=$2, starts_at=now(), ends_at=now() + make_interval(days => $3) WHERE id=$1`,
      [slot.id, developerId, b.listingDays],
    );
  });
  await recomputeCompany(companyId);
}

/** A developer counts as hired when the company marks them hired. Closes the slot with no refund. */
export async function markHired(companyId: string, developerId: string) {
  await tx(async (c) => {
    const dev = (await c.query('SELECT id, status FROM developers WHERE id=$1 AND company_id=$2 FOR UPDATE', [developerId, companyId])).rows[0];
    if (!dev) throw notFound('Developer not found.');
    await c.query(`UPDATE developers SET status='hired', hired_at=now(), updated_at=now() WHERE id=$1`, [developerId]);
    await c.query(
      `UPDATE slots SET status='closed', outcome='hired', closed_at=now() WHERE developer_id=$1 AND status='active'`,
      [developerId],
    );
  });
  await recomputeCompany(companyId);
}

/* ------------------------------------------------------------------------ */
/* Automatic refunds                                                         */
/* ------------------------------------------------------------------------ */

/**
 * Runs on a schedule. For every slot whose month has ended without the developer being
 * marked hired: unlist the developer, create a refund record (once per slot), call the
 * Razorpay Refunds API and email the company. Every step can be retried safely.
 */
export async function processDueSlots(now = new Date()) {
  const b = await getBilling();
  const due = await q(`SELECT s.*, d.status AS dev_status FROM slots s LEFT JOIN developers d ON d.id = s.developer_id WHERE s.status='active' AND s.ends_at <= $1 ORDER BY s.ends_at LIMIT 200`, [now]);
  for (const s of due) {
    await tx(async (c) => {
      const locked = (await c.query(`SELECT * FROM slots WHERE id=$1 AND status='active' FOR UPDATE`, [s.id])).rows[0];
      if (!locked) return;
      if (s.dev_status === 'hired') {
        await c.query(`UPDATE slots SET status='closed', outcome='hired', closed_at=now() WHERE id=$1`, [s.id]);
        return;
      }
      const amount = Math.floor((locked.price_paise * b.refundPercent) / 100);
      await c.query(`UPDATE slots SET status='closed', closed_at=now(), outcome=$2 WHERE id=$1`, [s.id, amount > 0 ? null : 'no_refund']);
      if (locked.developer_id) {
        await c.query(`UPDATE developers SET status='hidden', updated_at=now() WHERE id=$1 AND status='listed'`, [locked.developer_id]);
      }
      if (amount > 0) {
        await c.query(
          `INSERT INTO refunds(slot_id, order_id, company_id, amount_paise, percent) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (slot_id) DO NOTHING`,
          [s.id, locked.order_id, locked.company_id, amount, b.refundPercent],
        );
      }
    });
    await recomputeCompany(s.company_id).catch(() => undefined);
  }
  const pending = await q(`SELECT id FROM refunds WHERE status='pending' AND attempts < 8 ORDER BY created_at LIMIT 100`);
  for (const r of pending) await executeRefund(r.id);
  return { closed: due.length, refundsTried: pending.length };
}

export async function executeRefund(refundId: string) {
  // Claim the refund row so two workers never call Razorpay for the same slot at the same time.
  const c = await pool.connect();
  try {
    const lock = await c.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [refundId]);
    if (!lock.rows[0].ok) return;
    const r = (await c.query(
      `SELECT r.*, o.razorpay_payment_id FROM refunds r JOIN orders o ON o.id = r.order_id WHERE r.id=$1`, [refundId],
    )).rows[0];
    if (!r || r.status !== 'pending') return;
    try {
      // If an earlier attempt reached Razorpay but crashed before saving, adopt that refund.
      const existing = (await razorpay.listRefunds(r.razorpay_payment_id)).find((x) => (r.slot_id ? x.notes?.slotId === r.slot_id : x.notes?.requestId === r.detail_request_id));
      const notes: Record<string, string> = r.slot_id ? { slotId: r.slot_id, refundId: r.id } : { requestId: r.detail_request_id, refundId: r.id };
      const refund = existing ?? (await razorpay.refund(r.razorpay_payment_id, r.amount_paise, notes, `rf-${r.id.slice(0, 30)}`));
      await c.query('BEGIN');
      await c.query(
        `UPDATE refunds SET status='processed', razorpay_refund_id=$2, attempts=attempts+1, processed_at=now(), last_error=NULL WHERE id=$1`,
        [r.id, refund.id],
      );
      if (r.slot_id) await c.query(`UPDATE slots SET outcome='refunded' WHERE id=$1`, [r.slot_id]);
      if (r.detail_request_id) await c.query(`UPDATE detail_requests SET hold_status='refunded' WHERE id=$1`, [r.detail_request_id]);
      await c.query(
        `INSERT INTO ledger_entries(company_id, kind, amount_paise, order_id, refund_id, note)
         VALUES ($1,'refund',$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
        [r.company_id, -r.amount_paise, r.order_id, r.id, r.reason ?? 'Developer not hired within the month'],
      );
      await c.query('COMMIT');
      if (r.slot_id) await emailRefund(r.id);
      else await emailUnlockRefund(r.id);
    } catch (e: any) {
      await c.query('ROLLBACK').catch(() => undefined);
      await c.query(`UPDATE refunds SET attempts=attempts+1, last_error=$2, status = CASE WHEN attempts+1 >= 8 THEN 'failed' ELSE status END WHERE id=$1`, [r.id, String(e?.message ?? e).slice(0, 500)]);
    }
  } finally {
    await c.query('SELECT pg_advisory_unlock(hashtext($1))', [refundId]).catch(() => undefined);
    c.release();
  }
}

async function emailRefund(refundId: string) {
  const r = await one(
    `UPDATE refunds SET emailed_at = now() WHERE id=$1 AND emailed_at IS NULL
     RETURNING id, slot_id, company_id, amount_paise, percent`,
    [refundId],
  );
  if (!r) return;
  const info = await one(
    `SELECT s.starts_at, s.ends_at, d.name AS dev_name, u.name AS owner_name, u.email
       FROM slots s LEFT JOIN developers d ON d.id = s.developer_id
       JOIN companies c ON c.id = s.company_id JOIN users u ON u.id = c.owner_user_id
      WHERE s.id=$1`,
    [r.slot_id],
  );
  if (!info) return;
  const fmt = (d: Date) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  sendLater('refund_issued', info.email, {
    name: info.owner_name, developerName: info.dev_name ?? 'Your developer', startDate: fmt(info.starts_at), endDate: fmt(info.ends_at),
    percent: r.percent, amount: formatINR(r.amount_paise),
  });
}

async function emailUnlockRefund(refundId: string) {
  const r = await one(`UPDATE refunds SET emailed_at = now() WHERE id=$1 AND emailed_at IS NULL RETURNING detail_request_id, amount_paise, reason`, [refundId]);
  if (!r) return;
  const info = await one(
    `SELECT d.name AS dev_name, u.name AS owner_name, u.email FROM detail_requests dr JOIN developers d ON d.id=dr.developer_id
       JOIN companies c ON c.id=dr.company_id JOIN users u ON u.id=c.owner_user_id WHERE dr.id=$1`,
    [r.detail_request_id],
  );
  if (info) sendLater('unlock_refunded', info.email, { name: info.owner_name, developerName: info.dev_name, amount: formatINR(r.amount_paise), reason: r.reason ?? '' });
}

/** Webhook: refund status updates from Razorpay. */
export async function applyRefundWebhook(refundEntity: { id: string; status: string; notes?: Record<string, string> }) {
  if (!refundEntity?.notes?.refundId) return;
  if (refundEntity.status === 'processed') {
    await q(`UPDATE refunds SET razorpay_refund_id = COALESCE(razorpay_refund_id, $2) WHERE id=$1`, [refundEntity.notes.refundId, refundEntity.id]);
  } else if (refundEntity.status === 'failed') {
    await q(`UPDATE refunds SET status='failed', last_error='Razorpay reported the refund as failed' WHERE id=$1`, [refundEntity.notes.refundId]);
    await q(`UPDATE slots SET outcome='refund_failed' WHERE id=(SELECT slot_id FROM refunds WHERE id=$1)`, [refundEntity.notes.refundId]);
    await q(`UPDATE detail_requests SET hold_status='refund_pending' WHERE id=(SELECT detail_request_id FROM refunds WHERE id=$1)`, [refundEntity.notes.refundId]);
  }
}
