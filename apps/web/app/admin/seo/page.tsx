import { api } from '@/lib/api';
import { SeoManager } from './manager';

export default async function AdminSeo() {
  const d = await api<any>('/api/admin/seo');
  return (
    <>
      <div className="page-head"><div><h1>SEO</h1><p>Override the title and meta description of any page, hide a page from search engines, and set up redirects. Pages not listed here use their built-in defaults.</p></div></div>
      <SeoManager pages={d.pages} redirects={d.redirects} />
    </>
  );
}
