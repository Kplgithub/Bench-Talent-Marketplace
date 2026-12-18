import { pool } from '../lib/db';
import { processDueSlots } from '../services/billing';
import { sendHireCheckins } from '../services/checkin';

(async () => {
  const r = await processDueSlots();
  console.log(`Slots closed: ${r.closed}. Refunds tried: ${r.refundsTried}.`);
  const c = await sendHireCheckins();
  console.log(`30-day hire check-ins sent: ${c.sent}. Skipped: ${c.skipped}.`);
  await pool.end();
})().catch((e) => { console.error(e); process.exit(1); });
