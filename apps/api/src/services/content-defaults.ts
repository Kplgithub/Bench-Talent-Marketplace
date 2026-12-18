/**
 * Default website copy. Admins can edit every value from Admin > Website content;
 * the edited version is stored in site_content and wins over these defaults.
 * Numbers are never written here: live counts come from the database.
 */

export const DEFAULT_HOME = {
  hero: {
    eyebrow: 'Bench developers, ready to start',
    title: 'Hire bench developers ready to start this week',
    subtitle:
      'IT companies list the developers they have on the bench. Search by skill or type your job description, see who fits, and talk to the company directly.',
    searchPlaceholder: 'Try "Hire Angular developer" or "Senior Java, 5 years"',
    trustPoints: [
      'Every company is checked by our team before it goes live',
      'Developers are already employed and vetted by their company',
      'You chat with the company, never with a recruiter',
    ],
  },
  numbers: {
    title: 'On the platform right now',
    developersLabel: 'developers available on the bench',
    companiesLabel: 'approved IT companies',
    skillsLabel: 'skills covered',
  },
  technologies: {
    title: 'Popular technologies',
    subtitle: 'Start with a skill. Each one opens a search of developers who are free right now.',
  },
  howHiring: {
    title: 'How hiring works',
    subtitle: 'Four steps from a search to a developer in your team.',
    steps: [
      { title: 'Search', body: 'Type the skill you need or your job description. Matching developers appear with a match score.' },
      { title: 'View profiles', body: 'Anyone can see skills, experience and rates. Sign in free to see education and work history, then shortlist the developers you like.' },
      { title: 'Chat with the company', body: 'Once the company accepts your shortlist, the chat opens. Ask about availability, rates and the developer\'s recent work.' },
      { title: 'Interview and hire', body: 'Send an interview time and meeting link inside the chat, meet the developer and agree terms with the company.' },
    ],
  },
  featured: {
    title: 'Developers available now',
    subtitle: 'A few of the developers companies have listed recently. Sign in to see full profiles.',
  },
  topCompanies: {
    title: 'Top-rated companies',
    subtitle: 'Ranked by how complete their profile is and what clients say after working with them.',
  },
  jdMatching: {
    title: 'Type a job description, get a ranked shortlist',
    subtitle:
      'Type or paste your JD. We pull out the skills, the role and the years of experience you asked for, then score every developer against them.',
    points: [
      { title: 'A match score on every developer', body: 'Based on how many of your required skills they cover, how close their role is, and whether their experience fits.' },
      { title: 'Best fit first', body: 'The two strongest matches sit at the top, followed by the next three, so your first five profiles are the ones worth reading.' },
      { title: 'Then the wider list', body: 'Open the top 10 or top 20 when you want more options to compare.' },
    ],
  },
  whyBench: {
    title: 'Why hire a bench developer',
    subtitle: 'A bench developer is someone an IT company employs but has not yet placed on a project.',
    points: [
      { title: 'Ready to start', body: 'They are not serving a long notice period. Most can join your project within days.' },
      { title: 'Already employed and checked', body: 'The company has hired them, verified their documents and seen their work on earlier projects.' },
      { title: 'Faster than recruiting', body: 'Skip job posts, screening calls and offer drop-outs. You talk to people who can say yes today.' },
      { title: 'Less hiring risk', body: 'If the fit is wrong, the company can usually offer a replacement from the same bench.' },
    ],
  },
  clientBenefits: {
    title: 'For clients',
    subtitle: 'Everything you need to go from search to interview, in one place.',
    points: [
      { title: 'Direct chat', body: 'Talk to the company that employs the developer. No middlemen and no forwarded emails.' },
      { title: 'Shortlist', body: 'Save developers you like and come back to compare them later. It is free.' },
      { title: 'Interview links in the chat', body: 'Pick a date and time, add your meeting link, and it lands in the conversation as a clear card.' },
      { title: 'No spam calls', body: 'Your phone number and email are never shown to companies. Conversations stay on the platform.' },
    ],
  },
  companyBenefits: {
    title: 'For IT companies',
    subtitle: 'Turn idle bench time into billable work.',
    points: [
      { title: 'Fill your bench', body: 'List developers between projects and get them in front of clients who are hiring now.' },
      { title: 'Reach more clients', body: 'Clients find you by skill, by experience and by uploading their job descriptions.' },
      { title: 'One profile per developer', body: 'Each developer is tied to a PEID, so profiles stay accurate and are never duplicated.' },
      { title: 'Build your rating', body: 'Clients review you after real conversations. A strong rating moves your developers up the results.' },
    ],
  },
  companyOnboard: {
    title: 'How companies get started',
    steps: [
      { title: 'Create your company', body: 'Sign up with your company details. Our team reviews and approves your profile.' },
      { title: 'Add your developers', body: 'Enter a developer\'s PEID to fetch their saved details, or add them by hand. Upload the resume privately.' },
      { title: 'Get found', body: 'Your developers appear in searches and JD matches. A complete profile ranks higher.' },
      { title: 'Answer chats', body: 'Clients message you from developer profiles. You get an email for every new conversation.' },
    ],
  },
  plans: {
    title: 'Simple pricing for companies',
    subtitle: 'One price per developer per month. Choose how many developers you want to list and pay at checkout.',
    points: [
      'Every developer costs the same, whatever their skill or experience',
      'Each slot lists one developer for one month',
      'If a listed developer is not hired within the month, half the fee for that developer comes back to you',
      'Clients search, shortlist and chat for free',
    ],
  },
  hireByTech: {
    title: 'Hire by technology',
    subtitle: 'Browse developers by the stack you work in.',
  },
  hireByLevel: {
    title: 'Hire by experience level',
    levels: [
      { slug: 'junior', title: 'Junior developers', body: 'Up to 2 years of experience. Good for well-scoped tasks with a senior on the team.' },
      { slug: 'mid-level', title: 'Mid-level developers', body: '2 to 5 years. Can own features end to end and work with little supervision.' },
      { slug: 'senior', title: 'Senior developers', body: '5 years and more. Lead modules, review code and make architecture calls.' },
    ],
  },
  chatPreview: {
    title: 'Talk, schedule and interview in one thread',
    subtitle: 'Every conversation is tied to one developer, so nothing gets mixed up. Interview invites appear as cards both sides can see.',
  },
  privacy: {
    title: 'Privacy and trust',
    points: [
      { title: 'Contact details stay private', body: 'Developer phone numbers, emails and resumes are visible only to their own company.' },
      { title: 'Every company is approved', body: 'Our team checks each company before its developers can appear in search.' },
      { title: 'Reviews come from real chats', body: 'A client can review a company only after a real conversation with it.' },
    ],
  },
  reviews: {
    title: 'What clients say',
    subtitle: 'Ratings come from clients who have chatted with a company on the platform. Each review is checked before it appears.',
    empty: 'The first reviews will appear here once clients have worked with companies on the platform.',
  },
  faq: {
    title: 'Frequently asked questions',
  },
  finalCta: {
    title: 'Need a developer, or have one on the bench?',
    subtitle: 'Search is free. Listing your bench takes a few minutes.',
    hireLabel: 'Hire a developer',
    listLabel: 'List your bench',
  },
  heroPreview: {
    caption: 'What a search looks like',
    query: 'Hire Angular developer, 4 years',
    companiesLabel: 'Companies listing their bench right now',
  },
  skillsBench: {
    title: 'Skills on the bench right now',
    subtitle: 'Live counts of available developers per skill. Pick one to see who is free this week.',
    unit: 'developers',
  },
  hireByRole: {
    title: 'Hire by role',
    subtitle: 'Browse by the kind of work you need done rather than by a single technology.',
    roles: [
      { slug: 'frontend', title: 'Frontend developers', body: 'Angular, React, Vue and the web interfaces your users touch.' },
      { slug: 'backend', title: 'Backend developers', body: 'Java, .NET, Node.js, Python and PHP services, APIs and databases.' },
      { slug: 'full-stack', title: 'Full-stack developers', body: 'One person across the interface, the API and the database.' },
      { slug: 'mobile', title: 'Mobile developers', body: 'Flutter, React Native and native apps for Android and iOS.' },
      { slug: 'qa', title: 'QA and automation engineers', body: 'Test plans, automation suites and release confidence.' },
      { slug: 'devops', title: 'DevOps and cloud engineers', body: 'AWS, Docker, Kubernetes, pipelines and uptime.' },
      { slug: 'data', title: 'Data engineers', body: 'Pipelines, warehouses, SQL and reporting.' },
    ],
  },
  comparison: {
    title: 'Bench hiring, compared',
    subtitle: 'How hiring from a bench stacks up against the other ways to add a developer.',
    columns: ['Bench developer', 'Freelancer', 'Recruitment agency', 'Direct hire'],
    rows: [
      { label: 'Time to start', values: ['Days', 'Days', 'Weeks', '1 to 3 months'] },
      { label: 'Vetted by an employer', values: ['Yes', 'No', 'Partly', 'You do it'] },
      { label: 'Replacement if it does not work out', values: ['From the same bench', 'Start over', 'Sometimes', 'Start over'] },
      { label: 'Contract and payroll handled by', values: ['The IT company', 'You', 'You', 'You'] },
      { label: 'Commitment', values: ['Monthly', 'Per project', 'Placement fee', 'Permanent'] },
      { label: 'Work history you can check', values: ['Projects and employer', 'Portfolio', 'Resume', 'Resume'] },
    ],
  },
  timeline: {
    title: 'From search to start in one week',
    subtitle: 'A typical path when the fit is right. Nothing on this page is a guarantee; it is how the platform is built to work.',
    days: [
      { day: 'Day 1', title: 'Search or upload a JD', body: 'See matching developers with a score, best fit first.' },
      { day: 'Day 1', title: 'Sign in and shortlist', body: 'See education and work history. Shortlisting tells the company you are interested.' },
      { day: 'Day 2', title: 'Chat with the company', body: 'Ask about availability, rates and recent work. Replies land in your inbox and email.' },
      { day: 'Day 3', title: 'Interview', body: 'Pick a date, time and meeting link. The invite sits in the chat as a card.' },
      { day: 'Day 4', title: 'Agree terms', body: 'Rate, duration and start date are agreed directly with the company.' },
      { day: 'Day 7', title: 'Developer starts', body: 'The company marks them hired and they join your project.' },
    ],
  },
  spotlight: {
    eyebrow: 'Company spotlight',
    title: 'Companies behind the bench',
    subtitle: 'Every developer here is employed by an approved IT company you can read about, rate and talk to.',
    cta: 'View company',
  },
  cities: {
    title: 'Where the companies are',
    subtitle: 'Approved IT companies and their available developers, by city.',
  },
};

