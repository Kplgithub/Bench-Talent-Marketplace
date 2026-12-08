/** The product name comes from one config value (BRAND_NAME in .env). */
export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME || 'BenchHire';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
