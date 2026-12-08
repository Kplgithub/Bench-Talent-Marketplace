import { api } from '@/lib/api';
import { ContentEditor } from './editor';

export default async function AdminContent({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const d = await api<any>('/api/admin/content');
  const keys = Object.keys(d.content);
  const key = keys.includes(sp.section ?? '') ? sp.section! : keys[0];
  const labels: Record<string, string> = { home: 'Homepage', faq: 'FAQ', footer: 'Footer', testimonials: 'Testimonials', legal: 'Legal & About pages' };
  return (
    <>
      <div className="page-head"><div><h1>Website content</h1><p>Every heading, paragraph and button on the public site. Numbers come from live data and cannot be typed here.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}>
        {keys.map((k) => <a key={k} href={`/admin/content?section=${k}`} className={k === key ? 'active' : ''}>{labels[k] ?? k}</a>)}
      </div>
      <ContentEditor key={key} contentKey={key} value={d.content[key]} />
    </>
  );
}
