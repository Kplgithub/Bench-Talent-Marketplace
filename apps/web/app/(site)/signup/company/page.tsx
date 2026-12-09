import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
import { Suspense } from 'react';
import { CompanySignupForm } from '@/components/auth-forms';

// Private page: kept out of search results, links on it are still followed.
export const metadata: Metadata = privateMetadata('Company sign up');

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><CompanySignupForm /></Suspense>
    </div>
  );
}
