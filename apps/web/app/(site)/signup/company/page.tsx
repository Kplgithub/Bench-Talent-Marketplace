import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CompanySignupForm } from '@/components/auth-forms';

export const metadata: Metadata = { title: 'Company sign up', robots: { index: false } };

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><CompanySignupForm /></Suspense>
    </div>
  );
}
