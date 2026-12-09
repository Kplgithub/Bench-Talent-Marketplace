import { notFound } from 'next/navigation';

/** Pricing is hidden for now; the page is switched off and kept out of the sitemap. */
export const metadata = { robots: { index: false, follow: false } };

export default function PricingPage() {
  notFound();
}
