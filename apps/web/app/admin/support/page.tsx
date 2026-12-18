import { SupportInbox } from './inbox';

export const metadata = { title: 'Support chat' };

/** Support chat inbox: visitors and signed-in users who wrote from the chat button on the website. */
export default async function AdminSupport({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <div className="page-head"><div><h1>Support chat</h1><p>Messages from the chat button on the website. Visitors and signed-in clients and companies write here; your reply shows in their chat and they get an email.</p></div></div>
      <SupportInbox initialId={sp.c ?? null} />
    </>
  );
}
