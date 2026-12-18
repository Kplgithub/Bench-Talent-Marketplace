import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';
import { config } from '../config';
import { notifyCompany, notifyUser } from './notifications';

/** Developer ids whose company this client may see (the company approved the request). */
export async function revealedDevelopers(clientUserId: string): Promise<Set<string>> {
  const rows = await q(`SELECT developer_id FROM detail_requests WHERE client_user_id=$1 AND status='approved'`, [clientUserId]);
  return new Set(rows.map((r) => r.developer_id as string));
}

export async function requestStatus(clientUserId: string, developerId: string): Promise<'none' | 'pending' | 'approved' | 'declined'> {
  const r = await one('SELECT status FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2', [clientUserId, developerId]);
  return (r?.status as any) ?? 'none';
}

/** Shortlisting tells the company (by email) that its developer was shortlisted. The client's details stay hidden. */
export async function sendDetailRequest(clientUserId: string, developerId: string) {
  const d = await one(`SELECT d.id, d.name, d.company_id FROM developers d WHERE d.id=$1 AND d.status='listed'`, [developerId]);
  if (!d) throw notFound('This developer is not available.');
  const r = await one(
    `INSERT INTO detail_requests(client_user_id, developer_id, company_id) VALUES ($1,$2,$3) ON CONFLICT (client_user_id, developer_id) DO NOTHING RETURNING id`,
    [clientUserId, developerId, d.company_id],
  );
  if (r) {
    const owner = await one('SELECT u.name, u.email FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [d.company_id]);
    if (owner) sendLater('details_requested', owner.email, { name: owner.name, developerName: d.name, requestsUrl: `${config.publicSiteUrl}/company/requests/${r.id}` });
    notifyCompany(d.company_id, { kind: 'shortlist_new', title: `${d.name} was shortlisted`, body: 'A client wants to talk. Open the shortlist to reply.', url: `/company/requests/${r.id}` });
  }
}

export async function cancelDetailRequest(clientUserId: string, developerId: string) {
  await q(`DELETE FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='pending'`, [clientUserId, developerId]);
}

/** The company sees who was shortlisted, but not who the client is until it has paid to open the chat. */
export async function listForCompany(companyId: string) {
  const rows = await q(
    `SELECT r.id, r.status, r.created_at, r.decided_at, r.unlocked_at, r.hold_status, r.amount_paise, r.outcome, r.outcome_at,
            d.id AS developer_id, d.name AS developer_name, d.role_title, d.status AS developer_status, u.name AS client_name, cl.company_name AS client_company, t.id AS thread_id
       FROM detail_requests r JOIN developers d ON d.id=r.developer_id JOIN users u ON u.id=r.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
       LEFT JOIN threads t ON t.client_user_id=r.client_user_id AND t.developer_id=r.developer_id
      WHERE r.company_id=$1 ORDER BY (r.status='pending') DESC, r.created_at DESC LIMIT 200`,
    [companyId],
  );
  return rows.map((r) => {
    const open = r.status === 'approved';
    return {
      id: r.id, status: r.status, createdAt: r.created_at, decidedAt: r.decided_at, unlockedAt: r.unlocked_at,
      holdStatus: r.hold_status, amountPaise: r.amount_paise, outcome: r.outcome, outcomeAt: r.outcome_at,
      developerId: r.developer_id, developerName: r.developer_name, roleTitle: r.role_title, developerStatus: r.developer_status,
      clientName: open ? r.client_name : null, clientCompany: open ? r.client_company : null, threadId: open ? r.thread_id : null,
    };
  });
}

export async function getForCompany(companyId: string, requestId: string) {
  const all = await listForCompany(companyId);
  const r = all.find((x) => x.id === requestId);
  if (!r) throw notFound('Shortlist not found.');
  return r;
}

/** The company can decline a shortlist without paying. Opening the chat is done by paying (see unlock.ts). */
export async function decline(companyId: string, requestId: string) {
  const r = await one(`SELECT r.*, d.name AS developer_name FROM detail_requests r JOIN developers d ON d.id=r.developer_id WHERE r.id=$1 AND r.company_id=$2`, [requestId, companyId]);
  if (!r) throw notFound('Shortlist not found.');
  if (r.status !== 'pending') throw badRequest('This shortlist was already answered.');
  await q(`UPDATE detail_requests SET status='declined', decided_at=now() WHERE id=$1`, [requestId]);
  const client = await one('SELECT name, email FROM users WHERE id=$1', [r.client_user_id]);
  if (client) sendLater('details_declined', client.email, { name: client.name, developerName: r.developer_name, shortlistUrl: `${config.publicSiteUrl}/client/shortlist` });
  notifyUser(r.client_user_id, { kind: 'shortlist_declined', title: `${r.developer_name} is not available`, body: 'The company could not take this request. Other developers are waiting in search.', url: '/client/shortlist' });
}
