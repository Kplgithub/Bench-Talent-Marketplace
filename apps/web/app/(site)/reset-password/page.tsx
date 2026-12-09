import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth-forms';

// Private page: kept out of search results, links on it are still followed.
export const metadata: Metadata = privateMetadata('Reset password');

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><ResetPasswordForm /></Suspense>
    </div>
  );
}
