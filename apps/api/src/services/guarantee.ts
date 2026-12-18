import type { PoolClient } from 'pg';
import { GUARANTEE, REPLACEMENT_REASONS, type ReplacementReason } from '@benchhire/shared';
import { config } from '../config';
import { one, q, tx } from '../lib/db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';

/**
 * 48-hour replacement guarantee.
 *
 * 1. A client who hired through the platform can ask for a replacement within GUARANTEE.windowDays of the hire.
 * 2. The company has GUARANTEE.replyHours to offer a developer from its bench. That opens the chat at once,
 *    with no shortlist payment for the company, and hiring the replacement has no hiring fee for the client.
 * 3. No offer in time: the client's next hire on the platform, from any company, has no hiring fee.
 * Refunds of held shortlist payments are not touched by any of this.
 */

const HOUR = 3600 * 1000;
export const deadlineOf = (createdAt: string | Date) => new Date(new Date(createdAt).getTime() + GUARANTEE.replyHours * HOUR);
const expired = (createdAt: string | Date) => deadlineOf(createdAt).getTime() <= Date.now();
/** "20 Dec 2026, 7:09 pm IST": shown in chat notes and emails. */
const readable = (d: Date) => `${d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })} IST`;

export function claimView(c: any) {
  if (!c) return null;
  const late = c.status === 'open' && expired(c.created_at);
  return {
    id: c.id,
    status: (late ? 'expired' : c.status) as 'open' | 'offered' | 'hired' | 'credit_used' | 'expired',
    reason: c.reason as ReplacementReason,
    reasonLabel: REPLACEMENT_REASONS[c.reason as ReplacementReason] ?? c.reason,
    note: c.note ?? null,
    createdAt: c.created_at,
    deadline: deadlineOf(c.created_at).toISOString(),
    replacementDeveloperId: c.replacement_developer_id ?? null,
    replacementDeveloperName: c.replacement_name ?? null,
    replacementThreadId: c.replacement_thread_id ?? null,
  };
}

const CLAIM_SQL = `SELECT x.*, rd.name AS replacement_name, rt.id AS replacement_thread_id
  FROM replacement_requests x LEFT JOIN developers rd ON rd.id=x.replacement_developer_id
  LEFT JOIN threads rt ON rt.client_user_id=x.client_user_id AND rt.developer_id=x.replacement_developer_id`;

/** For the chat bar: until when the client can claim, and the claim if there is one. */
export async function guaranteeForDeal(clientUserId: string, developerId: string) {
  const r = await one(`SELECT id, outcome, outcome_at FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2`, [clientUserId, developerId]);
  if (!r || r.outcome !== 'hired' || !r.outcome_at) return null;
  const until = new Date(new Date(r.outcome_at).getTime() + GUARANTEE.windowDays * 24 * HOUR);
  const claim = await one(`${CLAIM_SQL} WHERE x.detail_request_id=$1`, [r.id]);
  return { until: until.toISOString(), canClaim: !claim && until.getTime() > Date.now(), claim: claimView(claim) };
}

/** Client: ask for a replacement of a developer hired through the platform. */
export async function askReplacement(clientUserId: string, developerId: string, reason: ReplacementReason, note?: string) {
  const r = await one(`SELECT * FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2`, [clientUserId, developerId]);
  if (!r || r.outcome !== 'hired') throw forbidden('The replacement guarantee covers developers you hired through the platform.');
  if (new Date(r.outcome_at).getTime() + GUARANTEE.windowDays * 24 * HOUR < Date.now()) {
    throw badRequest(`The replacement guarantee lasts ${GUARANTEE.windowDays} days from the hire, and that time has passed.`);
  }
  const claim = await one(
    `INSERT INTO replacement_requests(detail_request_id, client_user_id, company_id, developer_id, reason, note)
     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (detail_request_id) DO NOTHING RETURNING *`,
    [r.id, clientUserId, r.company_id, developerId, reason, note || null],
  );
  if (!claim) throw badRequest('You have already asked for a replacement for this developer.');
  const info = await one(
    `SELECT d.name AS developer_name, ou.name AS owner_name, ou.email AS owner_email FROM developers d JOIN companies c ON c.id=d.company_id JOIN users ou ON ou.id=c.owner_user_id WHERE d.id=$1`,
    [developerId],
  );
  const deadline = deadlineOf(claim.created_at);
  if (info) {
    sendLater('replacement_requested', info.owner_email, {
      name: info.owner_name, developerName: info.developer_name, hours: GUARANTEE.replyHours,
      reason: REPLACEMENT_REASONS[reason], note: note ? `Client's note: ${note}` : '',
      deadline: readable(deadline), requestsUrl: `${config.publicSiteUrl}/company/requests`,
    });
  }
  await notice(clientUserId, developerId, `The client asked for a replacement under the ${GUARANTEE.replyHours}-hour guarantee. The company has until ${readable(deadline)} to offer one.`);
  return claimView(claim);
}

