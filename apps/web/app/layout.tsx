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
  openGraph: { siteName: BRAND, type: 'website', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${source.variable}`}>
      <body>{children}</body>
    </html>
  );
}
