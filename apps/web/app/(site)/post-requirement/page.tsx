import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/api';

/** Entry point for "Post a requirement" buttons on public pages: keeps the chosen skill through sign-in. */
export default async function PostRequirement({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const k of ['skill', 'years', 'engagement']) if (sp[k]) qs.set(k, String(sp[k]).slice(0, 60));
  const target = `/client/requirements/new${qs.size ? `?${qs}` : ''}`;
  const user = await currentUser();
  if (user?.role === 'client') redirect(target);
  redirect(`/login?next=${encodeURIComponent(target)}`);
}
