'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { TagInput } from '@/components/tag-input';
import { Icon } from '@/components/ui';
import { del, errorMessage, post, put, upload } from '@/lib/client';

interface Category { id: number; name: string }
interface Post { id: string; title: string; slug: string; excerpt: string; bodyHtml: string; categoryId: number | null; tags: string[]; authorName: string; seoTitle: string | null; seoDescription: string | null; coverAlt: string | null; hasCover: boolean; status: string; publishedAt: string | null }

function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Article editor. The body is a contentEditable area with a small toolbar (headings, bold, italic, lists,
 * quote, link, image). The server sanitises the HTML, so only plain formatting survives.
 */
export function PostEditor({ categories, initial }: { categories: Category[]; initial?: Post }) {
  const router = useRouter();
  const [f, setF] = useState<{ title: string; slug: string; excerpt: string; categoryId: number | null; tags: string[]; authorName: string; seoTitle: string; seoDescription: string; coverAlt: string; publishedAt: string }>({
    title: initial?.title ?? '', slug: initial?.slug ?? '', excerpt: initial?.excerpt ?? '', categoryId: initial?.categoryId ?? (categories[0]?.id ?? null), tags: initial?.tags ?? [],
    authorName: initial?.authorName ?? '', seoTitle: initial?.seoTitle ?? '', seoDescription: initial?.seoDescription ?? '', coverAlt: initial?.coverAlt ?? '',
    publishedAt: toLocalInput(initial?.publishedAt ?? null),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [hasCover, setHasCover] = useState(!!initial?.hasCover);
  const [words, setWords] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));

  useEffect(() => {
    if (bodyRef.current && initial?.bodyHtml) bodyRef.current.innerHTML = initial.bodyHtml;
    countWords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function countWords() {
    const t = bodyRef.current?.innerText ?? '';
    setWords(t.trim() ? t.trim().split(/\s+/).length : 0);
  }
  function cmd(command: string, value?: string) {
    bodyRef.current?.focus();
    document.execCommand(command, false, value);
    countWords();
  }
  function addLink() {
    const url = prompt('Link address (https://...)');
    if (url && /^https?:\/\//.test(url)) cmd('createLink', url);
  }
  async function onImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData(); form.append('file', file);
    setBusy('image'); setMsg(null);
    try {
      const r = await upload<{ url: string }>('/api/admin/blog/images', form);
      const alt = prompt('Describe the image for readers who cannot see it (alt text)') ?? '';
      bodyRef.current?.focus();
      document.execCommand('insertHTML', false, `<figure><img src="${r.url}" alt="${alt.replace(/"/g, '&quot;')}" loading="lazy" /></figure><p></p>`);
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); if (imgRef.current) imgRef.current.value = ''; }
  }
  async function onCover(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !initial) return;
    const form = new FormData(); form.append('file', file);
    setBusy('cover'); setMsg(null);
    try { await upload(`/api/admin/blog/posts/${initial.id}/cover`, form); setHasCover(true); setMsg({ ok: true, text: 'Cover image uploaded.' }); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }
  async function removeCover() {
    if (!initial) return;
    setBusy('cover');
    try { await del(`/api/admin/blog/posts/${initial.id}/cover`); setHasCover(false); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  async function save(status: 'draft' | 'published' | 'scheduled' | 'archived') {
    setBusy(status); setMsg(null);
    const publishedAt = f.publishedAt ? new Date(f.publishedAt).toISOString() : null;
    if (status === 'scheduled' && (!publishedAt || new Date(publishedAt) <= new Date())) { setMsg({ ok: false, text: 'Pick a future date and time to schedule.' }); setBusy(null); return; }
    const body = {
      title: f.title, slug: f.slug || null, excerpt: f.excerpt, bodyHtml: bodyRef.current?.innerHTML ?? '', categoryId: f.categoryId, tags: f.tags,
      authorName: f.authorName || null, seoTitle: f.seoTitle || null, seoDescription: f.seoDescription || null, coverAlt: f.coverAlt || null,
      status: status === 'scheduled' ? 'published' : status, publishedAt: status === 'scheduled' ? publishedAt : status === 'published' ? publishedAt ?? null : publishedAt,
    };
    try {
      if (initial) { await put(`/api/admin/blog/posts/${initial.id}`, body); setMsg({ ok: true, text: status === 'scheduled' ? 'Scheduled. It will go live at the chosen time.' : 'Saved.' }); router.refresh(); }
      else { const r = await post<{ post: Post }>('/api/admin/blog/posts', body); router.push(`/admin/blog/${r.post.id}`); }
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(null); }
  }

  const tools: { label: string; title: string; run: () => void }[] = [
    { label: 'H2', title: 'Heading', run: () => cmd('formatBlock', 'h2') },
    { label: 'H3', title: 'Sub-heading', run: () => cmd('formatBlock', 'h3') },
    { label: 'P', title: 'Paragraph', run: () => cmd('formatBlock', 'p') },
    { label: 'B', title: 'Bold', run: () => cmd('bold') },
    { label: 'I', title: 'Italic', run: () => cmd('italic') },
    { label: '• List', title: 'Bullet list', run: () => cmd('insertUnorderedList') },
    { label: '1. List', title: 'Numbered list', run: () => cmd('insertOrderedList') },
    { label: 'Quote', title: 'Quote', run: () => cmd('formatBlock', 'blockquote') },
    { label: 'Link', title: 'Add link', run: addLink },
    { label: 'Unlink', title: 'Remove link', run: () => cmd('unlink') },
    { label: 'Image', title: 'Insert image', run: () => imgRef.current?.click() },
  ];

  return (
    <form className="editor-layout" onSubmit={(e) => { e.preventDefault(); save(initial?.status === 'published' ? 'published' : 'draft'); }}>
      <div className="stack">
        {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
        <div className="card">
          <div className="field"><label htmlFor="bp-title">Title</label><input id="bp-title" className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} required minLength={3} maxLength={160} /></div>
          <div className="field"><label htmlFor="bp-excerpt">Short summary</label><textarea id="bp-excerpt" className="textarea" rows={2} value={f.excerpt} onChange={(e) => set({ excerpt: e.target.value })} maxLength={400} placeholder="One or two sentences shown on the list page and in search results." /></div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="bp-body">Article</label>
            <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
              {tools.map((t) => <button key={t.label} type="button" title={t.title} onMouseDown={(e) => e.preventDefault()} onClick={t.run} disabled={busy === 'image' && t.label === 'Image'}>{t.label}</button>)}
              <input ref={imgRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onImage} />
            </div>
            <div id="bp-body" ref={bodyRef} className="editor-body prose" contentEditable suppressContentEditableWarning onInput={countWords} role="textbox" aria-multiline="true" aria-label="Article body" data-placeholder="Start writing. Use the toolbar for headings, lists and images." />
            <span className="hint">{words} words · about {Math.max(1, Math.round(words / 200))} min read</span>
          </div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: '1.15rem' }}>Search engine settings</h2>
          <div className="field"><label htmlFor="bp-slug">Address (slug)</label><input id="bp-slug" className="input" value={f.slug} onChange={(e) => set({ slug: e.target.value })} placeholder="Leave empty to make one from the title" /><span className="hint">/blog/{f.slug || 'your-title-here'}</span></div>
          <div className="field"><label htmlFor="bp-seotitle">SEO title</label><input id="bp-seotitle" className="input" value={f.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} maxLength={120} placeholder={f.title || 'Defaults to the title'} /><span className="hint">{f.seoTitle.length}/60 recommended</span></div>
          <div className="field" style={{ marginBottom: 0 }}><label htmlFor="bp-seodesc">SEO description</label><textarea id="bp-seodesc" className="textarea" rows={2} value={f.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} maxLength={320} placeholder={f.excerpt || 'Defaults to the short summary'} /><span className="hint">{f.seoDescription.length}/160 recommended</span></div>
        </div>
      </div>

      <aside className="stack">
        <div className="card">
          <h2 style={{ fontSize: '1.15rem' }}>Publish</h2>
          {initial && <p className="small muted">Current status: <strong>{initial.status}</strong></p>}
          <div className="field"><label htmlFor="bp-when">Publish date and time</label><input id="bp-when" type="datetime-local" className="input" value={f.publishedAt} onChange={(e) => set({ publishedAt: e.target.value })} /><span className="hint">Leave empty to publish right now. Pick a future time and press Schedule.</span></div>
          <div className="stack" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary btn-block" disabled={!!busy} onClick={() => save('published')}>{busy === 'published' ? 'Publishing…' : initial?.status === 'published' ? 'Save and keep published' : 'Publish now'}</button>
            <button type="button" className="btn btn-outline btn-block" disabled={!!busy} onClick={() => save('scheduled')}>{busy === 'scheduled' ? 'Scheduling…' : 'Schedule'}</button>
            <button type="button" className="btn btn-ghost btn-block" disabled={!!busy} onClick={() => save('draft')}>{busy === 'draft' ? 'Saving…' : 'Save as draft'}</button>
            {initial && initial.status !== 'archived' && <button type="button" className="btn btn-ghost btn-block" disabled={!!busy} onClick={() => save('archived')}>Archive</button>}
          </div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: '1.15rem' }}>Details</h2>
          <div className="field"><label htmlFor="bp-cat">Category</label><select id="bp-cat" className="select" value={f.categoryId == null ? '' : String(f.categoryId)} onChange={(e) => set({ categoryId: e.target.value ? Number(e.target.value) : null })}><option value="">No category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="field"><label>Tags</label><TagInput value={f.tags} onChange={(tags) => set({ tags })} placeholder="Type and press Enter" /></div>
          <div className="field" style={{ marginBottom: 0 }}><label htmlFor="bp-author">Author name</label><input id="bp-author" className="input" value={f.authorName} onChange={(e) => set({ authorName: e.target.value })} placeholder="Shown on the article" /></div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: '1.15rem' }}>Cover image</h2>
          {!initial ? <p className="small muted">Save the article first, then upload a cover.</p> : (
            <>
              {hasCover ? <img src={`/api/public/blog/${initial.slug}/cover?v=${Date.now()}`} alt={f.coverAlt} style={{ width: '100%', borderRadius: 8, marginBottom: 10 }} /> : <p className="small muted">No cover yet. PNG, JPG or WebP, ideally 1200×630.</p>}
              <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onCover} />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy === 'cover'} onClick={() => coverRef.current?.click()}><Icon name="upload" size={14} /> {hasCover ? 'Replace' : 'Upload'}</button>
                {hasCover && <button type="button" className="btn btn-ghost btn-sm" disabled={busy === 'cover'} onClick={removeCover}>Remove</button>}
              </div>
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}><label htmlFor="bp-coveralt">Cover description (alt text)</label><input id="bp-coveralt" className="input" value={f.coverAlt} onChange={(e) => set({ coverAlt: e.target.value })} maxLength={200} /></div>
            </>
          )}
        </div>
      </aside>
    </form>
  );
}
