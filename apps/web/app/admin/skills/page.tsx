import { api } from '@/lib/api';
import { SkillsManager } from './manager';

export default async function AdminSkills() {
  const d = await api<any>('/api/admin/skills');
  return (
    <>
      <div className="page-head"><div><h1>Skills & synonyms</h1><p>The dictionary used to match searches and job descriptions. Add synonyms so "ReactJS", "React.js" and "React" all mean the same skill. Skills marked as landing pages get their own SEO page under /hire.</p></div></div>
      <SkillsManager skills={d.skills} />
    </>
  );
}
