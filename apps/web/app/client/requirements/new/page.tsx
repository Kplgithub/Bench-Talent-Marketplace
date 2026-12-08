import { api } from '@/lib/api';
import { RequirementForm } from './form';

export default async function NewRequirementPage() {
  const skills = await api<{ name: string }[]>('/api/public/skills', { revalidate: 300 }).catch(() => []);
  return (
    <>
      <div className="page-head"><div><h1>Post a requirement</h1><p>Companies whose listed developers match these skills get an email and can send a proposal. Your contact details stay hidden.</p></div></div>
      <RequirementForm skillNames={skills.map((s) => s.name)} />
    </>
  );
}