export const DEFAULT_FAQ = [
  { q: 'What is a bench developer?', a: 'A bench developer is a full-time employee of an IT company who is between projects. They are paid by their company and ready to join a new project quickly.' },
  { q: 'Do I need an account to search?', a: 'No. Anyone can search by skill or upload a job description and see names, experience, skills and match scores. You need a free client account to open a full profile and chat.' },
  { q: 'Is it free for clients?', a: 'Searching, shortlisting, chatting and interviewing are free. When you decide to hire a developer, you pay a one-time hiring fee, shown to you before you pay.' },
  { q: 'How does JD matching work?', a: 'We read your job description for the skills, role and years of experience it asks for, then give every developer a match score. The two best fits appear first, followed by the top 5 and a longer list.' },
  { q: 'Why can I not see the company name or projects?', a: 'Companies list their bench with us so clients talk to them through the platform. The company name, projects and chat open after you shortlist a developer and the company accepts.' },
  { q: 'Who do I sign the contract with?', a: 'You agree terms directly with the company that employs the developer. We help you find and talk to each other.' },
  { q: 'How do companies get approved?', a: 'Our team checks every company that signs up before its developers appear in search. Approved companies can also earn a verified mark.' },
  { q: 'How much does it cost to list a developer?', a: 'Listing developers is free. When a client shortlists one of them, the company pays to open the chat. That amount is held, kept as our fee if the client hires the developer, and refunded in full if the client rejects them. See the Refund Policy.' },
  { q: 'What is a PEID?', a: 'PEID is a permanent employee ID. When a company enters a developer\'s PEID, we fetch their saved education, experience, skills and projects so nothing needs to be typed twice.' },
  { q: 'Can a client leave a review?', a: 'Yes, once you have had a real chat with a company. Reviews are checked by our team before they are published.' },
];

