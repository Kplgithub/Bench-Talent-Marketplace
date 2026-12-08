'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, put } from '@/lib/client';

export function EditDeveloper({ dev }: { dev: { id: string; name: string; roleTitle: string; expMonths: number; peid: string | null } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr(null);
    const f = new FormData(e.currentTarget);
    try {
      await put(`/api/admin/developers/${dev.id}`, { name: f.get('name'), roleTitle: f.get('roleTitle'), expMonths: Number(f.get('years')) * 12 + Number(f.get('months')), peid: (f.get('peid') as string) || null });
      setOpen(false); router.refresh();
    } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>Edit</button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <h2 style={{ fontSize: '1.2rem', marginTop: 0 }}>Edit developer</h2>
            {err && <div className="form-error">{err}</div>}
            <div className="field"><label htmlFor="e-name">Name</label><input id="e-name" name="name" className="input" defaultValue={dev.name} required /></div>
            <div className="field"><label htmlFor="e-role">Role</label><input id="e-role" name="roleTitle" className="input" defaultValue={dev.roleTitle} required /></div>
            <div className="grid-2">
              <div className="field"><label htmlFor="e-y">Years</label><input id="e-y" name="years" type="number" min={0} max={50} className="input" defaultValue={Math.floor(dev.expMonths / 12)} /></div>
              <div className="field"><label htmlFor="e-m">Months</label><input id="e-m" name="months" type="number" min={0} max={11} className="input" defaultValue={dev.expMonths % 12} /></div>
            </div>
            <div className="field"><label htmlFor="e-peid">PEID</label><input id="e-peid" name="peid" className="input" defaultValue={dev.peid ?? ''} /></div>
            <div style={{ display: 'flex', gap: 8 }}><button className="btn btn-primary" disabled={busy}>Save</button><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </div>
      )}
    </>
  );
}
