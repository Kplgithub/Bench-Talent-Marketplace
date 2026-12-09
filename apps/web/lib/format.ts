export { formatExperience, formatINR } from '@benchhire/shared';

export function formatDate(d: string | Date | null | undefined, withTime = false): string {
  if (!d) return '';
  const date = new Date(d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
}

export function timeAgo(d: string | Date | null | undefined): string {
  if (!d) return '';
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d ago`;
  return formatDate(d);
}

export function levelLabel(months: number): string {
  const y = months / 12;
  if (y < 2) return 'Junior';
  if (y < 5) return 'Mid-level';
  return 'Senior';
}

/**
 * Name shown in short link lists. A link that just says "Go" reads like a generic
 * "go" button to search engines and screen readers, so it is shown as "Golang".
 */
export const skillLinkLabel = (name: string) => (name === 'Go' ? 'Golang' : name);
