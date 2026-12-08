import { Skeleton } from '@/components/ui';

/** Grey skeleton shaped like an article. Tall enough that the footer stays below the first screen while it loads, so nothing jumps. */
export default function Loading() {
  return (
    <div className="container article" style={{ padding: '32px 20px 60px', minHeight: 1200 }} aria-busy="true" aria-label="Loading article">
      <Skeleton kind="text" style={{ width: 160 }} />
      <Skeleton kind="title" style={{ height: 48, width: '85%' }} />
      <Skeleton kind="text" style={{ width: '70%' }} />
      <Skeleton kind="card" style={{ height: 320, marginTop: 24 }} />
      <Skeleton kind="text" style={{ marginTop: 24 }} />
      <Skeleton kind="text" />
      <Skeleton kind="text" style={{ width: '90%' }} />
    </div>
  );
}
