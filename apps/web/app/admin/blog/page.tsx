import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Empty, StatusBadge } from '@/components/ui';
import { PostRowActions } from './actions';

export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.status) qs.set('status', sp.status);
  if (sp.q) qs.set('q', sp.q);
  if (sp.page) qs.set('page', sp.page);
  const data = await api<any>(`/api/admin/blog/posts?${qs}`);
  const tabs = [['', 'All'], ['published', 'Published'], ['scheduled', 'Scheduled'], ['draft', 'Drafts'], ['archived', 'Archived']] as const;
  const pages = Math.max(1, Math.ceil(data.total / data.size));
  return (
    <>
      <div className="page-head">
        <div><h1>Blog</h1><p>Write articles, schedule them, and see how much each one is read.</p></div>
        <div className="actions">
          <Link href="/admin/blog/analytics" className="btn btn-outline">Read analytics</Link>
          <Link href="/admin/blog/categories" className="btn btn-outline">Categories</Link>
          <Link href="/admin/blog/new" className="btn btn-primary">New article</Link>
        </div>
      </div>
      <div className="toolbar">
        <div className="subtabs">
          {tabs.map(([v, label]) => <Link key={v} href={`/admin/blog${v ? `?status=${v}` : ''}`} className={(sp.status ?? '') === v ? 'on' : ''}>{label}{v ? ` (${data.counts[v]})` : ''}</Link>)}
        </div>
        <form action="/admin/blog" style={{ marginLeft: 'auto' }}>{sp.status && <input type="hidden" name="status" value={sp.status} />}<input className="input" type="search" name="q" defaultValue={sp.q ?? ''} placeholder="Search title" aria-label="Search title" /></form>
      </div>
      {data.posts.length === 0 ? <Empty title="No articles here yet" action={<Link href="/admin/blog/new" className="btn btn-primary">Write the first article</Link>} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Published</th><th>Views</th><th></th></tr></thead>
            <tbody>
              {data.posts.map((p: any) => (
                <tr key={p.id}>
                  <td><Link href={`/admin/blog/${p.id}`}><strong>{p.title}</strong></Link><div className="tiny muted">/blog/{p.slug} · {p.readingMinutes} min</div></td>
                  <td>{p.category?.name ?? '—'}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td className="small muted">{p.publishedAt ? formatDate(p.publishedAt, true) : '—'}</td>
                  <td>{p.viewCount}</td>
                  <td><PostRowActions id={p.id} slug={p.slug} status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && <div className="pagination">{Array.from({ length: pages }).map((_, i) => <Link key={i} href={`/admin/blog?${new URLSearchParams({ ...(sp.status ? { status: sp.status } : {}), ...(sp.q ? { q: sp.q } : {}), page: String(i + 1) })}`} className={`btn btn-sm ${data.page === i + 1 ? 'btn-primary' : 'btn-outline'}`}>{i + 1}</Link>)}</div>}
    </>
  );
}
