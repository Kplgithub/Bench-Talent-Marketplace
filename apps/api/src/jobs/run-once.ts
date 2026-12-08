import { pool } from '../lib/db';
import { processDueSlots } from '../services/billing';

processDueSlots()
  .then((r) => { console.log(`Slots closed: ${r.closed}. Refunds tried: ${r.refundsTried}.`); return pool.end(); })
  .catch((e) => { console.error(e); process.exit(1); });
