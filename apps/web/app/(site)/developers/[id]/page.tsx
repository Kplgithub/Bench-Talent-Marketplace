import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, api, currentUser } from '@/lib/api';
import { formatExperience, formatINR, levelLabel } from '@/lib/format';
import { availabilityText } from '@/components/cards';
import { Breadcrumbs, Icon, Match, Stars } from '@/components/ui';
import { ProfileActions } from './actions';

export const metadata: Metadata = { title: 'Developer profile', robots: { index: false, follow: false } };

export default async function DeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  let data: any = null;
  try {
    data = await api(`/api/client/developers/${id}`);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) notFound();
    else throw e;
  }

  const d = data.developer;
  const visitor = !!data.visitor;
  const loginHref = `/login?next=/developers/${id}`;
  const isOwner = user?.role === 'company';
  const company = d.company;
  const revealed = company?.name !== undefined;

  return (
    <div className="container" style={{ padding: '32px 20px 60px' }}>
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Find developers', href: '/search' }, { label: d.name }]} />
      <div className="split dev-profile-split">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>{d.name}{d.verified && <span className="verified-mark" style={{ fontSize: '0.85rem', verticalAlign: 'middle', marginLeft: 10 }}><Icon name="shield" size={14} /> Verified</span>}</h1>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '1.05rem' }}>{d.roleTitle} · {formatExperience(d.expMonths)} · {levelLabel(d.expMonths)}</p>
                {d.platformId && <p className="tiny muted" style={{ margin: '4px 0 0' }}>ID {d.platformId}{d.peid ? ` · PEID ${d.peid}` : ''}</p>}
              </div>
              {d.matchPercent !== undefined && <Match value={d.matchPercent} />}
            </div>
            <div className="chips" style={{ marginTop: 16 }}>
              {d.skills.map((s: any) => <span key={s.name} className="chip soft">{s.name}{s.years ? ` · ${s.years} yr` : ''}</span>)}
            </div>
            {(d.availability || d.rates) && (
              <dl className="kv" style={{ marginTop: 16, marginBottom: 0 }}>
                {d.availability && <><dt>Availability</dt><dd>{availabilityText(d.availability)}</dd></>}
                {d.rates?.monthlyPaise ? <><dt>Rate</dt><dd><strong>{formatINR(d.rates.monthlyPaise)}</strong> per month{d.rates.hourlyPaise ? ` · ${formatINR(d.rates.hourlyPaise)} per hour` : ''}</dd></> : <><dt>Rate</dt><dd className="muted">Ask the company in chat</dd></>}
                {d.interviewHours && <><dt>Interview times</dt><dd>{d.interviewHours.label} <span className="muted">({d.interviewHours.timeZone.replace(/_/g, ' ')}, {d.interviewHours.slotMinutes} min slots)</span></dd></>}
                {d.skillTest && <><dt>Skill test</dt><dd><a href={d.skillTest.url} target="_blank" rel="noopener noreferrer">View result</a>{d.skillTest.note ? <span className="muted"> · {d.skillTest.note}</span> : null}</dd></>}
              </dl>
            )}
            {d.status !== 'listed' && <div className="notice" style={{ marginTop: 16, marginBottom: 0 }}>This developer is no longer listed.</div>}
          </div>

          {d.introVideo ? (
            <section className="card" style={{ marginBottom: 20 }} aria-labelledby="intro-video-head">
              <h2 id="intro-video-head" style={{ fontSize: '1.2rem', marginTop: 0 }}>Intro video</h2>
              {d.introVideo.kind === 'file'
                ? <video src={d.introVideo.url} controls preload="metadata" style={{ width: '100%', maxWidth: 560, borderRadius: 12, background: '#000' }} />
                : <a className="btn btn-outline" href={d.introVideo.url} target="_blank" rel="noopener noreferrer">Watch {d.name.split(' ')[0]}&apos;s intro video <Icon name="arrow" size={14} /></a>}
            </section>
          ) : visitor && d.hasIntroVideo ? (
            <Locked title="Intro video" note="Sign in to watch the developer's short intro video." action={{ href: loginHref, label: 'Sign in to watch' }} />
          ) : null}

          {visitor || d.projectsHidden ? (
            <Locked title="Projects" count={visitor ? d.counts?.projects : d.projectCount}
              note={visitor ? 'Project details are hidden. Sign in to see the full profile.' : 'Project details stay hidden until the company approves your request.'}
              action={visitor ? { href: loginHref, label: 'Sign in to see more' } : undefined} />
          ) : (
            <Section title="Projects" items={d.projects} empty="No projects added yet." render={(p: any) => (
              <li><div className="t">{p.name}</div><div className="s">{p.description}</div>{p.technologies?.length > 0 && <div className="chips" style={{ marginTop: 6 }}>{p.technologies.map((t: string) => <span key={t} className="chip soft">{t}</span>)}</div>}</li>
            )} />
          )}
          {visitor ? (
            <>
              <Locked title="Work experience" count={d.counts?.workExperience} note="Work history is shown after you sign in." action={{ href: loginHref, label: 'Sign in to see more' }} />
              <Locked title="Education" count={d.counts?.education} note="Education is shown after you sign in." action={{ href: loginHref, label: 'Sign in to see more' }} />
            </>
          ) : (
            <>
              <Section title="Work experience" items={d.workExperience} empty="No work history added yet." render={(w: any) => (
                <li><div className="t">{w.role || 'Developer'}{w.employerHidden ? <span className="muted" style={{ fontWeight: 400 }}> · company hidden until approval</span> : ` at ${w.employer}`}</div><div className="s">{[w.from, w.to].filter(Boolean).join(' – ')}</div></li>
              )} />
              <Section title="Education" items={d.education} empty="No education added yet." render={(e: any) => (
                <li><div className="t">{e.degree}</div><div className="s">{[e.institute, e.year].filter(Boolean).join(' · ')}</div></li>
              )} />
            </>
          )}
        </div>

        <aside>
          {company && revealed && (
            <div className="card" style={{ marginBottom: 16 }}>
              <p className="tiny muted" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, margin: '0 0 8px' }}>Employed by</p>
              <Link href={`/companies/${company.slug}`} style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem', fontWeight: 600, color: 'var(--ink)' }}>{company.name}</Link>
              {company.verified && <span className="badge badge-ink" style={{ marginLeft: 8 }}><Icon name="shield" size={12} /> Verified</span>}
              {company.featured && <span className="badge badge-copper" style={{ marginLeft: 6 }}>Featured</span>}
              <div style={{ margin: '8px 0' }}><Stars value={company.ratingAvg ?? 0} count={company.reviewCount ?? 0} /></div>
              <p className="small muted" style={{ margin: 0 }}>Contact person: <strong style={{ color: 'var(--ink)' }}>{company.contactPerson}</strong></p>
            </div>
          )}
          {company && !revealed && (
            <div className="card" style={{ marginBottom: 16 }}>
              <p className="tiny muted" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, margin: '0 0 8px' }}>Employed by</p>
              <div className="lock-lines" aria-hidden="true"><span style={{ width: '70%', height: 18 }} /><span style={{ width: '45%' }} /></div>
              <p style={{ margin: '10px 0 0', fontWeight: 600 }}>{visitor ? 'The company name is hidden. Sign in and shortlist to request it.' : 'Company details are shown after the company approves your request.'}</p>
              <div style={{ margin: '8px 0 0' }}><Stars value={company.ratingAvg ?? 0} count={company.reviewCount ?? 0} />{company.verified && <span className="badge badge-ink" style={{ marginLeft: 8 }}><Icon name="shield" size={12} /> Verified</span>}</div>
            </div>
          )}
          {visitor && (
            <div className="card">
              <div style={{ display: 'grid', gap: 10 }}>
                <Link className="btn btn-copper btn-block" href={loginHref}><Icon name="list" size={16} /> Shortlist this developer</Link>
                <Link className="btn btn-outline btn-block" href={loginHref}><Icon name="lock" size={16} /> Sign in to see the full profile</Link>
              </div>
              <p className="tiny muted" style={{ margin: '12px 0 0' }}>Shortlisting is free. Sign in or create a client account first; we bring you back to this profile.</p>
            </div>
          )}
          {!visitor && !isOwner && user?.role === 'client' && (
            <ProfileActions developerId={d.id} shortlisted={!!data.shortlisted} threadId={data.threadId} listed={d.status === 'listed'} hireCharge={data.hireCharge} detailStatus={data.detailStatus ?? 'none'} screening={data.screening ?? null} />
          )}
          {isOwner && (
            <div className="card">
              <p className="small muted" style={{ margin: 0 }}>This is how clients see your developer. Edit the profile from your <Link href={`/company/developers/${d.id}`}>company area</Link>.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** A section the viewer may not read yet: grey placeholder lines instead of the real entries. */
function Locked({ title, count, note, action }: { title: string; count?: number; note: string; action?: { href: string; label: string } }) {
  const rows = Math.min(Math.max(count ?? 2, 1), 3);
  return (
    <section className="card locked-sec" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{title}</h2>
        {count ? <span className="tiny muted">{count} added</span> : null}
      </div>
      <div className="lock-lines" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="lock-row"><span style={{ width: `${62 - i * 9}%`, height: 16 }} /><span style={{ width: '92%' }} /><span style={{ width: '74%' }} /></div>
        ))}
      </div>
      <p className="small muted" style={{ margin: '12px 0 0', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><Icon name="lock" size={14} /> {note}{action && <> <Link href={action.href} style={{ fontWeight: 600 }}>{action.label}</Link></>}</p>
    </section>
  );
}

function Section({ title, items, empty, render }: { title: string; items: any[]; empty: string; render: (x: any) => React.ReactNode }) {
  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: '1.3rem' }}>{title}</h2>
      {items?.length ? <ul className="dev-timeline">{items.map((x, i) => <span key={i} style={{ display: 'contents' }}>{render(x)}</span>)}</ul> : <p className="muted" style={{ margin: 0 }}>{empty}</p>}
    </section>
  );
}
