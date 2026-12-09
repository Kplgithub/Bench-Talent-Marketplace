import { SITE_URL } from './brand';

export const absoluteUrl = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path}`);

/** Structured data (schema.org) helpers. Only describe what is on the page. */

export function faqLd(faq: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

/** Breadcrumb trail. Items without href are the current page. "Home" is added when missing. */
export function breadcrumbLd(items: { label: string; href?: string }[], currentPath?: string) {
  const list = items[0]?.href === '/' ? items : [{ label: 'Home', href: '/' }, ...items];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: list.map((it, i) => {
      const href = it.href ?? currentPath;
      return { '@type': 'ListItem', position: i + 1, name: it.label, ...(href ? { item: absoluteUrl(href) } : {}) };
    }),
  };
}
