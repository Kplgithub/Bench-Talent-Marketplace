import { api } from '@/lib/api';
import { LogoManager } from './manager';
import { BRAND } from '@/lib/brand';

export default async function AdminHomepageLogos() {
  const d = await api<any>('/api/admin/homepage-logos');
  return (
    <>
      <div className="page-head"><div><h1>Homepage logos</h1><p>Logos shown on the homepage under the heading below. Add only companies that are on {BRAND} or that have agreed to show their logo. When no logo is added here, the homepage shows the companies listed on {BRAND}.</p></div></div>
      <LogoManager heading={d.heading} defaultHeading={d.defaultHeading} logos={d.logos} />
    </>
  );
}
