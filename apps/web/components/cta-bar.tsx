'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './ui';

/** Floating call-to-action bar on the homepage. Appears in the lower part of the page, can be closed for the visit. */
export function CtaBar() {
  const [show, setShow] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem('cta-bar-closed')) setClosed(true);
    // Show only in the lower part of the page (from the platform section on) and hide over the footer,
    // so the bar never sits on top of the technology tiles or other content near the top.
    const on = () => {
      const start = document.querySelector<HTMLElement>('.h-platform-sec');
      const foot = document.querySelector('.site-footer');
      const from = start ? start.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.5 : 2400;
      const footVisible = foot ? foot.getBoundingClientRect().top < window.innerHeight : false;
      setShow(window.scrollY > from && !footVisible);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  if (closed) return null;
  return (
    <div className={`h-ctabar ${show ? 'on' : ''}`} role="region" aria-label="Get started">
      <div className="h-ctabar-text"><strong>Build your development team this week</strong><span>Search free and talk to the company that employs the developer.</span></div>
      <Link href="/contact" className="h-ctabar-link">Talk to us</Link>
      <Link href="/search" className="btn btn-sm h-ctabar-btn">Find developers <Icon name="arrow" size={14} /></Link>
      <button type="button" className="h-ctabar-x" aria-label="Close" onClick={() => { sessionStorage.setItem('cta-bar-closed', '1'); setClosed(true); }}><Icon name="close" size={16} /></button>
    </div>
  );
}
