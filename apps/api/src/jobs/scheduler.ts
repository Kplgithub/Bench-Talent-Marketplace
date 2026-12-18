import cron from 'node-cron';
import { processDueSlots } from '../services/billing';
import { publishDuePosts } from '../services/blog';
import { sendSearchAlerts } from '../services/alerts';
import { sendRequirementAlerts } from '../services/leads';
import { sendHireCheckins } from '../services/checkin';

/**
 * Background jobs. The refund job is safe to run as often as you like: every slot is
 * closed exactly once, every refund is created once per slot, and Razorpay calls are
 * de-duplicated by slot id. Run `npm run jobs -w @benchhire/api` to run it once by hand.
 */
export function startJobs() {
  cron.schedule('*/15 * * * *', async () => {
    try {
      const r = await processDueSlots();
      if (r.closed || r.refundsTried) console.log(`[jobs] slots closed=${r.closed} refunds tried=${r.refundsTried}`);
    } catch (e) {
      console.error('[jobs] processDueSlots failed', e);
    }
  });
  cron.schedule('*/5 * * * *', async () => {
    try { await publishDuePosts(); } catch (e) { console.error('[jobs] publishDuePosts failed', e); }
  });
  cron.schedule('0 9 * * *', async () => {
    try {
      const r = await sendSearchAlerts();
      if (r.sent) console.log(`[jobs] search alerts sent=${r.sent}`);
    } catch (e) { console.error('[jobs] sendSearchAlerts failed', e); }
  });
  cron.schedule('*/10 * * * *', async () => {
    try {
      const r = await sendRequirementAlerts();
      if (r.sent) console.log(`[jobs] requirement alerts sent=${r.sent}`);
    } catch (e) { console.error('[jobs] sendRequirementAlerts failed', e); }
  });
  console.log('[jobs] requirement alerts every 10 minutes');
  cron.schedule('0 10 * * *', async () => {
    try {
      const r = await sendHireCheckins();
      if (r.sent || r.skipped) console.log(`[jobs] 30-day hire check-ins sent=${r.sent} skipped=${r.skipped}`);
    } catch (e) { console.error('[jobs] sendHireCheckins failed', e); }
  });
  console.log('[jobs] refund job every 15 minutes, scheduled posts every 5 minutes, search alerts daily at 09:00, hire check-ins daily at 10:00');
}
