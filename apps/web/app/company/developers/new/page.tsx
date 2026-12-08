import { api } from '@/lib/api';
import { DeveloperForm } from '../form';

export default async function NewDeveloperPage() {
  const [skills, me] = await Promise.all([api<{ id: number; name: string }[]>('/api/company/skills'), api<any>('/api/company/me')]);
  return (
    <>
      <div className="page-head"><div><h1>Add a developer</h1><p>Enter a PEID to fetch saved details, or fill the form by hand. Name, mobile and email stay private.</p></div></div>
      <DeveloperForm skillNames={skills.map((s) => s.name)} approved={me.company.status === 'approved'} />
    </>
  );
}
