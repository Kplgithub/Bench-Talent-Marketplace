import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container" style={{ padding: '80px 20px', textAlign: 'center', maxWidth: 560 }}>
      <h1>Page not found</h1>
      <p className="muted" style={{ fontSize: '1.05rem' }}>The page you are looking for does not exist or has moved.</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/" className="btn btn-primary">Go to the homepage</Link>
        <Link href="/search" className="btn btn-outline">Find developers</Link>
      </div>
    </div>
  );
}
