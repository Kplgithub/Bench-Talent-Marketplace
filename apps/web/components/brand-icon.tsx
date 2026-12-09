/** Technology logo tile. Two files: a white tile for light mode and a dark tile for dark mode; CSS shows the one that matches the theme. */
export function BrandIcon({ slug, size, lazy = true, className }: { slug: string; size: number; lazy?: boolean; className?: string }) {
  const common = { alt: '', width: size, height: size, loading: lazy ? ('lazy' as const) : undefined, decoding: 'async' as const };
  return (
    <>
      <img {...common} src={`/icons/brand/${slug}.svg`} className={`brand-light${className ? ` ${className}` : ''}`} />
      <img {...common} src={`/icons/brand-dark/${slug}.svg`} className={`brand-dark${className ? ` ${className}` : ''}`} />
    </>
  );
}
