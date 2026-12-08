import { api } from '@/lib/api';
import { ClientSettingsForm, PasswordForm } from '@/components/settings-forms';

export default async function ClientSettingsPage() {
  const me = await api<any>('/api/client/me');
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Your details are never shown to companies.</p></div></div>
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <ClientSettingsForm profile={me.profile} />
        <PasswordForm />
      </div>
    </>
  );
}
