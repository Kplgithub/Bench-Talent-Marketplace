import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClientSignupForm } from '@/components/auth-forms';

export const metadata: Metadata = { title: 'Client sign up', robots: { index: false } };

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><ClientSignupForm /></Suspense>
    </div>
  );
}
