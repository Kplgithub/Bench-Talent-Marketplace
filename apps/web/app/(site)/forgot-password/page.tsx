import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
import { Suspense } from 'react';
import { ForgotPasswordForm } from '@/components/auth-forms';

// Private page: kept out of search results, links on it are still followed.
export const metadata: Metadata = privateMetadata('Forgot password');

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><ForgotPasswordForm /></Suspense>
    </div>
  );
}
