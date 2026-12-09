'use client';
import { usePathname } from 'next/navigation';

/** Tall pages get a skeleton that fills the screen, so the footer never jumps when the page arrives. */
const TALL = new Set(['/', '/contact']);

export function LoadingFrame({ children }: { children: React.ReactNode }) {
  const tall = TALL.has(usePathname());
  return (
    <div className="container" style={{ padding: '48px 20px', minHeight: tall ? '200vh' : undefined }} aria-busy="true" aria-label="Loading">
      {children}
    </div>
  );
}