export const DEFAULT_FOOTER = {
  description:
    'A marketplace where IT companies list developers on their bench and clients hire them quickly, by skill or by job description.',
  columns: [
    { title: 'For clients', links: [
      { label: 'Find developers', href: '/search' },
      { label: 'Upload a job description', href: '/search?jd=1' },
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Client sign up', href: '/signup/client' },
    ] },
    { title: 'For companies', links: [
      { label: 'List your bench', href: '/for-companies' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Company search', href: '/companies' },
      { label: 'Company sign up', href: '/signup/company' },
    ] },
    { title: 'Company', links: [
      { label: 'About', href: '/about' },
      { label: 'Client reviews', href: '/reviews' },
      { label: 'Blog', href: '/blog' },
      { label: 'Free resources', href: '/resources' },
      { label: 'Contact', href: '/contact' },
    ] },
    { title: 'Legal', links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Refund Policy', href: '/refund-policy' },
      { label: 'Cookie notice', href: '/cookies' },
    ] },
  ],
};

export const DEFAULT_TESTIMONIALS: { name: string; role: string; quote: string }[] = [];

export const DEFAULT_EMAIL_TEMPLATES: { key: string; name: string; subject: string; body: string; placeholders: string[] }[] = [
  {
    key: 'welcome_client',
    name: 'Welcome (client)',
    subject: 'Welcome to {{siteName}}',
    body: 'Hi {{name}},\n\nThanks for joining {{siteName}}. You can now open full developer profiles, shortlist the ones you like and chat with their companies.\n\nStart here: {{siteUrl}}/search\n\nThe {{siteName}} team',
    placeholders: ['name'],
  },
  {
    key: 'welcome_company',
    name: 'Welcome (company)',
    subject: 'We have received your company profile',
    body: 'Hi {{name}},\n\nThanks for signing up {{companyName}} on {{siteName}}. Our team will review your company shortly. You can already complete your profile and add developers in the meantime.\n\nYour dashboard: {{siteUrl}}/company\n\nThe {{siteName}} team',
    placeholders: ['name', 'companyName'],
  },
  {
    key: 'company_approved',
    name: 'Company approved',
    subject: '{{companyName}} is now live on {{siteName}}',
    body: 'Hi {{name}},\n\nGood news: {{companyName}} has been approved. Developers you list will now show up in client searches.\n\nAdd developers: {{siteUrl}}/company/developers\n\nThe {{siteName}} team',
    placeholders: ['name', 'companyName'],
  },
  {
    key: 'company_rejected',
    name: 'Company not approved',
    subject: 'About your {{siteName}} application',
    body: 'Hi {{name}},\n\nWe could not approve {{companyName}} at this time.\n\n{{reason}}\n\nIf you think this is a mistake, reply to this email and we will take another look.\n\nThe {{siteName}} team',
    placeholders: ['name', 'companyName', 'reason'],
  },
  {
    key: 'password_reset',
    name: 'Password reset',
    subject: 'Reset your {{siteName}} password',
    body: 'Hi {{name}},\n\nSomeone asked to reset the password for your account. If it was you, open this link within one hour:\n\n{{resetUrl}}\n\nIf you did not ask for this, you can ignore this email.\n\nThe {{siteName}} team',
    placeholders: ['name', 'resetUrl'],
  },
  {
    key: 'chat_new_message',
    name: 'New chat message',
    subject: 'New message from {{senderName}} about {{developerName}}',
    body: 'Hi {{name}},\n\n{{senderName}} sent you a message about {{developerName}}:\n\n"{{preview}}"\n\nReply here: {{threadUrl}}\n\nThe {{siteName}} team',
    placeholders: ['name', 'senderName', 'developerName', 'preview', 'threadUrl'],
  },
  {
    key: 'peid_invite',
    name: 'PEID invite to developer',
    subject: 'Your profile is now on {{siteName}}, please complete your PEID',
    body: 'Hi {{developerName}},\n\nGood news! {{companyName}} has just listed you on {{siteName}}, so clients looking for developers like you can now find your profile.\n\nWe have created a PEID (Permanent Employee ID) for you: {{peid}}\n\nIt takes about five minutes to complete, and a complete PEID means your education, skills and projects show up correctly everywhere you apply. Please finish it here:\n\n{{completeUrl}}\n\nIf you have any questions, just reply to this email.\n\nAll the best,\nThe {{siteName}} team',
    placeholders: ['developerName', 'companyName', 'peid', 'completeUrl'],
  },
  {
    key: 'payment_received',
    name: 'Payment received',
    subject: 'Payment received: {{slots}} developer slot(s)',
    body: 'Hi {{name}},\n\nWe have received your payment of {{amount}} for {{slots}} developer slot(s). Invoice {{invoiceNumber}} is available in your Billing tab.\n\nBilling: {{siteUrl}}/company/billing\n\nThe {{siteName}} team',
    placeholders: ['name', 'amount', 'slots', 'invoiceNumber'],
  },
  {
    key: 'refund_issued',
    name: 'Refund issued (developer not hired)',
    subject: 'Refund of {{amount}} for {{developerName}}',
    body: 'Hi {{name}},\n\n{{developerName}} was listed from {{startDate}} to {{endDate}} and was not marked as hired in that time, so we have refunded {{percent}}% of the listing fee: {{amount}}.\n\nThe refund has been sent to your original payment method and usually reaches you in 5 to 7 working days. You can see it in your Billing tab: {{siteUrl}}/company/billing\n\nThe {{siteName}} team',
    placeholders: ['name', 'developerName', 'startDate', 'endDate', 'percent', 'amount'],
  },
  {
    key: 'review_received',
    name: 'New review received',
    subject: 'A client reviewed {{companyName}}',
    body: 'Hi {{name}},\n\nA client left a {{rating}}-star review for {{companyName}}. It will appear on your company page once our team has checked it.\n\nThe {{siteName}} team',
    placeholders: ['name', 'companyName', 'rating'],
  },
];

