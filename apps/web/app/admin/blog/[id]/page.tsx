import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { PostEditor } from '../editor';

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let data: any;
  try { data = await api(`/api/admin/blog/posts/${id}`); } catch (e) { if (e instanceof ApiError && e.status === 404) notFound(); throw e; }
  const cats = await api<any>('/api/admin/blog/categories');
  return (
    <>
      <div className="page-head">
        <div><h1>Edit article</h1><p>Changes go live as soon as you save a published article.</p></div>
        <div className="actions"><Link href={`/admin/blog/analytics?post=${id}`} className="btn btn-outline">Analytics for this article</Link><Link href={`/blog/${data.post.slug}`} target="_blank" className="btn btn-ghost">Open on site</Link></div>
      </div>
      <PostEditor categories={cats.categories} initial={data.post} />
    </>
  );
}
