import type { CreatePeidInput, CreatePeidResult, PeidAdapter, PeidProfile } from './types';

/**
 * Live PEID adapter. Endpoint paths follow a plain REST shape and can be adjusted here
 * once the PEID team shares their API contract; nothing else in the code base changes.
 *   GET  {base}/employees/{peid}  -> PeidProfile
 *   POST {base}/employees         -> { peid, completeUrl }
 */
export class HttpPeidAdapter implements PeidAdapter {
  readonly mode = 'live' as const;
  constructor(private baseUrl: string, private apiKey: string) {}

  private async call(path: string, init: RequestInit = {}) {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}`, ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(10_000),
    });
    return res;
  }

  async fetchProfile(peid: string): Promise<PeidProfile | null> {
    const res = await this.call(`/employees/${encodeURIComponent(peid)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`PEID lookup failed (${res.status})`);
    return (await res.json()) as PeidProfile;
  }

  async createPeid(input: CreatePeidInput): Promise<CreatePeidResult> {
    const res = await this.call('/employees', { method: 'POST', body: JSON.stringify(input) });
    if (!res.ok) throw new Error(`PEID create failed (${res.status})`);
    return (await res.json()) as CreatePeidResult;
  }
}
