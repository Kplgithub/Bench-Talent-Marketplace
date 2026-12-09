'use client';
import { usePathname } from 'next/navigation';

/** The homepage is very tall, so its skeleton fills the screen and the footer never jumps. */
export function LoadingFrame({ children }: { children: React.ReactNode }) {
  const home = usePathname() === '/';
  return (
    <div className="container" style={{ padding: '48px 20px', minHeight: home ? '200vh' : undefined }} aria-busy="true" aria-label="Loading">
      {children}
    </div>
  );
}
