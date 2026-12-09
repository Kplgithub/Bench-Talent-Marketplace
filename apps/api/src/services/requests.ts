import { one, q } from '../lib/db';
import { badRequest, notFound } from '../lib/errors';
import { sendLater } from '../lib/email';
import { config } from '../config';
import { activateSlot } from './billing';

/** Developer ids whose company this client may see (the company approved the request). */
export async function revealedDevelopers(clientUserId: string): Promise<Set<string>> {
  const rows = await q(`SELECT developer_id FROM detail_requests WHERE client_user_id=$1 AND status='approved'`, [clientUserId]);
  return new Set(rows.map((r) => r.developer_id as string));
}

export async function requestStatus(clientUserId: string, developerId: string): Promise<'none' | 'pending' | 'approved' | 'declined'> {
  const r = await one('SELECT status FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2', [clientUserId, developerId]);
  return (r?.status as any) ?? 'none';
}

/** Shortlisting sends the request. Asking again after a decline is not possible, so a company is not nagged. */
export async function sendDetailRequest(clientUserId: string, developerId: string) {
  const d = await one(`SELECT d.id, d.name, d.company_id FROM developers d WHERE d.id=$1 AND d.status='listed'`, [developerId]);
  if (!d) throw notFound('This developer is not available.');
  const r = await one(
    `INSERT INTO detail_requests(client_user_id, developer_id, company_id) VALUES ($1,$2,$3) ON CONFLICT (client_user_id, developer_id) DO NOTHING RETURNING id`,
    [clientUserId, developerId, d.company_id],
  );
  if (r) {
    const [owner, client] = await Promise.all([
      one('SELECT u.name, u.email, c.name AS company_name FROM companies c JOIN users u ON u.id=c.owner_user_id WHERE c.id=$1', [d.company_id]),
      one('SELECT u.name, cl.company_name FROM users u LEFT JOIN clients cl ON cl.user_id=u.id WHERE u.id=$1', [clientUserId]),
    ]);
    if (owner) sendLater('details_requested', owner.email, { name: owner.name, clientName: client?.name ?? 'A client', clientCompany: client?.company_name ?? 'their company', developerName: d.name, requestsUrl: `${config.publicSiteUrl}/company/requests` });
  }
}

export async function cancelDetailRequest(clientUserId: string, developerId: string) {
  await q(`DELETE FROM detail_requests WHERE client_user_id=$1 AND developer_id=$2 AND status='pending'`, [clientUserId, developerId]);
}

export async function listForCompany(companyId: string) {
  const rows = await q(
    `SELECT r.id, r.status, r.created_at, r.decided_at, d.id AS developer_id, d.name AS developer_name, d.role_title, u.name AS client_name, cl.company_name AS client_company,
            EXISTS (SELECT 1 FROM slots s WHERE s.developer_id=d.id AND s.status='active') AS paid
       FROM detail_requests r JOIN developers d ON d.id=r.developer_id JOIN users u ON u.id=r.client_user_id LEFT JOIN clients cl ON cl.user_id=u.id
      WHERE r.company_id=$1 ORDER BY (r.status='pending') DESC, r.created_at DESC LIMIT 200`,
    [companyId],
  );
  return rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, decidedAt: r.decided_at, developerId: r.developer_id, developerName: r.developer_name, roleTitle: r.role_title, clientName: r.client_name, clientCompany: r.client_company, paid: r.paid }));
}

/** Approving needs the developer's month to be paid. If the company has no free slot this throws 402 'payment_required'. */
export async function decide(companyId: string, requestId: string, decision: 'approve' | 'decline') {
  const r = await one(`SELECT r.*, d.name AS developer_name FROM detail_requests r JOIN developers d ON d.id=r.developer_id WHERE r.id=$1 AND r.company_id=$2`, [requestId, companyId]);
  if (!r) throw notFound('Request not found.');
  if (r.status !== 'pending') throw badRequest('This request was already answered.');
  if (decision === 'approve') await activateSlot(companyId, r.developer_id);
  await q(`UPDATE detail_requests SET status=$2, decided_at=now() WHERE id=$1`, [requestId, decision === 'approve' ? 'approved' : 'declined']);
  const [client, co] = await Promise.all([
    one('SELECT name, email FROM users WHERE id=$1', [r.client_user_id]),
    one('SELECT name FROM companies WHERE id=$1', [companyId]),
  ]);
  if (client) {
    sendLater(decision === 'approve' ? 'details_approved' : 'details_declined', client.email, { name: client.name, developerName: r.developer_name, companyName: decision === 'approve' ? co?.name ?? '' : '', shortlistUrl: `${config.publicSiteUrl}/client/shortlist` });
  }
}
