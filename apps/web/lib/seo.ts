import type { Metadata } from 'next';
import { BRAND } from './brand';
import { seoFor } from './api';
import { absoluteUrl } from './schema';

/**
 * One place that builds a page's metadata: title, description, canonical,
 * Open Graph and Twitter card. Every public page calls this so none is missed.
 */
export interface PageSeo {
  /** Path of the page, e.g. "/hire/react". Used for the canonical URL and og:url. */
  path: string;
  title: string;
  description: string;
  /** true = do not add "| Brand" at the end of the title. */
  absoluteTitle?: boolean;
  image?: { url: string; width?: number; height?: number; alt?: string };
  /** noindex, follow (filtered or private pages). */
  noindex?: boolean;
  type?: 'website' | 'article';
  article?: { publishedTime?: string; modifiedTime?: string; authors?: string[]; tags?: string[] };
}

const DEFAULT_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: `${BRAND}: hire bench developers from approved IT companies` };

export function buildMetadata(p: PageSeo): Metadata {
  const url = absoluteUrl(p.path);
  const fullTitle = p.absoluteTitle ? p.title : `${p.title} | ${BRAND}`;
  const image = p.image ? { ...p.image, alt: p.image.alt ?? p.title } : DEFAULT_IMAGE;
  return {
    title: p.absoluteTitle ? { absolute: p.title } : p.title,
    description: p.description,
    alternates: { canonical: url },
    robots: p.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: p.type ?? 'website',
      siteName: BRAND,
      locale: 'en_IN',
      url,
      title: fullTitle,
      description: p.description,
      images: [image],
      ...(p.type === 'article' && p.article ? p.article : {}),
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description: p.description, images: [image.url] },
  };
}

/** Same as buildMetadata, but the title, description and noindex set in Admin > SEO win. */
export async function pageMetadata(p: PageSeo): Promise<Metadata> {
  const seo = await seoFor(p.path);
  return buildMetadata({
    ...p,
    title: seo?.title || p.title,
    description: seo?.description || p.description,
    noindex: p.noindex || !!seo?.noindex,
  });
}

/** Private pages: login, sign up, password reset, profiles behind login. */
export function privateMetadata(title: string): Metadata {
  return { title, robots: { index: false, follow: true } };
}

/**
 * Shorten text to a search-friendly description: as many whole sentences as fit,
 * otherwise cut at a word boundary.
 */
export function clip(text: string, max = 158): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  let out = '';
  for (const s of t.match(/[^.!?]+[.!?]+(\s|$)/g) ?? []) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim().length >= 70) return out.trim();
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '')}…`;
}
