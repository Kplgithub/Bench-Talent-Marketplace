import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { TeamManager } from './manager';

export default async function TeamPage() {
  const data = await api<any>('/api/company/team');
  return (
    <>
      <div className="page-head"><div><h1>Team members</h1><p>Give colleagues their own login. Members can manage developers and reply to clients; only the owner handles billing and the team.</p></div></div>
      <TeamManager members={data.members} myRole={data.myRole} />
      <p className="tiny muted" style={{ marginTop: 12 }}>Up to 10 people per company. Invited members get an email with a link to set their password. Last login dates: {data.members.map((m: any) => `${m.name.split(' ')[0]} ${m.lastLoginAt ? formatDate(m.lastLoginAt) : 'never'}`).join(', ')}.</p>
    </>
  );
}
