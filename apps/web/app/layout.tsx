import type { Metadata } from 'next';
import { Fraunces, Source_Sans_3 } from 'next/font/google';
import './globals.css';
import { BRAND, SITE_URL } from '@/lib/brand';

const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-fraunces', display: 'swap' });
const source = Source_Sans_3({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-source', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND}: hire bench developers from IT companies`, template: `%s | ${BRAND}` },
  description: 'IT companies list the developers on their bench. Clients search by skill or job description, chat with the company and hire within days.',
  openGraph: { siteName: BRAND, type: 'website', locale: 'en_IN', images: [{ url: '/og.png', width: 1200, height: 630, alt: `${BRAND}: hire verified bench developers in days` }] },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-touch-icon.png' },
};

import { cookies } from 'next/headers';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get('bh_lang')?.value === 'hi' ? 'hi' : 'en';
  return (
    <html lang={lang} className={`${fraunces.variable} ${source.variable}`}>
      <body>{children}</body>
    </html>
  );
}
