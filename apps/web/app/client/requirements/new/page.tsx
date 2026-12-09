import { api } from '@/lib/api';
import { RequirementForm } from './form';

export default async function NewRequirementPage({ searchParams }: { searchParams: Promise<{ skill?: string; years?: string; engagement?: string }> }) {
  const sp = await searchParams;
  const initial = {
    skills: sp.skill ? [sp.skill.slice(0, 60)] : [],
    minYears: sp.years && !Number.isNaN(Number(sp.years)) ? Math.min(30, Math.max(0, Number(sp.years))) : 2,
    engagement: ['full-time', 'part-time', 'both'].includes(sp.engagement ?? '') ? sp.engagement! : 'full-time',
    title: sp.skill ? `${sp.skill.slice(0, 60)} developer` : '',
  };
  const skills = await api<{ name: string }[]>('/api/public/skills', { revalidate: 300 }).catch(() => []);
  return (
    <>
      <div className="page-head"><div><h1>Post a requirement</h1><p>Companies whose listed developers match these skills get an email and can send a proposal. Your contact details stay hidden.</p></div></div>
      <RequirementForm skillNames={skills.map((s) => s.name)} initial={initial} />
    </>
  );
}
