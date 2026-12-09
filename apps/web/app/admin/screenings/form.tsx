'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/lib/client';
import { useSave } from '@/components/admin/actions';

export function ScreeningForm({ id, initial, done }: { id: string; initial: { videoUrl: string; questions: string; note: string }; done: boolean }) {
  const router = useRouter();
  const { busy, save, Msg } = useSave();
  const [f, setF] = useState(initial);
  return (
    <form style={{ marginTop: 12, display: 'grid', gap: 10 }} onSubmit={(e) => { e.preventDefault(); save(async () => { await post(`/api/admin/screenings/${id}/complete`, { videoUrl: f.videoUrl, questions: f.questions, note: f.note || undefined }); router.refresh(); }); }}>
      <div className="field"><label htmlFor={`v-${id}`}>Video link</label><input id={`v-${id}`} className="input" type="url" required placeholder="https://" value={f.videoUrl} onChange={(e) => setF({ ...f, videoUrl: e.target.value })} /></div>
      <div className="field"><label htmlFor={`q-${id}`}>Questions we asked</label><textarea id={`q-${id}`} className="input" rows={4} required value={f.questions} onChange={(e) => setF({ ...f, questions: e.target.value })} /></div>
      <div className="field"><label htmlFor={`n-${id}`}>Note for the client (optional)</label><textarea id={`n-${id}`} className="input" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
      <div><button className="btn btn-primary btn-sm" disabled={busy}>{done ? 'Send again' : 'Send to client'}</button> {Msg}</div>
    </form>
  );
}
