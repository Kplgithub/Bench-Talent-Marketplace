import { Fragment } from 'react';
import { JsonLd } from './ui';
import { breadcrumbLd } from '@/lib/schema';

/** Renders a legal document: a title and plain-text body where single lines become sub-headings. */
export function LegalBody({ doc, path }: { doc: { title: string; body: string }; path?: string }) {
  const blocks = doc.body.split(/\n{2,}/);
  return (
    <section className="section" style={{ paddingTop: 48 }}>
      {path && <JsonLd data={breadcrumbLd([{ label: doc.title }], path)} />}
      <div className="container prose" style={{ maxWidth: 780 }}>
        <h1>{doc.title}</h1>
        {blocks.map((b, i) => {
          // A short line without a full stop is a heading, on its own or right above its paragraph.
          const [first, ...rest] = b.split('\n');
          const heading = first.length < 60 && !/[.!?]$/.test(first);
          if (!heading) return <p key={i}>{b}</p>;
          return rest.length ? <Fragment key={i}><h2>{first}</h2><p>{rest.join('\n')}</p></Fragment> : <h2 key={i}>{b}</h2>;
        })}
      </div>
    </section>
  );
}
