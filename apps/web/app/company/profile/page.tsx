import { api } from '@/lib/api';
import { CompanyProfileForm } from './form';
import { VerificationBox } from './verification';

export default async function CompanyProfilePage() {
  const [me, skills] = await Promise.all([api<any>('/api/company/me'), api<{ id: number; name: string }[]>('/api/company/skills')]);
  return (
    <>
      <div className="page-head"><div><h1>Company profile</h1><p>What clients see on your company page. Phone, email and LinkedIn are never shown to them.</p></div></div>
      <VerificationBox verification={me.company.verification} verified={me.company.verified} />
      <CompanyProfileForm company={me.company} skills={skills.map((s) => s.name)} />
    </>
  );
}
