import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/auth-forms';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

export default function Page() {
  return (
    <div className="container">
      <Suspense fallback={null}><LoginForm /></Suspense>
    </div>
  );
}