/** Company: its replacement claims, newest first, and the developers it can offer. */
export async function companyReplacements(companyId: string) {
  const rows = await q(
    `${CLAIM_SQL.replace('SELECT x.*', 'SELECT x.*, d.name AS developer_name, d.role_title, d.skills AS dev_skills')}
       JOIN developers d ON d.id=x.developer_id WHERE x.company_id=$1 ORDER BY x.created_at DESC LIMIT 100`,
    [companyId],
  );
  const bench = await q(`SELECT id, name, role_title FROM developers WHERE company_id=$1 AND status='listed' ORDER BY name LIMIT 300`, [companyId]);
  return {
    claims: rows.map((r) => ({ ...claimView(r)!, developerId: r.developer_id, developerName: r.developer_name, roleTitle: r.role_title, skills: (r.dev_skills ?? []).map((s: any) => s.name) })),
    bench: bench.map((b) => ({ id: b.id, name: b.name, roleTitle: b.role_title })),
  };
}

/** Company: offer a developer from its bench as the replacement. Opens the chat with no shortlist payment. */
export async function offerReplacement(companyId: string, claimId: string, replacementDeveloperId: string) {
  const claim = await one(`SELECT * FROM replacement_requests WHERE id=$1 AND company_id=$2`, [claimId, companyId]);
  if (!claim) throw notFound('Replacement request not found.');
  if (claim.status !== 'open') throw badRequest('A replacement has already been offered for this request.');
  if (expired(claim.created_at)) throw badRequest(`The ${GUARANTEE.replyHours} hours to offer a replacement have passed.`);
  if (replacementDeveloperId === claim.developer_id) throw badRequest('Pick a different developer from your bench.');
  const dev = await one(`SELECT id, name FROM developers WHERE id=$1 AND company_id=$2 AND status='listed'`, [replacementDeveloperId, companyId]);
  if (!dev) throw badRequest('Pick a developer who is listed on your bench.');
  const existing = await one(`SELECT * FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2`, [claim.client_user_id, dev.id]);
  if (existing && (existing.outcome || existing.status === 'declined')) throw badRequest('This client has already decided on that developer. Pick another one.');

  const threadId = await tx(async (c: PoolClient) => {
    const upd = await c.query(`UPDATE replacement_requests SET status='offered', replacement_developer_id=$2, offered_at=now() WHERE id=$1 AND status='open'`, [claim.id, dev.id]);
    if (!upd.rowCount) throw badRequest('A replacement has already been offered for this request.');
    await c.query(`INSERT INTO shortlists(client_user_id, developer_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [claim.client_user_id, dev.id]);
    if (existing) {
      // An open chat stays as it is (and any held amount stays held); a waiting shortlist opens without a payment.
      await c.query(
        `UPDATE detail_requests SET replacement_id=$2, status='approved', decided_at=COALESCE(decided_at, now()), unlocked_at=COALESCE(unlocked_at, now()) WHERE id=$1`,
        [existing.id, claim.id],
      );
    } else {
      await c.query(
        `INSERT INTO detail_requests(client_user_id, developer_id, company_id, status, decided_at, unlocked_at, hold_status, replacement_id)
         VALUES ($1,$2,$3,'approved',now(),now(),'none',$4)`,
        [claim.client_user_id, dev.id, companyId, claim.id],
      );
    }
    const t = await c.query(
      `INSERT INTO threads(client_user_id, company_id, developer_id) VALUES ($1,$2,$3)
       ON CONFLICT (client_user_id, developer_id) DO UPDATE SET status='active', closed_at=NULL, closed_by=NULL RETURNING id`,
      [claim.client_user_id, companyId, dev.id],
    );
    return t.rows[0].id as string;
  });

  const info = await one(
    `SELECT od.name AS original_name, c.name AS company_name, cu.name AS client_name, cu.email AS client_email
       FROM replacement_requests x JOIN developers od ON od.id=x.developer_id JOIN companies c ON c.id=x.company_id JOIN users cu ON cu.id=x.client_user_id WHERE x.id=$1`,
    [claim.id],
  );
  if (info) {
    sendLater('replacement_offered', info.client_email, { name: info.client_name, companyName: info.company_name, developerName: dev.name, originalName: info.original_name, threadUrl: `${config.publicSiteUrl}/client/chats/${threadId}` });
  }
  await notice(claim.client_user_id, claim.developer_id, `The company offered ${dev.name} as the replacement. Their chat is open, and hiring them has no hiring fee.`);
  await notice(claim.client_user_id, dev.id, `${dev.name} is offered as a replacement under the ${GUARANTEE.replyHours}-hour guarantee. Hiring through this chat has no hiring fee.`);
  return { threadId };
}

/**
 * Does this hire go without a hiring fee? Yes when the shortlist came from a replacement offer,
 * or when the client has a claim that the company did not answer in time (one free hire per claim).
 */
export async function hireWaiver(clientUserId: string, request: any): Promise<{ kind: 'replacement' | 'credit'; claimId: string } | null> {
  if (request.replacement_id) {
    const c = await one(`SELECT id FROM replacement_requests WHERE id=$1 AND status='offered'`, [request.replacement_id]);
    if (c) return { kind: 'replacement', claimId: c.id };
  }
  const late = await one(
    `SELECT id FROM replacement_requests WHERE client_user_id=$1 AND status='open' AND created_at <= now() - make_interval(hours => $2) ORDER BY created_at LIMIT 1`,
    [clientUserId, GUARANTEE.replyHours],
  );
  return late ? { kind: 'credit', claimId: late.id } : null;
}

/** Inside the hire transaction: closes the claim that paid for this hire. */
export async function useWaiver(c: PoolClient, waiver: { kind: 'replacement' | 'credit'; claimId: string }) {
  await c.query(
    `UPDATE replacement_requests SET status=$2, closed_at=now() WHERE id=$1 AND status=$3`,
    [waiver.claimId, waiver.kind === 'replacement' ? 'hired' : 'credit_used', waiver.kind === 'replacement' ? 'offered' : 'open'],
  );
}

/** Admin: every claim, newest first. */
export async function adminReplacements() {
  const rows = await q(
    `${CLAIM_SQL.replace('SELECT x.*', 'SELECT x.*, d.name AS developer_name, c.name AS company_name, c.id AS cid, cu.name AS client_name, cu.email AS client_email')}
       JOIN developers d ON d.id=x.developer_id JOIN companies c ON c.id=x.company_id JOIN users cu ON cu.id=x.client_user_id
      ORDER BY (x.status='open') DESC, x.created_at DESC LIMIT 300`,
  );
  return rows.map((r) => ({ ...claimView(r)!, developerId: r.developer_id, developerName: r.developer_name, companyId: r.cid, companyName: r.company_name, clientName: r.client_name, clientEmail: r.client_email }));
}

async function notice(clientUserId: string, developerId: string, body: string) {
  const t = await one('SELECT * FROM threads WHERE client_user_id=$1 AND developer_id=$2', [clientUserId, developerId]);
  if (!t) return;
  const { postNotice } = await import('./chat');
  await postNotice(t, clientUserId, body);
}
