/** Licensed stock photo from /public/images/how-it-works, served as WebP in two widths. */
export function Photo({ name, alt, className = '', priority, sizes = '(min-width: 900px) 560px, 100vw' }: { name: string; alt: string; className?: string; priority?: boolean; sizes?: string }) {
  const base = `/images/how-it-works/${name}`;
  return (
    <div className={`hiw-photo ${className}`}>
      <img
        src={`${base}-1200.webp`}
        srcSet={`${base}-640.webp 640w, ${base}-1200.webp 1200w`}
        sizes={sizes}
        alt={alt}
        width={1200}
        height={800}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
      />
    </div>
  );
}