export const DEFAULT_EMAIL_TEMPLATES_V2: typeof DEFAULT_EMAIL_TEMPLATES = [
  { key: 'search_alert', name: 'Saved search alert', subject: 'New developers match {{query}}', body: 'Hi {{name}},\n\n{{count}} new developer(s) listed since your last alert match {{query}}:\n\n{{developers}}\n\nRun the search again: {{searchUrl}}\n\nYou get this email because alerts are on for this saved search. Turn them off from Saved searches in your account.\n\nThe {{siteName}} team', placeholders: ['name', 'query', 'count', 'developers', 'searchUrl'] },
  { key: 'offer_received', name: 'Offer received (company)', subject: '{{clientName}} sent an offer for {{developerName}}', body: 'Hi {{name}},\n\n{{clientName}} has sent an offer for {{developerName}}: start {{startDate}}, {{duration}} month(s). Open the conversation to accept or decline it. After you accept, the client completes the hire on {{siteName}}.\n\n{{threadUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'clientName', 'developerName', 'startDate', 'duration', 'threadUrl'] },
  { key: 'offer_accepted', name: 'Offer accepted (client)', subject: 'Your offer for {{developerName}} was accepted', body: 'Hi {{name}},\n\nGood news: the company accepted your offer for {{developerName}}. {{note}}\n\nOpen the chat and press Hire to complete the hire:\n{{threadUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'note', 'threadUrl'] },
  { key: 'offer_rejected', name: 'Offer declined (client)', subject: 'Your offer for {{developerName}} was declined', body: 'Hi {{name}},\n\nThe company declined your offer for {{developerName}}. {{note}}\n\nYou can send a new offer from the chat or look at other developers:\n{{threadUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'note', 'threadUrl'] },
  { key: 'requirement_posted', name: 'New requirement (company)', subject: 'A client needs: {{title}}', body: 'Hi {{name}},\n\nA client posted a requirement that matches developers on {{companyName}}\'s bench.\n\n{{title}}\nSkills: {{skills}}\n\nSend a proposal with one of your developers:\n{{url}}\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'title', 'skills', 'url'] },
  { key: 'proposal_received', name: 'Proposal received (client)', subject: '{{companyName}} proposed {{developerName}} for {{title}}', body: 'Hi {{name}},\n\n{{companyName}} has proposed {{developerName}} for your requirement "{{title}}".\n\nSee the proposal, shortlist the developer or start a chat:\n{{url}}\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'developerName', 'title', 'url'] },
  { key: 'team_invite', name: 'Team member invite', subject: '{{inviterName}} added you to {{companyName}} on {{siteName}}', body: 'Hi {{name}},\n\n{{inviterName}} added you to the {{companyName}} account on {{siteName}} as {{roleName}}. Set your password to start:\n\n{{setPasswordUrl}}\n\nThe link works for 7 days.\n\nThe {{siteName}} team', placeholders: ['name', 'inviterName', 'companyName', 'roleName', 'setPasswordUrl'] },
  { key: 'invoice_issued', name: 'Invoice (PDF attached)', subject: 'Your {{siteName}} invoice {{invoiceNumber}}', body: 'Hi {{name}},\n\nYour invoice {{invoiceNumber}} dated {{date}} for {{amount}} is attached as a PDF. It shows the GST breakup for your records.\n\nYou can also download it any time from your account.\n\nThe {{siteName}} team', placeholders: ['name', 'invoiceNumber', 'amount', 'date'] },
  { key: 'featured_activated', name: 'Featured listing activated', subject: '{{companyName}} is now featured for {{days}} days', body: 'Hi {{name}},\n\nThanks for your payment of {{amount}} (invoice {{invoiceNumber}}). {{companyName}} now appears above other companies in search results and on the companies page for {{days}} days.\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'days', 'amount', 'invoiceNumber'] },
  { key: 'company_verified', name: 'Company verified', subject: '{{companyName}} is now verified', body: 'Hi {{name}},\n\nOur team has checked your documents and {{companyName}} now carries the Verified mark on the platform.\n\nThe {{siteName}} team', placeholders: ['name', 'companyName'] },
  { key: 'review_request', name: 'Review request (client)', subject: '{{companyName}} would like your review', body: 'Hi {{name}},\n\n{{companyName}} would like to hear how it went with {{developerName}}. Could you share a short review of your experience (1 to 5 stars and a few words)?\n\nLeave your review: {{reviewUrl}}\n\nYour review goes live after a quick check by our team.\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'developerName', 'reviewUrl'] },
  { key: 'details_requested', name: 'Developer shortlisted (company)', subject: '{{developerName}} was shortlisted by a client', body: 'Hi {{name}},\n\nGood news: a client has shortlisted {{developerName}} on {{siteName}}.\n\nTo start talking with the client, open the request and pay to unlock the chat. Your payment is held by {{siteName}}: if the client hires {{developerName}} it is kept as our fee, and if the client decides not to hire, the full amount goes back to the same account you paid from.\n\nOpen your shortlists: {{requestsUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'requestsUrl'] },
  { key: 'details_approved', name: 'Chat opened (client)', subject: 'The company opened a chat about {{developerName}}', body: 'Hi {{name}},\n\n{{companyName}} has opened a chat with you about {{developerName}}. You can now see the company details and talk to them on {{siteName}}.\n\nOpen your shortlist: {{shortlistUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'developerName', 'shortlistUrl'] },
  { key: 'details_declined', name: 'Details declined (client)', subject: 'Your request for {{developerName}} was declined', body: 'Hi {{name}},\n\nThe company declined your request for {{developerName}}. There are many more developers on the bench; keep searching.\n\n{{shortlistUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'shortlistUrl'] },
  { key: 'screening_ready', name: 'Screening ready (client)', subject: 'Your screening of {{developerName}} is ready', body: 'Hi {{name}},\n\nWe screened {{developerName}}. Watch the video: {{videoUrl}}\n\nQuestions we asked:\n{{questions}}\n\n{{note}}\n\nAll screenings: {{screeningUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'videoUrl', 'questions', 'note', 'screeningUrl'] },
  { key: 'unlock_paid', name: 'Chat unlocked, amount held (company)', subject: 'Chat opened for {{developerName}}: {{amount}} is on hold', body: 'Hi {{name}},\n\nThanks for your payment of {{amount}} (invoice {{invoiceNumber}}). The chat with the client who shortlisted {{developerName}} is now open:\n{{threadUrl}}\n\nThe amount is on hold with {{siteName}}. If the client hires {{developerName}}, it is kept as our fee and is not refundable. If the client decides not to hire, the full amount is refunded to the same account you paid from.\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'amount', 'invoiceNumber', 'threadUrl'] },
  { key: 'unlock_captured', name: 'Developer hired, held amount kept (company)', subject: '{{developerName}} has been hired', body: 'Hi {{name}},\n\nThe client has hired {{developerName}} through {{siteName}}. Congratulations!\n\nThe {{amount}} you paid to open this chat is now kept as our fee, as agreed when you paid. It is not refundable.\n\nChat with the client: {{threadUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'amount', 'threadUrl'] },
  { key: 'unlock_refunded', name: 'Held amount refunded (company)', subject: 'Refund of {{amount}} for {{developerName}}', body: 'Hi {{name}},\n\n{{reason}} So we have refunded the full {{amount}} you paid to open this chat.\n\nThe refund goes to the same account you paid from and usually reaches you in 5 to 7 working days. You can see it in your Billing tab: {{siteUrl}}/company/billing\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'amount', 'reason'] },
  { key: 'hire_confirmed', name: 'Hire confirmed (client)', subject: 'You have hired {{developerName}}', body: 'Hi {{name}},\n\nYour hire of {{developerName}} is confirmed. {{paymentLine}}\n\nKeep talking with the company here: {{threadUrl}}\n\nOnce the work is under way, you can share a review of the company from your account.\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'paymentLine', 'threadUrl'] },
  { key: 'hire_checkin', name: '30-day hire check-in (client)', subject: 'How is {{developerName}} doing?', body: 'Hi {{name}},\n\nIt has been {{days}} days since you hired {{developerName}} from {{companyName}}. How is it going?\n\nA short review (1 to 5 stars and a few words) helps other clients choose well and helps {{companyName}} do even better.\n\nWrite your review: {{reviewUrl}}\n\nYour review goes live after a quick check by our team.\n\nThe {{siteName}} team', placeholders: ['name', 'developerName', 'companyName', 'days', 'reviewUrl'] },
  { key: 'chat_contact_alert', name: 'Chat alert: contact details (admin)', subject: 'Chat alert: {{userName}} tried to share {{patterns}}', body: 'Hi,\n\n{{userName}} ({{side}}, {{userEmail}}) tried to send a message with {{patterns}} in a chat about {{developerName}}. The message was blocked and not delivered.\n\nMessage:\n"{{body}}"\n\nAttempts by this account so far: {{attempts}}\n\nReview it and suspend the account if needed: {{alertsUrl}}\n\nThe {{siteName}} system', placeholders: ['userName', 'side', 'userEmail', 'patterns', 'developerName', 'body', 'attempts', 'alertsUrl'] },
  { key: 'lead_received', name: 'Requirement received (visitor)', subject: 'We found {{count}} developer(s) for {{title}}', body: 'Hi {{name}},\n\nThanks for telling us what {{companyName}} needs: {{title}}.\n\n{{count}} developer(s) match right now. See them here (this link is only for you):\n{{matchesUrl}}\n\nWe will email you when a new matching developer is listed. Create a free client account to shortlist developers and chat with their companies:\n{{signupUrl}}\n\nDo not want these emails? Turn them off here: {{stopUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'companyName', 'title', 'count', 'matchesUrl', 'signupUrl', 'stopUrl'] },
  { key: 'lead_admin', name: 'New requirement lead (admin)', subject: 'New requirement: {{title}} from {{companyName}}', body: 'Hi,\n\n{{name}} ({{email}}) from {{companyName}} posted a requirement without an account.\n\nNeeds: {{title}}\nExperience: {{years}}+ years\nBudget: {{budget}}\nCity: {{city}}\nNotes: {{notes}}\nMatching developers now: {{count}}\n\nSee all leads: {{adminUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'email', 'companyName', 'title', 'years', 'budget', 'city', 'notes', 'count', 'adminUrl'] },
  { key: 'requirement_match_alert', name: 'New matching developer (requirement)', subject: '{{count}} new developer(s) for {{title}}', body: 'Hi {{name}},\n\n{{count}} new developer(s) matching your requirement "{{title}}" were just listed:\n\n{{developers}}\n\nSee all matches: {{matchesUrl}}\n\nYou get this email because you posted this requirement. Turn these emails off: {{stopUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'title', 'count', 'developers', 'matchesUrl', 'stopUrl'] },
  { key: 'developer_shortlisted', name: 'You were shortlisted (developer)', subject: 'A client shortlisted your profile on {{siteName}}', body: 'Hi {{name}},\n\nGood news: a client has shortlisted your profile ({{roleTitle}}) on {{siteName}}.\n\n{{companyName}} will review the request and open a chat with the client if it is a good fit. Keep your skills and availability up to date with {{companyName}} so the client sees the right details.\n\nThe {{siteName}} team', placeholders: ['name', 'roleTitle', 'companyName'] },
  { key: 'support_reply', name: 'Support chat: reply to the user', subject: 'Reply from the {{siteName}} support team', body: 'Hi {{name}},\n\nOur support team replied to your message:\n\n"{{preview}}"\n\nOpen the chat to reply: {{chatUrl}}\n\nThe {{siteName}} team', placeholders: ['name', 'preview', 'chatUrl'] },
  { key: 'support_new_chat', name: 'Support chat: new chat (admin)', subject: 'New support chat from {{userName}}', body: 'Hi,\n\n{{userName}} ({{userEmail}}) started a support chat:\n\n"{{preview}}"\n\nReply here: {{inboxUrl}}\n\nThe {{siteName}} system', placeholders: ['userName', 'userEmail', 'preview', 'inboxUrl'] },
  { key: 'replacement_requested', name: 'Replacement asked (company)', subject: 'Replacement needed for {{developerName}} within {{hours}} hours', body: 'Hi {{name}},\n\nThe client who hired {{developerName}} has asked for a replacement under the {{hours}}-hour guarantee.\n\nReason: {{reason}}\n{{note}}\n\nPlease offer a developer with similar skills from your bench before {{deadline}}. The chat for that developer opens straight away and you do not pay for the shortlist. If no replacement is offered in time, the client may hire from another company.\n\nOffer a replacement: {{requestsUrl}}\n\nThe {{siteName}} team', placeholders: ['name','developerName','hours','reason','note','deadline','requestsUrl'] },
  { key: 'replacement_offered', name: 'Replacement offered (client)', subject: '{{companyName}} offered {{developerName}} as a replacement', body: 'Hi {{name}},\n\n{{companyName}} has offered {{developerName}} as the replacement for {{originalName}}. The chat is already open, and hiring {{developerName}} has no hiring fee.\n\nOpen the chat: {{threadUrl}}\n\nThe {{siteName}} team', placeholders: ['name','companyName','developerName','originalName','threadUrl'] },
  { key: 'developer_verified', name: 'Developer verified (company)', subject: '{{developerName}} is now verified', body: 'Hi {{name}},\n\nOur team has checked the ID and skill test of {{developerName}}. The Verified badge now shows on the profile, the search card and in search results.\n\nThe {{siteName}} team', placeholders: ['name','developerName'] },
  { key: 'developer_verification_rejected', name: 'Developer verification not accepted (company)', subject: 'Verification of {{developerName}} needs another look', body: 'Hi {{name}},\n\nWe could not verify {{developerName}} yet.\n\nReason: {{reason}}\n\nYou can upload a clearer ID or a new skill test link and send it again: {{developerUrl}}\n\nThe {{siteName}} team', placeholders: ['name','developerName','reason','developerUrl'] },
];
DEFAULT_EMAIL_TEMPLATES.push(...DEFAULT_EMAIL_TEMPLATES_V2);

export const DEFAULT_LEGAL = {
  privacy: {
    title: 'Privacy Policy',
    body: `This policy explains what information we collect, why we collect it and how we keep it safe.

What we collect
When you create an account we store your name, email address and password (as a secure hash). Companies also give us company details and details of the developers they list, including education, work history, projects and resumes. When you use search we store the queries and job descriptions you submit so you can find them again.

How we use it
We use your information to run the marketplace: to show search results, to let clients and companies chat, to send the emails you need (such as new message alerts, password resets and payment receipts) and to keep the platform safe.

Who can see what
Visitors see a developer's name, role, experience, skills, rate, availability and match score. Signed-in clients also see education and work history. The company name and the developer's projects appear only after the client shortlists the developer and the company accepts. Companies can see that a developer was shortlisted, but not who the client is, until they accept. Developer phone numbers, emails and resumes, and company phone numbers, emails and social profiles, are visible only to the company that owns them. Chats are visible only to the two sides in them. Our team checks a chat when it is reported or when a message tries to share contact details.

Payments
Payments and refunds are handled by Razorpay. We never see or store your card or bank details. Refunds go back to the account or card the payment came from, as set out in our Refund Policy.

Keeping and deleting data
We keep your data while your account is active. You can ask us to delete your account at any time by contacting us.

Contact
Questions about this policy can be sent to the contact email shown in the footer.`,
  },
  terms: {
    title: 'Terms of Service',
    body: `By using this website you agree to these terms.

The service
We provide a marketplace where IT companies list developers who are between projects, and clients search for, chat with and interview those developers through the companies that employ them. We are not a party to any agreement between a client and a company.

Accounts
You must give accurate information and keep your password safe. Companies must have the right to list each developer they add and must keep developer details accurate.

Payments and refunds
Listing developers is free. When a client shortlists a developer, the company pays to open the chat with that client. The amount is held: it becomes our fee if the client hires the developer, and it is refunded in full to the same payment source if the client rejects the developer. A client pays a hiring fee before a hire is confirmed. Amounts are set by us and shown before payment. Our Refund Policy explains every case in detail and forms part of these terms.

Conduct
All conversations stay on the platform. Do not share phone numbers, email addresses, social profiles or any other contact details in chat, in any form. Messages that contain contact details are blocked and reported to our team, and accounts that try to share them may be suspended. Do not post false reviews or use the service for anything unlawful.

Reviews
Clients may review a company only after a real conversation with it. We may remove reviews that are abusive or not genuine.

Liability
We do our best to keep the service accurate and available but cannot guarantee it. We are not responsible for the work of any developer or the conduct of any company or client.

Changes
We may update these terms. Continued use after an update means you accept the new terms.`,
  },
  refund: {
    title: 'Refund Policy',
    body: `This policy explains when a payment made on the platform is held, when it becomes our fee and when it is refunded. It applies to IT companies that list developers and to clients who hire them.

Listing developers
Listing developers on the platform is free. Nothing is charged, and so nothing is refunded, for adding or listing a developer.

When a client shortlists your developer
When a client shortlists one of your developers, we email you. You can see that the developer was shortlisted, but not who the client is. To open the chat with the client, you pay the amount shown for that developer. This amount is held by us. It is not yet our fee, and it appears in your Billing page as held, against that developer and that client. It stays held until the client either hires the developer or says they are not hiring; there is no time limit.

When the client hires the developer
If the client marks the developer as hired, the held amount becomes our fee. From that point it is not refundable.

When the client rejects the developer
If the client rejects the developer, the full held amount is refunded to you, including GST. No part of it is kept as a fee.

When the developer is hired by someone else
A developer can be shortlisted by more than one client. If another client hires the developer, every other amount you paid and that is still held for that developer is refunded in full automatically, including GST.

Where the refund goes
A refund always goes back to the same account, card or UPI ID the payment came from. We cannot send a refund to a different account, even on request.

How long a refund takes
We start the refund as soon as the client rejects the developer or the developer is hired by someone else, and email you when it is on its way. Banks and card networks usually take 5 to 7 working days to show it in your account. You can follow its status in your Billing page.

Payments by clients
When a client decides to hire a developer, the client pays a one-time hiring fee before the hire is confirmed. The amount is set by us and shown before payment. Once the hire is confirmed, the hiring fee is not refundable.

Payments made by mistake
If you are charged twice for the same thing, or money leaves your account but the payment fails on our side, the full amount is refunded to the same source. If you notice it before we do, tell us through the Contact page.

Questions about a refund
If a refund looks wrong or late, write to us through the Contact page with the developer's name and the payment ID from your Billing page.

Changes to this policy
We may update this policy. Changes apply to payments made after the update; a payment already held follows the policy that applied when it was made.`,
  },
  cookies: {
    title: 'Cookie notice',
    body: `We use a small number of cookies to make the site work.

Essential cookies
A session cookie keeps you signed in. It is secure, cannot be read by scripts on the page and expires after seven days.

Analytics
If analytics are turned on, we use them to understand which pages are useful. They do not identify you personally.

Managing cookies
You can block or delete cookies in your browser settings. If you block the session cookie you will not be able to sign in.`,
  },
  about: {
    title: 'About us',
    body: `Every IT company has developers between projects. They are skilled, employed and ready to work, yet clients who need exactly those skills spend weeks searching for them.

We built this marketplace to close that gap. Companies list the developers on their bench. Clients search by skill or upload a job description, see who fits, and talk to the company directly.

We keep it fair for both sides. Developer contact details stay private, every company is checked before it goes live, and reviews come only from clients who have had a real conversation with a company.`,
  },
};
