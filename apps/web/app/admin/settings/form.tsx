'use client';

import { useState } from 'react';
import { put } from '@/lib/client';
import { useSave } from '@/components/admin/actions';

export function SiteSettingsForm({ site }: { site: any }) {
  const { busy, save, Msg } = useSave();
  const [s, setS] = useState({ ...site, social: { ...(site.social ?? {}) } });
  const f = (k: string) => ({ value: s[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value }) });
  const soc = (k: string) => ({ value: s.social[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, social: { ...s.social, [k]: e.target.value } }) });
  return (
    <form className="card" style={{ maxWidth: 720 }} onSubmit={(e) => { e.preventDefault(); save(() => put('/api/admin/settings', { ...s, logoUrl: s.logoUrl || null })); }}>
      {Msg}
      <div className="grid-2">
        <div className="field"><label htmlFor="st-name">Site name</label><input id="st-name" className="input" {...f('siteName')} required /></div>
        <div className="field"><label htmlFor="st-tag">Tagline</label><input id="st-tag" className="input" {...f('tagline')} /></div>
        <div className="field"><label htmlFor="st-email">Contact email</label><input id="st-email" className="input" {...f('contactEmail')} /></div>
        <div className="field"><label htmlFor="st-phone">Contact phone</label><input id="st-phone" className="input" {...f('contactPhone')} /></div>
      </div>
      <div className="field"><label htmlFor="st-addr">Address</label><input id="st-addr" className="input" {...f('address')} /></div>
      <div className="field"><label htmlFor="st-logo">Logo image URL (leave empty to show the text wordmark)</label><input id="st-logo" className="input" {...f('logoUrl')} placeholder="https://…/logo.svg" /></div>
      <fieldset className="fieldset">
        <legend>Social links</legend>
        <div className="grid-2">
          {['linkedin', 'twitter', 'facebook', 'instagram', 'youtube'].map((k) => <div key={k} className="field"><label htmlFor={`so-${k}`}>{k[0].toUpperCase() + k.slice(1)}</label><input id={`so-${k}`} className="input" {...soc(k)} placeholder="https://…" /></div>)}
        </div>
      </fieldset>
      <button className="btn btn-primary" disabled={busy}>Save settings</button>
    </form>
  );
}
