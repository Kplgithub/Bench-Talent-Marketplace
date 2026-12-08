import crypto from 'node:crypto';
import type { CreatePeidInput, CreatePeidResult, PeidAdapter, PeidProfile } from './types';

/** Stand-in used until real PEID credentials are configured. Same interface as the live adapter. */
const MOCK: Record<string, PeidProfile> = {
  'PEID-100245': {
    peid: 'PEID-100245',
    name: 'Rohit Verma',
    roleTitle: 'Angular Developer',
    expMonths: 50,
    skills: [{ name: 'Angular', years: 4 }, { name: 'TypeScript', years: 4 }, { name: 'RxJS', years: 3 }, { name: 'HTML', years: 4 }],
    education: [{ degree: 'B.Tech, Computer Science', institute: 'Rajasthan Technical University', year: '2020' }],
    workExperience: [{ employer: 'Current employer', role: 'Angular Developer', from: '2020-07', to: 'Present' }],
    projects: [
      { name: 'Field service dashboard', description: 'Angular dashboard for scheduling field engineers, with role-based screens and offline forms.', technologies: ['Angular', 'RxJS', 'NgRx'] },
    ],
  },
  'PEID-100311': {
    peid: 'PEID-100311',
    name: 'Sneha Kulkarni',
    roleTitle: 'Full Stack Developer',
    expMonths: 38,
    skills: [{ name: 'React', years: 3 }, { name: 'Node.js', years: 3 }, { name: 'PostgreSQL', years: 2 }],
    education: [{ degree: 'MCA', institute: 'Pune University', year: '2021' }],
    workExperience: [{ employer: 'Current employer', role: 'Full Stack Developer', from: '2021-08', to: 'Present' }],
    projects: [{ name: 'Clinic booking app', description: 'Appointment booking with reminders and a doctor calendar.', technologies: ['React', 'Node.js', 'PostgreSQL'] }],
  },
};

export class MockPeidAdapter implements PeidAdapter {
  readonly mode = 'mock' as const;
  constructor(private completeUrlBase: string) {}

  async fetchProfile(peid: string): Promise<PeidProfile | null> {
    return MOCK[peid.trim().toUpperCase()] ?? null;
  }

  async createPeid(_input: CreatePeidInput): Promise<CreatePeidResult> {
    const peid = `PEID-${crypto.randomInt(200000, 999999)}`;
    return { peid, completeUrl: `${this.completeUrlBase}?peid=${peid}` };
  }
}
