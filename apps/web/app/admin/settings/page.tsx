import { api } from '@/lib/api';
import { SiteSettingsForm } from './form';

export default async function AdminSettings() {
  const d = await api<any>('/api/admin/settings');
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Site name, contact details and social links shown in the header, footer and emails.</p></div></div>
      <SiteSettingsForm site={d.site} />
    </>
  );
}
