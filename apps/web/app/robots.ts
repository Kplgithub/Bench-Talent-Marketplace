import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/brand';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/client', '/company', '/admin', '/developers/', '/signup', '/forgot-password', '/reset-password', '/post-requirement', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
