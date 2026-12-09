/** Hiring-model pages (/solutions/<slug>), shown in the footer and the Hire menu. Plain data, so copy can be edited here. */
export interface Solution { slug: string; label: string; title: string; tagline: string; intro: string[]; points: { t: string; d: string }[]; fit: string[]; faq: { q: string; a: string }[]; searchQuery: string }

const share = 'Every developer is employed by an approved IT company and is between projects right now, so most can start within days.';

export const SOLUTIONS: Solution[] = [
  {
    slug: 'it-staff-augmentation', label: 'IT staff augmentation', title: 'IT staff augmentation with ready bench developers',
    tagline: 'Add experienced engineers to your own team for a project or a quarter, without a long hiring cycle.',
    intro: ['Staff augmentation means a vendor supplies developers who work as part of your team, take direction from your leads and use your tools, while the vendor stays their employer. It suits teams that have a roadmap and managers but lack hands for a few months.', `Here you search the bench of many IT companies at once, compare profiles side by side and talk to the company directly. ${share}`],
    points: [{ t: 'Fast start', d: 'Bench developers are already on payroll, so there is no notice period to wait for.' }, { t: 'You stay in control', d: 'Your leads assign work, review code and run stand-ups, exactly as with your own staff.' }, { t: 'Scale up or down', d: 'Add a developer for a month and extend if it works. Release them when the work ends.' }, { t: 'No payroll burden', d: 'The company handles salary, leave, equipment and compliance for its employee.' }],
    fit: ['A feature backlog is growing faster than your team can ship', 'You need one specialist, such as a Flutter or DevOps engineer, for a defined period', 'A project deadline needs extra hands for two to six months'],
    faq: [{ q: 'How is this different from hiring a freelancer?', a: 'The developer is a full-time employee of an IT company, which stays responsible for their employment, and can replace them if needed.' }, { q: 'Who manages the developer day to day?', a: 'You do. The company handles employment matters, while your team sets priorities and reviews the work.' }, { q: 'Can I interview before I decide?', a: 'Yes. Shortlist developers, chat with the company and set up an interview from the conversation.' }],
    searchQuery: 'developer',
  },
  {
    slug: 'it-staffing-services', label: 'IT staffing services', title: 'IT staffing services from approved companies',
    tagline: 'Find IT staffing partners and their available developers in one place.',
    intro: ['IT staffing covers everything from placing one engineer to supplying a full delivery team. Instead of phoning several vendors and waiting for CVs, you can see who is available today across approved companies.', `Companies are checked before they can list, and clients can rate them after a real conversation. ${share}`],
    points: [{ t: 'Many vendors, one search', d: 'Compare developers from different companies with the same fields and match score.' }, { t: 'Checked companies', d: 'Each company is approved by our team and carries its own rating and review count.' }, { t: 'Direct conversation', d: 'Talk to the company in a single thread per developer, with interviews scheduled inside it.' }, { t: 'Clear availability', d: 'Each profile says whether the developer is available now and for how long.' }],
    fit: ['You do not want to depend on a single staffing vendor', 'You need to compare more than one profile before choosing', 'You want a record of every conversation in one place'],
    faq: [{ q: 'Are the companies verified?', a: 'Companies are approved by our team, and a verified badge marks those that completed extra checks.' }, { q: 'Do I deal with the company or with a platform agent?', a: 'You deal with the company that employs the developer. The platform only connects you.' }, { q: 'Is there a cost to search?', a: 'Searching and shortlisting is free for clients.' }],
    searchQuery: 'developer',
  },
  {
    slug: 'dedicated-developers', label: 'Dedicated developers', title: 'Hire dedicated developers for your product',
    tagline: 'A developer who works only on your product for the full engagement.',
    intro: ['A dedicated developer works full time on your product for a fixed period, learns your code base and joins your daily routine. It is the closest thing to a permanent hire without the permanent commitment.', `Look at skills, years per skill and past projects, then confirm availability with the company. ${share}`],
    points: [{ t: 'Full-time focus', d: 'One person on your work, not split across several clients.' }, { t: 'Builds context', d: 'Knowledge of your product grows week by week, which pays off on longer engagements.' }, { t: 'Monthly terms', d: 'Engagements run by the month and can be extended when the work continues.' }, { t: 'Replacement cover', d: 'If the match is wrong, the company can offer another developer from its bench.' }],
    fit: ['A product with steady work and a long roadmap', 'A start-up that needs a first or second engineer quickly', 'A team that wants to try a developer before offering a permanent role'],
    faq: [{ q: 'Is a dedicated developer full time?', a: 'Yes, unless the profile says part-time. Availability is shown on every profile.' }, { q: 'Can the engagement be extended?', a: 'Yes. Agree the extension with the company in the chat.' }, { q: 'What if the developer is not a fit?', a: 'Talk to the company early. Most can offer another developer with similar skills.' }],
    searchQuery: 'full-time developer',
  },
  {
    slug: 'remote-developers', label: 'Remote developers', title: 'Hire remote developers who can start now',
    tagline: 'Developers who work from their own city and fit into your time zone.',
    intro: ['Remote developers widen your choice beyond your own city. Good remote work depends on clear communication, overlap in working hours and a developer who is used to async habits.', `Profiles list experience and past projects, and you can discuss working hours and tools with the company before you commit. ${share}`],
    points: [{ t: 'Wider choice', d: 'Search by skill and experience, not by location.' }, { t: 'Overlap you need', d: 'Agree working hours and meeting times in the chat before the engagement starts.' }, { t: 'Interview over video', d: 'Schedule an interview with your own meeting link from the conversation.' }, { t: 'Company support', d: 'The employer handles equipment, internet and leave for the developer.' }],
    fit: ['Your team already works remotely and has the tools for it', 'You want developers in a time zone close to yours', 'You hire for skills that are scarce in your city'],
    faq: [{ q: 'Which time zones do developers work in?', a: 'Most work Indian hours and many can overlap with Europe, the Middle East and part of the US day. Confirm with the company.' }, { q: 'How do I run interviews?', a: 'Pick a date and time in the chat and add your meeting link. The company confirms.' }, { q: 'Who provides the laptop?', a: 'The employing company, as with any of its staff.' }],
    searchQuery: 'remote developer',
  },
  {
    slug: 'offshore-developers', label: 'Offshore developers', title: 'Offshore developers from approved Indian IT companies',
    tagline: 'Build an offshore team with developers employed by established IT companies.',
    intro: ['Offshore development means working with engineers in another country, usually to get more capacity at a lower cost and to add hours to your delivery day. The risks are communication gaps and uneven quality, which is why seeing real profiles first matters.', `Each profile shows employers, projects and skills, so you can judge fit before you talk. ${share}`],
    points: [{ t: 'Real employees', d: 'Developers are on the payroll of registered IT companies, not anonymous freelancers.' }, { t: 'Transparent profiles', d: 'Work history, education and projects are listed, so you see what they have actually built.' }, { t: 'Build gradually', d: 'Start with one developer and add more once the working relationship is proven.' }, { t: 'Daily overlap', d: 'Agree hours that overlap with your team for stand-ups and reviews.' }],
    fit: ['You want extra delivery capacity at a sensible cost', 'You plan to grow an offshore team step by step', 'You need skills such as .NET, Java or QA automation that are in steady supply'],
    faq: [{ q: 'Do I sign a contract with the developer?', a: 'You agree terms with the company that employs them. The platform does not sit in between.' }, { q: 'How do I protect my code?', a: 'Agree confidentiality terms with the company before work starts. Ask for them in the chat.' }, { q: 'Can I start with one developer?', a: 'Yes, and add more later from the same or other companies.' }],
    searchQuery: 'developer',
  },
  {
    slug: 'developers-in-india', label: 'Developers in India', title: 'Hire developers in India from IT company benches',
    tagline: 'Experienced Indian developers, available now, from companies we have approved.',
    intro: ['India has one of the largest pools of software engineers, and IT companies always have some of them between projects. Those developers are experienced, already trained and can usually start within days.', `Search by skill, years of experience and role, and see a match score for your requirement. ${share}`],
    points: [{ t: 'Depth of skills', d: 'From Angular and React to Java, .NET, Python, cloud and QA automation.' }, { t: 'Experience you can see', d: 'Years per skill, past employers and projects are on every profile.' }, { t: 'Quick starts', d: 'Developers on the bench are free to join soon, often within a week or two.' }, { t: 'Clients from anywhere', d: 'Anyone with a work email can sign up. Clients are not limited to India.' }],
    fit: ['You are outside India and want a cost-effective engineering team', 'You are in India and need developers without recruiting delays', 'You need skills in volume, such as several QA engineers'],
    faq: [{ q: 'Can clients outside India sign up?', a: 'Yes. Clients from any country can search, shortlist and chat.' }, { q: 'What are typical working hours?', a: 'Indian business hours, with overlap for other time zones agreed per developer.' }, { q: 'How do I know the developer is real?', a: 'Developers are added by their employing company and carry a platform ID. Some also have a verified badge.' }],
    searchQuery: 'developer India',
  },
  {
    slug: 'contract-staffing', label: 'Contract staffing', title: 'Contract staffing for IT projects',
    tagline: 'Hire developers for a fixed term, with no permanent headcount.',
    intro: ['Contract staffing brings in specialists for a set period, typically one to twelve months. It suits projects with a clear end and teams that cannot add permanent headcount.', `You agree the duration and the monthly terms with the company and can extend if the work continues. ${share}`],
    points: [{ t: 'Fixed duration', d: 'State the start date and number of months when you send an offer from the chat.' }, { t: 'No permanent commitment', d: 'When the contract ends, the developer returns to their employer.' }, { t: 'Clear terms', d: 'Offers carry start date, duration and rate, and the company accepts or declines in the conversation.' }, { t: 'Easy extensions', d: 'If the project grows, extend with the same developer.' }],
    fit: ['A migration, launch or audit project with a known end date', 'Seasonal peaks in delivery work', 'A pilot before you decide on permanent hiring'],
    faq: [{ q: 'How long can a contract run?', a: 'As long as you and the company agree. Offers are set in months.' }, { q: 'Who pays the developer?', a: 'The employing company. You pay the company as agreed.' }, { q: 'Can I convert to permanent?', a: 'Discuss it with the company. That is between you and the company.' }],
    searchQuery: 'developer',
  },
  {
    slug: 'contract-to-hire', label: 'Contract to hire', title: 'Contract to hire developers',
    tagline: 'Work with a developer on contract first, then decide on a permanent role.',
    intro: ['Contract to hire lets you see how a developer performs on your real work before you make a permanent offer. It lowers the risk of a wrong hire for both sides.', `Be clear with the company about conversion terms before the contract starts. ${share}`],
    points: [{ t: 'Try before you commit', d: 'Judge skills, communication and fit on real tasks.' }, { t: 'Lower hiring risk', d: 'A mismatch costs a few weeks, not a probation period and a notice period.' }, { t: 'Terms agreed up front', d: 'Raise conversion conditions in the chat before you send the offer.' }, { t: 'Both sides informed', d: 'The developer also sees your team before taking a permanent decision.' }],
    fit: ['You are hiring for a role you have not filled before', 'You want to evaluate a developer for a lead position', 'Permanent headcount is approved only after a pilot'],
    faq: [{ q: 'Is there a conversion fee?', a: 'Conversion terms are set between you and the company. Ask in the chat before you agree.' }, { q: 'How long should the contract phase be?', a: 'Three to six months is common, long enough to judge fit.' }, { q: 'Does the developer know about the plan?', a: 'Talk openly with the company. Clear expectations help everyone.' }],
    searchQuery: 'developer',
  },
  {
    slug: 'hire-on-c2c-us', label: 'Hire on C2C (US)', title: 'Hire on C2C for US teams',
    tagline: 'Corp-to-corp engagements with IT companies, for US clients that hire through vendors.',
    intro: ['Corp-to-corp (C2C) means you contract with a company, not an individual, and the company employs the developer. Many US teams prefer it because the vendor handles employment and the paperwork stays between companies.', `Confirm contract form, tax and compliance questions with the company and your advisers. ${share}`],
    points: [{ t: 'Company-to-company', d: 'Your agreement is with the IT company that employs the developer.' }, { t: 'Vendor handles employment', d: 'Salary, leave and local compliance stay with the employer.' }, { t: 'US overlap discussed', d: 'Agree working hours that give you the overlap you need with your US team.' }, { t: 'Same transparent profiles', d: 'Experience, projects and availability are listed for each developer.' }],
    fit: ['A US team that works through vendors by policy', 'Projects where a company contract is required', 'Teams that want developers in a lower-cost location with a US-hours overlap'],
    faq: [{ q: 'Is C2C legally right for me?', a: 'That depends on your location and rules. Check with your legal or tax adviser. We do not give legal advice.' }, { q: 'Can the developer work US hours?', a: 'Some can work partly in US hours. Ask the company in the chat.' }, { q: 'Who invoices me?', a: 'The company that employs the developer.' }],
    searchQuery: 'developer',
  },
];

export const solutionBySlug = (slug: string) => SOLUTIONS.find((s) => s.slug === slug);
