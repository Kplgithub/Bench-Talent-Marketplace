import { api } from '@/lib/api';
import { ThreadList, type ThreadSummary } from '@/components/chat';

export default async function ClientChatsPage() {
  const data = await api<{ threads: ThreadSummary[] }>('/api/chat/threads');
  return (
    <>
      <div className="page-head"><div><h1>Chats</h1><p>One conversation per developer, with the company that employs them.</p></div></div>
      <div style={{ maxWidth: 720 }}><ThreadList threads={data.threads} base="/client/chats" side="client" /></div>
    </>
  );
}
