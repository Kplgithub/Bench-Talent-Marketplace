import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getSiteInfo } from '@/lib/api';
import { AdminLoginForm } from './form';
import '../admin/admin.css';

export const metadata: Metadata = { title: 'Admin sign in', robots: { index: false, follow: false } };
// Rendered on each visit: it reads the site name from the API, which is not running during the build.
export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const info = await getSiteInfo();
  return (
    <main className="adm-login" id="main">
      <div className="adm-login-card">
        <div className="adm-login-brand"><span className="adm-login-name">{info.site.siteName}</span><span className="adm-tag">Admin</span></div>
        <Suspense><AdminLoginForm /></Suspense>
      </div>
    </main>
  );
}
