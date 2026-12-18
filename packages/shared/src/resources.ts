/** Free downloadable hiring resources. Visitors give their name and work email to download; the lead shows in Admin > Resource leads. */
export interface FreeResource {
  slug: string;
  title: string;
  short: string;
  /** File name inside apps/api/assets/resources. */
  file: string;
  /** Name the browser saves the file as. */
  downloadName: string;
  pages: number;
  format: 'PDF';
  updated: string;
  description: string;
  inside: string[];
  forWho: string;
}

export const FREE_RESOURCES: FreeResource[] = [
  {
    slug: 'developer-salary-guide',
    title: 'Developer Salary Guide 2026 (India)',
    short: 'Salary guide',
    file: 'developer-salary-guide-2026.pdf',
    downloadName: 'Developer-Salary-Guide-2026.pdf',
    pages: 6,
    format: 'PDF',
    updated: 'December 2026',
    description: 'Yearly salary ranges for 20 developer roles at junior, mid and senior level, city differences, and how a salary turns into a monthly contract rate.',
    inside: [
      'Salary ranges for 20 roles: frontend, backend, full stack, mobile, QA, DevOps, data and more',
      'Three experience levels: 0 to 3, 3 to 7 and 7+ years',
      'How pay differs across Bengaluru, Hyderabad, Pune, Delhi NCR, Chennai and other cities',
      'How to turn a salary into a fair monthly contract rate for a bench developer',
      'A one-page budget worksheet you can print and fill in',
    ],
    forWho: 'Founders, hiring managers and finance teams planning a developer budget.',
  },
  {
    slug: 'developer-hiring-checklist',
    title: 'Developer Hiring Checklist',
    short: 'Hiring checklist',
    file: 'developer-hiring-checklist.pdf',
    downloadName: 'Developer-Hiring-Checklist.pdf',
    pages: 5,
    format: 'PDF',
    updated: 'December 2026',
    description: 'A step-by-step checklist from writing the requirement to the developer\'s first week, with interview questions, red flags and contract points to agree.',
    inside: [
      'Requirement checklist: what to decide before you search',
      'Profile screening: 8 things to check on a resume or profile',
      'A 45-minute interview plan with questions that show real experience',
      'Contract points to agree in writing: rate, notice, replacement, IP and NDA',
      'First-week onboarding checklist so the developer is productive fast',
    ],
    forWho: 'Anyone hiring a contract, bench or full-time developer, for the first time or the fiftieth.',
  },
];

export function findResource(slug: string) {
  return FREE_RESOURCES.find((r) => r.slug === slug);
}
