import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { CoverArt } from '@/components/cover-art';

export interface PostSummary {
  id: string; title: string; slug: string; excerpt: string; hasCover: boolean; coverAlt: string | null;
  category: { name: string; slug: string } | null; tags: string[]; authorName: string; publishedAt: string | null; readingMinutes: number; viewCount: number;
}

export function PostCard({ p, big }: { p: PostSummary; big?: boolean }) {
  return (
    <Link href={`/blog/${p.slug}`} className={`post-card${big ? ' big' : ''}`}>
      <div className="post-cover">
        {p.hasCover ? <img src={`/api/public/blog/${p.slug}/cover`} alt={p.coverAlt ?? ''} loading={big ? 'eager' : 'lazy'} decoding="async" width={800} height={450} /> : <CoverArt seed={p.slug} label={p.coverAlt ?? p.title} />}
      </div>
      <div className="post-body">
        <div className="post-meta">
          {p.category && <span className="badge badge-copper">{p.category.name}</span>}
          <span>{formatDate(p.publishedAt)}</span>
          <span>{p.readingMinutes} min read</span>
        </div>
        {big ? <h2>{p.title}</h2> : <h3>{p.title}</h3>}
        <p>{p.excerpt}</p>
      </div>
    </Link>
  );
}
