import { companyRoleCan, COMPANY_ROLE_LABELS, normalizeCompanyRole, type CompanyArea } from '@benchhire/shared';
import { api } from '@/lib/api';

/** Returns a "not in your role" box when the signed-in team member's role does not include this part of the company area. */
export async function roleBlock(area: CompanyArea) {
  const me = await api<{ memberRole: string }>('/api/company/me');
  const role = normalizeCompanyRole(me.memberRole);
  if (companyRoleCan(role, area)) return null;
  return (
    <div className="card role-block">
      <h1 style={{ fontSize: '1.3rem' }}>Not part of your role</h1>
      <p className="muted" style={{ margin: 0 }}>Your team role is {COMPANY_ROLE_LABELS[role]}, which does not include this page. Ask your account owner if you need access.</p>
    </div>
  );
}
