export interface PeidProfile {
  peid: string;
  name: string;
  roleTitle?: string;
  expMonths?: number;
  skills: { name: string; years: number }[];
  education: { degree: string; institute: string; year: string }[];
  workExperience: { employer: string; role: string; from: string; to: string }[];
  projects: { name: string; description: string; technologies: string[] }[];
}

export interface CreatePeidInput {
  name: string;
  email: string;
  mobile?: string | null;
  roleTitle?: string;
}

export interface CreatePeidResult {
  peid: string;
  /** Link the developer opens to complete their PEID profile. */
  completeUrl: string;
}

/** Every PEID integration implements this interface, so the mock and the real API are interchangeable. */
export interface PeidAdapter {
  readonly mode: 'live' | 'mock';
  fetchProfile(peid: string): Promise<PeidProfile | null>;
  createPeid(input: CreatePeidInput): Promise<CreatePeidResult>;
}
