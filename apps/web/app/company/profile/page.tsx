import { roleBlock } from '@/components/company-role';
import { api } from '@/lib/api';
import { CompanyProfileForm } from './form';
import { VerificationBox } from './verification';

export default async function CompanyProfilePage() {
  const blocked = await roleBlock('profile');
  if (blocked) return blocked;
  const [me, skills, billing] = await Promise.all([api<any>('/api/company/me'), api<{ id: number; name: string }[]>('/api/company/skills'), api<any>('/api/company/billing')]);
  return (
    <>
      <div className="page-head"><div><h1>Company profile</h1><p>What clients see on your company page. Phone, email and LinkedIn are never shown to them.</p></div></div>
      <VerificationBox verification={me.company.verification} verified={me.company.verified} pricePaise={billing.verificationPricePaise ?? 0} />
      <CompanyProfileForm company={me.company} skills={skills.map((s) => s.name)} />
    </>
  );
}
