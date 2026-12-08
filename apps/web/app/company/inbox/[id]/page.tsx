import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api, apiOrNull } from '@/lib/api';
import { ChatPane, ThreadList, type ThreadDetail, type ThreadSummary } from '@/components/chat';

export default async function InboxThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, list] = await Promise.all([apiOrNull<ThreadDetail>(`/api/chat/threads/${id}`), api<{ threads: ThreadSummary[] }>('/api/chat/threads')]);
  if (!detail) notFound();
  return (
    <>
      <div className="page-head"><div><h1>Inbox</h1><p><Link href="/company/inbox">All conversations</Link></p></div></div>
      <div className="chat-layout">
        <div className="desktop-only"><ThreadList threads={list.threads} active={id} base="/company/inbox" side="company" /></div>
        <ChatPane initial={detail} side="company" />
      </div>
    </>
  );
}
