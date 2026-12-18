import { roleBlock } from '@/components/company-role';
import { api } from '@/lib/api';
import { TeamManager } from './manager';

export default async function TeamPage() {
  const blocked = await roleBlock('team');
  if (blocked) return blocked;
  const data = await api<any>('/api/company/team');
  return (
    <>
      <div className="page-head"><div><h1>Team members</h1><p>Give colleagues their own login and pick what they can do. Up to 10 people per company.</p></div></div>
      <TeamManager members={data.members} />
    </>
  );
}
