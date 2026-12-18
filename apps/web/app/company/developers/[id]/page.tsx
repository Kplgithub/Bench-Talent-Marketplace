import { notFound } from 'next/navigation';
import { api, apiOrNull } from '@/lib/api';
import { DeveloperForm } from '../form';
import { FeatureDeveloper } from '../feature';
import { ScoreCard } from '@/components/score-card';
import { DeveloperVerification, IntroVideo } from '../verify';

export default async function EditDeveloperPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [data, skills, me, billing] = await Promise.all([apiOrNull<any>(`/api/company/developers/${id}`), api<{ id: number; name: string }[]>('/api/company/skills'), api<any>('/api/company/me'), api<any>('/api/company/billing')]);
  if (!data) notFound();
  return (
    <>
      <div className="page-head"><div><h1>{data.developer.name}</h1><p>{data.developer.roleTitle}</p></div></div>
      {sp.created && <div className="notice good">Developer saved. Upload the resume and list them when you are ready.</div>}
      {data.developer.profileScore && <ScoreCard s={data.developer.profileScore} />}
      {data.developer.status === 'listed' && <FeatureDeveloper id={data.developer.id} pricePaise={billing.featured.pricePaise} days={billing.featured.days} until={data.developer.featuredUntil} canBuy={me.company.status === 'approved'} />}
      {data.developer.status !== 'removed' && <DeveloperVerification id={data.developer.id} verification={data.developer.verification} skillTest={data.developer.skillTest} />}
      <IntroVideo key={`iv-${data.developer.updatedAt}`} id={data.developer.id} video={data.developer.introVideo} />
      <DeveloperForm key={data.developer.updatedAt} initial={data.developer} skillNames={skills.map((s) => s.name)} approved={me.company.status === 'approved'} />
    </>
  );
}
