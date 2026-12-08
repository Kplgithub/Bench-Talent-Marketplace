import { api } from '@/lib/api';
import { ThreadList, type ThreadSummary } from '@/components/chat';

export default async function InboxPage() {
  const data = await api<{ threads: ThreadSummary[] }>('/api/chat/threads');
  return (
    <>
      <div className="page-head"><div><h1>Inbox</h1><p>Client conversations about your developers. You get an email for new messages while you are away.</p></div></div>
      <div style={{ maxWidth: 720 }}><ThreadList threads={data.threads} base="/company/inbox" side="company" /></div>
    </>
  );
}
