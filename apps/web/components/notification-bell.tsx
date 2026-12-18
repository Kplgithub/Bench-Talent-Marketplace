'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { post, req } from '@/lib/client';
import { getSocket } from '@/lib/socket';
import { timeAgo } from '@/lib/format';
import { Icon } from './ui';
import './notification-bell.css';

interface Item { id: string; kind: string; title: string; body: string; url: string | null; count: number; read: boolean; createdAt: string }
type PushState = 'loading' | 'unsupported' | 'insecure' | 'denied' | 'off' | 'on' | 'busy';

type IconName = Parameters<typeof Icon>[0]['name'];
const ICON: Record<string, IconName> = {
  chat_message: 'chat', shortlist_new: 'list', shortlist_approved: 'check', shortlist_declined: 'close',
  hired: 'briefcase', not_hiring: 'close', review_request: 'star', review_received: 'star', review_live: 'star',
};

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function swRegistration() {
  return (await navigator.serviceWorker.getRegistration('/')) ?? null;
}

/** Bell with unread count and the latest notifications, for clients and company users. Browser alerts are opt-in. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [push, setPush] = useState<PushState>('loading');
  const [pushError, setPushError] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const path = usePathname();

  const load = useCallback(async () => {
    try {
      const d = await req<{ items: Item[]; unread: number }>('/api/notifications');
      setItems(d.items);
      setUnread(d.unread);
    } catch { /* logged out or offline: keep what we have */ }
  }, []);

  useEffect(() => {
    load();
    const s = getSocket();
    const onNew = (p: { item: Item; unread: number }) => {
      setItems((cur) => [p.item, ...(cur ?? []).filter((i) => i.id !== p.item.id)].slice(0, 30));
      setUnread(p.unread);
    };
    const onCount = (p: { unread: number }) => { setUnread(p.unread); if (p.unread === 0) setItems((cur) => cur?.map((i) => ({ ...i, read: true })) ?? cur); };
    s.on('notification', onNew);
    s.on('notification-count', onCount);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { s.off('notification', onNew); s.off('notification-count', onCount); window.removeEventListener('focus', onFocus); };
  }, [load]);

  // Opening a chat marks its entry read on the server; refresh the list when the page changes.
  useEffect(() => { const t = setTimeout(load, 600); return () => clearTimeout(t); }, [path, load]);

  useEffect(() => {
    (async () => {
      if (!window.isSecureContext) return setPush('insecure');
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setPush('unsupported');
      if (Notification.permission === 'denied') return setPush('denied');
      const reg = await swRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setPush(sub && Notification.permission === 'granted' ? 'on' : 'off');
    })().catch(() => setPush('unsupported'));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  async function openItem(i: Item) {
    setOpen(false);
    if (!i.read) {
      setItems((cur) => cur?.map((x) => (x.id === i.id ? { ...x, read: true } : x)) ?? cur);
      setUnread((n) => Math.max(0, n - 1));
      post(`/api/notifications/${i.id}/read`).catch(() => undefined);
    }
    if (i.url) router.push(i.url);
  }

  async function readAll() {
    setItems((cur) => cur?.map((x) => ({ ...x, read: true })) ?? cur);
    setUnread(0);
    await post('/api/notifications/read-all').catch(() => undefined);
  }

  async function turnOn() {
    setPushError('');
    setPush('busy');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return setPush(perm === 'denied' ? 'denied' : 'off');
      const reg = (await swRegistration()) ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
      await navigator.serviceWorker.ready;
      const { publicKey } = await req<{ publicKey: string }>('/api/notifications/push/key');
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) }));
      await post('/api/notifications/push/subscribe', sub.toJSON());
      setPush('on');
    } catch {
      setPushError('Could not turn on browser alerts. Please try again.');
      setPush('off');
    }
  }

  async function turnOff() {
    setPush('busy');
    try {
      const reg = await swRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await post('/api/notifications/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
        await sub.unsubscribe();
      }
    } finally {
      setPush('off');
    }
  }

  const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
  return (
    <div className="notif" ref={ref}>
      <button type="button" className="notif-btn" aria-label={label} aria-expanded={open} aria-haspopup="true" onClick={() => { setOpen((o) => !o); if (!open) load(); }}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className="notif-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <strong>Notifications</strong>
            {unread > 0 && <button type="button" className="notif-link" onClick={readAll}>Mark all as read</button>}
          </div>
          <div className="notif-list">
            {items === null ? (
              <div className="notif-skel" aria-hidden="true"><span /><span /><span /></div>
            ) : items.length === 0 ? (
              <div className="notif-empty"><p>No notifications yet.</p><p className="tiny muted">New messages, shortlists and reviews will show here.</p></div>
            ) : (
              items.map((i) => (
                <button key={i.id} type="button" className={`notif-item${i.read ? '' : ' unread'}`} onClick={() => openItem(i)}>
                  <span className="notif-ic" aria-hidden="true"><Icon name={ICON[i.kind] ?? 'bolt'} size={16} /></span>
                  <span className="notif-txt">
                    <span className="t">{i.title}{i.count > 1 ? <span className="notif-n"> · {i.count} new</span> : null}</span>
                    {i.body && <span className="b">{i.body}</span>}
                    <span className="w">{timeAgo(i.createdAt)}</span>
                  </span>
                  {!i.read && <span className="notif-dot" aria-label="Unread" />}
                </button>
              ))
            )}
          </div>
          <div className="notif-push">
            {push === 'on' ? (
              <><span><Icon name="check" size={14} /> Browser alerts are on</span><button type="button" className="notif-link" onClick={turnOff}>Turn off</button></>
            ) : push === 'off' || push === 'busy' ? (
              <><span>Get an alert even when this tab is closed.</span><button type="button" className="btn btn-outline btn-sm" onClick={turnOn} disabled={push === 'busy'}>{push === 'busy' ? 'Please wait' : 'Turn on'}</button></>
            ) : push === 'denied' ? (
              <span>Browser alerts are blocked. Allow notifications for this site in your browser settings.</span>
            ) : push === 'insecure' ? (
              <span>Browser alerts work once the site runs on https.</span>
            ) : push === 'unsupported' ? (
              <span>This browser does not support alerts. On iPhone, add the site to your Home Screen first.</span>
            ) : null}
            {pushError && <span className="notif-err" role="alert">{pushError}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
