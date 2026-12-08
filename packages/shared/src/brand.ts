/**
 * The product name lives here and only here. Rename the product by changing
 * BRAND_NAME (or by setting the BRAND_NAME / NEXT_PUBLIC_BRAND_NAME env var).
 */
export const BRAND_NAME: string =
  (typeof process !== 'undefined' && (process.env.NEXT_PUBLIC_BRAND_NAME || process.env.BRAND_NAME)) || 'BenchHire';
