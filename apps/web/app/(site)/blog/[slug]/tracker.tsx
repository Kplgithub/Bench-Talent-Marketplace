'use client';

import { useEffect } from 'react';

/**
 * Privacy-safe read tracking. Posts one view when the article opens, then reports how long the reader
 * stayed and how far they scrolled every 15 seconds and when they leave. No cookies, no third-party script.
 */
export function ReadTracker({ slug }: { slug: string }) {
  useEffect(() => {
    let viewId: string | null = null;
    let seconds = 0;
    let maxScroll = 0;
    let visible = !document.hidden;
    let lastSent = { seconds: -1, scroll: -1 };
    const article = document.getElementById('article-body');

    function measureScroll() {
      const el = article;
      const doc = document.documentElement;
      const bottom = window.scrollY + window.innerHeight;
      const end = el ? el.offsetTop + el.offsetHeight : doc.scrollHeight;
      const start = el ? el.offsetTop : 0;
      const pct = end > start ? Math.round(((bottom - start) / (end - start)) * 100) : 100;
      maxScroll = Math.max(maxScroll, Math.max(0, Math.min(100, pct)));
    }
    function send(final = false) {
      if (!viewId) return;
      if (lastSent.seconds === seconds && lastSent.scroll === maxScroll) return;
      lastSent = { seconds, scroll: maxScroll };
      const body = JSON.stringify({ readSeconds: seconds, scrollPercent: maxScroll });
      fetch(`/api/public/blog/views/${viewId}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: final }).catch(() => {});
    }
    let utm: string | null = null;
    try { utm = new URL(location.href).searchParams.get('utm_source'); } catch { /* ignore */ }
    fetch(`/api/public/blog/${encodeURIComponent(slug)}/view`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ referrer: document.referrer || null, utmSource: utm }) })
      .then((r) => (r.ok ? r.json() : null)).then((r) => { viewId = r?.viewId ?? null; }).catch(() => {});

    const tick = setInterval(() => { if (visible) seconds += 1; }, 1000);
    const beacon = setInterval(() => send(false), 15000);
    const onScroll = () => measureScroll();
    const onVis = () => { visible = !document.hidden; if (document.hidden) send(true); };
    const onLeave = () => send(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onLeave);
    measureScroll();
    return () => { clearInterval(tick); clearInterval(beacon); window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onLeave); send(true); };
  }, [slug]);
  return null;
}
