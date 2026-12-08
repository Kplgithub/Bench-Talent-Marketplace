import cron from 'node-cron';
import { processDueSlots } from '../services/billing';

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
  console.log('[jobs] refund job scheduled every 15 minutes');
}
