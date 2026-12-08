import { api } from '@/lib/api';
import { PostEditor } from '../editor';

export default async function NewPostPage() {
  const cats = await api<any>('/api/admin/blog/categories');
  return (
    <>
      <div className="page-head"><div><h1>New article</h1><p>Save as a draft, publish now, or pick a date and time to publish later.</p></div></div>
      <PostEditor categories={cats.categories} />
    </>
  );
}
