/** Renders a legal document: a title and plain-text body where single lines become sub-headings. */
export function LegalBody({ doc }: { doc: { title: string; body: string } }) {
  const blocks = doc.body.split(/\n{2,}/);
  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <div className="container prose" style={{ maxWidth: 780 }}>
        <h1>{doc.title}</h1>
        {blocks.map((b, i) => (b.length < 60 && !b.includes('\n') && !/[.!?]$/.test(b) ? <h2 key={i}>{b}</h2> : <p key={i}>{b}</p>))}
      </div>
    </section>
  );
}
