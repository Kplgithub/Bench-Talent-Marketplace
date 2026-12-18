import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { VisitTracker } from '@/components/visit-tracker';
import { currentUser, getSiteInfo } from '@/lib/api';
import { SupportChat } from '@/components/support-chat';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [info, user] = await Promise.all([getSiteInfo(), currentUser()]);
  return (
    <>
      <Header brand={info.site.siteName} logoUrl={info.site.logoUrl} user={user} />
      <main>{children}</main>
      <Footer info={info} />
      <VisitTracker />
      <SupportChat />
    </>
  );
}
