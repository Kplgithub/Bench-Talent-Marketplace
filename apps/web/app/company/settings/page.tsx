import { PasswordForm } from '@/components/settings-forms';

export default function CompanySettingsPage() {
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p>Account security. Company details are edited under Company profile.</p></div></div>
      <div style={{ maxWidth: 480 }}><PasswordForm /></div>
    </>
  );
}
