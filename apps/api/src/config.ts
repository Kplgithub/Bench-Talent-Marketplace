import 'dotenv/config';
import { BRAND_NAME } from '@benchhire/shared';

function env(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v === undefined || v === '') {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing env var ${name}`);
  }
  return v;
}

const isProd = process.env.NODE_ENV === 'production';

export const config = {
  isProd,
  brandName: BRAND_NAME,
  port: Number(env('API_PORT', '4000')),
  databaseUrl: env('DATABASE_URL', 'postgres://bench:bench@localhost:5432/benchhire'),
  jwtSecret: isProd ? env('JWT_SECRET') : env('JWT_SECRET', 'dev-only-secret-change-me'),
  cookieName: 'bh_session',
  /** Admin session lives in its own host-only cookie on the admin address, never shared with the website. */
  adminCookieName: 'bh_admin',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  /** Secure cookies need HTTPS. Default on in production; set COOKIE_SECURE=false while a server runs on plain http. */
  cookieSecure: env('COOKIE_SECURE', isProd ? 'true' : 'false') === 'true',
  publicSiteUrl: env('PUBLIC_SITE_URL', 'http://localhost:3000'),
  /** Where admin links in alert emails point. Set it when the admin panel has its own address. */
  adminSiteUrl: env('ADMIN_SITE_URL', env('PUBLIC_SITE_URL', 'http://localhost:3000')),
  corsOrigins: env('CORS_ORIGINS', 'http://localhost:3000').split(',').map((s) => s.trim()),
  mail: {
    from: env('MAIL_FROM', `${BRAND_NAME} <no-reply@example.com>`),
    smtpUrl: process.env.SMTP_URL || '',
  },
  storage: {
    bucket: process.env.S3_BUCKET || '',
    region: process.env.S3_REGION || 'ap-south-1',
    endpoint: process.env.S3_ENDPOINT || undefined,
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    localDir: env('LOCAL_STORAGE_DIR', './storage'),
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  peid: {
    baseUrl: process.env.PEID_API_BASE_URL || '',
    apiKey: process.env.PEID_API_KEY || '',
    completeUrl: env('PEID_COMPLETE_URL', 'https://peid.in/complete'),
  },
  chatEmailThrottleMinutes: Number(env('CHAT_EMAIL_THROTTLE_MINUTES', '15')),
  runJobs: env('RUN_JOBS', 'true') === 'true',
  /** Optional free city database (DB-IP "IP to City Lite", .mmdb). Without it, visitor cities show as Unknown. */
  geoipDbPath: process.env.GEOIP_DB_PATH || '',
};

export const paymentsMockMode = !config.razorpay.keyId || !config.razorpay.keySecret;
if (config.isProd && paymentsMockMode) {
  // eslint-disable-next-line no-console
  console.warn('[config] Razorpay keys are missing; payments run in mock mode.');
}
