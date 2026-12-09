'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, put, upload } from '@/lib/client';
import { TagInput } from '@/components/tag-input';

const SERVICE_SUGGESTIONS = ['Web app development', 'Mobile app development', 'Dedicated developers', 'Staff augmentation', 'API development', 'UI/UX design', 'QA and testing', 'Cloud migration', 'DevOps', 'Maintenance and support', 'E-commerce development', 'Enterprise software'];
const INDUSTRY_SUGGESTIONS = ['Healthcare', 'Banking', 'Insurance', 'Retail', 'E-commerce', 'Education', 'Logistics', 'Manufacturing', 'Real estate', 'Travel', 'Media', 'Government'];

export function CompanyProfileForm({ company, skills }: { company: any; skills: string[] }) {
  const router = useRouter();
  const [tech, setTech] = useState<string[]>(company.technologies ?? []);
  const [services, setServices] = useState<string[]>(company.services ?? []);
  const [industries, setIndustries] = useState<string[]>(company.industries ?? []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [logoMsg, setLogoMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: f.get('name'), contactPerson: f.get('contactPerson'), linkedinUrl: f.get('linkedinUrl') || null,
      about: f.get('about') || null, website: f.get('website') || null, location: f.get('location') || null, teamSize: f.get('teamSize') || null,
      yearsInBusiness: f.get('yearsInBusiness') ? Number(f.get('yearsInBusiness')) : null, foundedYear: f.get('foundedYear') ? Number(f.get('foundedYear')) : null, technologies: tech, services, industries,
    };
    setBusy(true); setMsg(null);
    try { await put('/api/company/me', body); setMsg({ ok: true, text: 'Profile saved.' }); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }

  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData(); form.append('file', file);
    setLogoMsg(null);
    try { await upload('/api/company/me/logo', form); setLogoMsg('Logo updated.'); router.refresh(); } catch (err) { setLogoMsg(errorMessage(err)); }
  }

  return (
    <form onSubmit={submit} className="grid grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <h2 style={{ fontSize: '1.2rem' }}>Company details</h2>
        {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
        <div className="field"><label htmlFor="name">Company name</label><input id="name" name="name" className="input" defaultValue={company.name} required /></div>
        <div className="field"><label htmlFor="about">About</label><textarea id="about" name="about" className="textarea" defaultValue={company.about ?? ''} placeholder="What your company does, which industries you serve, how your bench is trained." maxLength={3000} /><span className="hint">120 characters or more counts towards profile completeness.</span></div>
        <div className="form-row">
          <div className="field"><label htmlFor="website">Website</label><input id="website" name="website" className="input" defaultValue={company.website ?? ''} placeholder="https://" /></div>
          <div className="field"><label htmlFor="location">Location</label><input id="location" name="location" className="input" defaultValue={company.location ?? ''} placeholder="City, State" /></div>
          <div className="field"><label htmlFor="teamSize">Team size</label>
            <select id="teamSize" name="teamSize" className="select" defaultValue={company.teamSize ?? ''}>
              <option value="">Select</option>
              {['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="years">Years in business</label><input id="years" name="yearsInBusiness" type="number" min={0} max={100} className="input" defaultValue={company.yearsInBusiness ?? ''} /></div>
          <div className="field"><label htmlFor="founded">Year founded</label><input id="founded" name="foundedYear" type="number" min={1900} max={new Date().getFullYear()} className="input" defaultValue={company.foundedYear ?? ''} placeholder="e.g. 2015" /></div>
        </div>
        <div className="field"><label>Technologies</label><TagInput value={tech} onChange={setTech} suggestions={skills} placeholder="Add a technology and press Enter" /></div>
        <div className="field"><label>Services</label><TagInput value={services} onChange={setServices} suggestions={SERVICE_SUGGESTIONS} placeholder="For example Web app development" /><span className="hint">Shown as a list on your company page.</span></div>
        <div className="field"><label>Industries you serve</label><TagInput value={industries} onChange={setIndustries} suggestions={INDUSTRY_SUGGESTIONS} placeholder="For example Healthcare" /></div>
        <button className="btn btn-primary" disabled={busy}>Save profile</button>
      </div>
      <div style={{ display: 'grid', gap: 18, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <div className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Logo</h2>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div className="logo-slot" style={{ width: 72, height: 72 }}>{company.hasLogo ? <img src={`/api/public/companies/${company.slug}/logo?${Date.now()}`} alt="Company logo" /> : company.name.charAt(0)}</div>
            <div style={{ minWidth: 0 }}><input type="file" accept="image/png,image/jpeg,image/webp" onChange={onLogo} aria-label="Upload logo" style={{ maxWidth: "100%" }} /><div className="hint">PNG, JPG or WebP, square works best.</div>{logoMsg && <div className="small" style={{ marginTop: 6 }}>{logoMsg}</div>}</div>
          </div>
        </div>
        <div className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Contact (private)</h2>
          <p className="small muted">Used by our team and for notifications. Never shown to clients.</p>
          <div className="field"><label htmlFor="contactPerson">Contact person</label><input id="contactPerson" name="contactPerson" className="input" defaultValue={company.contactPerson} required /><span className="hint">Shown to signed-in clients as the name to ask for.</span></div>
          <div className="field"><label htmlFor="workEmail">Work email</label><input id="workEmail" className="input" value={company.workEmail} disabled /></div>
          <div className="field"><label htmlFor="linkedinUrl">LinkedIn page</label><input id="linkedinUrl" name="linkedinUrl" className="input" defaultValue={company.linkedinUrl ?? ''} placeholder="https://linkedin.com/company/..." /></div>
        </div>
      </div>
    </form>
  );
}
