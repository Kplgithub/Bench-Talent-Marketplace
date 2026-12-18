import { one, q } from './db';

export interface BillingSettings {
  pricePerDeveloperPaise: number; // one price for every developer, per month
  refundPercent: number;          // refunded when a developer is not hired within the month
  listingDays: number;            // length of one slot
  maxSlotsPerPurchase: number;
  clientHireChargeEnabled: boolean; // client pays at hire time; amount 0 = hire without a charge
  clientHireChargePaise: number;
  unlockPricePaise?: number;        // company pays this to open the chat with a client who shortlisted its developer (held)
  currency: 'INR';
  gstPercent: number;
  featuredPricePaise: number;      // price of a featured listing (whole company moves up in search)
  featuredDays: number;
  verificationPricePaise?: number; // one-time charge for company verification; 0 = free
  screeningEnabled?: boolean;      // when OFF the screening button is hidden everywhere
  screeningPricePaise?: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  social: { linkedin?: string; twitter?: string; facebook?: string; instagram?: string; youtube?: string };
  logoUrl: string | null;
}

export const DEFAULT_BILLING: BillingSettings = {
  pricePerDeveloperPaise: 99900,
  refundPercent: 50,
  listingDays: 30,
  maxSlotsPerPurchase: 100,
  clientHireChargeEnabled: true,
  clientHireChargePaise: 499900,
  unlockPricePaise: 99900,
  currency: 'INR',
  gstPercent: 0,
  featuredPricePaise: 499900,
  featuredDays: 30,
  screeningEnabled: false,
  screeningPricePaise: 0,
  verificationPricePaise: 0,
};

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await one<{ value: any }>('SELECT value FROM settings WHERE key = $1', [key]);
  return r ? { ...fallback, ...r.value } : fallback;
}

export async function putSetting(key: string, value: unknown) {
  await q(
    `INSERT INTO settings(key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

export const getBilling = () => getSetting<BillingSettings>('billing', DEFAULT_BILLING);

/** Seller details printed on every GST invoice. Admin > Billing > Invoice details. */
export interface InvoiceSettings {
  legalName: string;   // empty = site name
  gstin: string;
  address: string;
  stateCode: string;   // GST state code; filled from the GSTIN when one is set
  sacCode: string;     // service code printed on each line
  email: string;
  note: string;        // small text at the bottom of the invoice
}

export const DEFAULT_INVOICE: InvoiceSettings = {
  legalName: '',
  gstin: '',
  address: '',
  stateCode: '',
  sacCode: '998599',
  email: '',
  note: 'This is a computer generated invoice and does not need a signature.',
};

export const getInvoiceSettings = () => getSetting<InvoiceSettings>('invoice', DEFAULT_INVOICE);
