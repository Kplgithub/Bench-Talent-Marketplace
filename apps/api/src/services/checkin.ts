import { config } from '../config';
import { q, tx } from '../lib/db';
import { sendTemplate } from '../lib/email';

/** Days after the hire when the client gets the check-in. */
export const CHECKIN_DAYS = 30;

/**
 * 30-day hire check-in. For every client hire that is at least 30 days old and has not had its check-in yet:
 * opens a review request for the client (shown on My reviews and the client dashboard) and emails a review link.
 * Skipped when the client already reviewed the company or already answered/dismissed a request for this developer.
 * Safe to run as often as you like: each hire is checked in once (detail_requests.checkin_sent_at).
 * The review itself is saved as pending and goes live only after the admin approves it, like every review.
 */
export async function sendHireCheckins(): Promise<{ sent: number; skipped: number }> {
  const due = await q<{ id: string }>(
    `SELECT id FROM detail_requests
      WHERE outcome='hired' AND checkin_sent_at IS NULL AND outcome_at <= now() - make_interval(days => $1)
      ORDER BY outcome_at LIMIT 500`,
    [CHECKIN_DAYS],
  );
  let sent = 0;
  let skipped = 0;
  for (const { id } of due) {
    const mail = await tx(async (c) => {
      // Lock the hire so two runs at the same time never send twice.
      const r = (await c.query(
        `SELECT dr.id, dr.client_user_id, dr.developer_id, dr.company_id, d.name AS developer_name, co.name AS company_name,
                u.name AS client_name, u.email AS client_email,
                (SELECT t.id FROM threads t WHERE t.client_user_id=dr.client_user_id AND t.developer_id=dr.developer_id ORDER BY t.created_at DESC LIMIT 1) AS thread_id
           FROM detail_requests dr
           JOIN developers d ON d.id=dr.developer_id
           JOIN companies co ON co.id=dr.company_id
           JOIN users u ON u.id=dr.client_user_id
          WHERE dr.id=$1 AND dr.checkin_sent_at IS NULL
          FOR UPDATE OF dr SKIP LOCKED`,
        [id],
      )).rows[0];
      if (!r) return null;
      await c.query(`UPDATE detail_requests SET checkin_sent_at=now() WHERE id=$1`, [r.id]);
      const reviewed = (await c.query(`SELECT 1 FROM reviews WHERE company_id=$1 AND client_user_id=$2 AND status<>'removed'`, [r.company_id, r.client_user_id])).rowCount;
      if (reviewed) return { skip: true as const };
      const inserted = (await c.query(
        `INSERT INTO review_requests(company_id, client_user_id, developer_id, thread_id, kind) VALUES ($1,$2,$3,$4,'checkin')
         ON CONFLICT (company_id, client_user_id, developer_id) DO NOTHING RETURNING id`,
        [r.company_id, r.client_user_id, r.developer_id, r.thread_id],
      )).rows[0];
      if (!inserted) {
        // The company already asked. Still open: remind the client with the check-in. Answered or dismissed: leave it.
        const existing = (await c.query(`SELECT status FROM review_requests WHERE company_id=$1 AND client_user_id=$2 AND developer_id=$3`, [r.company_id, r.client_user_id, r.developer_id])).rows[0];
        if (existing?.status !== 'open') return { skip: true as const };
      }
      return { skip: false as const, r };
    });
    if (!mail) continue;
    if (mail.skip) { skipped++; continue; }
    const { r } = mail;
    await sendTemplate('hire_checkin', r.client_email, {
      name: r.client_name, developerName: r.developer_name, companyName: r.company_name, days: CHECKIN_DAYS,
      reviewUrl: `${config.publicSiteUrl}/client/reviews`,
    }).catch((e) => console.error('[checkin] email failed', e));
    sent++;
  }
  return { sent, skipped };
}

