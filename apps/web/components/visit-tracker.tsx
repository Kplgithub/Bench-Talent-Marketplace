'use client';

import { useEffect } from 'react';
import { trackVisit } from '@/lib/visit';

/** Reports the first page of each browser session (see lib/visit.ts). Renders nothing. */
export function VisitTracker() {
  useEffect(() => { void trackVisit(); }, []);
  return null;
}
