import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/brand';

/**
 * Only the logged-in areas and the API are blocked. Login, sign up, password and
 * profile pages stay crawlable so search engines can read their noindex tag;
 * a blocked page that is linked from elsewhere can still show up in results.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/client', '/company', '/admin', '/post-requirement', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
