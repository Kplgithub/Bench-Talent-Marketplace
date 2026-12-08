import { Skeleton, SkeletonCards } from '@/components/ui';
import { LoadingFrame } from './loading-frame';

/** Grey skeleton shown while a public page is rendering. */
export default function Loading() {
  return (
    <LoadingFrame>
      <Skeleton kind="text" style={{ width: 120 }} />
      <Skeleton kind="title" style={{ height: 44, width: '70%' }} />
      <Skeleton kind="text" style={{ width: '60%' }} />
      <Skeleton kind="text" style={{ width: '50%' }} />
      <Skeleton kind="card" style={{ height: 64, marginTop: 24 }} />
      <div className="grid grid-3" style={{ marginTop: 40 }}>
        <SkeletonCards n={6} />
      </div>
    </LoadingFrame>
  );
}
