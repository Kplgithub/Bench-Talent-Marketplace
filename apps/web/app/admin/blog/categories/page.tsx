import { api } from '@/lib/api';
import { CategoryManager } from './manager';

export default async function CategoriesPage() {
  const data = await api<any>('/api/admin/blog/categories');
  return (
    <>
      <div className="page-head"><div><h1>Blog categories</h1><p>Readers filter the blog by these. Deleting a category keeps its articles, without a category.</p></div></div>
      <CategoryManager categories={data.categories} />
    </>
  );
}
